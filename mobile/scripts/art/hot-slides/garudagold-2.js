// Garuda Gold, slide 2: THE COIN REEL. The game's multiplier coins (x500 the biggest) in a row, the name above.
const { svg, glow, spark, pill, bigText, asset } = require('./_lib');
const { halo } = require('./_casino');
const [h, hd] = halo(glow, 'gB', 450, 360, 410, 250, '#B8260E', 0.5);
const coin = (id, cx, cy, s, rot) => `<g transform="translate(${cx} ${cy}) rotate(${rot})" filter="url(#sShadow)"><image href="${asset(`assets/garuda/coin-${id}.webp`)}" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}"/></g>`;
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/garuda-gold-slide-2.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="350" r="200" fill="url(#gGoldL)"/>
  ${coin('x10', 110, 440, 130, -14)}${coin('x25', 250, 400, 150, 10)}${coin('x100', 650, 400, 150, -10)}${coin('x50', 790, 440, 130, 14)}
  ${coin('x500', 450, 340, 300, 0)}
  ${bigText('GARUDA GOLD', 450, 118, 90, { spacing: 3, sw: 8 })}
  ${spark(150, 230, 13, 10)}${spark(752, 236, 10, -12)}${spark(450, 176, 8)}${spark(100, 330, 8)}${spark(804, 320, 9)}
  ${pill(450, 580, 600, 70, 'plateRed', 'SPIN THE COINS · <tspan fill="url(#amountGold)" font-size="34">x1 TO x500</tspan>', { size: 26 })}
`, `${hd}${glow('gGoldL', 450, 350, 200, '#FFD860', 0.55)}`),
};
