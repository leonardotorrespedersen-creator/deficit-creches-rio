# Onde faltam creches no Rio

Análise da oferta de creches para crianças de 0 a 3 anos em cada um dos 162 bairros do município do Rio de Janeiro, comparada com a meta do Plano Nacional de Educação: matricular em creche pelo menos 50% das crianças dessa idade.

O resultado é um site estático com mapa interativo, ranking de bairros, relação entre renda e cobertura, e uma tabela com todos os bairros. Tudo é gerado por scripts em Python a partir de dados oficiais.

<!-- RESULTADOS -->

## Fontes de dados

| Dado | Fonte | Nível |
|---|---|---|
| Crianças de 0 a 4 anos, população | IBGE, Censo Demográfico 2022, agregados por bairro | bairro |
| Proporção de 0 a 3 anos dentro de 0 a 4 | IBGE, SIDRA tabela 9514 (idade simples) | município |
| Renda mediana do responsável pelo domicílio | IBGE, Censo 2022, agregados de rendimento por bairro | bairro |
| Matrículas em creche por escola | INEP, microdados do Censo Escolar 2025 | escola |
| Limites dos bairros | IBGE, malha de bairros do Censo 2022 | bairro |
| Regiões Administrativas e Áreas de Planejamento | Prefeitura do Rio (IPP), limites administrativos | bairro |
| Localização das unidades municipais | Prefeitura do Rio (SME), escolas municipais | unidade |

## Metodologia

- **Cobertura** = matrículas em creche nas escolas do bairro ÷ crianças de 0 a 3 anos que moram no bairro.
- **Vagas que faltam** = máx(0, 50% × crianças de 0 a 3 anos − matrículas em creche).
- **Vagas gratuitas** = matrículas na rede pública + em creches privadas conveniadas com o poder público.
- **Bairro prioritário** = cobertura abaixo de 50% **e** renda mediana do responsável abaixo da mediana entre os bairros.

### Limites

- Matrículas são contadas no bairro da creche; crianças, no bairro onde moram. Quem usa creche perto do trabalho infla a cobertura de bairros centrais. Por isso o site também mostra os números por Área de Planejamento.
- A população infantil é de 2022 e as matrículas, de 2025. Com a queda dos nascimentos, a cobertura real tende a ser um pouco maior que a calculada.
- Cobertura mede vagas ocupadas, não a procura das famílias. A fila de espera da rede municipal não está incluída.
- A idade simples só existe no nível municipal, então a mesma proporção de 0 a 3 anos dentro de 0 a 4 é aplicada a todos os bairros.

## Como reproduzir

Requer [uv](https://docs.astral.sh/uv/) (ele instala o Python 3.12 e as dependências).

```bash
uv sync
uv run python pipeline/01_baixar_dados.py     # ~600 MB, a maior parte é o Censo Escolar
uv run python pipeline/02_demanda.py
uv run python pipeline/03_oferta.py
uv run python pipeline/04_indicadores.py
uv run python pipeline/05_exportar_site.py
```

Depois, abra `site/index.html` no navegador. O site não precisa de servidor.

## Estrutura

```
pipeline/            scripts numerados, do download ao site
data/raw/            dados brutos baixados (fora do git)
data/interim/        etapas intermediárias (fora do git)
data/processed/      indicadores finais por bairro (CSV e GeoPackage)
site/                página estática (index.html, app.js, data/dados.js)
```
