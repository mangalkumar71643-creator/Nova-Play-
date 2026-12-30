# The loading screen's pictures (assets/bootwall)

Our own 3D scene (a man at a card table, seen from behind) and a wall of our own game tiles.

Only the tiles changed (a new game, other icons)? `python3 make-tiles.py`, nothing else.

The 3D scene, in an empty folder with these scripts copied in (`pip install bpy scipy`):

1. `mh/`: the body, from MakeHuman's CC0 assets (github.com/makehumancommunity/makehuman, `makehuman/data`): `3dobjs/base.obj`,
   `rigs/default.mhskel`, `rigs/default_weights.mhw` and from `targets/macrodetails`: `caucasian-male-young.target`,
   `universal-male-young-averagemuscle-averageweight.target`, `universal-male-young-maxmuscle-averageweight.target`,
   `proportions/male-young-averagemuscle-averageweight-idealproportions.target`.
2. `python3 make-tiles.py strip.png` (from the repo): the wall, whose light falls on the table. `python3 cards.py`: the cards.
3. `python3 suit.py`: drapes the jacket over the body as cloth (`suit.npz`, half a minute).
4. `python3 scene.py view=a hair=90000 pct=100 spp=48 $PWD/f1` (the man, clear background, a minute) and
   `python3 scene.py view=f hair=2000 pct=60 spp=32 $PWD/f1` (the floor).
5. `python3 make-scene.py f1_a.png f1_f.png` (from the repo): scene, LED ceiling, smoke and logo.

`human.py`/`pose.py`: the body and its pose; `bl.py`: Blender helpers; `parts.py`: table, chips, cards, chair.
