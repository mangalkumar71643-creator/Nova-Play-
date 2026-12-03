// The name plate under the scene (412 x 44 units): a carved wooden beam with gold rims and nails, and the game's name (from
// src/screens/bisonways/name.ts) in gold western letters between two running bison.
const L = require('./_lib');
const A = require('./_animals');

const NAME = L.gameName().toUpperCase();
// the name fits between x = 60 and 352 whatever its length: the letters get smaller for a long name
const SIZE = Math.min(27, 292 / (NAME.length * 0.72));

module.exports = {
  width: 412,
  height: 44,
  scale: 2.5,
  out: 'assets/bisonways/title.webp',
  quality: 88,
  svg: () => {
    const r = L.rng(9);
    let g = '';
    for (let i = 0; i < 16; i++) {
      const y = 6 + r() * 32;
      g += `M0 ${y.toFixed(1)} C 140 ${(y + (r() - 0.5) * 3).toFixed(1)}, 280 ${(y + (r() - 0.5) * 3).toFixed(1)}, 412 ${y.toFixed(1)} `;
    }
    return L.svg(
      412,
      44,
      `
  <rect x="0" y="3" width="412" height="38" fill="url(#beam)"/>
  <path d="${g}" fill="none" stroke="#1a0804" stroke-width="0.7" opacity="0.4"/>
  <g filter="url(#gBev)"><rect x="0" y="0" width="412" height="4.5" fill="url(#gGold)"/><rect x="0" y="39.5" width="412" height="4.5" fill="url(#gGold)"/></g>
  <path d="M0 5 H412 M0 39 H412" stroke="#140602" stroke-width="1"/>
  ${[8, 404].map((x) => `<circle cx="${x}" cy="22" r="2.6" fill="url(#gGold)" filter="url(#gBev)"/>`).join('')}
  <g transform="translate(16 9) scale(0.13)"><path d="${A.runningBison}" fill="#ffc060"/></g>
  <g transform="translate(396 9) scale(-0.13 0.13)"><path d="${A.runningBison}" fill="#ffc060"/></g>
  <g filter="url(#gDrop)"><g filter="url(#gBev)">
    <text x="206" y="${(22 + SIZE * 0.36).toFixed(1)}" text-anchor="middle" font-family="Rye" font-size="${SIZE.toFixed(1)}" letter-spacing="1.5" fill="url(#nameGold)" stroke="#2a0602" stroke-width="2.8" paint-order="stroke" stroke-linejoin="round">${NAME}</text>
  </g></g>
`,
      `${L.sharedDefs()}
  ${L.gradient('beam', [[0, '#8a4a20'], [0.5, '#5a2c10'], [1, '#2e1406']])}
  ${L.gradient('nameGold', [[0, '#fffbe0'], [0.3, '#ffe27a'], [0.62, '#f0a820'], [1, '#c87a08']])}`
    );
  },
};
