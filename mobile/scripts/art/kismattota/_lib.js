// Shared pieces for the 5 x 3 fortune-teller slot's art (working name Kismat Tota: a parrot astrologer's tent at night, a
// crescent moon, brass lanterns, velvet drapes and a kundli chart): the Garuda Gold library's gold, bevels and shadows, seeded
// random numbers, the parrot, the kundli, stars and lanterns, and the game's name read from the code.
const fs = require('fs');
const path = require('path');
const G = require('../garuda/_lib');
const K = require('../tiles/_kit');

const MOBILE = path.resolve(__dirname, '..', '..', '..');

/** The game's name as players see it (mobile/src/screens/kismattota/name.ts). */
function gameName() {
  const src = fs.readFileSync(path.join(MOBILE, 'src/screens/kismattota/name.ts'), 'utf8');
  const m = src.match(/KISMAT_TOTA_NAME\s*=\s*'([^']+)'/);
  if (!m) throw new Error('no KISMAT_TOTA_NAME in src/screens/kismattota/name.ts');
  return m[1];
}

/** Seeded random numbers, so a picture is the same every build. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f2 = (n) => (Math.round(n * 100) / 100).toString();

/** Defs most pieces use: soft blurs, drop shadows and a glow. */
const ktDefs = () =>
  `<filter id="ktSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.1"/></filter>
   <filter id="ktSoft2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.6"/></filter>
   <filter id="ktSoft6" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="6"/></filter>
   <filter id="ktDrop" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.4" flood-color="#0a0218" flood-opacity="0.75"/></filter>
   <filter id="ktDropBig" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="3.5" flood-color="#06010f" flood-opacity="0.75"/></filter>`;

// ---------------------------------------------------------------------------------------------------------------------
// The parrot: a rose-ringed parakeet in profile, facing left, in a 200 x 200 box (its feet at about y 160 on a perch the
// caller draws). Options: card (a golden fortune card held in the beak), turban (a small red and gold pagdi), blink.

function parrot(id, { card = false, turban = false, perch = false } = {}) {
  const P = (pts, t = 0.5) => G.smooth(pts, true, t);
  let defs = '';
  defs += G.radial(`${id}Head`, [[0, '#c8ff8a'], [0.35, '#6fdc48'], [0.75, '#249a32'], [1, '#0f5a1e']], { cx: 0.42, cy: 0.36, r: 0.75 });
  defs += G.gradient(`${id}Nape`, [[0, '#6fd2c8', 0], [0.55, '#4cc0d8', 0.65], [1, '#2a8ab8', 0.8]], { x1: 0, y1: 0, x2: 1, y2: 0.4 });
  defs += G.radial(`${id}Body`, [[0, '#d2ff98'], [0.3, '#86e652'], [0.7, '#2aa23a'], [1, '#0e5a20']], { cx: 0.3, cy: 0.35, r: 0.85 });
  defs += G.gradient(`${id}Wing`, [[0, '#4cc63a'], [0.45, '#1f8a2e'], [1, '#0a4a1c']], { x1: 0, y1: 0, x2: 0.4, y2: 1 });
  defs += G.gradient(`${id}Prim`, [[0, '#1f9a6a'], [0.6, '#0e5a4a'], [1, '#06302a']], { x1: 0, y1: 0, x2: 0, y2: 1 });
  defs += G.gradient(`${id}Tail`, [[0, '#2fae62'], [0.4, '#2a9aa8'], [0.85, '#1a6a9a'], [1, '#e8e070']], { x1: 0, y1: 0, x2: 0.6, y2: 1 });
  defs += G.gradient(`${id}Beak`, [[0, '#ff8a6a'], [0.3, '#ff4232'], [0.75, '#c3160e'], [1, '#7a0806']], { x1: 0, y1: 0, x2: 0.3, y2: 1 });
  defs += G.radial(`${id}Iris`, [[0, '#fffbe0'], [0.6, '#ffe58a'], [1, '#e8a020']], { cx: 0.45, cy: 0.4, r: 0.6 });
  defs += G.gradient(`${id}Rose`, [[0, '#ffb8d8'], [0.5, '#ff5aa8'], [1, '#b8186a']], { x1: 0, y1: 0, x2: 1, y2: 1 });
  defs += G.gradient(`${id}Foot`, [[0, '#c8b8b8'], [1, '#6a5a60']]);
  defs += G.gradient(`${id}Perch`, [[0, '#c88a4a'], [0.5, '#7a4418'], [1, '#3a1a06']]);
  defs += G.radial(`${id}Shade`, [[0, '#000', 0], [0.7, '#000', 0], [1, '#000', 0.35]], { cx: 0.38, cy: 0.35, r: 0.75 });

  const OUT = '#062a10';
  let b = '';

  // the long tail first (behind everything): three graduated feathers, the middle pair the longest
  const tailFeather = (x0, y0, x1, y1, w) => {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const pts = [
      [x0 + nx * w, y0 + ny * w],
      [x0 + dx * 0.5 + nx * w * 0.9, y0 + dy * 0.5 + ny * w * 0.9],
      [x1 + nx * w * 0.25, y1 + ny * w * 0.25],
      [x1 + dx * 0.02, y1 + dy * 0.02],
      [x1 - nx * w * 0.25, y1 - ny * w * 0.25],
      [x0 + dx * 0.5 - nx * w * 0.9, y0 + dy * 0.5 - ny * w * 0.9],
      [x0 - nx * w, y0 - ny * w],
    ];
    return `<path d="${P(pts, 0.45)}" fill="url(#${id}Tail)" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M${f2(x0)} ${f2(y0)} L${f2(x1 - dx * 0.04)} ${f2(y1 - dy * 0.04)}" stroke="#0a3a40" stroke-width="0.8" opacity="0.6"/>`;
  };
  b += tailFeather(128, 150, 160, 199, 4.6);
  b += tailFeather(124, 148, 176, 196, 5.2);
  b += tailFeather(130, 146, 190, 186, 4.4);

  // the perch behind the body
  if (perch) b += `<rect x="40" y="158" width="150" height="9" rx="4.5" fill="url(#${id}Perch)" stroke="#2a1004" stroke-width="1"/>`;

  // the body: chest bulging to the left, the back to the right
  const body = [
    [78, 80], [68, 98], [66, 118], [72, 138], [86, 152], [104, 160], [122, 154], [130, 136], [128, 110], [120, 88], [106, 74], [90, 72],
  ];
  b += `<path d="${P(body)}" fill="url(#${id}Body)" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>`;
  b += `<path d="${P(body)}" fill="url(#${id}Shade)"/>`;
  // soft breast feathers
  let breast = '';
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 3; k++) {
      const x = 76 + k * 9 + row * 2, y = 100 + row * 11 + k * 2;
      breast += `M${f2(x - 4)} ${f2(y)} Q ${f2(x)} ${f2(y + 4)} ${f2(x + 4)} ${f2(y)} `;
    }
  }
  b += `<path d="${breast}" fill="none" stroke="#0e5a20" stroke-width="0.8" opacity="0.35" stroke-linecap="round"/>`;

  // feet gripping the perch: a short leg, two toes curled over the front, one round the back, dark claws
  const toe = (d) => `<path d="${d}" fill="none" stroke="#2a1a20" stroke-width="4.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="url(#${id}Foot)" stroke-width="2.7" stroke-linecap="round"/>`;
  const foot = (x) =>
    toe(`M${x} 150 L${x} 157`) +
    toe(`M${x} 157.5 C ${x - 4} 157, ${x - 8} 159, ${x - 8.5} 164`) +
    toe(`M${x - 1} 158 C ${x - 3} 159, ${x - 4.5} 161, ${x - 4.5} 165`) +
    toe(`M${x + 1} 157.5 C ${x + 5} 157.5, ${x + 7} 160, ${x + 6.5} 164`) +
    `<circle cx="${x - 8.5}" cy="164.6" r="1.1" fill="#1a1012"/><circle cx="${x - 4.5}" cy="165.6" r="1.1" fill="#1a1012"/><circle cx="${x + 6.5}" cy="164.6" r="1.1" fill="#1a1012"/>`;
  b += foot(96) + foot(112);

  // the folded wing: scalloped coverts above, long primaries to the tip
  const wing = [[104, 82], [120, 92], [132, 116], [138, 144], [140, 168], [130, 158], [116, 140], [102, 118], [96, 98]];
  b += `<path d="${P(wing)}" fill="url(#${id}Wing)" stroke="${OUT}" stroke-width="1.4" stroke-linejoin="round"/>`;
  // primaries
  let prim = '';
  for (let k = 0; k < 4; k++) {
    const x0 = 112 + k * 5, y0 = 124 + k * 3;
    prim += `<path d="M${x0} ${y0} C ${x0 + 6} ${y0 + 14}, ${x0 + 12} ${y0 + 26}, ${f2(134 + k * 1.6)} ${f2(150 + k * 4.5)}" fill="none" stroke="url(#${id}Prim)" stroke-width="5.2" stroke-linecap="round" opacity="0.95"/>`;
    prim += `<path d="M${x0} ${y0} C ${x0 + 6} ${y0 + 14}, ${x0 + 12} ${y0 + 26}, ${f2(134 + k * 1.6)} ${f2(150 + k * 4.5)}" fill="none" stroke="#032018" stroke-width="0.7" opacity="0.6"/>`;
  }
  b += `<g clip-path="url(#${id}WingClip)">${prim}</g>`;
  defs += `<clipPath id="${id}WingClip"><path d="${P(wing)}"/></clipPath>`;
  // coverts: rows of scallops
  let scal = '';
  for (let row = 0; row < 4; row++) {
    const n = 4 - (row > 2 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const x = 102 + k * 7 + row * 4, y = 94 + row * 8 + k * 2.5;
      scal += `<path d="M${f2(x - 4)} ${f2(y)} Q ${f2(x)} ${f2(y + 6)} ${f2(x + 4)} ${f2(y)}" fill="#8af05a" fill-opacity="0.22" stroke="#0a4a18" stroke-width="0.9" stroke-opacity="0.7"/>`;
    }
  }
  b += `<g clip-path="url(#${id}WingClip)">${scal}</g>`;
  b += `<path d="M104 84 C 116 92, 126 108, 130 126" fill="none" stroke="#d8ffb0" stroke-width="1.4" opacity="0.45" stroke-linecap="round"/>`;

  // the head
  const head = [[60, 44], [66, 32], [80, 26], [96, 30], [106, 42], [108, 60], [102, 74], [86, 80], [70, 76], [60, 64]];
  b += `<path d="${P(head)}" fill="url(#${id}Head)" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>`;
  // the blue-grey sheen on the nape
  b += `<path d="M90 30 C 104 34, 110 50, 106 66 C 100 60, 96 46, 90 30 Z" fill="url(#${id}Nape)" opacity="0.8"/>`;
  b += `<path d="${P(head)}" fill="url(#${id}Shade)" opacity="0.7"/>`;
  // the rose collar on the nape, then the black ring from the chin round the neck
  b += `<path d="M90 76 C 98 74, 104 70, 108 62 C 110 68, 108 76, 102 80 C 98 82, 93 81, 90 79 Z" fill="url(#${id}Rose)" stroke="#5a0a30" stroke-width="0.7"/>`;
  b += `<path d="M62 66 C 66 74, 76 80, 88 77 C 96 75, 102 70, 106 61" fill="none" stroke="#120808" stroke-width="3.2" stroke-linecap="round"/>`;
  // the cheek
  b += `<ellipse cx="80" cy="60" rx="11" ry="8" fill="#c8ff8a" opacity="0.28" filter="url(#ktSoft)"/>`;
  // a golden fortune card held in the beak (behind the beak, its top edge between the mandibles)
  if (card) {
    defs += G.gradient(`${id}Card`, [[0, '#fff8d8'], [0.5, '#ffe08a'], [1, '#d89a2a']], { x1: 0, y1: 0, x2: 1, y2: 1 });
    b += `<g transform="translate(54 63) rotate(-16)" filter="url(#ktDrop)">
        <rect x="-27" y="-2" width="31" height="41" rx="3" fill="url(#${id}Card)" stroke="#6a3a04" stroke-width="1.2"/>
        <rect x="-24" y="1" width="25" height="35" rx="2" fill="none" stroke="#b8700a" stroke-width="0.8"/>
        <circle cx="-11.5" cy="18.5" r="7.2" fill="#c3160e" stroke="#6a0404" stroke-width="0.8"/>
        <path d="M-11.5 12.8 L-9.9 16.7 L-5.8 16.9 L-9 19.4 L-7.9 23.4 L-11.5 21.1 L-15.1 23.4 L-14 19.4 L-17.2 16.9 L-13.1 16.7 Z" fill="#ffe08a"/>
      </g>`;
  }
  // the beak: a hooked coral upper mandible over a dark lower one
  b += `<path d="M58 62 C 60 66, 64 70, 66 70 C 62 72, 55 71, 50 67 Z" fill="#4a0a0a" stroke="#1a0202" stroke-width="0.9" stroke-linejoin="round"/>`;
  b += `<path d="M61 40 C 52 40, 42 46, 40 56 C 38 64, 40 71, 44 75 C 45 70, 47 66, 51 64 C 55 62, 60 63, 63 64 C 62 56, 62 48, 61 40 Z" fill="url(#${id}Beak)" stroke="#4a0404" stroke-width="1.2" stroke-linejoin="round"/>`;
  b += `<path d="M58 44 C 50 45, 45 50, 43 57" fill="none" stroke="#ffd0c0" stroke-width="1.6" opacity="0.75" stroke-linecap="round"/>`;
  // the cere
  b += `<path d="M61 40 C 63 44, 64 50, 63 55" fill="none" stroke="#3a0606" stroke-width="0.8" opacity="0.6"/>`;
  // the eye: pale iris in a red-orange ring, black pupil, a glint
  b += `<circle cx="74" cy="47" r="6.4" fill="#ff7a2a" stroke="#3a1004" stroke-width="0.8"/>`;
  b += `<circle cx="74" cy="47" r="4.9" fill="url(#${id}Iris)"/>`;
  b += `<circle cx="73.2" cy="47.2" r="2.9" fill="#0a0404"/>`;
  b += `<circle cx="72" cy="45.6" r="1.25" fill="#fff"/>`;
  // feather hints on the crown
  b += `<path d="M76 34 Q 82 31 88 33 M80 40 Q 86 37 92 39 M86 48 Q 92 46 98 48" fill="none" stroke="#0f5a1e" stroke-width="0.7" opacity="0.4" stroke-linecap="round"/>`;
  b += `<path d="M68 33 C 76 28, 88 27, 96 31" fill="none" stroke="#f0ffd0" stroke-width="1.6" opacity="0.5" stroke-linecap="round"/>`;

  // a small red and gold turban
  if (turban) {
    defs += G.gradient(`${id}Pag`, [[0, '#ff6a5a'], [0.5, '#d8141e'], [1, '#7a0610']], { x1: 0, y1: 0, x2: 0, y2: 1 });
    b += `<g>
        <path d="M66 34 C 66 18, 82 8, 96 12 C 108 15, 112 26, 108 38 C 98 30, 80 28, 66 34 Z" fill="url(#${id}Pag)" stroke="#4a0208" stroke-width="1.2"/>
        <path d="M70 30 C 80 22, 96 20, 106 28 M72 24 C 82 16, 96 15, 104 21" fill="none" stroke="#ffd25a" stroke-width="1.6" opacity="0.9"/>
        <circle cx="76" cy="27" r="3.4" fill="url(#gGold)" stroke="#6a3a04" stroke-width="0.7"/>
        <path d="M76 24 C 70 14, 72 6, 80 2 C 78 8, 80 14, 77 22" fill="#fff6e0" stroke="#b8a070" stroke-width="0.7"/>
      </g>`;
  }
  return { defs, body: b };
}

// ---------------------------------------------------------------------------------------------------------------------
// The kundli: the North-Indian birth chart (a square with its diagonals and the inner diamond: twelve houses), in gold.

function kundli(id, cx, cy, s, { stroke = 'url(#gGold)', width = 2, fill = '#1a0b3a', glow = true } = {}) {
  const h = s / 2;
  const x0 = cx - h, y0 = cy - h, x1 = cx + h, y1 = cy + h;
  let out = '';
  if (glow) out += `<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(s * 0.3)}" fill="url(#${id}Glow)"/>`;
  out += `<rect x="${f2(x0)}" y="${f2(y0)}" width="${f2(s)}" height="${f2(s)}" fill="${fill}" fill-opacity="0.55"/>`;
  if (glow) out += `<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(s * 0.32)}" fill="url(#${id}Glow)"/>`;
  out += `<g fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round">
      <rect x="${f2(x0)}" y="${f2(y0)}" width="${f2(s)}" height="${f2(s)}"/>
      <path d="M${f2(x0)} ${f2(y0)} L${f2(x1)} ${f2(y1)} M${f2(x1)} ${f2(y0)} L${f2(x0)} ${f2(y1)}"/>
      <path d="M${f2(cx)} ${f2(y0)} L${f2(x1)} ${f2(cy)} L${f2(cx)} ${f2(y1)} L${f2(x0)} ${f2(cy)} Z"/>
    </g>`;
  const defs = G.radial(`${id}Glow`, [[0, '#fff2b0', 0.85], [0.4, '#ffb84a', 0.35], [1, '#ff8a2a', 0]]);
  return { defs, body: out };
}

// ---------------------------------------------------------------------------------------------------------------------
// Little things for the night scene.

/** A four-pointed twinkling star. */
function star(x, y, s, color = '#fff6d0', opacity = 1) {
  return `<path d="M${f2(x)} ${f2(y - s)} Q ${f2(x + s * 0.16)} ${f2(y - s * 0.16)} ${f2(x + s)} ${f2(y)} Q ${f2(x + s * 0.16)} ${f2(y + s * 0.16)} ${f2(x)} ${f2(y + s)} Q ${f2(x - s * 0.16)} ${f2(y + s * 0.16)} ${f2(x - s)} ${f2(y)} Q ${f2(x - s * 0.16)} ${f2(y - s * 0.16)} ${f2(x)} ${f2(y - s)} Z" fill="${color}" opacity="${opacity}"/>`;
}

/** A field of small stars (dots and a few twinkles) in a box. */
function starField(seed, x, y, w, h, n, { twinkles = 8 } = {}) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const sx = x + r() * w, sy = y + r() * h, rr = 0.35 + r() * 0.9, o = 0.35 + r() * 0.6;
    out += `<circle cx="${f2(sx)}" cy="${f2(sy)}" r="${f2(rr)}" fill="#fff8e0" opacity="${f2(o)}"/>`;
  }
  for (let i = 0; i < twinkles; i++) out += star(x + r() * w, y + r() * h, 2 + r() * 3.2, '#fff6d0', 0.6 + r() * 0.4);
  return out;
}

/** A brass hanging lantern (a pierced dome on a chain) with a warm glow, centred at (x, y), about 24 x 40 at s = 1. */
function lantern(x, y, s = 1, { chain = 40 } = {}) {
  const t = `translate(${f2(x)} ${f2(y)}) scale(${f2(s)})`;
  return `<g transform="${t}">
      <path d="M0 ${-chain} L0 -18" stroke="#c89a3a" stroke-width="1" stroke-dasharray="2 1.4"/>
      <circle cx="0" cy="6" r="26" fill="url(#ktLampGlow)"/>
      <path d="M-4 -18 L4 -18 L6 -13 L-6 -13 Z" fill="url(#gGold)" stroke="#5c3304" stroke-width="0.6"/>
      <path d="M-10 -13 C -12 -4, -12 8, -9 14 L9 14 C 12 8, 12 -4, 10 -13 Z" fill="#ffcf6a" stroke="#6a3a04" stroke-width="0.8"/>
      <path d="M-10 -13 C -12 -4, -12 8, -9 14 L9 14 C 12 8, 12 -4, 10 -13 Z" fill="url(#ktLampFace)"/>
      <path d="M-6 -10 L-6 11 M0 -11 L0 12 M6 -10 L6 11" stroke="#8a5208" stroke-width="1.4" opacity="0.85"/>
      <path d="M-12 -13 L12 -13 M-10 14 L10 14" stroke="url(#gGold)" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M-4 14 L4 14 L0 22 Z" fill="url(#gGold)" stroke="#5c3304" stroke-width="0.6"/>
      <circle cx="0" cy="24" r="1.8" fill="#ff5a3a"/>
    </g>`;
}
const lanternDefs = () =>
  G.radial('ktLampGlow', [[0, '#ffd27a', 0.55], [0.45, '#ff9a3a', 0.22], [1, '#ff7a2a', 0]]) +
  G.radial('ktLampFace', [[0, '#fff8d8', 0.9], [0.55, '#ffb84a', 0.25], [1, '#b8600a', 0.4]], { cx: 0.5, cy: 0.45, r: 0.6 });

/** A crescent moon (lit from the left) of radius r at (x, y), with a soft halo. */
function moon(id, x, y, r) {
  return {
    defs:
      G.radial(`${id}Halo`, [[0, '#fff6d0', 0.45], [0.5, '#ffe6a0', 0.12], [1, '#ffe6a0', 0]]) +
      G.radial(`${id}Face`, [[0, '#fffbe8'], [0.6, '#ffe9a8'], [1, '#e8b85a']], { cx: 0.35, cy: 0.4, r: 0.7 }) +
      `<mask id="${id}Cut"><rect x="${f2(x - r * 2)}" y="${f2(y - r * 2)}" width="${f2(r * 4)}" height="${f2(r * 4)}" fill="#fff"/><circle cx="${f2(x + r * 0.45)}" cy="${f2(y - r * 0.2)}" r="${f2(r * 0.86)}" fill="#000"/></mask>`,
    body: `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r * 3)}" fill="url(#${id}Halo)"/>
      <circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="url(#${id}Face)" mask="url(#${id}Cut)"/>`,
  };
}

module.exports = { ...G, gameName, rng, f2, ktDefs, parrot, kundli, star, starField, lantern, lanternDefs, moon, fontFaces: K.fontFaces, K };
