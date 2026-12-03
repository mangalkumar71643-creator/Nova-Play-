// The top of the wildlife slot's screen (412 x 280 units): a prairie at sunset under a thunderstorm. The sky burns from violet
// to gold round the setting sun, storm clouds roll in from the left with lightning, mesas stand on the horizon, and a herd of
// bison stampedes across the plain, rim-lit by the sun, in their own dust; tall grass in front. The name plate covers the
// bottom 18 units (title.js).
const L = require('./_lib');
const A = require('./_animals');

const W = 412;
const H = 280;

/** A bison of the herd at (x, y) (its box's top left), `k` its size (1 = 200 x 120), rim-lit from the sun behind it. */
function runner(x, y, k, { flip = false, rim = 1 } = {}) {
  const t = `translate(${x} ${y}) scale(${flip ? -k : k} ${k})${flip ? ' translate(-200 0)' : ''}`;
  return `<g transform="${t}">
    <path d="${A.runningBison}" fill="url(#rim)" transform="translate(${-2.2 / k} ${-1.6 / k})" opacity="${rim}"/>
    <path d="${A.runningBison}" fill="url(#hide)"/>
  </g>`;
}

/** A soft cloud of dust (an ellipse of warm haze). */
const dust = (x, y, rx, ry, o = 0.5) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#dust)" opacity="${o}"/>`;

/** A jagged bolt of lightning from (x, y) down `len`, with its glow. */
function bolt(seed, x, y, len, width = 2.2) {
  const r = L.rng(seed);
  const pts = [[x, y]];
  let cx = x;
  let cy = y;
  while (cy < y + len) {
    cx += (r() - 0.5) * 18;
    cy += 8 + r() * 10;
    pts.push([cx, cy]);
  }
  const d = 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ');
  // a fork from the middle
  const m = pts[Math.floor(pts.length / 2)];
  const fork = `M${m[0].toFixed(1)} ${m[1].toFixed(1)} L ${(m[0] + 12).toFixed(1)} ${(m[1] + 10).toFixed(1)} L ${(m[0] + 9).toFixed(1)} ${(m[1] + 20).toFixed(1)} L ${(m[0] + 18).toFixed(1)} ${(m[1] + 30).toFixed(1)}`;
  return `<g filter="url(#boltGlow)"><path d="${d} ${fork}" fill="none" stroke="#fff6c8" stroke-width="${width * 3}" stroke-linejoin="round" opacity="0.5"/></g>
    <path d="${d} ${fork}" fill="none" stroke="#ffffff" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

/** A storm cloud: lumpy dark shapes with a lit edge underneath. */
function cloud(cx, cy, w, h, seed) {
  const r = L.rng(seed);
  let lumps = '';
  for (let i = 0; i < 14; i++) {
    const x = cx - w / 2 + (i + 0.5) * (w / 14) + (r() - 0.5) * 10;
    const y = cy - r() * h * 0.45 + Math.abs(i - 6.5) * 1.2;
    const rr = h * (0.3 + r() * 0.32);
    lumps += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(1)}"/>`;
  }
  return `<g filter="url(#soft)">${lumps.replace(/<circle /g, '<circle fill="url(#cloudFill)" ')}</g>`;
}

module.exports = {
  width: W,
  height: H,
  scale: 2.5,
  out: 'assets/bisonways/scene.webp',
  quality: 82,
  svg: () => {
    const r = L.rng(77);
    let stars = '';
    for (let i = 0; i < 26; i++) stars += `<circle cx="${(200 + r() * 212).toFixed(1)}" cy="${(r() * 60).toFixed(1)}" r="${(0.4 + r() * 0.7).toFixed(2)}" fill="#fff" opacity="${(0.3 + r() * 0.5).toFixed(2)}"/>`;
    // the mesas on the horizon: two layers
    const far = 'M0 196 L 0 176 L 22 176 L 30 168 L 70 168 L 78 178 L 120 180 L 132 170 L 160 170 L 168 182 L 214 184 L 300 186 L 310 174 L 348 174 L 356 182 L 412 180 L 412 196 Z';
    const near = 'M0 204 L 0 190 L 40 190 L 48 184 L 86 184 L 96 194 L 150 196 L 330 198 L 342 188 L 380 188 L 390 196 L 412 196 L 412 204 Z';
    // grass in front
    let grass = '';
    for (let i = 0; i < 150; i++) {
      const x = r() * W;
      const h = 10 + r() * 26;
      const lean = (r() - 0.5) * 10;
      grass += `M${x.toFixed(1)} ${H} Q ${(x + lean * 0.4).toFixed(1)} ${(H - h * 0.6).toFixed(1)} ${(x + lean).toFixed(1)} ${(H - h).toFixed(1)} `;
    }
    return L.svg(
      W,
      H,
      `
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${stars}
  <circle cx="262" cy="190" r="120" fill="url(#sunHalo)"/>
  <circle cx="262" cy="190" r="44" fill="url(#sun)"/>
  <!-- the storm rolling in from the left -->
  ${cloud(70, 34, 190, 46, 3)}${cloud(150, 18, 170, 36, 5)}${cloud(30, 66, 120, 34, 7)}
  ${bolt(11, 92, 56, 110)}${bolt(19, 172, 36, 60, 1.6)}
  <!-- the mesas -->
  <path d="${far}" fill="url(#mesaFar)"/>
  <path d="${near}" fill="url(#mesaNear)"/>
  <path d="M30 168 L 70 168 M132 170 L 160 170 M310 174 L 348 174" stroke="#ffb070" stroke-width="1.2" opacity="0.6"/>
  <!-- the plain -->
  <rect x="0" y="198" width="${W}" height="${H - 198}" fill="url(#plain)"/>
  <ellipse cx="262" cy="202" rx="170" ry="10" fill="url(#sunHaze)"/>
  <!-- the herd: far ones first, in their dust -->
  ${dust(300, 196, 120, 14, 0.6)}${dust(120, 204, 110, 16, 0.5)}
  ${runner(300, 166, 0.22, { rim: 0.8 })}${runner(340, 172, 0.18, { rim: 0.8 })}${runner(250, 176, 0.17, { rim: 0.8 })}${runner(380, 178, 0.14, { rim: 0.7 })}
  ${runner(40, 178, 0.2, { rim: 0.8 })}${runner(92, 186, 0.16, { rim: 0.7 })}
  ${dust(200, 236, 160, 26, 0.55)}
  ${runner(118, 152, 0.62)}
  ${runner(22, 186, 0.4)}${runner(300, 194, 0.42)}
  ${dust(230, 266, 200, 22, 0.5)}
  <!-- tall grass in front -->
  <path d="${grass}" fill="none" stroke="#1a0804" stroke-width="1.4" stroke-linecap="round"/>
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
`,
      `${L.sharedDefs()}
  ${L.gradient('sky', [[0, '#1c0630'], [0.3, '#5a1048'], [0.55, '#c0342a'], [0.72, '#f07a1e'], [0.8, '#ffc052']])}
  ${L.radial('sun', [[0, '#fffbe0'], [0.6, '#ffe08a'], [1, '#ffb03a']])}
  ${L.radial('sunHalo', [[0.25, '#ffd070', 0.7], [0.6, '#ff8a30', 0.25], [1, '#ff8a30', 0]])}
  ${L.radial('sunHaze', [[0, '#ffe0a0', 0.8], [1, '#ffe0a0', 0]])}
  ${L.gradient('cloudFill', [[0, '#1a1226'], [0.55, '#3e2c4a'], [0.85, '#8a4a5a'], [1, '#d07050']])}
  <filter id="soft" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>
  ${L.gradient('mesaFar', [[0, '#7a2a40'], [1, '#4a1628']])}
  ${L.gradient('mesaNear', [[0, '#4a1424'], [1, '#2a0a14']])}
  ${L.gradient('plain', [[0, '#7a3a18'], [0.4, '#4a200c'], [1, '#1c0a04']])}
  ${L.radial('dust', [[0, '#e8a060', 0.75], [0.6, '#c06a30', 0.3], [1, '#c06a30', 0]])}
  ${L.gradient('rim', [[0, '#ffe08a'], [1, '#ff8a3a']])}
  ${L.gradient('hide', [[0, '#3a1608'], [0.6, '#1c0804'], [1, '#0c0402']])}
  ${L.radial('vignette', [[0.6, '#000', 0], [1, '#000', 0.5]], { cx: 0.5, cy: 0.45, r: 0.78 })}
  <filter id="boltGlow" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>`
    );
  },
};
