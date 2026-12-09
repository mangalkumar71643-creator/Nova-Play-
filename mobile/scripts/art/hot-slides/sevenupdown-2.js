// Seven Up Down, slide 2: LUCKY SEVEN. A giant gold 7 between two dice; a Seven pays 5.88x.
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { die, ivoryDef, halo } = require('./_casino');
const [h, hd] = halo(glow, 'gG', 450, 340, 410, 260, '#1DB25E', 0.45);
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/seven-up-down-slide-2.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="340" r="190" fill="url(#gGoldL)"/>
  ${die(150, 420, -16, 150, 6, '#C4172E')}${die(750, 420, 14, 150, 1, '#1B1530')}
  ${bigText('7', 450, 440, 400, { fill: 'amountGold', spacing: 0, sw: 14, stroke: '#4A0E06' })}
  ${bigText('LUCKY', 450, 112, 84, { spacing: 5, sw: 8 })}
  ${spark(210, 200, 13, 10)}${spark(704, 226, 10, -12)}${spark(450, 176, 8)}${spark(100, 270, 8)}${spark(810, 290, 9)}
  ${pill(450, 586, 600, 70, 'plateRed', 'ROLL A SEVEN · PAYS <tspan fill="url(#amountGold)" font-size="36">5.88x</tspan>', { size: 26 })}
`, `${hd}${glow('gGoldL', 450, 340, 190, '#FFD860', 0.5)}${ivoryDef}`),
};
