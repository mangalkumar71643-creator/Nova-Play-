// Baccarat, slide 2: THE TIE. Two sevens side by side, a TIE bet pays 10.27x.
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { card, cardDefs } = require('./_cards');
const { halo } = require('./_casino');
const [h, hd] = halo(glow, 'gPu', 450, 350, 410, 260, '#7A2CC4', 0.5);
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/baccarat-slide-2.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="350" r="190" fill="url(#gGoldL)"/>
  ${card(222, 372, -10, { rank: '7', kind: 'H', scale: 0.98, halo: '#FFD860' })}${card(678, 372, 10, { rank: '7', kind: 'S', scale: 0.98, halo: '#FFD860' })}
  ${bigText('TIE', 450, 410, 116, { fill: 'amountGold', spacing: 6, sw: 10, stroke: '#4A0E06' })}
  ${bigText('BACCARAT', 450, 118, 88, { spacing: 4, sw: 8 })}
  ${spark(120, 232, 13, 10)}${spark(784, 236, 10, -12)}${spark(450, 200, 8)}${spark(104, 470, 8)}${spark(800, 478, 9)}
  ${pill(450, 580, 600, 70, 'plateRed', 'SAME TOTAL · PAYS <tspan fill="url(#amountGold)" font-size="36">10.27x</tspan>', { size: 26 })}
`, `${hd}${glow('gGoldL', 450, 350, 190, '#FFD860', 0.5)}${cardDefs()}`),
};
