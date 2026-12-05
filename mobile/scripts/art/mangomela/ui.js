// The machine of the cluster fruit slot (local units; the screen stacks these on a 412-wide machine):
//   bg          412 x 900  behind the whole screen: dusk violet at the top to dark maroon at the bottom, warm bokeh
//   frame       412 x 396  a carved mango-wood crate round the board (the screen puts its top at FRAME_Y), with an opening for the
//                          7 x 7 board at (24, 16, 364, 364); a painted toran of little flags on its top beam, brass studs, marigolds
//                          on the corners
//   board       364 x 364  the mela cloth inside the crate (maroon velvet with bandhani dots) and the 7 x 7 cells of 52
//   panel       412 x 162  the control deck: the WIN plate, the spin seat, the Balance plate
//   spin / spin-lit  100 x 100, btn / btn-on 56 x 56
//   buy         108 x 38   BUY FREE SPINS
//   fs-plaque   108 x 38   the free spins' counter (the screen writes "FREE SPINS 3/10")
//   meter       282 x 38   the Mela Meter: its name and four lamp sockets (the screen writes x1 x2 x3 x5 and lights one)
//   lamp-on     50 x 34    a lit lamp, laid over a socket (its glow spills 4 units round it)
//   hit         60 x 60    the glowing ring round a fruit of a winning cluster (laid 4 units round the 52 cell)
//   splash      64 x 64    a burst of juice where a winning fruit bursts
//   fs-banner   360 x 150  FREE SPINS, for the start and the end of the free spins (the screen writes the numbers)
const L = require('./_lib');
const { f2 } = L;

const OPEN = { x: 24, y: 16, w: 364, h: 364 };
const CELL = 52;

const piece = (id, w, h, body, defs = '', { scale = 2.5, quality = 86, fonts = [] } = {}) => ({
  _id: id,
  width: w,
  height: h,
  scale,
  out: `assets/mangomela/${id}.webp`,
  quality,
  svg: () => L.svg(w, h, body(), (fonts.length ? L.fontFaces(fonts) : '') + L.goldDefs() + L.fruitDefs() + defs),
});

/** Wood grain: thin wavy lines across a box. */
function grain(seed, x, y, w, h, n, color = '#2a0e02', opacity = 0.32) {
  const r = L.rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const yy = y + r() * h;
    const a = (r() - 0.5) * 3;
    d += `M${x} ${f2(yy)} C ${f2(x + w * 0.3)} ${f2(yy + a)}, ${f2(x + w * 0.6)} ${f2(yy - a)}, ${x + w} ${f2(yy + a * 0.5)} `;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="0.7" opacity="${opacity}"/>`;
}
/** Vertical grain (for the crate's posts). */
function grainV(seed, x, y, w, h, n, color = '#2a0e02', opacity = 0.32) {
  const r = L.rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const xx = x + r() * w;
    const a = (r() - 0.5) * 2.4;
    d += `M${f2(xx)} ${y} C ${f2(xx + a)} ${f2(y + h * 0.3)}, ${f2(xx - a)} ${f2(y + h * 0.6)}, ${f2(xx + a * 0.5)} ${y + h} `;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="0.7" opacity="${opacity}"/>`;
}
const woodDefs = () =>
  L.gradient('mmWood', [[0, '#b0702e'], [0.45, '#7a3e14'], [1, '#4a2008']]) +
  L.gradient('mmWoodV', [[0, '#4a2008'], [0.5, '#93531e'], [1, '#4a2008']], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
  L.gradient('mmPlate', [[0, '#1c0612'], [1, '#3a0c22']]);
const stud = (x, y, r = 2.4) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="url(#gGold)" filter="url(#gBev)"/>`;

/** A marigold (genda phool): a ball of ruffled petals, orange or yellow. */
function marigold(x, y, r, yellow, seed) {
  const rr = L.rng(seed);
  const [light, mid, dark] = yellow ? ['#fff27a', '#ffc81a', '#c87a04'] : ['#ffc04a', '#ff7a0a', '#b33a00'];
  let petals = '';
  for (let ring = 0; ring < 3; ring++) {
    const n = 9 + ring * 3;
    const rad = r * (1 - ring * 0.3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rr() * 0.4;
      const px = x + Math.sin(a) * rad * 0.62, py = y - Math.cos(a) * rad * 0.62;
      petals += `<ellipse cx="${f2(px)}" cy="${f2(py)}" rx="${f2(rad * 0.42)}" ry="${f2(rad * 0.3)}" fill="${ring === 2 ? light : ring === 1 ? mid : dark}" transform="rotate(${f2((a * 180) / Math.PI)} ${f2(px)} ${f2(py)})"/>`;
    }
  }
  return `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${dark}"/>${petals}<circle cx="${f2(x - r * 0.25)}" cy="${f2(y - r * 0.3)}" r="${f2(r * 0.28)}" fill="#fff8c0" opacity="0.55"/>`;
}

/** A toran: little triangular flags on a cord from x1 to x2 at y, in turn saffron, pink, green, yellow. */
function toran(x1, x2, y, size, sag = 0) {
  const colors = [['#ffb02a', '#e06a00'], ['#ff5aa8', '#b8146a'], ['#38c25a', '#127a2e'], ['#ffe04a', '#d89a00']];
  const n = Math.floor((x2 - x1) / (size * 1.15));
  const step = (x2 - x1) / n;
  let out = `<path d="M${x1} ${y} Q ${f2((x1 + x2) / 2)} ${f2(y + sag * 2)} ${x2} ${y}" stroke="#3a1404" stroke-width="0.9" fill="none"/>`;
  for (let i = 0; i < n; i++) {
    const cx = x1 + step * (i + 0.5);
    const t = (cx - x1) / (x2 - x1);
    const yy = y + 4 * sag * t * (1 - t);
    const [c1, c2] = colors[i % colors.length];
    out += `<path d="M${f2(cx - size / 2)} ${f2(yy)} L ${f2(cx + size / 2)} ${f2(yy)} L ${f2(cx)} ${f2(yy + size * 0.95)} Z" fill="${c1}" stroke="${c2}" stroke-width="0.6"/>`;
    out += `<path d="M${f2(cx - size / 4)} ${f2(yy + 1)} L ${f2(cx)} ${f2(yy + size * 0.55)}" stroke="#fff" stroke-width="0.6" opacity="0.5"/>`;
  }
  return out;
}

const bg = piece(
  'bg',
  412,
  900,
  () => {
    const r = L.rng(5);
    let bokeh = '';
    for (let i = 0; i < 40; i++) {
      const c = ['#ffd27a', '#ff9a4a', '#ff6aa0', '#fff0c0'][Math.floor(r() * 4)];
      bokeh += `<circle cx="${f2(r() * 412)}" cy="${f2(r() * 900)}" r="${f2(3 + r() * 12)}" fill="${c}" opacity="${f2(0.06 + r() * 0.16)}"/>`;
    }
    return `<rect width="412" height="900" fill="url(#bgSky)"/><g filter="url(#mmSoft2)">${bokeh}</g><rect width="412" height="900" fill="url(#bgShade)"/>`;
  },
  L.gradient('bgSky', [[0, '#1a0838'], [0.3, '#3a0c38'], [0.62, '#2a0814'], [1, '#120404']]) + L.radial('bgShade', [[0.5, '#000', 0], [1, '#000', 0.5]], { cx: 0.5, cy: 0.5, r: 0.75 }),
  { scale: 1.5, quality: 78 }
);

const frame = piece(
  'frame',
  412,
  396,
  () => {
    const O = OPEN;
    const hole = `M${O.x} ${O.y} h ${O.w} v ${O.h} h ${-O.w} Z`;
    let studs = '';
    for (let i = 0; i < 6; i++) {
      const y = O.y + 30 + i * 62;
      studs += stud(8, y) + stud(404, y) + stud(18, y + 31, 1.8) + stud(394, y + 31, 1.8);
    }
    for (let i = 0; i < 14; i++) studs += stud(36 + i * 26, 388, 1.9);
    return `
  <path d="M0 0 H412 V396 H0 Z ${hole}" fill-rule="evenodd" fill="url(#mmWood)"/>
  <g clip-path="url(#woodOnly)">${grain(3, 0, 0, 412, 396, 70)}${grain(4, 0, 0, 412, 396, 34, '#e0a060', 0.14)}</g>
  <rect x="0" y="${O.y}" width="${O.x}" height="${O.h}" fill="url(#mmWoodV)"/><rect x="${O.x + O.w}" y="${O.y}" width="${412 - O.x - O.w}" height="${O.h}" fill="url(#mmWoodV)"/>
  <g clip-path="url(#postsOnly)">${grainV(7, 0, O.y, 412, O.h, 46)}</g>
  <rect x="0.6" y="0.6" width="410.8" height="394.8" rx="6" fill="none" stroke="#1e0802" stroke-width="1.2"/>
  <rect x="0" y="0" width="412" height="${O.y}" fill="#5a1a06" opacity="0.35"/>
  ${toran(6, 406, 2.4, 9.5, 0.6)}
  <g filter="url(#gBev)" fill="none" stroke="url(#gGoldD)">
    <rect x="${O.x - 3}" y="${O.y - 3}" width="${O.w + 6}" height="${O.h + 6}" rx="5" stroke-width="6"/>
  </g>
  <rect x="${O.x - 6.5}" y="${O.y - 6.5}" width="${O.w + 13}" height="${O.h + 13}" rx="8" fill="none" stroke="#1a0602" stroke-width="1.2"/>
  <rect x="${O.x - 0.2}" y="${O.y - 0.2}" width="${O.w + 0.4}" height="${O.h + 0.4}" rx="3" fill="none" stroke="#2a0a02" stroke-width="1"/>
  <rect x="${O.x}" y="${O.y}" width="${O.w}" height="10" fill="url(#shadeTop)"/>
  <rect x="${O.x}" y="${O.y + O.h - 8}" width="${O.w}" height="8" fill="url(#shadeBottom)"/>
  ${studs}
  ${[[12, 9], [400, 9], [12, 387], [400, 387]].map(([x, y], i) => `<g filter="url(#mmDrop)">${marigold(x, y, 9.5, i % 2 === 1, 40 + i * 7)}</g>`).join('')}`;
  },
  `${woodDefs()}
  <clipPath id="woodOnly"><path d="M0 0 H412 V396 H0 Z M${OPEN.x} ${OPEN.y} h ${OPEN.w} v ${OPEN.h} h ${-OPEN.w} Z" clip-rule="evenodd"/></clipPath>
  <clipPath id="postsOnly"><rect x="0" y="${OPEN.y}" width="${OPEN.x}" height="${OPEN.h}"/><rect x="${OPEN.x + OPEN.w}" y="${OPEN.y}" width="${412 - OPEN.x - OPEN.w}" height="${OPEN.h}"/></clipPath>
  ${L.gradient('shadeTop', [[0, '#000', 0.5], [1, '#000', 0]])}${L.gradient('shadeBottom', [[0, '#000', 0], [1, '#000', 0.4]])}`,
  { quality: 84 }
);

const board = piece(
  'board',
  OPEN.w,
  OPEN.h,
  () => {
    // bandhani: rings of small dots round a centre, in a repeating diamond lattice
    let dots = '';
    for (let gy = -1; gy < 9; gy++) {
      for (let gx = -1; gx < 9; gx++) {
        const cx = gx * 46 + (gy % 2 ? 23 : 0), cy = gy * 40 + 20;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          dots += `<circle cx="${f2(cx + Math.sin(a) * 7)}" cy="${f2(cy - Math.cos(a) * 7)}" r="1.15" fill="#ffd1e8"/>`;
        }
        dots += `<circle cx="${f2(cx)}" cy="${f2(cy)}" r="1.7" fill="#ffe27a"/>`;
      }
    }
    let cells = '';
    for (let c = 0; c < 7; c++) for (let r = 0; r < 7; r++) cells += `<rect x="${c * CELL + 2.5}" y="${r * CELL + 2.5}" width="${CELL - 5}" height="${CELL - 5}" rx="9" fill="url(#cellFill)" stroke="#ffb0d8" stroke-opacity="0.16" stroke-width="0.8"/>`;
    return `<rect width="${OPEN.w}" height="${OPEN.h}" fill="url(#velvet)"/>
      <g opacity="0.2">${dots}</g>
      ${cells}
      <rect width="${OPEN.w}" height="${OPEN.h}" fill="url(#vignette)"/>`;
  },
  L.radial('velvet', [[0, '#7a1240'], [0.6, '#4e0828'], [1, '#2a0314']], { cx: 0.5, cy: 0.45, r: 0.75 }) +
    L.radial('cellFill', [[0, '#ffffff', 0.1], [1, '#ffffff', 0.02]], { cx: 0.5, cy: 0.35, r: 0.7 }) +
    L.radial('vignette', [[0.55, '#000', 0], [1, '#000', 0.4]], { cx: 0.5, cy: 0.5, r: 0.72 }),
  { quality: 82 }
);

const panel = piece(
  'panel',
  412,
  162,
  () => `
  <rect width="412" height="162" fill="url(#mmWood)"/>
  ${grain(8, 0, 0, 412, 162, 44)}${grain(9, 0, 0, 412, 162, 20, '#e0a060', 0.12)}
  <rect x="0" y="0" width="412" height="5" fill="url(#gGold)" filter="url(#gBev)"/>
  ${toran(4, 408, 5.5, 8, 0.4)}
  <rect x="96" y="16" width="220" height="28" rx="14" fill="url(#mmPlate)"/>
  <rect x="96" y="16" width="220" height="28" rx="14" fill="none" stroke="url(#gGoldD)" stroke-width="2" filter="url(#gBev)"/>
  <rect x="106" y="130" width="200" height="26" rx="13" fill="url(#mmPlate)"/>
  <rect x="106" y="130" width="200" height="26" rx="13" fill="none" stroke="url(#gGoldD)" stroke-width="1.6" filter="url(#gBev)"/>
  <circle cx="206" cy="84" r="48" fill="url(#seat)"/>
  <circle cx="206" cy="84" r="48" fill="none" stroke="url(#gGoldD)" stroke-width="2.6" filter="url(#gBev)"/>
  ${[24, 388].map((x) => stud(x, 30) + stud(x, 140)).join('')}`,
  `${woodDefs()}${L.radial('seat', [[0.7, '#3a0c22'], [1, '#12030a']])}`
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
      ${Array.from({ length: 20 }, (_, i) => `<circle cx="${f2(50 + Math.sin((i * Math.PI) / 10) * 41.5)}" cy="${f2(50 - Math.cos((i * Math.PI) / 10) * 41.5)}" r="1.7" fill="${i % 2 ? '#ff5aa8' : '#38c25a'}"/>`).join('')}</g>
    <circle cx="50" cy="50" r="36.5" fill="url(#${lit ? 'faceLit' : 'face'})"/>
    <circle cx="50" cy="50" r="36.5" fill="none" stroke="#5a1a00" stroke-width="1.4"/>
    <g filter="url(#gBev)">${arrow(50, 50, 22, 7.5)}</g>
    <path d="M44 41 L 60 50 L 44 59 Z" fill="url(#arrowW)" stroke="#a84a00" stroke-width="0.8" stroke-linejoin="round"/>
    <ellipse cx="40" cy="30" rx="16" ry="7" fill="#fff" opacity="${lit ? 0.4 : 0.26}" transform="rotate(-25 40 30)"/>
  </g>`,
    `${L.radial('face', [[0, '#ffd23a'], [0.55, '#ff8a0a'], [1, '#c43a00']], { cx: 0.42, cy: 0.36, r: 0.72 })}
  ${L.radial('faceLit', [[0, '#fff3a0'], [0.55, '#ffb020'], [1, '#e85a00']], { cx: 0.42, cy: 0.36, r: 0.72 })}
  ${L.gradient('arrowW', [[0, '#ffffff'], [0.5, '#fff6d8'], [1, '#ffe0a0']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
  ${L.radial('halo', [[0.6, '#ffc040', 0.8], [1, '#ffc040', 0]])}`,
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
    <circle cx="28" cy="28" r="21" fill="none" stroke="#0a2a0e" stroke-width="1.2"/>
    <ellipse cx="22" cy="17" rx="10" ry="4.5" fill="#fff" opacity="0.2" transform="rotate(-25 22 17)"/>
  </g>`,
    `${L.radial('body', [[0, '#3aa050'], [0.75, '#14602a'], [1, '#063a14']], { cx: 0.45, cy: 0.38, r: 0.75 })}
  ${L.radial('lit', [[0, '#fff27a'], [0.6, '#ffb020'], [1, '#c86a00']], { cx: 0.45, cy: 0.38, r: 0.75 })}`,
    { scale: 3, quality: 90 }
  );

/** BUY FREE SPINS: a festive board, BUY big over FREE SPINS, on a magenta band with gold edges. */
const buy = piece(
  'buy',
  108,
  38,
  () => `<g filter="url(#gDrop)">
    <rect x="2" y="2" width="104" height="34" rx="9" fill="url(#gGoldD)" filter="url(#gBev)"/>
    <rect x="5" y="5" width="98" height="28" rx="7" fill="url(#band)"/>
    <rect x="5" y="5" width="98" height="13" rx="7" fill="#fff" opacity="0.14"/>
    <text x="54" y="18" text-anchor="middle" font-family="Lilita One" font-size="13" letter-spacing="1.2" fill="url(#txt)" stroke="#4a0022" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round">BUY</text>
    <text x="54" y="29.5" text-anchor="middle" font-family="Lilita One" font-size="10" letter-spacing="0.6" fill="#fff6e0" stroke="#4a0022" stroke-width="2" paint-order="stroke" stroke-linejoin="round">FREE SPINS</text>
    ${stud(10, 19, 1.6)}${stud(98, 19, 1.6)}
  </g>`,
  `${L.gradient('band', [[0, '#ff4aa0'], [0.5, '#d0186e'], [1, '#7a0638']])}${L.gradient('txt', [[0, '#fffbe6'], [0.45, '#ffe07a'], [1, '#f0a820']])}`,
  { scale: 3, quality: 90, fonts: ['Lilita One'] }
);

/** The free spins' counter (the screen writes FREE SPINS and the count on it). */
const fsPlaque = piece(
  'fs-plaque',
  108,
  38,
  () => `<g filter="url(#gDrop)">
    <rect x="2" y="2" width="104" height="34" rx="9" fill="url(#gGoldD)" filter="url(#gBev)"/>
    <rect x="5" y="5" width="98" height="28" rx="7" fill="url(#green)"/>
    <rect x="5" y="5" width="98" height="13" rx="7" fill="#fff" opacity="0.12"/>
  </g>`,
  `${L.gradient('green', [[0, '#2fb04a'], [0.5, '#127a2e'], [1, '#063a14']])}`,
  { scale: 3, quality: 90 }
);

/** The Mela Meter: MELA METER on the left, four sockets for the steps (local x of socket i: 96 + 46 i, 42 wide, y 6 to 32). */
const meter = piece(
  'meter',
  282,
  38,
  () => `<g filter="url(#gDrop)">
    <rect x="2" y="2" width="278" height="34" rx="10" fill="url(#gGoldD)" filter="url(#gBev)"/>
    <rect x="5" y="5" width="272" height="28" rx="8" fill="url(#mmPlate)"/>
    <text x="48" y="17" text-anchor="middle" font-family="Lilita One" font-size="10.5" letter-spacing="1.6" fill="url(#txtM)" stroke="#2a0010" stroke-width="2" paint-order="stroke">MELA</text>
    <text x="48" y="29" text-anchor="middle" font-family="Lilita One" font-size="10.5" letter-spacing="1.6" fill="url(#txtM)" stroke="#2a0010" stroke-width="2" paint-order="stroke">METER</text>
    ${[0, 1, 2, 3].map((i) => `<rect x="${96 + i * 46}" y="6" width="42" height="26" rx="7" fill="url(#socket)" stroke="#000" stroke-opacity="0.5" stroke-width="1"/><rect x="${96.6 + i * 46}" y="6.6" width="40.8" height="24.8" rx="6.5" fill="none" stroke="#ffd060" stroke-opacity="0.35" stroke-width="0.7"/>`).join('')}
    ${[0, 1, 2].map((i) => `<path d="M${139.5 + i * 46} 17 l 3 2 l -3 2" fill="none" stroke="#ffd060" stroke-opacity="0.7" stroke-width="1.1"/>`).join('')}
  </g>`,
  `${woodDefs()}${L.gradient('socket', [[0, '#0a0206'], [1, '#2a0818']])}${L.gradient('txtM', [[0, '#fff4c0'], [0.5, '#ffc83a'], [1, '#ff8a0a']])}`,
  { scale: 3, quality: 90, fonts: ['Lilita One'] }
);

const lampOn = piece(
  'lamp-on',
  50,
  34,
  () => `<rect x="0" y="0" width="50" height="34" rx="12" fill="url(#lampHalo)"/>
    <rect x="4" y="4" width="42" height="26" rx="7" fill="url(#lamp)"/>
    <rect x="4" y="4" width="42" height="26" rx="7" fill="none" stroke="#fff6c0" stroke-width="1"/>
    <rect x="7" y="6" width="36" height="9" rx="4.5" fill="#fff" opacity="0.35"/>`,
  `${L.radial('lampHalo', [[0.55, '#ffb020', 0.85], [1, '#ffb020', 0]], { r: 0.6 })}${L.radial('lamp', [[0, '#fff8c0'], [0.5, '#ffc21e'], [1, '#e86a00']], { cx: 0.5, cy: 0.35, r: 0.8 })}`,
  { scale: 3, quality: 90 }
);

/** The ring round a fruit of a winning cluster: gold, with a warm glow inside and out. */
const hit = piece(
  'hit',
  60,
  60,
  () => `<rect x="1" y="1" width="58" height="58" rx="14" fill="url(#hitGlow)"/>
    <rect x="5" y="5" width="50" height="50" rx="11" fill="url(#hitIn)"/>
    <rect x="5" y="5" width="50" height="50" rx="11" fill="none" stroke="url(#gGold)" stroke-width="2.6" filter="url(#gBev)"/>
    <rect x="6.4" y="6.4" width="47.2" height="47.2" rx="10" fill="none" stroke="#fff6c0" stroke-width="0.8" opacity="0.8"/>`,
  `${L.radial('hitGlow', [[0.62, '#ffc83a', 0.9], [1, '#ff8a0a', 0]], { r: 0.62 })}${L.radial('hitIn', [[0, '#fff0a0', 0.05], [1, '#ffc83a', 0.32]], { r: 0.7 })}`,
  { scale: 3, quality: 88 }
);

/** A burst of juice: a bright splash and drops flying out, golden yellow with a little pink. */
const splash = piece(
  'splash',
  64,
  64,
  () => {
    const r = L.rng(17);
    let drops = '';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + r() * 0.3;
      const d = 18 + r() * 11;
      const s = 2 + r() * 2.4;
      const x = 32 + Math.sin(a) * d, y = 32 - Math.cos(a) * d;
      drops += `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(s * 0.7)}" ry="${f2(s * 1.25)}" fill="${i % 4 === 3 ? '#ff7ab8' : '#ffd23a'}" transform="rotate(${f2((a * 180) / Math.PI)} ${f2(x)} ${f2(y)})"/>`;
      drops += `<circle cx="${f2(x - Math.sin(a) * 0.6)}" cy="${f2(y - Math.cos(a) * 0.6 - 0.5)}" r="${f2(s * 0.3)}" fill="#fff" opacity="0.8"/>`;
    }
    let spikes = '';
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const tip = [32 + Math.sin(a) * 20, 32 - Math.cos(a) * 20];
      const l = [32 + Math.sin(a - 0.28) * 9, 32 - Math.cos(a - 0.28) * 9];
      const rr = [32 + Math.sin(a + 0.28) * 9, 32 - Math.cos(a + 0.28) * 9];
      spikes += `M${f2(l[0])} ${f2(l[1])} L ${f2(tip[0])} ${f2(tip[1])} L ${f2(rr[0])} ${f2(rr[1])} Z `;
    }
    return `<circle cx="32" cy="32" r="30" fill="url(#spGlow)"/>
      <path d="${spikes}" fill="url(#spCore)"/>
      <circle cx="32" cy="32" r="11" fill="url(#spCore)"/>
      ${drops}
      <circle cx="29" cy="29" r="4" fill="#fff" opacity="0.9"/>`;
  },
  `${L.radial('spGlow', [[0, '#fff6b0', 0.9], [0.45, '#ffb020', 0.45], [1, '#ff7a0a', 0]])}${L.radial('spCore', [[0, '#ffffff'], [0.45, '#fff07a'], [1, '#ffa412']])}`,
  { scale: 3, quality: 88 }
);

/** FREE SPINS on a saffron ribbon over a dark plate, a mango-leaf spray and marigolds at its ends (the screen writes the count or the total under it). */
const fsBanner = {
  _id: 'fs-banner',
  width: 360,
  height: 150,
  scale: 2.5,
  out: 'assets/mangomela/fs-banner.webp',
  quality: 90,
  svg: null,
};
fsBanner.svg = () => {
  const lf = [L.leaf('bl1', 26, 44, 200, 26, 10), L.leaf('bl2', 334, 44, -20, 26, 10), L.leaf('bl3', 30, 30, 230, 22, 9), L.leaf('bl4', 330, 30, -50, 22, 9)];
  const body = `<g filter="url(#gDropBig)">
    <rect x="20" y="40" width="320" height="104" rx="22" fill="url(#plate)" opacity="0.95"/>
    <rect x="20" y="40" width="320" height="104" rx="22" fill="none" stroke="url(#gGoldD)" stroke-width="3" filter="url(#gBev)"/>
    ${lf.map((l) => l.body).join('')}
    <g filter="url(#gBevSoft)"><path d="M6 20 L 354 20 L 342 42 L 354 64 L 6 64 L 18 42 Z" fill="url(#ribbon)"/></g>
    <path d="M6 22.5 H354 M6 61.5 H354" stroke="#fff2a0" stroke-width="1.4"/>
    <text x="180" y="54" text-anchor="middle" font-family="Lilita One" font-size="32" letter-spacing="3" fill="url(#txt)" stroke="#5a0a00" stroke-width="3.6" paint-order="stroke" stroke-linejoin="round">FREE SPINS</text>
    ${marigold(24, 42, 11, false, 71)}${marigold(336, 42, 11, true, 72)}
  </g>`;
  const defs =
    L.fontFaces(['Lilita One']) +
    L.goldDefs() +
    L.fruitDefs() +
    lf.map((l) => l.defs).join('') +
    L.gradient('plate', [[0, '#4a0a2a'], [1, '#14020c']]) +
    L.gradient('ribbon', [[0, '#ffd23a'], [0.5, '#ff8a0a'], [1, '#c43a00']]) +
    L.gradient('txt', [[0, '#ffffff'], [0.5, '#fff6d0'], [1, '#ffe08a']]);
  return L.svg(360, 150, body, defs);
};

module.exports = [bg, frame, board, panel, spin(false), spin(true), small(false), small(true), buy, fsPlaque, meter, lampOn, hit, splash, fsBanner];
module.exports.OPEN = OPEN;
module.exports.CELL = CELL;
