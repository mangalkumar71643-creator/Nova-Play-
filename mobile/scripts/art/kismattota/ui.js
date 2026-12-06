// The machine of the fortune-teller slot (local units; the screen stacks these on a 412-wide machine):
//   bg          412 x 900  behind the whole screen: a deep indigo night, a faint jaal (lattice) of stars, darker at the foot
//   frame       412 x 250  a carved gold frame round the reels (the screen puts its top at FRAME_Y) with an opening for the 5 x 3
//                          reels at (26, 16, 360, 216), dark velvet bands on both sides for the line numbers, a kundli crest
//   reels-bg    360 x 216  the velvet behind the reels: five columns of 72 with thin gold seams, a faint mandala
//   panel       412 x 162  the control deck: the WIN plate, the spin seat, the Balance plate
//   spin / spin-lit  100 x 100, btn / btn-on 56 x 56
//   buy         104 x 46   BUY FREE SPINS
//   fs-plaque   170 x 36   the plaque over the reels (the screen writes "10 LINES" or "FREE SPIN 3/10 · ×3")
//   hit         76 x 76    the glowing ring round a winning symbol (laid 2 units round the 72 cell)
//   fs-banner   360 x 150  FREE SPINS, for the start and the end of the free spins (the screen writes the numbers)
const L = require('./_lib');
const { f2 } = L;

const OPEN = { x: 26, y: 16, w: 360, h: 216 };
const CELL = 72;

const piece = (id, w, h, body, defs = '', { scale = 2.5, quality = 86, fonts = [] } = {}) => ({
  _id: id,
  width: w,
  height: h,
  scale,
  out: `assets/kismattota/${id}.webp`,
  quality,
  svg: () => L.svg(w, h, body(), (fonts.length ? L.fontFaces(fonts) : '') + L.goldDefs() + L.ktDefs() + defs),
});

const stud = (x, y, r = 2.4) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="url(#gGold)" filter="url(#gBev)"/>`;
const jewel = (x, y, r, c) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r + 1.2)}" fill="url(#gGoldD)" filter="url(#gBev)"/><circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${c}"/><circle cx="${f2(x - r * 0.35)}" cy="${f2(y - r * 0.35)}" r="${f2(r * 0.35)}" fill="#fff" opacity="0.75"/>`;

/** A jaal: a lattice of small four-pointed stars and dots over a box. */
function jaal(x, y, w, h, step, color, opacity) {
  let out = '';
  for (let gy = 0; gy * step * 0.86 <= h + step; gy++) {
    for (let gx = 0; gx * step <= w + step; gx++) {
      const cx = x + gx * step + (gy % 2 ? step / 2 : 0), cy = y + gy * step * 0.86;
      out += L.star(cx, cy, step * 0.13, color, opacity) + `<circle cx="${f2(cx + step / 2)}" cy="${f2(cy)}" r="${f2(step * 0.025)}" fill="${color}" opacity="${opacity}"/>`;
    }
  }
  return out;
}

const bg = piece(
  'bg',
  412,
  900,
  () => `<rect width="412" height="900" fill="url(#bgFill)"/>
    <g>${jaal(0, 0, 412, 900, 34, '#c8a0ff', 0.1)}</g>
    ${L.starField(41, 0, 0, 412, 360, 70, { twinkles: 10 })}
    <rect width="412" height="900" fill="url(#bgVig)"/>`,
  L.gradient('bgFill', [[0, '#14062e'], [0.4, '#22093e'], [0.75, '#16052a'], [1, '#08020f']]) + L.radial('bgVig', [[0.55, '#000', 0], [1, '#000', 0.55]], { cx: 0.5, cy: 0.45, r: 0.8 }),
  { scale: 1.5, quality: 80 }
);

const frame = piece(
  'frame',
  412,
  250,
  () => {
    const outer = { x: 3, y: 3, w: 406, h: 244 };
    const hole = `M${OPEN.x} ${OPEN.y} h${OPEN.w} v${OPEN.h} h${-OPEN.w} Z`;
    const box = `M${outer.x + 14} ${outer.y} h${outer.w - 28} a14 14 0 0 1 14 14 v${outer.h - 28} a14 14 0 0 1 -14 14 h${-(outer.w - 28)} a14 14 0 0 1 -14 -14 v${-(outer.h - 28)} a14 14 0 0 1 14 -14 Z`;
    const inner = `M${outer.x + 10} ${outer.y + 7} h${outer.w - 20} a7 7 0 0 1 7 7 v${outer.h - 21} a7 7 0 0 1 -7 7 h${-(outer.w - 20)} a7 7 0 0 1 -7 -7 v${-(outer.h - 21)} a7 7 0 0 1 7 -7 Z`;
    // the line-number bands: dark velvet left and right of the reels, a faint row line at each row's middle
    const rowLines = [0, 1, 2].map((r) => OPEN.y + r * CELL + CELL / 2).map((y) => `<path d="M10 ${y} H${OPEN.x - 2} M${OPEN.x + OPEN.w + 2} ${y} H402" stroke="#ffd25a" stroke-opacity="0.12" stroke-width="0.8"/>`).join('');
    const k = L.kundli('fk', 206, 8, 15, { width: 1.1, glow: false, fill: '#1a0b3a' });
    return `
    <g filter="url(#ktDropBig)">
      <path fill-rule="evenodd" d="${box} ${hole}" fill="url(#gGoldD)" filter="url(#gBev)"/>
      <path fill-rule="evenodd" d="${inner} ${hole}" fill="url(#velvetF)"/>
      <path fill-rule="evenodd" d="${inner} ${hole}" fill="url(#velvetSheen)"/>
      <path d="${inner}" fill="none" stroke="#3a1a04" stroke-width="1.1"/>
    </g>
    ${rowLines}
    <rect x="${OPEN.x - 3}" y="${OPEN.y - 3}" width="${OPEN.w + 6}" height="${OPEN.h + 6}" rx="5" fill="none" stroke="url(#gGoldD)" stroke-width="3.6" filter="url(#gBev)"/>
    <rect x="${OPEN.x - 0.6}" y="${OPEN.y - 0.6}" width="${OPEN.w + 1.2}" height="${OPEN.h + 1.2}" rx="3" fill="none" stroke="#2a1004" stroke-width="1.2"/>
    ${jewel(14, 12, 2.2, '#c3160e')}${jewel(398, 12, 2.2, '#c3160e')}${jewel(14, 238, 2.2, '#c3160e')}${jewel(398, 238, 2.2, '#c3160e')}
    ${[60, 120, 292, 352].map((x) => stud(x, 9.5, 1.9) + stud(x, 240.5, 1.9)).join('')}
    <g filter="url(#ktDrop)">
      <path d="M176 3 C 186 3, 190 -1, 206 -1 C 222 -1, 226 3, 236 3 L 232 15 C 224 15, 220 19, 206 19 C 192 19, 188 15, 180 15 Z" fill="url(#gGoldD)" filter="url(#gBev)"/>
      <rect x="196" y="-1.5" width="20" height="19" rx="2" fill="#1a0b3a" stroke="#3a1a04" stroke-width="0.8"/>
    </g>
    ${k.body}
    ${jewel(184, 9, 2.6, '#e8243a')}${jewel(228, 9, 2.6, '#e8243a')}
    ${jewel(206, 241, 3.2, '#2f7bff')}${jewel(14, 125, 2.4, '#22b04a')}${jewel(398, 125, 2.4, '#22b04a')}`;
  },
  L.gradient('velvetF', [[0, '#3a0e5e'], [0.5, '#24083e'], [1, '#14042a']]) +
    L.gradient('velvetSheen', [[0, '#ffffff', 0.08], [0.5, '#ffffff', 0], [1, '#ffffff', 0.05]], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
    L.kundli('fk', 0, 0, 1).defs,
  { scale: 2.5, quality: 88 }
);

const reelsBg = piece(
  'reels-bg',
  OPEN.w,
  OPEN.h,
  () => {
    // a mandala of petals, very faint, in the middle of each reel
    let mandala = '';
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 3; r++) {
        const cx = c * CELL + CELL / 2, cy = r * CELL + CELL / 2;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 360;
          mandala += `<ellipse cx="${f2(cx)}" cy="${f2(cy - 17)}" rx="6" ry="15" transform="rotate(${a} ${f2(cx)} ${f2(cy)})" fill="none" stroke="#e8c0ff" stroke-width="0.7"/>`;
        }
        mandala += `<circle cx="${f2(cx)}" cy="${f2(cy)}" r="30" fill="none" stroke="#e8c0ff" stroke-width="0.6"/>`;
      }
    }
    const seams = [1, 2, 3, 4].map((i) => `<rect x="${i * CELL - 0.7}" y="0" width="1.4" height="${OPEN.h}" fill="url(#seam)"/>`).join('');
    return `<rect width="${OPEN.w}" height="${OPEN.h}" fill="url(#rbFill)"/>
      <g opacity="0.09">${mandala}</g>
      ${[0, 1, 2, 3, 4].map((c) => `<rect x="${c * CELL + 2}" y="2" width="${CELL - 4}" height="${OPEN.h - 4}" rx="6" fill="url(#rbCol)"/>`).join('')}
      ${seams}
      <rect width="${OPEN.w}" height="${OPEN.h}" fill="url(#rbVig)"/>`;
  },
  L.radial('rbFill', [[0, '#3e1470'], [0.6, '#24083f'], [1, '#12031f']], { cx: 0.5, cy: 0.45, r: 0.8 }) +
    L.gradient('rbCol', [[0, '#ffffff', 0.05], [0.5, '#ffffff', 0.02], [1, '#000000', 0.12]]) +
    L.gradient('seam', [[0, '#ffd25a', 0.15], [0.5, '#ffd25a', 0.55], [1, '#ffd25a', 0.15]]) +
    L.radial('rbVig', [[0.6, '#000', 0], [1, '#000', 0.4]], { cx: 0.5, cy: 0.5, r: 0.75 }),
  { scale: 2.5, quality: 82 }
);

const panel = piece(
  'panel',
  412,
  162,
  () => `
  <rect width="412" height="162" fill="url(#pFill)"/>
  <g>${jaal(0, 6, 412, 160, 26, '#d8b0ff', 0.08)}</g>
  <rect x="0" y="0" width="412" height="5" fill="url(#gGold)" filter="url(#gBev)"/>
  <path d="M0 5 ${Array.from({ length: 35 }, (_, i) => `Q ${f2(i * 12 + 6)} 15 ${f2(i * 12 + 12)} 5`).join(' ')}" fill="url(#pValance)" stroke="url(#gGold)" stroke-width="1"/>
  ${Array.from({ length: 34 }, (_, i) => `<circle cx="${i * 12 + 12}" cy="6.5" r="1.3" fill="#ffd25a"/>`).join('')}
  <rect x="96" y="16" width="220" height="28" rx="14" fill="url(#pPlate)"/>
  <rect x="96" y="16" width="220" height="28" rx="14" fill="none" stroke="url(#gGoldD)" stroke-width="2" filter="url(#gBev)"/>
  <rect x="106" y="130" width="200" height="26" rx="13" fill="url(#pPlate)"/>
  <rect x="106" y="130" width="200" height="26" rx="13" fill="none" stroke="url(#gGoldD)" stroke-width="1.6" filter="url(#gBev)"/>
  <circle cx="206" cy="84" r="48" fill="url(#seat)"/>
  <circle cx="206" cy="84" r="48" fill="none" stroke="url(#gGoldD)" stroke-width="2.6" filter="url(#gBev)"/>
  ${[22, 390].map((x) => stud(x, 30) + stud(x, 140)).join('')}`,
  L.gradient('pFill', [[0, '#2e0c52'], [0.5, '#1c0636'], [1, '#0c0218']]) +
    L.gradient('pValance', [[0, '#8a1450'], [1, '#4a0830']]) +
    L.gradient('pPlate', [[0, '#0c0218'], [1, '#2a0a46']]) +
    L.radial('seat', [[0.7, '#2a0a46'], [1, '#0a0214']])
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
  return `<path d="M${f2(x0)} ${f2(y0)} A ${r} ${r} 0 1 1 ${f2(x1)} ${f2(y1)}" fill="none" stroke="url(#arrowW)" stroke-width="${w}" stroke-linecap="round"/>
    <path d="M${f2(hIn[0])} ${f2(hIn[1])} L ${f2(tip[0])} ${f2(tip[1])} L ${f2(hOut[0])} ${f2(hOut[1])} Z" fill="url(#arrowW)"/>`;
}

const spin = (lit) =>
  piece(
    lit ? 'spin-lit' : 'spin',
    100,
    100,
    () => `${lit ? '<circle cx="50" cy="50" r="50" fill="url(#halo)"/>' : ''}
  <g filter="url(#gDropBig)">
    <g filter="url(#gBev)"><circle cx="50" cy="50" r="45" fill="url(#gGoldD)"/>
      ${Array.from({ length: 20 }, (_, i) => `<circle cx="${f2(50 + Math.sin((i * Math.PI) / 10) * 41.5)}" cy="${f2(50 - Math.cos((i * Math.PI) / 10) * 41.5)}" r="1.7" fill="${i % 2 ? '#ff4a8a' : '#3fd06a'}"/>`).join('')}</g>
    <circle cx="50" cy="50" r="36.5" fill="url(#${lit ? 'faceLit' : 'face'})"/>
    <circle cx="50" cy="50" r="36.5" fill="none" stroke="#2a0430" stroke-width="1.4"/>
    <g filter="url(#gBev)">${arrow(50, 50, 22, 7.5)}</g>
    <path d="M44 41 L 60 50 L 44 59 Z" fill="url(#arrowW)" stroke="#8a2a6a" stroke-width="0.8" stroke-linejoin="round"/>
    <ellipse cx="40" cy="30" rx="16" ry="7" fill="#fff" opacity="${lit ? 0.4 : 0.26}" transform="rotate(-25 40 30)"/>
  </g>`,
    `${L.radial('face', [[0, '#ff7ad0'], [0.5, '#c2188a'], [1, '#5a0650']], { cx: 0.42, cy: 0.36, r: 0.72 })}
  ${L.radial('faceLit', [[0, '#ffb0e8'], [0.5, '#ff3aa8'], [1, '#8a0a70']], { cx: 0.42, cy: 0.36, r: 0.72 })}
  ${L.gradient('arrowW', [[0, '#ffffff'], [0.5, '#fff6e8'], [1, '#ffe0f0']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
  ${L.radial('halo', [[0.6, '#ff5ab8', 0.8], [1, '#ff5ab8', 0]])}`,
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
    <circle cx="28" cy="28" r="21" fill="none" stroke="#12042a" stroke-width="1.2"/>
    <ellipse cx="22" cy="17" rx="10" ry="4.5" fill="#fff" opacity="0.2" transform="rotate(-25 22 17)"/>
  </g>`,
    `${L.radial('body', [[0, '#8a4ae0'], [0.75, '#46148a'], [1, '#1e0646']], { cx: 0.45, cy: 0.38, r: 0.75 })}
  ${L.radial('lit', [[0, '#fff27a'], [0.6, '#ffb020'], [1, '#c86a00']], { cx: 0.45, cy: 0.38, r: 0.75 })}`,
    { scale: 3, quality: 90 }
  );

/** BUY FREE SPINS: BUY big over FREE SPINS on a ruby band with gold edges. */
const buy = piece(
  'buy',
  104,
  46,
  () => `<g filter="url(#gDrop)">
    <rect x="2" y="2" width="100" height="42" rx="11" fill="url(#gGoldD)" filter="url(#gBev)"/>
    <rect x="5" y="5" width="94" height="36" rx="9" fill="url(#band)"/>
    <rect x="5" y="5" width="94" height="16" rx="8" fill="#fff" opacity="0.14"/>
    <text x="52" y="22" text-anchor="middle" font-family="Lilita One" font-size="15" letter-spacing="1.4" fill="url(#txt)" stroke="#4a0022" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round">BUY</text>
    <text x="52" y="35.5" text-anchor="middle" font-family="Lilita One" font-size="11" letter-spacing="0.6" fill="#fff6e0" stroke="#4a0022" stroke-width="2.2" paint-order="stroke" stroke-linejoin="round">FREE SPINS</text>
    ${stud(11, 23, 1.7)}${stud(93, 23, 1.7)}
  </g>`,
  `${L.gradient('band', [[0, '#ff4a6a'], [0.5, '#c8143e'], [1, '#6a041e']])}${L.gradient('txt', [[0, '#fffbe6'], [0.45, '#ffe07a'], [1, '#f0a820']])}`,
  { scale: 3, quality: 90, fonts: ['Lilita One'] }
);

/** The plaque over the reels (the screen writes on it). */
const fsPlaque = piece(
  'fs-plaque',
  170,
  36,
  () => `<g filter="url(#gDrop)">
    <rect x="2" y="2" width="166" height="32" rx="10" fill="url(#gGoldD)" filter="url(#gBev)"/>
    <rect x="5" y="5" width="160" height="26" rx="8" fill="url(#plq)"/>
    <rect x="5" y="5" width="160" height="12" rx="8" fill="#fff" opacity="0.1"/>
    ${stud(13, 18, 1.8)}${stud(157, 18, 1.8)}
  </g>`,
  `${L.gradient('plq', [[0, '#4a1690'], [0.5, '#2a0a5a'], [1, '#14042e']])}`,
  { scale: 3, quality: 90 }
);

/** The glowing gold ring round a winning symbol. */
const hit = piece(
  'hit',
  76,
  76,
  () => `<rect x="1" y="1" width="74" height="74" rx="16" fill="url(#hitGlow)"/>
    <rect x="5" y="5" width="66" height="66" rx="12" fill="url(#hitIn)"/>
    <rect x="5" y="5" width="66" height="66" rx="12" fill="none" stroke="url(#gGold)" stroke-width="2.8" filter="url(#gBev)"/>
    <rect x="6.5" y="6.5" width="63" height="63" rx="11" fill="none" stroke="#fff6c0" stroke-width="0.8" opacity="0.8"/>`,
  `${L.radial('hitGlow', [[0.66, '#ffc83a', 0.9], [1, '#ff8a0a', 0]], { r: 0.62 })}${L.radial('hitIn', [[0, '#fff0a0', 0.04], [1, '#ffc83a', 0.3]], { r: 0.7 })}`,
  { scale: 3, quality: 88 }
);

/** FREE SPINS on a ruby ribbon over a dark violet plate, the kundli on its crest and stars (the screen writes the numbers under it). */
const fsBanner = {
  _id: 'fs-banner',
  width: 360,
  height: 150,
  scale: 2.5,
  out: 'assets/kismattota/fs-banner.webp',
  quality: 90,
  svg: null,
};
fsBanner.svg = () => {
  const k = L.kundli('bk', 180, 14, 18, { width: 1.2, glow: false });
  const body = `<g filter="url(#ktDropBig)">
    <rect x="20" y="40" width="320" height="104" rx="22" fill="url(#plate)" opacity="0.96"/>
    <rect x="20" y="40" width="320" height="104" rx="22" fill="none" stroke="url(#gGoldD)" stroke-width="3" filter="url(#gBev)"/>
    <g opacity="0.5">${L.starField(9, 30, 70, 300, 70, 26, { twinkles: 4 })}</g>
    <g filter="url(#gBevSoft)"><path d="M6 20 L 354 20 L 342 42 L 354 64 L 6 64 L 18 42 Z" fill="url(#ribbon)"/></g>
    <path d="M6 22.5 H354 M6 61.5 H354" stroke="#ffe08a" stroke-width="1.4"/>
    <circle cx="180" cy="14" r="14" fill="url(#gGoldD)" filter="url(#gBev)"/>
    ${k.body}
    <text x="180" y="54" text-anchor="middle" font-family="Rozha One" font-size="31" letter-spacing="3" fill="url(#txt)" stroke="#4a0418" stroke-width="3.6" paint-order="stroke" stroke-linejoin="round">FREE SPINS</text>
    ${L.star(30, 42, 7, '#ffe08a')}${L.star(330, 42, 7, '#ffe08a')}
  </g>`;
  const defs =
    L.fontFaces(['Rozha One']) +
    L.goldDefs() +
    L.ktDefs() +
    k.defs +
    L.gradient('plate', [[0, '#3a0e6a'], [1, '#12042a']]) +
    L.gradient('ribbon', [[0, '#ff4a7a'], [0.5, '#c2104a'], [1, '#6a0424']]) +
    L.gradient('txt', [[0, '#ffffff'], [0.45, '#fff2c0'], [1, '#ffcf5a']]);
  return L.svg(360, 150, body, defs);
};

module.exports = [bg, frame, reelsBg, panel, spin(false), spin(true), small(false), small(true), buy, fsPlaque, hit, fsBanner];
module.exports.OPEN = OPEN;
module.exports.CELL = CELL;
