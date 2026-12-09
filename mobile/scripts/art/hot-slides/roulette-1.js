// Roulette, slide 1: SPIN THE WHEEL. The game's wheel (37 pockets, 0 to 36) big in the middle, the name above, what one number pays
// (36.26x: 98% x 37 pockets, rouletteService multiplierFor at the shared table return).
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { wheel, wheelDefs, halo } = require('./_casino');
const [h, hd] = halo(glow, 'gRed', 450, 360, 400, 250, '#D0213A', 0.45);
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/roulette-slide-1.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="352" r="230" fill="url(#gGoldL)"/>
  ${wheel(450, 352, 196, { rot: -18, ballDeg: 50 })}
  ${bigText('ROULETTE', 450, 118, 100, { spacing: 4, sw: 8 })}
  ${spark(150, 214, 13, 10)}${spark(752, 232, 10, -12)}${spark(112, 420, 8)}${spark(804, 430, 9, 8)}
  ${pill(450, 590, 600, 70, 'plateRed', 'ONE NUMBER PAYS <tspan fill="url(#amountGold)" font-size="36">36.26x</tspan>', { size: 27 })}
`, `${hd}${glow('gGoldL', 450, 352, 230, '#FFD860', 0.5)}${wheelDefs()}`),
};
