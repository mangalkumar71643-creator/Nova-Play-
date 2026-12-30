#!/usr/bin/env python3
"""
The loading screen's moving wall: 8 columns of 3 of our own game tiles (assets/icons), each in a dark red glass frame with a
neon edge. Writes assets/bootwall/col-0..7.webp (the app and the website show the same files) and, for the 3D scene's
light on the table (scene.py), one wide strip of the whole wall.

  python3 mobile/scripts/bootwall/make-tiles.py [strip.png]
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent.parent
ICONS, OUT = ROOT / "assets" / "icons", ROOT / "assets" / "bootwall"
ROWS = [
    ["aviator", "roulette", "gates-of-zeus", "dragon-tiger", "candy-blast", "night-racer", "book-of-pharaoh", "blackjack"],
    ["chicken-road", "mines", "teen-patti", "sky-jet", "jhandi-munda", "neon-777", "andar-bahar", "goal-rush"],
    ["rocket", "lucky-wheel", "treasure-dig", "cricket-x", "vortex", "fruit-machine", "wolf-moon", "royal-gems"],
]
# one column: PITCH wide, three tiles of CELL high (in the 1080-wide design)
PITCH, CELL, SS = 318, 332, 2

def rr(size, box, r, fill=255):
    m = Image.new("L", size, 0); ImageDraw.Draw(m).rounded_rectangle(box, r, fill=fill); return m

def trim(im):
    """The tile's own picture without its transparent rim."""
    im = im.convert("RGBA"); box = im.getchannel("A").point(lambda a: 255 if a > 200 else 0).getbbox(); return im.crop(box)

def tile(name):
    W, H = PITCH * SS, CELL * SS
    im = Image.new("RGB", (W, H), (9, 1, 5))
    g, b = 7 * SS, 7 * SS                                             # gap to the cell's edge, frame thickness
    outer = (g, g, W - g, H - g); R = 26 * SS
    # the red light spilling round the frame
    glow = rr((W, H), outer, R).filter(ImageFilter.GaussianBlur(7 * SS)).point(lambda v: int(v * .55))
    im.paste((190, 10, 44), (0, 0), glow)
    # the frame: dark wine glass, lit from above, with a thin neon line
    yy = np.linspace(0, 1, H)[:, None, None]
    grad = np.array([120, 14, 40]) * (1 - yy) ** 1.6 + np.array([36, 3, 16]) * (1 - (1 - yy) ** 1.6)
    im.paste(Image.fromarray(np.broadcast_to(grad, (H, W, 3)).astype("uint8")), (0, 0), rr((W, H), outer, R))
    line = ImageChops.subtract(rr((W, H), outer, R), rr((W, H), (outer[0] + 3, outer[1] + 3, outer[2] - 3, outer[3] - 3), R - 3))
    im.paste((255, 74, 104), (0, 0), line.point(lambda v: int(v * .8)))
    # the game's picture
    inner = (g + b, g + b, W - g - b, H - g - b); w, h = inner[2] - inner[0], inner[3] - inner[1]
    pic = trim(Image.open(ICONS / f"{name}.webp"))
    k = max(w / pic.width, h / pic.height) * 1.012
    pic = pic.resize((round(pic.width * k), round(pic.height * k)), Image.LANCZOS)
    pic = pic.crop(((pic.width - w) // 2, (pic.height - h) // 2, (pic.width - w) // 2 + w, (pic.height - h) // 2 + h))
    base = Image.new("RGBA", (w, h), (20, 3, 10, 255)); base.alpha_composite(pic); pic = base.convert("RGB")
    a = np.asarray(pic).astype(float)
    ys, xs = np.mgrid[0:h, 0:w]; u, v = xs / w, ys / h
    a *= (1 - .34 * np.clip((v - .72) / .28, 0, 1) ** 2)[..., None]    # darker at the foot, like a lit screen
    a *= (1 - .22 * np.clip((np.abs(u - .5) - .36) / .14, 0, 1))[..., None]
    gloss = np.clip(1 - (v + .55 * u) / .62, 0, 1) ** 1.3 * .20        # the glass: one slanting highlight
    a = a + (255 - a) * gloss[..., None]
    im.paste(Image.fromarray(a.clip(0, 255).astype("uint8")), inner[:2], rr((w, h), (0, 0, w - 1, h - 1), 20 * SS))
    edge = ImageChops.subtract(rr((W, H), inner, 20 * SS), rr((W, H), (inner[0] + 2, inner[1] + 2, inner[2] - 2, inner[3] - 2), 19 * SS))
    im.paste((255, 170, 180), (0, 0), edge.point(lambda v: int(v * .45)))
    return im

OUT.mkdir(parents=True, exist_ok=True)
strip = Image.new("RGB", (PITCH * 8, CELL * 3))
for c in range(8):
    col = Image.new("RGB", (PITCH * SS, CELL * SS * 3))
    for r in range(3):
        col.paste(tile(ROWS[r][c]), (0, r * CELL * SS))
    col = col.resize((PITCH, CELL * 3), Image.LANCZOS)
    small = col.resize((264, round(264 * CELL * 3 / PITCH)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.0, 55, 2))
    small.save(OUT / f"col-{c}.webp", quality=70, method=6)                      # drawn 318 wide of 1080: sharp enough while it moves
    strip.paste(col, (c * PITCH, 0))
if len(sys.argv) > 1:
    strip.save(sys.argv[1])
print("columns", sum(f.stat().st_size for f in OUT.glob("col-*.webp")) // 1024, "KB")
