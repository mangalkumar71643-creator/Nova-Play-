// The control deck of the gem-wheel slot (412 x 148 units; the screen puts its top at y = 582): deep royal-blue lacquer
// with gold rims, the WIN plate at the top, the Balance plate at the bottom and the round seat of the spin button; the
// buttons are drawn over it (buttons.js).
const L = require('./_lib');

module.exports = {
  width: 412,
  height: 148,
  scale: 2.5,
  out: 'assets/gemwheel/panel.webp',
  quality: 86,
  svg: () =>
    L.svg(
      412,
      148,
      `
  <rect width="412" height="148" fill="url(#deck)"/>
  ${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 36 + 18} 14 l 8 8 l -8 8 l -8 -8 Z" fill="none" stroke="#c8a050" stroke-opacity="0.1" stroke-width="1"/>`).join('')}
  <rect x="0" y="0" width="412" height="5" fill="url(#gGold)" filter="url(#gBev)"/>
  <path d="M0 5.5 H412" stroke="#0a0620" stroke-width="1"/>
  <!-- the WIN plate -->
  <rect x="96" y="10" width="220" height="28" rx="14" fill="url(#plate)"/>
  <rect x="96" y="10" width="220" height="28" rx="14" fill="none" stroke="url(#gGoldD)" stroke-width="2" filter="url(#gBev)"/>
  <!-- the Balance plate -->
  <rect x="106" y="116" width="200" height="26" rx="13" fill="url(#plate)"/>
  <rect x="106" y="116" width="200" height="26" rx="13" fill="none" stroke="url(#gGoldD)" stroke-width="1.6" filter="url(#gBev)" opacity="0.85"/>
  <!-- the round seat of the spin button -->
  <circle cx="206" cy="76" r="48" fill="url(#seat)"/>
  <circle cx="206" cy="76" r="48" fill="none" stroke="url(#gGoldD)" stroke-width="2.6" filter="url(#gBev)"/>
  <rect x="0" y="146" width="412" height="2" fill="#000" opacity="0.5"/>
`,
      `${L.sharedDefs()}
  ${L.gradient('deck', [[0, '#1e2c84'], [0.45, '#111a58'], [1, '#080a2c']])}
  ${L.gradient('plate', [[0, '#05041a'], [1, '#14104a']])}
  ${L.radial('seat', [[0.7, '#16125a'], [1, '#07061e']])}`
    ),
};
