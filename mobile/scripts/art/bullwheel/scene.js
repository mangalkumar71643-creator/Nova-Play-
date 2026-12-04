// The top of the power-wheel slot's screen (412 x 300 units): a wasteland at dusk. The sky burns orange through smoke over the
// broken towers of a dead city, power pylons lean with their cables hanging, scrap lies in heaps, and in the middle the steel
// bull stands with its horns heated and sparks crackling between them, steam from its nostrils. The power meter covers the
// bottom 48 units (ui.js) and the power wheel comes down over the scene when it spins.
const L = require('./_lib');
const B = require('./_bull');

const W = 412;
const H = 300;
const f2 = L.f2;

/** A row of ruined towers along `base`: broken tops, empty windows, bare girders. */
function ruins(seed, base, n, { minH, maxH, minW, maxW, fill, windows = 0 }) {
  const r = L.rng(seed);
  let d = '';
  let win = '';
  let girders = '';
  let x = -12;
  for (let i = 0; i < n && x < W + 10; i++) {
    const w = minW + r() * (maxW - minW);
    const h = minH + r() * (maxH - minH);
    const top = base - h;
    // a broken top: a few jagged points
    const k = 3 + Math.floor(r() * 3);
    let p = `M${f2(x)} ${base} L ${f2(x)} ${f2(top + r() * 8)}`;
    for (let j = 1; j < k; j++) p += ` L ${f2(x + (w * j) / k)} ${f2(top + r() * h * 0.25)}`;
    p += ` L ${f2(x + w)} ${f2(top + r() * 10)} L ${f2(x + w)} ${base} Z `;
    d += p;
    if (r() < 0.45) {
      const gx = x + w * (0.2 + r() * 0.6);
      girders += `M${f2(gx)} ${f2(top + 4)} L ${f2(gx + (r() - 0.5) * 6)} ${f2(top - 8 - r() * 14)} `;
    }
    if (windows) {
      for (let yy = top + 10; yy < base - 6; yy += 8) {
        for (let xx = x + 3; xx < x + w - 4; xx += 6) if (r() < windows) win += `<rect x="${f2(xx)}" y="${f2(yy)}" width="2.2" height="3.2" fill="#ffb060" opacity="${f2(0.25 + r() * 0.5)}"/>`;
      }
    }
    x += w + r() * 8 - 2;
  }
  return `<path d="${d}" fill="${fill}"/><path d="${girders}" stroke="${fill}" stroke-width="1.6" stroke-linecap="round"/>${win}`;
}

/** A lattice pylon at (x, base), `h` tall, leaning by `lean` degrees; returns its markup and its two arm tips. */
function pylon(x, base, h, lean, color) {
  const w = h * 0.2;
  const legs = `M${f2(x - w / 2)} ${base} L ${f2(x - w * 0.08)} ${f2(base - h)} M${f2(x + w / 2)} ${base} L ${f2(x + w * 0.08)} ${f2(base - h)}`;
  let brace = '';
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const t1 = i / steps;
    const t2 = (i + 1) / steps;
    const half = (t) => w / 2 - (w / 2 - w * 0.08) * t;
    const y1 = base - h * t1;
    const y2 = base - h * t2;
    brace += `M${f2(x - half(t1))} ${f2(y1)} L ${f2(x + half(t2))} ${f2(y2)} M${f2(x + half(t1))} ${f2(y1)} L ${f2(x - half(t2))} ${f2(y2)} `;
  }
  const armY = base - h * 0.82;
  const arm2 = base - h * 0.64;
  const arms = `M${f2(x - w * 1.3)} ${f2(armY)} L ${f2(x + w * 1.3)} ${f2(armY)} M${f2(x - w)} ${f2(arm2)} L ${f2(x + w)} ${f2(arm2)} M${f2(x - w * 1.3)} ${f2(armY)} L ${f2(x)} ${f2(armY - h * 0.08)} L ${f2(x + w * 1.3)} ${f2(armY)}`;
  const markup = `<g transform="rotate(${lean} ${x} ${base})"><path d="${legs}" stroke="${color}" stroke-width="2"/><path d="${brace} ${arms}" stroke="${color}" stroke-width="1"/></g>`;
  const rad = (lean * Math.PI) / 180;
  const rot = ([px, py]) => [x + (px - x) * Math.cos(rad) - (py - base) * Math.sin(rad), base + (px - x) * Math.sin(rad) + (py - base) * Math.cos(rad)];
  return { markup, left: rot([x - w * 1.3, armY]), right: rot([x + w * 1.3, armY]), left2: rot([x - w, arm2]), right2: rot([x + w, arm2]) };
}

/** A hanging cable from a to b, sagging by `sag`. */
const cable = (a, b, sag, color, width = 0.8) =>
  `<path d="M${f2(a[0])} ${f2(a[1])} Q ${f2((a[0] + b[0]) / 2)} ${f2(Math.max(a[1], b[1]) + sag)} ${f2(b[0])} ${f2(b[1])}" fill="none" stroke="${color}" stroke-width="${width}"/>`;

/** A heap of scrap seen against the light: tyres, drums, a car's shell, beams, at (x, base). */
function scrap(seed, x, base, w, flip = false) {
  const r = L.rng(seed);
  let out = `<path d="M${f2(x)} ${base} Q ${f2(x + w * 0.2)} ${f2(base - 26)} ${f2(x + w * 0.5)} ${f2(base - 34)} Q ${f2(x + w * 0.8)} ${f2(base - 24)} ${f2(x + w)} ${base} Z" fill="url(#heap)"/>`;
  for (let i = 0; i < 5; i++) {
    const tx = x + w * (0.15 + r() * 0.7);
    const ty = base - 10 - r() * 22;
    const tr = 5 + r() * 5;
    out += `<circle cx="${f2(tx)}" cy="${f2(ty)}" r="${f2(tr)}" fill="#120a08"/><circle cx="${f2(tx)}" cy="${f2(ty)}" r="${f2(tr * 0.45)}" fill="#3a1c10"/><path d="M${f2(tx - tr)} ${f2(ty)} A ${f2(tr)} ${f2(tr)} 0 0 1 ${f2(tx + tr * 0.7)} ${f2(ty - tr * 0.7)}" fill="none" stroke="#ff9a50" stroke-opacity="0.55" stroke-width="0.9"/>`;
  }
  for (let i = 0; i < 3; i++) {
    const bx = x + w * (0.1 + r() * 0.75);
    const by = base - 14 - r() * 16;
    out += `<g transform="rotate(${f2((r() - 0.5) * 50)} ${f2(bx)} ${f2(by)})"><rect x="${f2(bx - 5)}" y="${f2(by - 7)}" width="10" height="14" rx="1.5" fill="#24120a"/><path d="M${f2(bx - 5)} ${f2(by - 3)} H ${f2(bx + 5)} M${f2(bx - 5)} ${f2(by + 3)} H ${f2(bx + 5)}" stroke="#4a2414" stroke-width="1"/><path d="M${f2(bx - 5)} ${f2(by - 7)} H ${f2(bx + 5)}" stroke="#ffa060" stroke-opacity="0.6" stroke-width="0.9"/></g>`;
  }
  const cx = x + w * (flip ? 0.3 : 0.62);
  out += `<g transform="translate(${f2(cx)} ${f2(base - 30)}) rotate(${flip ? 14 : -12}) scale(${flip ? -1 : 1} 1)"><path d="M-24 6 L -20 -4 L -8 -8 L 2 -16 L 18 -16 L 26 -6 L 30 6 Z" fill="#1a0e0a"/><path d="M-6 -7 L 3 -14 L 12 -14 L 14 -7 Z M16 -14 L 24 -6 L 16 -6 Z" fill="#000" opacity="0.7"/><path d="M-20 -4 L -8 -8 L 2 -16 L 18 -16 L 26 -6" fill="none" stroke="#ffa060" stroke-opacity="0.65" stroke-width="1"/></g>`;
  out += `<path d="M${f2(x + w * 0.1)} ${f2(base - 20)} L ${f2(x + w * 0.42)} ${f2(base - 44)}" stroke="#1c0e08" stroke-width="3"/><path d="M${f2(x + w * 0.1)} ${f2(base - 20)} L ${f2(x + w * 0.42)} ${f2(base - 44)}" stroke="#ff9a50" stroke-opacity="0.5" stroke-width="0.8"/>`;
  return out;
}

/** Smoke rising from (x, y): soft lumps that widen and fade as they go up. */
function smoke(seed, x, y, h, w, color = '#2a1a16', o = 0.7) {
  const r = L.rng(seed);
  let lumps = '';
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const cx = x + Math.sin(t * 3 + r()) * w * 0.35 * t + t * w * 0.6;
    const cy = y - t * h;
    const rr = 6 + t * w * 0.45 + r() * 6;
    lumps += `<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(rr)}" opacity="${f2(o * (1 - t * 0.7))}"/>`;
  }
  return `<g filter="url(#smokeBlur)" fill="${color}">${lumps}</g>`;
}

/** Steam blown out of a nostril at (x, y), drifting down and out to the side `dir` (-1 left, 1 right). */
const puffs = (x, y, dir) =>
  `<g filter="url(#steamBlur)" fill="#f0e6da">${[0, 1, 2, 3].map((i) => `<circle cx="${f2(x + dir * (4 + i * 7))}" cy="${f2(y + 3 + i * 3.2)}" r="${f2(2.6 + i * 1.9)}" opacity="${f2(0.5 - i * 0.1)}"/>`).join('')}</g>`;

/** An electric arc (with its glow) between two points. */
const arc = (seed, a, b, n = 7, jag = 0.22, width = 1.2) => {
  const d = L.bolt(seed, a[0], a[1], b[0], b[1], n, jag);
  return `<path d="${d}" fill="none" stroke="#5fe6ff" stroke-width="${width * 3.2}" opacity="0.45" filter="url(#arcGlow)" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#e8ffff" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
};

module.exports = {
  width: W,
  height: H,
  scale: 2.5,
  out: 'assets/bullwheel/scene.webp',
  quality: 84,
  svg: () => {
    const r = L.rng(41);
    const head = B.head('bh');
    const sh = B.shoulders('bs');
    // the bull: head centre at (206, 142), 0.64 of its own size
    const K = 0.64;
    const BX = 206;
    const BY = 142;
    const at = (x, y) => [BX + x * K, BY + y * K];
    const tipR = at(121, -154);
    const tipL = at(-121, -154);
    const p1 = pylon(46, 214, 120, -6, '#1a0c0a');
    const p2 = pylon(372, 210, 104, 8, '#1a0c0a');
    const p3 = pylon(300, 196, 52, 3, '#3a1a12');
    let embers = '';
    for (let i = 0; i < 46; i++) {
      const x = r() * W;
      const y = 40 + r() * 230;
      embers += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(0.4 + r() * 1.1)}" fill="${r() < 0.5 ? '#ffd27a' : '#ff8a30'}" opacity="${f2(0.35 + r() * 0.55)}"/>`;
    }
    return L.svg(
      W,
      H,
      `
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <circle cx="206" cy="176" r="150" fill="url(#sunHalo)"/>
  <circle cx="206" cy="180" r="64" fill="url(#sun)"/>
  ${smoke(3, 20, 150, 140, 90, '#2a1410', 0.55)}${smoke(9, 320, 150, 150, 100, '#2a1410', 0.5)}
  <!-- the dead city: far towers in the haze, nearer ones darker -->
  <g opacity="0.75">${ruins(5, 196, 26, { minH: 30, maxH: 86, minW: 14, maxW: 30, fill: 'url(#cityFar)', windows: 0.06 })}</g>
  ${ruins(17, 206, 22, { minH: 18, maxH: 62, minW: 18, maxW: 36, fill: 'url(#cityNear)', windows: 0.04 })}
  <rect x="0" y="150" width="${W}" height="70" fill="url(#haze)"/>
  <!-- pylons and their cables -->
  ${p3.markup}${p1.markup}${p2.markup}
  ${cable(p1.right, p3.left, 18, '#1a0c0a')}${cable(p1.right2, p3.left2, 16, '#1a0c0a')}${cable(p3.right, p2.left, 14, '#1a0c0a')}${cable(p3.right2, p2.left2, 12, '#1a0c0a')}
  ${cable(p1.left, [-10, 150], 10, '#1a0c0a')}${cable(p2.right, [430, 160], 8, '#1a0c0a')}
  <!-- the ground and the scrap heaps -->
  <path d="M0 214 Q 100 204 206 208 T 412 212 V 300 H 0 Z" fill="url(#ground)"/>
  ${scrap(7, -6, 238, 120)}${scrap(13, 300, 236, 118, true)}
  <ellipse cx="206" cy="230" rx="210" ry="22" fill="url(#dust)" opacity="0.7"/>
  <!-- the steel bull -->
  <g filter="url(#warm)"><g transform="translate(${BX} ${BY}) scale(${K})">${sh.body}${head.body}</g></g>
  <!-- sparks crackle between the hot horn tips and down to the shoulders -->
  ${arc(3, tipL, at(-62, -164), 6, 0.28)}${arc(8, at(-62, -164), tipR, 9, 0.12)}${arc(12, tipR, at(150, -128), 5, 0.3, 1)}
  ${arc(21, at(-138, -40), at(-178, 30), 5, 0.3, 0.9)}${arc(27, at(140, -30), at(186, 40), 5, 0.3, 0.9)}
  <circle cx="${f2(tipL[0])}" cy="${f2(tipL[1])}" r="5" fill="url(#spark)"/><circle cx="${f2(tipR[0])}" cy="${f2(tipR[1])}" r="5" fill="url(#spark)"/>
  <!-- steam from the nostrils -->
  ${puffs(...at(-30, 104), -1)}${puffs(...at(30, 104), 1)}
  ${embers}
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
`,
      `${L.sharedDefs()}${head.defs}${sh.defs}
  ${L.gradient('sky', [[0, '#14080c'], [0.22, '#3a1210'], [0.45, '#8a2a12'], [0.62, '#e0601c'], [0.72, '#ffa040']])}
  ${L.radial('sun', [[0, '#fff4c8'], [0.55, '#ffc860'], [1, '#ff8a2a', 0.2]])}
  ${L.radial('sunHalo', [[0.2, '#ffc060', 0.75], [0.55, '#ff7a24', 0.3], [1, '#ff6a1a', 0]])}
  ${L.gradient('cityFar', [[0, '#6a2a16'], [1, '#4a1c10']])}
  ${L.gradient('cityNear', [[0, '#2e120c'], [1, '#1e0b07']])}
  ${L.gradient('haze', [[0, '#ff9a4a', 0], [0.6, '#ff8a3a', 0.28], [1, '#c05020', 0.1]])}
  ${L.gradient('ground', [[0, '#5a2410'], [0.35, '#3a160a'], [1, '#160806']])}
  ${L.gradient('heap', [[0, '#2a140c'], [1, '#120806']])}
  ${L.radial('dust', [[0, '#e89050', 0.7], [0.6, '#b85a28', 0.3], [1, '#b85a28', 0]])}
  ${L.radial('spark', [[0, '#ffffff'], [0.4, '#aef4ff', 0.9], [1, '#20c0ff', 0]])}
  ${L.radial('vignette', [[0.62, '#000', 0], [1, '#000', 0.5]], { cx: 0.5, cy: 0.45, r: 0.78 })}
  <filter id="warm" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.9 0.06 0 0 0.05  0.02 0.78 0 0 0.02  0 0 0.66 0 0  0 0 0 1 0"/></filter>
  <filter id="steamBlur" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="1.8"/></filter>
  <filter id="smokeBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="arcGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>`
    );
  },
};
