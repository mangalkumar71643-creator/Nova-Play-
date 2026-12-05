// The Home-screen tile of the cluster fruit slot, in the look of the older painted tiles (built with ../tiles/_kit.js): the fair at
// dusk (the game's scene.webp) behind a big ripe mango in a sunburst, a pomegranate and a bunch of bananas beside it, marigolds and
// coins; the game's name (src/screens/mangomela/name.ts) in 3D letters from cream to mango orange. Build the scene and the symbols
// first (mangomela/scene, mangomela/symbols).
const K = require('../tiles/_kit');
const L = require('./_lib');
const { f2 } = K;

const NAME = L.gameName().toUpperCase();
const words = NAME.split(' ');
let lines = [NAME];
if (NAME.length > 9 && words.length > 1) {
  let best = 1;
  for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(' ').length - NAME.length / 2) < Math.abs(words.slice(0, best).join(' ').length - NAME.length / 2)) best = i;
  lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

const MANGO_STYLE = {
  face: [[0, '#fffbe0'], [0.16, '#fff27a'], [0.38, '#ffd21e'], [0.5, '#ffb60a'], [0.54, '#ff8c0a'], [0.76, '#f05a06'], [0.9, '#c43a02'], [1, '#ff9a2a']],
  extrude: ['#9a2a04', '#3a0a00'],
  edge: '#2a0600',
  gloss: 0.55,
};

/** A marigold for the tile (smaller copy of the scene's). */
function marigold(x, y, r, yellow, seed) {
  const rr = L.rng(seed);
  const [light, mid, dark] = yellow ? ['#fff27a', '#ffc81a', '#c87a04'] : ['#ffc04a', '#ff7a0a', '#b33a00'];
  let petals = '';
  for (let ring = 0; ring < 3; ring++) {
    const n = 9 + ring * 3;
    const rad = r * (1 - ring * 0.3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rr() * 0.4;
      const px = x + Math.sin(a) * rad * 0.62, py = y - Math.cos(a) * rad * 0.62;
      petals += `<ellipse cx="${f2(px)}" cy="${f2(py)}" rx="${f2(rad * 0.42)}" ry="${f2(rad * 0.3)}" fill="${ring === 2 ? light : ring === 1 ? mid : dark}" transform="rotate(${f2((a * 180) / Math.PI)} ${f2(px)} ${f2(py)})"/>`;
    }
  }
  return `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${dark}"/>${petals}`;
}

function scene() {
  const s = 175 / 164;
  const burst = K.rays('mmRays', 85.5, 62, 150, 22, '#fff0b0', { opacity: 0.5, width: 0.4, rot: 3 });
  const glowBack = K.glow('mmGlow', 85.5, 64, 92, 78, '#ff9a1e', 0.85);
  const glowSun = K.glow('mmSun', 85.5, 60, 52, 46, '#fff4c0', 0.8);
  const band = K.band('mmBand', 104, '#1a0410', 0.95);
  const fruit = (name, x, y, size, rot) => `<g transform="rotate(${rot} ${f2(x + size / 2)} ${f2(y + size / 2)})"><image href="${K.asset(`mangomela/sym-${name}.webp`)}" x="${f2(x)}" y="${f2(y)}" width="${size}" height="${size}" filter="url(#mmDropT)"/></g>`;
  const defs =
    burst.defs + glowBack.defs + glowSun.defs + band.defs +
    `<filter id="mmDropT" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="2.6" flood-color="#1a0400" flood-opacity="0.7"/></filter>`;
  const body = `
    <image href="${K.asset('mangomela/scene.webp')}" x="${f2(85.5 - 206 * s)}" y="0" width="${f2(412 * s)}" height="175" preserveAspectRatio="none"/>
    <rect width="${K.W}" height="${K.H}" fill="#2a0418" opacity="0.22"/>
    ${glowBack.body}${burst.body}${glowSun.body}
    ${fruit('pomegranate', 0, 52, 58, -14)}
    ${fruit('banana', 113, 50, 58, 12)}
    ${fruit('mango', 30, 8, 110, -6)}
    ${marigold(20, 112, 7, false, 3)}${marigold(151, 110, 6.5, true, 4)}
    ${K.coin(34, 104, 8, { tilt: 0.64, rot: -16 })}
    ${K.coin(138, 100, 7.5, { tilt: 0.6, rot: 18 })}
    ${band.body}`;
  return { defs, body, over: K.sparkle(118, 30, 6) + K.sparkle(52, 40, 4.5) + K.sparkle(132, 132, 4) };
}

const two = lines.length === 2;
module.exports = K.tile({
  out: 'assets/icons/mango-mela.webp',
  rim: 'orange',
  scene,
  name: {
    lines: two
      ? [
          { text: lines[0], y: 143, size: 27, font: 'Titan One', ls: 0.6, max: 150, cap: 0.7 },
          { text: lines[1], y: 167, size: 27, font: 'Titan One', ls: 0.6, max: 150, cap: 0.7 },
        ]
      : [{ text: lines[0], y: 160, size: 30, font: 'Titan One', ls: 0.6, max: 150, cap: 0.7 }],
    style: MANGO_STYLE,
    outline: 2.1,
    depth: 2.8,
  },
});
