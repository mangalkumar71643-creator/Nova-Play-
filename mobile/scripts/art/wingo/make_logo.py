"""The NovaPlay name for the green header of Win Go: the N of the logo and the name beside it, in white so it reads on green.

    python3 make_logo.py      # assets/wingo/logo.webp, from assets/brand/boot-logo.webp
"""
import os
from PIL import Image

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'assets')
src = Image.open(os.path.join(ASSETS, 'brand', 'boot-logo.webp')).convert('RGBA')
H = 120
mark = src.crop((112, 24, 704, 566))
mark = mark.resize((round(mark.width * H / mark.height), H), Image.LANCZOS)
name = src.crop((6, 575, 804, 657))
white = Image.new('RGBA', name.size, (255, 255, 255, 0))
white.putalpha(name.getchannel('A').point(lambda a: max(0, min(255, int((a - 130) * 2.6)))))
name = white.resize((round(name.width * 50 / name.height), 50), Image.LANCZOS)
out = Image.new('RGBA', (mark.width + 14 + name.width, H), (0, 0, 0, 0))
out.alpha_composite(mark, (0, 0))
out.alpha_composite(name, (mark.width + 14, (H - 50) // 2 + 4))
out.save(os.path.join(ASSETS, 'wingo', 'logo.webp'), quality=90, alpha_quality=95, method=6)
print(out.size)
