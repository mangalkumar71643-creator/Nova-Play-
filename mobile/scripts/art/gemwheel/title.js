// The name plate under the peacock (412 x 48 units): a royal-blue lacquered beam with gold rims, the game's name (from
// src/screens/gemwheel/name.ts) in gold Cinzel Decorative between two feather eyes, and an inset at the right end for the
// WHEEL lamp (wheel-lamp-off / wheel-lamp-on, 100 x 36 units, lit when a WHEEL coin stops in the centre).
const L = require('./_lib');

const NAME = L.gameName().toUpperCase();
// the name fits between x = 20 and 290 whatever its length: the letters get smaller for a long name
const SIZE = Math.min(27, 270 / (NAME.length * 0.78));

const eye = (x, y, r) => `<g transform="translate(${x} ${y})" filter="url(#gBevSoft)">
  <ellipse rx="${r * 0.72}" ry="${r}" fill="url(#gGoldD)"/>
  <ellipse cy="${r * 0.08}" rx="${r * 0.52}" ry="${r * 0.74}" fill="#14a86a"/>
  <ellipse cy="${r * 0.14}" rx="${r * 0.36}" ry="${r * 0.52}" fill="#19c8c0"/>
  <ellipse cy="${r * 0.2}" rx="${r * 0.22}" ry="${r * 0.32}" fill="#2a3ac8"/>
</g>`;

const title = {
  _id: 'title',
  width: 412,
  height: 48,
  scale: 2.5,
  out: 'assets/gemwheel/title.webp',
  quality: 90,
  svg: () =>
    L.svg(
      412,
      48,
      `
  <rect x="0" y="3" width="412" height="42" fill="url(#beam)"/>
  <g filter="url(#gBev)">
    <rect x="0" y="0" width="412" height="5" fill="url(#gGold)"/>
    <rect x="0" y="43" width="412" height="5" fill="url(#gGold)"/>
  </g>
  <path d="M0 5.5 H412 M0 42.5 H412" stroke="#0a0620" stroke-width="1"/>
  <path d="M0 9 H412 M0 39 H412" stroke="#e0b050" stroke-opacity="0.35" stroke-width="0.8"/>
  <!-- the inset for the WHEEL lamp -->
  <rect x="302" y="8" width="104" height="32" rx="6" fill="#06041a"/>
  <rect x="302" y="8" width="104" height="32" rx="6" fill="none" stroke="url(#gGoldD)" stroke-width="2" filter="url(#gBev)"/>
  ${eye(14, 24, 9)}${eye(287, 24, 9)}
  <g filter="url(#gDrop)">
    <g filter="url(#gBev)">
      <text x="150" y="${24 + SIZE * 0.36}" text-anchor="middle" font-family="Cinzel Decorative" font-weight="900" font-size="${SIZE.toFixed(1)}" letter-spacing="1" fill="url(#nameGold)" stroke="#2a0a02" stroke-width="2.8" paint-order="stroke" stroke-linejoin="round">${NAME}</text>
    </g>
  </g>
`,
      `${L.sharedDefs()}
  ${L.gradient('beam', [[0, '#24349a'], [0.5, '#121e66'], [1, '#0a0e3a']])}
  ${L.gradient('nameGold', [[0, '#fffbe0'], [0.3, '#ffe27a'], [0.62, '#f0a820'], [1, '#c87a08']])}`
    ),
};

const lamp = (on) => ({
  _id: on ? 'wheel-lamp-on' : 'wheel-lamp-off',
  width: 100,
  height: 36,
  scale: 3,
  out: `assets/gemwheel/${on ? 'wheel-lamp-on' : 'wheel-lamp-off'}.webp`,
  quality: 90,
  svg: () =>
    L.svg(
      100,
      36,
      `
  ${on ? '<rect x="0" y="0" width="100" height="36" rx="9" fill="url(#halo)"/>' : ''}
  <rect x="4" y="4" width="92" height="28" rx="6" fill="url(#${on ? 'lit' : 'dark'})"/>
  <rect x="4" y="4" width="92" height="28" rx="6" fill="none" stroke="${on ? '#ffe27a' : '#3a3470'}" stroke-width="1.4"/>
  ${[0, 1, 2, 3, 4, 5].map((i) => {
    const [x, y] = L.polar(17, 18, 8, i * 60);
    return `<path d="M17 18 L ${x.toFixed(2)} ${y.toFixed(2)}" stroke="${on ? '#fff3b0' : '#5a5290'}" stroke-width="1.4"/>`;
  }).join('')}
  <circle cx="17" cy="18" r="8" fill="none" stroke="${on ? '#fff3b0' : '#5a5290'}" stroke-width="1.6"/>
  <text x="58" y="23.5" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="${on ? 14.5 : 14}" letter-spacing="1.2" fill="${on ? 'url(#litText)' : '#5a5290'}" stroke="${on ? '#5a0030' : '#06041a'}" stroke-width="${on ? 2.6 : 1}" paint-order="stroke" stroke-linejoin="round">WHEEL</text>
`,
      `${L.sharedDefs()}
  ${L.gradient('dark', [[0, '#14103a'], [1, '#08061e']])}
  ${L.gradient('lit', [[0, '#ff5ab0'], [0.5, '#c0107a'], [1, '#6a0848']])}
  ${L.gradient('litText', [[0, '#fffbe0'], [0.5, '#ffe27a'], [1, '#ffb020']])}
  ${L.radial('halo', [[0.5, '#ff80d0', 0.7], [1, '#ff80d0', 0]])}`
    ),
});

module.exports = [title, lamp(false), lamp(true)];
