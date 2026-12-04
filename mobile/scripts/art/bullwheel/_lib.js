// Shared pieces for the power-wheel slot's art (working name Steel Horns: a wasteland at dusk, a bull built of steel plates, and
// the scrap of the road: engine, fuel can, rider's helmet, spiked tyre, wrenches, spark plug, nut and bolt): steel, rust, hot metal
// and electric light, rivets, hazard stripes, the Black Ops One and Russo One letters, seeded random numbers, the game's name read
// from the code and the power wheels read from the server's engine, so the pictures always match them.
const fs = require('fs');
const path = require('path');
const G = require('../garuda/_lib');
const { rng } = require('../bisonways/_lib');

const MOBILE = path.resolve(__dirname, '..', '..', '..');
const REPO = path.resolve(MOBILE, '..');

/** The game's name as players see it (mobile/src/screens/bullwheel/name.ts). */
function gameName() {
  const src = fs.readFileSync(path.join(MOBILE, 'src/screens/bullwheel/name.ts'), 'utf8');
  const m = src.match(/BULL_WHEEL_NAME\s*=\s*'([^']+)'/);
  if (!m) throw new Error('no BULL_WHEEL_NAME in src/screens/bullwheel/name.ts');
  return m[1];
}

/**
 * The three power wheels, slice by slice clockwise from the pointer, as the server has them
 * (backend/src/services/bullWheelEngine.ts, WHEELS): numbers, and 'UP' for a LEVEL UP slice.
 */
function wheels() {
  const src = fs.readFileSync(path.join(REPO, 'backend/src/services/bullWheelEngine.ts'), 'utf8');
  const m = src.match(/export const WHEELS[^=]*=\s*\[([\s\S]*?)\];/);
  if (!m) throw new Error('no WHEELS in bullWheelEngine.ts');
  const rows = [...m[1].matchAll(/\[([^\]]+)\]/g)].map((r) =>
    r[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => (s === 'LEVEL_UP' ? 'UP' : Number(s)))
  );
  if (rows.length !== 3 || rows.some((r) => r.length !== 10 || r.some((v) => v !== 'UP' && !Number.isFinite(v)))) {
    throw new Error('WHEELS in bullWheelEngine.ts is not three wheels of ten slices');
  }
  return rows;
}

const fontUrl = (file) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, 'fonts', file)).toString('base64');
/** The @font-face rules of 'Black Ops One' (the stencilled title face) and 'Russo One' (numbers and labels). */
const fontDefs = () => `<style>
  @font-face { font-family: 'Black Ops One'; src: url(${fontUrl('black-ops-one-latin-400-normal.woff2')}) format('woff2'); }
  @font-face { font-family: 'Russo One'; src: url(${fontUrl('russo-one-latin-400-normal.woff2')}) format('woff2'); }
</style>`;

const f2 = (n) => Number(n).toFixed(2);
/** A point at radius r and angle deg (clockwise from the top) round (cx, cy). */
const polar = (cx, cy, r, deg) => [cx + Math.sin((deg * Math.PI) / 180) * r, cy - Math.cos((deg * Math.PI) / 180) * r];

/** Steel, rust, hot metal and electric light. */
const STEEL = [[0, '#f6f9fc'], [0.22, '#cdd4dc'], [0.5, '#8d97a3'], [0.78, '#545c67'], [1, '#aeb7c2']];
const DARK = [[0, '#6b7480'], [0.5, '#3a414a'], [1, '#191d22']];
const RUST = [[0, '#d0742e'], [0.5, '#8e3a12'], [1, '#4a1906']];
const HOT = [[0, '#fff6c4'], [0.3, '#ffc434'], [0.66, '#ff5a12'], [1, '#a81404']];
const VOLT = [[0, '#ffffff'], [0.3, '#c4faff'], [0.62, '#37d2ff'], [1, '#0b5cff']];

/** A soft glow round a group: its own colour blurred under it (`std` how far, `k` how strong). */
const glow = (id, std = 4, k = 1.4) =>
  `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur in="SourceGraphic" stdDeviation="${std}" result="b"/><feComponentTransfer in="b" result="bb"><feFuncA type="linear" slope="${k}"/></feComponentTransfer><feMerge><feMergeNode in="bb"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

/**
 * Grime on a group of plates: soft rust blotches and dark stains from low-frequency noise, kept inside the shapes (`rust` and
 * `dirt` how strong, 0 to 1).
 */
const grime = (id, { freq = 0.035, seed = 4, rust = 0.4, dirt = 0.35, dirtFreq, color = [0.56, 0.22, 0.07] } = {}) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="4" seed="${seed}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 ${color[0]}  0 0 0 0 ${color[1]}  0 0 0 0 ${color[2]}  3.2 0 0 0 -1.9" result="r0"/>
    <feComponentTransfer in="r0" result="r1"><feFuncA type="linear" slope="${f2(rust * 2)}"/></feComponentTransfer>
    <feComposite in="r1" in2="SourceAlpha" operator="in" result="rustIn"/>
    <feTurbulence type="fractalNoise" baseFrequency="${dirtFreq ?? f2(Number(String(freq).split(' ')[0]) * 1.8)}" numOctaves="3" seed="${seed + 7}" result="n2"/>
    <feColorMatrix in="n2" type="matrix" values="0 0 0 0 0.06  0 0 0 0 0.05  0 0 0 0 0.04  0 3 0 0 -1.6" result="d0"/>
    <feComponentTransfer in="d0" result="d1"><feFuncA type="linear" slope="${f2(dirt * 2)}"/></feComponentTransfer>
    <feComposite in="d1" in2="SourceAlpha" operator="in" result="dirtIn"/>
    <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="rustIn"/><feMergeNode in="dirtIn"/></feMerge>
  </filter>`;

/** Brushed metal: fine streaks along x over a group (kept inside it). */
const brushed = (id, { seed = 2, strength = 0.22 } = {}) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.004 0.9" numOctaves="2" seed="${seed}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${strength * 3} 0 0 0 ${-strength * 1.2}" result="lt"/>
    <feComposite in="lt" in2="SourceAlpha" operator="in" result="ltIn"/>
    <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="ltIn"/></feMerge>
  </filter>`;

/** A rivet: a small domed steel head with a highlight and a shadow. */
const rivet = (x, y, r = 2.4, fill = 'url(#sRivet)') =>
  `<circle cx="${f2(x)}" cy="${f2(y + r * 0.35)}" r="${f2(r)}" fill="#000" opacity="0.45"/><circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${fill}"/><circle cx="${f2(x - r * 0.32)}" cy="${f2(y - r * 0.34)}" r="${f2(r * 0.34)}" fill="#fff" opacity="0.8"/>`;

/** Yellow and black hazard stripes filling a box (stripes leaning right), with a dark edge. */
function hazard(id, x, y, w, h, { stripe = 9, edge = true } = {}) {
  let d = '';
  for (let s = -h; s < w + h; s += stripe * 2) d += `M${f2(x + s)} ${f2(y + h)} L ${f2(x + s + h)} ${f2(y)} L ${f2(x + s + h + stripe)} ${f2(y)} L ${f2(x + s + stripe)} ${f2(y + h)} Z `;
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffc81a"/>
    <path d="${d}" fill="#17130c" clip-path="url(#${id})"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#sHazShade)"/>
    ${edge ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#0c0a06" stroke-width="1"/>` : ''}`;
}

/** A lightning bolt from (x1, y1) to (x2, y2): `n` jagged steps (seeded), as a path. */
function bolt(seed, x1, y1, x2, y2, n = 6, jag = 0.18) {
  const r = rng(seed);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  let d = `M${f2(x1)} ${f2(y1)}`;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const off = (r() - 0.5) * 2 * jag * len;
    d += ` L ${f2(x1 + (x2 - x1) * t + nx * off)} ${f2(y1 + (y2 - y1) * t + ny * off)}`;
  }
  return d + ` L ${f2(x2)} ${f2(y2)}`;
}

/** The classic zig-zag lightning badge shape (a filled bolt) in a box of w x h at (x, y). */
const boltShape = (x, y, w, h) => {
  const P = (px, py) => `${f2(x + px * w)} ${f2(y + py * h)}`;
  return `M${P(0.62, 0)} L ${P(0.12, 0.56)} L ${P(0.46, 0.56)} L ${P(0.3, 1)} L ${P(0.9, 0.4)} L ${P(0.55, 0.4)} L ${P(0.74, 0)} Z`;
};

/** Every def the pieces share: the Garuda gold, bevels and shadows, steel, rust, hot and electric gradients, glows and the fonts. */
const sharedDefs = () => `${G.goldDefs()}${fontDefs()}
  ${G.gradient('sSteel', STEEL)}${G.gradient('sSteelD', STEEL, { x1: 0, y1: 0, x2: 1, y2: 1 })}${G.gradient('sSteelH', STEEL, { x1: 0, y1: 0, x2: 1, y2: 0 })}
  ${G.gradient('sDark', DARK)}${G.gradient('sDarkD', DARK, { x1: 0, y1: 0, x2: 1, y2: 1 })}
  ${G.gradient('sRust', RUST)}${G.gradient('sHot', HOT)}${G.gradient('sHotD', HOT, { x1: 0, y1: 0, x2: 1, y2: 1 })}${G.gradient('sVolt', VOLT)}
  ${G.radial('sRivet', [[0, '#ffffff'], [0.35, '#c8d0d8'], [0.8, '#5c646e'], [1, '#2a2e34']], { cx: 0.4, cy: 0.35, r: 0.7 })}
  ${G.gradient('sHazShade', [[0, '#fff', 0.25], [0.45, '#fff', 0], [1, '#000', 0.35]])}
  ${G.bevel('sBev', { rel: 1.4, depth: 3, shine: 0.6, exp: 24, shade: 0.45 })}
  ${G.bevel('sBevSoft', { rel: 2.2, depth: 2.2, shine: 0.55, exp: 26, shade: 0.35 })}
  ${G.bevel('sBevBig', { rel: 3, depth: 5, shine: 0.6, exp: 24, shade: 0.5 })}
  ${G.bevel('sBevPlate', { rel: 3, depth: 5, shine: 0.55, exp: 70, shade: 0.5 })}
  ${glow('sGlow', 3, 1.5)}${glow('sGlowBig', 7, 1.6)}${glow('sGlowSoft', 2, 1.1)}`;

module.exports = { ...G, gameName, wheels, fontDefs, sharedDefs, rng, f2, polar, STEEL, DARK, RUST, HOT, VOLT, glow, grime, brushed, rivet, hazard, bolt, boltShape };
