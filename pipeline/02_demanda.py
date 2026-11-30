"""Demanda: crianças de 0 a 3 anos por bairro (Censo 2022), com renda e território.

Saída: data/interim/bairros_demanda.gpkg
"""

import json

import geopandas as gpd
import pandas as pd

from config import COD_MUN_RIO, INTERIM, RAW

CRS_METRICO = "EPSG:31983"  # SIRGAS 2000 / UTM 23S, para áreas e distâncias no Rio

# A camada da Prefeitura grafa as RAs em maiúsculas e sem acento
NOMES_RA = {
    "ANCHIETA": "Anchieta", "BANGU": "Bangu", "BARRA DA TIJUCA": "Barra da Tijuca",
    "BOTAFOGO": "Botafogo", "CAMPO GRANDE": "Campo Grande", "CENTRO": "Centro",
    "CIDADE DE DEUS": "Cidade de Deus", "COMPLEXO DA MARE": "Complexo da Maré",
    "COMPLEXO DO ALEMÃO": "Complexo do Alemão", "COPACABANA": "Copacabana",
    "GUARATIBA": "Guaratiba", "ILHA DO GOVERNADOR": "Ilha do Governador",
    "INHAUMA": "Inhaúma", "IRAJA": "Irajá", "JACAREPAGUA": "Jacarepaguá",
    "JACAREZINHO": "Jacarezinho", "LAGOA": "Lagoa", "MADUREIRA": "Madureira",
    "MEIER": "Méier", "PAQUETA": "Paquetá", "PAVUNA": "Pavuna", "PENHA": "Penha",
    "PORTUARIA": "Portuária", "RAMOS": "Ramos", "REALENGO": "Realengo",
    "RIO COMPRIDO": "Rio Comprido", "ROCINHA": "Rocinha", "SANTA CRUZ": "Santa Cruz",
    "SANTA TEREZA": "Santa Teresa", "SAO CRISTOVAO": "São Cristóvão", "TIJUCA": "Tijuca",
    "VIGARIO GERAL": "Vigário Geral", "VILA ISABEL": "Vila Isabel",
}


def ler_agregado(arquivo_zip: str, colunas: list[str]) -> pd.DataFrame:
    """Lê um CSV de agregados por bairro do IBGE e filtra o município do Rio."""
    df = pd.read_csv(RAW / arquivo_zip, sep=";", encoding="latin1", dtype=str)
    df = df[df["CD_BAIRRO"].str.startswith(COD_MUN_RIO)]
    df = df[["CD_BAIRRO", *colunas]].copy()
    for c in colunas:
        # IBGE usa vírgula decimal e "X" para valores suprimidos por sigilo
        df[c] = pd.to_numeric(df[c].str.replace(",", ".", regex=False), errors="coerce")
    return df


def proporcao_0a3_sobre_0a4() -> float:
    """Fração de crianças de 0 a 3 anos dentro da faixa 0 a 4, no município (SIDRA 9514).

    Os agregados por bairro só trazem a faixa de 0 a 4 anos; a idade simples
    existe apenas no nível municipal. Aplicamos a mesma proporção a todos os bairros.
    """
    registros = json.loads((RAW / "sidra_9514_rio_0a4.json").read_text())[1:]
    pop = {r["D5N"]: int(r["V"]) for r in registros}
    zero_a_tres = pop["Menos de 1 ano"] + pop["1 ano"] + pop["2 anos"] + pop["3 anos"]
    return zero_a_tres / pop["0 a 4 anos"]


def malha_bairros() -> gpd.GeoDataFrame:
    g = gpd.read_file(RAW / "RJ_bairros_CD2022.gpkg")
    g = g[g["CD_MUN"].astype(str) == COD_MUN_RIO]
    # bairros com mais de um polígono (ilhas etc.) vêm em várias linhas
    g = g.dissolve(by="CD_BAIRRO", as_index=False)[["CD_BAIRRO", "NM_BAIRRO", "AREA_KM2", "geometry"]]
    return g.to_crs(CRS_METRICO)


def atribuir_ra_ap(bairros: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """Leva Região Administrativa e Área de Planejamento da malha da Prefeitura para
    os bairros do IBGE, escolhendo a RA que cobre a maior parte da área de cada bairro."""
    pcrj = gpd.read_file(RAW / "rio_bairros_pcrj.geojson").to_crs(CRS_METRICO)
    pcrj = pcrj[["regiao_adm", "area_plane", "geometry"]]
    inter = gpd.overlay(bairros[["CD_BAIRRO", "geometry"]], pcrj, how="intersection")
    inter["area"] = inter.area
    maior = inter.sort_values("area", ascending=False).drop_duplicates("CD_BAIRRO")
    maior = maior[["CD_BAIRRO", "regiao_adm", "area_plane"]].rename(
        columns={"regiao_adm": "RA", "area_plane": "AP"}
    )
    maior["RA"] = maior["RA"].str.strip().map(NOMES_RA)
    maior["AP"] = "AP" + maior["AP"].astype(str).str.strip()
    return bairros.merge(maior, on="CD_BAIRRO", how="left")


def main() -> None:
    INTERIM.mkdir(parents=True, exist_ok=True)
    fator = proporcao_0a3_sobre_0a4()
    print(f"Proporção 0-3 / 0-4 anos no município (Censo 2022): {fator:.4f}")

    dem = ler_agregado("Agregados_por_bairros_demografia_BR.zip", ["V01006", "V01031"])
    dem = dem.rename(columns={"V01006": "populacao", "V01031": "criancas_0a4"})
    dem["criancas_0a3"] = dem["criancas_0a4"] * fator

    renda = ler_agregado(
        "Agregados_por_bairros_renda_responsavel_BR_20260508_csv.zip", ["V06004", "V06006"]
    ).rename(columns={"V06004": "renda_media_resp", "V06006": "renda_mediana_resp"})

    bairros = malha_bairros().merge(dem, on="CD_BAIRRO", how="left").merge(renda, on="CD_BAIRRO", how="left")
    bairros = atribuir_ra_ap(bairros)
    bairros["area_km2"] = bairros.area / 1e6
    bairros = bairros.drop(columns="AREA_KM2")

    sem_dado = bairros[bairros["criancas_0a4"].isna()]
    if len(sem_dado):
        print("ATENÇÃO, bairros sem dado demográfico:", sem_dado["NM_BAIRRO"].tolist())

    print(f"Bairros: {len(bairros)}")
    print(f"Crianças 0-4: {bairros['criancas_0a4'].sum():,.0f}")
    print(f"Crianças 0-3 (estimadas): {bairros['criancas_0a3'].sum():,.0f}")
    print(bairros.groupby("AP")["criancas_0a3"].sum().round().to_string())

    bairros.to_file(INTERIM / "bairros_demanda.gpkg", driver="GPKG")
    (INTERIM / "parametros.json").write_text(json.dumps({"fator_0a3": fator}, indent=2))
    print("Salvo:", INTERIM / "bairros_demanda.gpkg")


if __name__ == "__main__":
    main()
