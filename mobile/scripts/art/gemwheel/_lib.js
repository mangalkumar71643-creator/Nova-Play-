// Shared pieces for the gem-wheel slot's art (working name Ratna Chakra: a royal palace at night, a golden peacock, cut gems
// and the two-ring Lucky Wheel): the gold, bevels and shadows of the Garuda Gold library, the Cinzel fonts, faceted gems of
// any outline, the golden peacock, and the game's name and wheel read from the code so the pictures always match it.
const fs = require('fs');
const path = require('path');
const G = require('../garuda/_lib');
const L_smooth = G.smooth;

const MOBILE = path.resolve(__dirname, '..', '..', '..');
const REPO = path.resolve(MOBILE, '..');

/** The game's name as players see it (mobile/src/screens/gemwheel/name.ts). */
function gameName() {
  const src = fs.readFileSync(path.join(MOBILE, 'src/screens/gemwheel/name.ts'), 'utf8');
  const m = src.match(/GEM_WHEEL_NAME\s*=\s*'([^']+)'/);
  if (!m) throw new Error('no GEM_WHEEL_NAME in src/screens/gemwheel/name.ts');
  return m[1];
}

/** The Lucky Wheel's two rings as the server has them (backend/src/services/gemWheelEngine.ts). */
function wheelRings() {
  const src = fs.readFileSync(path.join(REPO, 'backend/src/services/gemWheelEngine.ts'), 'utf8');
  const arr = (name) => {
    const m = src.match(new RegExp(`export const ${name}[^=]*=\\s*\\[([^\\]]+)\\]`));
    if (!m) throw new Error(`no ${name} in gemWheelEngine.ts`);
    return m[1].split(',').map((s) => s.trim()).map((s) => (s === 'ROYAL' ? 'ROYAL' : Number(s)));
  };
  return { outer: arr('WHEEL_OUTER'), inner: arr('WHEEL_INNER') };
}

const fontUrl = (file) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, 'fonts', file)).toString('base64');
/** The @font-face rules of 'Cinzel Decorative' (900) and 'Cinzel' (700, 900), for a piece's defs. */
const fontDefs = () => `<style>
  @font-face { font-family: 'Cinzel Decorative'; font-weight: 900; src: url(${fontUrl('cinzel-decorative-latin-900-normal.woff2')}) format('woff2'); }
  @font-face { font-family: 'Cinzel'; font-weight: 900; src: url(${fontUrl('cinzel-latin-900-normal.woff2')}) format('woff2'); }
  @font-face { font-family: 'Cinzel'; font-weight: 700; src: url(${fontUrl('cinzel-latin-700-normal.woff2')}) format('woff2'); }
</style>`;

/** Jewel colours: light, mid, dark, deepest, glow. */
const JEWELS = {
  diamond: ['#ffffff', '#d8f1ff', '#7fbfe8', '#1f4f7a', '#f4fbff'],
  amethyst: ['#f7d6ff', '#c25cff', '#7d1fd0', '#2c0652', '#e7a6ff'],
  topaz: ['#fff1c8', '#ffab2e', '#d4620a', '#5a2000', '#ffd27a'],
  ruby: ['#ffc2cb', '#ff2e55', '#b0002a', '#4a000f', '#ff6f8a'],
  emerald: ['#c8ffe0', '#1fd47a', '#06884a', '#013d20', '#6bffb4'],
  sapphire: ['#c4dcff', '#3a7dff', '#0d3fb8', '#04164f', '#7fb0ff'],
  teal: ['#c9fff6', '#1fd3c0', '#08877e', '#023a36', '#7cf5e6'],
};

// ---------------------------------------------------------------------------------------------------------------------
// colour helpers

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** The colour at t (0..1) along a list of colours. */
function ramp(colors, t) {
  const x = Math.max(0, Math.min(1, t)) * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(x));
  const a = hex(colors[i]);
  const b = hex(colors[i + 1]);
  const f = x - i;
  return toHex(a.map((v, k) => v + (b[k] - v) * f));
}

const P = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
const polyD = (pts) => 'M' + pts.map(P).join(' L') + ' Z';
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// ---------------------------------------------------------------------------------------------------------------------
// faceted gems

/**
 * A cut gem from its outline (the girdle: points round the centre `c`): bezel facets from the girdle to a middle ring, star and
 * kite facets from there to the table, each lit by how much it faces the light (the top left), then the table's shine, a few
 * glints and the dark edge. `fire` tints a few facets with the colours a diamond throws. Returns { defs, body }.
 */
function facetGem(id, outline, c, colors, { mid = 0.72, table = 0.44, fire = false, edge = 1 } = {}) {
  const [lt, md, dk, deep, glow] = colors;
  const n = outline.length;
  const M = outline.map((p) => mix(c, p, mid));
  const T = outline.map((p, i) => mix(c, mix(p, outline[(i + 1) % n], 0.5), table));
  const lightA = Math.atan2(-0.78, -0.62);
  const lit = (pts, bias = 0) => {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length - c[0];
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length - c[1];
    const a = Math.atan2(cy, cx);
    return Math.max(0, Math.min(1, 0.5 + 0.5 * Math.cos(a - lightA) + bias));
  };
  const FIRE = ['#ffd0f0', '#c8f6ff', '#fff2b0', '#d8ffd8'];
  let facets = '';
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // the bezel: the band from the girdle to the middle ring, two triangles a facet, one a little lighter than the other
    const t1 = [outline[i], outline[j], M[i]];
    const t2 = [outline[j], M[j], M[i]];
    facets += `<path d="${polyD(t1)}" fill="${ramp([deep, dk, md, lt], lit(t1, 0.08))}"/>`;
    facets += `<path d="${polyD(t2)}" fill="${ramp([deep, dk, md, lt], lit(t2, -0.12))}"/>`;
    // the star (middle ring to the table) and the kite between two table corners
    const s = [M[i], M[j], T[i]];
    const k = [T[(i - 1 + n) % n], M[i], T[i]];
    const fs = fire && i % 3 === 1 ? FIRE[i % FIRE.length] : ramp([dk, md, lt, '#ffffff'], lit(s, 0.15));
    facets += `<path d="${polyD(s)}" fill="${fs}"/>`;
    facets += `<path d="${polyD(k)}" fill="${ramp([dk, md, lt, glow], lit(k, -0.05))}"/>`;
  }
  // the table shows the pavilion underneath: light and dark arrows from its corners to the middle
  let tableFacets = '';
  for (let i = 0; i < n; i++) {
    const tri = [T[i], T[(i + 1) % n], c];
    const f = lit(tri, 0) * 0.55 + (i % 2 ? 0.42 : 0.02);
    tableFacets += `<path d="${polyD(tri)}" fill="${ramp([deep, dk, md, lt, '#ffffff'], f)}"/>`;
  }
  // thin lines along the facet edges, light on the lit side
  let lines = '';
  for (let i = 0; i < n; i++) {
    lines += `M${P(outline[i])} L${P(M[i])} L${P(T[i])} M${P(M[i])} L${P(T[(i - 1 + n) % n])} `;
  }
  const sparkle = (x, y, r) =>
    `<path d="M${x} ${y - r} Q ${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y} Q ${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r} Q ${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y} Q ${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r} Z" fill="#fff"/>`;
  const size = Math.max(...outline.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
  return {
    defs: `${G.radial(`${id}Tab`, [[0, '#ffffff', 0.75], [0.4, lt, 0.35], [1, md, 0]], { cx: 0.3, cy: 0.26, r: 0.9 })}
      ${G.radial(`${id}Glow`, [[0, glow, 0.75], [0.6, md, 0.25], [1, md, 0]])}`,
    body: `<path d="${polyD(outline)}" fill="${deep}"/>
      ${facets}
      <path d="${lines}" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="${(size * 0.012).toFixed(2)}"/>
      ${tableFacets}
      <path d="${polyD(T)}" fill="url(#${id}Tab)"/>
      <path d="${polyD(T)}" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="${(size * 0.018).toFixed(2)}"/>
      <path d="${polyD(outline)}" fill="none" stroke="${deep}" stroke-width="${(size * 0.045 * edge).toFixed(2)}" stroke-linejoin="round"/>
      <path d="${polyD(outline)}" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="${(size * 0.015).toFixed(2)}" stroke-linejoin="round"/>
      ${sparkle(c[0] - size * 0.32, c[1] - size * 0.36, size * 0.2)}
      ${sparkle(c[0] + size * 0.4, c[1] + size * 0.22, size * 0.1)}
      <circle cx="${c[0] - size * 0.08}" cy="${c[1] - size * 0.2}" r="${size * 0.05}" fill="#fff" opacity="0.85"/>`,
  };
}

/** Outlines: a round brilliant, a heart and a pear (point up), centred on c with radius r. */
function roundOutline(c, r, n = 16) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
  });
}
function heartOutline(c, r, n = 22) {
  // the classic heart curve, scaled to r and moved so its middle sits on c
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    pts.push([c[0] + (x / 17) * r, c[1] + ((y + 2.5) / 17) * r]);
  }
  return pts;
}
function pearOutline(c, r, n = 20) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    // a teardrop: round at the bottom, a point at the top
    const x = Math.sin(t) * (0.5 - 0.5 * Math.cos(t)) ** 0.85 * 0.78;
    const y = -Math.cos(t);
    pts.push([c[0] + x * r * 1.05, c[1] + y * r * 1.06 + r * 0.06]);
  }
  return pts;
}

// ---------------------------------------------------------------------------------------------------------------------
// the golden peacock

/**
 * A golden peacock facing us with its tail fanned behind it: rows of feathers with jewelled eyes, a gold body with a teal
 * sheen, folded wings, a slender neck and the crest. (cx, cy) is the base of the fan (the bird's breast), R the fan's radius.
 * `id` keeps the gradients apart when one picture holds two birds. Returns { defs, body }.
 */
function peacock(id, cx, cy, R, { spread = 112, rows = [[0.98, 19], [0.76, 15], [0.54, 11]], detail = 1 } = {}) {
  const deg = Math.PI / 180;
  let fan = '';
  // the soft golden haze of the fan
  fan += `<path d="M${cx} ${cy} L ${P(polar(cx, cy, R * 1.04, -spread - 4))} A ${R * 1.04} ${R * 1.04} 0 0 1 ${P(polar(cx, cy, R * 1.04, spread + 4))} Z" fill="url(#${id}Haze)"/>`;
  rows.forEach(([k, count], row) => {
    for (let i = 0; i < count; i++) {
      const a = -spread + (2 * spread * (i + 0.5)) / count + (row % 2 ? 0 : 0);
      const eye = polar(cx, cy, R * k, a);
      const len = R * k;
      // the vane: a long leaf from near the body to just past the eye
      const w = (R * 0.075 + (R * 0.05 * (rows.length - row)) / rows.length) * (k + 0.3);
      const base = polar(cx, cy, R * 0.16, a);
      const tip = polar(cx, cy, len + w * 1.15, a);
      const l1 = polar(cx, cy, len * 0.72, a - (w / len) * 57 * 1.15);
      const r1 = polar(cx, cy, len * 0.72, a + (w / len) * 57 * 1.15);
      fan += `<path d="M${P(base)} Q ${P(l1)} ${P(tip)} Q ${P(r1)} ${P(base)} Z" fill="url(#${id}Vane)" opacity="${(0.9 - row * 0.06).toFixed(2)}"/>`;
      fan += `<path d="M${P(base)} L ${P(tip)}" stroke="url(#${id}Shaft)" stroke-width="${(R * 0.008 * detail + 0.25).toFixed(2)}"/>`;
      // the eye: gold, emerald, teal, sapphire and a dark heart, turned along the feather
      const ex = eye[0];
      const ey = eye[1];
      const s = w * 0.95;
      fan += `<g transform="translate(${ex.toFixed(2)} ${ey.toFixed(2)}) rotate(${a.toFixed(1)})">
        <ellipse rx="${(s * 1.05).toFixed(2)}" ry="${(s * 1.3).toFixed(2)}" fill="url(#${id}EyeGold)"/>
        <ellipse cy="${(s * 0.06).toFixed(2)}" rx="${(s * 0.8).toFixed(2)}" ry="${(s * 1.02).toFixed(2)}" fill="#14a86a"/>
        <ellipse cy="${(s * 0.12).toFixed(2)}" rx="${(s * 0.6).toFixed(2)}" ry="${(s * 0.76).toFixed(2)}" fill="#19c8c0"/>
        <ellipse cy="${(s * 0.18).toFixed(2)}" rx="${(s * 0.42).toFixed(2)}" ry="${(s * 0.52).toFixed(2)}" fill="url(#${id}EyeBlue)"/>
        <path d="M0 ${(-s * 0.1).toFixed(2)} C ${(s * 0.26).toFixed(2)} ${(s * 0.02).toFixed(2)} ${(s * 0.22).toFixed(2)} ${(s * 0.42).toFixed(2)} 0 ${(s * 0.5).toFixed(2)} C ${(-s * 0.22).toFixed(2)} ${(s * 0.42).toFixed(2)} ${(-s * 0.26).toFixed(2)} ${(s * 0.02).toFixed(2)} 0 ${(-s * 0.1).toFixed(2)} Z" fill="#160a4a"/>
        <ellipse cx="${(-s * 0.3).toFixed(2)}" cy="${(-s * 0.55).toFixed(2)}" rx="${(s * 0.22).toFixed(2)}" ry="${(s * 0.12).toFixed(2)}" fill="#fff" opacity="0.6"/>
      </g>`;
    }
  });
  // the bird: wings, body, neck, head, crest (in units of the fan's radius)
  const u = R / 100;
  const X = (dx) => (cx + dx * u).toFixed(2);
  const Y = (dy) => (cy + dy * u).toFixed(2);
  // the bird, front on: folded wings behind an egg-shaped breast, a slender curving neck and a small head turned to its right
  const pts = (list) => list.map(([dx, dy]) => [cx + dx * u, cy + dy * u]);
  const wing = (sg) =>
    L_smooth(pts([[sg * 4.5, -25], [sg * 13, -21], [sg * 19.5, -9], [sg * 22, 6], [sg * 20.5, 22], [sg * 14.5, 34], [sg * 6, 38.5], [sg * 4.5, 12]]), true);
  const wingLines = (sg) =>
    [[[sg * 9, -17], [sg * 16, -7], [sg * 19, 6]], [[sg * 9, -4], [sg * 16, 8], [sg * 18, 21]], [[sg * 8, 10], [sg * 14, 22], [sg * 14, 33]]]
      .map((l) => L_smooth(pts(l)))
      .join(' ');
  // the neck flows into the breast: one outline, so no seam shows where they meet
  const body = L_smooth(pts([[-1.5, -55], [-2.4, -47], [-3.8, -38], [-5.4, -30], [-8.4, -22], [-11.4, -12], [-12.6, 2], [-11.6, 17], [-7.6, 28.5], [0, 33.5], [7.6, 28.5], [11.6, 17], [12.6, 2], [11.4, -12], [8.8, -22], [6.6, -30], [5.2, -38], [5.6, -48], [5.6, -56]]), true);
  const head = L_smooth(pts([[-3, -60], [0, -65], [5, -65.5], [9, -62], [9, -57], [5, -54.5], [0, -55], [-2.6, -57]]), true);
  const beak = `M${X(8.6)} ${Y(-61.4)} L ${X(15)} ${Y(-58.8)} L ${X(8.8)} ${Y(-57.2)} Z`;
  let crest = '';
  [-22, -11, 0, 11, 22].forEach((d, i) => {
    const base = [cx + 3 * u, cy - 65 * u];
    const tip = polar(base[0], base[1], (12 + (i % 2) * 2.5) * u, d);
    crest += `<path d="M${P(base)} L ${P(tip)}" stroke="url(#${id}Shaft)" stroke-width="${(0.8 * u).toFixed(2)}"/><ellipse cx="${tip[0].toFixed(2)}" cy="${tip[1].toFixed(2)}" rx="${(1.9 * u).toFixed(2)}" ry="${(2.5 * u).toFixed(2)}" fill="#19c8c0" stroke="url(#${id}Shaft)" stroke-width="${(0.6 * u).toFixed(2)}" transform="rotate(${d} ${tip[0].toFixed(2)} ${tip[1].toFixed(2)})"/>`;
  });
  // feather scales on the breast
  let scales = '';
  for (let r = 0; r < 4; r++)
    for (let k = -2; k <= 2; k++) {
      const x = cx + (k * 5.2 + (r % 2) * 2.6) * u;
      const y = cy + (-8 + r * 8.5) * u;
      if (Math.abs(k * 5.2 + (r % 2) * 2.6) > 11.5 - r * 1.2) continue;
      scales += `M${(x - 2.6 * u).toFixed(2)} ${y.toFixed(2)} Q ${x.toFixed(2)} ${(y + 4 * u).toFixed(2)} ${(x + 2.6 * u).toFixed(2)} ${y.toFixed(2)} `;
    }
  return {
    defs: `${G.radial(`${id}Haze`, [[0.15, '#ffd86a', 0.55], [0.75, '#c88a10', 0.18], [1, '#c88a10', 0]], { cx: 0.5, cy: 1, r: 1 })}
      ${G.gradient(`${id}Vane`, [[0, '#fff2b0'], [0.45, '#e6b23a'], [1, '#7a4a06']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
      ${G.gradient(`${id}Shaft`, [[0, '#fff6c8'], [1, '#d09a20']])}
      ${G.radial(`${id}EyeGold`, [[0.55, '#ffe080'], [1, '#a86a08']])}
      ${G.radial(`${id}EyeBlue`, [[0, '#7fb6ff'], [0.6, '#2a56e0'], [1, '#1a1a8a']], { cx: 0.4, cy: 0.35, r: 0.7 })}
      ${G.radial(`${id}Body`, [[0, '#7ff0ff'], [0.35, '#1fb0d8'], [0.75, '#1a4cc0'], [1, '#14207a']], { cx: 0.4, cy: 0.3, r: 0.8 })}
      ${G.gradient(`${id}Neck`, [[0, '#4ae0f0'], [0.45, '#1a8ce8'], [1, '#1c3ab0']], { x1: 0, y1: 0, x2: 1, y2: 0.3 })}
      ${G.gradient(`${id}Wing`, [[0, '#fff0a8'], [0.35, '#e6b030'], [0.75, '#a86a10'], [1, '#5a3204']], { x1: 0, y1: 0, x2: 0, y2: 1 })}`,
    body: `<g>${fan}</g>
      <g filter="url(#gDrop)">
        <g filter="url(#gBevSoft)"><path d="${wing(1)}" fill="url(#${id}Wing)"/><path d="${wing(-1)}" fill="url(#${id}Wing)"/></g>
        <path d="${wingLines(1)} ${wingLines(-1)}" fill="none" stroke="#5a3204" stroke-opacity="0.55" stroke-width="${(0.7 * u).toFixed(2)}"/>
        <g filter="url(#gBevSoft)"><path d="${body}" fill="url(#${id}Body)"/></g>
        <path d="${scales}" fill="none" stroke="#bff8ff" stroke-opacity="0.5" stroke-width="${(0.7 * u).toFixed(2)}"/>
        <g filter="url(#gBevSoft)"><path d="${head}" fill="url(#${id}Neck)"/></g>
        <path d="${L_smooth(pts([[-1.4, -52], [-3.2, -40], [-5, -28], [-5.6, -16]]))}" fill="none" stroke="#bff8ff" stroke-opacity="0.45" stroke-width="${(0.9 * u).toFixed(2)}"/>
        ${crest}
        <path d="${beak}" fill="#ffe7a0" stroke="#8a5a10" stroke-width="${(0.5 * u).toFixed(2)}"/>
        <path d="M${X(0.6)} ${Y(-61.6)} C ${X(2.6)} ${Y(-64)} ${X(6.4)} ${Y(-63.6)} ${X(8)} ${Y(-61)}" fill="none" stroke="#fff" stroke-width="${(1.4 * u).toFixed(2)}" stroke-linecap="round"/>
        <path d="M${X(1.4)} ${Y(-57.6)} C ${X(3.4)} ${Y(-56.4)} ${X(6)} ${Y(-56.6)} ${X(7.6)} ${Y(-58)}" fill="none" stroke="#fff" stroke-width="${(1 * u).toFixed(2)}" stroke-linecap="round" opacity="0.85"/>
        <circle cx="${X(5)}" cy="${Y(-60.2)}" r="${(1.45 * u).toFixed(2)}" fill="#120830"/>
        <circle cx="${X(4.6)}" cy="${Y(-60.7)}" r="${(0.5 * u).toFixed(2)}" fill="#fff"/>
      </g>`,
  };
}

/** The point at radius r from (cx, cy), `deg` degrees clockwise from straight up. */
function polar(cx, cy, r, deg) {
  const a = (deg * Math.PI) / 180;
  return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
}

/** Every def the pieces share: the Garuda gold, bevels and shadows, and the Cinzel fonts. */
const sharedDefs = () => G.goldDefs() + fontDefs();

module.exports = { ...G, gameName, wheelRings, fontDefs, sharedDefs, JEWELS, ramp, polyD, mix, facetGem, roundOutline, heartOutline, pearOutline, peacock, polar };
