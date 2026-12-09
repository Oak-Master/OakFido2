"""Criptografa um CSV de senhas (formato Chrome/Brave: name,url,username,password)
com AES-256-GCM (PBKDF2 310k) para gerar VAULT.ENC e atualizar a FAT12 do OakFido2."""
import base64
import csv
import getpass
import gzip
import json
import os
import subprocess
import sys
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

WEB_DIR = Path(__file__).resolve().parent
OUT_PATH = WEB_DIR / "VAULT.ENC"
BUILD_FAT = WEB_DIR / "build_fat12.py"


def main() -> None:
    if len(sys.argv) < 2:
        csv_input = input("Caminho do CSV de senhas exportado do navegador: ").strip().strip('"')
    else:
        csv_input = sys.argv[1]

    csv_path = Path(csv_input)
    if not csv_path.exists():
        raise SystemExit(f"Arquivo nao encontrado: {csv_path}")

    entries = []
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            entries.append({
                "t": (row.get("name") or "").strip(),
                "l": (row.get("url") or "").strip(),
                "u": (row.get("username") or "").strip(),
                "p": row.get("password") or "",
            })

    p1 = getpass.getpass("Digite a Senha Mestra para o Cofre do OakFido2: ")
    p2 = getpass.getpass("Confirme a Senha Mestra: ")
    if not p1 or p1 != p2:
        raise SystemExit("Senhas vazias ou nao conferem.")

    raw_gz = gzip.compress(json.dumps(entries, separators=(",", ":")).encode("utf-8"), compresslevel=9)
    salt = os.urandom(16)
    iv = os.urandom(12)
    iterations = 310000

    kdf = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=iterations)
    key = kdf.derive(p1.encode("utf-8"))
    ct = AESGCM(key).encrypt(iv, raw_gz, None)

    pkg = {
        "v": 1,
        "iter": iterations,
        "salt": base64.b64encode(salt).decode("ascii"),
        "iv": base64.b64encode(iv).decode("ascii"),
        "ct": base64.b64encode(ct).decode("ascii"),
    }
    OUT_PATH.write_text(json.dumps(pkg, separators=(",", ":")), encoding="utf-8")
    print(f"Cofre criptografado salvo ({len(entries)} senhas, {OUT_PATH.stat().st_size} bytes).")
    subprocess.run([sys.executable, str(BUILD_FAT)], check=True)


if __name__ == "__main__":
    main()
