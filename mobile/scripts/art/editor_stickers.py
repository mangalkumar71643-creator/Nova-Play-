"""Stickers for the admin's design editor (backend/public/editor/stickers/<name>.webp): pieces of the app's own art (the games'
pictures, all drawn for NovaPlay, and the owner's Garuda), cut to what they show and at most 360 px, so the admin can put them on
a page design. The editor lists them by name (admin-design-editor.js, STICKERS).

usage: python3 -I scripts/art/editor_stickers.py
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
MOBILE = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.abspath(os.path.join(MOBILE, '..', 'backend', 'public', 'editor', 'stickers'))
A = os.path.join(MOBILE, 'assets')

STICKERS = [
    ('gift', 'gift-icon.webp'),
    ('gem', 'mines/gem.webp'),
    ('coin-500x', 'garuda/coin-x500.webp'),
    ('coin-100x', 'garuda/coin-x100.webp'),
    ('coin-50x', 'garuda/coin-x50.webp'),
    ('seven-gold', 'turbosevens/sym-gold7.webp'),
    ('seven-red', 'turbosevens/sym-red7.webp'),
    ('seven-flame', 'turbosevens/sym-flame7.webp'),
    ('x10', 'turbosevens/b-x10.webp'),
    ('x5', 'turbosevens/b-x5.webp'),
    ('x2', 'turbosevens/b-x2.webp'),
    ('fire', 'vortex/fire.webp'),
    ('water', 'vortex/water.webp'),
    ('leaf', 'vortex/earth.webp'),
    ('sun', 'jaguar/sym-sun.webp'),
    ('buy-bonus', 'jaguar/badge-buy.webp'),
    ('bomb', 'mines/bomb.webp'),
    ('dragon', 'dragon-tiger/dragon-head.webp'),
    ('tiger', 'dragon-tiger/tiger-head.webp'),
    ('vs', 'dragon-tiger/vs.webp'),
    ('garuda', 'garuda/hero.webp'),
    ('chicken', 'chicken-road-chicken.webp'),
    ('plane', 'aviator-plane.webp'),
    ('novaplay', 'novaplay-badge.webp'),
]

os.makedirs(OUT, exist_ok=True)
for name, src in STICKERS:
    im = Image.open(os.path.join(A, src)).convert('RGBA')
    box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    if box:
        pad = 4
        box = (max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad))
        im = im.crop(box)
    im.thumbnail((360, 360), Image.LANCZOS)
    path = os.path.join(OUT, name + '.webp')
    im.save(path, 'WEBP', quality=88, method=6)
    print(f'{name:12s} {im.width}x{im.height} {os.path.getsize(path) // 1024} KB')
