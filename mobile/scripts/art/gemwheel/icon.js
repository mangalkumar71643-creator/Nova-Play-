// The Home-screen tile of the gem-wheel slot, in the look of the older painted tiles (built with ../tiles/_kit.js): the game's
// two-ring Lucky Wheel big in the middle (its own wheel pieces), the golden peacock's tail fanned behind it, a diamond and an
// amethyst heart in front, coins and a golden sunburst over the night palace; the game's name (src/screens/gemwheel/name.ts)
// in 3D gold letters. Build the wheel and symbols first (gemwheel/wheel, gemwheel/symbols).
const K = require('../tiles/_kit');
const L = require('./_lib');
const { f2 } = K;

const img = (file) => K.asset(`gemwheel/${file}.webp`);

// The name on one line, or on two at its middle space when it is long (each line shrinks to fit once the fonts are in).
const NAME = L.gameName().toUpperCase();
const words = NAME.split(' ');
let lines = [NAME];
if (NAME.length > 9 && words.length > 1) {
  let best = 1;
  for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(' ').length - NAME.length / 2) < Math.abs(words.slice(0, best).join(' ').length - NAME.length / 2)) best = i;
  lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

const WX = 85.5;
const WY = 60;
const WD = 108; // the wheel's size in the tile

function scene() {
  const bird = L.peacock('gwP', WX, 104, 96, { spread: 104, rows: [[0.99, 21], [0.8, 17], [0.6, 13]], detail: 0.8 });
  const burst = K.rays('gwRays', WX, WY, 150, 22, '#ffe9a8', { opacity: 0.5, width: 0.42, rot: 8 });
  const glowBack = K.glow('gwGlow', WX, WY, 96, 84, '#ff4fd0', 0.75);
  const glowGold = K.glow('gwGold', WX, WY, 64, 62, '#ffd36a', 0.85);
  const band = K.band('gwBand', 106, '#0c0326', 0.95);
  const wheel = ['wheel-rim', 'wheel-outer', 'wheel-outer-labels', 'wheel-inner', 'wheel-inner-labels', 'wheel-hub', 'wheel-lights']
    .map((p) => `<image href="${img(p)}" x="${f2(WX - WD / 2)}" y="${f2(WY - WD / 2)}" width="${WD}" height="${WD}"/>`)
    .join('');

  const defs =
    bird.defs + burst.defs + glowBack.defs + glowGold.defs + band.defs +
    K.L.gradient('gwSky', [[0, '#14043a'], [0.5, '#3c0b6e'], [1, '#100326']]) +
    `<filter id="gwWheelShadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="3.4" flood-color="#0a0020" flood-opacity="0.8"/></filter>` +
    `<filter id="gwLamps" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.4"/></filter>` +
    `<filter id="gwGemDrop" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.6"/></filter>`;

  const body = `
    <rect width="${K.W}" height="${K.H}" fill="url(#gwSky)"/>
    ${glowBack.body}${burst.body}
    <g opacity="0.95">${bird.body}</g>
    ${glowGold.body}
    ${K.bokeh([[14, 16, 2, '#ffd6f4', 0.8], [158, 20, 2.2, '#fff3b0', 0.8], [150, 64, 1.5, '#fff', 0.7], [20, 64, 1.5, '#fff', 0.7]])}
    <g filter="url(#gwWheelShadow)">${wheel}</g>
    <g filter="url(#gwLamps)" opacity="0.9"><image href="${img('wheel-lights')}" x="${f2(WX - WD / 2)}" y="${f2(WY - WD / 2)}" width="${WD}" height="${WD}"/></g>
    <g filter="url(#gwGemDrop)">
      <image href="${img('sym-diamond')}" x="-8" y="78" width="62" height="48"/>
      <image href="${img('sym-amethyst')}" x="117" y="80" width="60" height="46"/>
    </g>
    ${K.coin(46, 116, 8, { tilt: 0.64, rot: -14 })}
    ${K.coin(126, 117, 7.5, { tilt: 0.6, rot: 16 })}
    ${K.coin(156, 12, 5.5, { tilt: 0.74, rot: 10, blur: 1 })}
    ${band.body}`;
  return { defs, body, over: K.sparkle(WX + 30, WY - 36, 6) + K.sparkle(24, 92, 5) + K.sparkle(138, 132, 4) };
}

const two = lines.length === 2;
module.exports = K.tile({
  out: 'assets/icons/gem-wheel.webp',
  rim: 'purple',
  scene,
  name: {
    lines: two
      ? [
          { text: lines[0], y: 144, size: 27, font: 'Cinzel', ls: 1, max: 150, cap: 0.7 },
          { text: lines[1], y: 167, size: 27, font: 'Cinzel', ls: 1, max: 150, cap: 0.7 },
        ]
      : [{ text: lines[0], y: 160, size: 30, font: 'Cinzel', ls: 1, max: 152, cap: 0.7 }],
    outline: 2.1,
    depth: 2.8,
  },
});
