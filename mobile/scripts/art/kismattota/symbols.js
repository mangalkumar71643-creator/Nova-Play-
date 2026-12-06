// The symbols of the fortune-teller slot (72 x 72 units each, the size of a cell): the parrot astrologer (WILD) holding a
// fortune card in a gold arch, the kundli medallion (SCATTER), the four fortune-teller's things, highest paying first (the
// crescent moon, a sapphire ring, cowrie shells, a peacock feather), and the five royals (A K Q J 10) as jewel-coloured letters
// in Rozha One. Transparent outside the art.
const L = require('./_lib');
const J = require('../gemwheel/_lib');
const { f2 } = L;

const W = 72;
const H = 72;
const MID = W / 2;

const piece = (id, build, fonts = ['Rozha One']) => ({
  _id: id,
  width: W,
  height: H,
  scale: 3,
  out: `assets/kismattota/sym-${id}.webp`,
  quality: 90,
  svg: () => {
    const g = build();
    return L.svg(W, H, g.body, L.fontFaces(fonts) + L.ktDefs() + L.goldDefs() + g.defs);
  },
});

/** A ribbon across the bottom with folded ends and a word on it. */
function ribbon(id, y, word, { size = 13, colors = ['#ff5a4a', '#c3160e', '#6a0408'], text = 'url(#gGold)', w = 62, ls = 0.6 } = {}) {
  const x0 = MID - w / 2, x1 = MID + w / 2, h = size * 1.12;
  const fold = `M${f2(x0 + 2)} ${f2(y + 3)} L${f2(x0 - 5)} ${f2(y + 3)} L${f2(x0 - 1.5)} ${f2(y + 3 + h / 2)} L${f2(x0 - 5)} ${f2(y + 3 + h)} L${f2(x0 + 4)} ${f2(y + 3 + h)} Z`;
  const foldR = `M${f2(x1 - 2)} ${f2(y + 3)} L${f2(x1 + 5)} ${f2(y + 3)} L${f2(x1 + 1.5)} ${f2(y + 3 + h / 2)} L${f2(x1 + 5)} ${f2(y + 3 + h)} L${f2(x1 - 4)} ${f2(y + 3 + h)} Z`;
  return {
    defs: L.gradient(`${id}Rib`, [[0, colors[0]], [0.5, colors[1]], [1, colors[2]]]),
    body: `<g filter="url(#ktDrop)">
        <path d="${fold}" fill="${colors[2]}" stroke="#2a0204" stroke-width="0.8"/>
        <path d="${foldR}" fill="${colors[2]}" stroke="#2a0204" stroke-width="0.8"/>
        <path d="M${f2(x0)} ${f2(y)} Q ${MID} ${f2(y - 3)} ${f2(x1)} ${f2(y)} L${f2(x1)} ${f2(y + h)} Q ${MID} ${f2(y + h - 3)} ${f2(x0)} ${f2(y + h)} Z" fill="url(#${id}Rib)" stroke="url(#gGold)" stroke-width="1.3"/>
        <text x="${MID}" y="${f2(y + h * 0.78)}" text-anchor="middle" font-family="Rozha One" font-size="${size}" letter-spacing="${ls}" fill="${text}" stroke="#2a0204" stroke-width="1.6" paint-order="stroke" stroke-linejoin="round">${word}</text>
      </g>`,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// WILD: the parrot with its fortune card in a gold arch (a jharokha) on a glowing magenta night, WILD on a red ribbon.

function wild() {
  const p = L.parrot('wp', { card: true });
  const arch = (inset) => `M${8 + inset} 66 L${8 + inset} 31 A${28 - inset} ${28 - inset} 0 0 1 ${64 - inset} 31 L${64 - inset} 66 Z`;
  const r = ribbon('wr', 53.5, 'WILD', { size: 14.5 });
  const defs =
    p.defs +
    r.defs +
    L.radial('wSky', [[0, '#ff6ac8'], [0.35, '#b0208a'], [0.75, '#4a0e6a'], [1, '#1e0636']], { cx: 0.45, cy: 0.42, r: 0.7 }) +
    `<clipPath id="wClip"><path d="${arch(3.5)}"/></clipPath>`;
  const body = `
    <path d="${arch(0)}" fill="#1e0636"/>
    <g clip-path="url(#wClip)">
      <rect x="0" y="0" width="72" height="72" fill="url(#wSky)"/>
      ${L.starField(11, 10, 6, 52, 40, 14, { twinkles: 3 })}
      <g transform="translate(-6 -2.2) scale(0.57)">${p.body}</g>
    </g>
    <path d="${arch(1.6)}" fill="none" stroke="url(#gGoldD)" stroke-width="3.4" filter="url(#gBev)"/>
    <path d="${arch(0)}" fill="none" stroke="#3a1a04" stroke-width="0.9"/>
    <path d="${arch(3.4)}" fill="none" stroke="#3a1a04" stroke-width="0.8" opacity="0.8"/>
    <circle cx="36" cy="3.6" r="2.6" fill="url(#gGold)" stroke="#5c3304" stroke-width="0.6"/>
    ${r.body}`;
  return { defs, body };
}

// ---------------------------------------------------------------------------------------------------------------------
// SCATTER: the kundli in a gold medallion with twelve studs, the nine planets as tiny jewels in its houses.

function scatter() {
  const k = L.kundli('sk', MID, 31.5, 30, { width: 1.6 });
  const r = ribbon('sr', 55, 'SCATTER', { size: 10, colors: ['#b46bff', '#6a1ab8', '#2c0a5a'], w: 58, ls: 0.4 });
  let studs = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    studs += `<circle cx="${f2(MID + Math.sin(a) * 29.6)}" cy="${f2(31.5 - Math.cos(a) * 29.6)}" r="1.5" fill="#fff2b0" opacity="0.9"/>`;
  }
  // the planets: in the houses (positions in the chart's own units, -1..1), each a small round jewel
  const planets = [
    [0, -0.55, '#ff3a2a'], [0.55, 0, '#f4f4ff'], [-0.55, 0, '#ff6a3a'], [0, 0.55, '#3ae07a'], [-0.66, -0.82, '#ffd23a'],
    [0.66, -0.82, '#ffffff'], [0.82, 0.66, '#4a6aff'], [-0.82, 0.66, '#9a8aa0'], [0.3, 0.82, '#c08a5a'],
  ];
  const dots = planets
    .map(([u, v, c]) => `<circle cx="${f2(MID + u * 13)}" cy="${f2(31.5 + v * 13)}" r="1.7" fill="${c}" stroke="#1a0a2a" stroke-width="0.5"/><circle cx="${f2(MID + u * 13 - 0.5)}" cy="${f2(31.5 + v * 13 - 0.6)}" r="0.55" fill="#fff" opacity="0.8"/>`)
    .join('');
  const defs =
    k.defs +
    r.defs +
    L.radial('sEnamel', [[0, '#5a2aa8'], [0.55, '#2a0e62'], [1, '#12042e']]) +
    L.radial('sHalo', [[0, '#ffcf5a', 0.6], [0.6, '#ff9a2a', 0.18], [1, '#ff9a2a', 0]]);
  const body = `
    <circle cx="${MID}" cy="31.5" r="36" fill="url(#sHalo)"/>
    <g filter="url(#ktDrop)">
      <circle cx="${MID}" cy="31.5" r="31.5" fill="url(#gGoldD)" filter="url(#gBev)"/>
      <circle cx="${MID}" cy="31.5" r="31.5" fill="none" stroke="#5c3304" stroke-width="0.8"/>
      <circle cx="${MID}" cy="31.5" r="27.2" fill="url(#sEnamel)" stroke="#3a1a04" stroke-width="1"/>
    </g>
    ${studs}
    ${k.body}
    ${dots}
    <circle cx="${MID}" cy="31.5" r="2.4" fill="#ff3a2a" stroke="#ffe08a" stroke-width="0.8"/>
    ${r.body}`;
  return { defs, body };
}

// ---------------------------------------------------------------------------------------------------------------------
// CHAND: a golden crescent moon with a star in its arms, glowing.

function chand() {
  const cut = `<mask id="cCut"><rect width="72" height="72" fill="#fff"/><circle cx="46.5" cy="27" r="22.5" fill="#000"/></mask>`;
  const defs =
    cut +
    L.radial('cHalo', [[0, '#fff2b0', 0.7], [0.45, '#ffc84a', 0.28], [1, '#ff9a2a', 0]]) +
    L.radial('cFace', [[0, '#fffbe0'], [0.3, '#ffe27a'], [0.65, '#f0a81e'], [1, '#9a5a08']], { cx: 0.3, cy: 0.4, r: 0.75 }) +
    L.radial('cStar', [[0, '#ffffff'], [0.5, '#fff2a0'], [1, '#ffb82a']]);
  const starPts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rr = i % 2 ? 4.2 : 10;
    starPts.push([49 + Math.sin(a) * rr, 30 - Math.cos(a) * rr]);
  }
  const star = 'M' + starPts.map((p) => `${f2(p[0])} ${f2(p[1])}`).join(' L') + ' Z';
  const craters = [[20, 46, 2.6], [15, 34, 1.8], [27, 57, 2.1], [12, 44, 1.2], [33, 62, 1.3]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#b8700a" opacity="0.35"/><circle cx="${x - 0.4}" cy="${y - 0.4}" r="${f2(r * 0.7)}" fill="#fff6c8" opacity="0.25"/>`)
    .join('');
  const body = `
    <circle cx="34" cy="38" r="36" fill="url(#cHalo)"/>
    <g filter="url(#ktDrop)">
      <g mask="url(#cCut)">
        <circle cx="33" cy="38" r="28" fill="#5c3304"/>
        <circle cx="33" cy="38" r="26.6" fill="url(#cFace)" filter="url(#gBevSoft)"/>
        ${craters}
      </g>
      <circle cx="46.5" cy="27" r="22.5" fill="none" stroke="#fff6c8" stroke-width="0.9" opacity="0.55" mask="url(#cCut)"/>
    </g>
    <g filter="url(#ktDrop)"><path d="${star}" fill="url(#cStar)" stroke="#9a5a08" stroke-width="0.8" stroke-linejoin="round"/></g>
    ${L.K.sparkle(58, 52, 4.5)}${L.K.sparkle(60, 12, 3)}${L.K.sparkle(9, 14, 2.6, '#fff6c0')}`;
  return { defs, body };
}

// ---------------------------------------------------------------------------------------------------------------------
// ANGOOTHI: a gold ring with a big oval sapphire (neelam) in a crown setting, two small diamonds beside it.

function angoothi() {
  const oval = (c, rx, ry, n = 16) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * ry];
  });
  const gem = J.facetGem('aGem', oval([36, 26], 15.5, 13), [36, 26], L.GEMS.sapphire, { fire: true });
  const d1 = J.facetGem('aD1', J.roundOutline([16.5, 31], 4.3, 12), [16.5, 31], ['#ffffff', '#dfe8ff', '#9aa8c8', '#4a5470', '#ffffff']);
  const d2 = J.facetGem('aD2', J.roundOutline([55.5, 31], 4.3, 12), [55.5, 31], ['#ffffff', '#dfe8ff', '#9aa8c8', '#4a5470', '#ffffff']);
  const defs =
    gem.defs +
    d1.defs +
    d2.defs +
    L.radial('aHalo', [[0, '#6aa6ff', 0.55], [0.5, '#2f7bff', 0.18], [1, '#2f7bff', 0]]) +
    L.gradient('aBand', [[0, '#fff4c0'], [0.25, '#ffd968'], [0.55, '#c88412'], [0.8, '#7a4806'], [1, '#e8b040']], { x1: 0, y1: 0, x2: 0, y2: 1 });
  // the band: an ellipse ring seen from above and in front
  const band = `<path fill-rule="evenodd" d="M14 48 A22 15.5 0 1 0 58 48 A22 15.5 0 1 0 14 48 Z M20.5 48.5 A15.5 9.6 0 1 1 51.5 48.5 A15.5 9.6 0 1 1 20.5 48.5 Z" fill="url(#aBand)" stroke="#4a2804" stroke-width="0.9" filter="url(#gBev)"/>`;
  const body = `
    <circle cx="36" cy="30" r="32" fill="url(#aHalo)"/>
    <g filter="url(#ktDrop)">
      ${band}
      <path d="M17 41 C 20 33, 26 30, 36 30 C 46 30, 52 33, 55 41 L 50 44 C 47 39, 42 37, 36 37 C 30 37, 25 39, 22 44 Z" fill="url(#gGoldD)" stroke="#4a2804" stroke-width="0.8" filter="url(#gBev)"/>
      <ellipse cx="36" cy="26.4" rx="18.4" ry="15.8" fill="url(#gGoldD)" stroke="#4a2804" stroke-width="0.9" filter="url(#gBev)"/>
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        return `<circle cx="${f2(36 + Math.cos(a) * 17.2)}" cy="${f2(26.4 + Math.sin(a) * 14.6)}" r="1.5" fill="url(#gGold)" stroke="#4a2804" stroke-width="0.4"/>`;
      }).join('')}
      ${gem.body}
      <circle cx="16.5" cy="31" r="5.6" fill="url(#gGoldD)" stroke="#4a2804" stroke-width="0.7"/>${d1.body}
      <circle cx="55.5" cy="31" r="5.6" fill="url(#gGoldD)" stroke="#4a2804" stroke-width="0.7"/>${d2.body}
    </g>
    ${L.K.sparkle(24, 16, 3.6)}${L.K.sparkle(60, 58, 2.8, '#fff6c0')}`;
  return { defs, body };
}

// ---------------------------------------------------------------------------------------------------------------------
// KAUDI: two cowrie shells, one showing its glossy spotted back, one its toothed opening.

function kaudi() {
  const r = L.rng(7);
  let spots = '';
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.82;
    spots += `<circle cx="${f2(Math.cos(a) * 13 * d)}" cy="${f2(Math.sin(a) * 19 * d)}" r="${f2(0.8 + r() * 1.5)}" fill="#a8641e" opacity="${f2(0.35 + r() * 0.4)}"/>`;
  }
  let teeth = '';
  for (let i = 0; i < 9; i++) {
    const y = -15 + i * 3.75;
    const w = 4.6 - Math.abs(i - 4) * 0.4;
    teeth += `<path d="M${f2(-1.4)} ${f2(y)} L${f2(-1.4 - w)} ${f2(y + 0.4)}" stroke="#fff8ec" stroke-width="1.5" stroke-linecap="round"/>`;
    teeth += `<path d="M${f2(1.4)} ${f2(y + 1.6)} L${f2(1.4 + w)} ${f2(y + 2)}" stroke="#fff8ec" stroke-width="1.5" stroke-linecap="round"/>`;
  }
  const defs =
    L.radial('kHalo', [[0, '#ffe8b0', 0.5], [0.6, '#ffc870', 0.15], [1, '#ffc870', 0]]) +
    L.radial('kBack', [[0, '#fffdf4'], [0.35, '#fbe8c8'], [0.75, '#e0b47a'], [1, '#8a5a24']], { cx: 0.38, cy: 0.3, r: 0.8 }) +
    L.radial('kUnder', [[0, '#fffaf0'], [0.45, '#f8e4c4'], [0.8, '#e6b886'], [1, '#a06a30']], { cx: 0.42, cy: 0.35, r: 0.78 }) +
    L.gradient('kSlit', [[0, '#2a1206'], [0.5, '#6a3a16'], [1, '#2a1206']], { x1: 0, y1: 0, x2: 1, y2: 0 });
  const body = `
    <ellipse cx="36" cy="38" rx="34" ry="32" fill="url(#kHalo)"/>
    <g filter="url(#ktDrop)" transform="translate(47 29) rotate(28)">
      <ellipse rx="14.5" ry="21" fill="url(#kBack)" stroke="#5a3410" stroke-width="1"/>
      <g>${spots}</g>
      <path d="M-2 -19 C 3 -8, 3 8, -2 19" fill="none" stroke="#c88a4a" stroke-width="1.1" opacity="0.6"/>
      <ellipse cx="-5" cy="-8" rx="4.5" ry="8" fill="#fff" opacity="0.6" filter="url(#ktSoft)"/>
      <ellipse cx="-5.5" cy="-9" rx="1.6" ry="3.6" fill="#fff" opacity="0.9"/>
    </g>
    <g filter="url(#ktDrop)" transform="translate(27 44) rotate(-24)">
      <ellipse rx="16.5" ry="23" fill="url(#kUnder)" stroke="#5a3410" stroke-width="1.1"/>
      <ellipse rx="12" ry="19" fill="none" stroke="#fff" stroke-width="1.2" opacity="0.35"/>
      <path d="M0 -20 C -2.6 -10, 2.6 0, -1.2 10 C -2.4 14, -0.4 18, 0 20" fill="none" stroke="url(#kSlit)" stroke-width="3.6" stroke-linecap="round"/>
      ${teeth}
      <ellipse cx="-7" cy="-11" rx="3.4" ry="6" fill="#fff" opacity="0.55" filter="url(#ktSoft)"/>
      <ellipse cx="-7.5" cy="-12" rx="1.3" ry="2.8" fill="#fff" opacity="0.85"/>
    </g>
    ${L.K.sparkle(62, 54, 3.2, '#fff6c0')}${L.K.sparkle(13, 13, 2.8)}`;
  return { defs, body };
}

// ---------------------------------------------------------------------------------------------------------------------
// MORPANKH: a peacock feather from the lower left to the upper right, its eye at the top and loose barbs along the shaft.

function morpankh() {
  // the feather along the axis from (14, 68) to (55, 10): work in its own frame (x along the shaft, y across)
  const ax = 14, ay = 68, bx = 55, by = 10;
  const ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  const len = Math.hypot(bx - ax, by - ay);
  const r = L.rng(5);
  let barbs = '';
  for (let i = 0; i < 46; i++) {
    const t = 0.12 + (i / 46) * 0.62;
    const x = t * len;
    const side = i % 2 ? 1 : -1;
    const w = 6 + t * 10 + r() * 2;
    const bend = 4 + r() * 4;
    barbs += `<path d="M${f2(x)} 0 Q ${f2(x + bend)} ${f2(side * w * 0.6)} ${f2(x + bend * 1.8)} ${f2(side * w)}" fill="none" stroke="${i % 3 ? '#4ad06a' : '#c8b04a'}" stroke-width="0.7" opacity="${f2(0.55 + r() * 0.35)}"/>`;
  }
  const ex = len * 0.8; // the eye's centre along the shaft
  const defs =
    L.radial('mHalo', [[0, '#5affc0', 0.35], [0.6, '#19c8c0', 0.1], [1, '#19c8c0', 0]]) +
    L.radial('mVane', [[0, '#9af08a', 0.95], [0.6, '#2aa05a', 0.8], [1, '#0a5a3a', 0.6]]) +
    L.radial('mGold', [[0, '#ffe08a'], [0.7, '#c8922a'], [1, '#6a4a10']]) +
    L.radial('mBlue', [[0, '#5a8aff'], [0.6, '#1a3ab8'], [1, '#0a1a6a']]) +
    L.gradient('mShaft', [[0, '#fff2c0'], [1, '#c89a3a']]);
  const body = `
    <circle cx="44" cy="24" r="30" fill="url(#mHalo)"/>
    <g transform="translate(${ax} ${ay}) rotate(${f2(ang)})" filter="url(#ktDrop)">
      ${barbs}
      <path d="M${f2(ex - 16)} 0 C ${f2(ex - 12)} -14, ${f2(ex + 12)} -16, ${f2(ex + 17)} 0 C ${f2(ex + 12)} 16, ${f2(ex - 12)} 14, ${f2(ex - 16)} 0 Z" fill="url(#mVane)"/>
      <path d="M0 0 L${f2(len)} 0" stroke="url(#mShaft)" stroke-width="1.5" stroke-linecap="round"/>
      <g transform="translate(${f2(ex + 1)} 0) rotate(90)">
        <ellipse rx="10.5" ry="13" fill="url(#mGold)" stroke="#4a3006" stroke-width="0.6"/>
        <ellipse cy="0.8" rx="8.4" ry="10.4" fill="#14a86a"/>
        <ellipse cy="1.6" rx="6.4" ry="8" fill="#19c8c0"/>
        <path d="M0 -4.2 C 4.6 -2.8, 5.2 4.4, 0 8.4 C -5.2 4.4, -4.6 -2.8, 0 -4.2 Z" fill="url(#mBlue)"/>
        <path d="M0 -1.4 C 2.4 -0.4, 2.6 3.4, 0 5.6 C -2.6 3.4, -2.4 -0.4, 0 -1.4 Z" fill="#0a0a3a"/>
        <ellipse cx="-3.2" cy="-6.2" rx="2.4" ry="1.3" fill="#fff" opacity="0.6"/>
      </g>
    </g>
    ${L.K.sparkle(60, 40, 3)}${L.K.sparkle(24, 14, 2.6, '#fff6c0')}`;
  return { defs, body };
}

// ---------------------------------------------------------------------------------------------------------------------
// The royals: a letter in Rozha One, its jewel colour inside a gold rim and a dark edge, on a soft glow.

function royal(ch, [lt, md, dk], size = 50, dy = 0) {
  const y = H / 2 + size * 0.35 + dy;
  const t = (extra) => `<text x="${MID}" y="${f2(y)}" text-anchor="middle" font-family="Rozha One" font-size="${size}" ${extra}>${ch}</text>`;
  return {
    defs: `${L.gradient('rf', [[0, lt], [0.45, md], [1, dk]])}
      ${L.radial('rg', [[0, md, 0.5], [0.7, md, 0.1], [1, md, 0]])}
      ${L.gradient('rr', [[0, '#fff6c8'], [0.4, '#ffcf50'], [0.75, '#b8760a'], [1, '#ffe090']])}`,
    body: `<ellipse cx="${MID}" cy="${H / 2 + 1}" rx="32" ry="30" fill="url(#rg)"/>
      <g filter="url(#ktDrop)">
        ${t('fill="none" stroke="#1a0626" stroke-width="6.4" stroke-linejoin="round"')}
        <g filter="url(#gBev)">${t('fill="url(#rf)" stroke="url(#rr)" stroke-width="2.8" paint-order="stroke" stroke-linejoin="round"')}</g>
        ${t('fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="0.6"')}
      </g>`,
  };
}
const RUBY = ['#ffb0a8', '#e8243a', '#6a0414'];
const SAPPHIRE = ['#a8d0ff', '#2a6ae8', '#0a2470'];
const AMETHYST = ['#f0b8ff', '#a43ae8', '#4a0a7a'];
const EMERALD = ['#b0f8b0', '#22b04a', '#064a1a'];
const TOPAZ = ['#ffe0a0', '#f5901a', '#8a3a04'];

module.exports = [
  piece('wild', wild),
  piece('scatter', scatter),
  piece('chand', chand),
  piece('angoothi', angoothi),
  piece('kaudi', kaudi),
  piece('morpankh', morpankh),
  piece('a', () => royal('A', RUBY)),
  piece('k', () => royal('K', SAPPHIRE)),
  piece('q', () => royal('Q', AMETHYST, 48, -2)),
  piece('j', () => royal('J', EMERALD, 50, -1)),
  piece('ten', () => royal('10', TOPAZ, 42)),
];
