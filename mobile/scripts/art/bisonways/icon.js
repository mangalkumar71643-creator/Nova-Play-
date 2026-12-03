// The Home-screen tile of the wildlife slot (the size of the other game icons): the sunset stampede (the game's scene.webp),
// the WILD medallion and the bison portrait, the game's name (from src/screens/bisonways/name.ts) in gold western letters,
// and a NEW badge. Build scene and symbols first.
const fs = require('fs');
const path = require('path');
const L = require('./_lib');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const img = (file) => 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'bisonways', file + '.webp')).toString('base64');

const NAME = L.gameName().toUpperCase();
const words = NAME.split(' ');
let lines = [NAME];
if (NAME.length > 10 && words.length > 1) {
  let best = 1;
  for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(' ').length - NAME.length / 2) < Math.abs(words.slice(0, best).join(' ').length - NAME.length / 2)) best = i;
  lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
const sizeFor = (s, max) => Math.min(max, 160 / (s.length * 0.72));

module.exports = {
  width: 171,
  height: 175,
  scale: 2,
  out: 'assets/icons/bison-ways.webp',
  quality: 90,
  svg: () => {
    const two = lines.length === 2;
    const t = (s, y, size) =>
      `<text x="85.5" y="${y}" text-anchor="middle" font-family="Rye" font-size="${size.toFixed(1)}" letter-spacing="1" fill="url(#name)" stroke="#2a0602" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${s}</text>`;
    const text = two ? t(lines[0], 143, sizeFor(lines[0], 24)) + t(lines[1], 166, sizeFor(lines[1], 24)) : t(lines[0], 160, sizeFor(lines[0], 26));
    return L.svg(
      171,
      175,
      `
  <g clip-path="url(#clip)">
    <image href="${img('scene')}" x="-70" y="-4" width="300" height="204" preserveAspectRatio="none"/>
    <rect y="106" width="171" height="69" fill="url(#low)"/>
    <image href="${img('sym-wild')}" x="116" y="58" width="54" height="52"/>
    <image href="${img('sym-bison')}" x="2" y="60" width="54" height="52"/>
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
  ${L.gradient('low', [[0, '#1a0404', 0], [0.4, '#1a0404', 0.75], [1, '#0c0202', 0.95]])}
  ${L.gradient('rim', [[0, '#fff3c0'], [0.5, '#e0a020'], [1, '#8a5206']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
  ${L.gradient('name', [[0, '#fffbe0'], [0.35, '#ffe07a'], [0.7, '#f0a820'], [1, '#c87a08']])}
  ${L.gradient('newBg', [[0, '#ff7a2a'], [1, '#c0300a']])}`
    );
  },
};
