"""Indicadores por bairro: cobertura de creche, vagas que faltam e prioridade.

Entradas: data/interim/bairros_demanda.gpkg, data/interim/oferta_bairro.csv
Saídas:   data/processed/indicadores_bairros.csv
          data/processed/indicadores_bairros.gpkg
"""

import geopandas as gpd
import numpy as np
import pandas as pd

from config import INTERIM, META_PNE, PROCESSED

COLS_OFERTA = ["mat_total", "mat_publica", "mat_conveniada", "mat_privada", "unidades"]


def carregar() -> gpd.GeoDataFrame:
    bairros = gpd.read_file(INTERIM / "bairros_demanda.gpkg")
    oferta = pd.read_csv(INTERIM / "oferta_bairro.csv", dtype={"CD_BAIRRO": str})
    b = bairros.merge(oferta, on="CD_BAIRRO", how="left")
    b[COLS_OFERTA] = b[COLS_OFERTA].fillna(0).astype(int)
    return b


def calcular(b: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    b = b.copy()
    # oferta gratuita = rede pública + privadas conveniadas com o poder público
    b["mat_gratuita"] = b["mat_publica"] + b["mat_conveniada"]

    # Taxa de atendimento: matrículas em creche no bairro / crianças de 0 a 3 anos que moram nele.
    # É a mesma definição do indicador da Meta 1 do PNE, aplicada ao território do bairro.
    b["cobertura_total"] = b["mat_total"] / b["criancas_0a3"]
    b["cobertura_gratuita"] = b["mat_gratuita"] / b["criancas_0a3"]

    # Vagas que faltam para o bairro atingir a meta do PNE (50% das crianças de 0 a 3 anos)
    b["vagas_meta"] = META_PNE * b["criancas_0a3"]
    b["deficit_vagas"] = (b["vagas_meta"] - b["mat_total"]).clip(lower=0)
    b["deficit_vagas_gratuitas"] = (b["vagas_meta"] - b["mat_gratuita"]).clip(lower=0)

    # Prioridade: cruza o déficit com a renda. Usamos a renda mediana dos responsáveis
    # pelo domicílio (Censo 2022) e comparamos com a mediana entre os bairros.
    renda_ref = b["renda_mediana_resp"].median()
    abaixo_meta = b["cobertura_total"] < META_PNE
    renda_baixa = b["renda_mediana_resp"] <= renda_ref
    b["grupo"] = np.select(
        [abaixo_meta & renda_baixa, abaixo_meta & ~renda_baixa, ~abaixo_meta & renda_baixa],
        ["Abaixo da meta, renda baixa", "Abaixo da meta, renda alta", "Na meta, renda baixa"],
        default="Na meta, renda alta",
    )
    b["prioridade"] = abaixo_meta & renda_baixa
    b["rank_deficit"] = b["deficit_vagas"].rank(ascending=False, method="min").astype(int)
    return b


def resumo(b: gpd.GeoDataFrame) -> None:
    cri = b["criancas_0a3"].sum()
    mat = b["mat_total"].sum()
    grat = b["mat_gratuita"].sum()
    print(f"Crianças 0-3 (est.):        {cri:>10,.0f}")
    print(f"Matrículas em creche:       {mat:>10,.0f}  ({mat / cri:.1%})")
    print(f"  gratuitas (púb.+conv.):   {grat:>10,.0f}  ({grat / cri:.1%})")
    print(f"Vagas p/ meta no município: {max(0, META_PNE * cri - mat):>10,.0f}")
    print(f"Soma dos déficits por bairro:{b['deficit_vagas'].sum():>9,.0f}")
    print(f"Bairros abaixo da meta:     {(b['cobertura_total'] < META_PNE).sum():>10} de {len(b)}")
    print(f"Bairros prioritários:       {b['prioridade'].sum():>10}")
    print("\nTop 10 déficit absoluto:")
    cols = ["NM_BAIRRO", "RA", "criancas_0a3", "mat_total", "cobertura_total", "deficit_vagas", "renda_mediana_resp"]
    print(b.sort_values("deficit_vagas", ascending=False)[cols].head(10).round(2).to_string(index=False))


def main() -> None:
    PROCESSED.mkdir(parents=True, exist_ok=True)
    b = calcular(carregar())
    resumo(b)
    b.drop(columns="geometry").to_csv(PROCESSED / "indicadores_bairros.csv", index=False)
    b.to_file(PROCESSED / "indicadores_bairros.gpkg", driver="GPKG")
    print("\nSalvo em", PROCESSED)


if __name__ == "__main__":
    main()
