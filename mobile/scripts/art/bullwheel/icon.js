// The Home-screen tile of the power-wheel slot (the size of the other game icons): the steel bull in its wasteland (the game's
// scene.webp), the top of the INFERNO wheel behind its horns, the game's name (from src/screens/bullwheel/name.ts) in hot
// stencil letters, and a NEW badge. Build the scene and the wheels first.
const fs = require('fs');
const path = require('path');
const L = require('./_lib');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const img = (file) => 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'bullwheel', file + '.webp')).toString('base64');

const NAME = L.gameName().toUpperCase();
const words = NAME.split(' ');
let lines = [NAME];
if (NAME.length > 10 && words.length > 1) {
  let best = 1;
  for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(' ').length - NAME.length / 2) < Math.abs(words.slice(0, best).join(' ').length - NAME.length / 2)) best = i;
  lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
const sizeFor = (s, max) => Math.min(max, 158 / (s.length * 0.78));

module.exports = {
  width: 171,
  height: 175,
  scale: 2,
  out: 'assets/icons/bull-wheel.webp',
  quality: 90,
  svg: () => {
    const two = lines.length === 2;
    const t = (s, y, size) =>
      `<text x="85.5" y="${y}" text-anchor="middle" font-family="Black Ops One" font-size="${size.toFixed(1)}" letter-spacing="1.5" fill="url(#name)" stroke="#1a0602" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${s}</text>`;
    const text = two ? t(lines[0], 141, sizeFor(lines[0], 25)) + t(lines[1], 166, sizeFor(lines[1], 25)) : t(lines[0], 160, sizeFor(lines[0], 27));
    // the scene at 0.62: the bull's head (206, 142 in the scene) comes to (85.5, 72)
    const k = 0.62;
    const sx = 85.5 - 206 * k;
    const sy = 72 - 142 * k;
    return L.svg(
      171,
      175,
      `
  <g clip-path="url(#clip)">
    <rect width="171" height="175" fill="#1a0806"/>
    <image href="${img('scene')}" x="${sx.toFixed(2)}" y="${sy.toFixed(2)}" width="${(412 * k).toFixed(2)}" height="${(300 * k).toFixed(2)}" preserveAspectRatio="none"/>
    <rect y="104" width="171" height="71" fill="url(#low)"/>
  </g>
  <rect x="1.5" y="1.5" width="168" height="172" rx="16" fill="none" stroke="url(#rim)" stroke-width="2.8"/>
  <g filter="url(#gDrop)">${text}</g>
  <g transform="translate(8 8)">
    <rect width="40" height="17" rx="8.5" fill="url(#newBg)" stroke="#fff" stroke-width="1.2"/>
    <text x="20" y="12.6" text-anchor="middle" font-family="Russo One" font-size="10.5" letter-spacing="0.6" fill="#fff">NEW</text>
  </g>
  <g transform="translate(146 21)">
    <circle r="12" fill="url(#badge)" stroke="#e8ffff" stroke-width="1.4"/>
    <path d="${L.boltShape(-6.5, -9.2, 13, 18.4)}" fill="#fff" stroke="#0a4a8a" stroke-width="0.8" stroke-linejoin="round"/>
  </g>
`,
      `${L.sharedDefs()}
  <clipPath id="clip"><rect x="0" y="0" width="171" height="175" rx="17"/></clipPath>
  ${L.gradient('low', [[0, '#120404', 0], [0.4, '#120404', 0.78], [1, '#080202', 0.96]])}
  ${L.gradient('rim', [[0, '#e8eef4'], [0.5, '#ff8a2a'], [1, '#6a2406']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
  ${L.gradient('name', [[0, '#fffbe0'], [0.35, '#ffe07a'], [0.68, '#ff9a24'], [1, '#d8460a']])}
  ${L.gradient('newBg', [[0, '#ff7a2a'], [1, '#c0300a']])}
  ${L.radial('badge', [[0, '#bff8ff'], [0.5, '#22b8ff'], [1, '#0a4ac0']], { cx: 0.4, cy: 0.35, r: 0.7 })}`
    );
  },
};
