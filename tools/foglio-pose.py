"""Compone il foglio unico 4x2 delle 8 pose estreme: docs/g8/blender/pose/pose-<genere>-foglio.jpg.

Uso: python tools/foglio-pose.py [uomo] [donna]
Legge le didascalie da tools/blender/pose.py e unisce i provini JPEG (pose-<genere>-<n>-<nome>.jpg).
Serve Pillow (come tools/glb-webp.py): dentro Blender PIL non c'è, quindi lo richiama pose.py con Python normale.
"""
import os
import re
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
POSE = os.path.join(ROOT, "tools", "blender", "pose.py")
OUT = os.path.join(ROOT, "docs", "g8", "blender", "pose")
CW, CH, CD = 480, 600, 40
FONDO = (24, 26, 30)


def didascalie():
    src = open(POSE, encoding="utf-8").read()
    voci = re.findall(r'^    \("([a-z]+)", "([^"]+)"', src, re.M)
    if len(voci) != 8:
        raise SystemExit(f"attese 8 pose in pose.py, trovate {len(voci)}")
    return voci


def foglio(key, voci):
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 24)
    except Exception:  # noqa: BLE001
        font = ImageFont.load_default()
    celle = []
    for i, (nome, did) in enumerate(voci, 1):
        src = os.path.join(OUT, f"pose-{key}-{i}-{nome}.jpg")
        im = Image.open(src).convert("RGB").resize((CW, CH), Image.LANCZOS)
        cella = Image.new("RGB", (CW, CH + CD), FONDO)
        cella.paste(im, (0, 0))
        d = ImageDraw.Draw(cella)
        t = f"{i}. {did}"
        w = d.textlength(t, font=font)
        d.text(((CW - w) / 2, CH + 7), t, fill=(235, 235, 235), font=font)
        celle.append(cella)
    sheet = Image.new("RGB", (4 * CW, 2 * (CH + CD)), FONDO)
    for i, c in enumerate(celle):
        sheet.paste(c, ((i % 4) * CW, (i // 4) * (CH + CD)))
    out = os.path.join(OUT, f"pose-{key}-foglio.jpg")
    sheet.save(out, "JPEG", quality=88, optimize=True)
    print("FOGLIO", os.path.relpath(out, ROOT), sheet.size, round(os.path.getsize(out) / 1024), "KB")


def main():
    chiavi = [a for a in sys.argv[1:] if a in ("uomo", "donna")] or ["uomo", "donna"]
    voci = didascalie()
    for k in chiavi:
        foglio(k, voci)


if __name__ == "__main__":
    main()
