// The picture at the top of the Weekly Deposit Bonus page (340 x 125 units at 3.2: 1088 x 400 px, transparent, for the page's
// light background): the gold money pot in the middle, rupee coins flying out to the left over coin stacks, a small gold temple
// and a big standing coin on the right, marigolds and jasmine. Our own drawing, after the BG678 page's layout.
const W = require('./_lib');

const { K, f2, L } = W;
const PW = 340;
const PH = 125;

/** A small gold temple: a stepped base, a pillared hall and a curved tower with a pot on top and a flag. */
function temple(cx, base, s = 1) {
  const P = (x, y) => `${f2(cx + x * s)} ${f2(base + y * s)}`;
  let g = `<ellipse cx="${f2(cx)}" cy="${f2(base + 1 * s)}" rx="${f2(30 * s)}" ry="${f2(4 * s)}" fill="#3a1d00" opacity="0.25" filter="url(#wbSoft)"/>`;
  g += `<g filter="url(#wbBevS)" stroke="#7a4300" stroke-width="${f2(0.5 * s)}">`;
  g += `<path d="M${P(-26, 0)} L${P(26, 0)} L${P(24, -4)} L${P(-24, -4)} Z" fill="url(#ptGold)"/>`;
  g += `<path d="M${P(-22, -4)} L${P(22, -4)} L${P(20, -8)} L${P(-20, -8)} Z" fill="url(#ptGold)"/>`;
  // the hall: a roof slab on four pillars
  for (const x of [-16, -6, 4, 14]) g += `<rect x="${f2(cx + x * s)}" y="${f2(base - 22 * s)}" width="${f2(3 * s)}" height="${f2(14 * s)}" fill="url(#ptGoldV)"/>`;
  g += `<path d="M${P(-21, -22)} L${P(21, -22)} L${P(18, -27)} L${P(-18, -27)} Z" fill="url(#ptGold)"/>`;
  // the tower: a curved spire in rings
  g += `<path d="M${P(-12, -27)} C${P(-13, -40)} ${P(-8, -52)} ${P(0, -60)} C${P(8, -52)} ${P(13, -40)} ${P(12, -27)} Z" fill="url(#ptGoldV)"/>`;
  g += `</g>`;
  for (let i = 1; i <= 5; i++) {
    const y = -27 - i * 5.6, w = 12 - i * 1.7;
    g += `<path d="M${P(-w, y)} Q${P(0, y - 2)} ${P(w, y)}" fill="none" stroke="#8a4f00" stroke-width="${f2(0.6 * s)}" opacity="0.7"/>`;
  }
  g += `<circle cx="${f2(cx)}" cy="${f2(base - 62 * s)}" r="${f2(2.6 * s)}" fill="url(#wbCoinFace)" stroke="#7a4300" stroke-width="${f2(0.4 * s)}"/>`;
  g += `<path d="M${P(0, -64)} L${P(0, -74)}" stroke="#7a4300" stroke-width="${f2(0.6 * s)}"/><path d="M${P(0, -74)} L${P(8, -71.5)} L${P(0, -69)} Z" fill="#e8590a"/>`;
  // a dark doorway
  g += `<path d="M${P(-3.4, -8)} L${P(-3.4, -16)} Q${P(0, -20)} ${P(3.4, -16)} L${P(3.4, -8)} Z" fill="#5a2a00" opacity="0.75"/>`;
  return g;
}

/** Jasmine: a small white flower of five petals. */
function jasmine(cx, cy, r, rot = 0) {
  let g = `<g transform="translate(${f2(cx)} ${f2(cy)}) rotate(${rot})">`;
  for (let i = 0; i < 5; i++) g += `<ellipse cx="0" cy="${f2(-r * 0.55)}" rx="${f2(r * 0.32)}" ry="${f2(r * 0.55)}" fill="#ffffff" stroke="#e6d8c0" stroke-width="${f2(r * 0.06)}" transform="rotate(${i * 72})"/>`;
  return g + `<circle r="${f2(r * 0.2)}" fill="#ffcf3a"/></g>`;
}

module.exports = {
  width: PW,
  height: PH,
  scale: 3.2,
  out: 'assets/weeklybonus/pot.webp',
  quality: 80,
  svg: () => {
    const g1 = K.glow('ptGlow', 170, 62, 120, 60, '#ffe9a0', 0.55);
    const defs =
      W.defs() +
      g1.defs +
      L.gradient('ptGold', [[0, '#fff3b0'], [0.35, '#ffd65a'], [0.7, '#e8a21f'], [1, '#b86b08']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
      L.gradient('ptGoldV', [[0, '#b86b08'], [0.3, '#ffe48a'], [0.55, '#f0b030'], [1, '#a05c00']], { x1: 0, y1: 0, x2: 1, y2: 0 });
    let body = g1.body;
    // the right: the temple, a big standing coin, marigolds
    body += temple(252, 104, 1.05);
    body += W.rupeeCoin(298, 66, 15, { tilt: 0.96, rot: 6 });
    // the pot
    body += W.pot(170, 66, 1.08);
    // the left: coins flying out of the pot, coin stacks under them
    body += W.coinStack(62, 116, 10, 3) + W.coinStack(90, 119, 9, 2) + W.coinStack(36, 118, 8.5, 4) + W.coinStack(116, 117, 7.5, 1);
    [[44, 26, 9.5, 0.92, -14], [80, 16, 8, 0.86, 12], [22, 66, 8, 0.82, 20], [86, 54, 10.5, 0.94, -8], [116, 30, 6.5, 0.8, 24], [52, 82, 7, 0.75, -20], [120, 78, 5.5, 0.7, 8]].forEach(
      ([x, y, r, t, rot]) => (body += W.rupeeCoin(x, y, r, { tilt: t, rot }))
    );
    body += W.rupeeCoin(222, 26, 6, { tilt: 0.85, rot: -16 }) + W.rupeeCoin(330, 34, 5.5, { tilt: 0.8, rot: 14 });
    body += W.marigold(14, 108, 9.5) + W.marigold(140, 114, 7) + W.marigold(318, 108, 10) + W.marigold(290, 116, 7.5) + W.marigold(208, 114, 6.5);
    body += jasmine(30, 94, 4, 10) + jasmine(102, 98, 3.4, 30) + jasmine(226, 104, 3.6, 5) + jasmine(334, 86, 3.4, 40) + jasmine(10, 40, 3, 0) + jasmine(150, 22, 3, 20);
    body += K.sparkle(130, 50, 4.2, '#ffd84a') + K.sparkle(212, 44, 3.6, '#ffd84a') + K.sparkle(60, 46, 3.4, '#ffd84a') + K.sparkle(318, 60, 3.6, '#ffd84a') + K.sparkle(240, 20, 3, '#ffd84a');
    return L.svg(PW, PH, body, defs);
  },
};
