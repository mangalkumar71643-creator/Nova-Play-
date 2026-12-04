// The symbols of the power-wheel slot (cells of 76 x 88 units): the steel bull, a blown V8 engine, a fuel can, a rider's helmet
// with goggles and spikes, a spiked tyre, crossed wrenches, a spark plug, and a nut and bolt, each on a soft glow of its own
// colour so it reads at a glance. Every symbol is drawn twice: plain (sym-<name>) and carrying a POWER CELL (sym-<name>-p): an
// electric frame round the cell and a lightning badge in its corner. The screen's reels show the -p picture where the server
// put a power cell.
const L = require('./_lib');
const B = require('./_bull');

const W = 76;
const H = 88;
const CX = 38;
const CY = 44;
const f2 = L.f2;
const both = B.both;

/** The glow behind each symbol (and its strength). */
const GLOW = {
  BULL: ['#ff3a10', 0.75],
  ENGINE: ['#ff8a18', 0.55],
  FUEL: ['#ff2626', 0.5],
  HELMET: ['#ffb020', 0.5],
  TIRE: ['#b048ff', 0.5],
  WRENCH: ['#2c8cff', 0.5],
  PLUG: ['#22d88a', 0.5],
  BOLT: ['#22c8d0', 0.5],
};

const shadow = (rx = 26, y = 82) => `<ellipse cx="${CX}" cy="${y}" rx="${rx}" ry="3.6" fill="#000" opacity="0.45" filter="url(#symSoft)"/>`;

// ---------------------------------------------------------------------------------------------------------------------
// The symbols, each round the cell's centre

function bull() {
  const h = B.head('sb', { spread: 0.68, lift: 0.8, rim: 0.55, grime: true });
  return {
    defs: h.defs + L.radial('bullDisc', [[0, '#ff9a3a'], [0.45, '#d8360e'], [0.85, '#6a0e04'], [1, '#2a0602']], { cx: 0.5, cy: 0.42, r: 0.6 }),
    body: `
      <circle cx="${CX}" cy="${CY + 2}" r="33" fill="url(#bullDisc)"/>
      <circle cx="${CX}" cy="${CY + 2}" r="33" fill="none" stroke="url(#gGold)" stroke-width="2.6" filter="url(#sBev)"/>
      <circle cx="${CX}" cy="${CY + 2}" r="29.6" fill="none" stroke="#2a0602" stroke-width="1"/>
      ${Array.from({ length: 12 }, (_, i) => {
        const [x, y] = L.polar(CX, CY + 2, 33, i * 30 + 15);
        return `<circle cx="${f2(x)}" cy="${f2(y)}" r="1.4" fill="#fff3c0"/>`;
      }).join('')}
      <g transform="translate(${CX} ${CY + 1.5}) scale(0.272)">${h.body}</g>`,
  };
}

function engine() {
  const cover = `<g transform="translate(20 43) rotate(-34)"><rect x="-16" y="-6.5" width="32" height="13" rx="4.5" fill="url(#vcRed)"/>${[-10, -5, 0, 5, 10].map((x) => `<path d="M${x} -6.5 V6.5" stroke="#5a0804" stroke-width="1.6"/><path d="M${x + 1.2} -6 V6" stroke="#ff9a80" stroke-opacity="0.6" stroke-width="0.7"/>`).join('')}<rect x="-16" y="-6.5" width="32" height="13" rx="4.5" fill="none" stroke="#3a0602" stroke-width="1"/></g>`;
  const headers = `<path d="M15 52 C 8 54 6 62 9 70 M19 54 C 13 57 12 64 14 72 M23 56 C 18 60 18 66 20 73" fill="none" stroke="url(#sSteelH)" stroke-width="3.2" stroke-linecap="round"/>`;
  return {
    defs: `${L.gradient('vcRed', [[0, '#ff7a5a'], [0.4, '#e0281a'], [1, '#6a0804']])}${L.gradient('blk', [[0, '#4a5058'], [1, '#121418']])}`,
    body: `
      ${shadow(28)}
      <!-- the block, the timing cover and the pulleys -->
      <g filter="url(#sBev)"><path d="M16 46 L 60 46 L 56 74 L 20 74 Z" fill="url(#blk)"/><rect x="22" y="72" width="32" height="8" rx="2.5" fill="#1c1f24"/></g>
      ${headers}<g transform="translate(76 0) scale(-1 1)">${headers}</g>
      <path d="M26 44 L 50 44 L 46 30 L 30 30 Z" fill="#1a1d22"/>
      ${cover}<g transform="translate(76 0) scale(-1 1)">${cover}</g>
      <rect x="31" y="50" width="14" height="24" rx="7" fill="#0c0d10"/>
      <circle cx="38" cy="56" r="5.6" fill="url(#sSteelD)" stroke="#14171b" stroke-width="0.8"/><circle cx="38" cy="68" r="6.4" fill="url(#sSteelD)" stroke="#14171b" stroke-width="0.8"/>
      <circle cx="38" cy="56" r="1.8" fill="#2a2f36"/><circle cx="38" cy="68" r="2.2" fill="#2a2f36"/>
      <!-- the chrome air cleaner on top -->
      <g filter="url(#sBev)">
        <path d="M17 22 A 21 7 0 0 0 59 22 V 29 A 21 7 0 0 1 17 29 Z" fill="url(#sSteelH)"/>
        <ellipse cx="38" cy="22" rx="21" ry="7" fill="url(#sSteel)"/>
      </g>
      <path d="M17 25.5 A 21 7 0 0 0 59 25.5" fill="none" stroke="#2a2f36" stroke-width="1"/>
      <ellipse cx="38" cy="22" rx="21" ry="7" fill="none" stroke="#14171b" stroke-width="0.9"/>
      <ellipse cx="38" cy="22" rx="14" ry="4.4" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="0.8"/>
      <path d="M32 19.6 Q 38 16.4 44 19.6 L 41 22 Q 38 21 35 22 Z" fill="url(#sSteelD)" stroke="#14171b" stroke-width="0.7"/>
      <circle cx="38" cy="21.4" r="1.8" fill="url(#sRivet)"/>`,
  };
}

function fuel() {
  return {
    defs: `${L.gradient('canRed', [[0, '#ff6a48'], [0.35, '#e02a18'], [0.75, '#a01008'], [1, '#5a0602']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
      ${L.gradient('canDeep', [[0, '#8a0c06'], [1, '#4a0402']])}`,
    body: `
      ${shadow(24, 84)}
      <g transform="rotate(-8 38 46)">
        <g filter="url(#canGrime)"><g filter="url(#sBev)">
          <rect x="16" y="20" width="44" height="62" rx="6" fill="url(#canRed)"/>
          <path d="M24 8 H 50 Q 54 8 54 12 V 22 H 46 V 14 H 41 V 22 H 35 V 14 H 30 V 22 H 22 V 12 Q 22 8 24 8 Z" fill="url(#canRed)"/>
        </g></g>
        <rect x="16" y="20" width="44" height="62" rx="6" fill="none" stroke="#3a0402" stroke-width="1.2"/>
        <rect x="21" y="26" width="34" height="50" rx="3" fill="none" stroke="#6a0804" stroke-width="1.6"/>
        <rect x="21.8" y="26.8" width="34" height="50" rx="3" fill="none" stroke="#ff9a7a" stroke-opacity="0.45" stroke-width="0.7"/>
        <path d="M24 30 L 52 72 M52 30 L 24 72" stroke="url(#canDeep)" stroke-width="6" stroke-linecap="round"/>
        <path d="M24.6 29 L 52.6 71 M51.4 29 L 23.4 71" stroke="#ff8a6a" stroke-opacity="0.55" stroke-width="1.2" stroke-linecap="round"/>
        <!-- the spout cap and its lever -->
        <g filter="url(#sBev)"><rect x="12" y="12" width="11" height="12" rx="2.5" fill="url(#sSteelH)"/></g>
        <rect x="12" y="12" width="11" height="12" rx="2.5" fill="none" stroke="#1a1d22" stroke-width="0.9"/>
        <path d="M17 12 L 23 5" stroke="url(#sSteelH)" stroke-width="2.4" stroke-linecap="round"/>
        <!-- a flame warning on the side -->
        <path d="M38 41 L 47 51 L 38 61 L 29 51 Z" fill="#fff4d8" stroke="#3a0402" stroke-width="1"/>
        <path d="M38 58 C 33 56 33 50 37 46 C 37 49 39 50 40 48 C 43 51 43 56 38 58 Z" fill="#e0281a"/>
        <path d="M19 30 L 22 60" stroke="#fff" stroke-opacity="0.35" stroke-width="1.4" stroke-linecap="round"/>
      </g>`,
  };
}

function helmet() {
  // a rider's helmet seen from the side, facing right: shell, peak, goggles on a strap, chin guard and spikes on the ridge
  const shell = L.smooth([[12, 66], [11, 44], [18, 26], [32, 15], [50, 14], [63, 24], [68, 40], [64, 50], [66, 62], [58, 70], [36, 71]], true, 0.45);
  const ridge = [[20, 25], [28, 18], [37, 14.4], [46, 13.6], [55, 16.6]];
  const spikes = ridge
    .map(([x, y], i) => {
      const a = Math.atan2(y - 40, x - 38);
      const tx = x + Math.cos(a) * 9;
      const ty = y + Math.sin(a) * 9;
      const px = -Math.sin(a) * 2.8;
      const py = Math.cos(a) * 2.8;
      return `<path d="M${f2(x - px)} ${f2(y - py + 1.5)} L ${f2(tx)} ${f2(ty)} L ${f2(x + px)} ${f2(y + py + 1.5)} Z" fill="url(#sSteelH)" stroke="#14171b" stroke-width="0.6"/>`;
    })
    .join('');
  return {
    defs: `${L.gradient('shell', [[0, '#7a838e'], [0.4, '#3f464e'], [1, '#15181c']])}
      ${L.radial('lens', [[0, '#fff2b0'], [0.35, '#ffa52a'], [0.75, '#c2380a'], [1, '#3a0a02']], { cx: 0.38, cy: 0.35, r: 0.7 })}`,
    body: `
      ${shadow(26, 82)}
      ${spikes}
      <g filter="url(#helmGrime)"><g filter="url(#sBevBig)"><path d="${shell}" fill="url(#shell)"/></g></g>
      <path d="${shell}" fill="none" stroke="#0d0f12" stroke-width="1.2"/>
      <!-- the stripe over the top -->
      <path d="M16 36 C 22 24 34 17 50 17 L 52 22 C 36 22 26 28 21 39 Z" fill="url(#sHot)" opacity="0.95"/>
      <!-- the face opening and the chin guard -->
      <path d="M60 45 Q 66 44 68 50 L 65 58 Q 60 58 57 54 Z" fill="#08090b"/>
      <g filter="url(#sBev)"><path d="M52 58 Q 62 56 70 60 L 66 70 Q 56 72 48 68 Z" fill="url(#sSteel)"/></g>
      ${[55, 59, 63].map((x) => `<rect x="${x}" y="61" width="2.4" height="6.5" rx="1" fill="#14171b" transform="rotate(8 ${x} 64)"/>`).join('')}
      <!-- ear plate -->
      <circle cx="34" cy="50" r="8.5" fill="url(#sSteelD)" filter="url(#sBev)"/><circle cx="34" cy="50" r="8.5" fill="none" stroke="#14171b" stroke-width="0.9"/>
      ${L.rivet(34, 50, 2.2)}
      <!-- the strap and the goggles -->
      <path d="M12 38 Q 36 32 60 33 L 60 39 Q 36 38 12 44 Z" fill="#2a1a0e"/>
      <path d="M12 38 Q 36 32 60 33" fill="none" stroke="#5a3a20" stroke-width="0.8"/>
      <g transform="translate(62 36)"><ellipse rx="8" ry="7.2" fill="url(#sSteelD)" stroke="#121418" stroke-width="1"/><ellipse rx="5.8" ry="5.2" fill="url(#lens)"/><path d="M-3.4 -2.6 Q -1 -4.4 2 -3.8" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity="0.9"/></g>
      <!-- the peak -->
      <path d="M54 25 Q 64 24 74 29 L 72 31.5 Q 63 28.5 55 29.5 Z" fill="#1c2026" stroke="#0a0b0d" stroke-width="0.7"/>
      <path d="M24 30 Q 30 22 40 19" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="1.3" stroke-linecap="round"/>`,
  };
}

function tire() {
  let treads = '';
  let spikes = '';
  for (let i = 0; i < 16; i++) {
    const a = i * 22.5;
    treads += `<g transform="rotate(${a} 38 45)"><path d="M33.5 12.6 L 42.5 12.6 L 41.5 18 L 34.5 18 Z" fill="#202024"/><path d="M33.5 12.6 L 42.5 12.6" stroke="#5a5a62" stroke-width="0.8"/></g>`;
    if (i % 2 === 1) spikes += `<g transform="rotate(${a} 38 45)"><path d="M36 13.4 L 38 4.4 L 40 13.4 Z" fill="url(#sSteelH)" stroke="#121418" stroke-width="0.6"/></g>`;
  }
  const lugs = Array.from({ length: 5 }, (_, i) => {
    const [x, y] = L.polar(38, 45, 8.2, i * 72);
    return `<circle cx="${f2(x)}" cy="${f2(y)}" r="1.8" fill="url(#sRivet)"/>`;
  }).join('');
  return {
    defs: `${L.radial('rubber', [[0, '#4a4a52'], [0.7, '#26262c'], [1, '#0e0e10']], { cx: 0.42, cy: 0.38, r: 0.6 })}${L.radial('rimIn', [[0, '#3a4048'], [1, '#121418']])}`,
    body: `
      ${shadow(26, 82)}
      ${spikes}
      <circle cx="38" cy="45" r="31" fill="#0c0c0e"/>
      ${treads}
      <circle cx="38" cy="45" r="27.5" fill="url(#rubber)" filter="url(#sBevSoft)"/>
      <circle cx="38" cy="45" r="22" fill="none" stroke="#000" stroke-opacity="0.4" stroke-width="1.2"/>
      <path d="M17 33 A 24 24 0 0 1 36 19" fill="none" stroke="#fff" stroke-opacity="0.25" stroke-width="2" stroke-linecap="round"/>
      <g filter="url(#sBev)"><circle cx="38" cy="45" r="17" fill="url(#sSteelD)"/></g>
      <circle cx="38" cy="45" r="13.5" fill="url(#rimIn)"/>
      ${Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${i * 60} 38 45)"><path d="M36.4 45 L 36.8 32.6 L 39.2 32.6 L 39.6 45 Z" fill="url(#sSteelH)"/></g>`).join('')}
      <circle cx="38" cy="45" r="7.6" fill="url(#sSteelD)" stroke="#121418" stroke-width="0.8"/>
      ${lugs}
      <circle cx="38" cy="45" r="3" fill="url(#sHot)"/>`,
  };
}

function wrench() {
  // one spanner along the y axis round (0, 0): the open jaw on top, the ring at the bottom
  const spanner = (grip) => `
    <g filter="url(#sBev)">
      <path d="M0 -38 A 11 11 0 1 1 -0.01 -38 Z M-4.2 -40 L -4.2 -26 L 4.2 -26 L 4.2 -40 Z" fill="url(#sSteelD)" fill-rule="evenodd" transform="translate(0 2)"/>
      <rect x="-4" y="-22" width="8" height="44" rx="3" fill="url(#sSteelH)"/>
      <circle cx="0" cy="27" r="8.6" fill="url(#sSteelD)"/>
    </g>
    <path d="M-3.4 27 L -1.7 24 L 1.7 24 L 3.4 27 L 1.7 30 L -1.7 30 Z" fill="#0c0d10"/>
    ${grip ? `<rect x="-4.8" y="-6" width="9.6" height="22" rx="2.5" fill="url(#grip)"/>${[-2, 3, 8, 13].map((y) => `<path d="M-4.8 ${y} L 4.8 ${y + 2.4}" stroke="#4a0a04" stroke-width="1"/>`).join('')}` : ''}
    <path d="M-1.8 -20 V 18" stroke="#fff" stroke-opacity="0.5" stroke-width="0.9"/>`;
  return {
    defs: L.gradient('grip', [[0, '#ff7a3a'], [1, '#b02a08']], { x1: 0, y1: 0, x2: 1, y2: 0 }),
    body: `
      ${shadow(26, 82)}
      <g transform="translate(38 45) rotate(-40)">${spanner(false)}</g>
      <g transform="translate(38 45) rotate(40)">${spanner(true)}</g>`,
  };
}

function plug() {
  const ribs = [-28, -24, -20, -16].map((y) => `<path d="M-7.6 ${y} H 7.6" stroke="#b8b0a4" stroke-width="1.6"/><path d="M-7.6 ${y + 1.2} H 7.6" stroke="#fff" stroke-opacity="0.8" stroke-width="0.7"/>`).join('');
  const threads = [12, 15, 18, 21, 24].map((y) => `<path d="M-6 ${y} L 6 ${y - 2}" stroke="#2a2f36" stroke-width="1"/><path d="M-6 ${y + 0.9} L 6 ${y - 1.1}" stroke="#fff" stroke-opacity="0.5" stroke-width="0.6"/>`).join('');
  return {
    defs: `${L.gradient('ceramic', [[0, '#b8b2a8'], [0.3, '#ffffff'], [0.6, '#e8e2d8'], [1, '#8a8478']], { x1: 0, y1: 0, x2: 1, y2: 0 })}`,
    body: `
      ${shadow(20, 82)}
      <g transform="translate(38 45) rotate(16)">
        <g filter="url(#sBev)">
          <rect x="-3.6" y="-41" width="7.2" height="9" rx="1.6" fill="url(#sSteelH)"/>
          <path d="M-8 -32 H 8 L 9 -2 H -9 Z" fill="url(#ceramic)"/>
          <path d="M-12 -3 H 12 L 12 10 H -12 Z" fill="url(#sSteelH)"/>
          <rect x="-6" y="10" width="12" height="17" fill="url(#sSteelH)"/>
        </g>
        ${ribs}
        <path d="M-4 -3 V 10 M4 -3 V 10" stroke="#2a2f36" stroke-width="0.9"/>
        <path d="M-12 -3 H 12 L 12 10 H -12 Z" fill="none" stroke="#14171b" stroke-width="0.9"/>
        ${threads}
        <path d="M-1.2 27 V 33" stroke="url(#sSteelH)" stroke-width="2.4"/>
        <path d="M5 27 V 37 H -1" fill="none" stroke="url(#sSteelH)" stroke-width="2.4" stroke-linejoin="round"/>
        <g filter="url(#sGlow)"><path d="${L.bolt(4, -1.2, 33.2, -1.4, 36.2, 3, 0.6)}" stroke="#bff8ff" stroke-width="1.4" fill="none"/></g>
        <circle cx="-1.3" cy="34.8" r="2.4" fill="url(#sparkSym)"/>
      </g>`,
  };
}

function boltSym() {
  const hex = (r) => Array.from({ length: 6 }, (_, i) => L.polar(0, 0, r, i * 60 + 30)).map((p) => `${f2(p[0])} ${f2(p[1])}`).join(' L');
  let thread = '';
  for (let y = -16; y <= 22; y += 3.4) thread += `<path d="M-6.4 ${f2(y)} L 6.4 ${f2(y - 2)}" stroke="#2a2f36" stroke-width="1"/><path d="M-6.4 ${f2(y + 0.9)} L 6.4 ${f2(y - 1.1)}" stroke="#fff" stroke-opacity="0.5" stroke-width="0.6"/>`;
  return {
    defs: `${L.gradient('brass', [[0, '#fff0b0'], [0.35, '#e8b440'], [0.7, '#a0680e'], [1, '#e0aa3a']], { x1: 0, y1: 0, x2: 1, y2: 1 })}`,
    body: `
      ${shadow(24, 82)}
      <g transform="translate(40 47) rotate(-38)">
        <g filter="url(#sBev)"><rect x="-6.4" y="-18" width="12.8" height="46" rx="2" fill="url(#sSteelH)"/></g>
        ${thread}
        <g transform="translate(0 -24)"><g filter="url(#sBevBig)"><path d="M${hex(15)} Z" fill="url(#sSteelD)"/></g>
          <path d="M${hex(15)} Z" fill="none" stroke="#14171b" stroke-width="1"/><path d="M${hex(10)} Z" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="0.8"/></g>
        <g transform="translate(0 12)"><g filter="url(#sBevBig)"><path d="M${hex(12.5)} Z" fill="url(#brass)"/></g>
          <path d="M${hex(12.5)} Z" fill="none" stroke="#4a2c04" stroke-width="1"/>
          <circle r="6.2" fill="#1a1206"/><circle r="5.4" fill="url(#sSteelD)"/>
          ${[0, 1, 2].map((i) => `<path d="M-4.6 ${-2.6 + i * 2.4} L 4.6 ${-3.8 + i * 2.4}" stroke="#2a2f36" stroke-width="0.8"/>`).join('')}</g>
      </g>`,
  };
}

const DRAW = { BULL: bull, ENGINE: engine, FUEL: fuel, HELMET: helmet, TIRE: tire, WRENCH: wrench, PLUG: plug, BOLT: boltSym };

// ---------------------------------------------------------------------------------------------------------------------
// The power cell: an electric frame round the cell and a lightning badge

function powerCell() {
  // crackles that run along the frame (they never cross the symbol)
  const r = L.rng(17);
  const edge = (t) => {
    // a point on the frame's outline, t from 0 to 1 round it (clockwise from the top left)
    const per = 2 * (70 + 82);
    let d = t * per;
    if (d < 70) return [3 + d, 3];
    d -= 70;
    if (d < 82) return [73, 3 + d];
    d -= 82;
    if (d < 70) return [73 - d, 85];
    d -= 70;
    return [3, 85 - d];
  };
  let crackle = '';
  for (let i = 0; i < 9; i++) {
    const t = (i + r() * 0.5) / 9;
    const a = edge(t);
    const b = edge(t + 0.035 + r() * 0.03);
    crackle += `<path d="${L.bolt(30 + i, a[0], a[1], b[0], b[1], 4, 0.3)}"/>`;
  }
  return `
    <rect x="2.5" y="2.5" width="71" height="83" rx="11" fill="url(#cellTint)"/>
    <g filter="url(#cellGlow)"><rect x="3" y="3" width="70" height="82" rx="10.5" fill="none" stroke="#24c8ff" stroke-width="4.5" opacity="0.85"/></g>
    <rect x="3" y="3" width="70" height="82" rx="10.5" fill="none" stroke="#c8fbff" stroke-width="1.6"/>
    <g fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linejoin="round">${crackle}</g>
    <g transform="translate(63 13)">
      <circle r="10.5" fill="#062a4a" opacity="0.6" filter="url(#cellGlow)"/>
      <circle r="9" fill="url(#badge)" stroke="#e8ffff" stroke-width="1.3"/>
      <path d="${L.boltShape(-5, -7.2, 10, 14.4)}" fill="#ffffff" stroke="#0a4a8a" stroke-width="0.7" stroke-linejoin="round"/>
    </g>`;
}

const symDefs = `
  ${L.radial('cellTint', [[0.55, '#22c8ff', 0], [0.85, '#22c8ff', 0.18], [1, '#7ff6ff', 0.35]], { cx: 0.5, cy: 0.5, r: 0.62 })}
  ${L.radial('badge', [[0, '#bff8ff'], [0.5, '#22b8ff'], [1, '#0a4ac0']], { cx: 0.4, cy: 0.35, r: 0.7 })}
  ${L.radial('sparkSym', [[0, '#ffffff'], [0.45, '#bff8ff', 0.9], [1, '#22c8ff', 0]])}
  <filter id="cellGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4"/></filter>
  <filter id="symSoft" x="-20%" y="-100%" width="140%" height="300%"><feGaussianBlur stdDeviation="1.6"/></filter>
  ${L.grime('canGrime', { freq: '0.05 0.16', seed: 3, rust: 0.35, dirt: 0.25, dirtFreq: 0.12 })}
  ${L.grime('helmGrime', { freq: '0.05 0.15', seed: 9, rust: 0.3, dirt: 0.25, dirtFreq: 0.12 })}`;

function svgFor(name, powered) {
  const s = DRAW[name]();
  const [color, strength] = GLOW[name];
  return L.svg(
    W,
    H,
    `<ellipse cx="${CX}" cy="${CY}" rx="34" ry="38" fill="url(#back)" opacity="${strength}"/>
    ${s.body}
    ${powered ? powerCell() : ''}`,
    `${L.sharedDefs()}${symDefs}${s.defs}${L.radial('back', [[0, color, 0.9], [0.55, color, 0.35], [1, color, 0]])}`
  );
}

const NAMES = Object.keys(DRAW);
module.exports = NAMES.flatMap((name) =>
  [false, true].map((powered) => ({
    _id: `${name.toLowerCase()}${powered ? '-p' : ''}`,
    width: W,
    height: H,
    scale: 2.8,
    out: `assets/bullwheel/sym-${name.toLowerCase()}${powered ? '-p' : ''}.webp`,
    quality: 86,
    svg: () => svgFor(name, powered),
  }))
);
module.exports.svgFor = svgFor;
module.exports.NAMES = NAMES;
