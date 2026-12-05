// The Home-screen tile of the wildlife slot, in the look of the older painted tiles (built with ../tiles/_kit.js): the bison's
// head (_animals.js) big in front of the sunset stampede (the game's scene.webp), a sunburst behind it, lightning striking
// down on both sides, dust and coins; the game's name (src/screens/bisonways/name.ts) in 3D gold slab letters.
// Build the scene first (bisonways/scene).
const K = require('../tiles/_kit');
const L = require('./_lib');
const A = require('./_animals');
const { f2 } = K;

// The name on one line, or on two at its middle space when it is long (each line shrinks to fit once the fonts are in).
const NAME = L.gameName().toUpperCase();
const words = NAME.split(' ');
let lines = [NAME];
if (NAME.length > 9 && words.length > 1) {
  let best = 1;
  for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(' ').length - NAME.length / 2) < Math.abs(words.slice(0, best).join(' ').length - NAME.length / 2)) best = i;
  lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

// A jagged lightning bolt with branches, as a path (seeded).
function bolt(seed, x1, y1, x2, y2, n = 7, jag = 0.16) {
  const r = L.rng(seed);
  const len = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  let d = `M${f2(x1)} ${f2(y1)}`, branch = '';
  for (let i = 1; i < n; i++) {
    const t = i / n, off = (r() - 0.5) * 2 * jag * len;
    const x = x1 + (x2 - x1) * t + nx * off, y = y1 + (y2 - y1) * t + ny * off;
    d += ` L ${f2(x)} ${f2(y)}`;
    if (i === 2 || i === 4) branch += `M${f2(x)} ${f2(y)} l ${f2((r() - 0.5) * 22)} ${f2(8 + r() * 10)} l ${f2((r() - 0.5) * 8)} ${f2(5 + r() * 6)} `;
  }
  return { d: d + ` L ${f2(x2)} ${f2(y2)}`, branch };
}

const BK = 0.6; // the bison's size in the tile

function scene() {
  const bison = A.bison('tb');
  const burst = K.rays('bwRays', 85.5, 60, 150, 20, '#ffd9a0', { opacity: 0.5, width: 0.42, rot: 2 });
  const glowBack = K.glow('bwGlow', 85.5, 64, 96, 82, '#ff8a1e', 0.85);
  const glowSun = K.glow('bwSun', 85.5, 58, 50, 46, '#fff0c0', 0.75);
  const band = K.band('bwBand', 106, '#180602', 0.95);
  const bolts = [bolt(3, 20, -2, 30, 96), bolt(8, 150, -2, 142, 94), bolt(12, 4, 30, 10, 70, 4)]
    .map(({ d, branch }) => `<path d="${d} ${branch}" fill="none" stroke="#9fd8ff" stroke-width="3.6" opacity="0.55" filter="url(#bwSoft)"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.3"/><path d="${branch}" fill="none" stroke="#e8f6ff" stroke-width="0.7"/>`)
    .join('');
  const r = L.rng(5);
  let dust = '';
  for (let i = 0; i < 26; i++) dust += `<circle cx="${f2(r() * K.W)}" cy="${f2(70 + r() * 50)}" r="${f2(0.4 + r() * 1)}" fill="#ffd9a0" opacity="${f2(0.3 + r() * 0.5)}"/>`;

  const defs =
    L.sharedDefs() + bison.defs + burst.defs + glowBack.defs + glowSun.defs + band.defs +
    `<filter id="bwSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>` +
    `<filter id="bwDust" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.5"/></filter>` +
    `<filter id="bwHeadDrop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="3.4" flood-color="#000" flood-opacity="0.7"/></filter>` +
    `<filter id="bwRimLight" x="-10%" y="-10%" width="120%" height="120%"><feMorphology operator="dilate" radius="1.4" in="SourceAlpha"/><feGaussianBlur stdDeviation="2.2"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.72  0 0 0 0 0.3  0 0 0 0.9 0"/></filter>`;

  const head = `<g transform="translate(${f2(85.5 - 100 * BK)} 0) scale(${BK})">${bison.body}</g>`;
  const body = `
    <image href="${K.asset('bisonways/scene.webp')}" x="-66" y="-10" width="304" height="207" preserveAspectRatio="none"/>
    <rect width="${K.W}" height="${K.H}" fill="#2a0a04" opacity="0.25"/>
    ${glowBack.body}${burst.body}${glowSun.body}
    ${bolts}
    <g filter="url(#bwDust)">${dust}</g>
    <g filter="url(#bwRimLight)">${head}</g>
    <g filter="url(#bwHeadDrop)">${head}</g>
    ${K.coin(20, 108, 9, { tilt: 0.64, rot: -16 })}
    ${K.coin(152, 106, 8.5, { tilt: 0.6, rot: 18 })}
    ${band.body}`;
  return { defs, body, over: K.sparkle(30, 96, 5, '#e8f6ff') + K.sparkle(142, 94, 5, '#e8f6ff') + K.sparkle(126, 133, 4) };
}

const two = lines.length === 2;
module.exports = K.tile({
  out: 'assets/icons/bison-ways.webp',
  rim: 'orange',
  scene,
  name: {
    lines: two
      ? [
          { text: lines[0], y: 144, size: 27, font: 'Alfa Slab One', ls: 1, max: 148, cap: 0.7 },
          { text: lines[1], y: 167, size: 27, font: 'Alfa Slab One', ls: 1, max: 148, cap: 0.7 },
        ]
      : [{ text: lines[0], y: 160, size: 30, font: 'Alfa Slab One', ls: 1, max: 150, cap: 0.7 }],
    outline: 2.1,
    depth: 2.8,
  },
});
