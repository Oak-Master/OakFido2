"""Gera imagem FAT12 read-only em header C para o USB MSC do OakFido2."""
from pathlib import Path
import math
import struct

import zipfile

WEB_DIR = Path(__file__).resolve().parent
REPO_ROOT = WEB_DIR.parent
EXT_DIR = REPO_ROOT / "brave-extension"
OUT_H = REPO_ROOT / "pico-keys-sdk" / "src" / "usb" / "msc" / "msc_disk_image.h"

# Empacota a extensao Brave sem VAULT.ENC (seguranca em PCs de terceiros)
ext_zip = WEB_DIR / "EXT.ZIP"
with zipfile.ZipFile(ext_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for p in sorted(EXT_DIR.iterdir()):
        if p.is_file() and p.name.upper() != "VAULT.ENC":
            zf.write(p, arcname=p.name)

FILES = [
    ("index.html", "INDEX   HTM"),
    ("style.css", "STYLE   CSS"),
    ("webccid.js", "WEBCCID JS "),
    ("icons.js", "ICONS   JS "),
    ("app.js", "APP     JS "),
    ("OakFido2-Config.cmd", "OAKCONF CMD"),
    ("EXT.ZIP", "EXT     ZIP"),
    ("INSTEXT.CMD", "INSTEXT CMD"),
]
if (WEB_DIR / "VAULT.ENC").exists():
    FILES.append(("VAULT.ENC", "VAULT   ENC"))

SECTOR_SIZE = 512
TOTAL_SECTORS = 256  # 128 KB
RESERVED_SECTORS = 1
NUM_FATS = 1
FAT_SECTORS = 1
ROOT_ENTRIES = 32
ROOT_DIR_SECTORS = (ROOT_ENTRIES * 32) // SECTOR_SIZE  # 2 setores
DATA_START_SECTOR = RESERVED_SECTORS + NUM_FATS * FAT_SECTORS + ROOT_DIR_SECTORS  # setor 4

img = bytearray(TOTAL_SECTORS * SECTOR_SIZE)

# Boot Sector (BPB FAT12)
boot = bytearray(512)
boot[0:3] = b"\xEB\x3C\x90"
boot[3:11] = b"MSDOS5.0"
struct.pack_into("<H", boot, 11, SECTOR_SIZE)
boot[13] = 1  # SecPerClus
struct.pack_into("<H", boot, 14, RESERVED_SECTORS)
boot[16] = NUM_FATS
struct.pack_into("<H", boot, 17, ROOT_ENTRIES)
struct.pack_into("<H", boot, 19, TOTAL_SECTORS)
boot[21] = 0xF8  # Media
struct.pack_into("<H", boot, 22, FAT_SECTORS)
struct.pack_into("<H", boot, 24, 32)  # SecPerTrk
struct.pack_into("<H", boot, 26, 1)   # NumHeads
boot[36] = 0x80
boot[38] = 0x29
struct.pack_into("<I", boot, 39, 0x20261205)  # Volume ID
boot[43:54] = b"OAKFIDO2   "
boot[54:62] = b"FAT12   "
boot[510:512] = b"\x55\xAA"
img[0:512] = boot

# FAT12 table (setor 1)
fat = bytearray(FAT_SECTORS * SECTOR_SIZE)
fat[0:3] = b"\xF8\xFF\xFF"

def set_fat12(cluster: int, val: int) -> None:
    off = (cluster * 3) // 2
    if cluster % 2 == 0:
        fat[off] = val & 0xFF
        fat[off + 1] = (fat[off + 1] & 0xF0) | ((val >> 8) & 0x0F)
    else:
        fat[off] = (fat[off] & 0x0F) | ((val << 4) & 0xF0)
        fat[off + 1] = (val >> 4) & 0xFF

# Root Directory (setores 2..3)
root = bytearray(ROOT_DIR_SECTORS * SECTOR_SIZE)
# Volume label entry
root[0:11] = b"OAKFIDO2   "
root[11] = 0x08

next_cluster = 2
entry_idx = 1

for filename, short_name in FILES:
    data = (WEB_DIR / filename).read_bytes()
    clusters_needed = max(1, math.ceil(len(data) / SECTOR_SIZE))
    start_cluster = next_cluster

    for c in range(clusters_needed):
        cur = next_cluster
        is_last = (c == clusters_needed - 1)
        set_fat12(cur, 0xFFF if is_last else cur + 1)
        sector_idx = DATA_START_SECTOR + (cur - 2)
        if sector_idx >= TOTAL_SECTORS:
            raise RuntimeError("Imagem FAT12 pequena demais para os arquivos!")
        chunk = data[c * SECTOR_SIZE : (c + 1) * SECTOR_SIZE]
        img[sector_idx * SECTOR_SIZE : sector_idx * SECTOR_SIZE + len(chunk)] = chunk
        next_cluster += 1

    off = entry_idx * 32
    root[off : off + 11] = short_name.encode("ascii")
    root[off + 11] = 0x01  # Read-only
    struct.pack_into("<H", root, off + 26, start_cluster)
    struct.pack_into("<I", root, off + 28, len(data))
    entry_idx += 1

img[RESERVED_SECTORS * SECTOR_SIZE : (RESERVED_SECTORS + FAT_SECTORS) * SECTOR_SIZE] = fat
img[(RESERVED_SECTORS + FAT_SECTORS) * SECTOR_SIZE : DATA_START_SECTOR * SECTOR_SIZE] = root

OUT_H.parent.mkdir(parents=True, exist_ok=True)
with OUT_H.open("w", encoding="utf-8") as f:
    f.write("#ifndef _MSC_DISK_IMAGE_H_\n#define _MSC_DISK_IMAGE_H_\n\n#include <stdint.h>\n\n")
    f.write(f"#define MSC_DISK_SECTOR_SIZE {SECTOR_SIZE}\n")
    f.write(f"#define MSC_DISK_SECTOR_COUNT {TOTAL_SECTORS}\n\n")
    f.write("static const uint8_t msc_disk_img[MSC_DISK_SECTOR_COUNT * MSC_DISK_SECTOR_SIZE] = {\n")
    for i in range(0, len(img), 16):
        line = ", ".join(f"0x{b:02X}" for b in img[i : i + 16])
        f.write(f"    {line},\n")
    f.write("};\n\n#endif\n")

print(f"FAT12 gerada: {TOTAL_SECTORS * SECTOR_SIZE} bytes | Clusters usados: {next_cluster - 2}/{TOTAL_SECTORS - DATA_START_SECTOR}")
