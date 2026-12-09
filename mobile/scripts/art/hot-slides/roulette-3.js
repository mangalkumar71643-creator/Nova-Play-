// Roulette, slide 3: 37 POCKETS. A big wheel running off the right edge of the stage, the big figure on the left.
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { wheel, wheelDefs, halo } = require('./_casino');
const [h, hd] = halo(glow, 'gP', 560, 340, 380, 270, '#7A2CC4', 0.5);
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/roulette-slide-3.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="650" cy="350" r="240" fill="url(#gGoldL)"/>
  ${wheel(650, 350, 212, { rot: 70, ballDeg: 200 })}
  ${bigText('ROULETTE', 64, 112, 70, { anchor: 'start', spacing: 3, sw: 7 })}
  ${bigText('36.26x', 54, 300, 104, { anchor: 'start', fill: 'amountGold', spacing: 1, sw: 9, stroke: '#4A0E06' })}
  <text x="62" y="350" font-family="SF" font-weight="900" font-size="23" letter-spacing="2" fill="#FFE9B0" stroke="#4A0C08" stroke-width="5" paint-order="stroke">ON A SINGLE NUMBER</text>
  ${spark(120, 460, 12, 10)}${spark(300, 200, 9)}${spark(840, 116, 12, -8)}
  ${pill(290, 560, 460, 66, 'plateBlue', '37 POCKETS · 0 TO 36', { size: 26 })}
`, `${hd}${glow('gGoldL', 650, 350, 240, '#FFD860', 0.45)}${wheelDefs()}`),
};
