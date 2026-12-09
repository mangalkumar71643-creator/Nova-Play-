// Shared pieces for the table / button / slot slides: a roulette wheel, casino chips, dice. Our own drawing, gold-rimmed so the panel's
// "Remove background" step (see _lib.js) leaves every edge alone.
const POCKET_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

const pol = (cx, cy, r, deg) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)];
const f = (n) => n.toFixed(1);

/** The European wheel seen from above, centred at (cx, cy), radius R, turned by rot degrees; the ball sits on its track at ballDeg. */
function wheel(cx, cy, R, { rot = 0, ballDeg = 40, id = 'w' } = {}) {
  const n = 37;
  const step = 360 / n;
  const r1 = R * 0.9;
  const r2 = R * 0.62;
  let segs = '';
  let labels = '';
  POCKET_ORDER.forEach((num, i) => {
    const a0 = i * step - step / 2;
    const a1 = a0 + step;
    const [x0, y0] = pol(cx, cy, r1, a0);
    const [x1, y1] = pol(cx, cy, r1, a1);
    const [x2, y2] = pol(cx, cy, r2, a1);
    const [x3, y3] = pol(cx, cy, r2, a0);
    const fill = num === 0 ? '#139A4B' : RED.includes(num) ? '#C4172E' : '#1E1838';
    segs += `<path d="M${f(x0)} ${f(y0)} A${f(r1)} ${f(r1)} 0 0 1 ${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)} A${f(r2)} ${f(r2)} 0 0 0 ${f(x3)} ${f(y3)} Z" fill="${fill}" stroke="#E8B84A" stroke-width="1.4"/>`;
    const [tx, ty] = pol(cx, cy, (r1 + r2) / 2 + R * 0.02, i * step);
    labels += `<text transform="translate(${f(tx)} ${f(ty)}) rotate(${f(i * step)})" text-anchor="middle" dominant-baseline="middle" font-family="SF" font-weight="800" font-size="${f(R * 0.085)}" fill="#FFF3CC">${num}</text>`;
  });
  const [bx, by] = pol(cx, cy, R * 0.955, ballDeg - rot);
  return `<g filter="url(#sShadow)">
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#gGoldD)"/>
    <circle cx="${cx}" cy="${cy}" r="${R * 0.965}" fill="none" stroke="#8A5A10" stroke-width="3" opacity="0.6"/>
    <circle cx="${cx}" cy="${cy}" r="${R * 0.93}" fill="#6B1A10"/>
    <g transform="rotate(${rot} ${cx} ${cy})">${segs}${labels}
      <circle cx="${cx}" cy="${cy}" r="${r2}" fill="#7A1E12" stroke="#E8B84A" stroke-width="3"/>
      <circle cx="${cx}" cy="${cy}" r="${R * 0.5}" fill="url(#${id}Cone)"/>
      ${[0, 90, 180, 270].map((a) => `<rect x="${cx - R * 0.025}" y="${cy - R * 0.5}" width="${R * 0.05}" height="${R * 0.5}" rx="${R * 0.02}" fill="url(#gGold)" transform="rotate(${a + 45} ${cx} ${cy})"/>`).join('')}
      <circle cx="${cx}" cy="${cy}" r="${R * 0.12}" fill="url(#gGold)"/>
      <circle cx="${cx}" cy="${cy}" r="${R * 0.055}" fill="#FFF3CC"/>
    </g>
    <circle cx="${f(bx)}" cy="${f(by)}" r="${R * 0.045}" fill="#FFFDF4"/><circle cx="${f(bx - R * 0.012)}" cy="${f(by - R * 0.014)}" r="${R * 0.016}" fill="#fff"/>
  </g>`;
}
const wheelDefs = (id = 'w') => `<radialGradient id="${id}Cone" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stop-color="#FFE9A0"/><stop offset="0.5" stop-color="#C98A1E"/><stop offset="1" stop-color="#7A4A0C"/></radialGradient>`;

/** A casino chip: coloured face, ivory edge marks, gold rim, label in the middle. */
function chip(cx, cy, r, color, label, { labelSize = r * 0.5, labelFill = '#FFF3CC' } = {}) {
  return `<g filter="url(#sShadow)">
    <circle cx="${cx}" cy="${cy + r * 0.1}" r="${r}" fill="#7A4A12"/>
    <g filter="url(#gBev)"><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#gGoldD)"/></g>
    <circle cx="${cx}" cy="${cy}" r="${r * 0.9}" fill="${color}"/>
    <circle cx="${cx}" cy="${cy}" r="${r * 0.8}" fill="none" stroke="#FFFDF4" stroke-width="${r * 0.16}" stroke-dasharray="${r * 0.28} ${r * 0.2}"/>
    <circle cx="${cx}" cy="${cy}" r="${r * 0.62}" fill="${color}" stroke="#E8B84A" stroke-width="${r * 0.04}"/>
    <ellipse cx="${cx - r * 0.18}" cy="${cy - r * 0.42}" rx="${r * 0.38}" ry="${r * 0.14}" fill="#fff" opacity="0.2"/>
    <text x="${cx}" y="${cy + labelSize * 0.36}" text-anchor="middle" font-family="SF" font-weight="900" font-size="${labelSize}" fill="${labelFill}" stroke="#2A0008" stroke-opacity="0.55" stroke-width="${labelSize * 0.1}" paint-order="stroke">${label}</text>
  </g>`;
}

const pips = (n, s, fill) => {
  const o = s * 0.27;
  const P = { 1: [[0, 0]], 2: [[-o, -o], [o, o]], 3: [[-o, -o], [0, 0], [o, o]], 4: [[-o, -o], [o, -o], [-o, o], [o, o]], 5: [[-o, -o], [o, -o], [0, 0], [-o, o], [o, o]], 6: [[-o, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [o, o]] };
  return P[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${s * 0.085}" fill="${fill}"/><circle cx="${x - s * 0.02}" cy="${y - s * 0.025}" r="${s * 0.03}" fill="#fff" opacity="0.5"/>`).join('');
};
/** An ivory die with a gold rim, centred at (cx, cy), `s` units, leaning by `rot`. */
function die(cx, cy, rot, s, n, pip) {
  const x = -s / 2;
  const r = s * 0.18;
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})"><g filter="url(#sShadow)">
      <rect x="${x + 4}" y="${x + 16}" width="${s}" height="${s}" rx="${r}" fill="#7A4A12"/>
      <g filter="url(#gBev)"><rect x="${x}" y="${x}" width="${s}" height="${s}" rx="${r}" fill="url(#gGoldD)"/></g>
      <rect x="${x + 8}" y="${x + 8}" width="${s - 16}" height="${s - 16}" rx="${r - 6}" fill="url(#ivory)"/>
      ${pips(n, s, pip)}
  </g></g>`;
}
const ivoryDef = `<linearGradient id="ivory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFDF4"/><stop offset="1" stop-color="#F1E3C0"/></linearGradient>`;

/** The stock radial glow ellipse used behind a slide's subject. */
const halo = (glow, id, cx, cy, rx, ry, color, op) =>
  [`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`, glow(id, cx, cy, 1, color, op).replace('r="1"', `r="${rx}" gradientTransform="translate(${cx} ${cy}) scale(1 ${ry / rx}) translate(${-cx} ${-cy})"`)];

module.exports = { wheel, wheelDefs, chip, die, ivoryDef, halo };
