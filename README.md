# Onde faltam creches no Rio

Análise da oferta de creches para crianças de 0 a 3 anos em cada um dos 162 bairros do município do Rio de Janeiro, comparada com a meta do Plano Nacional de Educação: matricular em creche pelo menos 50% das crianças dessa idade.

O resultado é um site estático com mapa interativo, ranking de bairros, relação entre renda e cobertura, um simulador de onde abrir creches novas e uma tabela com todos os bairros. Tudo é gerado por scripts em Python a partir de dados oficiais.

## Principais resultados

- O município está **quase na meta**: 49,5% das 239.764 crianças de 0 a 3 anos estão matriculadas em creche (118.652 matrículas, Censo Escolar 2025).
- Mas as vagas não estão onde as crianças moram: **86 dos 162 bairros** estão abaixo da meta, e neles faltam **19.276 vagas**.
- **82% dessas vagas** faltam em bairros com renda mediana do responsável pelo domicílio de até R$ 2.000.
- Jacarepaguá sozinho responde por 2.846 vagas (15% do total). Em seguida vêm Maré, Bangu, Guaratiba, Senador Camará, Rocinha, Itanhangá, Complexo do Alemão e Jacarezinho.
- Considerando só vagas gratuitas (rede pública + conveniadas), a cobertura do município cai para 37%.

## Como resolver

O site traz três caminhos calculados com os dados e um simulador de onde abrir creches:

1. **Abrir creches novas:** 202 creches do tamanho típico da rede pública (94 vagas, a mediana das unidades) cobrem 94% do déficit, em 68 bairros. 168 delas ficam nos bairros prioritários.
2. **Ampliar o que já existe:** as 1.118 vagas restantes estão em bairros onde falta menos de meia creche. Turmas a mais ou convênios dão conta.
3. **Conveniar vagas particulares:** em 9 bairros com renda mediana de até R$ 2.000 que só batem a meta somando as creches pagas (Campo Grande é o maior), convênios tornariam gratuitas cerca de 2.000 vagas que já existem.

No simulador, cada creche vai para o bairro onde faltam mais vagas naquele momento, primeiro entre os prioritários. Um bairro deixa de receber creches quando falta menos de meia creche para a meta.

## Como cada creche foi localizada

Os microdados de 2025 trazem matrículas por escola, mas não o endereço. Para atribuir cada escola a um bairro:

1. **Rede municipal** (40% das matrículas): o código de designação no nome da escola no INEP casa com a camada de unidades da SME, que tem coordenadas.
2. **Demais escolas** (58%): bairro do endereço informado ao INEP em 2024 (ou 2023), comparado com os nomes do IBGE e uma tabela de grafias alternativas.
3. **Endereços ambíguos** (0,3%): bairro do CEP, consultado no ViaCEP.

Na rede municipal, onde há as duas fontes, o bairro do endereço coincide com o da coordenada em 83,7% das escolas; 97% das diferenças são entre bairros vizinhos. 1.686 matrículas (1,4%), de 50 escolas abertas em 2025, ficaram sem bairro e só entram no total do município.


## Fontes de dados

| Dado | Fonte | Nível |
|---|---|---|
| Crianças de 0 a 4 anos, população | IBGE, Censo Demográfico 2022, agregados por bairro | bairro |
| Proporção de 0 a 3 anos dentro de 0 a 4 | IBGE, SIDRA tabela 9514 (idade simples) | município |
| Renda mediana do responsável pelo domicílio | IBGE, Censo 2022, agregados de rendimento por bairro | bairro |
| Matrículas em creche por escola | INEP, microdados do Censo Escolar 2025 | escola |
| Endereço das escolas | INEP, microdados do Censo Escolar 2024 e 2023 | escola |
| Limites dos bairros | IBGE, malha de bairros do Censo 2022 | bairro |
| Regiões Administrativas e Áreas de Planejamento | Prefeitura do Rio (IPP), limites administrativos | bairro |
| Localização das unidades municipais | Prefeitura do Rio (SME), escolas municipais | unidade |

## Metodologia

- **Cobertura** = matrículas em creche nas escolas do bairro ÷ crianças de 0 a 3 anos que moram no bairro.
- **Vagas que faltam** = máx(0, 50% × crianças de 0 a 3 anos − matrículas em creche).
- **Vagas gratuitas** = matrículas na rede pública + em creches privadas conveniadas com o poder público.
- **Bairro prioritário** = cobertura abaixo de 50% **e** renda mediana do responsável igual ou abaixo da mediana entre os bairros.

### Limites

- Matrículas são contadas no bairro da creche; crianças, no bairro onde moram. Quem usa creche perto do trabalho infla a cobertura de bairros centrais. Por isso o site também mostra os números por Área de Planejamento.
- A população infantil é de 2022 e as matrículas, de 2025. Com a queda dos nascimentos, a cobertura real tende a ser um pouco maior que a calculada.
- Endereços de escolas em favelas costumam citar o bairro vizinho (Bonsucesso em vez de Maré). Para creches privadas e conveniadas, isso pode subestimar a oferta em favelas que são bairros oficiais.
- Cobertura mede vagas ocupadas, não a procura das famílias. A fila de espera da rede municipal não está incluída.
- A idade simples só existe no nível municipal, então a mesma proporção de 0 a 3 anos dentro de 0 a 4 é aplicada a todos os bairros.

## Como reproduzir

Requer [uv](https://docs.astral.sh/uv/) (ele instala o Python 3.12 e as dependências).

```bash
uv sync
uv run python pipeline/01_baixar_dados.py     # ~1 GB, quase tudo é Censo Escolar (2025, 2024 e 2023)
uv run python pipeline/02_demanda.py
uv run python pipeline/03_oferta.py
uv run python pipeline/04_indicadores.py
uv run python pipeline/05_exportar_site.py
```

Depois, abra `site/index.html` no navegador. O site não precisa de servidor.

Ou sirva com Docker:

```bash
docker build -t deficit-creches-rio .
docker run -d --name deficit-creches-rio -p 8080:80 deficit-creches-rio
# http://localhost:8080
```

## Estrutura

```
pipeline/            scripts numerados, do download ao site
data/raw/            dados brutos baixados (fora do git)
data/interim/        etapas intermediárias (fora do git)
data/processed/      indicadores por bairro e creches por escola (CSV)
site/                página estática (index.html, app.js, data/dados.js)
```
