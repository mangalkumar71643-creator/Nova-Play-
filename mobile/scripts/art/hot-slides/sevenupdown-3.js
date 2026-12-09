// Seven Up Down, slide 3: PICK THE TOTAL. Snake eyes and double six; one exact total of 2 or 12 pays 35.28x.
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { die, ivoryDef, halo } = require('./_casino');
const [h, hd] = halo(glow, 'gV', 450, 340, 410, 260, '#7A2CC4', 0.45);
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/seven-up-down-slide-3.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="330" r="190" fill="url(#gGoldL)"/>
  ${die(84, 330, -12, 100, 1, '#C4172E')}${die(190, 384, 14, 100, 1, '#C4172E')}
  ${die(710, 384, -14, 100, 6, '#1B1530')}${die(816, 330, 12, 100, 6, '#1B1530')}
  ${bigText('35.28x', 450, 376, 100, { fill: 'amountGold', spacing: 1, sw: 9, stroke: '#4A0E06' })}
  ${bigText('7 UP DOWN', 450, 118, 84, { spacing: 3, sw: 8 })}
  ${spark(250, 214, 13, 10)}${spark(660, 220, 10, -12)}${spark(450, 196, 8)}${spark(90, 460, 8)}${spark(820, 470, 9)}
  ${pill(450, 560, 640, 70, 'plateBlue', 'HIT AN EXACT TOTAL OF <tspan fill="url(#amountGold)" font-size="34">2 OR 12</tspan>', { size: 26 })}
`, `${hd}${glow('gGoldL', 450, 330, 190, '#FFD860', 0.45)}${ivoryDef}`),
};
