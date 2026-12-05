// The Home-screen tile of Ring Gauntlet, in the look of the older painted tiles (built with ../tiles/_kit.js): the game's three
// rings (gold outside, green in the middle, blue inside, the colours of the game) as a lit dial on a chrome disc tipped back,
// a hot pink core, a gold pointer and sparks of energy over a purple light burst; "RING" in 3D gold, "GAUNTLET" in pink.
const K = require('../tiles/_kit');
const { RING } = require('./_lib');
const { f2 } = K;

const CX = 85.5;
const CY = 64;
const TILT = 0.8; // the disc is tipped back: its height is TILT of its width

// An arc of a circle round (0, 0) from a0 to a1 degrees (0 = up, clockwise).
const arc = (r, a0, a1) => {
  const p = (a) => [Math.sin((a * Math.PI) / 180) * r, -Math.cos((a * Math.PI) / 180) * r];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${f2(x0)} ${f2(y0)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f2(x1)} ${f2(y1)}`;
};

// The tracks: radius, width, segments, the game's colours, which segments are dark.
const TRACKS = [
  { r: 52.5, w: 9.5, n: 16, c: RING.OUTER, off: [5, 6, 13] },
  { r: 40.5, w: 9, n: 12, c: RING.MIDDLE, off: [4, 9] },
  { r: 29, w: 8.5, n: 8, c: RING.INNER, off: [3] },
];

// A jagged spark from (x1, y1) to (x2, y2).
function spark(seed, x1, y1, x2, y2, n = 6) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pts = [[x1, y1]];
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  for (let i = 1; i < n; i++) {
    const k = i / n, j = (rnd() - 0.5) * len * 0.28;
    pts.push([x1 + dx * k - (dy / len) * j, y1 + dy * k + (dx / len) * j]);
  }
  pts.push([x2, y2]);
  return 'M' + pts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join(' L');
}

function scene() {
  const burst = K.rays('rgRays', CX, CY, 140, 20, '#ffc6f2', { opacity: 0.42, width: 0.42, rot: 4 });
  const glowBack = K.glow('rgGlow', CX, CY + 2, 100, 86, '#ff3fbf', 0.85);
  const glowCore = K.glow('rgCoreGlow', 0, 0, 34, 34, '#ffd2f4', 0.95); // drawn inside the disc's own coordinates
  const glowLow = K.glow('rgLow', 18, 128, 70, 46, '#28c8ff', 0.4);
  const glowLow2 = K.glow('rgLow2', 156, 122, 60, 44, '#a54dff', 0.5);
  const band = K.band('rgBand', 104, '#12021c', 0.94);

  // the tracks: a groove, every segment lit or dark, a highlight along each lit one, a glow under the lit ones
  let glowSegs = '', segs = '';
  for (const t of TRACKS) {
    const step = 360 / t.n;
    segs += `<circle r="${t.r}" fill="none" stroke="#0b0614" stroke-width="${t.w + 2.4}"/>`;
    for (let i = 0; i < t.n; i++) {
      const on = !t.off.includes(i);
      const a0 = i * step + 2.6, a1 = (i + 1) * step - 2.6;
      if (on) glowSegs += `<path d="${arc(t.r, a0, a1)}" fill="none" stroke="${t.c.glow}" stroke-width="${t.w + 3}"/>`;
      segs += `<path d="${arc(t.r, a0, a1)}" fill="none" stroke="${on ? t.c.main : t.c.dark}" stroke-width="${t.w}" opacity="${on ? 1 : 0.55}"/>`;
      if (on) {
        segs += `<path d="${arc(t.r + t.w * 0.28, a0 + 0.8, a1 - 0.8)}" fill="none" stroke="${t.c.light}" stroke-width="${f2(t.w * 0.26)}" opacity="0.9"/>`;
        segs += `<path d="${arc(t.r - t.w * 0.34, a0 + 0.8, a1 - 0.8)}" fill="none" stroke="#000" stroke-width="${f2(t.w * 0.18)}" opacity="0.28"/>`;
      }
    }
  }
  // chrome rings between the tracks
  const chrome = [59, 46.6, 34.6, 23.2]
    .map((r, i) => `<circle r="${r}" fill="none" stroke="url(#rgChrome)" stroke-width="${i === 0 ? 3.4 : 1.7}"/>`)
    .join('');
  // bolts round the bezel
  let bolts = '';
  for (let i = 0; i < 12; i++) {
    const a = (i * 30 + 15) * (Math.PI / 180);
    bolts += `<circle cx="${f2(Math.sin(a) * 59)}" cy="${f2(-Math.cos(a) * 59)}" r="1.15" fill="url(#rgBolt)"/>`;
  }

  const sparks = [
    [3, 26, 40, 4, 26],
    [7, 146, 44, 168, 22],
    [11, 30, 92, 4, 104],
    [5, 142, 90, 168, 104],
  ]
    .map(([s, x1, y1, x2, y2]) => {
      const d = spark(s, x1, y1, x2, y2);
      return `<path d="${d}" fill="none" stroke="#7fe8ff" stroke-width="2.6" opacity="0.6" filter="url(#rgSoft)"/><path d="${d}" fill="none" stroke="#fff" stroke-width="0.8"/>`;
    })
    .join('');

  const pointer = `<g transform="translate(${CX} ${f2(CY - 59 * TILT - 3)})" filter="url(#rgDrop)">
      <path d="M-7 -6 H7 L1.2 9 Q0 11 -1.2 9 Z" fill="url(#rgPointer)" stroke="#5a3000" stroke-width="0.8"/>
      <circle cy="-3" r="2.6" fill="url(#rgGem)" stroke="#fff3c0" stroke-width="0.6"/>
      <path d="M-5 -5 H4" stroke="#fff" stroke-width="0.8" opacity="0.8"/>
    </g>`;

  const defs =
    burst.defs + glowBack.defs + glowCore.defs + glowLow.defs + glowLow2.defs + band.defs +
    K.L.gradient('rgSky', [[0, '#170433'], [0.45, '#3a0a5e'], [1, '#14031f']]) +
    K.L.gradient('rgChrome', [[0, '#ffffff'], [0.3, '#c9cfe0'], [0.5, '#5a6078'], [0.7, '#e8ecf6'], [1, '#6a7088']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
    K.L.gradient('rgSide', [[0, '#141020'], [0.3, '#4a4660'], [0.5, '#9a98b0'], [0.7, '#3a3650'], [1, '#100c1a']], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
    K.L.radial('rgFace', [[0, '#2a1a40'], [0.7, '#140a24'], [1, '#07030e']]) +
    K.L.radial('rgCore', [[0, '#ffffff'], [0.25, '#ffd6f4'], [0.55, '#ff4fc0'], [0.85, '#a0087a'], [1, '#4a0038']], { cx: 0.42, cy: 0.38, r: 0.62 }) +
    K.L.radial('rgBolt', [[0, '#ffffff'], [1, '#6a7088']], { cx: 0.35, cy: 0.35 }) +
    K.L.gradient('rgPointer', [[0, '#fff6c8'], [0.4, '#ffcf3a'], [1, '#b86a04']]) +
    K.L.radial('rgGem', [[0, '#ffd0d0'], [0.5, '#ff2a3a'], [1, '#7a0010']], { cx: 0.35, cy: 0.35 }) +
    `<filter id="rgSegGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>` +
    `<filter id="rgSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.4"/></filter>` +
    `<filter id="rgDrop" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1.2" stdDeviation="1" flood-opacity="0.6"/></filter>`;

  const body = `
    <rect width="${K.W}" height="${K.H}" fill="url(#rgSky)"/>
    ${glowBack.body}${burst.body}${glowLow.body}${glowLow2.body}
    ${K.bokeh([[14, 18, 2.2, '#ff9be6', 0.7], [158, 30, 1.8, '#9fe6ff', 0.8], [148, 70, 1.4, '#fff', 0.6], [22, 70, 1.6, '#ffd6f4', 0.6], [42, 12, 1.2, '#fff', 0.7], [128, 14, 1.3, '#fff', 0.6]])}
    ${sparks}
    <g transform="translate(${CX} ${CY}) scale(1 ${TILT})">
      <ellipse cx="0" cy="13" rx="66" ry="64" fill="#000" opacity="0.5" filter="url(#rgSoft)"/>
      <circle cy="${f2(9 / TILT)}" r="60.4" fill="url(#rgSide)"/>
      <circle r="60.4" fill="url(#rgFace)"/>
      <g filter="url(#rgSegGlow)" opacity="0.75">${glowSegs}</g>
      ${segs}${chrome}${bolts}
      <circle r="22" fill="#12061e"/>
      ${glowCore.body}
      <circle r="16.5" fill="url(#rgCore)" stroke="#ffe0f6" stroke-width="0.8"/>
      <ellipse cx="-5" cy="-7" rx="7" ry="3.6" fill="#fff" opacity="0.6" transform="rotate(-24 -5 -7)"/>
    </g>
    ${pointer}
    ${K.sparkle(CX - 6, CY - 4, 9, '#fff')}
    ${K.coin(20, 100, 10, { tilt: 0.7, rot: -18 })}
    ${K.coin(152, 98, 8.5, { tilt: 0.6, rot: 20 })}
    ${K.coin(146, 18, 6, { tilt: 0.75, rot: 10, blur: 1 })}
    ${band.body}`;
  return { defs, body, over: K.sparkle(122, 131, 4.5, '#fff') + K.sparkle(41, 160, 3.2, '#ffe0f6', 0.9) };
}

module.exports = K.tile({
  out: 'assets/icons/ring-gauntlet.webp',
  rim: 'pink',
  scene,
  name: {
    lines: [
      { text: 'RING', y: 145, size: 34, font: 'Montserrat', ls: 1.5, max: 118 },
      { text: 'GAUNTLET', y: 166, size: 17.5, font: 'Montserrat', ls: 1.6, max: 124, style: 'pink' },
    ],
    outline: 2.2,
    depth: 3,
  },
});
