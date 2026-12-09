// The festival and event pictures (Admin -> Pages -> Ready pages -> "Event pages"): for each event a Promotion BANNER (340 x 155 units
// at 3.2 = 1088 x 496 px, the shape of the other Promotion cards) and the HEADER of its page (360 x 300 at 3 = 1080 x 900). Our own
// drawing with the kit of the bonus banners (tiles/_kit.js, weeklybonus/_lib.js, invitebonus/_lib.js). They name no amount and promise
// nothing: what an event offers is the admin's own text on the page (the page ships with a plain "write your offer here" notice).
const I = require('../invitebonus/_lib');
const W = require('../weeklybonus/_lib');

const { K, f2, L } = W;

function rand(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** A star of `n` points. */
const star = (cx, cy, r, fill, { inner = 0.42, rot = -90, n = 5, stroke = '' } = {}) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const rr = i % 2 ? r * inner : r;
    d += `${i ? 'L' : 'M'}${f2(cx + Math.cos(a) * rr)} ${f2(cy + Math.sin(a) * rr)} `;
  }
  return `<path d="${d}Z" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="0.8"` : ''}/>`;
};

// ---- the scenes: each draws around (0,0), about 190 wide and 150 tall
const SCENES = {
  christmas: () => {
    let s = `<g filter="url(#wbShadow)"><rect x="-7" y="52" width="14" height="16" rx="2" fill="#7a4310"/>`;
    [[-70, 46, 80, 'evG1'], [-56, 18, 66, 'evG2'], [-40, -10, 52, 'evG3']].forEach(([y0, y1, w, g], i) => {
      const base = 54 - i * 28;
      s += `<path d="M0 ${base - 46} L${w * 0.9 + 8} ${base} L${-w * 0.9 - 8} ${base} Z" fill="url(#${g})"/>`;
    });
    s += `</g>`;
    s += `<path d="M-36 24 Q0 36 36 24" fill="none" stroke="#ffd34a" stroke-width="2.2" stroke-linecap="round"/><path d="M-27 -6 Q0 6 27 -6" fill="none" stroke="#ffd34a" stroke-width="2.2" stroke-linecap="round"/><path d="M-17 -34 Q0 -26 17 -34" fill="none" stroke="#ffd34a" stroke-width="2" stroke-linecap="round"/>`;
    [[-28, 34, '#e0242f'], [26, 30, '#ffd34a'], [-14, 4, '#2f7bff'], [18, 0, '#e0242f'], [0, -20, '#ffd34a'], [-52, 50, '#2f7bff'], [50, 50, '#e0242f']].forEach(([x, y, c]) => {
      s += `<circle cx="${x}" cy="${y}" r="5.2" fill="${c}"/><circle cx="${x - 1.6}" cy="${y - 1.8}" r="1.6" fill="#fff" opacity="0.8"/>`;
    });
    s += `<g filter="url(#wbShadowS)">${star(0, -62, 17, 'url(#evGold)', { inner: 0.45 })}</g>`;
    s += I.giftBox(-70, 70, 0.8) + I.giftBox(72, 72, 0.7, { fill: 'ibRed', side: 'ibRed', ribbon: 'ibRibbonY', ribbonEdge: '#8a4f00' });
    [[-80, -40, 3], [80, -30, 2.6], [-60, -62, 2.2], [66, -58, 3], [-92, 10, 2.4], [92, 20, 2.2]].forEach(([x, y, r]) => {
      s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="0.85"/>`;
    });
    return s;
  },
  newyear: () => {
    const burst = (cx, cy, r, c1, c2, n = 18) => {
      let t = `<circle cx="${cx}" cy="${cy}" r="${r * 0.35}" fill="url(#evSpark)" opacity="0.9"/>`;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const x1 = cx + Math.cos(a) * r * 0.3, y1 = cy + Math.sin(a) * r * 0.3, x2 = cx + Math.cos(a) * r, y2 = cy + Math.sin(a) * r;
        t += `<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" stroke="${i % 2 ? c1 : c2}" stroke-width="2" stroke-linecap="round"/><circle cx="${f2(x2 + Math.cos(a) * 3)}" cy="${f2(y2 + Math.sin(a) * 3)}" r="1.8" fill="${i % 2 ? c2 : c1}"/>`;
      }
      return t;
    };
    return burst(-40, -20, 50, '#ffd34a', '#ff7ab8') + burst(48, -34, 40, '#7ad7ff', '#ffd34a', 16) + burst(14, 24, 30, '#ff7ab8', '#fff3b0', 14) +
      `<text x="2" y="64" text-anchor="middle" font-family="Lilita One" font-size="40" letter-spacing="2" fill="url(#evGold)" stroke="#2a1458" stroke-width="3" paint-order="stroke" filter="url(#wbShadow)">2027</text>`;
  },
  lohri: () => {
    let s = '';
    // kites
    const kite = (cx, cy, r, c1, c2, rot) => `<g transform="rotate(${rot} ${cx} ${cy})" filter="url(#wbShadowS)"><path d="M${cx} ${cy - r * 1.2} L${cx + r} ${cy} L${cx} ${cy + r * 1.2} L${cx - r} ${cy} Z" fill="${c1}"/><path d="M${cx} ${cy - r * 1.2} L${cx + r} ${cy} L${cx} ${cy} Z M${cx} ${cy + r * 1.2} L${cx - r} ${cy} L${cx} ${cy} Z" fill="${c2}"/><path d="M${cx} ${cy - r * 1.2} L${cx} ${cy + r * 1.2} M${cx - r} ${cy} L${cx + r} ${cy}" stroke="#fff" stroke-width="0.8" opacity="0.7"/><path d="M${cx} ${cy + r * 1.2} q${r * 0.6} ${r * 0.8} 0 ${r * 1.6} q${-r * 0.6} ${r * 0.8} 0 ${r * 1.6}" fill="none" stroke="${c2}" stroke-width="1.6"/></g>`;
    s += kite(-64, -42, 17, '#ff3b6b', '#ffd34a', -18) + kite(64, -50, 15, '#2fa8ff', '#fff3b0', 14) + kite(-16, -66, 12, '#7bd34a', '#ff7a1a', 6);
    // logs
    s += `<g filter="url(#wbShadow)"><rect x="-52" y="50" width="104" height="16" rx="8" fill="#7a4310" transform="rotate(-9 0 58)"/><rect x="-52" y="50" width="104" height="16" rx="8" fill="#5a2f0a" transform="rotate(9 0 58)"/>
      <circle cx="-50" cy="63" r="6" fill="#b87a3a"/><circle cx="50" cy="63" r="6" fill="#b87a3a"/></g>`;
    // flames
    s += `<ellipse cx="0" cy="22" rx="62" ry="50" fill="url(#evFireGlow)"/>`;
    s += `<g filter="url(#wbShadowS)"><path d="M0 -34 C20 -6 40 6 36 34 C34 52 18 60 0 60 C-18 60 -34 52 -36 34 C-40 6 -14 -4 0 -34 Z" fill="url(#evFlameR)"/>
      <path d="M0 -6 C14 12 28 20 24 40 C22 52 12 58 0 58 C-12 58 -22 52 -24 40 C-28 20 -10 12 0 -6 Z" fill="url(#evFlameO)"/>
      <path d="M0 22 C8 32 16 38 13 48 C11 55 6 57 0 57 C-6 57 -11 55 -13 48 C-16 38 -8 32 0 22 Z" fill="url(#evFlameY)"/></g>`;
    [[-44, 4, 2.4], [48, -2, 2], [-30, -26, 1.8], [34, -22, 2.2], [8, -48, 1.8], [-8, -40, 1.6]].forEach(([x, y, r]) => { s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd34a"/>`; });
    return s;
  },
  republic: () => {
    let s = '';
    // three wavy ribbons: saffron, white, green
    const rib = (y, c, c2) => `<path d="M-92 ${y} C-60 ${y - 18} -30 ${y + 18} 0 ${y} C30 ${y - 18} 60 ${y + 18} 92 ${y} L92 ${y + 16} C60 ${y + 34} 30 ${y - 2} 0 ${y + 16} C-30 ${y + 34} -60 ${y - 2} -92 ${y + 16} Z" fill="url(#${c})" stroke="${c2}" stroke-width="0.8"/>`;
    s += `<g filter="url(#wbShadow)"><g transform="rotate(-8)">${rib(-44, 'evSaffron', '#a84a00')}${rib(-14, 'evWhite', '#b9b9b9')}${rib(16, 'evGreenR', '#0a4a1a')}</g></g>`;
    // a ring of gold stars below, and one big star above
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      s += star(Math.cos(a) * 56, 66 + Math.sin(a) * 0 + (i % 2 ? 0 : 0), 0.1, 'none');
    }
    [-66, -33, 0, 33, 66].forEach((x, i) => { s += `<g filter="url(#wbShadowS)">${star(x, 64 + (i % 2 ? 0 : 6), i === 2 ? 15 : 11, 'url(#evGold)', { inner: 0.45 })}</g>`; });
    s += `<g filter="url(#wbShadowS)">${star(0, -62, 18, 'url(#evGold)', { inner: 0.45 })}</g>`;
    return s;
  },
  weekend: () => {
    let s = '';
    // spotlight beams
    s += `<path d="M-70 -76 L-30 70 L-110 70 Z" fill="url(#evBeam)"/><path d="M70 -76 L110 70 L30 70 Z" fill="url(#evBeam)"/><path d="M0 -80 L36 70 L-36 70 Z" fill="url(#evBeam)" opacity="0.8"/>`;
    // balloons
    const bal = (cx, cy, r, g) => `<path d="M${cx} ${cy + r * 1.18} q${r * 0.3} ${r * 0.9} ${-r * 0.1} ${r * 1.9}" fill="none" stroke="#fff" stroke-width="0.9" opacity="0.8"/><ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * 1.18}" fill="url(#${g})" filter="url(#wbShadowS)"/><ellipse cx="${f2(cx - r * 0.38)}" cy="${f2(cy - r * 0.45)}" rx="${f2(r * 0.2)}" ry="${f2(r * 0.32)}" fill="#fff" opacity="0.7" transform="rotate(-25 ${f2(cx - r * 0.38)} ${f2(cy - r * 0.45)})"/>`;
    s += bal(-62, -20, 24, 'evBalP') + bal(64, -26, 22, 'evBalY') + bal(-22, -46, 20, 'evBalB') + bal(28, -48, 19, 'evBalG');
    // a stack of coins and a gift
    s += W.coinStack(0, 70, 14, 6) + I.giftBox(-48, 72, 0.9) + I.giftBox(50, 72, 0.8, { fill: 'ibRed', side: 'ibRed', ribbon: 'ibRibbonY', ribbonEdge: '#8a4f00' });
    return s;
  },
};

/** The look of each event: its colours, its words, its decoration. */
const THEMES = {
  christmas: {
    bg: [['0', '#d81e3a'], ['0.4', '#8e0f26'], ['0.78', '#4a0816'], ['1', '#1c0309']], rays: '#ffe9a8', glow: '#2fbf5a', glow2: '#ffd34a', text: '#ffe9a8', textRim: '#4a0816',
    t1: 'MERRY', t2: 'CHRISTMAS', style: 'gold', sub: 'SEASON OF SMILES', btn: 'PLAY NOW', btnFrom: '#2fcf5f', btnTo: '#0e7a30', btnRim: '#052a0f',
  },
  newyear: {
    bg: [['0', '#4a2cc4'], ['0.4', '#241470'], ['0.78', '#0e0a3c'], ['1', '#04041c']], rays: '#c8b8ff', glow: '#ff7ab8', glow2: '#7ad7ff', text: '#e6dcff', textRim: '#1a0c58',
    t1: 'NEW YEAR', t2: 'SPECIAL', style: 'gold', sub: 'WELCOME 2027', btn: 'PLAY NOW', btnFrom: '#ff6a5a', btnTo: '#9a0a18', btnRim: '#3a0008',
  },
  lohri: {
    bg: [['0', '#ff8a1a'], ['0.4', '#c4400c'], ['0.78', '#6e1706'], ['1', '#2a0802']], rays: '#ffe9a8', glow: '#ffb02e', glow2: '#ff3b6b', text: '#fff0c0', textRim: '#5a1404',
    t1: 'LOHRI', t2: 'DHAMAKA', style: 'gold', sub: 'LOHRI · MAKAR SANKRANTI', btn: 'PLAY NOW', btnFrom: '#ff6a5a', btnTo: '#9a0a18', btnRim: '#3a0008',
  },
  republic: {
    bg: [['0', '#ff9a2e'], ['0.34', '#e8730a'], ['0.62', '#14833a'], ['1', '#0a3a1a']], rays: '#ffffff', glow: '#ffffff', glow2: '#ffd34a', text: '#ffffff', textRim: '#3a1a00',
    t1: 'REPUBLIC', t2: 'DAY', style: 'white', sub: '26 JANUARY', btn: 'PLAY NOW', btnFrom: '#2f7bff', btnTo: '#0a2470', btnRim: '#04123a',
  },
  weekend: {
    bg: [['0', '#c43cff'], ['0.4', '#7a1ad0'], ['0.78', '#38107a'], ['1', '#150340']], rays: '#ffd0ff', glow: '#ff4fa0', glow2: '#ffd34a', text: '#ffe0ff', textRim: '#38107a',
    t1: 'WEEKEND', t2: 'DHAMAKA', style: 'gold', sub: 'EVERY WEEKEND', btn: 'PLAY NOW', btnFrom: '#ff6a5a', btnTo: '#9a0a18', btnRim: '#3a0008',
  },
};

/** Gradients the scenes use. */
const sceneDefs = (id, th) =>
  L.gradient('evG1', [[0, '#3fd16a'], [1, '#0d6a2a']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evG2', [[0, '#2fbf5a'], [1, '#0b5a24']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evG3', [[0, '#27ad50'], [1, '#09491d']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evGold', [[0, '#fff6c0'], [0.35, '#ffd34a'], [0.7, '#e39a14'], [1, '#ffd761']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evSaffron', [[0, '#ffc470'], [0.5, '#ff9933'], [1, '#d96c00']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evWhite', [[0, '#ffffff'], [1, '#d9dde6']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evGreenR', [[0, '#3fc163'], [1, '#0d6a2a']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evFlameR', [[0, '#ff5a1a'], [1, '#c4160c']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evFlameO', [[0, '#ffb02e'], [1, '#ff6a1a']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evFlameY', [[0, '#fff3a0'], [1, '#ffd34a']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evBeam', [[0, '#ffffff', 0.34], [1, '#ffffff', 0]], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('evBalP', [[0, '#ffa0e0'], [1, '#c4249a']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
  L.gradient('evBalY', [[0, '#fff3a0'], [1, '#e8a410']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
  L.gradient('evBalB', [[0, '#9ad4ff'], [1, '#2a6ad8']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
  L.gradient('evBalG', [[0, '#9af0a8'], [1, '#1c9a44']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
  L.radial('evSpark', [[0, '#fff', 0.95], [1, '#fff', 0]], { cx: 0.5, cy: 0.5, r: 0.5 }) +
  L.radial('evFireGlow', [[0, '#ffb02e', 0.8], [1, '#ffb02e', 0]], { cx: 0.5, cy: 0.5, r: 0.5 }) +
  `<radialGradient id="${id}Bg" cx="0.55" cy="0.4" r="0.85">${th.bg.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient>` +
  `<linearGradient id="${id}Btn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${th.btnFrom}"/><stop offset="1" stop-color="${th.btnTo}"/></linearGradient>`;

const place = (key, x, y, s) => `<g transform="translate(${f2(x)} ${f2(y)}) scale(${s})">${SCENES[key]()}</g>`;

/** The Promotion banner: the words on the left, the scene on the right, a PLAY NOW button. */
function banner(key, out) {
  const th = THEMES[key];
  const id = `${key}B`;
  return {
    _id: 'banner', width: 340, height: 155, scale: 3.2, out, quality: 80,
    svg: () => {
      const rnd = rand(20261209 + key.length);
      const rays = K.rays(`${id}Rays`, 170, 78, 320, 28, th.rays, { opacity: 0.2, width: 0.4 });
      const g1 = K.glow(`${id}G1`, 250, 84, 120, 70, th.glow2, 0.4);
      const g2 = K.glow(`${id}G2`, 86, 70, 110, 60, th.glow, 0.32);
      const t1 = K.title3D(`${id}T1`, [{ text: th.t1, y: 66, size: th.t1.length > 7 ? 36 : 44, font: 'Lilita One', x: 104, max: 176, ls: 0.6 }], { style: th.style, outline: 2.8, depth: 4.6, step: 0.4, shadow: 0.9, shine: 0.6 });
      const t2 = K.title3D(`${id}T2`, [{ text: th.t2, y: 108, size: th.t2.length > 7 ? 38 : 50, font: 'Lilita One', x: 104, max: 176, ls: 1 }], { style: th.style, outline: 3, depth: 5, step: 0.4, shadow: 0.9, shine: 0.6 });
      const defs = I.defs() + I.badgeDefs() + sceneDefs(id, th) + rays.defs + g1.defs + g2.defs + t1.defs + t2.defs;
      let body = `<rect width="340" height="155" fill="url(#${id}Bg)"/>${rays.body}${g2.body}${g1.body}`;
      body += K.bokeh([[40, 24, 8, th.glow, 0.25], [170, 14, 6, '#ffe9a8', 0.3], [210, 120, 9, th.glow, 0.2], [320, 20, 7, '#ffe9a8', 0.28], [20, 100, 7, '#ffe9a8', 0.2]]);
      body += place(key, 262, 80, 0.74);
      let conf = '';
      for (let i = 0; i < 14; i++) conf += `<circle cx="${f2(rnd() * 340)}" cy="${f2(rnd() * 155)}" r="${f2(0.8 + rnd() * 1.2)}" fill="#fff" opacity="${f2(0.25 + rnd() * 0.4)}"/>`;
      body += conf + t1.body + t2.body;
      body += `<text x="126" y="27" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="9" letter-spacing="0.6" fill="${th.text}" stroke="${th.textRim}" stroke-width="1.6" paint-order="stroke">${th.sub}</text>`;
      body += `<g filter="url(#wbShadow)"><rect x="52" y="120" width="104" height="23" rx="11.5" fill="url(#${id}Btn)" stroke="url(#ibGoldH)" stroke-width="2"/></g>
        <path d="M58 124 Q104 118 150 124 L150 129 Q104 123 58 129 Z" fill="#fff" opacity="0.28"/>
        <text x="104" y="136.4" text-anchor="middle" font-family="Lilita One" font-size="14" letter-spacing="0.8" fill="#fff6c0" stroke="${th.btnRim}" stroke-width="1.2" paint-order="stroke">${th.btn}</text>`;
      body += K.sparkle(186, 44, 4.5) + K.sparkle(40, 134, 3.4) + K.sparkle(300, 20, 3.8) + K.sparkle(168, 110, 3.2) + K.sparkle(24, 52, 3.4);
      body += I.badge(18, 17, 14);
      return L.svg(340, 155, body + K.FIT_SCRIPT, defs);
    },
  };
}

/** The header of the event's page: the same words and scene, big, centred. */
function header(key, out) {
  const th = THEMES[key];
  const id = `${key}P`;
  return {
    _id: 'page', width: 360, height: 300, scale: 3, out, quality: 80,
    svg: () => {
      const rays = K.rays(`${id}Rays`, 180, 150, 360, 32, th.rays, { opacity: 0.2, width: 0.4 });
      const g1 = K.glow(`${id}G1`, 180, 190, 170, 100, th.glow2, 0.42);
      const g2 = K.glow(`${id}G2`, 60, 60, 120, 70, th.glow, 0.3);
      const t1 = K.title3D(`${id}T1`, [{ text: th.t1, y: 76, size: th.t1.length > 7 ? 54 : 62, font: 'Lilita One', x: 180, max: 320, ls: 1 }], { style: th.style, outline: 3.6, depth: 6, step: 0.5, shadow: 0.9, shine: 0.6 });
      const t2 = K.title3D(`${id}T2`, [{ text: th.t2, y: 130, size: th.t2.length > 7 ? 54 : 66, font: 'Lilita One', x: 180, max: 320, ls: 1.4 }], { style: th.style, outline: 4, depth: 6.5, step: 0.5, shadow: 0.9, shine: 0.6 });
      const defs = I.defs() + I.badgeDefs() + sceneDefs(id, th) + rays.defs + g1.defs + g2.defs + t1.defs + t2.defs;
      let body = `<rect width="360" height="300" fill="url(#${id}Bg)"/>${rays.body}${g2.body}${g1.body}`;
      body += K.bokeh([[30, 40, 10, th.glow, 0.25], [330, 60, 8, '#ffe9a8', 0.3], [40, 250, 9, th.glow, 0.2], [320, 240, 11, '#ffe9a8', 0.22], [180, 20, 7, '#ffe9a8', 0.25]]);
      body += t1.body + t2.body;
      body += place(key, 180, 222, 0.95);
      body += `<text x="180" y="30" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="12" letter-spacing="1.2" fill="${th.text}" stroke="${th.textRim}" stroke-width="2.2" paint-order="stroke">${th.sub}</text>`;
      body += K.sparkle(40, 100, 6) + K.sparkle(320, 110, 5) + K.sparkle(60, 190, 4.4) + K.sparkle(306, 180, 5.4) + K.sparkle(180, 52, 4);
      body += I.badge(28, 276, 16);
      return L.svg(360, 300, body + K.FIT_SCRIPT, defs);
    },
  };
}

module.exports = { THEMES, banner, header };
