// Home Slider slides for every game that had none: three designs each (spotlight, side by side, medallion), from the game's own tile.
// Build: node scripts/art/build.js all-slides      (one game: set ONLY=airship,rocket in the environment)
const L = require('./_lib');
const GAMES = require('./_games');
const { svg, glow, spark, pill, bigText, palette, tile, rays, rayDefs, plateDef, fit, split } = L;

const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const sparks = (p) => `${spark(130, 205, 14, 10)}${spark(772, 196, 11, -12)}${spark(98, 430, 9)}${spark(806, 452, 12, 8)}${spark(450, 40, 8)}`;

/** Design 1: rays and a glow behind a big tile, the name above it, the line on a plate below. */
function spotlight(g) {
  const [icon, name, line, chip] = g;
  const p = palette(icon);
  const size = fit(name.length, 780, 96);
  return svg(
    `
  ${rays(450, 330, 430, 18, 'rayA', 0.1)}
  <ellipse cx="450" cy="335" rx="380" ry="230" fill="url(#bgGlow)"/>
  ${bigText(name, 450, 108 + (96 - size) * 0.25, size, { spacing: 3, sw: 7 })}
  ${tile(icon, 450, 328, 372, -3, 'a')}
  ${sparks(p)}
  ${pill(450, 584, Math.min(780, 150 + line.length * 24), 64, 'plate', line, { size: 28 })}
`,
    `${rayDefs('rayA', 450, 330, 430, p.light, 0.5)}${glow('bgGlow', 450, 335, 1, p.glow, 0.45).replace('r="1"', 'r="380" gradientTransform="translate(450 335) scale(1 0.62) translate(-450 -335)"')}${plateDef('plate', p)}`
  );
}

/** Design 2: the tile on the left, the name stacked big on the right with two plates under it. */
function side(g) {
  const [icon, name, line, chip] = g;
  const p = palette(icon);
  const lines = split(name, 3);
  const longest = Math.max(...lines.map((l) => l.length));
  const size = Math.min(fit(longest, 400, 92), lines.length === 1 ? 74 : 92);
  const lh = size * 1.02;
  const top = 300 - ((lines.length - 1) * lh) / 2 - 60;
  const text = lines.map((l, i) => bigText(l, 662, top + i * lh, size, { spacing: 2, sw: 7 })).join('');
  const y0 = top + (lines.length - 1) * lh;
  return svg(
    `
  ${rays(270, 330, 380, 14, 'rayB', 0.35)}
  <ellipse cx="270" cy="335" rx="250" ry="250" fill="url(#bgGlow)"/>
  ${tile(icon, 270, 330, 350, -7, 'b')}
  ${text}
  ${pill(662, y0 + 78, 400, 64, 'plate', line, { size: Math.min(26, Math.floor(350 / (line.length * 0.8))) })}
  ${pill(662, y0 + 156, 330, 54, 'plate2', chip, { size: 22 })}
  ${spark(120, 140, 13, 12)}${spark(430, 120, 10)}${spark(820, 170, 12, -10)}${spark(100, 520, 10)}${spark(446, 540, 12, 8)}${spark(820, 560, 9)}
`,
    `${rayDefs('rayB', 270, 330, 380, p.light, 0.5)}${glow('bgGlow', 270, 335, 250, p.glow, 0.5)}${plateDef('plate', p)}${plateDef('plate2', { light: '#D0213A', mid: '#930F24', deep: '#5C0814' })}`
  );
}

/** Design 3: a gold-ringed medallion with the tile in it, the name on a ribbon, the line on a small plate. */
function medallion(g) {
  const [icon, name, line, chip] = g;
  const p = palette(icon);
  const size = fit(name.length, 560, 70);
  const cy = 252;
  const R = 205;
  return svg(
    `
  <g filter="url(#sShadow)">
    <circle cx="450" cy="${cy}" r="${R + 22}" fill="url(#gGoldD)"/>
    <circle cx="450" cy="${cy}" r="${R + 8}" fill="url(#ringDark)"/>
    <circle cx="450" cy="${cy}" r="${R}" fill="url(#medFill)"/>
  </g>
  <clipPath id="medClip"><circle cx="450" cy="${cy}" r="${R}"/></clipPath>
  <g clip-path="url(#medClip)">${rays(450, cy, R + 20, 20, 'rayC', 0.05)}</g>
  <circle cx="450" cy="${cy}" r="${R}" fill="none" stroke="#FFE9A0" stroke-opacity="0.5" stroke-width="3"/>
  ${tile(icon, 450, cy, 290, 0, 'c')}
  ${spark(185, 120, 15, 10)}${spark(722, 110, 12, -8)}${spark(118, 330, 10)}${spark(790, 340, 13, 12)}${spark(450, 38, 9)}
  <g filter="url(#sShadow)">
    <path d="M80 500 L130 530 L80 562 L168 562 L168 484 Z" fill="url(#plate)"/>
    <path d="M820 500 L770 530 L820 562 L732 562 L732 484 Z" fill="url(#plate)"/>
    <g filter="url(#gBev)"><rect x="140" y="470" width="620" height="94" rx="14" fill="url(#gGold)"/></g>
    <rect x="150" y="480" width="600" height="74" rx="9" fill="url(#plate)"/>
    <rect x="164" y="486" width="572" height="24" rx="8" fill="#fff" opacity="0.12"/>
  </g>
  ${bigText(name, 450, 517 + size * 0.36, size, { spacing: 3, sw: 6 })}
  ${pill(450, 596, Math.min(700, 130 + line.length * 20), 46, 'plate', line, { size: 22 })}
`,
    `${rayDefs('rayC', 450, cy, R + 20, p.light, 0.55)}${plateDef('plate', p)}
  <radialGradient id="medFill" cx="0.5" cy="0.4" r="0.7"><stop offset="0" stop-color="${p.light}"/><stop offset="0.6" stop-color="${p.mid}"/><stop offset="1" stop-color="${p.deep}"/></radialGradient>
  <linearGradient id="ringDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8A4A0C"/><stop offset="1" stop-color="#5A2C06"/></linearGradient>`
  );
}

const DESIGNS = [spotlight, side, medallion];
module.exports = GAMES.filter((g) => !only || only.includes(g[0])).flatMap((g) =>
  DESIGNS.map((fn, i) => ({ fn, i })).filter(({ i }) => !process.env.DESIGN || process.env.DESIGN === String(i + 1)).map(({ fn, i }) => ({
    _id: `${g[0]}-${i + 1}`,
    width: 900,
    height: 640,
    scale: 1,
    out: `assets/promo/${g[0]}-slide-${i + 1}.webp`,
    lossless: true,
    svg: () => fn(g),
  }))
);
