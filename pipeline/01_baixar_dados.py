"""Baixa os dados brutos de fontes oficiais para data/raw/.

Arquivos que já existem são pulados. Downloads interrompidos são retomados.
Uso: uv run python pipeline/01_baixar_dados.py
"""

import subprocess
import sys

from config import FONTES, RAW


def baixar(nome: str, url: str) -> None:
    destino = RAW / nome
    if destino.exists():
        print(f"  já existe: {nome}")
        return
    parcial = destino.with_suffix(destino.suffix + ".part")
    print(f"  baixando: {nome}")
    # curl retoma downloads parciais (-C -), útil para o arquivo do INEP (~500 MB)
    subprocess.run(
        ["curl", "-sS", "--fail", "-L", "--retry", "5", "-C", "-", "-o", str(parcial), url],
        check=True,
    )
    parcial.rename(destino)


def main() -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    print(f"Baixando {len(FONTES)} arquivos para {RAW}")
    for nome, url in FONTES.items():
        try:
            baixar(nome, url)
        except subprocess.CalledProcessError as erro:
            print(f"  ERRO em {nome}: {erro}", file=sys.stderr)
            raise


if __name__ == "__main__":
    main()
