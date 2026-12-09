// Red Button, slide 1: PUSH IT. The game's big red button on its dome, the four switches under it (2x, 10x, 100x, 250x: redButtonService SWITCHES).
const { svg, glow, spark, pill, bigText, asset } = require('./_lib');
const { halo } = require('./_casino');
const [h, hd] = halo(glow, 'gR', 450, 330, 410, 260, '#FF3B30', 0.5);

/** The game's big red button: silver bezel inside a gold ring (so the panel's background remover keeps the edge), the red dome in it. */
const button = (cx, cy, B) => `<g filter="url(#sShadow)"><circle cx="${cx}" cy="${cy}" r="${B / 2 + 10}" fill="url(#gGold)"/>
  <image href="${asset('assets/redbutton/bigbutton.webp')}" x="${cx - B / 2}" y="${cy - B / 2}" width="${B}" height="${B}"/>
  <image href="${asset('assets/redbutton/dome-up.webp')}" x="${cx - B * 0.38}" y="${cy - B * 0.38}" width="${B * 0.76}" height="${B * 0.76}"/></g>`;
const sw = (cx, label, fill) => pill(cx, 580, 188, 66, fill, label, { size: 30 });
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/red-button-slide-1.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="330" r="210" fill="url(#gGoldL)"/>
  ${button(450, 350, 370)}
  ${bigText('RED BUTTON', 450, 126, 92, { spacing: 3, sw: 8 })}
  ${spark(130, 232, 13, 10)}${spark(776, 236, 10, -12)}${spark(450, 176, 8)}${spark(104, 430, 8)}${spark(800, 440, 9)}
  ${sw(120, '2x', 'plateBlue')}${sw(340, '10x', 'plateBlue')}${sw(560, '100x', 'plateRed')}${sw(780, '250x', 'plateRed')}
`, `${hd}${glow('gGoldL', 450, 330, 210, '#FFD860', 0.45)}`),
};
