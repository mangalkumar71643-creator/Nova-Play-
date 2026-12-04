// The machine of the power-wheel slot (local units; the screen stacks these on a 412-wide machine, 730 tall):
//   bg          412 x 900  the backdrop of the whole screen: smoke and rust-red dusk, darker at the bottom
//   title       412 x 40   the steel beam under the scene with the game's name (from src/screens/bullwheel/name.ts); its top at y = 300
//   meter       360 x 50   the power meter (its top left at 26, 252): five empty cells in a steel housing; the screen writes the
//                          wheel levels under cells 3 to 5 and lights the cells with cell-lit
//   cell-lit    56 x 22    one charged cell (the meter's cells are at x = 20 + 66 i, y = 6)
//   frame       412 x 192  welded steel round the reels (its top at y = 340), with the opening for 5 reels of one row
//                          (16, 12, 380, 168): the row that pays in the middle (88 tall), 40 of the symbols above and below in
//                          the shade, bars between the reels and the pay-row's arrows
//   reels-bg    380 x 168  the dark steel behind the reels
//   strip       380 x 32   the message strip under the reels (its top at y = 534): the screen writes the wins and hints
//   panel       412 x 162  the control deck (its top at y = 568): the WIN plate, the spin seat, the Balance plate
//   spin / spin-lit  100 x 100, btn / btn-on 56 x 56
const L = require('./_lib');

const f2 = L.f2;
const OPEN = { x: 16, y: 12, w: 380, h: 168 };
const ROW = { top: 40, h: 88 };
const CELL = 76;

const piece = (id, w, h, body, defs = '', { scale = 2.5, quality = 86 } = {}) => ({
  _id: id,
  width: w,
  height: h,
  scale,
  out: `assets/bullwheel/${id}.webp`,
  quality,
  svg: () => L.svg(w, h, body(), L.sharedDefs() + defs),
});

/** Weld seams: short wavy beads along a line. */
function weld(x1, y1, x2, y2, n = 18) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    d += `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="2.2" ry="1.3" fill="#6a6058" stroke="#1a1612" stroke-width="0.5" transform="rotate(${f2((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 70)} ${f2(x)} ${f2(y)})"/>`;
  }
  return d;
}

const plateDefs = `${L.gradient('plate', [[0, '#4e565f'], [0.45, '#2c3138'], [1, '#14171b']])}
  ${L.gradient('plateHi', [[0, '#8a939e'], [0.5, '#4c535c'], [1, '#262b31']])}
  ${L.gradient('inset', [[0, '#050607'], [1, '#15181c']])}
  ${L.grime('plateGrime', { freq: '0.025 0.09', seed: 31, rust: 0.55, dirt: 0.35, dirtFreq: 0.07 })}`;

// ---------------------------------------------------------------------------------------------------------------------

const bg = piece(
  'bg',
  412,
  900,
  () => {
    const r = L.rng(5);
    let embers = '';
    for (let i = 0; i < 50; i++) embers += `<circle cx="${f2(r() * 412)}" cy="${f2(r() * 900)}" r="${f2(0.4 + r() * 0.9)}" fill="#ff9a40" opacity="${f2(0.15 + r() * 0.4)}"/>`;
    let smoke = '';
    for (let i = 0; i < 14; i++) smoke += `<circle cx="${f2(r() * 412)}" cy="${f2(r() * 900)}" r="${f2(50 + r() * 90)}" fill="#3a1a12" opacity="${f2(0.2 + r() * 0.3)}"/>`;
    return `<rect width="412" height="900" fill="url(#dusk)"/><g filter="url(#bgBlur)">${smoke}</g>${embers}<rect width="412" height="900" fill="url(#shade)"/>`;
  },
  `${L.gradient('dusk', [[0, '#2a0e0a'], [0.3, '#4a160c'], [0.65, '#24100c'], [1, '#0c0605']])}
  ${L.radial('shade', [[0.45, '#000', 0], [1, '#000', 0.55]], { cx: 0.5, cy: 0.5, r: 0.75 })}
  <filter id="bgBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22"/></filter>`,
  { scale: 1.5, quality: 76 }
);

const NAME = L.gameName().toUpperCase();
const NAME_SIZE = Math.min(27, 280 / (NAME.length * 0.74));
const title = piece(
  'title',
  412,
  40,
  () => {
    return `
      <g filter="url(#plateGrime)"><g filter="url(#sBevPlate)"><rect x="0" y="2" width="412" height="36" fill="url(#plateHi)"/></g></g>
      <rect x="0" y="0" width="412" height="4" fill="url(#sSteel)"/><rect x="0" y="36" width="412" height="4" fill="url(#sSteel)"/>
      <path d="M0 4 H412 M0 36 H412" stroke="#0c0e10" stroke-width="1"/>
      ${L.hazard('hzL', 0, 6, 46, 28, { stripe: 7 })}${L.hazard('hzR', 366, 6, 46, 28, { stripe: 7 })}
      <rect x="46" y="6" width="320" height="28" fill="url(#inset)" opacity="0.55"/>
      ${[52, 360].map((x) => L.rivet(x, 20, 2.4)).join('')}
      <g filter="url(#gDrop)"><g filter="url(#sBev)">
        <text x="206" y="${f2(20 + NAME_SIZE * 0.36)}" text-anchor="middle" font-family="Black Ops One" font-size="${f2(NAME_SIZE)}" letter-spacing="2" fill="url(#nameHot)" stroke="#1a0602" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round">${NAME}</text>
      </g></g>`;
  },
  `${plateDefs}${L.gradient('nameHot', [[0, '#fffbe0'], [0.35, '#ffe07a'], [0.65, '#ff9a24'], [1, '#d8460a']])}`,
  { scale: 2.6, quality: 88 }
);

const METER = { w: 360, h: 50, cellW: 56, cellH: 22, x0: 20, gap: 66, y: 6 };
const meter = piece(
  'meter',
  METER.w,
  METER.h,
  () => {
    let cells = '';
    for (let i = 0; i < 5; i++) {
      const x = METER.x0 + i * METER.gap;
      cells += `<rect x="${x - 2}" y="${METER.y - 2}" width="${METER.cellW + 4}" height="${METER.cellH + 4}" rx="5" fill="#07080a"/>
        <rect x="${x}" y="${METER.y}" width="${METER.cellW}" height="${METER.cellH}" rx="4" fill="url(#cellOff)"/>
        <rect x="${x + METER.cellW}" y="${METER.y + 7}" width="3" height="8" rx="1" fill="#2a2f36"/>
        <path d="${L.boltShape(x + 22, METER.y + 3, 12, 16)}" fill="#22303a" stroke="#3a4a56" stroke-width="0.6"/>`;
    }
    return `
      <g filter="url(#gDropBig)">
        <g filter="url(#plateGrime)"><g filter="url(#sBevPlate)"><rect x="2" y="1" width="${METER.w - 4}" height="${METER.h - 3}" rx="12" fill="url(#plateHi)"/></g></g>
      </g>
      <rect x="2" y="1" width="${METER.w - 4}" height="${METER.h - 3}" rx="12" fill="none" stroke="#0a0b0d" stroke-width="1.2"/>
      <rect x="8" y="32" width="${METER.w - 16}" height="13" rx="4" fill="url(#inset)" opacity="0.75"/>
      ${cells}
      ${[[9, 9], [METER.w - 9, 9]].map(([x, y]) => L.rivet(x, y, 2.2)).join('')}`;
  },
  `${plateDefs}${L.gradient('cellOff', [[0, '#1c262e'], [0.5, '#121a20'], [1, '#0a0e12']])}`,
  { scale: 2.6, quality: 86 }
);

const cellLit = piece(
  'cell-lit',
  METER.cellW,
  METER.cellH,
  () => `<rect x="0" y="0" width="${METER.cellW}" height="${METER.cellH}" rx="4" fill="url(#cellOn)"/>
    <rect x="1" y="1" width="${METER.cellW - 2}" height="${METER.cellH / 2 - 1}" rx="3" fill="#fff" opacity="0.28"/>
    <rect x="0.6" y="0.6" width="${METER.cellW - 1.2}" height="${METER.cellH - 1.2}" rx="3.6" fill="none" stroke="#e8ffff" stroke-width="1.2"/>
    <path d="${L.boltShape(22, 3, 12, 16)}" fill="#ffffff" stroke="#0a4a8a" stroke-width="0.8" stroke-linejoin="round"/>`,
  `${L.gradient('cellOn', [[0, '#bff8ff'], [0.45, '#2cc6ff'], [1, '#0a5ad8']])}`,
  { scale: 3, quality: 88 }
);

const frame = piece(
  'frame',
  412,
  192,
  () => {
    const open = `M${OPEN.x + 6} ${OPEN.y} H ${OPEN.x + OPEN.w - 6} Q ${OPEN.x + OPEN.w} ${OPEN.y} ${OPEN.x + OPEN.w} ${OPEN.y + 6} V ${OPEN.y + OPEN.h - 6} Q ${OPEN.x + OPEN.w} ${OPEN.y + OPEN.h} ${OPEN.x + OPEN.w - 6} ${OPEN.y + OPEN.h} H ${OPEN.x + 6} Q ${OPEN.x} ${OPEN.y + OPEN.h} ${OPEN.x} ${OPEN.y + OPEN.h - 6} V ${OPEN.y + 6} Q ${OPEN.x} ${OPEN.y} ${OPEN.x + 6} ${OPEN.y} Z`;
    const rowTop = OPEN.y + ROW.top;
    const rowBot = rowTop + ROW.h;
    let bars = '';
    for (let i = 1; i < 5; i++) {
      const x = OPEN.x + i * CELL;
      bars += `<rect x="${x - 1.6}" y="${OPEN.y}" width="3.2" height="${OPEN.h}" fill="url(#sSteelH)"/><rect x="${x - 1.6}" y="${OPEN.y}" width="3.2" height="${OPEN.h}" fill="none" stroke="#0a0b0d" stroke-width="0.6"/>${L.rivet(x, OPEN.y + 5, 2.4)}${L.rivet(x, OPEN.y + OPEN.h - 5, 2.4)}`;
    }
    const arrow = (flip) => `<g transform="translate(${flip ? 412 : 0} ${(rowTop + rowBot) / 2}) scale(${flip ? -1 : 1} 1)">
        <path d="M1 -13 L 14 0 L 1 13 Z" fill="url(#sHot)" stroke="#2a0602" stroke-width="1" filter="url(#sGlowSoft)"/>
      </g>`;
    return `
      <g filter="url(#plateGrime)"><g filter="url(#sBevPlate)"><path d="M0 0 H412 V192 H0 Z ${open}" fill-rule="evenodd" fill="url(#plate)"/></g></g>
      <path d="${open}" fill="none" stroke="#050607" stroke-width="2.4"/>
      <path d="${open}" fill="none" stroke="#8a939e" stroke-opacity="0.35" stroke-width="0.8" transform="translate(0 1.4)"/>
      ${weld(4, 6, 4, 186, 24)}${weld(408, 6, 408, 186, 24)}
      ${L.hazard('hzB', 16, 184, 380, 6, { stripe: 6 })}
      ${[[8, 8], [404, 8], [8, 96], [404, 96], [8, 176], [404, 176], [110, 5], [206, 5], [302, 5]].map(([x, y]) => L.rivet(x, y, 2.4)).join('')}
      <!-- the shade over the symbols above and below the row that pays -->
      <rect x="${OPEN.x}" y="${OPEN.y}" width="${OPEN.w}" height="${ROW.top}" fill="url(#peekTop)"/>
      <rect x="${OPEN.x}" y="${rowBot}" width="${OPEN.w}" height="${OPEN.h - ROW.top - ROW.h}" fill="url(#peekBot)"/>
      ${bars}
      <!-- the row that pays -->
      <path d="M${OPEN.x} ${rowTop} H ${OPEN.x + OPEN.w} M${OPEN.x} ${rowBot} H ${OPEN.x + OPEN.w}" stroke="#ff9a3a" stroke-opacity="0.55" stroke-width="1.2"/>
      ${arrow(false)}${arrow(true)}`;
  },
  `${plateDefs}
  ${L.gradient('peekTop', [[0, '#050607', 0.92], [0.6, '#050607', 0.7], [1, '#050607', 0.45]])}
  ${L.gradient('peekBot', [[0, '#050607', 0.45], [0.4, '#050607', 0.7], [1, '#050607', 0.92]])}`,
  { scale: 2.6, quality: 86 }
);

const reelsBg = piece(
  'reels-bg',
  OPEN.w,
  OPEN.h,
  () => {
    let cols = '';
    for (let i = 0; i < 5; i++) cols += `<rect x="${i * CELL}" y="0" width="${CELL}" height="${OPEN.h}" fill="url(#col)"/>`;
    return `<rect width="${OPEN.w}" height="${OPEN.h}" fill="#0e1013"/>${cols}<rect width="${OPEN.w}" height="${OPEN.h}" fill="url(#rowLight)"/>`;
  },
  `${L.gradient('col', [[0, '#14171b'], [0.5, '#2a3037'], [1, '#14171b']], { x1: 0, y1: 0, x2: 1, y2: 0 })}
  ${L.gradient('rowLight', [[0, '#ff8a3a', 0], [0.35, '#ff8a3a', 0.06], [0.5, '#ffb070', 0.12], [0.65, '#ff8a3a', 0.06], [1, '#ff8a3a', 0]])}`,
  { scale: 1.5, quality: 80 }
);

const strip = piece(
  'strip',
  380,
  32,
  () => `<g filter="url(#sBev)"><rect x="0" y="0" width="380" height="32" rx="8" fill="url(#plateHi)"/></g>
    <rect x="4" y="4" width="372" height="24" rx="6" fill="url(#glass)"/>
    <rect x="4" y="4" width="372" height="24" rx="6" fill="none" stroke="#ff8a3a" stroke-opacity="0.55" stroke-width="1"/>
    <rect x="6" y="5" width="368" height="9" rx="4" fill="#fff" opacity="0.06"/>
    ${[[8, 16], [372, 16]].map(([x, y]) => L.rivet(x, y, 1.8)).join('')}`,
  `${plateDefs}${L.gradient('glass', [[0, '#1a0a06'], [1, '#080302']])}`,
  { scale: 2.6, quality: 86 }
);

const panel = piece(
  'panel',
  412,
  162,
  () => `
    <g filter="url(#plateGrime)"><g filter="url(#sBevPlate)"><path d="M0 8 Q 0 0 8 0 H 404 Q 412 0 412 8 V 162 H 0 Z" fill="url(#plate)"/></g></g>
    ${L.hazard('hzP', 8, 2, 396, 5, { stripe: 6, edge: false })}
    <!-- the WIN plate and the Balance plate -->
    <rect x="96" y="12" width="220" height="28" rx="9" fill="url(#inset)" stroke="#ff8a3a" stroke-opacity="0.6" stroke-width="1"/>
    <rect x="106" y="128" width="200" height="26" rx="9" fill="url(#inset)" stroke="#8a939e" stroke-opacity="0.45" stroke-width="1"/>
    <!-- the seat of the spin button -->
    <circle cx="206" cy="82" r="58" fill="#07080a" opacity="0.85"/>
    <circle cx="206" cy="82" r="58" fill="none" stroke="#8a939e" stroke-opacity="0.35" stroke-width="1"/>
    ${Array.from({ length: 12 }, (_, i) => {
      const [x, y] = L.polar(206, 82, 54, i * 30 + 15);
      return `<circle cx="${f2(x)}" cy="${f2(y)}" r="1.4" fill="#ff8a3a" opacity="0.55"/>`;
    }).join('')}
    ${weld(8, 46, 120, 46, 18)}${weld(292, 46, 404, 46, 18)}
    ${[[10, 18], [402, 18], [10, 150], [402, 150]].map(([x, y]) => L.rivet(x, y, 2.4)).join('')}`,
  plateDefs,
  { scale: 2.5, quality: 84 }
);

/** The spin button: a steel turbine ring with bolts round a hot core and the spin arrows. */
function spinButton(lit) {
  return piece(
    lit ? 'spin-lit' : 'spin',
    100,
    100,
    () => {
      const bolts = Array.from({ length: 10 }, (_, i) => {
        const [x, y] = L.polar(50, 50, 43, i * 36);
        return L.rivet(x, y, 2.2);
      }).join('');
      let vanes = '';
      for (let i = 0; i < 16; i++) vanes += `<g transform="rotate(${i * 22.5} 50 50)"><path d="M50 13 Q 56 18 55 26 L 50 26 Z" fill="${lit ? '#ffd27a' : '#9aa3ae'}" opacity="${lit ? 0.75 : 0.5}"/></g>`;
      const arrow = (rot) => `<g transform="rotate(${rot} 50 50)"><path d="M33 44 A 18 18 0 0 1 62 35" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/><path d="M58 27 L 69 37 L 55 41 Z" fill="#ffffff"/></g>`;
      return `
        <circle cx="50" cy="52" r="48" fill="#000" opacity="0.5" filter="url(#spinSoft)"/>
        <g filter="url(#sBevBig)"><circle cx="50" cy="50" r="48" fill="url(#sSteelD)"/></g>
        <circle cx="50" cy="50" r="48" fill="none" stroke="#0a0b0d" stroke-width="1.4"/>
        ${bolts}
        <circle cx="50" cy="50" r="38" fill="#0a0b0d"/>
        <circle cx="50" cy="50" r="36" fill="url(#${lit ? 'coreLit' : 'core'})"/>
        ${vanes}
        <circle cx="50" cy="50" r="24" fill="url(#${lit ? 'coreLit' : 'core'})" opacity="0.9"/>
        <g filter="url(#gDrop)">${arrow(0)}${arrow(180)}</g>
        <ellipse cx="40" cy="30" rx="16" ry="7" fill="#fff" opacity="${lit ? 0.3 : 0.22}" transform="rotate(-20 40 30)"/>`;
    },
    `${L.radial('core', [[0, '#ff9a4a'], [0.5, '#d8360e'], [1, '#4a0a02']], { cx: 0.5, cy: 0.45, r: 0.6 })}
    ${L.radial('coreLit', [[0, '#fff6c0'], [0.35, '#ffb030'], [0.75, '#ff4a0a'], [1, '#7a1002']], { cx: 0.5, cy: 0.45, r: 0.6 })}
    <filter id="spinSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.5"/></filter>`,
    { scale: 3, quality: 88 }
  );
}

/** A small round button: a steel ring round a dark face (or a hot one when it is on); the screen draws the icon. */
function button(on) {
  return piece(
    on ? 'btn-on' : 'btn',
    56,
    56,
    () => `<circle cx="28" cy="29.5" r="26.5" fill="#000" opacity="0.5" filter="url(#btnSoft)"/>
      <g filter="url(#sBevBig)"><circle cx="28" cy="28" r="26" fill="url(#sSteelD)"/></g>
      <circle cx="28" cy="28" r="26" fill="none" stroke="#0a0b0d" stroke-width="1.2"/>
      <circle cx="28" cy="28" r="20.5" fill="#07080a"/>
      <circle cx="28" cy="28" r="19" fill="url(#${on ? 'faceOn' : 'face'})"/>
      <ellipse cx="22" cy="19" rx="10" ry="4.5" fill="#fff" opacity="0.18" transform="rotate(-20 22 19)"/>
      ${Array.from({ length: 6 }, (_, i) => {
        const [x, y] = L.polar(28, 28, 23.2, i * 60);
        return `<circle cx="${f2(x)}" cy="${f2(y)}" r="1.2" fill="#2a2f36"/>`;
      }).join('')}`,
    `${L.radial('face', [[0, '#3a4048'], [1, '#121418']], { cx: 0.45, cy: 0.4, r: 0.65 })}
    ${L.radial('faceOn', [[0, '#fff0b0'], [0.45, '#ffaa30'], [1, '#c0400a']], { cx: 0.45, cy: 0.4, r: 0.65 })}
    <filter id="btnSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>`,
    { scale: 3, quality: 88 }
  );
}

module.exports = [bg, title, meter, cellLit, frame, reelsBg, strip, panel, spinButton(false), spinButton(true), button(false), button(true)];
