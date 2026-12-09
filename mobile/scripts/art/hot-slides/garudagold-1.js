// Garuda Gold, slide 1: THE GOLDEN GARUDA. The game's own Garuda (assets/garuda/hero.webp) behind the name, the multiplier reel's top coin under it.
const { svg, glow, spark, pill, bigText, asset } = require('./_lib');
const { halo } = require('./_casino');
const [h, hd] = halo(glow, 'gO', 450, 340, 410, 270, '#F08A1C', 0.5);
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/garuda-gold-slide-1.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="320" r="220" fill="url(#gGoldL)"/>
  <image href="${asset('assets/garuda/hero.webp')}" x="180" y="150" width="540" height="393"/>
  ${bigText('GARUDA GOLD', 450, 130, 90, { spacing: 3, sw: 8 })}
  ${spark(120, 230, 13, 10)}${spark(788, 236, 10, -12)}${spark(450, 176, 8)}${spark(96, 440, 8)}${spark(812, 450, 9)}
  ${pill(450, 596, 620, 66, 'plateRed', 'MULTIPLIER REEL UP TO <tspan fill="url(#amountGold)" font-size="36">500x</tspan>', { size: 26 })}
`, `${hd}${glow('gGoldL', 450, 320, 220, '#FFD860', 0.5)}`),
};
