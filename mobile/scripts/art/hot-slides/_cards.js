// Shared playing-card drawing for the card-game slides (Teen Patti, Andar Bahar). Our own drawing: the app's suit shapes
// (teenpatticlub/_lib.js), a gold rim, an ivory face (inside the rim, so the panel's "Remove background" step never reaches it).
const { suit } = require('../teenpatticlub/_lib');

const INK = { S: '#1B1530', C: '#1B1530', H: '#C4172E', D: '#C4172E' };

/**
 * One card centred on 0,0 (200 x 280), leaning by `rot` degrees at (cx, cy): gold rim, ivory face, the rank and a small suit in
 * two corners, a big suit in the middle. `scale` shrinks or grows it. `glow` puts a coloured halo behind it.
 */
function card(cx, cy, rot, { rank, kind, scale = 1, halo = null }) {
  const w = 200;
  const h = 280;
  const x = -w / 2;
  const y = -h / 2;
  const ink = INK[kind];
  return `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${scale})">
    ${halo ? `<rect x="${x - 16}" y="${y - 16}" width="${w + 32}" height="${h + 32}" rx="34" fill="${halo}" opacity="0.5" filter="url(#soft8)"/>` : ''}
    <g filter="url(#sShadow)">
      <g filter="url(#gBev)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="url(#gGoldD)"/></g>
      <rect x="${x + 8}" y="${y + 8}" width="${w - 16}" height="${h - 16}" rx="14" fill="url(#ivory)"/>
      <rect x="${x + 8}" y="${y + 8}" width="${w - 16}" height="${h - 16}" rx="14" fill="none" stroke="#C58F33" stroke-opacity="0.7" stroke-width="2"/>
      <g font-family="SF" font-weight="900" text-anchor="middle" fill="${ink}">
        <text x="${x + 38}" y="${y + 62}" font-size="46">${rank}</text>
        <g transform="rotate(180)"><text x="${x + 38}" y="${y + 62}" font-size="46">${rank}</text></g>
      </g>
      ${suit(kind, x + 24, y + 70, 28, ink)}
      <g transform="rotate(180)">${suit(kind, x + 24, y + 70, 28, ink)}</g>
      ${suit(kind, -46, -42, 92, ink)}
    </g>
  </g>`;
}

/** The ivory of a card face, to put in a slide's defs. */
const cardDefs = () => `<linearGradient id="ivory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFDF4"/><stop offset="1" stop-color="#F1E3C0"/></linearGradient>`;

module.exports = { card, cardDefs };
