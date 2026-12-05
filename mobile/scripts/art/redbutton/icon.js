// The Home-screen tile of Red Button, in the look of the older painted tiles (built with ../tiles/_kit.js): the big red button
// in its chrome bezel (the game's own pieces) glowing on the dark panel, a red alarm light and sunburst behind it, the panel's
// LCD showing x250 (the top switch of the game), sparks and coins; "RED" in 3D red and "BUTTON" in 3D white.
// Build the pieces first (redbutton/bigbutton, redbutton/dome).
const K = require('../tiles/_kit');
const { f2 } = K;

const img = (file) => K.asset(`redbutton/${file}.webp`);

// A seven-segment digit for the LCD (x, y = top-left corner).
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function digit(ch, x, y, w, h, t, fill) {
  const lean = 0.16;
  const P = (px, py) => `${f2(x + px + (h - py) * lean)},${f2(y + py)}`;
  const hs = (yc) => `M${P(t * 0.7, yc)} L${P(t * 1.1, yc - t / 2)} L${P(w - t * 1.1, yc - t / 2)} L${P(w - t * 0.7, yc)} L${P(w - t * 1.1, yc + t / 2)} L${P(t * 1.1, yc + t / 2)}Z`;
  const vs = (xc, ya, yb) => `M${P(xc, ya)} L${P(xc + t / 2, ya + t * 0.6)} L${P(xc + t / 2, yb - t * 0.6)} L${P(xc, yb)} L${P(xc - t / 2, yb - t * 0.6)} L${P(xc - t / 2, ya + t * 0.6)}Z`;
  const shapes = { a: hs(t / 2), g: hs(h / 2), d: hs(h - t / 2), f: vs(t / 2, t, h / 2 - 0.5), b: vs(w - t / 2, t, h / 2 - 0.5), e: vs(t / 2, h / 2 + 0.5, h - t), c: vs(w - t / 2, h / 2 + 0.5, h - t) };
  return [...SEG[ch]].map((s) => `<path d="${shapes[s]}" fill="${fill}"/>`).join('');
}

// the button: the bezel (bigbutton.webp) and the dome (dome-up.webp) in it, as in the game
const BD = 112;
const BX = 85.5 - BD / 2;
const BY = 30;

function scene() {
  const burst = K.rays('rbRays', 85.5, 86, 150, 22, '#ff9a8a', { opacity: 0.5, width: 0.42, rot: 6 });
  const glowBack = K.glow('rbGlow', 85.5, 84, 98, 86, '#ff2a1a', 0.9);
  const glowHot = K.glow('rbHot', 85.5, 84, 62, 58, '#ff8a5a', 0.6);
  const band = K.band('rbBand', 108, '#160202', 0.95);
  // sparks round the button
  let sparks = '';
  [[18, 40, -150], [24, 92, 170], [152, 44, -30], [150, 96, 10], [36, 20, -120], [136, 22, -60]].forEach(([x, y, a], i) => {
    const rad = (a * Math.PI) / 180, len = 7 + (i % 3) * 3;
    sparks += `<path d="M${x} ${y} l${f2(Math.cos(rad) * len)} ${f2(Math.sin(rad) * len)}" stroke="#ffd0b0" stroke-width="1" stroke-linecap="round" opacity="0.9"/>`;
  });
  const lcd = `<g filter="url(#rbDrop)">
      <rect x="60" y="8" width="102" height="30" rx="6" fill="#0b0c0b" stroke="url(#rbBezel)" stroke-width="1.6"/>
      <rect x="63.5" y="11.5" width="95" height="23" rx="3.6" fill="url(#rbGlass)"/>
      <rect x="63.5" y="11.5" width="95" height="3" rx="1.5" fill="#fff" opacity="0.35"/>
    </g>
    <text x="70" y="31" font-family="Montserrat" font-weight="900" font-style="italic" font-size="12.5" fill="#1b2a1f" opacity="0.9">X</text>
    ${digit('2', 85, 15, 14, 16.5, 2.4, '#1b2a1f')}${digit('5', 104, 15, 14, 16.5, 2.4, '#1b2a1f')}${digit('0', 123, 15, 14, 16.5, 2.4, '#1b2a1f')}`;

  const defs =
    burst.defs + glowBack.defs + glowHot.defs + band.defs +
    K.L.gradient('rbSky', [[0, '#1c0a0c'], [0.5, '#2a0a0a'], [1, '#0c0404']]) +
    K.L.gradient('rbGlass', [[0, '#9db08f'], [0.15, '#c3e2b2'], [1, '#a9cf96']]) +
    K.L.gradient('rbBezel', [[0, '#ffffff'], [0.4, '#8a8f99'], [1, '#3a3e46']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
    `<filter id="rbBrush" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.8 0.01" numOctaves="2" seed="5"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3.2 0 0 0 -1.55"/></filter>` +
    `<filter id="rbDrop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity="0.8"/></filter>` +
    `<filter id="rbDomeGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>`;

  const body = `
    <rect width="${K.W}" height="${K.H}" fill="url(#rbSky)"/>
    <rect width="${K.W}" height="${K.H}" filter="url(#rbBrush)" opacity="0.12"/>
    ${glowBack.body}${burst.body}${glowHot.body}
    ${K.bokeh([[14, 64, 1.8, '#ffb0a0', 0.7], [158, 70, 2, '#ffb0a0', 0.7], [30, 104, 1.4, '#fff', 0.6], [142, 104, 1.4, '#fff', 0.6]])}
    ${sparks}
    <circle cx="85.5" cy="${f2(BY + BD / 2 + 2)}" r="${f2(BD * 0.42)}" fill="#ff2a1a" opacity="0.75" filter="url(#rbDomeGlow)"/>
    <g filter="url(#rbDrop)">
      <image href="${img('bigbutton')}" x="${f2(BX)}" y="${f2(BY)}" width="${BD}" height="${BD}"/>
      <image href="${img('dome-up')}" x="${f2(BX + BD * 0.114)}" y="${f2(BY + BD * 0.118)}" width="${f2(BD * 0.792)}" height="${f2(BD * 0.792)}"/>
    </g>
    <ellipse cx="${f2(85.5 - BD * 0.1)}" cy="${f2(BY + BD * 0.3)}" rx="${f2(BD * 0.16)}" ry="${f2(BD * 0.07)}" fill="#fff" opacity="0.45" transform="rotate(-24 ${f2(85.5 - BD * 0.1)} ${f2(BY + BD * 0.3)})"/>
    ${lcd}
    ${K.coin(18, 112, 8.5, { tilt: 0.64, rot: -16 })}
    ${K.coin(154, 112, 8, { tilt: 0.6, rot: 18 })}
    ${band.body}`;
  return { defs, body, over: K.sparkle(60, 58, 5.5) + K.sparkle(132, 134, 4) + K.sparkle(40, 160, 3.2, '#ffd0c8', 0.9) };
}

module.exports = K.tile({
  out: 'assets/icons/red-button.webp',
  rim: 'red',
  fonts: ['Montserrat'],
  scene,
  name: {
    lines: [
      { text: 'RED', y: 147, size: 33, font: 'Montserrat', ls: 2, max: 110, style: 'red' },
      { text: 'BUTTON', y: 167.5, size: 18.5, font: 'Montserrat', ls: 3.4, max: 130, style: 'white' },
    ],
    outline: 2.2,
    depth: 3,
  },
});
