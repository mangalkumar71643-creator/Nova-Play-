// Shared pieces of the Weekly Deposit Bonus pictures (the Promotion banner and the page's header): a gold money pot full of
// coins and notes, rupee coins, coin stacks, marigolds, confetti and the green-and-gold lettering. All drawn here (our own art):
// the owner's BG678 banner was the model for the layout and the words, with NovaPlay's name, and a gold pot where it had a photo.
const K = require('../tiles/_kit');

const { f2, L } = K;

/** The gold of the lettering on green: a bright yellow face, a deep green block under it. */
const GREEN_GOLD = {
  face: [[0, '#fffde2'], [0.16, '#fff6a0'], [0.38, '#ffe83a'], [0.5, '#ffd400'], [0.55, '#f7b500'], [0.76, '#ea9600'], [0.9, '#cf7a00'], [1, '#ffd23e']],
  extrude: ['#11702d', '#03280e'],
  edge: '#021c09',
  gloss: 0.6,
};

/** Fonts: Lilita One (the big words; Montserrat fills in the ₹ it lacks) and Montserrat (900, 800 italic) for the small lines. */
const fonts = () =>
  K.fontFaces(['Lilita One', 'Montserrat']) +
  `<style>@font-face { font-family: 'MontI'; font-weight: 800; font-style: italic; src: url(${K.asset('fonts/Montserrat_800ExtraBold_Italic.ttf').replace('image/webp', 'font/ttf')}) format('truetype'); }</style>`;

/** Filters and gradients every piece uses. */
const defs = () =>
  fonts() +
  `<filter id="kGlintBlur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.2"/></filter>
  <filter id="kBokeh" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.6"/></filter>
  <filter id="kCoinBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="0.9"/></filter>
  <filter id="wbShadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="2.2" stdDeviation="1.8" flood-color="#012a0c" flood-opacity="0.55"/></filter>
  <filter id="wbShadowS" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="1" stdDeviation="0.8" flood-color="#012a0c" flood-opacity="0.6"/></filter>
  <filter id="wbSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4"/></filter>
  <filter id="wbBlur1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="0.6"/></filter>` +
  K.L.bevel('wbBev', { rel: 0.9, depth: 2.4, shine: 0.75, shade: 0.35, exp: 18, az: 235, el: 55 }) +
  K.L.bevel('wbBevS', { rel: 0.5, depth: 1.2, shine: 0.7, shade: 0.3, exp: 16, az: 235, el: 55 }) +
  L.gradient('wbCoinFace', [[0, '#fff6c6'], [0.3, '#ffd34a'], [0.65, '#e89a12'], [1, '#b86a04']], { x1: 0, y1: 0, x2: 0.6, y2: 1 }) +
  L.gradient('wbCoinIn', [[0, '#f0a920'], [0.5, '#ffd755'], [1, '#fff0a6']], { x1: 0, y1: 0, x2: 0.4, y2: 1 }) +
  L.gradient('wbCoinEdge', [[0, '#c27606'], [0.5, '#ffcf4a'], [1, '#8a4f00']], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
  L.gradient('wbPotBody', [[0, '#fff3b0'], [0.18, '#ffd65a'], [0.45, '#f0a81e'], [0.75, '#b86b08'], [1, '#7a3f00']], { x1: 0.1, y1: 0, x2: 0.75, y2: 1 }) +
  L.radial('wbPotHi', [[0, '#fffbe0', 0.95], [0.4, '#ffe58a', 0.45], [1, '#ffd24a', 0]], { cx: 0.36, cy: 0.38, r: 0.42 }) +
  L.gradient('wbRim', [[0, '#ffe48f'], [0.25, '#f2b232'], [0.55, '#a86400'], [0.8, '#f7c74a'], [1, '#ffe9a0']], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
  L.gradient('wbNote', [[0, '#e9d4ff'], [0.4, '#b98af2'], [1, '#7c4bd0']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
  L.gradient('wbNoteGreen', [[0, '#e6f4d8'], [0.5, '#b9d9a4'], [1, '#86b277']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
  L.gradient('wbRibbon', [[0, '#fffbb0'], [0.45, '#ffe53a'], [1, '#ffbf00']]) +
  L.radial('wbMari', [[0, '#ffe066'], [0.55, '#ffa014'], [1, '#e8590a']], { cx: 0.5, cy: 0.5, r: 0.5 });

/** A gold coin with ₹ on it, seen at an angle (tilt 1 = facing us). */
function rupeeCoin(cx, cy, r, { tilt = 0.62, rot = 0, blur = 0, opacity = 1 } = {}) {
  const ry = r * tilt, t = r * 0.2;
  let ridges = '';
  for (let i = 0; i < 22; i++) {
    const a = Math.PI * (i / 21);
    const x = -Math.cos(a) * r;
    ridges += `<line x1="${f2(x)}" y1="${f2(Math.sin(a) * ry)}" x2="${f2(x)}" y2="${f2(Math.sin(a) * ry + t)}" stroke="#7a4300" stroke-width="${f2(r * 0.035)}" opacity="0.6"/>`;
  }
  return `<g transform="translate(${f2(cx)} ${f2(cy)}) rotate(${rot})"${blur ? ` filter="url(#kCoinBlur)"` : ''} opacity="${opacity}">
    <ellipse cx="0" cy="${f2(t * 1.2)}" rx="${f2(r * 1.02)}" ry="${f2(ry * 1.04)}" fill="#1b0c00" opacity="0.3" filter="url(#kGlintBlur)"/>
    <path d="M${f2(-r)} 0 A${f2(r)} ${f2(ry)} 0 0 0 ${f2(r)} 0 L${f2(r)} ${f2(t)} A${f2(r)} ${f2(ry)} 0 0 1 ${f2(-r)} ${f2(t)} Z" fill="url(#wbCoinEdge)"/>
    ${ridges}
    <ellipse cx="0" cy="0" rx="${f2(r)}" ry="${f2(ry)}" fill="url(#wbCoinFace)" stroke="#8a4f00" stroke-width="${f2(r * 0.045)}"/>
    <ellipse cx="0" cy="0" rx="${f2(r * 0.78)}" ry="${f2(ry * 0.78)}" fill="url(#wbCoinIn)" stroke="#fff3b8" stroke-width="${f2(r * 0.05)}" stroke-opacity="0.8"/>
    <g transform="scale(1 ${f2(tilt)})"><text x="0" y="${f2(r * 0.36)}" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="${f2(r * 1.05)}" fill="#c27606" stroke="#fff2a8" stroke-width="${f2(r * 0.05)}" paint-order="stroke">₹</text>
    <text x="${f2(r * 0.03)}" y="${f2(r * 0.39)}" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="${f2(r * 1.05)}" fill="#8a4f00" opacity="0.35">₹</text></g>
    <ellipse cx="${f2(-r * 0.32)}" cy="${f2(-ry * 0.42)}" rx="${f2(r * 0.38)}" ry="${f2(ry * 0.2)}" fill="#fff" opacity="0.55" transform="rotate(-18 ${f2(-r * 0.32)} ${f2(-ry * 0.42)})"/>
  </g>`;
}

/** A stack of n coins seen from the side, the top one showing its face. */
function coinStack(cx, bottom, r, n, { tilt = 0.42 } = {}) {
  const ry = r * tilt, h = r * 0.22;
  let g = `<ellipse cx="${f2(cx)}" cy="${f2(bottom + h * 0.6)}" rx="${f2(r * 1.25)}" ry="${f2(ry * 0.9)}" fill="#1b0c00" opacity="0.28" filter="url(#kGlintBlur)"/>`;
  for (let i = 0; i < n; i++) {
    const y = bottom - i * h, dx = ((i * 37) % 5 - 2) * r * 0.025;
    g += `<path d="M${f2(cx + dx - r)} ${f2(y - h)} A${f2(r)} ${f2(ry)} 0 0 0 ${f2(cx + dx + r)} ${f2(y - h)} L${f2(cx + dx + r)} ${f2(y)} A${f2(r)} ${f2(ry)} 0 0 1 ${f2(cx + dx - r)} ${f2(y)} Z" fill="url(#wbCoinEdge)" stroke="#7a4300" stroke-width="${f2(r * 0.03)}"/>`;
    g += `<path d="M${f2(cx + dx - r)} ${f2(y - h * 0.5)} A${f2(r)} ${f2(ry)} 0 0 0 ${f2(cx + dx + r)} ${f2(y - h * 0.5)}" fill="none" stroke="#ffe48a" stroke-width="${f2(r * 0.04)}" opacity="0.7"/>`;
  }
  const top = bottom - n * h;
  g += rupeeCoin(cx, top, r, { tilt });
  return g;
}

/** A purple (or green) bank note with a ₹ mark (no real note's design), w x h, turned by rot round its centre. */
function note(cx, cy, w, h, rot = 0, fill = 'wbNote') {
  const ink = fill === 'wbNote' ? '#5a2aa8' : '#3f6b33';
  return `<g transform="translate(${f2(cx)} ${f2(cy)}) rotate(${rot})">
    <rect x="${f2(-w / 2)}" y="${f2(-h / 2)}" width="${f2(w)}" height="${f2(h)}" rx="${f2(h * 0.06)}" fill="url(#${fill})" stroke="${ink}" stroke-width="${f2(h * 0.03)}" stroke-opacity="0.6"/>
    <rect x="${f2(-w / 2 + h * 0.1)}" y="${f2(-h / 2 + h * 0.1)}" width="${f2(w - h * 0.2)}" height="${f2(h * 0.8)}" rx="${f2(h * 0.05)}" fill="none" stroke="${ink}" stroke-width="${f2(h * 0.025)}" stroke-opacity="0.45" stroke-dasharray="${f2(h * 0.06)} ${f2(h * 0.04)}"/>
    <circle cx="${f2(w * 0.18)}" cy="0" r="${f2(h * 0.26)}" fill="#fff" opacity="0.35"/>
    <text x="${f2(-w * 0.2)}" y="${f2(h * 0.17)}" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="${f2(h * 0.5)}" fill="${ink}" opacity="0.8">₹</text>
    <rect x="${f2(-w / 2)}" y="${f2(-h / 2)}" width="${f2(w)}" height="${f2(h * 0.35)}" rx="${f2(h * 0.06)}" fill="#fff" opacity="0.18"/>
  </g>`;
}

/** A marigold: rings of orange petals round a darker heart. */
function marigold(cx, cy, r) {
  let g = `<g transform="translate(${f2(cx)} ${f2(cy)})" filter="url(#wbShadowS)">`;
  const rings = [[1, 14, '#e8590a'], [0.78, 12, '#ff8a10'], [0.56, 10, '#ffb020'], [0.34, 8, '#ffcf3a']];
  rings.forEach(([k, n, c], ri) => {
    for (let i = 0; i < n; i++) {
      const a = (360 / n) * i + ri * 11;
      g += `<ellipse cx="0" cy="${f2(-r * k * 0.55)}" rx="${f2(r * k * 0.24)}" ry="${f2(r * k * 0.5)}" fill="${c}" stroke="#b83c00" stroke-width="${f2(r * 0.02)}" stroke-opacity="0.5" transform="rotate(${f2(a)})"/>`;
    }
  });
  g += `<circle r="${f2(r * 0.16)}" fill="#c86400"/><circle r="${f2(r * 0.09)}" fill="#ffd34a" opacity="0.8"/></g>`;
  return g;
}

/** Bits of gold and white confetti: [[x, y, size, rot, colour]]. */
const confetti = (list) =>
  list.map(([x, y, s, rot, c]) => `<rect x="${f2(x - s / 2)}" y="${f2(y - s * 0.3)}" width="${f2(s)}" height="${f2(s * 0.6)}" rx="${f2(s * 0.1)}" fill="${c}" transform="rotate(${rot} ${f2(x)} ${f2(y)})" opacity="0.95"/>`).join('');

/**
 * The money pot: a round gold pot with a thick lip, a band and a ₹ medallion, full to the top with coins and purple notes.
 * (cx, cy) is the centre of its belly; s scales it (s = 1: about 80 units tall).
 */
function pot(cx, cy, s = 1) {
  const P = (x, y) => `${f2(cx + x * s)} ${f2(cy + y * s)}`;
  // the belly from the neck down and back up (a round pot, a little wider than tall)
  const body = `M${P(-17, -26)} C${P(-30, -22)} ${P(-40, -10)} ${P(-40, 6)} C${P(-40, 24)} ${P(-24, 36)} ${P(0, 36)} C${P(24, 36)} ${P(40, 24)} ${P(40, 6)} C${P(40, -10)} ${P(30, -22)} ${P(17, -26)} Z`;
  let g = `<ellipse cx="${f2(cx)}" cy="${f2(cy + 37 * s)}" rx="${f2(36 * s)}" ry="${f2(5 * s)}" fill="#1b0c00" opacity="0.35" filter="url(#wbSoft)"/>`;
  // what fills it: notes standing up behind, coins heaped over the lip
  g += note(cx - 9 * s, cy - 40 * s, 30 * s, 14 * s, -68);
  g += note(cx + 2 * s, cy - 43 * s, 30 * s, 14 * s, -84);
  g += note(cx + 12 * s, cy - 39 * s, 30 * s, 14 * s, -104);
  const heap = [[-16, -31, 8, 0.5, -10], [-4, -34, 8.5, 0.55, 6], [9, -32, 8, 0.5, 14], [19, -29, 7, 0.5, -4], [-22, -27, 6.5, 0.5, 12], [2, -29, 8, 0.6, -2], [-10, -27, 7, 0.55, 8], [14, -26, 7, 0.55, -12]];
  heap.forEach(([x, y, r, t, rot]) => (g += rupeeCoin(cx + x * s, cy + y * s, r * s, { tilt: t, rot })));
  // the pot
  g += `<g filter="url(#wbShadow)"><g filter="url(#wbBev)"><path d="${body}" fill="url(#wbPotBody)" stroke="#6a3500" stroke-width="${f2(0.8 * s)}"/></g></g>`;
  g += `<path d="${body}" fill="url(#wbPotHi)" opacity="0.8"/>`;
  // a band round the belly with gold beads, and a ₹ medallion with a ruby under it
  g += `<path d="M${P(-37, -6)} C${P(-20, 1)} ${P(20, 1)} ${P(37, -6)}" fill="none" stroke="#9a5a00" stroke-width="${f2(3.4 * s)}" stroke-linecap="round"/>`;
  g += `<path d="M${P(-37, -6)} C${P(-20, 1)} ${P(20, 1)} ${P(37, -6)}" fill="none" stroke="#ffe48a" stroke-width="${f2(1.2 * s)}" stroke-linecap="round" stroke-dasharray="${f2(1.2 * s)} ${f2(2.6 * s)}"/>`;
  g += `<g filter="url(#wbBevS)"><circle cx="${f2(cx)}" cy="${f2(cy + 12 * s)}" r="${f2(11 * s)}" fill="url(#wbCoinIn)" stroke="#8a4f00" stroke-width="${f2(0.9 * s)}"/></g>`;
  g += `<circle cx="${f2(cx)}" cy="${f2(cy + 12 * s)}" r="${f2(8.6 * s)}" fill="none" stroke="#fff3b8" stroke-width="${f2(0.6 * s)}" opacity="0.8"/>`;
  g += `<text x="${f2(cx)}" y="${f2(cy + 16.8 * s)}" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="${f2(13 * s)}" fill="#9a5a00" stroke="#fff2a8" stroke-width="${f2(0.5 * s)}" paint-order="stroke">₹</text>`;
  g += `<path d="M${P(0, 24)} l${f2(2.6 * s)} ${f2(3 * s)} l${f2(-2.6 * s)} ${f2(3 * s)} l${f2(-2.6 * s)} ${f2(-3 * s)} Z" fill="#d0102a" stroke="#ffe48a" stroke-width="${f2(0.5 * s)}"/>`;
  // the lip: a thick gold ring at the neck
  g += `<g filter="url(#wbBevS)"><ellipse cx="${f2(cx)}" cy="${f2(cy - 27 * s)}" rx="${f2(21 * s)}" ry="${f2(5.4 * s)}" fill="none" stroke="url(#wbRim)" stroke-width="${f2(5.4 * s)}"/></g>`;
  g += `<ellipse cx="${f2(cx)}" cy="${f2(cy - 27 * s)}" rx="${f2(21 * s)}" ry="${f2(5.4 * s)}" fill="none" stroke="#7a4300" stroke-width="${f2(0.5 * s)}" opacity="0.6"/>`;
  // coins in front of the lip
  [[-12, -24, 6.5, 0.55, 4], [6, -23, 7, 0.55, -8], [18, -25, 5.5, 0.5, 10]].forEach(([x, y, r, t, rot]) => (g += rupeeCoin(cx + x * s, cy + y * s, r * s, { tilt: t, rot })));
  // a shine down the left of the belly
  g += `<path d="M${P(-31, -8)} C${P(-34, 6)} ${P(-28, 20)} ${P(-18, 28)}" fill="none" stroke="#fffbe0" stroke-width="${f2(2.2 * s)}" stroke-linecap="round" opacity="0.55"/>`;
  return g;
}

module.exports = { K, f2, L, GREEN_GOLD, fonts, defs, rupeeCoin, coinStack, note, marigold, confetti, pot };
