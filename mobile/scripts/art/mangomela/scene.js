// The background of the cluster fruit slot (412 x 900 units, the whole screen behind the game): an Indian fruit fair at dusk.
// A violet-to-saffron sky, a giant wheel and striped stall tents in silhouette with strings of lights, marigold garlands
// swagged across the top, paper lanterns, warm bokeh, and a darker middle where the board sits. The free spins' version
// (scene-free) is the same fair at night with fireworks.
const L = require('./_lib');
const { f2 } = L;

const W = 412;
const H = 900;

/** A marigold (genda phool) at (x, y): a ball of ruffled petals in orange or yellow. */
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

/** A garland swag from (x1, y1) to (x2, y2) sagging by `sag`, marigolds alternating orange and yellow, a leaf now and then. */
function garland(x1, y1, x2, y2, sag, r, seed) {
  const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / (r * 1.5));
  let out = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t + Math.sin(Math.PI * t) * sag;
    if (i % 3 === 1) out += `<ellipse cx="${f2(x)}" cy="${f2(y + r * 0.9)}" rx="${f2(r * 0.9)}" ry="${f2(r * 0.4)}" fill="#2e7a1e" transform="rotate(${f2(-30 + (i % 2) * 60)} ${f2(x)} ${f2(y + r * 0.9)})"/>`;
    out += marigold(x, y, r * (0.92 + ((i * 7) % 5) * 0.03), i % 2 === 0, seed + i);
  }
  // a hanging tassel of three flowers at each end
  for (const [x, y] of [[x1, y1], [x2, y2]]) for (let k = 1; k <= 3; k++) out += marigold(x, y + k * r * 1.55, r * 0.8, k % 2 === 1, seed + 50 + k);
  return out;
}

/** A paper lantern at (x, y) glowing in `color`. */
function lantern(id, x, y, s, color) {
  return `<g transform="translate(${f2(x)} ${f2(y)}) scale(${s})">
    <line x1="0" y1="-60" x2="0" y2="-22" stroke="#1a0a04" stroke-width="1.2"/>
    <circle cx="0" cy="0" r="34" fill="url(#${id}Glow)"/>
    <rect x="-9" y="-24" width="18" height="5" rx="1.5" fill="#3a1a06"/>
    <ellipse cx="0" cy="0" rx="17" ry="20" fill="url(#${id}Body)"/>
    <path d="M-17 0 Q 0 -6 17 0 M-15 -9 Q 0 -14 15 -9 M-15 9 Q 0 5 15 9" stroke="#7a1a04" stroke-width="0.9" fill="none" opacity="0.6"/>
    <rect x="-9" y="19" width="18" height="5" rx="1.5" fill="#3a1a06"/>
    <path d="M-5 24 L -6 38 M0 24 L 0 40 M5 24 L 6 38" stroke="${color}" stroke-width="1.4" opacity="0.9"/>
  </g>`;
}

/** A string of fairy lights hanging between two points. */
function lights(x1, y1, x2, y2, sag, n, seed, colors = ['#fff2b0', '#ffd060', '#ff9a50']) {
  const r = L.rng(seed);
  let d = `M${f2(x1)} ${f2(y1)} Q ${f2((x1 + x2) / 2)} ${f2((y1 + y2) / 2 + sag * 2)} ${f2(x2)} ${f2(y2)}`;
  let bulbs = '';
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t * t * x2;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * ((y1 + y2) / 2 + sag * 2) + t * t * y2;
    const c = colors[Math.floor(r() * colors.length)];
    bulbs += `<circle cx="${f2(x)}" cy="${f2(y + 2)}" r="4.5" fill="${c}" opacity="0.35" filter="url(#scGlow)"/><circle cx="${f2(x)}" cy="${f2(y + 2)}" r="1.7" fill="${c}"/>`;
  }
  return `<path d="${d}" stroke="#140804" stroke-width="1" fill="none" opacity="0.8"/>${bulbs}`;
}

/** A striped stall tent in silhouette-with-colour at (x, base), `w` wide. */
function tent(x, base, w, h, stripes, seed) {
  const top = base - h;
  const roof = base - h * 0.45;
  let s = '';
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + (w / n) * i, b = a + w / n;
    s += `<path d="M${f2(x)} ${f2(top)} L ${f2(a)} ${f2(roof)} L ${f2(b)} ${f2(roof)} Z" fill="${stripes[i % 2]}"/>`;
    // scalloped valance
    s += `<path d="M${f2(a)} ${f2(roof)} Q ${f2((a + b) / 2)} ${f2(roof + 9)} ${f2(b)} ${f2(roof)} Z" fill="${stripes[i % 2]}"/>`;
  }
  return `<g>
    <rect x="${f2(x - w / 2 + 6)}" y="${f2(roof)}" width="${f2(w - 12)}" height="${f2(base - roof)}" fill="#1e0a10"/>
    <rect x="${f2(x - w / 2 + 12)}" y="${f2(roof + 14)}" width="${f2(w - 24)}" height="${f2(base - roof - 18)}" fill="url(#scStallGlow)"/>
    ${s}
    <path d="M${f2(x)} ${f2(top - 10)} L ${f2(x)} ${f2(top)}" stroke="#2a0a04" stroke-width="2"/>
    <path d="M${f2(x)} ${f2(top - 10)} l 10 3 l -10 3 Z" fill="#ffb020"/>
  </g>`;
}

/** A giant wheel at (cx, cy) radius r, lights on its rim. */
function giantWheel(cx, cy, r) {
  let spokes = '', bulbs = '', cars = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    spokes += `M${cx} ${cy} L ${f2(cx + Math.sin(a) * r)} ${f2(cy - Math.cos(a) * r)} `;
    bulbs += `<circle cx="${f2(cx + Math.sin(a) * r)}" cy="${f2(cy - Math.cos(a) * r)}" r="2.2" fill="${i % 2 ? '#ffe08a' : '#ff8ad0'}"/>`;
    if (i % 2 === 0) cars += `<rect x="${f2(cx + Math.sin(a) * r - 5)}" y="${f2(cy - Math.cos(a) * r + 2)}" width="10" height="8" rx="2" fill="#2a0a14"/>`;
  }
  return `<g opacity="0.85">
    <path d="${spokes}" stroke="#3a1428" stroke-width="1.2"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#4a1a30" stroke-width="3"/>
    <circle cx="${cx}" cy="${cy}" r="${f2(r * 0.55)}" fill="none" stroke="#3a1428" stroke-width="1.5"/>
    <path d="M${f2(cx - r * 0.5)} ${f2(cy + r * 1.25)} L ${cx} ${cy} L ${f2(cx + r * 0.5)} ${f2(cy + r * 1.25)}" stroke="#2a0a18" stroke-width="5" fill="none"/>
    ${cars}<g filter="url(#scGlow)">${bulbs}</g>${bulbs}
  </g>`;
}

function scene(night) {
  const r = L.rng(night ? 77 : 7);
  const sky = night
    ? [[0, '#05031a'], [0.3, '#140a3a'], [0.55, '#3a0d4a'], [0.75, '#6a1a3a'], [1, '#1a0608']]
    : [[0, '#1a0838'], [0.22, '#4a1260'], [0.4, '#a0306a'], [0.52, '#ff7a3a'], [0.6, '#ffb050'], [0.7, '#7a2a1a'], [1, '#160604']];
  let bokeh = '';
  for (let i = 0; i < 46; i++) {
    const x = r() * W, y = 330 + r() * 520, rad = 3 + r() * 11;
    const c = ['#ffd27a', '#ff9a4a', '#ff6aa0', '#fff0c0'][Math.floor(r() * 4)];
    bokeh += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(rad)}" fill="${c}" opacity="${f2(0.12 + r() * 0.25)}"/>`;
  }
  let stars = '';
  if (night) for (let i = 0; i < 80; i++) stars += `<circle cx="${f2(r() * W)}" cy="${f2(r() * 300)}" r="${f2(0.4 + r() * 1.1)}" fill="#fff" opacity="${f2(0.3 + r() * 0.6)}"/>`;
  let fireworks = '';
  if (night) {
    for (const [x, y, rad, c] of [[90, 120, 60, '#ffd04a'], [320, 90, 52, '#ff5ab0'], [210, 190, 40, '#7ad8ff'], [360, 230, 34, '#ffd04a'], [50, 250, 30, '#9aff7a']]) {
      let rays = '';
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2, l = rad * (0.75 + r() * 0.25);
        rays += `M${f2(x + Math.sin(a) * rad * 0.2)} ${f2(y - Math.cos(a) * rad * 0.2)} L ${f2(x + Math.sin(a) * l)} ${f2(y - Math.cos(a) * l)} `;
        fireworks += `<circle cx="${f2(x + Math.sin(a) * l)}" cy="${f2(y - Math.cos(a) * l)}" r="1.8" fill="#fff"/>`;
      }
      fireworks += `<path d="${rays}" stroke="${c}" stroke-width="1.6" stroke-linecap="round" opacity="0.9" filter="url(#scGlowS)"/><path d="${rays}" stroke="#fff" stroke-width="0.6" opacity="0.8"/>`;
    }
  }
  const defs =
    L.gradient('scSky', sky) +
    L.radial('scSun', [[0, '#fff0b0', night ? 0 : 0.9], [0.3, '#ffb050', night ? 0 : 0.5], [1, '#ff6a20', 0]]) +
    L.radial('scStallGlow', [[0, '#ffd080', 0.85], [0.6, '#ff9a3a', 0.45], [1, '#7a2a0a', 0.1]], { cx: 0.5, cy: 0.35, r: 0.8 }) +
    L.radial('scDark', [[0, '#000', 0.55], [0.6, '#000', 0.35], [1, '#000', 0]], { cx: 0.5, cy: 0.5, r: 0.55 }) +
    L.gradient('scGround', [[0, '#2a0e08'], [1, '#0c0402']]) +
    L.radial('lnRGlow', [[0, '#ff7a3a', 0.6], [1, '#ff4a1a', 0]]) +
    L.radial('lnRBody', [[0, '#fff0a0'], [0.35, '#ffb040'], [0.8, '#e8401a'], [1, '#8a1a04']], { cx: 0.45, cy: 0.4, r: 0.65 }) +
    L.radial('lnPGlow', [[0, '#ff6ac0', 0.55], [1, '#ff3aa0', 0]]) +
    L.radial('lnPBody', [[0, '#ffe0f0'], [0.35, '#ff8ad0'], [0.8, '#d0207a'], [1, '#6a0a3a']], { cx: 0.45, cy: 0.4, r: 0.65 }) +
    `<filter id="scGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.4"/></filter>` +
    `<filter id="scGlowS" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2"/></filter>` +
    `<filter id="scBokeh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>` +
    `<filter id="scHaze" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.2"/></filter>`;
  const body = `
    <rect width="${W}" height="${H}" fill="url(#scSky)"/>
    ${stars}
    <ellipse cx="206" cy="330" rx="260" ry="150" fill="url(#scSun)"/>
    ${fireworks}
    <g filter="url(#scHaze)">${giantWheel(62, 270, 88)}${giantWheel(372, 300, 62)}</g>
    ${lights(-10, 250, 200, 262, 18, 14, 3)}${lights(200, 262, 420, 240, 20, 14, 4)}
    <g>
      ${tent(70, 420, 150, 130, ['#c81e3a', '#ffe0a0'], 1)}
      ${tent(206, 400, 170, 150, ['#ff8a1a', '#fff2c8'], 2)}
      ${tent(345, 420, 150, 130, ['#1a8a5a', '#ffe8b0'], 3)}
    </g>
    <rect x="0" y="410" width="${W}" height="${H - 410}" fill="url(#scGround)"/>
    <g filter="url(#scBokeh)">${bokeh}</g>
    <rect x="0" y="380" width="${W}" height="420" fill="url(#scDark)"/>
    ${lantern('lnR', 30, 150, 0.9, '#ff9a3a')}${lantern('lnP', 382, 165, 0.85, '#ff6ac0')}${lantern('lnR', 300, 120, 0.6, '#ff9a3a')}${lantern('lnP', 112, 118, 0.55, '#ff6ac0')}
    ${garland(-14, 26, 140, 30, 34, 9.5, 11)}${garland(140, 30, 272, 30, 30, 9.5, 31)}${garland(272, 30, 426, 26, 34, 9.5, 61)}
    <rect x="0" y="0" width="${W}" height="18" fill="#3a1206"/>
    <rect x="0" y="16" width="${W}" height="4" fill="url(#gGold)"/>`;
  return L.svg(W, H, body, L.goldDefs() + defs);
}

module.exports = [
  { _id: 'scene', width: W, height: H, scale: 2, out: 'assets/mangomela/scene.webp', quality: 80, svg: () => scene(false) },
  { _id: 'scene-free', width: W, height: H, scale: 2, out: 'assets/mangomela/scene-free.webp', quality: 80, svg: () => scene(true) },
];
