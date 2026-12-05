// The Home-screen tile of Turbo Sevens, in the look of the older painted tiles (built with ../tiles/_kit.js): the game's three
// 7s (red, flame, gold) fanned out big in front of a wall of fire, speed streaks and a light burst, coins flying out;
// "TURBO" slanted in 3D fire letters and "777" in 3D gold. Build the symbols first (turbosevens/symbols).
const K = require('../tiles/_kit');
const { f2 } = K;

const seven = (file) => K.asset(`turbosevens/${file}.webp`);

// A wall of flame tongues along the bottom of a box: each a teardrop leaning a little, hotter inside.
function flames(seed, x0, x1, base, hMin, hMax, n) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let outer = '', inner = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n + (rnd() - 0.5) * 6;
    const h = hMin + rnd() ** 1.6 * (hMax - hMin), w = 8 + rnd() * 9, lean = (rnd() - 0.5) * 14;
    const tongue = (k) =>
      `M${f2(x - w * k)} ${base} C ${f2(x - w * k)} ${f2(base - h * k * 0.5)}, ${f2(x + lean * k - w * 0.4 * k)} ${f2(base - h * k * 0.7)}, ${f2(x + lean * k)} ${f2(base - h * k)} C ${f2(x + lean * k + w * 0.5 * k)} ${f2(base - h * k * 0.62)}, ${f2(x + w * k)} ${f2(base - h * k * 0.45)}, ${f2(x + w * k)} ${base} Z`;
    outer += `<path d="${tongue(1)}"/>`;
    inner += `<path d="${tongue(0.62)}"/>`;
  }
  return { outer, inner };
}

function scene() {
  const burst = K.rays('tsRays', 85.5, 62, 150, 24, '#ffe28a', { opacity: 0.55, width: 0.4, rot: 3 });
  const glowBack = K.glow('tsGlow', 85.5, 64, 96, 80, '#ff8a1e', 0.9);
  const glowHot = K.glow('tsHot', 85.5, 70, 50, 40, '#fff2b0', 0.85);
  const band = K.band('tsBand', 104, '#1e0202', 0.95);
  const back = flames(5, -6, 177, 122, 26, 74, 15);
  const front = flames(9, -10, 181, 126, 12, 34, 13);

  // speed streaks: thin lights rushing to the sides
  let streaks = '';
  [[8, 40, 46, 0.8], [124, 44, 44, 0.7], [4, 86, 40, 0.7], [130, 92, 40, 0.8], [18, 60, 30, 0.6], [128, 66, 34, 0.6], [30, 28, 26, 0.5], [118, 24, 30, 0.55]].forEach(
    ([x, y, w, o], i) => {
      const toLeft = x < 85;
      streaks += `<rect x="${x}" y="${y}" width="${w}" height="${i % 3 ? 1.1 : 1.8}" rx="0.8" fill="url(#${toLeft ? 'tsStreakL' : 'tsStreakR'})" opacity="${o}"/>`;
    },
  );

  const defs =
    burst.defs + glowBack.defs + glowHot.defs + band.defs +
    K.L.gradient('tsSky', [[0, '#3a0204'], [0.5, '#8a0a06'], [1, '#2a0102']]) +
    K.L.gradient('tsFlameOut', [[0, '#ff3a08', 0], [0.35, '#ff5a0a', 0.85], [1, '#ffb21e']]) +
    K.L.gradient('tsFlameIn', [[0, '#ffd23a', 0], [0.4, '#ffe76a', 0.9], [1, '#fffbe0']]) +
    K.L.gradient('tsStreakL', [[0, '#fff', 0], [0.7, '#fff3c0', 0.9], [1, '#fff', 0]], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
    K.L.gradient('tsStreakR', [[0, '#fff', 0], [0.3, '#fff3c0', 0.9], [1, '#fff', 0]], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
    // fire: the tongues wobbled by noise, then softened
    `<filter id="tsFire" x="-20%" y="-40%" width="140%" height="180%"><feTurbulence type="fractalNoise" baseFrequency="0.05 0.11" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="11" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1"/></filter>` +
    `<filter id="tsSevenShadow" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="1.6"/><feComponentTransfer><feFuncR type="linear" slope="1.08" intercept="-0.04"/><feFuncG type="linear" slope="1.08" intercept="-0.06"/><feFuncB type="linear" slope="1.08" intercept="-0.06"/></feComponentTransfer><feDropShadow dx="0" dy="3" stdDeviation="2.4" flood-color="#2a0000" flood-opacity="0.85"/></filter>` +
    `<filter id="tsEmber" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="0.7"/></filter>` +
    `<filter id="tsSevenGlow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="3.2" flood-color="#ffd060" flood-opacity="0.85"/></filter>`;

  const body = `
    <rect width="${K.W}" height="${K.H}" fill="url(#tsSky)"/>
    ${glowBack.body}${burst.body}${glowHot.body}
    <g filter="url(#tsFire)" opacity="0.95"><g fill="url(#tsFlameOut)">${back.outer}</g><g fill="url(#tsFlameIn)">${back.inner}</g></g>
    ${streaks}
    <g filter="url(#tsEmber)">${[[30, 100, 1.4], [48, 84, 1], [62, 104, 1.2], [104, 96, 1.3], [122, 82, 1], [140, 98, 1.5], [78, 92, 0.9], [96, 108, 1.1], [14, 78, 0.9], [158, 76, 1], [70, 30, 0.8], [110, 18, 0.9]]
      .map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? '#ffd23a' : '#ff8a1e'}"/>`)
      .join('')}</g>
    ${K.bokeh([[16, 16, 2, '#ffd27a', 0.8], [156, 22, 2.4, '#ffe9a8', 0.8], [150, 54, 1.4, '#fff', 0.7], [24, 56, 1.6, '#fff', 0.7], [62, 10, 1.2, '#fff', 0.6]])}
    <g filter="url(#tsSevenShadow)">
      <image href="${seven('sym-red7')}" x="-34" y="-34" width="68" height="68" transform="translate(37 74) rotate(-18)"/>
      <image href="${seven('sym-gold7')}" x="-34" y="-34" width="68" height="68" transform="translate(134 74) rotate(18)"/>
    </g>
    <g filter="url(#tsSevenGlow)"><image href="${seven('sym-flame7')}" x="-47" y="-47" width="94" height="94" transform="translate(85.5 60)"/></g>
    <g filter="url(#tsFire)" opacity="0.9"><g fill="url(#tsFlameOut)">${front.outer}</g><g fill="url(#tsFlameIn)">${front.inner}</g></g>
    ${K.coin(16, 104, 10, { tilt: 0.66, rot: -22 })}
    ${K.coin(156, 104, 9, { tilt: 0.6, rot: 18 })}
    ${K.coin(150, 16, 6.5, { tilt: 0.72, rot: 12, blur: 1 })}
    ${K.coin(24, 22, 5.5, { tilt: 0.7, rot: -10, blur: 1 })}
    ${band.body}`;
  return { defs, body, over: K.sparkle(112, 30, 7) + K.sparkle(56, 92, 4.5) + K.sparkle(132, 133, 4) };
}

module.exports = K.tile({
  out: 'assets/icons/turbo-sevens.webp',
  rim: 'gold',
  scene,
  name: {
    lines: [
      { text: 'TURBO', y: 145, size: 31, font: 'Montserrat', ls: 0.6, max: 140, style: 'fire', skew: 10 },
      { text: '777', y: 168, size: 25, font: 'Montserrat', ls: 3, max: 100, style: 'gold', skew: 10 },
    ],
    outline: 2.2,
    depth: 3,
  },
});
