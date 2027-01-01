# Extract the 12 Gioca day-card thumbnails from the real TV clips (one frame per venue and time of day).
# Keeps the cards faithful to the moving footage shown behind them.
# Needs ffmpeg and Pillow (PIL). Uso: python tools/menu-thumbnails.py [public/menu/venues]
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

src_dir = Path(sys.argv[1] if len(sys.argv) > 1 else 'public/menu/venues')
times = ('giorno', 'tramonto', 'notte')
venues = ('hard', 'clay', 'grass', 'indoor')
with tempfile.TemporaryDirectory() as tmp:
    for venue in venues:
        for time in times:
            clip = src_dir / f'{venue}-{time}-tv.webm'
            if not clip.exists():
                print('MANCA', clip)
                continue
            frame = Path(tmp) / f'{venue}-{time}.png'
            subprocess.run(
                ['ffmpeg', '-y', '-v', 'error', '-ss', '1.1', '-i', str(clip), '-frames:v', '1', str(frame)],
                check=True,
            )
            im = Image.open(frame).convert('RGB')
            if im.width > 640:
                im = im.resize((640, round(im.height * 640 / im.width)), Image.LANCZOS)
            out = src_dir / f'{venue}-{time}.webp'
            im.save(out, 'WEBP', quality=78, method=6)
            print('MINIATURA', out.name, im.size, f'{out.stat().st_size // 1024} KB')
