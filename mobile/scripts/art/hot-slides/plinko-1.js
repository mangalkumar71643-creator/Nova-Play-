// Plinko, slide 1: THE DROP. A gold ball falls through a triangle of gold pegs (its path dotted) into the buckets of the game's HIGH
// risk table at 16 rows (GET /plinko/config: 1004x at the edges, 66x, 1.61x, and 0.2x in the middle), the name above, the top pay
// under it. Our own drawing.
const { svg, glow, spark, pill, bigText } = require('./_lib');

const ROWS = 7;
const GAP = 72;
const TOP = 196;

/** The pegs: a triangle, one more peg each row. */
function pegs() {
  let s = '';
  for (let r = 0; r < ROWS; r++) {
    const n = r + 2;
    for (let i = 0; i < n; i++) {
      const x = 450 + (i - (n - 1) / 2) * GAP;
      const y = TOP + r * 40;
      s += `<g filter="url(#sShadowS)"><circle cx="${x}" cy="${y}" r="9" fill="url(#pegG)"/><circle cx="${x - 3}" cy="${y - 3.5}" r="3" fill="#FFF6CC" opacity="0.9"/></g>`;
    }
  }
  return s;
}

const BUCKETS = [
  { label: '1004x', fill: 'plateRed', stroke: '#3A0008', size: 25 },
  { label: '66x', fill: 'plateOrange', stroke: '#4A1C04', size: 28 },
  { label: '1.61x', fill: 'plateGold', stroke: '#4A2C04', size: 25 },
  { label: '0.2x', fill: 'plateBlue', stroke: '#061440', size: 27 },
  { label: '1.61x', fill: 'plateGold', stroke: '#4A2C04', size: 25 },
  { label: '66x', fill: 'plateOrange', stroke: '#4A1C04', size: 28 },
  { label: '1004x', fill: 'plateRed', stroke: '#3A0008', size: 25 },
];

function buckets() {
  const w = 104;
  const h = 62;
  const y = 494;
  return BUCKETS.map((b, i) => {
    const cx = 450 + (i - 3) * 116;
    const x = cx - w / 2;
    return `<g filter="url(#sShadowS)">
      <g filter="url(#gBev)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="url(#gGold)"/></g>
      <rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" rx="12" fill="url(#${b.fill})"/>
      <rect x="${x + 12}" y="${y + 8}" width="${w - 24}" height="${(h - 10) * 0.34}" rx="8" fill="#fff" opacity="0.16"/>
      <text x="${cx}" y="${y + h / 2 + b.size * 0.36}" text-anchor="middle" font-family="SF" font-weight="900" font-size="${b.size}" fill="url(#amountGold)" stroke="${b.stroke}" stroke-width="4.5" paint-order="stroke">${b.label}</text>
    </g>`;
  }).join('');
}

module.exports = {
  width: 900,
  height: 640,
  scale: 1,
  out: 'assets/promo/plinko-slide-1.webp',
  lossless: true,
  svg: () =>
    svg(
      `
  <ellipse cx="450" cy="360" rx="400" ry="250" fill="url(#gPurple)"/>
  <circle cx="486" cy="250" r="130" fill="url(#gGoldL)"/>

  ${bigText('PLINKO', 450, 128, 104, { spacing: 4, sw: 8 })}
  ${pegs()}

  <!-- the ball's dotted path and the ball -->
  <path d="M450 156 C 460 190, 516 214, 522 252 S 486 316, 470 356 S 414 420, 396 470" fill="none" stroke="#FFD84A" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 12" opacity="0.9"/>
  <g filter="url(#sShadow)"><circle cx="522" cy="252" r="23" fill="url(#ballG)"/><circle cx="522" cy="252" r="23" fill="none" stroke="#8A4A08" stroke-width="2"/><ellipse cx="514" cy="243" rx="9" ry="6" fill="#FFF8D6" opacity="0.85" transform="rotate(-30 514 243)"/></g>
  ${spark(176, 230, 12, 10)}${spark(742, 262, 10, -12)}${spark(660, 160, 8)}${spark(120, 400, 7)}${spark(790, 420, 9, 8)}

  ${buckets()}
  ${pill(450, 596, 600, 66, 'plateRed', 'HIGH RISK · UP TO <tspan fill="url(#amountGold)" font-size="34">1004x</tspan>', { size: 26 })}
`,
      `${glow('gPurple', 450, 360, 1, '#8A4BFF', 0.45).replace('r="1"', 'r="400" gradientTransform="translate(450 360) scale(1 0.62) translate(-450 -360)"')}${glow('gGoldL', 486, 250, 130, '#FFD860', 0.45)}
  <radialGradient id="pegG" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#FFF3B0"/><stop offset="0.5" stop-color="#F0B424"/><stop offset="1" stop-color="#A86206"/></radialGradient>
  <radialGradient id="ballG" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#FFF6C4"/><stop offset="0.4" stop-color="#FFC93A"/><stop offset="1" stop-color="#C87A08"/></radialGradient>
  <linearGradient id="plateOrange" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF9A2E"/><stop offset="0.5" stop-color="#D2600E"/><stop offset="1" stop-color="#8A3306"/></linearGradient>
  <linearGradient id="plateGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E0B030"/><stop offset="0.5" stop-color="#A87A12"/><stop offset="1" stop-color="#6A4806"/></linearGradient>`
    ),
};
