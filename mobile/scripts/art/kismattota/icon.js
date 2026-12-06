// The Home-screen tile of the fortune-teller slot (built with ../tiles/_kit.js): the tent's night (the game's scene.webp) behind
// the parrot astrologer with its fortune card in a glow of rays, the crescent moon and the kundli beside it, coins, and the game's
// name (src/screens/kismattota/name.ts) in 3D gold letters on a ruby extrusion. Build the scene and the symbols first
// (kismattota/scene, kismattota/symbols).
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

const TOTA_STYLE = {
  face: [[0, '#fffbe6'], [0.18, '#fff0a0'], [0.4, '#ffd23a'], [0.52, '#f0a81e'], [0.56, '#d8820a'], [0.78, '#b05e06'], [0.92, '#8a4204'], [1, '#ffc84a']],
  extrude: ['#a0124e', '#3a0420'],
  edge: '#1e0212',
  gloss: 0.55,
};

function scene() {
  const s = 175 / 160;
  const burst = K.rays('ktRays', 85.5, 64, 150, 22, '#ffd8f0', { opacity: 0.45, width: 0.4, rot: 3 });
  const glowBack = K.glow('ktGlowB', 85.5, 66, 92, 78, '#c2188a', 0.85);
  const glowSun = K.glow('ktGlowS', 85.5, 60, 50, 44, '#ffe8a0', 0.7);
  const band = K.band('ktBand', 104, '#12042a', 0.95);
  const p = L.parrot('ip', { card: true, turban: true });
  const sym = (name, x, y, size, rot) => `<g transform="rotate(${rot} ${f2(x + size / 2)} ${f2(y + size / 2)})"><image href="${K.asset(`kismattota/sym-${name}.webp`)}" x="${f2(x)}" y="${f2(y)}" width="${size}" height="${size}" filter="url(#ktDropT)"/></g>`;
  const defs =
    burst.defs + glowBack.defs + glowSun.defs + band.defs + p.defs + L.goldDefs() + L.ktDefs() +
    `<filter id="ktDropT" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="2.6" flood-color="#0a0218" flood-opacity="0.75"/></filter>`;
  const body = `
    <image href="${K.asset('kismattota/scene.webp')}" x="${f2(85.5 - 206 * s)}" y="-14" width="${f2(412 * s)}" height="${f2(270 * s * 0.68)}" preserveAspectRatio="none"/>
    <rect width="${K.W}" height="${K.H}" fill="#12042a" opacity="0.25"/>
    ${glowBack.body}${burst.body}${glowSun.body}
    ${sym('chand', -2, 40, 56, -12)}
    ${sym('scatter', 116, 46, 54, 10)}
    <g transform="translate(16 2) scale(0.66)" filter="url(#ktDropT)">${p.body}</g>
    ${K.coin(30, 108, 8, { tilt: 0.64, rot: -16 })}
    ${K.coin(142, 104, 7.5, { tilt: 0.6, rot: 18 })}
    ${band.body}`;
  return { defs, body, over: K.sparkle(124, 30, 6) + K.sparkle(40, 34, 4.5) + K.sparkle(134, 130, 4) };
}

const two = lines.length === 2;
module.exports = K.tile({
  out: 'assets/icons/kismat-tota.webp',
  rim: 'purple',
  scene,
  name: {
    lines: two
      ? [
          { text: lines[0], y: 143, size: 27, font: 'Yatra One', ls: 0.6, max: 150, cap: 0.68 },
          { text: lines[1], y: 167, size: 27, font: 'Yatra One', ls: 0.6, max: 150, cap: 0.68 },
        ]
      : [{ text: lines[0], y: 160, size: 30, font: 'Yatra One', ls: 0.6, max: 150, cap: 0.68 }],
    style: TOTA_STYLE,
    outline: 2.1,
    depth: 2.8,
  },
});
