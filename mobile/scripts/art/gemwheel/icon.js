// The Home-screen tile of the gem-wheel slot (the size of the other game icons): the golden peacock in front of the night
// palace (the game's scene.webp), the WHEEL coin and a diamond, the game's name (from src/screens/gemwheel/name.ts) in gold
// and a NEW badge. Build scene, symbols and coins first.
const fs = require('fs');
const path = require('path');
const L = require('./_lib');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const img = (file) => 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'gemwheel', file + '.webp')).toString('base64');

// The name on one line, or on two at its middle space when it is long; the letters shrink to fit 160 units.
const NAME = L.gameName().toUpperCase();
const words = NAME.split(' ');
let lines = [NAME];
if (NAME.length > 10 && words.length > 1) {
  let best = 1;
  for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(' ').length - NAME.length / 2) < Math.abs(words.slice(0, best).join(' ').length - NAME.length / 2)) best = i;
  lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
const sizeFor = (s, max) => Math.min(max, 158 / (s.length * 0.8));

module.exports = {
  width: 171,
  height: 175,
  scale: 2,
  out: 'assets/icons/gem-wheel.webp',
  quality: 90,
  svg: () => {
    const two = lines.length === 2;
    const s1 = sizeFor(lines[0], two ? 25 : 27);
    const s2 = two ? sizeFor(lines[1], 25) : 0;
    const text = two
      ? `<text x="85.5" y="144" text-anchor="middle" font-family="Cinzel Decorative" font-weight="900" font-size="${s1.toFixed(1)}" letter-spacing="1" fill="url(#name)" stroke="#2a0a02" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${lines[0]}</text>
         <text x="85.5" y="167" text-anchor="middle" font-family="Cinzel Decorative" font-weight="900" font-size="${s2.toFixed(1)}" letter-spacing="1" fill="url(#name)" stroke="#2a0a02" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${lines[1]}</text>`
      : `<text x="85.5" y="160" text-anchor="middle" font-family="Cinzel Decorative" font-weight="900" font-size="${s1.toFixed(1)}" letter-spacing="1" fill="url(#name)" stroke="#2a0a02" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${lines[0]}</text>`;
    return L.svg(
      171,
      175,
      `
  <g clip-path="url(#clip)">
    <image href="${img('scene')}" x="-37" y="-6" width="245" height="178" preserveAspectRatio="none"/>
    <rect y="108" width="171" height="67" fill="url(#low)"/>
    <image href="${img('coin-wheel')}" x="118" y="70" width="50" height="50"/>
    <image href="${img('sym-diamond')}" x="-6" y="76" width="56" height="44"/>
  </g>
  <rect x="1.5" y="1.5" width="168" height="172" rx="16" fill="none" stroke="url(#rim)" stroke-width="2.8"/>
  <g filter="url(#gDrop)">${text}</g>
  <g transform="translate(8 8)">
    <rect width="40" height="17" rx="8.5" fill="url(#newBg)" stroke="#fff" stroke-width="1.2"/>
    <text x="20" y="12.6" text-anchor="middle" font-family="Inter" font-weight="900" font-size="10.5" letter-spacing="0.6" fill="#fff">NEW</text>
  </g>
`,
      `${L.sharedDefs()}
  <clipPath id="clip"><rect x="0" y="0" width="171" height="175" rx="17"/></clipPath>
  ${L.gradient('low', [[0, '#0a0630', 0], [0.4, '#0a0630', 0.78], [1, '#05031a', 0.96]])}
  ${L.gradient('rim', [[0, '#fff3c0'], [0.5, '#e0a020'], [1, '#8a5206']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
  ${L.gradient('name', [[0, '#fffbe0'], [0.35, '#ffe07a'], [0.7, '#f0a820'], [1, '#c87a08']])}
  ${L.gradient('newBg', [[0, '#ff4aa8'], [1, '#b0106a']])}`
    );
  },
};
