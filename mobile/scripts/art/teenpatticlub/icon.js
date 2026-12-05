// The Home-screen tile of Teen Patti Club, in the look of the older painted tiles (built with ../tiles/_kit.js): a trail of
// aces (the best hand) fanned over the green felt under a golden spotlight, stacks of chips on both sides, coins and
// sparkles; "TEEN PATTI" in 3D gold, "CLUB" in emerald and a "2-5 PLAYERS" tag (the table sizes of the game).
const K = require('../tiles/_kit');
const { suit } = require('./_lib');
const { f2 } = K;

const RED = '#d0142c';
const BLACK = '#14141c';

// One card, its centre at (0, -52) from the pivot of the fan, turned by `rot` round the pivot.
function card(kind, rot, px, py) {
  const fill = kind === 'S' || kind === 'C' ? BLACK : RED;
  return `<g transform="translate(${px} ${py}) rotate(${rot})" filter="url(#tcCardDrop)">
    <g transform="translate(0 -52)">
      <rect x="-26" y="-37" width="52" height="74" rx="5.5" fill="url(#tcFace)" stroke="url(#tcEdge)" stroke-width="1.6"/>
      <rect x="-22.6" y="-33.6" width="45.2" height="67.2" rx="3.6" fill="none" stroke="#d8c48a" stroke-width="0.5" opacity="0.8"/>
      <text x="-17.5" y="-19.5" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="14" fill="${fill}">A</text>
      ${suit(kind, -22, -16.5, 9, fill)}
      <g transform="rotate(180)"><text x="-17.5" y="-19.5" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="14" fill="${fill}">A</text>${suit(kind, -22, -16.5, 9, fill)}</g>
      ${suit(kind, -14, -12, 28, fill)}
      <path d="M-24 -35 H24 V-8 Q 0 -2 -24 -14 Z" fill="#fff" opacity="0.35"/>
    </g>
  </g>`;
}

// A stack of casino chips: n chips of one colour, the top one with its stripes and inner ring.
function chips(x, y, r, n, base, dark) {
  const ry = r * 0.42, t = 2.3;
  let s = `<ellipse cx="${x}" cy="${f2(y + t * 0.5 + 1.5)}" rx="${f2(r * 1.05)}" ry="${f2(ry * 1.1)}" fill="#000" opacity="0.45" filter="url(#kGlintBlur)"/>`;
  for (let i = 0; i < n; i++) {
    const cy = y - i * t;
    s += `<path d="M${f2(x - r)} ${f2(cy)} V${f2(cy + t)} A${r} ${f2(ry)} 0 0 0 ${f2(x + r)} ${f2(cy + t)} V${f2(cy)} Z" fill="${dark}"/>`;
    // the white edge marks on the side
    for (let k = 0; k < 6; k++) {
      const a = Math.PI * ((k + 0.5) / 6);
      const ex = x - Math.cos(a) * r * 0.98;
      s += `<rect x="${f2(ex - 1)}" y="${f2(cy + Math.sin(a) * ry * 0.98)}" width="2" height="${f2(t)}" fill="#fff" opacity="0.85"/>`;
    }
    s += `<ellipse cx="${x}" cy="${f2(cy)}" rx="${r}" ry="${f2(ry)}" fill="${base}" stroke="${dark}" stroke-width="0.4"/>`;
  }
  const top = y - (n - 1) * t;
  s += `<ellipse cx="${x}" cy="${f2(top)}" rx="${f2(r * 0.98)}" ry="${f2(ry * 0.98)}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 4.2" opacity="0.9"/>`;
  s += `<ellipse cx="${x}" cy="${f2(top)}" rx="${f2(r * 0.62)}" ry="${f2(ry * 0.62)}" fill="${dark}" stroke="#fff" stroke-width="0.6" opacity="0.9"/>`;
  s += `<ellipse cx="${f2(x - r * 0.3)}" cy="${f2(top - ry * 0.35)}" rx="${f2(r * 0.4)}" ry="${f2(ry * 0.22)}" fill="#fff" opacity="0.35"/>`;
  return s;
}

function scene() {
  const burst = K.rays('tcRays', 85.5, 58, 150, 22, '#fff0a8', { opacity: 0.5, width: 0.42, rot: 5 });
  const spot = K.glow('tcSpot', 85.5, 60, 92, 78, '#ffd96a', 0.7);
  const felt = K.glow('tcFelt', 85.5, 80, 110, 90, '#2fd08a', 0.45);
  const band = K.band('tcBand', 106, '#021a0e', 0.95);
  const defs =
    burst.defs + spot.defs + felt.defs + band.defs +
    K.L.gradient('tcSky', [[0, '#06321f'], [0.55, '#0b5a38'], [1, '#03190e']]) +
    K.L.gradient('tcFace', [[0, '#ffffff'], [0.7, '#fbf7ec'], [1, '#ece2c8']]) +
    K.L.gradient('tcEdge', [[0, '#fff3c0'], [0.5, '#d9a441'], [1, '#8a5a12']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
    K.L.gradient('tcTag', [[0, '#2a0a10'], [1, '#0c0204']]) +
    `<filter id="tcCardDrop" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="2.6" stdDeviation="2.4" flood-color="#000" flood-opacity="0.65"/></filter>` +
    `<filter id="tcGlowCards" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>`;

  const fan = card('S', -27, 83, 120) + card('D', 27, 88, 120) + card('H', 0, 85.5, 113);
  const body = `
    <rect width="${K.W}" height="${K.H}" fill="url(#tcSky)"/>
    ${felt.body}${burst.body}${spot.body}
    <image href="${K.asset('teenpatticlub/felt-noise.webp')}" x="0" y="0" width="${K.W}" height="${K.H}" preserveAspectRatio="xMidYMid slice" opacity="0.18"/>
    ${K.bokeh([[16, 18, 2, '#fff3b0', 0.8], [154, 26, 2.2, '#fff3b0', 0.75], [24, 66, 1.5, '#c8ffe0', 0.7], [148, 66, 1.4, '#c8ffe0', 0.7]])}
    <ellipse cx="85.5" cy="60" rx="46" ry="44" fill="#ffd36a" opacity="0.55" filter="url(#tcGlowCards)"/>
    ${fan}
    ${chips(24, 112, 15, 5, '#e8283c', '#8a0a18')}
    ${chips(146, 113, 14.5, 4, '#1f6ad8', '#0b2f78')}
    ${chips(132, 121, 11, 2, '#1a1a22', '#000')}
    ${K.coin(46, 120, 7.5, { tilt: 0.62, rot: -14 })}
    ${K.coin(156, 14, 5.8, { tilt: 0.74, rot: 10, blur: 1 })}
    ${band.body}`;
  const tag = `<g transform="translate(106 8)" filter="url(#kBadgeShadow)">
      <rect width="58" height="15" rx="7.5" fill="url(#tcTag)" stroke="url(#tcEdge)" stroke-width="1"/>
      <text x="29" y="10.8" text-anchor="middle" font-family="Lilita One" font-size="8.6" letter-spacing="0.3" fill="#ffe08a">2-5 PLAYERS</text>
    </g>`;
  return { defs, body, over: tag + K.sparkle(112, 24, 6) + K.sparkle(54, 40, 4) + K.sparkle(130, 134, 4) };
}

module.exports = K.tile({
  out: 'assets/icons/teen-patti-club.webp',
  rim: 'gold',
  fonts: ['Montserrat'],
  scene,
  name: {
    lines: [
      { text: 'TEEN PATTI', y: 145, size: 26, font: 'Montserrat', ls: 0.4, max: 150 },
      { text: 'CLUB', y: 166.5, size: 17, font: 'Montserrat', ls: 5, max: 110, style: 'emerald' },
    ],
    outline: 2.1,
    depth: 2.8,
  },
});
