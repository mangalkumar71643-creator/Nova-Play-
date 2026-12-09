// Baccarat, slide 3: PAIRS. A fan of three queens; a Pair side bet pays 12.74x (98% x 13).
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { card, cardDefs } = require('./_cards');
const { halo } = require('./_casino');
const [h, hd] = halo(glow, 'gBl', 450, 350, 410, 260, '#2F7BFF', 0.45);
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/baccarat-slide-3.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="352" r="180" fill="url(#gGoldL)"/>
  ${card(250, 392, -22, { rank: 'Q', kind: 'D', scale: 0.86 })}${card(650, 392, 22, { rank: 'Q', kind: 'C', scale: 0.86 })}
  ${card(450, 366, 0, { rank: 'Q', kind: 'H', scale: 0.98, halo: '#FFD860' })}
  ${bigText('PAIR', 450, 128, 110, { spacing: 6, sw: 9 })}
  ${spark(130, 232, 13, 10)}${spark(780, 240, 10, -12)}${spark(450, 196, 8)}
  ${pill(450, 580, 640, 70, 'plateRed', 'BACCARAT PAIR BET PAYS <tspan fill="url(#amountGold)" font-size="34">12.74x</tspan>', { size: 24 })}
`, `${hd}${glow('gGoldL', 450, 352, 180, '#FFD860', 0.5)}${cardDefs()}`),
};
