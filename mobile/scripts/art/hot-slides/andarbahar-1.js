// Andar Bahar, slide 1: THE JOKER. The joker card stands in the middle in a golden light; Andar (blue, 1.90x) and Bahar (red,
// 2.02x) lean in from both sides, each on a plaque with the real payout of the table (GET /andar-bahar/config), and under them the
// card-count bets (up to 36.44x).
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { card, cardDefs } = require('./_cards');

/** A plaque with a gold rim carrying a side's name and its payout. */
function plaque(cx, cy, fill, name, pays, stroke) {
  const w = 270;
  const h = 78;
  const x = cx - w / 2;
  const y = cy - h / 2;
  return `<g filter="url(#sShadow)">
    <g filter="url(#gBev)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="url(#gGold)"/></g>
    <rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" rx="${(h - 14) / 2}" fill="url(#${fill})"/>
    <rect x="${x + 20}" y="${y + 10}" width="${w - 40}" height="${(h - 14) * 0.34}" rx="12" fill="#fff" opacity="0.14"/>
    <text x="${cx}" y="${cy - 3}" text-anchor="middle" font-family="SF" font-weight="900" font-size="32" letter-spacing="2" fill="#FFF3C8" stroke="${stroke}" stroke-width="5" paint-order="stroke">${name}</text>
    <text x="${cx}" y="${cy + 24}" text-anchor="middle" font-family="SF" font-weight="900" font-size="24" fill="url(#amountGold)" stroke="${stroke}" stroke-width="4" paint-order="stroke">PAYS ${pays}</text>
  </g>`;
}

module.exports = {
  width: 900,
  height: 640,
  scale: 1,
  out: 'assets/promo/andar-bahar-slide-1.webp',
  lossless: true,
  svg: () =>
    svg(
      `
  <circle cx="190" cy="360" r="190" fill="url(#gBlue)"/>
  <circle cx="710" cy="360" r="190" fill="url(#gRed)"/>
  <circle cx="450" cy="344" r="190" fill="url(#gGoldL)"/>

  ${card(176, 330, -14, { rank: 'Q', kind: 'C', scale: 0.62 })}
  ${card(724, 330, 14, { rank: 'A', kind: 'H', scale: 0.62 })}
  ${card(450, 340, 0, { rank: 'K', kind: 'S', scale: 0.98, halo: '#FFD860' })}
  ${spark(300, 196, 12, 10)}${spark(606, 214, 10, -12)}${spark(450, 180, 8)}${spark(86, 456, 8)}${spark(822, 470, 9, 8)}

  ${bigText('ANDAR BAHAR', 450, 120, 88, { spacing: 3, sw: 8 })}
  ${plaque(176, 468, 'plateBlue', 'ANDAR', '1.90x', '#061440')}
  ${plaque(724, 468, 'plateRed', 'BAHAR', '2.02x', '#3A0008')}
  ${pill(450, 586, 640, 68, 'plateRed', 'CARD COUNT BETS PAY UP TO <tspan fill="url(#amountGold)" font-size="34">36.44x</tspan>', { size: 24 })}
`,
      `${glow('gBlue', 190, 360, 190, '#2F8BFF', 0.7)}${glow('gRed', 710, 360, 190, '#FF4A1A', 0.7)}${glow('gGoldL', 450, 344, 190, '#FFD860', 0.6)}${cardDefs()}`
    ),
};
