# Game artwork

The pictures of the newer games are drawn in code and rendered to WEBP, so they can be changed and rebuilt without any design tool.

```bash
# needs Playwright (Chromium) for Node and Pillow for Python
node mobile/scripts/art/build.js                 # every piece
node mobile/scripts/art/build.js redbutton       # one game
node mobile/scripts/art/build.js redbutton/lcd   # one piece
```

* Each piece is a small module `scripts/art/<game>/<piece>.js` that returns SVG markup (gradients, blurs, lighting filters, patterns).
* `build.js` renders it in Chromium at the scale the module asks for and writes the WEBP named by the module's `out`
  (`assets/<game>/…`, or `assets/icons/…` for a Home tile).
* The app only uses the finished pictures (SVG filters are not available in the app); the moving parts (the LCD digits, the
  lamps, the reels) are drawn live on top of them.
* To use a painted picture instead, save it over the file the app loads (same name, same shape) — nothing else needs to change.
* `tiles/` is the kit of the **Home tiles** of the newer games (`assets/icons/*.webp`, 342 x 350, the size and shape of the older
  painted tiles such as Teen Patti, Vortex and Mines, so the rows look alike): a lit scene that fills the tile, the game's name in thick
  3D letters (dark outline, an extrusion stepping down, a bevelled face, a gloss, in gold, fire, silver, white, ice, emerald, pink or red),
  a glowing metal rim (gold, pink, cyan, red, purple, green or orange), the green ★ NEW badge, sun rays, glows, sparkles, bokeh and gold
  coins. Each game's `icon.js` draws its own scene and calls `tile()` from `tiles/_kit.js`. A name that comes out wider than its room is
  shrunk once the fonts are in (`build.js` runs the page's `window.__afterFonts`), so the working names from `name.ts` fit whatever they
  become. The tiles that use it: Ring Gauntlet, Turbo Sevens (TURBO 777), Jaguar Temple (a golden jaguar idol, `jaguar/_idol.js`), Ratna
  Chakra (`gemwheel`), Teen Patti Club, Steel Horns (`bullwheel`), Bison Thunder (`bisonways`), Garuda Gold and Red Button. Build them after
  each game's own pieces: `node scripts/art/build.js ringgauntlet/icon turbosevens/icon jaguar/icon gemwheel/icon teenpatticlub/icon
  bullwheel/icon bisonways/icon garuda/icon redbutton/icon`. Fonts: Lilita One and Titan One in `tiles/fonts/` (SIL OFL 1.1, licence
  next to them) plus the games' own fonts.
* `lottery-tiles/` makes the Home tiles of Win Go, K3 and 5D (since app 1.0.155): one set of green cards, the name on top, GO at the bottom, and
  our own 3D balls and dice in the middle, modelled and rendered with Blender (`make_objects.py`), then `node scripts/art/build.js lottery-tiles`.
* `teenpatticlub/` draws the back of the cards (`card-back`), the emblem and the felt grain of the table, and the Home tile of Teen Patti Club
  (the card faces and the chips are drawn live by the app, as SVG, so they stay sharp at any size).
* `ringgauntlet/b3d/` models and renders the board of Ring Gauntlet with Blender (`pip install bpy`): `board.py` (the black-gold board, empty and
  lit), `coin.py` (the coin's five faces in seven positions), `buttons.py` (PLAY, STOP, the logo), then `pack.py` cuts the lit segments out, writes
  `assets/ringgauntlet/*.webp` and fills the table in `src/screens/ring/board.ts`. `ringgauntlet/icon.js` draws the Home tile from those pictures.
* `turbosevens/` draws the symbols of the reels (`symbols.js`, build it first: the board and the icon embed them), the machine's top
  (`board.js`: marquee, paytable with its lit digits, the bonus-reel panel), the reel window (`reels.js`), the steel frame (`frame.js`),
  the control deck and the buttons; the reels, the WIN and balance digits and the lights are live.
* `garuda/` makes Garuda Gold. `garuda/b3d/` models and renders the scene, reels, symbols, coins, buttons and titles with Blender
  (renders go to the folder `GG_TMP`, then `pack.py` writes `assets/garuda/`). `garuda_layers.py` cuts the owner's Garuda
  (`owner-garuda-source.jpg`) into the moving parts in `assets/garuda/parts/`. `owner_hero.py` makes `assets/garuda/hero.webp`, which only the
  Home tile (`icon.js`), a slide and a sticker use. `hero.js` and `coins.js` are older drawings that the popup and the slide still use.
* `moneycoming/b3d/` models and renders Money Coming with Blender: `top.py` (the arch and the ring of bulbs), `wheel.py` (the wheel, its coin, the hand),
  `reels.py` (drums, frame, figures, badges), `signs.py` (name, panel, buttons, coin, the big numbers of the wheel). Renders go to `GG_TMP`, then
  `pack.py` writes `assets/moneycoming/` and paints the wall and the lights. Places and sizes in the app: `src/screens/moneycoming/art.ts`.
* `penalty/` makes Penalty Hero with Blender (Python package `bpy`). `body.py` is MakeHuman's free human body (CC0; taken from the folder
  `anny/data/mpfb2` of the PyPI wheel anny 0.6.2, `PH_MH` points at it) with clothes cut out of its own skin, `poses.py` the dives, the kick and the
  cheer, `stage.py` the camera, the kits and the real cloth. Renders go to the folder `PH_TMP`: `all_films.sh` (both men, about ten minutes), `scene.py`
  (far, pitch, goal, net), `ball.py`; then `pack.py` writes `assets/penalty/` and `src/screens/penalty/penaltyParts.ts`. `preview.py` shows a few moments
  of a movement. The ball's flight, the shadows and all timing are live (`PenaltyScene.tsx`), with the camera's numbers from `penaltyParts.ts`.
* `chickenroad-popup/` is not a piece of the app: it draws the picture of Chicken Road for **Admin -> Popups** (a popup is an uploaded picture,
  so it needs no new app: the app and the website show it once when they open). `poster.js` builds `assets/promo/chicken-road-popup.webp`
  (840 x 1260, 2:3; `chicken-road-popup.png` is the same picture for uploading). It is made of the game's own screen: `source/game-road.webp` and
  `source/game-buttons.webp` are cut out of the running app (the road with the ambulance coming, the Cash Out / GO buttons), `source/chicken.webp`
  is the game's chicken with its edge cleaned (`clean_chicken.py`, because the popup draws it three times larger than the game does). The
  headline, "UP TO 1189x" (the top multiplier of Hardcore: x1189.4) and the footer are in `poster.js`; to change the words or the numbers, edit
  them there and build again: `node scripts/art/build.js chickenroad-popup`. The admin panel shrinks an upload to 900 px wide at most and saves it as
  WebP 0.86, which this picture survives without any visible change. None of it goes into the app (nothing `require`s `assets/promo/`).
  `slide.js` is the same game for the **Home Slider** instead (a slide stands on the red stage and the app draws its own Play button under it):
  `assets/promo/chicken-road-slide.webp` (900 x 640, transparent, about the 1.4 : 1 that the stage shows biggest; `.png` for uploading), made of the
  game's chicken, taxi, police car and manholes, the egg and name of the header, and an "UP TO 1189x" plate in the red and gold of the Home. In the
  panel the slide's button text must be short (**PLAY**; "PLAY NOW" is cut off) and the game **Chicken Road**. The panel's "Remove background" box
  (on by default) clears white / light-grey and near-black pixels that touch the outside of a slide, so every white part of the slide sits inside a
  maroon or gold outline and there are no black shadows; checked through the real panel: nothing is lost.
* `hot-slides/teenpatti-1.js`, `andarbahar-1.js`, `plinko-1.js`, `dice-1.js` are Home Slider slides (900 x 640, transparent, on the red stage) for the hot games
  that had none: Teen Patti (three aces, A or B pays 1.96x), Andar Bahar (joker card, Andar 1.90x / Bahar 2.02x, card-count bets up to 36.44x), Plinko
  (HIGH risk, 16 rows, 1004x at the edges, 0.2x in the middle) and Dice (Roll Over 50.00, 10% chance pays 9x). Every number is read from the game's
  own service at the shared 98% / dice 90% return. `_cards.js` draws the cards. Build: `node scripts/art/build.js hot-slides/teenpatti-1 ...`; the
  `.png` next to each `.webp` in `assets/promo/` is the file to upload in Admin -> Home Slider (game: the game itself, button text **PLAY**).
* `gemwheel/` draws the gem-wheel slot (working name Ratna Chakra): the palace at night with the golden peacock (`scene.js`), the
  symbols (`symbols.js`: a diamond, a heart amethyst and a pear topaz in gold bezels, cut by `facetGem` in `_lib.js`; the royal letters in
  jewel colours; the peacock WILD), the multiplier coins and the WHEEL coin (`coins.js`), the two-ring Lucky Wheel in layers the screen
  turns (`wheel.js`; it reads the rings from `backend/src/services/gemWheelEngine.ts` and writes them to `assets/gemwheel/wheel.json`, so
  the app can tell if the pictures still match the server's wheel), the frame, name plate and WHEEL lamp, deck, buttons and the Home tile
  (`icon.js`). The name on the plate and the tile comes from `src/screens/gemwheel/name.ts`; the letters are Cinzel / Cinzel Decorative
  (SIL OFL, in `gemwheel/fonts/` with their licence; drawn into the pictures only). Build: `node scripts/art/build.js gemwheel`
  (scene, symbols and coins before the icon).
* `bisonways/` draws the wildlife ways slot (working name Bison Thunder): the prairie at sunset under a thunderstorm with a stampeding
  bison herd (`scene.js`), the symbols (`symbols.js`: the bison, bear, wolf, eagle and moose portraits from `_animals.js`, drawn with
  fur filters and strands; the royal letters and 10 / 9; the WILD medallion with its x2 / x3 / x5 badges; the storm SCATTER), the name
  plate (`title.js`), the wooden frame, reels backing, deck, spin and small buttons, the BUY BONUS board, the free games' counter
  plaque and banner (`ui.js`) and the Home tile (`icon.js`). The name on the plate and the tile comes from `src/screens/bisonways/name.ts`;
  the letters are Rye / Alfa Slab One (SIL OFL, in `bisonways/fonts/` with their licence; drawn into the pictures only). Build:
  `node scripts/art/build.js bisonways` (scene and symbols before the icon). Our own drawings: no other game's art or look.
* `bullwheel/` draws the power-wheel slot (working name Steel Horns): a wasteland at dusk with a steel bull, heated horns and
  sparks between them (`scene.js`, the bull in `_bull.js`: every plate drawn for the right side and mirrored, the bevel applied
  outside the mirror), the eight symbols in cells of 76 x 88 (`symbols.js`: the bull, a V8 engine, a fuel can, a spiked helmet, a
  spiked tyre, crossed wrenches, a spark plug, a nut and bolt; each also as `-p`, carrying a POWER CELL: an electric frame and a
  lightning badge), the three power wheels in layers the screen turns (`wheels.js`: the discs of level 1 SPARK, 2 VOLT and 3
  INFERNO, the rim with the pointer, the chasing lamps, the hubs, LEVEL UP!; it reads the slices from
  `backend/src/services/bullWheelEngine.ts` and writes them to `assets/bullwheel/wheels.json`, so the app can tell if the pictures
  still match the server's wheels), the name plate, the power meter and its lit cell, the reels' frame (the shade over the
  symbols above and below the row that pays), the message strip, the deck and the buttons (`ui.js`) and the Home tile
  (`icon.js`). The name comes from `src/screens/bullwheel/name.ts`; the letters are Black Ops One / Russo One (SIL OFL, in
  `bullwheel/fonts/` with their licence; drawn into the pictures only). Build: `node scripts/art/build.js bullwheel` (the scene
  before the icon). Our own drawings: no other game's art or look.
* `garuda-popup/` draws the **Admin -> Popups** picture of Garuda Gold: `assets/promo/garuda-gold-popup.webp` (840 x 1260, 2:3;
  `.png` for uploading). Our own art only: the game's golden Garuda (`../garuda/hero.js`, drawn again at poster size), GARUDA GOLD in the
  game's gold serif letters, the game's real top win ("WIN UP TO ₹5,00,000": one spin pays at most ₹5,00,000) and features (NUDGE up to
  500×, 5 lines, EX bet), on a dark warm ground with gold light, coins and sparks. In the panel: button text **PLAY**, game **Garuda
  Gold** (checked through the real panel and in the app at 360 x 640, 411 x 783 and 430 x 932). Build: `node scripts/art/build.js garuda-popup`.
* `garuda-slide/` draws the **Home Slider** picture of Garuda Gold: `assets/promo/garuda-gold-slide.webp` (900 x 640, transparent;
  `.png` for uploading). Our own art only: the game's golden Garuda rising behind GARUDA GOLD on the game's carved plaque with gold rims
  and lotus ends, the coins of its multiplier reel (500x, 100x, 50x, 25x, from `../garuda/coins.js`) and "UP TO ₹5,00,000" (one spin pays
  at most ₹5,00,000) on a red plate with a gold rim. In the panel: button text **PLAY**, game **Garuda Gold**, "Remove background" on (checked
  through the real panel and on Home at 360 x 640, 411 x 783 and 430 x 932). Build: `node scripts/art/build.js garuda-slide`.
* `wingo-slide/` draws the **Home Slider** picture of Win Go: `assets/promo/wingo-slide.webp` (900 x 640, transparent; `.png` for uploading).
  Its own layout, unlike the Chicken Road slide (the owner asked for them not to look alike): everything turns round the middle. A big
  emerald-and-gold stopwatch shows the game's countdown boxes (00:30, a round every 30 seconds) in a burst of gold light, the game's number
  chips 0-9 (WinGoScreen.tsx's colours) stand over it in an arch with the 7 lit, the name runs along a green ribbon with gold edges, and a gold
  burst gives the game's top pay ("NUMBER 9X"). In the panel: button text **PLAY**, game **Win Go**, "Remove background" on (checked through
  the real panel and on Home at 360 x 640, 411 x 783 and 430 x 932). Build: `node scripts/art/build.js wingo-slide`.
* `hot-slides/` draws three **Home Slider** pictures each for the hot games Dragon Tiger, Mines and Aviator, for the owner to pick from:
  `assets/promo/<dragon-tiger|mines|aviator>-slide-<1|2|3>.webp` (900 x 640, transparent, lossless; `.png` for uploading). Dragon Tiger:
  1 face-off (the game's dragon and tiger heads across its VS emblem, "TIE PAYS 12.74x"), 2 cards (a king and a queen with the beasts on
  them and a lightning strike, "A ROUND EVERY 20s"), 3 medallion (split sapphire / ruby with a crack, "BIGGER CARD WINS · 2.12x"). Mines (the
  game's own tiles, diamond and bomb from `mines/tiles.js`): 1 board (a tilted 5 x 5 board and the 3-mine payouts 1.16x-1.81x), 2 diamond (a
  big side-view brilliant, bombs in red glows, "CASH OUT AFTER ANY GEM": the server asks for one revealed tile first), 3 climb (open tiles as
  stairs with the 3-mine payouts 1.02x-2.13x). Aviator (our own jet in `_jet.js`, not the game's plane art): 1 climb (the rising curve, an
  example 2.40x on it), 2 sky window (the jet breaking out of a gold-rimmed night sky, "AUTO CASH-OUT FROM 1.01x"), 3 gauge (a needle on a
  scale that fades on past 50x: the game has no fixed top). Every figure comes from the live `/dragon-tiger/config`, `/mines/config` and
  `/aviator/config`. `_lib.js` keeps them safe from the panel's "Remove background" step, which takes the average colour of a picture's border
  as its background (black for a transparent border) and clears what is near it from the outside: `svg()` fades the outer 30 px out so the
  border is always fully transparent, shadows are red-brown (`SHADOW`, never black), free-standing lettering (`bigText`) has an unbevelled
  red-brown rim (the bevel darkens the lower edges to near black), and the Mines pieces' black drop shadows are turned red-brown. In the panel:
  button text **PLAY**, the game, "Remove background" on (checked through the real panel: nothing visible cleared, and each one alone on Home
  at 390 x 844 with its PLAY opening the game). Build one with `node scripts/art/build.js hot-slides/mines-2`, or all with `hot-slides`.
* `hot-slides/roulette-1..3.js`, `sevenupdown-1..3.js`, `baccarat-1..3.js`, `garudagold-1..3.js`, `redbutton-1..3.js` are three more Home Slider
  slides each (15) for Roulette, 7 Up Down, Baccarat, Garuda Gold and Red Button, same rules as above (`assets/promo/<roulette|seven-up-down|baccarat|
  garuda-gold|red-button>-slide-<1|2|3>.webp` + `.png` to upload). `_casino.js` draws the wheel, chips and dice. Every figure is the game's own:
  Roulette one number 36.26x / a colour 2.01x; 7 Up Down Down or Up 2.35x, Seven 5.88x, one exact total (2 or 12) 35.28x; Baccarat Player 1.98x,
  Banker 1.92x, Tie 10.27x, Pair 12.74x (the shared 98%); Garuda Gold coins x1 to x500 (3x3, 5 lines); Red Button switches 2x / 10x / 100x / 250x
  at the game's 90% return (chance = 0.9 / multiplier). Build one: `node scripts/art/build.js hot-slides/roulette-1`.
* `cutout_white.py` turns a slide the owner had re-made sharper by an image tool (a JPG on white) into a transparent PNG for the Home
  Slider: the white is un-blended away (glows and sparkles stay as see-through gold), while shapes stay solid (whatever a solid outline
  encloses, small convex pieces such as chips and gems filled to their hull, lone white diamonds filled to theirs); shadows turn
  red-brown and near-white edges get a faint tint so the panel's "Remove background" step leaves them. `assets/promo/mines-slide-1-hd.png`
  is the owner's re-make of Mines 1 (`mines-slide-1-hd-source.jpg`) cut out this way, with its top ruby then moved 52 px down by hand
  (smaller than the panel's speck limit, the panel's crop would have cut it in half). Checked through the real panel and on Home at
  390 x 844: whole diamonds, solid chips, no white fringe (the JPG as sent leaves broken diamonds and a light rim round the board).
* `premium/` makes the 3D art of the crash games Rocket, Cricket X, Goal Rush, Big Catch, Cosmonaut, Sky Jet, Night Racer and Airship
  (Blender's `bpy` and OpenCV, all our own). `kit.py` holds the camera, lights and materials, `paint.py` skies, clouds, stars and the lettering
  of the logos; `rocket.py`, `jet.py`, `car.py`, `airship.py`, `astronaut.py`, `fish.py`, `batsman.py`, `cricket.py` the heroes, `places.py`,
  `hills.py`, `things.py`, `arena.py` the surroundings, `comet.py` the burning trail of a ball. They write their renders to the folder
  `GG_TMP`; `python3 pack_crash.py [names]` turns those into `assets/<game>/*.webp` (and what several games share into `assets/premium/`).
  The people come from `penalty/` (`batsman.py`: `PH_MH=<MakeHuman data> PH_TMP=<folder> python3 -I batsman.py film`). The scenes that use
  them are `src/screens/crash/<game>.tsx`.
* Size: the pictures are WEBP at quality 80 at most (`to_webp.py` caps what `build.js` writes; `shrink_webp.py` does the same for pictures that
  are already in `assets/`, and leaves a picture alone if it would look noticeably worse). The fonts are small subsets too, see `scripts/fonts/`.
