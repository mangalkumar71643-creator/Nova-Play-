// Seven Up Down, slide 1: DOWN - 7 - UP. Two dice over the three boxes of the game. Real pays (sevenUpDownService, 98%): Down 2-6 and Up 8-12 2.35x, a Seven 5.88x.
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { die, ivoryDef, halo } = require('./_casino');
const [h, hd] = halo(glow, 'gT', 450, 330, 410, 250, '#14B8A6', 0.4);
const box = (cx, label, pay, fill) => `<g filter="url(#sShadow)"><g filter="url(#gBev)"><rect x="${cx - 126}" y="438" width="252" height="132" rx="26" fill="url(#gGold)"/></g>
  <rect x="${cx - 118}" y="446" width="236" height="116" rx="20" fill="url(#${fill})"/><rect x="${cx - 100}" y="452" width="200" height="34" rx="16" fill="#fff" opacity="0.14"/>
  <text x="${cx}" y="500" text-anchor="middle" font-family="SF" font-weight="900" font-size="34" fill="#FFE9B0" stroke="#3A0008" stroke-width="5" paint-order="stroke">${label}</text>
  <text x="${cx}" y="545" text-anchor="middle" font-family="SF" font-weight="900" font-size="38" fill="url(#amountGold)" stroke="#3A0008" stroke-width="5" paint-order="stroke">${pay}</text></g>`;
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/seven-up-down-slide-1.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="300" r="170" fill="url(#gGoldL)"/>
  ${die(330, 292, -14, 176, 3, '#C4172E')}${die(580, 300, 16, 176, 4, '#1B1530')}
  ${bigText('7 UP DOWN', 450, 122, 94, { spacing: 3, sw: 8 })}
  ${spark(150, 216, 13, 10)}${spark(752, 222, 10, -12)}${spark(450, 196, 8)}
  ${box(166, 'DOWN', '2.35x', 'plateBlue')}${box(450, 'SEVEN', '5.88x', 'plateRed')}${box(734, 'UP', '2.35x', 'plateBlue')}
`, `${hd}${glow('gGoldL', 450, 300, 170, '#FFD860', 0.5)}${ivoryDef}`),
};
