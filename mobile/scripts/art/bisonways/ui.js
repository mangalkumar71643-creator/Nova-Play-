// The machine of the wildlife slot (local units; the screen stacks these on a 412-wide machine):
//   bg          412 x 900  the backdrop of the whole screen: dusk over the prairie, darker at the bottom
//   frame       412 x 266  carved wood and gold round the reels (the screen puts its top at y = 302), with an opening for the
//                          6 x 4 reels (14, 8, 384, 248)
//   reels-bg    384 x 248  dark leather behind the reels, gold lines between them
//   panel       412 x 162  the control deck (top at y = 568): the WIN plate, the spin seat, the Balance plate
//   spin / spin-lit  100 x 100, btn / btn-on 56 x 56, buy 100 x 46 (the BUY BONUS board)
//   fg-plaque   170 x 38   the counter of the free games (the screen writes the numbers)
//   fg-banner   360 x 150  FREE GAMES, for the start and the end of the free games (the screen writes the numbers)
const L = require('./_lib');
const A = require('./_animals');

const REELS = { x: 14, y: 8, w: 384, h: 248 };

const piece = (id, w, h, body, defs = '', { scale = 2.5, quality = 86 } = {}) => ({
  _id: id,
  width: w,
  height: h,
  scale,
  out: `assets/bisonways/${id}.webp`,
  quality,
  svg: () => L.svg(w, h, body(), L.sharedDefs() + defs),
});

/** Wood grain: thin wavy lines across a box. */
function grain(seed, x, y, w, h, n, color = '#1a0804', opacity = 0.35) {
  const r = L.rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const yy = y + r() * h;
    const a = (r() - 0.5) * 3;
    d += `M${x} ${yy.toFixed(1)} C ${(x + w * 0.3).toFixed(1)} ${(yy + a).toFixed(1)}, ${(x + w * 0.6).toFixed(1)} ${(yy - a).toFixed(1)}, ${x + w} ${(yy + a * 0.5).toFixed(1)} `;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="0.7" opacity="${opacity}"/>`;
}
const woodDefs = `${L.gradient('wood', [[0, '#8a4e24'], [0.5, '#5e3214'], [1, '#3a1c08']])}${L.gradient('woodH', [[0, '#3a1c08'], [0.5, '#7a4420'], [1, '#3a1c08']], { x1: 0, y1: 0, x2: 1, y2: 0 })}`;
const nail = (x, y, r = 2.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gGold)" filter="url(#gBev)"/>`;

const bg = piece(
  'bg',
  412,
  900,
  () => {
    const r = L.rng(5);
    let stars = '';
    for (let i = 0; i < 60; i++) stars += `<circle cx="${(r() * 412).toFixed(1)}" cy="${(r() * 300).toFixed(1)}" r="${(0.3 + r() * 0.8).toFixed(2)}" fill="#fff" opacity="${(0.2 + r() * 0.5).toFixed(2)}"/>`;
    return `<rect width="412" height="900" fill="url(#dusk)"/>${stars}<rect width="412" height="900" fill="url(#shade)"/>`;
  },
  `${L.gradient('dusk', [[0, '#1c0630'], [0.35, '#3a0c2a'], [0.7, '#2a0c0a'], [1, '#120402']])}${L.radial('shade', [[0.45, '#000', 0], [1, '#000', 0.55]], { cx: 0.5, cy: 0.5, r: 0.75 })}`,
  { scale: 1.5, quality: 78 }
);

const frame = piece(
  'frame',
  412,
  266,
  () => {
    const open = `M${REELS.x} ${REELS.y} h ${REELS.w} v ${REELS.h} h ${-REELS.w} Z`;
    return `
  <path d="M0 0 H412 V266 H0 Z ${open}" fill-rule="evenodd" fill="url(#wood)"/>
  <g clip-path="url(#woodOnly)">${grain(3, 0, 0, 412, 266, 60)}${grain(4, 0, 0, 412, 266, 30, '#c08050', 0.18)}</g>
  <rect x="0" y="0" width="14" height="266" fill="url(#woodH)"/><rect x="398" y="0" width="14" height="266" fill="url(#woodH)"/>
  <g filter="url(#gBev)" fill="none" stroke="url(#gGoldD)">
    <rect x="${REELS.x - 2.5}" y="${REELS.y - 2.5}" width="${REELS.w + 5}" height="${REELS.h + 5}" rx="4" stroke-width="5"/>
  </g>
  <rect x="${REELS.x - 5}" y="${REELS.y - 5}" width="${REELS.w + 10}" height="${REELS.h + 10}" rx="6" fill="none" stroke="#140602" stroke-width="1.2"/>
  ${[REELS.y + 40, REELS.y + 124, REELS.y + 208].map((y) => nail(7, y) + nail(405, y)).join('')}
  <rect x="${REELS.x}" y="${REELS.y}" width="${REELS.w}" height="14" fill="url(#shadeTop)"/>
  <rect x="${REELS.x}" y="${REELS.y + REELS.h - 14}" width="${REELS.w}" height="14" fill="url(#shadeBottom)"/>
  <rect x="0" y="258" width="412" height="8" fill="url(#gGoldDeep)"/>
  ${Array.from({ length: 12 }, (_, i) => nail(18 + i * 34, 262, 1.8)).join('')}`;
  },
  `${woodDefs}
  <clipPath id="woodOnly"><path d="M0 0 H412 V266 H0 Z M${REELS.x} ${REELS.y} h ${REELS.w} v ${REELS.h} h ${-REELS.w} Z" clip-rule="evenodd"/></clipPath>
  ${L.gradient('shadeTop', [[0, '#000', 0.6], [1, '#000', 0]])}${L.gradient('shadeBottom', [[0, '#000', 0], [1, '#000', 0.6]])}`
);

const reelsBg = piece(
  'reels-bg',
  REELS.w,
  REELS.h,
  () => `<rect width="${REELS.w}" height="${REELS.h}" fill="url(#leather)"/>
  ${Array.from({ length: 5 }, (_, i) => `<rect x="${(i + 1) * 64 - 0.8}" y="0" width="1.6" height="${REELS.h}" fill="url(#gGold)" opacity="0.55"/>`).join('')}
  ${Array.from({ length: 6 }, (_, c) => Array.from({ length: 4 }, (_, r) => `<rect x="${c * 64 + 3}" y="${r * 62 + 3}" width="58" height="56" rx="6" fill="url(#cell)"/>`).join('')).join('')}`,
  `${L.gradient('leather', [[0, '#3a1a0c'], [0.5, '#24100a'], [1, '#3a1a0c']])}${L.radial('cell', [[0, '#5a2c14', 0.55], [1, '#5a2c14', 0]])}`,
  { quality: 80 }
);

const panel = piece(
  'panel',
  412,
  162,
  () => `
  <rect width="412" height="162" fill="url(#wood)"/>
  ${grain(8, 0, 0, 412, 162, 40)}
  <rect x="0" y="0" width="412" height="5" fill="url(#gGold)" filter="url(#gBev)"/>
  <rect x="96" y="12" width="220" height="28" rx="14" fill="url(#plate)"/>
  <rect x="96" y="12" width="220" height="28" rx="14" fill="none" stroke="url(#gGoldD)" stroke-width="2" filter="url(#gBev)"/>
  <rect x="106" y="128" width="200" height="26" rx="13" fill="url(#plate)"/>
  <rect x="106" y="128" width="200" height="26" rx="13" fill="none" stroke="url(#gGoldD)" stroke-width="1.6" filter="url(#gBev)"/>
  <circle cx="206" cy="82" r="48" fill="url(#seat)"/>
  <circle cx="206" cy="82" r="48" fill="none" stroke="url(#gGoldD)" stroke-width="2.6" filter="url(#gBev)"/>`,
  `${woodDefs}${L.gradient('plate', [[0, '#140604'], [1, '#2a1008']])}${L.radial('seat', [[0.7, '#2a1008'], [1, '#0c0402']])}`
);

/** The circling arrow of the spin button: a thick arc with an arrow head. */
function arrow(cx, cy, r, w) {
  const a0 = (-40 * Math.PI) / 180;
  const a1 = (250 * Math.PI) / 180;
  const p = (a, rr) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  const [x0, y0] = p(a0, r);
  const [x1, y1] = p(a1, r);
  const tip = p(a1 + 0.42, r);
  const hIn = p(a1, r - w * 1.15);
  const hOut = p(a1, r + w * 1.15);
  return `<path d="M${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 1 1 ${x1.toFixed(2)} ${y1.toFixed(2)}" fill="none" stroke="url(#arrowGold)" stroke-width="${w}" stroke-linecap="round"/>
    <path d="M${hIn[0].toFixed(2)} ${hIn[1].toFixed(2)} L ${tip[0].toFixed(2)} ${tip[1].toFixed(2)} L ${hOut[0].toFixed(2)} ${hOut[1].toFixed(2)} Z" fill="url(#arrowGold)"/>`;
}

const spin = (lit) =>
  piece(
    lit ? 'spin-lit' : 'spin',
    100,
    100,
    () => `${lit ? '<circle cx="50" cy="50" r="50" fill="url(#halo)"/>' : ''}
  <g filter="url(#gDropBig)">
    <g filter="url(#gBev)"><circle cx="50" cy="50" r="45" fill="url(#gGoldD)"/>
      ${Array.from({ length: 20 }, (_, i) => `<circle cx="${(50 + Math.sin((i * Math.PI) / 10) * 41.5).toFixed(2)}" cy="${(50 - Math.cos((i * Math.PI) / 10) * 41.5).toFixed(2)}" r="1.7" fill="url(#gGold)"/>`).join('')}</g>
    <circle cx="50" cy="50" r="36.5" fill="url(#${lit ? 'faceLit' : 'face'})"/>
    <circle cx="50" cy="50" r="36.5" fill="none" stroke="#2a0602" stroke-width="1.4"/>
    <g filter="url(#gBev)">${arrow(50, 50, 24, 7)}</g>
    <path d="M53 37 L 43 52 L 49 52 L 45 64 L 58 47 L 52 47 L 56 37 Z" fill="url(#bolt)" stroke="#7a3a00" stroke-width="0.8"/>
    <ellipse cx="40" cy="30" rx="16" ry="7" fill="#fff" opacity="${lit ? 0.35 : 0.22}" transform="rotate(-25 40 30)"/>
  </g>`,
    `${L.radial('face', [[0, '#e8402a'], [0.7, '#9a1408'], [1, '#4a0602']], { cx: 0.45, cy: 0.4, r: 0.7 })}
  ${L.radial('faceLit', [[0, '#ffb040'], [0.7, '#e0501a'], [1, '#7a1a04']], { cx: 0.45, cy: 0.4, r: 0.7 })}
  ${L.gradient('arrowGold', [[0, '#fffbe0'], [0.35, '#ffd660'], [0.75, '#e09a18'], [1, '#a8620c']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
  ${L.gradient('bolt', [[0, '#ffffff'], [0.4, '#fff2a0'], [1, '#ffb020']])}
  ${L.radial('halo', [[0.6, '#ffb050', 0.75], [1, '#ffb050', 0]])}`,
    { scale: 3, quality: 90 }
  );

const small = (on) =>
  piece(
    on ? 'btn-on' : 'btn',
    56,
    56,
    () => `<g filter="url(#gDrop)">
    <g filter="url(#gBev)"><circle cx="28" cy="28" r="25" fill="url(#gGoldD)"/></g>
    <circle cx="28" cy="28" r="21" fill="url(#${on ? 'lit' : 'body'})"/>
    <circle cx="28" cy="28" r="21" fill="none" stroke="#1a0802" stroke-width="1.2"/>
    <ellipse cx="22" cy="17" rx="10" ry="4.5" fill="#fff" opacity="0.18" transform="rotate(-25 22 17)"/>
  </g>`,
    `${L.radial('body', [[0, '#8a4e24'], [0.75, '#4a2410'], [1, '#2a1206']], { cx: 0.45, cy: 0.38, r: 0.75 })}
  ${L.radial('lit', [[0, '#ffe27a'], [0.6, '#f0a820'], [1, '#a8620c']], { cx: 0.45, cy: 0.38, r: 0.75 })}`,
    { scale: 3, quality: 90 }
  );

/** The BUY BONUS board: a wooden sign with gold nails, BUY BONUS in Rye on a red band. */
const buy = piece(
  'buy',
  100,
  46,
  () => `<g filter="url(#gDrop)">
    <rect x="3" y="3" width="94" height="40" rx="6" fill="url(#wood)"/>
    ${grain(12, 3, 3, 94, 40, 10)}
    <rect x="3" y="3" width="94" height="40" rx="6" fill="none" stroke="url(#gGoldD)" stroke-width="2.4" filter="url(#gBev)"/>
    <rect x="9" y="11" width="82" height="24" rx="4" fill="url(#band)"/>
    <text x="50" y="28.5" text-anchor="middle" font-family="Rye" font-size="14.5" letter-spacing="0.5" fill="url(#txt)" stroke="#3a0204" stroke-width="2" paint-order="stroke">BUY BONUS</text>
    ${nail(8, 8, 1.8)}${nail(92, 8, 1.8)}${nail(8, 38, 1.8)}${nail(92, 38, 1.8)}
  </g>`,
  `${woodDefs}${L.gradient('band', [[0, '#e83a2a'], [0.5, '#a8140c'], [1, '#5a0604']])}${L.gradient('txt', [[0, '#fffbe6'], [0.45, '#ffe07a'], [1, '#f0a820']])}`,
  { scale: 3, quality: 90 }
);

/** The free games' counter plaque (the screen writes "FREE GAMES 3 / 8" on it). */
const fgPlaque = piece(
  'fg-plaque',
  170,
  38,
  () => `<g filter="url(#gDrop)">
    <rect x="3" y="3" width="164" height="32" rx="16" fill="url(#plum)"/>
    <rect x="3" y="3" width="164" height="32" rx="16" fill="none" stroke="url(#gGoldD)" stroke-width="2.4" filter="url(#gBev)"/>
    <path d="M18 12 L 13 21 L 17 21 L 14 28 L 22 18 L 18 18 L 21 12 Z M152 12 L 147 21 L 151 21 L 148 28 L 156 18 L 152 18 L 155 12 Z" fill="#ffd860"/>
  </g>`,
  `${L.gradient('plum', [[0, '#7a1a5a'], [1, '#2a0420']])}`,
  { scale: 3, quality: 90 }
);

/** FREE GAMES on a sunset ribbon with lightning, over a dark plate (the screen writes the count or the total under it). */
const fgBanner = piece(
  'fg-banner',
  360,
  150,
  () => `<g filter="url(#gDropBig)">
    <rect x="20" y="40" width="320" height="104" rx="22" fill="url(#plate)" opacity="0.94"/>
    <rect x="20" y="40" width="320" height="104" rx="22" fill="none" stroke="url(#gGoldD)" stroke-width="3" filter="url(#gBev)"/>
    <g filter="url(#gBevSoft)"><path d="M6 20 L 354 20 L 342 42 L 354 64 L 6 64 L 18 42 Z" fill="url(#ribbon)"/></g>
    <path d="M6 22.5 H354 M6 61.5 H354" stroke="#ffd060" stroke-width="1.4"/>
    <text x="180" y="54" text-anchor="middle" font-family="Rye" font-size="31" letter-spacing="2" fill="url(#txt)" stroke="#3a0204" stroke-width="3.4" paint-order="stroke" stroke-linejoin="round">FREE GAMES</text>
    <g transform="translate(30 92) scale(0.24)"><path d="${A.runningBison}" fill="#ffb050" opacity="0.5"/></g>
    <g transform="translate(330 92) scale(-0.24 0.24)"><path d="${A.runningBison}" fill="#ffb050" opacity="0.5"/></g>
  </g>`,
  `${L.gradient('plate', [[0, '#3a0a24'], [1, '#12020a']])}${L.gradient('ribbon', [[0, '#ff8a3a'], [0.5, '#d8281a'], [1, '#6a0408']])}${L.gradient('txt', [[0, '#fffbe6'], [0.45, '#ffe07a'], [1, '#f0a820']])}`,
  { quality: 90 }
);

module.exports = [bg, frame, reelsBg, panel, spin(false), spin(true), small(false), small(true), buy, fgPlaque, fgBanner];
