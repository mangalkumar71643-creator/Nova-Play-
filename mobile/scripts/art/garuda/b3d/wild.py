"""The WILD tile (98 x 76 units): the owner's golden Garuda looks out of a red enamel shield, wings spread, with WILD in gold across it.
Blender makes the shield and the lettering; the Garuda comes from garuda_layers.py's cut-out.  python3 wild.py <cut-out.png>"""
import sys
from PIL import Image, ImageFilter, ImageEnhance
from relief import *
from lib3d import *
from symbols import light, HERE

W, H = 98, 76


def back():
    fresh()
    z = Paint(W, H).rect(1.2, 1.2, W - 1.2, H - 1.2, 5).bevel(3.2, 1.7)
    P = Paint(W, H).rect(1.2, 1.2, W - 1.2, H - 1.2, 5).rect(6.0, 6.0, W - 6.0, H - 6.0, 3.2, 0)
    rim = P.round(3.2, 2.4)
    P = Paint(W, H)
    for x in np.arange(6.5, W - 5, 3.4):
        P.circle(x, 3.4, 1.05), P.circle(x, H - 3.4, 1.05)
    for y in np.arange(7.5, H - 6, 3.4):
        P.circle(3.4, y, 1.05), P.circle(W - 3.4, y, 1.05)
    bead = P.round(1.3, 1.)
    field(z + rim + bead * .8, W, H, gold('rim', rough=.18, grain=0), keep=rim > .02)
    # the enamel field: rays that fan out from behind the head
    P = Paint(W, H)
    cx, cy = W / 2, H * .52
    for i in range(28):
        a = 2 * math.pi * i / 28
        P.poly([(cx, cy), (cx + 80 * math.cos(a - .06), cy + 80 * math.sin(a - .06)), (cx + 80 * math.cos(a + .06), cy + 80 * math.sin(a + .06))])
    rays = P.round(1.0, 1.4)
    m = Mat('red', '#8e0014', .20, 0., Coat_Weight=.35)
    m.b.inputs['Emission Color'].default_value = (*rgb('#e0061c'), 1)
    m.b.inputs['Emission Strength'].default_value = .10
    field(1.2 + rays, W, H, m.m, name='red', keep=Paint(W, H).rect(4.2, 4.2, W - 4.2, H - 4.2, 3.6).mask() > .5)
    light(.72)
    return shot('wild-back', W, H, SC, SM)


def word():
    fresh()
    f = os.path.join(HERE, 'fonts', 'CinzelDecorative-Black.ttf')
    dark = Mat('edge', '#4a0006', .3, 0., Coat_Weight=.5)
    e = Mat('enamel', '#d00820', .10, 0., Specular_IOR_Level=.7)
    e.b.inputs['Emission Color'].default_value = (*rgb('#ff2038'), 1)
    e.b.inputs['Emission Strength'].default_value = .25
    for mat, off, z, d, b in ((dark.m, 1.5, 2., 1.2, .5), (gold('g', '#ffdf66', rough=.14, grain=0, ao=2.), .45, 4.4, 1.0, .75), (e.m, -1.05, 6.0, .1, .55)):
        o = text('WILD', f, 35, mat, (0, 0, z), d, b, spacing=.98, offset=off)
        o.scale = (1.0, 1.06, 1)
    light(1.0)
    return shot('wild-word', W, 42, SC, SM)


def glow(size, at, r, color, k, power=1.6):
    """A round soft light as a picture."""
    yy, xx = np.mgrid[0:size[1], 0:size[0]].astype(np.float32)
    a = np.clip(1 - np.hypot((xx - at[0]) / r[0], (yy - at[1]) / r[1]), 0, 1) ** power * k
    o = np.zeros((size[1], size[0], 4), np.uint8)
    o[..., :3] = color
    o[..., 3] = a * 255
    return Image.fromarray(o, 'RGBA')


def dark(im, blur, dy, k, color=(44, 2, 4)):
    """The soft shade of a cut-out."""
    a = im.getchannel('A').filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(min(255, v * k)))
    s = Image.new('RGBA', im.size, (*color, 0))
    s.putalpha(a)
    o = Image.new('RGBA', im.size, (0, 0, 0, 0))
    o.alpha_composite(s, (0, int(dy)))
    return o


def compose(cut):
    """back + the Garuda (head, shoulders and the inner half of the wings, cut off at the frame; the crown stands over it) + WILD."""
    T = lambda n: Image.open(os.path.join(TMP, n + '.png')).convert('RGBA')
    b = T('wild-back')
    k = b.width / W
    fig = Image.open(cut).convert('RGBA')                                  # 1227 x 864, crown top at y 150, the face's middle at x 601
    s = k * 43 / 310
    f = fig.resize((int(fig.width * s), int(fig.height * s)), Image.LANCZOS)
    f = ImageEnhance.Brightness(f).enhance(1.06)
    L = Image.new('RGBA', b.size, (0, 0, 0, 0))
    x, y = int(W / 2 * k - 601 * s), int(3.4 * k - 150 * s)
    L.alpha_composite(f, (max(x, 0), max(y, 0)), (max(-x, 0), max(-y, 0)))
    m = np.asarray(Image.fromarray((Paint(W, H, 8).rect(5.4, 5.4, W - 5.4, H - 5.4, 3.4).mask() * 255).astype(np.uint8)).resize(b.size, Image.LANCZOS)).astype(np.float32)
    yy, xx = np.mgrid[0:b.height, 0:b.width].astype(np.float32) / k
    crown = (np.abs(xx - W / 2) < 11) & (yy < 30)                          # the crown may stand over the frame
    a = np.asarray(L).copy()
    a[..., 3] = (a[..., 3] * np.where(crown, 1, m / 255)).astype(np.uint8)
    L = Image.fromarray(a, 'RGBA')
    b.alpha_composite(glow(b.size, (W / 2 * k, 26 * k), (44 * k, 34 * k), (255, 190, 40), .85))
    b.alpha_composite(dark(L, 1.3 * k, 1.0 * k, .8))
    b.alpha_composite(L)
    # the foot of the picture sinks into deep red, so the word stands out
    g = np.zeros((b.height, b.width, 4), np.uint8)
    g[..., :3] = (74, 0, 8)
    g[..., 3] = (np.clip((yy - 42) / 24, 0, 1) ** .9 * .80 * m).astype(np.uint8)
    b.alpha_composite(Image.fromarray(g, 'RGBA'))
    w = T('wild-word')
    full = Image.new('RGBA', b.size, (0, 0, 0, 0))
    full.alpha_composite(w, (0, int(56.2 * k - w.height / 2)))
    b.alpha_composite(dark(full, .9 * k, .9 * k, 1.5))
    b.alpha_composite(full)
    return b


if __name__ == '__main__':
    SC, SM = float(os.environ.get('SCALE', 6)), int(os.environ.get('SAMPLES', 48))
    if os.environ.get('ONLY') != 'compose':
        back(), word()
    compose(sys.argv[1]).save(os.path.join(TMP, 'sym-wild.png'))
