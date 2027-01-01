# Convert the PNG captures written by tools/menu-shots.mjs into the 1600 px WebP menu backdrops.
# Needs Pillow (PIL). Uso: python tools/menu-webp.py [public/menu/venues]
from pathlib import Path
from PIL import Image
import sys

src = Path(sys.argv[1] if len(sys.argv) > 1 else 'public/menu/venues')
for p in sorted(src.glob('*.png')):
    im = Image.open(p).convert('RGB')
    if im.width > 1600:
        im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
    out = src / (p.stem + '.webp')
    im.save(out, 'WEBP', quality=82, method=6)
    p.unlink()
    print(f'{out.name}: {out.stat().st_size // 1024} KB')
