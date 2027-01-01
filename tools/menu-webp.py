# Convert the PNG captures written by tools/menu-shots.mjs into 640 px WebP card thumbnails.
# (The animated menu backdrops are recorded by tools/menu-videos.mjs.)
# Needs Pillow (PIL). Uso: python tools/menu-webp.py [public/menu/venues]
from pathlib import Path
from PIL import Image
import sys

src = Path(sys.argv[1] if len(sys.argv) > 1 else 'public/menu/venues')
for p in sorted(src.glob('*.png')):
    im = Image.open(p).convert('RGB')
    if im.width > 640:
        im = im.resize((640, round(im.height * 640 / im.width)), Image.LANCZOS)
    out = src / (p.stem + '.webp')
    im.save(out, 'WEBP', quality=78, method=6)
    p.unlink()
    print(f'{out.name}: {out.stat().st_size // 1024} KB')
