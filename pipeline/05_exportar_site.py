"""Gera site/data/dados.js, os dados que o site carrega.

O arquivo é um script (window.DADOS = {...}) e não um .json, para o site funcionar
também aberto direto do disco (file://), sem servidor.
"""

import json
from datetime import date

import geopandas as gpd
import pandas as pd

from config import ANO_CENSO_ESCOLAR, INTERIM, META_PNE, PROCESSED, SITE_DATA

NOMES_AP = {
    "AP1": "Centro",
    "AP2": "Zona Sul e Grande Tijuca",
    "AP3": "Zona Norte",
    "AP4": "Barra e Jacarepaguá",
    "AP5": "Zona Oeste",
}


def arred(x, casas=0):
    if pd.isna(x):
        return None
    return round(float(x), casas) if casas else int(round(float(x)))


def geometria(b: gpd.GeoDataFrame) -> dict:
    """Bairros em coordenadas UTM (metros), simplificados, para desenhar com d3.geoIdentity."""
    g = b[["CD_BAIRRO", "geometry"]].copy()
    g["geometry"] = g.geometry.simplify(25, preserve_topology=True)
    fc = json.loads(g.to_json(drop_id=True))
    # coordenadas em metros inteiros bastam para um mapa de tela e reduzem o arquivo
    def inteiro(coords):
        if isinstance(coords[0], (int, float)):
            return [round(coords[0]), round(coords[1])]
        return [inteiro(c) for c in coords]
    for f in fc["features"]:
        f["geometry"]["coordinates"] = inteiro(f["geometry"]["coordinates"])
        f["properties"] = {"id": f["properties"]["CD_BAIRRO"]}
    return fc


def main() -> None:
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    b = gpd.read_file(PROCESSED / "indicadores_bairros.gpkg")

    bairros = [
        {
            "id": r.CD_BAIRRO,
            "nome": r.NM_BAIRRO,
            "ra": r.RA,
            "ap": r.AP,
            "pop": arred(r.populacao),
            "cri": arred(r.criancas_0a3),
            "mat": arred(r.mat_total),
            "pub": arred(r.mat_publica),
            "conv": arred(r.mat_conveniada),
            "priv": arred(r.mat_privada),
            "grat": arred(r.mat_gratuita),
            "uni": arred(r.unidades),
            "cob": arred(r.cobertura_total, 4),
            "cobg": arred(r.cobertura_gratuita, 4),
            "def": arred(r.deficit_vagas),
            "defg": arred(r.deficit_vagas_gratuitas),
            "renda": arred(r.renda_mediana_resp),
            "grupo": r.grupo,
            "prio": bool(r.prioridade),
        }
        for r in b.itertuples()
    ]

    aps = []
    for ap, g in b.groupby("AP"):
        cri, mat, grat = g.criancas_0a3.sum(), g.mat_total.sum(), g.mat_gratuita.sum()
        aps.append({
            "ap": ap, "nome": NOMES_AP[ap], "cri": arred(cri), "mat": arred(mat),
            "grat": arred(grat), "cob": arred(mat / cri, 4), "cobg": arred(grat / cri, 4),
            "def": arred(max(0, META_PNE * cri - mat)), "def_bairros": arred(g.deficit_vagas.sum()),
        })

    cri, mat, grat = b.criancas_0a3.sum(), b.mat_total.sum(), b.mat_gratuita.sum()
    prio = b[b.prioridade]
    oferta = json.loads((INTERIM / "oferta_resumo.json").read_text())
    mat_inep = oferta["mat_inep_total"]
    totais = {
        # município inteiro: todas as matrículas do INEP, inclusive as não localizadas num bairro
        "mat_inep": mat_inep, "cob_municipio": arred(mat_inep / cri, 4),
        "def_municipio_inep": arred(max(0, META_PNE * cri - mat_inep)),
        "mat_nao_loc": oferta["mat_nao_localizadas"], "esc_nao_loc": oferta["escolas_nao_localizadas"],
        "escolas": oferta["escolas_inep"],
        "validacao": oferta["validacao_concordancia"], "validacao_n": oferta["validacao_n"],
        # soma dos bairros: só matrículas localizadas
        "cri": arred(cri), "mat": arred(mat), "grat": arred(grat),
        "pub": arred(b.mat_publica.sum()), "conv": arred(b.mat_conveniada.sum()),
        "priv": arred(b.mat_privada.sum()), "uni": arred(b.unidades.sum()),
        "cob": arred(mat / cri, 4), "cobg": arred(grat / cri, 4),
        "def_municipio": arred(max(0, META_PNE * cri - mat)),
        "def_bairros": arred(b.deficit_vagas.sum()),
        "defg_bairros": arred(b.deficit_vagas_gratuitas.sum()),
        "n_bairros": len(b), "n_abaixo": int((b.cobertura_total < META_PNE).sum()),
        "n_prio": len(prio), "cri_prio": arred(prio.criancas_0a3.sum()),
        "def_prio": arred(prio.deficit_vagas.sum()),
        "renda_ref": arred(b.renda_mediana_resp.median()),
    }

    # Tamanho de uma creche nova no simulador: matrículas de creche por unidade da rede pública hoje
    escolas = pd.read_csv(PROCESSED / "creches_por_escola.csv")
    pub = escolas.loc[escolas.rede == "publica", "matriculas_creche"]
    capacidade = {
        "n": int(len(pub)),
        "p25": arred(pub.quantile(0.25)),
        "mediana": arred(pub.median()),
        "p75": arred(pub.quantile(0.75)),
    }

    dados = {
        "gerado_em": date.today().isoformat(),
        "ano_censo_escolar": ANO_CENSO_ESCOLAR,
        "ano_censo_demografico": 2022,
        "meta": META_PNE,
        "fator_0a3": json.loads((INTERIM / "parametros.json").read_text())["fator_0a3"],
        "capacidade": capacidade,
        "totais": totais,
        "aps": aps,
        "bairros": bairros,
        "geo": geometria(b),
    }
    texto = json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
    destino = SITE_DATA / "dados.js"
    destino.write_text(f"window.DADOS={texto};\n", encoding="utf-8")
    print(f"Salvo {destino} ({destino.stat().st_size / 1024:.0f} KB)")
    print(json.dumps(totais, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
