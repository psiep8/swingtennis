"""Costruisce il manto di terra battuta mescolando tre foto CC0 (Poly Haven + Meshy) e un GLB pronto per il gioco.

Uso: python tools/build_clay.py <sand_diff> <mud_diff> <mud_nor> <mud_arm> <clay_diff> <uscita.glb>

Sorgenti (2K JPG):
- Red Sand, Rohit Seervi, Poly Haven CC0: https://polyhaven.com/a/red_sand  (sabbia finissima, quasi liscia: dà il tono di fondo)
- Red Mud Stones, Rob Tuytel, Poly Haven CC0: https://polyhaven.com/a/red_mud_stones  (terra rossa compatta: crepe e grana)
- Red Clay Soil, Meshy CC0: https://www.meshy.ai/textures/ground/red-clay-soil  (zolle e briciole di argilla rossa)

Come in mescola (in luce lineare):
- la luminanza di ogni foto è normalizzata alla propria media; quella di Red Mud Stones e Red Clay Soil è limitata
  a ±22–28% così i sassi chiari e le crepe nere non diventano "pietruzze", resta solo la grana della terra;
- il colore è quello arancio-rosso del campo (media sRGB 200, 88, 44) con una lieve variazione di tinta presa dalle foto;
- normali e ARM (rugosità) vengono da Red Mud Stones, ridotti a 1024 da tools/build_ground.py.
Stampa anche la luminanza lineare media del manto (serve al gioco per le macchie larghe di secco/umido).
"""
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

SIDE = 2048
TARGET = (200, 88, 44)  # sRGB medio del manto (foto 07-08 del proprietario, prima della luce del gioco)


def to_linear(a):
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def to_srgb(a):
    a = np.clip(a, 0.0, 1.0)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def load_lin(path):
    im = Image.open(path).convert("RGB").resize((SIDE, SIDE), Image.LANCZOS)
    return to_linear(np.asarray(im).astype(np.float64) / 255.0)


def lum(a):
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


def chroma(a):
    y = lum(a)
    c = a / np.maximum(y, 1e-3)[..., None]
    c = np.clip(c, 0.4, 2.5)
    return c / c.reshape(-1, 3).mean(0)


def main():
    sand_p, mud_d, mud_n, mud_a, clay_p, out = sys.argv[1:7]
    S = load_lin(sand_p)
    M = load_lin(mud_d)
    R = load_lin(clay_p)
    yS = lum(S) / lum(S).mean()
    yM = lum(M)
    yR = lum(R)
    dM = np.clip(yM / yM.mean(), 0.72, 1 / 0.72)
    dR = np.clip(yR / yR.mean(), 0.78, 1 / 0.78)
    # Grana: sabbia fine (0.22) + terra rossa (0.66) + argilla a zolle (0.50).
    F = (yS**0.22) * (dM**0.66) * (dR**0.50)
    C = (1.0 + (chroma(M) - 1.0) * 0.30) * (1.0 + (chroma(R) - 1.0) * 0.15)
    T = to_linear(np.array(TARGET) / 255.0)
    raw = T[None, None, :] * F[..., None] * C
    raw *= T / raw.reshape(-1, 3).mean(0)
    srgb = to_srgb(raw)
    img = Image.fromarray((srgb * 255 + 0.5).astype(np.uint8))
    tmp = tempfile.mkdtemp(prefix="clay-build-")
    diff_j = os.path.join(tmp, "clay-diff.jpg")
    nor_j = os.path.join(tmp, "clay-nor.jpg")
    arm_j = os.path.join(tmp, "clay-arm.jpg")
    img.save(diff_j, quality=93)
    Image.open(mud_n).convert("RGB").save(nor_j, quality=93)
    Image.open(mud_a).convert("RGB").save(arm_j, quality=93)
    here = os.path.dirname(os.path.abspath(__file__))
    plain = os.path.join(tmp, "clay-plain.glb")
    subprocess.run([sys.executable, os.path.join(here, "build_ground.py"), diff_j, nor_j, arm_j, plain], check=True)
    # Dieta asset (tests/diet.test.ts): ogni GLB in public/models deve essere compresso con meshopt (gltfpack -cc).
    # gltfpack aggiunge un KHR_texture_transform: il gioco riporta repeat a 1 su ogni texture della terra (nature.ts).
    npx = "npx.cmd" if os.name == "nt" else "npx"
    subprocess.run([npx, "--no-install", "gltfpack", "-i", plain, "-o", out, "-cc", "-kn"], check=True)
    print("gltfpack:", os.path.getsize(out) // 1024, "KB")
    a = srgb.reshape(-1, 3) * 255
    y_lin = float(lum(raw).mean())
    print("manto: media sRGB", [round(v) for v in a.mean(0)], "scarto", [round(v, 1) for v in a.std(0)])
    print("luminanza lineare media (uPatchMean):", round(y_lin, 4))


main()
