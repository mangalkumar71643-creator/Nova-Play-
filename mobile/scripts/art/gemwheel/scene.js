// The top of the gem-wheel slot's screen (412 x 300 units): a royal palace at night (the great dome, minarets, arcades with
// lamp-lit arches, hanging lanterns), a full moon and stars, a marble terrace, and the golden peacock with its tail fanned in
// front of the palace, in a soft golden aura. The name plate covers the bottom 12 units (title.js).
const L = require('./_lib');

const W = 412;
const H = 300;

/** Seeded random numbers, so the stars are the same every build. */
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

/** An onion dome standing on (cx, baseY), w wide and h tall, with a gold finial. */
function dome(cx, baseY, w, h, fill, finial = true) {
  const r = w / 2;
  const d = `M${cx - r * 0.82} ${baseY} C ${cx - r * 1.12} ${baseY - h * 0.38}, ${cx - r * 0.95} ${baseY - h * 0.7}, ${cx - r * 0.42} ${baseY - h * 0.86} C ${cx - r * 0.16} ${baseY - h * 0.93}, ${cx - r * 0.05} ${baseY - h * 0.97}, ${cx} ${baseY - h} C ${cx + r * 0.05} ${baseY - h * 0.97}, ${cx + r * 0.16} ${baseY - h * 0.93}, ${cx + r * 0.42} ${baseY - h * 0.86} C ${cx + r * 0.95} ${baseY - h * 0.7}, ${cx + r * 1.12} ${baseY - h * 0.38}, ${cx + r * 0.82} ${baseY} Z`;
  const tip = finial
    ? `<path d="M${cx} ${baseY - h - h * 0.3} L ${cx} ${baseY - h + 1}" stroke="url(#gGold)" stroke-width="${Math.max(1, w * 0.025)}"/>
       <circle cx="${cx}" cy="${baseY - h - h * 0.06}" r="${Math.max(1.2, w * 0.035)}" fill="url(#gGold)"/>
       <circle cx="${cx}" cy="${baseY - h - h * 0.16}" r="${Math.max(0.9, w * 0.025)}" fill="url(#gGold)"/>
       <path d="M${cx - w * 0.04} ${baseY - h - h * 0.24} Q ${cx} ${baseY - h - h * 0.4} ${cx + w * 0.04} ${baseY - h - h * 0.24} Z" fill="url(#gGold)"/>`
    : '';
  return `<path d="${d}" fill="${fill}"/>${tip}`;
}

/** A pointed (ogee) arch opening: (x, y) its bottom left, w wide, h tall. */
function arch(x, y, w, h) {
  const cx = x + w / 2;
  const spring = y - h * 0.62;
  return `M${x} ${y} L ${x} ${spring} C ${x} ${spring - h * 0.22}, ${cx - w * 0.08} ${y - h * 0.92}, ${cx} ${y - h} C ${cx + w * 0.08} ${y - h * 0.92}, ${x + w} ${spring - h * 0.22}, ${x + w} ${spring} L ${x + w} ${y} Z`;
}

/** A row of lit arches between x0 and x1 (bottom at y). */
function arcade(x0, x1, y, h, n, lit = 0.9) {
  const w = (x1 - x0) / n;
  let out = '';
  for (let i = 0; i < n; i++) {
    const ax = x0 + i * w + w * 0.18;
    const aw = w * 0.64;
    out += `<path d="${arch(ax, y, aw, h)}" fill="url(#window)" opacity="${lit}"/>`;
    out += `<path d="${arch(ax, y, aw, h)}" fill="none" stroke="#e0a040" stroke-opacity="0.55" stroke-width="0.8"/>`;
  }
  return out;
}

/** A minaret: a slim tower with two balconies and a small dome. */
function minaret(cx, baseY, w, h, fill) {
  return `<rect x="${cx - w / 2}" y="${baseY - h}" width="${w}" height="${h}" fill="${fill}"/>
    <rect x="${cx - w * 0.85}" y="${baseY - h * 0.62}" width="${w * 1.7}" height="${w * 0.35}" fill="${fill}"/>
    <rect x="${cx - w * 0.85}" y="${baseY - h * 0.95}" width="${w * 1.7}" height="${w * 0.35}" fill="${fill}"/>
    <rect x="${cx - w * 0.6}" y="${baseY - h * 1.02}" width="${w * 1.2}" height="${h * 0.07}" fill="${fill}"/>
    ${dome(cx, baseY - h * 1.02, w * 1.5, w * 1.6, fill)}
    <path d="M${cx - w * 0.2} ${baseY - h * 0.5} v ${-h * 0.08} a ${w * 0.2} ${w * 0.2} 0 0 1 ${w * 0.4} 0 v ${h * 0.08} Z" fill="url(#window)" opacity="0.85"/>
    <path d="M${cx - w * 0.2} ${baseY - h * 0.82} v ${-h * 0.07} a ${w * 0.2} ${w * 0.2} 0 0 1 ${w * 0.4} 0 v ${h * 0.07} Z" fill="url(#window)" opacity="0.8"/>`;
}

/** A hanging lantern on a chain from the top, with its glow. */
function lantern(x, y, s = 1) {
  return `<circle cx="${x}" cy="${y + 10 * s}" r="${34 * s}" fill="url(#lampGlow)"/>
    <path d="M${x} 0 L ${x} ${y - 12 * s}" stroke="#a87a30" stroke-width="${1.1 * s}" stroke-dasharray="${2.2 * s} ${1.4 * s}"/>
    <g filter="url(#gBev)">
      <path d="M${x - 6 * s} ${y - 12 * s} L ${x + 6 * s} ${y - 12 * s} L ${x + 3 * s} ${y - 16 * s} L ${x - 3 * s} ${y - 16 * s} Z" fill="url(#gGoldD)"/>
      <path d="M${x - 9 * s} ${y - 6 * s} L ${x + 9 * s} ${y - 6 * s} L ${x + 6 * s} ${y - 12 * s} L ${x - 6 * s} ${y - 12 * s} Z" fill="url(#gGoldD)"/>
      <path d="M${x - 9 * s} ${y + 18 * s} L ${x + 9 * s} ${y + 18 * s} L ${x + 4 * s} ${y + 25 * s} L ${x - 4 * s} ${y + 25 * s} Z" fill="url(#gGoldD)"/>
    </g>
    <path d="M${x - 9 * s} ${y - 6 * s} L ${x + 9 * s} ${y - 6 * s} L ${x + 10 * s} ${y + 6 * s} L ${x + 9 * s} ${y + 18 * s} L ${x - 9 * s} ${y + 18 * s} L ${x - 10 * s} ${y + 6 * s} Z" fill="url(#lampGlass)"/>
    <path d="M${x - 3 * s} ${y - 6 * s} L ${x - 3.4 * s} ${y + 18 * s} M${x + 3 * s} ${y - 6 * s} L ${x + 3.4 * s} ${y + 18 * s}" stroke="#a86a10" stroke-width="${0.9 * s}"/>
    <path d="M${x} ${y + 25 * s} L ${x} ${y + 31 * s}" stroke="url(#gGold)" stroke-width="${1.2 * s}"/>
    <circle cx="${x}" cy="${y + 32 * s}" r="${1.8 * s}" fill="#ff3a5a"/>`;
}

module.exports = {
  width: W,
  height: H,
  scale: 2.5,
  out: 'assets/gemwheel/scene.webp',
  quality: 84,
  svg: () => {
    const rnd = rng(91);
    let stars = '';
    for (let i = 0; i < 90; i++) {
      const x = rnd() * W;
      const y = rnd() * 150;
      const r = 0.35 + rnd() * 0.9;
      stars += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#fff" opacity="${(0.35 + rnd() * 0.6).toFixed(2)}"/>`;
    }
    const twinkle = (x, y, r) =>
      `<path d="M${x} ${y - r} Q ${x + r * 0.14} ${y - r * 0.14} ${x + r} ${y} Q ${x + r * 0.14} ${y + r * 0.14} ${x} ${y + r} Q ${x - r * 0.14} ${y + r * 0.14} ${x - r} ${y} Q ${x - r * 0.14} ${y - r * 0.14} ${x} ${y - r} Z" fill="#fff8d8"/>`;
    const bird = L.peacock('hp', 206, 236, 128, { spread: 118, rows: [[0.99, 25], [0.82, 21], [0.65, 17], [0.47, 12]], detail: 1 });
    const back = '#1a1250';
    const mid = '#221a62';
    // the terrace's marble tiles in perspective
    let tiles = '';
    for (let i = -10; i <= 10; i++) tiles += `<path d="M${206 + i * 14} 258 L ${206 + i * 46} 300" stroke="#e0b050" stroke-opacity="0.22" stroke-width="0.8"/>`;
    for (const y of [266, 276, 288]) tiles += `<path d="M0 ${y} H${W}" stroke="#e0b050" stroke-opacity="0.18" stroke-width="0.8"/>`;
    // the balustrade posts
    let posts = '';
    for (let x = 4; x < W; x += 13) posts += `<rect x="${x}" y="244" width="5" height="12" rx="2" fill="#2a2068"/>`;
    return L.svg(
      W,
      H,
      `
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${stars}
  ${twinkle(46, 22, 3.2)}${twinkle(268, 18, 2.6)}${twinkle(388, 96, 2.4)}${twinkle(120, 70, 2)}
  <!-- the moon -->
  <circle cx="322" cy="50" r="70" fill="url(#moonHalo)"/>
  <circle cx="322" cy="50" r="23" fill="url(#moon)"/>
  <circle cx="314" cy="44" r="4" fill="#d8c48a" opacity="0.35"/><circle cx="330" cy="58" r="5.5" fill="#d8c48a" opacity="0.3"/><circle cx="326" cy="40" r="2.4" fill="#d8c48a" opacity="0.35"/>
  <!-- the far palace: the great dome on its drum, small domes round it, the minarets -->
  <g>
    <rect x="146" y="118" width="120" height="60" fill="${back}"/>
    ${dome(206, 120, 150, 92, 'url(#domeBack)')}
    ${dome(126, 150, 40, 34, back)}${dome(286, 150, 40, 34, back)}
    <rect x="108" y="150" width="36" height="40" fill="${back}"/><rect x="268" y="150" width="36" height="40" fill="${back}"/>
    ${minaret(40, 250, 15, 170, back)}${minaret(372, 250, 15, 170, back)}
    <path d="M131 136 Q 206 100 281 136" fill="none" stroke="#7a6ad8" stroke-opacity="0.35" stroke-width="1.2"/>
  </g>
  <!-- the arcades of the near palace, lamp-lit -->
  <g>
    <rect x="0" y="168" width="128" height="82" fill="${mid}"/>
    <rect x="284" y="168" width="128" height="82" fill="${mid}"/>
    ${dome(30, 170, 30, 26, mid)}${dome(98, 170, 30, 26, mid)}${dome(314, 170, 30, 26, mid)}${dome(382, 170, 30, 26, mid)}
    <rect x="0" y="166" width="128" height="5" fill="url(#gGoldDeep)"/><rect x="284" y="166" width="128" height="5" fill="url(#gGoldDeep)"/>
    ${arcade(0, 128, 238, 52, 4)}${arcade(284, 412, 238, 52, 4)}
    <rect x="0" y="238" width="128" height="4" fill="url(#gGoldDeep)"/><rect x="284" y="238" width="128" height="4" fill="url(#gGoldDeep)"/>
  </g>
  <!-- the balustrade and the terrace -->
  <rect x="0" y="242" width="${W}" height="4" fill="url(#gGoldDeep)"/>
  ${posts}
  <rect x="0" y="255" width="${W}" height="4" fill="url(#gGold)"/>
  <rect x="0" y="258" width="${W}" height="42" fill="url(#floor)"/>
  ${tiles}
  <ellipse cx="206" cy="276" rx="150" ry="16" fill="url(#floorGlow)"/>
  <!-- the lanterns -->
  ${lantern(22, 44, 0.9)}${lantern(390, 44, 0.9)}
  <!-- the golden aura and the peacock -->
  <circle cx="206" cy="210" r="150" fill="url(#aura)"/>
  ${bird.body}
  <!-- fireflies of gold -->
  ${[[150, 120], [262, 110], [96, 200], [318, 196], [180, 92], [236, 96]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${3 + (i % 3)}" fill="url(#spark)"/>`).join('')}
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
`,
      `${L.sharedDefs()}${bird.defs}
  ${L.gradient('sky', [[0, '#04061e'], [0.45, '#0e0c40'], [0.75, '#2a1468'], [1, '#3e1c7a']])}
  ${L.radial('moon', [[0, '#fffbe8'], [0.7, '#f4e2a8'], [1, '#d8bc70']], { cx: 0.4, cy: 0.38, r: 0.7 })}
  ${L.radial('moonHalo', [[0.3, '#ffeeb0', 0.4], [1, '#ffeeb0', 0]])}
  ${L.gradient('domeBack', [[0, '#2c2270'], [1, '#1a1250']], { x1: 0, y1: 0, x2: 1, y2: 0 })}
  ${L.gradient('window', [[0, '#fff0b0'], [0.5, '#ffb040'], [1, '#c85a10']])}
  ${L.gradient('floor', [[0, '#2a1e6a'], [0.5, '#1a1048'], [1, '#0c0828']])}
  ${L.radial('floorGlow', [[0, '#ffd070', 0.45], [1, '#ffd070', 0]])}
  ${L.radial('lampGlow', [[0, '#ffd070', 0.6], [0.5, '#ff9a20', 0.18], [1, '#ff9a20', 0]])}
  ${L.gradient('lampGlass', [[0, '#fff6c0'], [0.5, '#ffb848'], [1, '#e06a10']])}
  ${L.radial('aura', [[0, '#ffd86a', 0.35], [0.55, '#e8a030', 0.12], [1, '#e8a030', 0]])}
  ${L.radial('spark', [[0, '#fff8d0', 0.95], [0.4, '#ffd060', 0.5], [1, '#ffd060', 0]])}
  ${L.radial('vignette', [[0.55, '#000', 0], [1, '#000', 0.45]], { cx: 0.5, cy: 0.45, r: 0.75 })}`
    );
  },
};
