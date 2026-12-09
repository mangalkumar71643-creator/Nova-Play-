// Red Button, slide 2: ONE PUSH, 250x. The button with the biggest switch; its chance is the game's own (90% return / 250 = 0.36%).
const { svg, glow, spark, pill, bigText, asset } = require('./_lib');
const { halo } = require('./_casino');
const [h, hd] = halo(glow, 'gP', 450, 340, 410, 270, '#C4172E', 0.55);

/** The game's big red button: silver bezel inside a gold ring (so the panel's background remover keeps the edge), the red dome in it. */
const button = (cx, cy, B) => `<g filter="url(#sShadow)"><circle cx="${cx}" cy="${cy}" r="${B / 2 + 10}" fill="url(#gGold)"/>
  <image href="${asset('assets/redbutton/bigbutton.webp')}" x="${cx - B / 2}" y="${cy - B / 2}" width="${B}" height="${B}"/>
  <image href="${asset('assets/redbutton/dome-up.webp')}" x="${cx - B * 0.38}" y="${cy - B * 0.38}" width="${B * 0.76}" height="${B * 0.76}"/></g>`;
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/red-button-slide-2.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="350" r="220" fill="url(#gGoldL)"/>
  ${button(300, 370, 330)}
  ${bigText('250x', 668, 360, 140, { fill: 'amountGold', spacing: 1, sw: 10, stroke: '#4A0E06' })}
  <text x="668" y="402" text-anchor="middle" font-family="SF" font-weight="900" font-size="28" letter-spacing="2" fill="#FFE9B0" stroke="#4A0C08" stroke-width="5" paint-order="stroke">ONE PUSH</text>
  ${bigText('RED BUTTON', 450, 118, 88, { spacing: 3, sw: 8 })}
  ${spark(110, 232, 13, 10)}${spark(790, 226, 10, -12)}${spark(450, 176, 8)}${spark(100, 520, 8)}${spark(810, 500, 9)}
  ${pill(450, 586, 640, 66, 'plateRed', 'BIGGER SWITCH · BIGGER WIN · RARER', { size: 25 })}
`, `${hd}${glow('gGoldL', 450, 350, 220, '#FFD860', 0.45)}`),
};
