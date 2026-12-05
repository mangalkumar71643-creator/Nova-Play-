// The Home-screen tile of the power-wheel slot, in the look of the older painted tiles (built with ../tiles/_kit.js): the steel
// bull's head (_bull.js) big in the middle with its eyes glowing, a furnace glow and sunburst behind it, lightning striking
// its horns, sparks and embers; the game's name (src/screens/bullwheel/name.ts) in 3D steel and fire letters.
const K = require('../tiles/_kit');
const L = require('./_lib');
const B = require('./_bull');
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

const HK = 0.44; // the head's size in the tile
const HX = 85.5;
const HY = 76;

function scene() {
  const head = B.head('th', { spread: 0.9, lift: 0.95, eyes: 1, rim: 0.9, grime: true });
  const burst = K.rays('shRays', HX, 58, 150, 20, '#ffbf7a', { opacity: 0.5, width: 0.42, rot: 4 });
  const glowBack = K.glow('shGlow', HX, 64, 98, 86, '#ff5a12', 0.9);
  const glowHot = K.glow('shHot', HX, 56, 52, 46, '#ffd36a', 0.65);
  const band = K.band('shBand', 106, '#130302', 0.95);
  const r = L.rng(17);
  let embers = '';
  for (let i = 0; i < 34; i++) {
    const x = r() * K.W, y = 6 + r() * 112;
    embers += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(0.35 + r() * 0.9)}" fill="${r() < 0.5 ? '#ffd27a' : '#ff8a30'}" opacity="${f2(0.45 + r() * 0.5)}"/>`;
  }
  // lightning from the top corners onto the horn tips
  const tipR = [HX + 121 * HK * 0.9, HY - 150 * HK * 0.95], tipL = [HX - 121 * HK * 0.9, tipR[1]];
  const bolts = [
    L.bolt(5, 172, 2, tipR[0] + 2, tipR[1] + 2, 6, 0.16),
    L.bolt(9, -2, 4, tipL[0] - 2, tipL[1] + 2, 6, 0.16),
    L.bolt(13, 168, 40, tipR[0] + 6, tipR[1] + 10, 4, 0.2),
  ]
    .map((d) => `<path d="${d}" fill="none" stroke="#37d2ff" stroke-width="3.2" opacity="0.55" filter="url(#shSoft)"/><path d="${d}" fill="none" stroke="#e8fdff" stroke-width="1"/>`)
    .join('');
  // sparks flying off the horns
  let sparks = '';
  [[tipR, -30], [tipR, 10], [tipR, 50], [tipL, 210], [tipL, 170], [tipL, 130]].forEach(([[x, y], a], i) => {
    const len = 7 + (i % 3) * 3, rad = (a * Math.PI) / 180;
    sparks += `<path d="M${f2(x + Math.cos(rad) * 3)} ${f2(y + Math.sin(rad) * 3)} l${f2(Math.cos(rad) * len)} ${f2(Math.sin(rad) * len)}" stroke="#fff3c0" stroke-width="0.9" stroke-linecap="round"/>`;
  });

  const defs =
    L.sharedDefs() + head.defs + burst.defs + glowBack.defs + glowHot.defs + band.defs +
    K.L.gradient('shSky', [[0, '#14050a'], [0.5, '#3e0d06'], [1, '#100304']]) +
    `<filter id="shSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.4"/></filter>` +
    `<filter id="shEmbers" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.4"/></filter>` +
    `<filter id="shHeadDrop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="3.5" flood-color="#000" flood-opacity="0.75"/></filter>`;

  const body = `
    <rect width="${K.W}" height="${K.H}" fill="url(#shSky)"/>
    ${glowBack.body}${burst.body}${glowHot.body}
    <g filter="url(#shEmbers)">${embers}</g>
    ${bolts}
    <g filter="url(#shHeadDrop)"><g transform="translate(${HX} ${HY}) scale(${HK})">${head.body}</g></g>
    ${sparks}
    ${K.coin(20, 108, 9, { tilt: 0.64, rot: -16 })}
    ${K.coin(152, 108, 8.5, { tilt: 0.6, rot: 18 })}
    ${band.body}`;
  return { defs, body, over: K.sparkle(tipR[0], tipR[1], 6, '#e8fdff') + K.sparkle(tipL[0], tipL[1], 5, '#e8fdff') + K.sparkle(128, 132, 4) };
}

const two = lines.length === 2;
module.exports = K.tile({
  out: 'assets/icons/bull-wheel.webp',
  rim: 'red',
  scene,
  name: {
    lines: two
      ? [
          { text: lines[0], y: 144, size: 28, font: 'Black Ops One', ls: 1.5, max: 146, cap: 0.72, style: 'silver' },
          { text: lines[1], y: 167, size: 28, font: 'Black Ops One', ls: 1.5, max: 146, cap: 0.72, style: 'fire' },
        ]
      : [{ text: lines[0], y: 160, size: 30, font: 'Black Ops One', ls: 1.5, max: 150, cap: 0.72, style: 'silver' }],
    outline: 2.1,
    depth: 2.8,
  },
});
