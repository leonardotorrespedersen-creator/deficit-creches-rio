"""Configurações compartilhadas pelo pipeline."""

from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
RAW = RAIZ / "data" / "raw"
INTERIM = RAIZ / "data" / "interim"
PROCESSED = RAIZ / "data" / "processed"
SITE_DATA = RAIZ / "site" / "data"

COD_MUN_RIO = "3304557"
ANO_CENSO_ESCOLAR = 2025

# Meta 1 do Plano Nacional de Educação (Lei 13.005/2014): atender, em creches,
# no mínimo 50% das crianças de 0 a 3 anos.
META_PNE = 0.50

IBGE_FTP = "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022"
AGREG = f"{IBGE_FTP}/Agregados_por_Setores_Censitarios"
RENDA = f"{IBGE_FTP}/Agregados_por_Setores_Censitarios_Rendimento_do_Responsavel"
PCRJ_GEO = "https://pgeo3.rio.rj.gov.br/arcgis/rest/services"

# arquivo local -> URL de origem
FONTES = {
    # IBGE, Censo 2022: agregados por bairro
    "Agregados_por_bairros_demografia_BR.zip":
        f"{AGREG}/Agregados_por_Bairro_csv/Agregados_por_bairros_demografia_BR.zip",
    "Agregados_por_bairros_basico_BR_20260520.zip":
        f"{AGREG}/Agregados_por_Bairro_csv/Agregados_por_bairros_basico_BR_20260520.zip",
    "Agregados_por_bairros_renda_responsavel_BR_20260508_csv.zip":
        f"{RENDA}/Agregados_por_bairros_renda_responsavel_BR_20260508_csv.zip",
    "dicionario_de_dados_agregados_por_setores_censitarios_20261113.xlsx":
        f"{AGREG}/dicionario_de_dados_agregados_por_setores_censitarios_20261113.xlsx",
    "dicionario_de_dados_renda_responsavel_20260508.xlsx":
        f"{RENDA}/dicionario_de_dados_renda_responsavel_20260508.xlsx",
    # IBGE, Censo 2022: malha de bairros com atributos (RJ)
    "RJ_bairros_CD2022.gpkg":
        f"{AGREG}/malha_com_atributos/bairros/gpkg/UF/RJ/RJ_bairros_CD2022.gpkg",
    # IBGE SIDRA, tabela 9514: população por idade simples, município do Rio
    "sidra_9514_rio_0a4.json":
        "https://apisidra.ibge.gov.br/values/t/9514/n6/3304557/v/93/p/2022"
        "/c2/6794/c287/93070,6557,6558,6559,6560,6561/f/n",
    # INEP, Censo Escolar: microdados (escolas e matrículas)
    f"microdados_censo_escolar_{ANO_CENSO_ESCOLAR}_.zip":
        f"https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_{ANO_CENSO_ESCOLAR}_.zip",
    # INEP, microdados 2024 e 2023: os últimos que trazem o endereço das escolas
    "microdados_censo_escolar_2024.zip":
        "https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_2024.zip",
    "microdados_censo_escolar_2023.zip":
        "https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_2023.zip",
    # Prefeitura do Rio (IPP/SME): bairros com RA/AP e unidades escolares municipais
    "rio_bairros_pcrj.geojson":
        f"{PCRJ_GEO}/Cartografia/Limites_administrativos/MapServer/4/query"
        "?where=1%3D1&outFields=*&outSR=4326&f=geojson",
    "rio_escolas_sme.geojson":
        f"{PCRJ_GEO}/Educacao/SME/MapServer/1/query"
        "?where=1%3D1&outFields=*&outSR=4326&f=geojson",
}
