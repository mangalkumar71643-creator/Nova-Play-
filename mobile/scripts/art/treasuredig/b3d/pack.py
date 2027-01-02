"""Puts the finished renders (GG_TMP) into the app: soft edges for the sand, films on sheets, WEBP files in assets/treasuredig."""
import glob
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SRC = os.environ['GG_TMP']
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../assets/treasuredig')
os.makedirs(OUT, exist_ok=True)


def read(name):
    return Image.open(f'{SRC}/{name}.png').convert('RGBA')


def save(im, name, q=82):
    a = np.array(im)
    if a.shape[2] == 4 and a[..., 3].min() == 255:
        im = im.convert('RGB')
    im.save(f'{OUT}/{name}.webp', quality=q, method=6, alpha_quality=88)


def sheet(names, cols, name, q=80):
    """A film: its pictures side by side, `cols` in a row."""
    pics = [read(n) for n in names]
    w, h = pics[0].size
    out = Image.new('RGBA', (w * cols, h * -(-len(pics) // cols)))
    for i, p in enumerate(pics):
        out.paste(p, (i % cols * w, i // cols * h))
    save(out, name, q)


def feather(im, solid=.72):
    """Sand that runs out into the sand of the beach: full in the middle, gone at the rim of the picture."""
    m = np.array(im).astype(np.float32)
    h, w = m.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    x, y = (x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1
    r = (np.abs(x) ** 2.5 + np.abs(y) ** 2.5) ** .4
    t = np.clip((1 - r) / (1 - solid), 0, 1)
    m[..., 3] *= t * t * (3 - 2 * t)
    return Image.fromarray(m.astype(np.uint8))


def gloss(im, top=.05, foot=.5, strong=.2, side=.04):
    """Light on the upper half of a button's face."""
    m = np.array(im).astype(np.float32)
    h, w = m.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    x, y = (x + .5) / w, (y + .5) / h
    band = np.clip((y - top) / .05, 0, 1) * np.clip((foot - y) / .04, 0, 1) * np.clip((x - side) / .02, 0, 1) * np.clip((1 - side - x) / .02, 0, 1)
    k = band * strong * (1 - .6 * (y - top) / (foot - top))
    m[..., :3] += (255 - m[..., :3]) * k[..., None]
    return Image.fromarray(np.clip(m, 0, 255).astype(np.uint8))


def lin(a):
    a = np.asarray(a, np.float32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055) * 255


GOLDEN = np.array([.968, .895, .785], np.float32)


def deepen(rgb):
    """The sand of a late afternoon: a little deeper and more golden. The sea (where blue is not the weakest colour) stays as it is."""
    c = np.asarray(rgb, np.float32)
    sandy = np.clip((c[..., 0] - c[..., 2] - 18) / 50, 0, 1)[..., None]
    k = GOLDEN
    return c * (1 - sandy) + c * k * sandy


SAND = np.array([239.5, 198.8, 141.]) * GOLDEN      # the open beach after deepen()


def match(im, like):
    """Brings the sand at the rim of a patch to the colour of the beach; its light and shade stay. `like` = the whole patch it belongs to."""
    m, l = np.array(im).astype(np.float32), np.array(like).astype(np.float32)
    h, w = l.shape[:2]
    edge = np.concatenate([l[: h // 9].reshape(-1, 4), l[-h // 9:].reshape(-1, 4), l[:, : w // 12].reshape(-1, 4), l[:, -w // 12:].reshape(-1, 4)])
    g = lin(SAND) / lin(np.median(edge[:, :3], 0))
    c = lin(m[..., :3]) * g
    dark = np.clip(1 - c.mean(-1, keepdims=True) / lin(SAND).mean(), 0, 1)
    c *= 1 + dark * np.array([.30, -.08, -.42])              # shadows on sand are brown, not green
    top = .80                                               # what would burn out is eased towards white
    c = np.where(c > top, top + (1 - top) * (1 - np.exp(-(c - top) / (1 - top))), c)
    m[..., :3] = srgb(c)
    return Image.fromarray(np.clip(m, 0, 255).astype(np.uint8))


WHOLE = {'rim0': 'hole0', 'rim1': 'hole1', 'rim2': 'half1'}
for n in ['heap0', 'heap1', 'heap2', 'heap3', 'half0', 'half1', 'hole0', 'hole1', 'rim0', 'rim1', 'rim2']:
    save(feather(match(read(n), read(WHOLE.get(n, n)))), n, 82)

# what the palms take from the sunlight, as a see-through layer
s = np.array(Image.open(f'{SRC}/shade.png').convert('L')).astype(np.float32)
s = gaussian_filter(1 - np.clip(s / np.percentile(s, 99), 0, 1), 3)
q = np.zeros(s.shape + (4,), np.uint8)
q[..., :3] = (70, 34, 12)
h = s.shape[0]
fade = np.clip(np.arange(h) / (h * .1), 0, 1) * np.clip((h - np.arange(h)) / (h * .1), 0, 1)
q[..., 3] = np.clip(s * 108 * fade[:, None], 0, 108).astype(np.uint8)
save(Image.fromarray(q), 'shade', 80)

save(Image.fromarray(np.clip(deepen(np.array(read('beach').convert('RGB'))), 0, 255).astype(np.uint8)).convert('RGBA'), 'beach', 82)


def hang(im, more):
    """The ropes of the sign go on up to the top of the screen: their twist again and again, `more` pixels of it."""
    m = np.array(im)
    rope = m[:60, :, 3].max(0) > 0
    xs = np.flatnonzero(rope)
    a = m[:, xs[0]:xs[-1] + 1].astype(np.float32)
    part = a[4:64, :40].reshape(60, -1)
    turn = min(range(12, 40), key=lambda d: np.abs(part[d:] - part[:-d]).mean())
    strip = m[4:4 + turn]
    up = np.concatenate([strip] * (more // turn + 2))[-more:]
    out = np.concatenate([up, m[4:]])
    return Image.fromarray(out), turn


sign, turn = hang(read('sign'), 240)
print('rope', turn, 'sign', sign.size)
save(sign, 'sign')
for n in ['palm-l0', 'palm-l1', 'palm-r0', 'palm-r1', 'wash0', 'wash1', 'crest', 'glint0', 'glint1', 'coins', 'pearl', 'ruby', 'emerald', 'diamond', 'crown', 'board', 'panel', 'bet', 'round',
          'w-crab', 'w-cash', 'w-clear', 'w-max', 'blob', 'glow', 'rays', 'spark', 'puff', 'tag0', 'tag1', 'tag2', 'mode0', 'mode1']:
    save(read(n), n)
for n in ['btn-dig', 'btn-wait']:
    save(read(n), n, 88)
# the cash-out button without its word (the app writes it, sharp at every size): the plate beside the word goes over it
b = np.array(read('btn-cash'))
h, w = b.shape[:2]
x0, x1 = int(w * .24), int(w * .76)
side = np.stack([b[:, x0 - 8:x0].mean(1), b[:, x1:x1 + 8].mean(1)], 1)
t = np.linspace(0, 1, x1 - x0)[None, :, None]
b[int(h * .10):int(h * .60), x0:x1] = (side[:, :1] * (1 - t) + side[:, 1:] * t)[int(h * .10):int(h * .60)]
save(Image.fromarray(b), 'btn-cash', 88)

sheet([f'crab{i}' for i in range(12)], 4, 'crab')
sheet([f'shovel{i}' for i in range(12)], 4, 'shovel')
sheet([f'spray{i}' for i in range(12)], 4, 'spray', 72)
sheet([f'chest{i}' for i in range(8)], 4, 'chest', 82)
sheet([f'spin{i}' for i in range(12)], 4, 'coin')

# the last find of all: the open chest, as big as the other finds and on the same spot
c = read('chest7')
b = c.getchannel('A').getbbox()
size = read('coins').size
foot = max(read(n).getchannel('A').getbbox()[3] for n in ('crown', 'pearl', 'coins'))
c = c.crop(b)
f = min(size[0] * .98 / c.size[0], foot * .98 / c.size[1])
c = c.resize((round(c.size[0] * f), round(c.size[1] * f)), Image.LANCZOS)
out = Image.new('RGBA', size)
out.paste(c, ((size[0] - c.size[0]) // 2, foot - c.size[1]))
save(out, 'chest-small', 84)

files = sorted(glob.glob(f'{OUT}/*.webp'))
print(len(files), 'files,', round(sum(os.path.getsize(p) for p in files) / 1e6, 2), 'MB')
for p in sorted(files, key=os.path.getsize)[-8:]:
    print(os.path.basename(p), os.path.getsize(p) // 1024, 'KB')
