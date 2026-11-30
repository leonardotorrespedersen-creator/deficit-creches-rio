"""Oferta: matrículas em creche por bairro (Censo Escolar 2025, INEP).

Os microdados de 2025 trazem as matrículas por escola, mas não o endereço.
Cada escola é localizada num bairro do IBGE nesta ordem:

1. Rede municipal: a designação da escola no nome do INEP ("0918608 CM ...") casa
   com a camada de unidades da SME, que tem coordenadas -> junção espacial.
2. Demais escolas: o bairro do endereço informado ao INEP em 2024 (ou 2023),
   comparado por nome com os bairros do IBGE, com uma tabela de grafias alternativas.
3. Endereços que não indicam um bairro oficial (ex.: "Ilha do Governador"):
   consulta do CEP da escola no ViaCEP (respostas guardadas em data/raw/cep_cache.json).

Saídas: data/interim/oferta_bairro.csv, data/processed/creches_por_escola.csv
"""

import json
import re
import time
import unicodedata
import zipfile

import geopandas as gpd
import pandas as pd
import requests

from config import ANO_CENSO_ESCOLAR, COD_MUN_RIO, INTERIM, PROCESSED, RAW

# Grafias usadas nos endereços -> nome do bairro na malha do IBGE.
# Chaves já normalizadas (maiúsculas, sem acento nem pontuação).
ALIASES = {
    "BRAZ DE PINA": "Brás de Pina",
    "BONSUCESSO MARE": "Maré",
    "RAMOS MARE": "Maré",
    "VILA DO PINHEIRO MARE": "Maré",
    "ARAUJO DE COSMOS": "Cosmos",
    "FREGUESIA ILHA DO GOVERNADOR": "Freguesia (Ilha do Governador)",
    "FREGUESIA ILHA": "Freguesia (Ilha do Governador)",
    "FREGUESIA JACAREPAGUA": "Freguesia (Jacarepaguá)",
    "RECREIO": "Recreio dos Bandeirantes",
    "RECREIO DOS BANSEIRANTES": "Recreio dos Bandeirantes",
    "VALQUEIRE": "Vila Valqueire",
    "TAUA ILHA DO GOVERNADOR": "Tauá",
    "TAUA ILHA GOVERNADOR": "Tauá",
    "CAVALCANTE": "Cavalcanti",
    "ENG DE DENTRO COMUNIDADE FERNAO CARDIM": "Engenho de Dentro",
    "BAIRRO RAMOS": "Ramos",
    "PITANGUEIRAS ILHA DO GOVERNADOR": "Pitangueiras",
    "BANCARIOS ILHA DO GOVERNADOR": "Bancários",
    "TURANO TIJUCA": "Tijuca",
    "COPACABANA MOR DOS CABRITOS": "Copacabana",
    "LINS E VASCONCELLOS": "Lins de Vasconcelos",
    "LINS E VASCONCELOS": "Lins de Vasconcelos",
    "ILHA DE PAQUETA": "Paquetá",
    "SAMPAIO CORREA": "Sampaio",
    "COMPLEXO DO ALEMAO RAMOS": "Complexo do Alemão",
    "INHAUMA COMPLEXO DO ALEMAO": "Complexo do Alemão",
    "PEDRA DA GUARATIBA": "Pedra de Guaratiba",
    "TAQUARA JACAREPAGUA": "Taquara",
    "CORDOVIL CIDADE ALTA": "Cordovil",
    "LABORIAUX ROCINHA": "Rocinha",
    "STA CRUZ": "Santa Cruz",
    "JD BANGU": "Bangu",
}


def norm(s) -> str:
    s = unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().upper()
    s = re.sub(r"[^A-Z0-9 ]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def ler_microdado(arquivo: str, filtro_nome: str, colunas: list[str]) -> pd.DataFrame:
    with zipfile.ZipFile(RAW / arquivo) as z:
        nome = next(n for n in z.namelist() if filtro_nome in n and n.endswith(".csv"))
        df = pd.read_csv(z.open(nome), sep=";", encoding="latin1", usecols=colunas, dtype=str)
    return df[df["CO_MUNICIPIO"] == COD_MUN_RIO].drop(columns="CO_MUNICIPIO")


def matriculas_creche() -> pd.DataFrame:
    cols = ["CO_MUNICIPIO", "CO_ENTIDADE", "NO_ENTIDADE", "TP_DEPENDENCIA",
            "IN_PODER_PUBLICO_PARCERIA", "QT_MAT_INF_CRE"]
    m = ler_microdado(f"microdados_censo_escolar_{ANO_CENSO_ESCOLAR}_.zip", "Tabela_Matricula", cols)
    m["mat"] = pd.to_numeric(m["QT_MAT_INF_CRE"]).fillna(0).astype(int)
    m = m[m["mat"] > 0].drop(columns="QT_MAT_INF_CRE")
    # TP_DEPENDENCIA: 1 federal, 2 estadual, 3 municipal, 4 privada
    publica = m["TP_DEPENDENCIA"].isin(["1", "2", "3"])
    conveniada = (m["TP_DEPENDENCIA"] == "4") & (m["IN_PODER_PUBLICO_PARCERIA"] == "1")
    m["rede"] = "privada"
    m.loc[publica, "rede"] = "publica"
    m.loc[conveniada, "rede"] = "conveniada"
    return m


def enderecos() -> pd.DataFrame:
    """Endereço mais recente de cada escola nos microdados que ainda o publicavam."""
    cols = ["CO_MUNICIPIO", "CO_ENTIDADE", "NO_BAIRRO", "CO_CEP"]
    e24 = ler_microdado("microdados_censo_escolar_2024.zip", "microdados_ed_basica", cols)
    e23 = ler_microdado("microdados_censo_escolar_2023.zip", "microdados_ed_basica", cols)
    e23 = e23[~e23["CO_ENTIDADE"].isin(e24["CO_ENTIDADE"])]
    return pd.concat([e24.assign(ano_end=2024), e23.assign(ano_end=2023)], ignore_index=True)


def consultar_ceps(ceps: list[str]) -> dict[str, str]:
    """Bairro de cada CEP no ViaCEP, com cache local para a análise ser reproduzível."""
    cache_path = RAW / "cep_cache.json"
    cache = json.loads(cache_path.read_text()) if cache_path.exists() else {}
    faltam = [c for c in ceps if c and c not in cache]
    for cep in faltam:
        r = requests.get(f"https://viacep.com.br/ws/{cep}/json/", timeout=15,
                         headers={"User-Agent": "deficit-creches-rio/0.1"})
        cache[cep] = r.json().get("bairro", "") if r.ok else ""
        time.sleep(0.3)
    cache_path.write_text(json.dumps(cache, ensure_ascii=False, indent=1, sort_keys=True))
    return {c: cache.get(c, "") for c in ceps}


def main() -> None:
    bairros = gpd.read_file(INTERIM / "bairros_demanda.gpkg")
    nome_para_cd = {norm(n): cd for n, cd in zip(bairros["NM_BAIRRO"], bairros["CD_BAIRRO"])}
    for k, v in ALIASES.items():
        nome_para_cd[k] = nome_para_cd[norm(v)]

    def bairro_por_nome(nome) -> str | None:
        return nome_para_cd.get(norm(nome)) if pd.notna(nome) else None

    m = matriculas_creche()
    print(f"Escolas com creche no Rio ({ANO_CENSO_ESCOLAR}): {len(m)}, matrículas: {m['mat'].sum():,}")

    # 1) rede municipal pelas coordenadas da SME
    sme = gpd.read_file(RAW / "rio_escolas_sme.geojson").to_crs(bairros.crs)
    sme = sme[sme["designacao"].notna()]
    sme = gpd.sjoin(sme, bairros[["CD_BAIRRO", "geometry"]], how="inner", predicate="within")
    sme_cd = dict(zip(sme["designacao"].astype(int).astype(str), sme["CD_BAIRRO"]))
    desig = m["NO_ENTIDADE"].str.extract(r"^\s*(\d{6,8})\b")[0]
    m["cd_sme"] = desig.dropna().astype(int).astype(str).map(sme_cd).reindex(m.index)
    m.loc[m["TP_DEPENDENCIA"] != "3", "cd_sme"] = None

    # 2) nome do bairro no endereço
    n_antes = len(m)
    m = m.merge(enderecos(), on="CO_ENTIDADE", how="left")
    assert len(m) == n_antes, "escola duplicada na tabela de endereços"
    m["cd_nome"] = m["NO_BAIRRO"].map(bairro_por_nome)
    # "Freguesia" sem complemento: CEPs 219xx são da Ilha do Governador
    freg = m["NO_BAIRRO"].map(norm).eq("FREGUESIA")
    ilha = m["CO_CEP"].fillna("").str.startswith("219")
    m.loc[freg & ilha, "cd_nome"] = nome_para_cd[norm("Freguesia (Ilha do Governador)")]
    m.loc[freg & ~ilha, "cd_nome"] = nome_para_cd[norm("Freguesia (Jacarepaguá)")]

    # 3) CEP, para o que sobrou
    resto = m["cd_sme"].isna() & m["cd_nome"].isna() & m["CO_CEP"].notna()
    bairro_cep = consultar_ceps(sorted(m.loc[resto, "CO_CEP"].unique()))
    m["cd_cep"] = None
    m.loc[resto, "cd_cep"] = m.loc[resto, "CO_CEP"].map(bairro_cep).map(bairro_por_nome)

    m["CD_BAIRRO"] = m["cd_sme"].fillna(m["cd_nome"]).fillna(m["cd_cep"])
    m["metodo"] = None
    m.loc[m["cd_cep"].notna(), "metodo"] = "cep"
    m.loc[m["cd_nome"].notna(), "metodo"] = "bairro_endereco"
    m.loc[m["cd_sme"].notna(), "metodo"] = "coordenada_sme"

    # Validação: para a rede municipal temos as duas fontes; quanto elas concordam?
    ambos = m["cd_sme"].notna() & m["cd_nome"].notna()
    concord = (m.loc[ambos, "cd_sme"] == m.loc[ambos, "cd_nome"]).mean()
    print(f"Validação (rede municipal): bairro do endereço = bairro da coordenada em {concord:.1%} de {ambos.sum()} escolas")

    total = m["mat"].sum()
    print("\nMatrículas por método de localização:")
    print(m.groupby("metodo", dropna=False)["mat"].agg(["count", "sum"]).assign(pct=lambda d: d["sum"] / total).to_string())
    nao = m[m["CD_BAIRRO"].isna()]
    print(f"Não localizadas: {len(nao)} escolas, {nao['mat'].sum():,} matrículas ({nao['mat'].sum() / total:.1%})")
    if len(nao):
        print("  bairros não reconhecidos:", sorted(nao["NO_BAIRRO"].dropna().unique()))

    # Saídas
    PROCESSED.mkdir(parents=True, exist_ok=True)
    nomes = dict(zip(bairros["CD_BAIRRO"], bairros["NM_BAIRRO"]))
    escolas = m.assign(NM_BAIRRO=m["CD_BAIRRO"].map(nomes))[
        ["CO_ENTIDADE", "NO_ENTIDADE", "rede", "mat", "CD_BAIRRO", "NM_BAIRRO", "metodo"]
    ].rename(columns={"mat": "matriculas_creche"})
    escolas.sort_values(["NM_BAIRRO", "NO_ENTIDADE"]).to_csv(PROCESSED / "creches_por_escola.csv", index=False)

    loc = m[m["CD_BAIRRO"].notna()]
    oferta = loc.pivot_table(index="CD_BAIRRO", columns="rede", values="mat", aggfunc="sum", fill_value=0)
    oferta = oferta.reindex(columns=["publica", "conveniada", "privada"], fill_value=0)
    oferta.columns = ["mat_publica", "mat_conveniada", "mat_privada"]
    oferta["mat_total"] = oferta.sum(axis=1)
    oferta["unidades"] = loc.groupby("CD_BAIRRO").size()
    oferta.reset_index().to_csv(INTERIM / "oferta_bairro.csv", index=False)

    resumo = {
        "mat_inep_total": int(total), "escolas_inep": int(len(m)),
        "mat_nao_localizadas": int(nao["mat"].sum()), "escolas_nao_localizadas": int(len(nao)),
        "validacao_concordancia": round(float(concord), 4), "validacao_n": int(ambos.sum()),
        "mat_por_rede": {k: int(v) for k, v in m.groupby("rede")["mat"].sum().items()},
    }
    (INTERIM / "oferta_resumo.json").write_text(json.dumps(resumo, indent=2))
    print("\nSalvo:", INTERIM / "oferta_bairro.csv", "e", PROCESSED / "creches_por_escola.csv")


if __name__ == "__main__":
    main()
