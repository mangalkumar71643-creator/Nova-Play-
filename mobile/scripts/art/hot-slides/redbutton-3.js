// Red Button, slide 3: PICK YOUR RISK. The four switches as a ladder with their real chances (game return 90%: 2x 45%, 10x 9%, 100x 0.9%, 250x 0.36%).
const { svg, glow, spark, pill, bigText, asset } = require('./_lib');
const { halo } = require('./_casino');
const [h, hd] = halo(glow, 'gB', 450, 350, 410, 260, '#2F7BFF', 0.4);
const row = (y, mult, chance, fill) => `<g filter="url(#sShadow)"><g filter="url(#gBev)"><rect x="60" y="${y}" width="780" height="76" rx="38" fill="url(#gGold)"/></g>
  <rect x="68" y="${y + 8}" width="764" height="60" rx="30" fill="url(#${fill})"/><rect x="92" y="${y + 12}" width="716" height="22" rx="11" fill="#fff" opacity="0.13"/>
  <text x="120" y="${y + 52}" font-family="SF" font-weight="900" font-size="42" fill="url(#amountGold)" stroke="#3A0008" stroke-width="5" paint-order="stroke">${mult}</text>
  <text x="810" y="${y + 50}" text-anchor="end" font-family="SF" font-weight="900" font-size="28" fill="#FFE9B0" stroke="#3A0008" stroke-width="5" paint-order="stroke">WINS ${chance} OF PUSHES</text></g>`;
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/red-button-slide-3.webp', lossless: true,
  svg: () => svg(`${h}
  ${bigText('PICK YOUR RISK', 450, 112, 78, { spacing: 3, sw: 8 })}
  ${row(150, '2x', '45%', 'plateBlue')}${row(244, '10x', '9%', 'plateBlue')}${row(338, '100x', '0.9%', 'plateRed')}${row(432, '250x', '0.36%', 'plateRed')}
  ${spark(70, 120, 12, 10)}${spark(836, 124, 10, -12)}${spark(450, 534, 8)}
  ${pill(450, 586, 560, 60, 'plateRed', 'RED BUTTON · YOU CHOOSE THE ODDS', { size: 24 })}
`, `${hd}`),
};
