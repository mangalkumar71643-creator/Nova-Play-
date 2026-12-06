// The look of the newer games' Home tiles, made to sit beside the older painted ones (Teen Patti, Vortex, Mines, Aviator…):
// a lit scene that fills the tile, the game's name in thick 3D letters (a dark outline, an extrusion stepping down, a face
// lit by a bevel, a gloss over its top half and glints) over a dark band, a glowing rim and the ★ NEW badge.
// Every game's icon.js draws its own scene and builds the tile with `tile()`. The tile is 171 x 175 units, drawn at 2x:
// 342 x 350 px, the size and shape of the other icons (assets/icons/*.webp).
const fs = require('fs');
const path = require('path');
const L = require('../jaguar/_lib');

const ART = path.resolve(__dirname, '..');
const MOBILE = path.resolve(ART, '..', '..');
const W = 171;
const H = 175;
/** The rim's centre line runs INSET from the edge, its corners rounded by R. */
const INSET = 1.7;
const R = 15;

/** Fonts of the names (all SIL OFL): the file and its weight. Only the ones a tile uses are embedded. */
const FONTS = {
  'Lilita One': ['scripts/art/tiles/fonts/lilita-one-latin-400-normal.woff2', 400],
  'Titan One': ['scripts/art/tiles/fonts/titan-one-latin-400-normal.woff2', 400],
  Montserrat: ['assets/fonts/Montserrat_900Black.ttf', 900],
  Cinzel: ['scripts/art/gemwheel/fonts/cinzel-latin-900-normal.woff2', 900],
  'Cinzel Decorative': ['scripts/art/gemwheel/fonts/cinzel-decorative-latin-900-normal.woff2', 900],
  Rye: ['scripts/art/bisonways/fonts/rye-latin-400-normal.woff2', 400],
  'Alfa Slab One': ['scripts/art/bisonways/fonts/alfa-slab-one-latin-400-normal.woff2', 400],
  'Black Ops One': ['scripts/art/bullwheel/fonts/black-ops-one-latin-400-normal.woff2', 400],
  'Russo One': ['scripts/art/bullwheel/fonts/russo-one-latin-400-normal.woff2', 400],
  'Rozha One': ['scripts/art/kismattota/fonts/rozha-one-latin-400-normal.woff2', 400],
  'Yatra One': ['scripts/art/kismattota/fonts/yatra-one-latin-400-normal.woff2', 400],
};
function fontFaces(families) {
  return `<style>${[...new Set(families)]
    .map((f) => {
      const [file, weight] = FONTS[f];
      const ttf = file.endsWith('.ttf');
      const data = fs.readFileSync(path.join(MOBILE, file)).toString('base64');
      return `@font-face{font-family:'${f}';font-weight:${weight};src:url(data:font/${ttf ? 'ttf' : 'woff2'};base64,${data}) format('${ttf ? 'truetype' : 'woff2'}')}`;
    })
    .join('')}</style>`;
}

/** A picture of the app (assets/…) to draw into a tile. */
const asset = (rel) => `data:image/${rel.endsWith('.png') ? 'png' : 'webp'};base64,` + fs.readFileSync(path.join(MOBILE, 'assets', rel)).toString('base64');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const f2 = (n) => Number(n).toFixed(2);

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mixColor = (a, b, k) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * k));

/**
 * Looks of the name: the face from top to bottom, the extrusion from just under the face to its deepest step, the outline and
 * how strong the gloss is.
 */
// The face gradient runs over the capitals only (0 = their top, 1 = the baseline): bright above, a darker "horizon" just past
// the middle and a warm light coming back at the bottom, as on the older tiles' gold names.
const STYLES = {
  gold: {
    face: [[0, '#fffbe6'], [0.16, '#fff0a0'], [0.36, '#ffd948'], [0.5, '#ffc21e'], [0.53, '#f39a0c'], [0.74, '#d96f04'], [0.9, '#b35200'], [1, '#e89322']],
    extrude: ['#a24e04', '#3e1500'],
    edge: '#2a0b00',
    gloss: 0.55,
  },
  fire: {
    face: [[0, '#fffbe0'], [0.18, '#fff07a'], [0.4, '#ffc72a'], [0.52, '#ffa312'], [0.55, '#ff7a0c'], [0.78, '#e8400a'], [0.92, '#b82404'], [1, '#ff8a2a']],
    extrude: ['#8e1c00', '#340600'],
    edge: '#260300',
    gloss: 0.5,
  },
  silver: {
    face: [[0, '#ffffff'], [0.2, '#f3f7fc'], [0.46, '#c9d3e2'], [0.52, '#8c98ad'], [0.75, '#66738a'], [0.9, '#4c576b'], [1, '#b9c4d6']],
    extrude: ['#3e495d', '#10151f'],
    edge: '#090d15',
    gloss: 0.6,
  },
  white: {
    face: [[0, '#ffffff'], [0.48, '#fdf8f4'], [0.54, '#f0e2da'], [0.85, '#dccbc2'], [1, '#fff6f0']],
    extrude: ['#a1121a', '#3a0306'],
    edge: '#2a0306',
    gloss: 0.35,
  },
  ice: {
    face: [[0, '#ffffff'], [0.2, '#e6fbff'], [0.45, '#9fe6ff'], [0.52, '#4cb8f5'], [0.78, '#1f78d6'], [0.92, '#14509e'], [1, '#7fd0ff']],
    extrude: ['#173f8a', '#071338'],
    edge: '#06102c',
    gloss: 0.55,
  },
  emerald: {
    face: [[0, '#f4fff2'], [0.2, '#c8ffb8'], [0.45, '#5fe07a'], [0.52, '#22b04c'], [0.78, '#0d7f36'], [0.92, '#065a26'], [1, '#47c76a']],
    extrude: ['#0a4d22', '#021a0a'],
    edge: '#021407',
    gloss: 0.55,
  },
  pink: {
    face: [[0, '#fff4fb'], [0.18, '#ffd0ef'], [0.42, '#ff86d8'], [0.52, '#ff4fbc'], [0.55, '#e81a96'], [0.8, '#b00c6e'], [0.92, '#80024c'], [1, '#ff70c8']],
    extrude: ['#7a0a4a', '#2a0018'],
    edge: '#22000f',
    gloss: 0.5,
  },
  red: {
    face: [[0, '#fff2ec'], [0.18, '#ffc2a8'], [0.42, '#ff6a4a'], [0.52, '#f2321e'], [0.55, '#d01a10'], [0.8, '#9a0a06'], [0.92, '#6e0402'], [1, '#ff5a3a']],
    extrude: ['#6a0604', '#240100'],
    edge: '#1c0100',
    gloss: 0.5,
  },
};

/** A four-pointed glint: two thin diamonds and a soft core. */
function sparkle(x, y, s, color = '#fff', opacity = 1) {
  const a = s, b = s * 0.16;
  return `<g transform="translate(${f2(x)} ${f2(y)})" opacity="${opacity}">
    <circle r="${f2(s * 0.42)}" fill="${color}" opacity="0.35" filter="url(#kGlintBlur)"/>
    <path d="M0 ${-a} L${b} ${-b} L${a} 0 L${b} ${b} L0 ${a} L${-b} ${b} L${-a} 0 L${-b} ${-b} Z" fill="${color}"/>
    <path d="M0 ${f2(-a * 0.55)} L${f2(b * 0.6)} 0 L0 ${f2(a * 0.55)} L${f2(-b * 0.6)} 0 Z" fill="#fff" transform="rotate(45)"/>
  </g>`;
}

/**
 * The name in thick 3D letters, one group per line: a soft shadow, the extrusion (copies stepping down, lighter near the face),
 * the outline, the face (a top-to-bottom gradient lit by a bevel), a gloss over its top half. Each line is shrunk to fit `max`
 * units once the fonts are in (window.__afterFonts, which build.js runs before taking the picture).
 * lines: [{ text, y (baseline), size, font, ls (letter spacing), max, x, cap (height of the capitals in ems), style, skew }]
 */
function title3D(id, lines, { style = 'gold', outline = 2.4, depth = 3.2, step = 0.4, glints = [], shadow = 0.8, shine = 0.55 } = {}) {
  const pick = (st) => (typeof st === 'string' ? STYLES[st] : st);
  let defs =
    L.bevel(`${id}-bevel`, { rel: 0.55, depth: 2.2, shine, shade: 0.22, exp: 16, az: 250, el: 58 }) +
    `<filter id="${id}-soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="1.5"/></filter>`;
  let body = '';
  const steps = Math.max(1, Math.round(depth / step));
  const stops = (list) => list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
  lines.forEach((ln, i) => {
    // cap: the height of the capitals in ems (the face gradient and the gloss are laid over them)
    const { text, y, size, font, ls = 0, max = 156, x = W / 2, weight = FONTS[font][1], cap = 0.7 } = ln;
    const S = pick(ln.style ?? style);
    const top = y - size * cap;
    defs += `<linearGradient id="${id}-face${i}" gradientUnits="userSpaceOnUse" x1="0" y1="${f2(top)}" x2="0" y2="${f2(y + size * 0.03)}">${stops(S.face)}</linearGradient>`;
    defs += `<linearGradient id="${id}-gloss${i}" gradientUnits="userSpaceOnUse" x1="0" y1="${f2(top)}" x2="0" y2="${f2(top + size * cap * 0.5)}">${stops([[0, '#fff', S.gloss], [0.7, '#fff', S.gloss * 0.25], [1, '#fff', 0]])}</linearGradient>`;
    const t = (extra) => `<text x="${f2(x)}" y="${f2(y)}" text-anchor="middle" font-family="${font}" font-weight="${weight}" font-size="${f2(size)}" letter-spacing="${ls}" ${extra}>${esc(text)}</text>`;
    const sw = outline * 2;
    let g = `<g filter="url(#${id}-soft)" opacity="${shadow}">${t(`fill="#000" stroke="#000" stroke-width="${f2(sw + 1.4)}" stroke-linejoin="round" transform="translate(0 ${f2(depth + 1.6)})"`)}</g>`;
    // the dark contour around the whole block, then the block itself
    for (let k = steps; k >= 1; k--) g += t(`fill="${S.edge}" stroke="${S.edge}" stroke-width="${f2(sw + 1)}" stroke-linejoin="round" transform="translate(0 ${f2(k * step)})"`);
    for (let k = steps; k >= 1; k--) {
      const c = mixColor(S.extrude[0], S.extrude[1], (k - 1) / Math.max(1, steps - 1));
      g += t(`fill="${c}" stroke="${c}" stroke-width="${f2(sw - 0.6)}" stroke-linejoin="round" transform="translate(0 ${f2(k * step)})"`);
    }
    g += t(`fill="${S.edge}" stroke="${S.edge}" stroke-width="${f2(sw)}" stroke-linejoin="round"`);
    g += t(`class="face" fill="url(#${id}-face${i})" filter="url(#${id}-bevel)"`);
    defs += `<clipPath id="${id}-c${i}">${t('')}</clipPath>`;
    g += `<g clip-path="url(#${id}-c${i})"><rect x="0" y="${f2(top - 1)}" width="${W * 2}" height="${f2(size * cap * 0.5 + 1)}" fill="url(#${id}-gloss${i})"/></g>`;
    // skew: a slant in degrees (a fast look), round the line's centre
    if (ln.skew) g = `<g transform="translate(${f2(x)} ${f2(y)}) skewX(${-ln.skew}) translate(${f2(-x)} ${f2(-y)})">${g}</g>`;
    body += `<g data-fit="${max}" data-cx="${f2(x)}" data-cy="${f2(y)}">${g}</g>`;
  });
  body += glints.map(([gx, gy, s]) => sparkle(gx, gy, s)).join('');
  return { defs, body };
}

/** Shrinks each name line that came out wider than its room (run by build.js once the fonts are in). */
const FIT_SCRIPT = `<script>window.__afterFonts = function () {
  document.querySelectorAll('g[data-fit]').forEach(function (g) {
    var face = g.querySelector('.face');
    var w = face ? face.getBBox().width : 0, max = +g.getAttribute('data-fit');
    if (w > max) {
      var k = max / w, cx = +g.getAttribute('data-cx'), cy = +g.getAttribute('data-cy');
      g.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + k + ') translate(' + -cx + ' ' + -cy + ')');
    }
  });
};</script>`;

/** Metal of the rim (a diagonal gradient) and the colour of its glow. */
const RIMS = {
  gold: { stops: [[0, '#fff7cf'], [0.22, '#ffd44e'], [0.48, '#b8700a'], [0.7, '#ffe48f'], [1, '#9a5806']], glow: '#ffb52e' },
  pink: { stops: [[0, '#ffe0f6'], [0.25, '#ff5fcf'], [0.5, '#b3127f'], [0.72, '#ff8fe0'], [1, '#8a0a60']], glow: '#ff3fbf' },
  cyan: { stops: [[0, '#e6fdff'], [0.25, '#4fe3ff'], [0.5, '#0a7ab8'], [0.72, '#8ff0ff'], [1, '#06508a']], glow: '#28d4ff' },
  red: { stops: [[0, '#ffe2d6'], [0.25, '#ff5a3a'], [0.5, '#a3140a'], [0.72, '#ff9a6a'], [1, '#7a0a04']], glow: '#ff4a1e' },
  purple: { stops: [[0, '#f3e2ff'], [0.25, '#b46bff'], [0.5, '#5a1aa8'], [0.72, '#d6a6ff'], [1, '#3c0c78']], glow: '#a54dff' },
  green: { stops: [[0, '#e3ffe9'], [0.25, '#45e07a'], [0.5, '#0b7a3a'], [0.72, '#9af5b6'], [1, '#05542a']], glow: '#2fd36a' },
  orange: { stops: [[0, '#fff0d6'], [0.25, '#ffa040'], [0.5, '#b4500a'], [0.72, '#ffc080'], [1, '#7a3004']], glow: '#ff8a1e' },
};

/** The rim: a soft glow, a bright metal band, a thin dark line inside it and a highlight along its top. */
function rim(kind = 'gold') {
  const K = RIMS[kind];
  const w = W - INSET * 2, h = H - INSET * 2;
  const defs =
    L.gradient('kRim', K.stops, { x1: 0, y1: 0, x2: 1, y2: 1 }) +
    L.gradient('kRimHi', [[0, '#fff', 0], [0.5, '#fff', 0.95], [1, '#fff', 0]], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
    `<filter id="kRimGlow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.6"/></filter>`;
  const body = `
    <rect x="${INSET}" y="${INSET}" width="${f2(w)}" height="${f2(h)}" rx="${R}" fill="none" stroke="${K.glow}" stroke-width="3.6" opacity="0.75" filter="url(#kRimGlow)"/>
    <rect x="${INSET}" y="${INSET}" width="${f2(w)}" height="${f2(h)}" rx="${R}" fill="none" stroke="url(#kRim)" stroke-width="2.5"/>
    <rect x="${INSET + 1.6}" y="${INSET + 1.6}" width="${f2(w - 3.2)}" height="${f2(h - 3.2)}" rx="${R - 1.6}" fill="none" stroke="#000" stroke-opacity="0.55" stroke-width="0.8"/>
    <path d="M${INSET + R + 6} ${INSET} H${W - INSET - R - 6}" stroke="url(#kRimHi)" stroke-width="0.9" stroke-linecap="round"/>`;
  return { defs, body };
}

/** The ★ NEW badge of the older tiles: a green pill with a white star. */
function badgeNew(x = 7, y = 7) {
  const star = (cx, cy, r) => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      pts.push(`${f2(cx + Math.cos(a) * rr)} ${f2(cy + Math.sin(a) * rr)}`);
    }
    return `M${pts.join(' L')} Z`;
  };
  return `<g transform="translate(${x} ${y})" filter="url(#kBadgeShadow)">
    <rect width="45" height="16" rx="8" fill="url(#kBadge)" stroke="#d9ffe4" stroke-width="0.9"/>
    <rect x="2" y="1.4" width="41" height="5.6" rx="2.8" fill="#fff" opacity="0.28"/>
    <path d="${star(9.2, 8.2, 5.2)}" fill="#fff"/>
    <text x="28.6" y="12.3" text-anchor="middle" font-family="Lilita One" font-size="11.6" letter-spacing="0.5" fill="#fff" stroke="#0a5a24" stroke-width="0.5" paint-order="stroke">NEW</text>
  </g>`;
}
const badgeDefs = () =>
  L.gradient('kBadge', [[0, '#5ef07c'], [0.5, '#1fb84a'], [1, '#0d8a33']]) +
  `<filter id="kBadgeShadow" x="-20%" y="-30%" width="140%" height="180%"><feDropShadow dx="0" dy="1" stdDeviation="0.9" flood-opacity="0.55"/></filter>`;

/** Sun rays from (cx, cy): n wedges fading out towards r. */
function rays(id, cx, cy, r, n, color, { opacity = 0.35, width = 0.5, rot = 0 } = {}) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = ((i - width / 2) / n) * Math.PI * 2 + (rot * Math.PI) / 180, a1 = ((i + width / 2) / n) * Math.PI * 2 + (rot * Math.PI) / 180;
    d += `M${f2(cx)} ${f2(cy)} L${f2(cx + Math.cos(a0) * r)} ${f2(cy + Math.sin(a0) * r)} L${f2(cx + Math.cos(a1) * r)} ${f2(cy + Math.sin(a1) * r)} Z `;
  }
  const defs = `<radialGradient id="${id}-f" gradientUnits="userSpaceOnUse" cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(r)}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="0.55" stop-color="${color}" stop-opacity="${f2(opacity * 0.45)}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
  return { defs, body: `<path d="${d}" fill="url(#${id}-f)"/>` };
}

/** A soft round light. */
function glow(id, cx, cy, rx, ry, color, opacity = 0.8) {
  return {
    defs: `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(rx)}" gradientTransform="translate(${f2(cx)} ${f2(cy)}) scale(1 ${f2(ry / rx)}) translate(${f2(-cx)} ${f2(-cy)})"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="0.45" stop-color="${color}" stop-opacity="${f2(opacity * 0.42)}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
    body: `<ellipse cx="${f2(cx)}" cy="${f2(cy)}" rx="${f2(rx)}" ry="${f2(ry)}" fill="url(#${id})"/>`,
  };
}

/** Out-of-focus lights: [[x, y, r, colour, opacity]]. */
const bokeh = (list) => list.map(([x, y, r, c, o = 0.5]) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${c}" opacity="${o}" filter="url(#kBokeh)"/>`).join('');

/**
 * A gold coin seen at an angle: the edge under the face (milled), the face with a raised ring and a star, a shine.
 * tilt: how flat it looks (1 = facing us), rot: its turn in degrees.
 */
function coin(cx, cy, r, { tilt = 0.62, rot = 0, blur = 0 } = {}) {
  const ry = r * tilt, t = r * 0.2;
  const star = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.2 : r * 0.46;
    star.push(`${f2(Math.cos(a) * rr)} ${f2(Math.sin(a) * rr * tilt)}`);
  }
  let ridges = '';
  for (let i = 0; i < 22; i++) {
    const a = Math.PI * (i / 21);
    const x = -Math.cos(a) * r;
    ridges += `<line x1="${f2(x)}" y1="${f2(Math.sin(a) * ry)}" x2="${f2(x)}" y2="${f2(Math.sin(a) * ry + t)}" stroke="#7a4300" stroke-width="0.35" opacity="0.6"/>`;
  }
  return `<g transform="translate(${f2(cx)} ${f2(cy)}) rotate(${rot})"${blur ? ` filter="url(#kCoinBlur)"` : ''}>
    <ellipse cx="0" cy="${f2(t * 0.9)}" rx="${f2(r * 1.02)}" ry="${f2(ry * 1.04)}" fill="#000" opacity="0.35" filter="url(#kGlintBlur)"/>
    <path d="M${f2(-r)} 0 A${f2(r)} ${f2(ry)} 0 0 0 ${f2(r)} 0 L${f2(r)} ${f2(t)} A${f2(r)} ${f2(ry)} 0 0 1 ${f2(-r)} ${f2(t)} Z" fill="url(#kCoinEdge)"/>
    ${ridges}
    <ellipse cx="0" cy="0" rx="${f2(r)}" ry="${f2(ry)}" fill="url(#kCoinFace)" stroke="#8a4f00" stroke-width="0.45"/>
    <ellipse cx="0" cy="0" rx="${f2(r * 0.78)}" ry="${f2(ry * 0.78)}" fill="url(#kCoinIn)" stroke="#fff3b8" stroke-width="0.5" stroke-opacity="0.8"/>
    <path d="M${star.join(' L')} Z" fill="url(#kCoinFace)" stroke="#9a5a00" stroke-width="0.4" transform="translate(0 ${f2(r * 0.02)})"/>
    <ellipse cx="${f2(-r * 0.32)}" cy="${f2(-ry * 0.42)}" rx="${f2(r * 0.38)}" ry="${f2(ry * 0.2)}" fill="#fff" opacity="0.55" transform="rotate(-18 ${f2(-r * 0.32)} ${f2(-ry * 0.42)})"/>
  </g>`;
}
const coinDefs = () =>
  L.gradient('kCoinFace', [[0, '#fff6c6'], [0.3, '#ffd34a'], [0.65, '#e89a12'], [1, '#b86a04']], { x1: 0, y1: 0, x2: 0.6, y2: 1 }) +
  L.gradient('kCoinIn', [[0, '#f0a920'], [0.5, '#ffd755'], [1, '#fff0a6']], { x1: 0, y1: 0, x2: 0.4, y2: 1 }) +
  L.gradient('kCoinEdge', [[0, '#c27606'], [0.5, '#ffcf4a'], [1, '#8a4f00']], { x1: 0, y1: 0, x2: 1, y2: 0 });

/** The dark band the name stands on: clear at `from`, `color` at the bottom. */
function band(id, from, color, opacity = 0.9) {
  return {
    defs: L.gradient(id, [[0, color, 0], [0.45, color, opacity * 0.7], [1, color, opacity]]),
    body: `<rect x="0" y="${f2(from)}" width="${W}" height="${f2(H - from)}" fill="url(#${id})"/>`,
  };
}

/**
 * A Home tile module for build.js. scene() returns { defs, body } drawn inside the tile's shape; name: { lines, ...title3D
 * options }; rim: one of RIMS; badge: 'new' or none; fonts: the families the tile writes with.
 */
function tile({ out, fonts = [], scene, name, rim: rimKind = 'gold', badge = 'new' }) {
  return {
    width: W,
    height: H,
    scale: 2,
    out,
    quality: 90,
    svg: () => {
      const sc = scene();
      const { lines, ...opts } = name;
      const ti = title3D('kName', lines, opts);
      const rm = rim(rimKind);
      const fams = [...fonts, ...lines.map((l) => l.font), ...(badge ? ['Lilita One'] : [])];
      const defs =
        fontFaces(fams) +
        `<clipPath id="kTile"><rect x="${INSET}" y="${INSET}" width="${f2(W - INSET * 2)}" height="${f2(H - INSET * 2)}" rx="${R}"/></clipPath>` +
        `<filter id="kGlintBlur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.2"/></filter>` +
        `<filter id="kBokeh" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.6"/></filter>` +
        `<filter id="kCoinBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="0.9"/></filter>` +
        coinDefs() +
        badgeDefs() +
        sc.defs +
        ti.defs +
        rm.defs;
      const body = `<rect x="${INSET}" y="${INSET}" width="${f2(W - INSET * 2)}" height="${f2(H - INSET * 2)}" rx="${R}" fill="#000"/><g clip-path="url(#kTile)">${sc.body}</g>${rm.body}${ti.body}${sc.over ?? ''}${badge === 'new' ? badgeNew() : ''}${FIT_SCRIPT}`;
      return L.svg(W, H, body, defs);
    },
  };
}

module.exports = { W, H, INSET, R, FONTS, STYLES, RIMS, fontFaces, asset, esc, f2, mixColor, sparkle, title3D, rim, badgeNew, rays, glow, bokeh, coin, band, tile, FIT_SCRIPT, L };
