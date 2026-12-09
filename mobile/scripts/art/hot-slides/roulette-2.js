// Roulette, slide 2: RED OR BLACK. A red and a black chip either side of a smaller wheel; a colour pays 2.01x (98% x 37 / 18 pockets).
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { wheel, wheelDefs, chip, halo } = require('./_casino');
const [h, hd] = halo(glow, 'gB', 450, 360, 410, 250, '#E0243E', 0.4);
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/roulette-slide-2.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="360" r="200" fill="url(#gGoldL)"/>
  ${wheel(450, 372, 168, { rot: 30, ballDeg: 120 })}
  ${chip(140, 372, 104, '#C4172E', 'RED', { labelSize: 40 })}
  ${chip(760, 372, 104, '#1E1838', 'BLACK', { labelSize: 32 })}
  ${bigText('ROULETTE', 450, 122, 96, { spacing: 4, sw: 8 })}
  ${spark(110, 200, 12, 8)}${spark(790, 206, 10, -10)}${spark(450, 196, 8)}
  ${pill(450, 586, 640, 70, 'plateRed', 'RED OR BLACK PAYS <tspan fill="url(#amountGold)" font-size="36">2.01x</tspan>', { size: 27 })}
`, `${hd}${glow('gGoldL', 450, 360, 200, '#FFD860', 0.45)}${wheelDefs()}`),
};
