// Garuda Gold, slide 3: THE GEMS. The game's gems and the golden WILD on three lines (a 3x3 slot with 5 pay lines), the name above.
const { svg, glow, spark, pill, bigText, asset } = require('./_lib');
const { halo } = require('./_casino');
const [h, hd] = halo(glow, 'gT', 450, 350, 410, 260, '#14B8A6', 0.4);
const sym = (id, cx, cy, w) => `<image href="${asset(`assets/garuda/sym-${id}.webp`)}" x="${cx - w / 2}" y="${cy - w * 0.388}" width="${w}" height="${w * 0.776}" filter="url(#sShadow)"/>`;
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/garuda-gold-slide-3.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="350" r="190" fill="url(#gGoldL)"/>
  ${sym('ruby', 190, 270, 240)}${sym('sapphire', 450, 270, 240)}${sym('emerald', 710, 270, 240)}
  ${sym('wild', 450, 440, 270)}
  ${bigText('GARUDA GOLD', 450, 118, 90, { spacing: 3, sw: 8 })}
  ${spark(110, 222, 13, 10)}${spark(792, 226, 10, -12)}${spark(450, 176, 8)}${spark(120, 500, 8)}${spark(800, 510, 9)}
  ${pill(450, 600, 560, 60, 'plateBlue', '3x3 REELS · 5 LINES · GOLDEN WILD', { size: 24 })}
`, `${hd}${glow('gGoldL', 450, 350, 190, '#FFD860', 0.45)}`),
};
