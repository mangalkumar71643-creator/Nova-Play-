// The symbols of the cluster fruit slot (64 x 64 units each, the size of a cell): seven fruits of an Indian fruit fair, lowest
// paying first (jamun, guava, banana, coconut, dragon fruit, pomegranate, mango), glossy, with a dark outline so each reads
// at a glance on the board, and the golden BASKET (the scatter) full of fruit with a BONUS ribbon. Transparent outside the art.
const L = require('./_lib');
const { f2, smooth } = L;

const W = 64;
const H = 64;

const piece = (id, build) => ({
  _id: id,
  width: W,
  height: H,
  scale: 3,
  out: `assets/mangomela/sym-${id}.webp`,
  quality: 90,
  svg: () => {
    const g = build();
    return L.svg(W, H, g.body, L.fruitDefs() + L.goldDefs() + g.defs);
  },
});

const OUT = '#2a0a02';

/** A shape filled by a radial gradient lit from the upper left, with a rim shade and an outline. */
function body(id, d, stops, { cx = 0.36, cy = 0.3, r = 0.78, rim = '#000', rimOpacity = 0.35, outline = OUT, width = 1.5 } = {}) {
  return {
    defs: `${L.radial(`${id}F`, stops, { cx, cy, r })}
      ${L.radial(`${id}R`, [[0, rim, 0], [0.72, rim, 0], [1, rim, rimOpacity]], { cx: 0.42, cy: 0.38, r: 0.72 })}`,
    body: `<path d="${d}" fill="url(#${id}F)"/><path d="${d}" fill="url(#${id}R)"/><path d="${d}" fill="none" stroke="${outline}" stroke-width="${width}" stroke-opacity="0.75" stroke-linejoin="round"/>`,
  };
}

/** Points of a closed outline around (cx, cy): radius r(angle) sampled `n` times (angle 0 = up, clockwise). */
function around(cx, cy, n, r) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r(a);
    pts.push([cx + Math.sin(a) * rr, cy - Math.cos(a) * rr]);
  }
  return pts;
}

// ---------------------------------------------------------------------------------------------------------------------
// Jamun: three dusky purple berries on a twig with two leaves.

function jamun() {
  const berries = [
    [22, 40, 11.2, 14, -14],
    [42, 40, 11.2, 14, 14],
    [32, 30, 11.6, 14.4, 0],
  ];
  const lf1 = L.leaf('jaL1', 31, 13, -152, 21, 10);
  const lf2 = L.leaf('jaL2', 33, 13, -26, 20, 9.5);
  let defs = lf1.defs + lf2.defs + L.radial('jaF', [[0, '#c9a0ee'], [0.22, '#7d3ab0'], [0.62, '#3f0f62'], [1, '#1c0430']], { cx: 0.34, cy: 0.28, r: 0.8 });
  defs += L.radial('jaBloom', [[0, '#e8dcff', 0], [0.7, '#e8dcff', 0], [1, '#e8dcff', 0.32]], { cx: 0.5, cy: 0.5, r: 0.6 });
  let out = '';
  for (const [x, y, rx, ry, rot] of berries) {
    const tr = `rotate(${rot} ${x} ${y})`;
    out += `<g transform="${tr}">
      <ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#jaF)" stroke="${OUT}" stroke-width="1.4" stroke-opacity="0.8"/>
      <ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#jaBloom)"/>
      <ellipse cx="${x}" cy="${f2(y + ry - 1.6)}" rx="2.2" ry="1.3" fill="#2a0a20" opacity="0.7"/>
      ${L.shine(x - rx * 0.38, y - ry * 0.42, rx * 0.36, ry * 0.26, -30, 0.9)}
    </g>`;
  }
  return {
    defs,
    body: `<g filter="url(#mmDrop)">
      <path d="M32 6 C 33 10 33 13 32 17 M32 15 C 27 18 24 22 22 26 M32 15 C 37 18 40 22 42 26" stroke="#5a3214" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      ${lf1.body}${lf2.body}${out}
    </g>`,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Guava: a whole green guava and a half showing its pink flesh and seeds.

function guava() {
  const whole = smooth(around(26, 31, 14, (a) => 20 + 2.2 * Math.cos(a) - 1.2 * Math.cos(2 * a)), true);
  const w = body('guW', whole, [[0, '#f4ffc2'], [0.25, '#c9ec6a'], [0.6, '#79b434'], [1, '#2e6414']]);
  const r = L.rng(9);
  let dots = '';
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 17;
    dots += `<circle cx="${f2(26 + Math.sin(a) * d)}" cy="${f2(31 - Math.cos(a) * d)}" r="${f2(0.35 + r() * 0.45)}" fill="#3d5a12" opacity="0.45"/>`;
  }
  // the half: a slightly squashed disc, rind, pink flesh, a ring of cream seeds
  const hx = 42, hy = 44;
  let seeds = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    seeds += `<ellipse cx="${f2(hx + Math.sin(a) * 6.2)}" cy="${f2(hy - Math.cos(a) * 5.6)}" rx="1" ry="1.35" fill="#fff3d0" stroke="#c8865a" stroke-width="0.35" transform="rotate(${f2((a * 180) / Math.PI)} ${f2(hx + Math.sin(a) * 6.2)} ${f2(hy - Math.cos(a) * 5.6)})"/>`;
  }
  const lf = L.leaf('guL', 22, 12, -128, 18, 9);
  return {
    defs: w.defs + lf.defs + L.radial('guFlesh', [[0, '#ffd6dc'], [0.45, '#ff8fa3'], [1, '#f05074']], { cx: 0.45, cy: 0.42, r: 0.6 }) + L.radial('guRind', [[0, '#c9ec6a'], [0.8, '#6aa62a'], [1, '#2e6414']]),
    body: `<g filter="url(#mmDrop)">
      <path d="M26 12 C 25 9 24 7 23 6" stroke="#5a3214" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${lf.body}
      ${w.body}${dots}
      <path d="M23 50.5 l1.6 -1.6 l1.6 1.6 l1.6 -1.6 l1.6 1.6" stroke="#3d5a12" stroke-width="1" fill="none"/>
      ${L.shine(18, 21, 6.5, 4, -35, 0.85)}
      <ellipse cx="${hx}" cy="${hy}" rx="15" ry="13.6" fill="url(#guRind)" stroke="${OUT}" stroke-width="1.4" stroke-opacity="0.8"/>
      <ellipse cx="${hx}" cy="${hy}" rx="12.6" ry="11.4" fill="#fff6e6"/>
      <ellipse cx="${hx}" cy="${hy}" rx="11.6" ry="10.4" fill="url(#guFlesh)"/>
      <ellipse cx="${hx}" cy="${hy}" rx="4.4" ry="3.9" fill="#ffc0c8" opacity="0.8"/>
      ${seeds}
      ${L.shine(hx - 6, hy - 6, 4, 2.2, -30, 0.7)}
    </g>`,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Banana: a bunch of three ripe bananas joined at the stalk.

function banana() {
  // one banana: a quadratic centre line from the stalk P0 through P1 to the tip P2, `w` thick in the middle, tapering
  const one = (P0, P1, P2, w) => {
    const pt = (t) => [(1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0], (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1]];
    const nrm = (t) => {
      const dx = 2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]);
      const dy = 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
      const l = Math.hypot(dx, dy);
      return [-dy / l, dx / l];
    };
    const side = [], other = [], mid = [];
    const N = 12;
    for (let i = 0; i <= N; i++) {
      const t = 0.04 + (i / N) * 0.92;
      const [x, y] = pt(t);
      const [nx, ny] = nrm(t);
      const half = (w / 2) * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.55) + 0.9;
      side.push([x + nx * half, y + ny * half]);
      other.push([x - nx * half * 0.92, y - ny * half * 0.92]);
      mid.push([x + nx * half * 0.18, y + ny * half * 0.18]);
    }
    const d = smooth([...side, ...other.reverse()], true, 0.5);
    const ridge = smooth(mid, false, 0.5);
    const shineLine = smooth(side.slice(2, 10).map(([x, y], i) => { const [mx, my] = mid[i + 2]; return [x * 0.55 + mx * 0.45, y * 0.55 + my * 0.45]; }), false, 0.5);
    const tip = pt(0.97);
    return { d, ridge, shineLine, tip };
  };
  const bananas = [
    one([16, 15], [28, 50], [56, 26], 12.5),
    one([15, 16], [22, 56], [52, 40], 12.5),
    one([14, 16], [14, 60], [40, 54], 12.5),
  ];
  let bunch = '';
  const defs = L.gradient('baF', [[0, '#fff8b0'], [0.3, '#ffe63c'], [0.7, '#f5be0c'], [1, '#b8780a']], { x1: 0, y1: 0, x2: 0.3, y2: 1 });
  for (const bn of bananas) {
    bunch += `<path d="${bn.d}" fill="url(#baF)"/>
      <path d="${bn.ridge}" stroke="#c98a0a" stroke-width="0.9" fill="none" opacity="0.75"/>
      <path d="${bn.shineLine}" stroke="#fffbe0" stroke-width="1.8" fill="none" opacity="0.7" stroke-linecap="round"/>
      <path d="${bn.d}" fill="none" stroke="${OUT}" stroke-width="1.4" stroke-opacity="0.78" stroke-linejoin="round"/>
      <circle cx="${f2(bn.tip[0])}" cy="${f2(bn.tip[1])}" r="1.9" fill="#3a2008"/>`;
  }
  return {
    defs,
    body: `<g filter="url(#mmDrop)">
      ${bunch}
      <path d="M10 13 C 12 9 16 8 20 10 L 19 18 C 16 18 13 17 11 17 Z" fill="#7aa830" stroke="${OUT}" stroke-width="1.2" stroke-opacity="0.75"/>
      <path d="M11 9 L 8 4.5 L 12.5 3 L 15 8.6 Z" fill="#5a3a14" stroke="${OUT}" stroke-width="1.1" stroke-opacity="0.75"/>
    </g>`,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Coconut: a hairy brown coconut behind, a cracked half in front showing its white meat.

function coconut() {
  const back = smooth(around(28, 28, 14, (a) => 19 + 1.5 * Math.cos(2 * a + 0.6)), true);
  const b = body('coB', back, [[0, '#c89060'], [0.3, '#93582c'], [0.75, '#5c2e10'], [1, '#2e1404']]);
  const r = L.rng(21);
  let fibres = '';
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 17.5;
    const x = 28 + Math.sin(a) * d, y = 28 - Math.cos(a) * d;
    const ang = a + Math.PI / 2 + (r() - 0.5) * 0.8, len = 2.2 + r() * 2.6;
    fibres += `M${f2(x)} ${f2(y)} l${f2(Math.cos(ang) * len)} ${f2(Math.sin(ang) * len)} `;
  }
  // the half shell: a bowl seen from the front at an angle
  const hx = 40, hy = 44;
  return {
    defs: b.defs + L.radial('coMeat', [[0, '#ffffff'], [0.7, '#fbf3e4'], [1, '#e8d6bc']], { cx: 0.42, cy: 0.38, r: 0.65 }) + L.radial('coShell', [[0, '#a56a3a'], [0.6, '#6a3816'], [1, '#2e1404']], { cx: 0.4, cy: 0.2, r: 0.9 }) + L.radial('coWater', [[0, '#fffdf6'], [1, '#efe3cc']]),
    body: `<g filter="url(#mmDrop)">
      ${b.body}
      <path d="${fibres}" stroke="#2e1404" stroke-width="0.6" opacity="0.5" fill="none" stroke-linecap="round"/>
      <path d="${fibres}" stroke="#d8a070" stroke-width="0.4" opacity="0.35" fill="none" transform="translate(0.5 0.5)" stroke-linecap="round"/>
      <circle cx="22" cy="19" r="1.6" fill="#2a1004"/><circle cx="27" cy="17" r="1.6" fill="#2a1004"/><circle cx="24.5" cy="22.5" r="1.6" fill="#2a1004"/>
      ${L.shine(20, 16, 5, 3, -35, 0.55)}
      <path d="M${hx - 17} ${hy - 3} C ${hx - 17} ${hy + 14} ${hx + 17} ${hy + 14} ${hx + 17} ${hy - 3} Z" fill="url(#coShell)" stroke="${OUT}" stroke-width="1.4" stroke-opacity="0.8"/>
      <ellipse cx="${hx}" cy="${hy - 3}" rx="17" ry="7.2" fill="#4a2208" stroke="${OUT}" stroke-width="1.3" stroke-opacity="0.8"/>
      <ellipse cx="${hx}" cy="${hy - 3}" rx="15.2" ry="6.1" fill="url(#coMeat)"/>
      <ellipse cx="${hx + 0.6}" cy="${hy - 2.4}" rx="10.4" ry="3.8" fill="#eadcc4"/>
      <ellipse cx="${hx + 0.6}" cy="${hy - 2.2}" rx="9.2" ry="3.1" fill="url(#coWater)"/>
      <path d="M${hx - 13} ${hy + 2} l2 2.4 l1.6 -1.4 l2 2.6" stroke="#2e1404" stroke-width="0.7" fill="none" opacity="0.6"/>
      ${L.shine(hx - 8, hy - 5, 3.6, 1.4, -10, 0.8)}
    </g>`,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Dragon fruit: a magenta oval covered in green-tipped scales.

function dragonfruit() {
  const cx = 32, cy = 36;
  const outline = smooth(around(cx, cy, 16, (a) => 17 + 3.4 * Math.cos(a) * Math.cos(a) + 1.2 * Math.cos(a)), true);
  const b = body('drB', outline, [[0, '#ffc0e4'], [0.25, '#ff4fb0'], [0.65, '#d01478'], [1, '#6a0838']]);
  // scales: curved flame shapes rising from the fruit, with green tips
  const scales = [
    [cx - 15, cy - 2, -60, 12], [cx + 15, cy - 2, 60, 12], [cx - 12, cy + 12, -110, 10], [cx + 12, cy + 12, 110, 10],
    [cx - 8, cy - 14, -25, 12], [cx + 8, cy - 14, 25, 12], [cx, cy - 19, 0, 13], [cx - 3, cy + 3, -12, 9], [cx + 6, cy + 9, 18, 9],
    [cx - 7, cy - 4, -40, 9], [cx + 9, cy - 4, 35, 9],
  ];
  let sc = '';
  for (const [x, y, a, len] of scales) {
    const d = `M${f2(-len * 0.32)} 0 C ${f2(-len * 0.3)} ${f2(-len * 0.5)} ${f2(-len * 0.08)} ${f2(-len * 0.85)} ${f2(len * 0.12)} ${f2(-len * 1.05)} C ${f2(len * 0.06)} ${f2(-len * 0.6)} ${f2(len * 0.3)} ${f2(-len * 0.35)} ${f2(len * 0.32)} 0 Z`;
    sc += `<g transform="translate(${f2(x)} ${f2(y)}) rotate(${a})"><path d="${d}" fill="url(#drS)" stroke="${OUT}" stroke-width="0.8" stroke-opacity="0.55"/></g>`;
  }
  return {
    defs: b.defs + L.gradient('drS', [[0, '#c8ff6a'], [0.35, '#6ad040'], [0.62, '#ff5ab8'], [1, '#d0167a']], { x1: 0, y1: 0, x2: 0, y2: 1 }),
    body: `<g filter="url(#mmDrop)">
      ${b.body}
      ${sc}
      ${L.shine(cx - 7, cy - 6, 5.2, 3.2, -35, 0.85)}
    </g>`,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Pomegranate: a deep red globe with its crown, and a crack showing ruby seeds.

function pomegranate() {
  const cx = 32, cy = 37;
  const globe = smooth(around(cx, cy, 16, (a) => 22.5 + 0.8 * Math.cos(3 * a) - 0.8 * Math.cos(a)), true);
  const b = body('poB', globe, [[0, '#ffb0a0'], [0.2, '#ff4a3a'], [0.6, '#c8101e'], [1, '#5a0208']]);
  // crown: a short neck and a flaring calyx of six thick pointed sepals
  let crown = `<path d="M${cx - 6} ${cy - 20.5} L ${cx - 6.8} ${cy - 26} L ${cx + 6.8} ${cy - 26} L ${cx + 6} ${cy - 20.5} Z" fill="url(#poNeck)" stroke="${OUT}" stroke-width="1.1" stroke-opacity="0.8"/>`;
  const sep = [[-9.5, -31, -40], [-5, -33.5, -15], [0, -34.5, 0], [5, -33.5, 15], [9.5, -31, 40]];
  for (const [dx, dy, rot] of sep) {
    const x = cx + dx * 0.55, y = cy - 26;
    crown += `<path d="M${f2(x - 2.6)} ${f2(y + 0.4)} C ${f2(x - 2.4)} ${f2(y - 3)} ${f2(cx + dx - 0.8)} ${f2(cy + dy + 2)} ${f2(cx + dx)} ${f2(cy + dy)} C ${f2(cx + dx + 0.8)} ${f2(cy + dy + 2.4)} ${f2(x + 2.4)} ${f2(y - 3)} ${f2(x + 2.6)} ${f2(y + 0.4)} Z" fill="url(#poSep)" stroke="${OUT}" stroke-width="0.9" stroke-opacity="0.8" stroke-linejoin="round"/>`;
  }
  crown += `<ellipse cx="${cx}" cy="${cy - 26}" rx="6.6" ry="1.8" fill="#4a0208"/>`;
  // the crack on the lower right with arils inside
  const kx = 40, ky = 43;
  const crack = `M${kx - 10} ${ky - 6} C ${kx - 4} ${ky - 10} ${kx + 6} ${ky - 8} ${kx + 10} ${ky - 2} C ${kx + 8} ${ky + 6} ${kx - 2} ${ky + 9} ${kx - 8} ${ky + 5} C ${kx - 11} ${ky + 2} ${kx - 11} ${ky - 3} ${kx - 10} ${ky - 6} Z`;
  const r = L.rng(5);
  let arils = '';
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 5; col++) {
      const x = kx - 7.5 + col * 3.8 + (row % 2) * 1.8 + (r() - 0.5);
      const y = ky - 5.5 + row * 3.4 + (r() - 0.5);
      arils += `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="1.9" ry="1.6" fill="url(#poAril)" stroke="#5a0208" stroke-width="0.35"/><circle cx="${f2(x - 0.6)}" cy="${f2(y - 0.6)}" r="0.55" fill="#fff" opacity="0.85"/>`;
    }
  return {
    defs: b.defs + L.radial('poAril', [[0, '#ffd0d8'], [0.4, '#ff2a50'], [1, '#a0001c']], { cx: 0.35, cy: 0.3, r: 0.7 }) + L.gradient('poNeck', [[0, '#e83030'], [1, '#8a0612']], { x1: 0, y1: 0, x2: 1, y2: 0 }) + L.gradient('poSep', [[0, '#ff6a50'], [0.5, '#c8101e'], [1, '#7a0410']], { x1: 0, y1: 0, x2: 1, y2: 1 }) + `<clipPath id="poCrack"><path d="${crack}"/></clipPath>`,
    body: `<g filter="url(#mmDrop)">
      ${b.body}
      ${crown}
      <path d="${crack}" fill="#fff0e0"/>
      <g clip-path="url(#poCrack)">${arils}</g>
      <path d="${crack}" fill="none" stroke="#5a0208" stroke-width="1.2" stroke-linejoin="round"/>
      ${L.shine(cx - 9, cy - 10, 6, 3.6, -35, 0.85)}
    </g>`,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Mango: the top fruit, a golden Alphonso with a red blush, a glossy shine and a leaf, on a soft gold glow.

function mango() {
  const pts = [[-3, -21], [9, -20], [19, -13], [24, -2], [23, 9], [16, 18], [5, 22], [-7, 21], [-17, 15], [-23, 7], [-24, -3], [-19, -13], [-11, -19]];
  const d = smooth(pts, true, 0.55);
  const lf = L.leaf('maL', -2, -21, -40, 24, 11);
  return {
    defs:
      lf.defs +
      L.radial('maF', [[0, '#fff6a0'], [0.28, '#ffd43a'], [0.62, '#ff9a14'], [1, '#d8460a']], { cx: 0.38, cy: 0.32, r: 0.8 }) +
      L.radial('maBlush', [[0, '#ff3a1a', 0.85], [0.6, '#ff3a1a', 0.35], [1, '#ff3a1a', 0]], { cx: 0.5, cy: 0.5, r: 0.5 }) +
      L.radial('maRim', [[0, '#000', 0], [0.75, '#000', 0], [1, '#6a1a00', 0.4]], { cx: 0.42, cy: 0.38, r: 0.72 }) +
      L.radial('maGlow', [[0, '#ffe680', 0.75], [0.55, '#ffb020', 0.3], [1, '#ff8a00', 0]]) +
      `<clipPath id="maClip"><path d="${d}"/></clipPath>`,
    body: `<circle cx="32" cy="34" r="30" fill="url(#maGlow)"/>
      <g filter="url(#mmDrop)"><g transform="translate(32 35) rotate(-18)">
        <path d="M-3 -21 C -3 -25 -2 -27 0 -29" stroke="#4a2a0c" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <path d="${d}" fill="url(#maF)"/>
        <g clip-path="url(#maClip)"><ellipse cx="14" cy="-6" rx="17" ry="15" fill="url(#maBlush)"/><ellipse cx="-20" cy="16" rx="10" ry="8" fill="#9ad040" opacity="0.28"/></g>
        <path d="${d}" fill="url(#maRim)"/>
        <path d="${d}" fill="none" stroke="${OUT}" stroke-width="1.5" stroke-opacity="0.75" stroke-linejoin="round"/>
        <path d="M-15 -8 C -12 2 -6 9 3 13" stroke="#ffd060" stroke-width="1" fill="none" opacity="0.5"/>
        ${L.shine(-10, -10, 7.5, 4.2, -40, 0.9)}
        ${lf.body}
      </g></g>
      ${L.K.sparkle(51, 14, 5.5)}`,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Basket (scatter): a golden woven basket heaped with fruit, gold rays behind and a red BONUS ribbon.

function basket() {
  const cx = 32;
  // rays
  let rays = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const a1 = a - 0.09, a2 = a + 0.09;
    rays += `M${cx} 30 L${f2(cx + Math.sin(a1) * 34)} ${f2(30 - Math.cos(a1) * 34)} L${f2(cx + Math.sin(a2) * 34)} ${f2(30 - Math.cos(a2) * 34)} Z `;
  }
  // the basket: a deep bowl; weave of horizontal reeds passing over and under vertical ribs
  const top = 31, bottom = 52;
  const bowl = `M${cx - 24} ${top} C ${cx - 23} ${top + 12} ${cx - 17} ${bottom} ${cx} ${bottom} C ${cx + 17} ${bottom} ${cx + 23} ${top + 12} ${cx + 24} ${top} Z`;
  let weave = '';
  const rows = 5;
  for (let row = 0; row < rows; row++) {
    const y = top + 2.4 + row * 4.1;
    for (let k = -6; k <= 6; k++) {
      const x = cx + k * 4.2 + (row % 2 ? 2.1 : 0);
      weave += `<rect x="${f2(x - 2)}" y="${f2(y - 1.7)}" width="4" height="3.4" rx="1.5" fill="url(#bkWeave)" stroke="#5a3004" stroke-width="0.5"/>`;
    }
  }
  let ribs = '';
  for (let k = -5; k <= 5; k++) ribs += `<path d="M${f2(cx + k * 4.2 + 2.1)} ${top} L ${f2(cx + k * 3.4 + 1.7)} ${bottom}" stroke="#4a2402" stroke-width="0.6" opacity="0.55"/>`;
  return {
    defs:
      L.radial('bkRays', [[0, '#fff3b0', 0.85], [0.6, '#ffc83a', 0.35], [1, '#ffb000', 0]]) +
      L.radial('bkHalo', [[0, '#fff6c8', 0.9], [0.5, '#ffd060', 0.4], [1, '#ff9a00', 0]]) +
      L.gradient('bkWeave', [[0, '#fff0b0'], [0.45, '#e6a828'], [1, '#8a5206']]) +
      L.radial('bkMango', [[0, '#fff6a0'], [0.35, '#ffcc30'], [0.75, '#ff8a10'], [1, '#d0400a']], { cx: 0.35, cy: 0.3, r: 0.8 }) +
      L.radial('bkPom', [[0, '#ff9a8a'], [0.4, '#e81a24'], [1, '#6a0410']], { cx: 0.35, cy: 0.3, r: 0.8 }) +
      L.radial('bkJam', [[0, '#c9a0ee'], [0.4, '#6a2a9a'], [1, '#1c0430']], { cx: 0.35, cy: 0.3, r: 0.8 }) +
      L.radial('bkGuava', [[0, '#f4ffc2'], [0.4, '#a8d850'], [1, '#2e6414']], { cx: 0.35, cy: 0.3, r: 0.8 }) +
      L.radial('bkShade', [[0, '#000', 0], [0.6, '#000', 0], [1, '#2a1000', 0.55]], { cx: 0.5, cy: 0.2, r: 0.85 }) +
      `<clipPath id="bkBowl"><path d="${bowl}"/></clipPath>` +
      L.gradient('bkRib', [[0, '#ff5a4a'], [0.5, '#d0101e'], [1, '#7a0410']]),
    body: `<path d="${rays}" fill="url(#bkRays)"/>
      <circle cx="${cx}" cy="28" r="24" fill="url(#bkHalo)"/>
      <g filter="url(#mmDrop)">
        <path d="M${cx - 17} ${top} C ${cx - 17} 6 ${cx + 17} 6 ${cx + 17} ${top}" fill="none" stroke="#5a3004" stroke-width="5.4" stroke-linecap="round"/>
        <path d="M${cx - 17} ${top} C ${cx - 17} 6 ${cx + 17} 6 ${cx + 17} ${top}" fill="none" stroke="url(#gGold)" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="${cx - 13}" cy="25" r="8.4" fill="url(#bkGuava)" stroke="${OUT}" stroke-width="1" stroke-opacity="0.7"/>
        <circle cx="${cx + 12}" cy="24" r="8.8" fill="url(#bkPom)" stroke="${OUT}" stroke-width="1" stroke-opacity="0.7"/>
        <ellipse cx="${cx}" cy="22.5" rx="10.6" ry="8.6" fill="url(#bkMango)" stroke="${OUT}" stroke-width="1" stroke-opacity="0.7" transform="rotate(-16 ${cx} 22.5)"/>
        <circle cx="${cx - 6}" cy="28.5" r="4.6" fill="url(#bkJam)" stroke="${OUT}" stroke-width="0.9" stroke-opacity="0.7"/>
        <circle cx="${cx + 5.5}" cy="29" r="4.4" fill="url(#bkJam)" stroke="${OUT}" stroke-width="0.9" stroke-opacity="0.7"/>
        ${L.shine(cx - 16, 21.5, 2.6, 1.6, -30, 0.8)}${L.shine(cx - 4, 18.5, 3.6, 2, -30, 0.85)}${L.shine(cx + 9, 20, 2.6, 1.6, -30, 0.8)}
        <path d="${bowl}" fill="#9a5a08"/>
        <g clip-path="url(#bkBowl)">${weave}${ribs}<rect x="0" y="${top}" width="64" height="${bottom - top}" fill="url(#bkShade)"/></g>
        <path d="${bowl}" fill="none" stroke="${OUT}" stroke-width="1.4" stroke-opacity="0.8"/>
        <path d="M${cx - 25} ${top} L ${cx + 25} ${top}" stroke="#5a3004" stroke-width="5" stroke-linecap="round"/>
        <path d="M${cx - 25} ${top - 0.6} L ${cx + 25} ${top - 0.6}" stroke="url(#gGold)" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g filter="url(#mmDrop)">
        <path d="M4 46 L 60 46 L 57 51.5 L 60 57 L 4 57 L 7 51.5 Z" fill="url(#bkRib)" stroke="#4a0208" stroke-width="1.1"/>
        <path d="M4 46 L 60 46" stroke="#ff9a8a" stroke-width="0.8" opacity="0.8"/>
        <text x="${cx}" y="55.2" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="9.4" letter-spacing="0.8" fill="#fff6d0" stroke="#4a0208" stroke-width="1.6" paint-order="stroke">BONUS</text>
      </g>
      ${L.K.sparkle(53, 11, 5)}${L.K.sparkle(11, 16, 3.5)}`,
  };
}

/** Montserrat (embedded) for the BONUS ribbon. */
const withFont = (p) => ({ ...p, svg: () => p.svg().replace('<defs>', `<defs>${L.fontFaces(['Montserrat'])}`) });

module.exports = [
  piece('jamun', jamun),
  piece('guava', guava),
  piece('banana', banana),
  piece('coconut', coconut),
  piece('dragonfruit', dragonfruit),
  piece('pomegranate', pomegranate),
  piece('mango', mango),
  withFont(piece('basket', basket)),
];
