// The scene over the reels of the fortune-teller slot (412 x 270 units; the name is laid over its top by title.webp): a starry
// indigo night seen from inside a fortune-teller's tent: a velvet valance with gold fringe along the top, curtains tied back at
// both sides, two brass lanterns, the crescent moon over a sleeping town of domes and minarets, and the parrot astrologer on its
// brass stand at the right with a fortune card in its beak (the parrot is drawn by _lib.js).
const L = require('./_lib');
const { f2 } = L;

const W = 412;
const H = 270;

/** A curtain hanging from the top at the left edge, gathered at a tie-back and flaring below (mirror it for the right). */
function curtain(id) {
  const outer = `M0 0 L82 0 C 74 56, 44 112, 24 150 C 30 190, 44 228, 42 ${H} L0 ${H} Z`;
  let folds = '';
  const lines = [
    [12, 0, 6, 150, 10, H],
    [30, 0, 14, 150, 22, H],
    [50, 0, 20, 150, 32, H],
    [66, 0, 23, 150, 40, H],
  ];
  for (const [x0, y0, xm, ym, x1, y1] of lines) folds += `<path d="M${x0} ${y0} C ${f2(x0 - 4)} ${f2(ym * 0.5)}, ${f2(xm + 2)} ${f2(ym * 0.8)}, ${xm} ${ym} C ${f2(xm + 2)} ${f2(ym + 40)}, ${f2(x1 - 2)} ${f2(y1 - 40)}, ${x1} ${y1}" fill="none" stroke="#12020c" stroke-width="5" opacity="0.45" filter="url(#ktSoft2)"/>`;
  for (const [x0, , xm, ym, x1, y1] of lines) folds += `<path d="M${x0 + 5} 0 C ${f2(x0 + 1)} ${f2(ym * 0.5)}, ${f2(xm + 6)} ${f2(ym * 0.8)}, ${xm + 3} ${ym} C ${f2(xm + 5)} ${f2(ym + 40)}, ${f2(x1 + 2)} ${f2(y1 - 40)}, ${x1 + 3} ${y1}" fill="none" stroke="#ff7ab8" stroke-width="2.4" opacity="0.18" filter="url(#ktSoft)"/>`;
  return {
    defs: L.gradient(`${id}Vel`, [[0, '#3a0426'], [0.55, '#8a1052'], [1, '#5a0836']], { x1: 0, y1: 0, x2: 1, y2: 0 }) + `<clipPath id="${id}Clip"><path d="${outer}"/></clipPath>`,
    body: `<g filter="url(#ktDropBig)">
        <path d="${outer}" fill="url(#${id}Vel)"/>
        <g clip-path="url(#${id}Clip)">${folds}</g>
        <path d="M82 0 C 74 56, 44 112, 24 150 C 30 190, 44 228, 42 ${H}" fill="none" stroke="url(#gGold)" stroke-width="2.6"/>
        <path d="M78 0 C 70 56, 41 112, 21 150 C 27 190, 41 228, 39 ${H}" fill="none" stroke="#ffd25a" stroke-width="0.8" stroke-dasharray="1.6 2.2" opacity="0.8"/>
      </g>
      <g filter="url(#ktDrop)">
        <path d="M0 144 C 10 140, 20 142, 30 150 C 22 158, 10 158, 0 156 Z" fill="url(#gGoldD)" stroke="#5c3304" stroke-width="0.6"/>
        <circle cx="30" cy="151" r="4.2" fill="url(#gGold)" stroke="#5c3304" stroke-width="0.7"/>
        <path d="M30 155 L27 170 L33 170 Z" fill="url(#gGoldD)"/>
        <path d="M26 170 L 25 184 M28 170 L 27.6 186 M30 170 L30 187 M32 170 L32.4 186 M34 170 L35 184" stroke="#ffcf5a" stroke-width="1.1" stroke-linecap="round"/>
      </g>`,
  };
}

/** The valance along the top: velvet scallops with a gold edge and a small tassel at each join. */
function valance() {
  let scallops = 'M0 0 L412 0 L412 14 ';
  const n = 12;
  const w = W / n;
  for (let i = n - 1; i >= 0; i--) scallops += `Q ${f2(i * w + w / 2)} 34 ${f2(i * w)} 14 `;
  scallops += 'Z';
  let tassels = '';
  for (let i = 0; i <= n; i++) {
    const x = i * w;
    tassels += `<circle cx="${f2(x)}" cy="15" r="2.2" fill="url(#gGold)"/><path d="M${f2(x - 1.6)} 16 L${f2(x)} 27 L${f2(x + 1.6)} 16 Z" fill="#ffcf5a"/>`;
  }
  return `<g filter="url(#ktDrop)">
      <path d="${scallops}" fill="url(#valVel)"/>
      <path d="${scallops.replace('M0 0 L412 0 L412 14 ', 'M412 14 ').replace(' Z', '')}" fill="none" stroke="url(#gGold)" stroke-width="2.2"/>
      <rect x="0" y="0" width="${W}" height="4" fill="url(#gGold)"/>
      ${tassels}
    </g>`;
}

/** The sleeping town: domes, a temple spire and minarets in dark violet, a few lit windows. */
function town() {
  const r = L.rng(23);
  const sil = '#1c0a3a';
  let s = '';
  const dome = (x, y, rw, rh, base) =>
    `<path d="M${f2(x - rw)} ${f2(base)} L${f2(x - rw)} ${f2(y)} C ${f2(x - rw)} ${f2(y - rh * 0.9)}, ${f2(x - rw * 0.2)} ${f2(y - rh)}, ${f2(x)} ${f2(y - rh * 1.25)} C ${f2(x + rw * 0.2)} ${f2(y - rh)}, ${f2(x + rw)} ${f2(y - rh * 0.9)}, ${f2(x + rw)} ${f2(y)} L${f2(x + rw)} ${f2(base)} Z" fill="${sil}"/>
     <path d="M${f2(x)} ${f2(y - rh * 1.25)} L${f2(x)} ${f2(y - rh * 1.25 - 7)}" stroke="${sil}" stroke-width="1.4"/><circle cx="${f2(x)}" cy="${f2(y - rh * 1.25 - 8)}" r="1.4" fill="${sil}"/>`;
  const minaret = (x, top, base) =>
    `<path d="M${f2(x - 3.2)} ${base} L${f2(x - 2.6)} ${f2(top + 10)} L${f2(x + 2.6)} ${f2(top + 10)} L${f2(x + 3.2)} ${base} Z" fill="${sil}"/>
     <rect x="${f2(x - 4.6)}" y="${f2(top + 9)}" width="9.2" height="2.4" fill="${sil}"/>
     <path d="M${f2(x - 3.4)} ${f2(top + 9)} C ${f2(x - 3.4)} ${f2(top + 3)}, ${f2(x)} ${f2(top + 1)}, ${f2(x)} ${f2(top - 3)} C ${f2(x)} ${f2(top + 1)}, ${f2(x + 3.4)} ${f2(top + 3)}, ${f2(x + 3.4)} ${f2(top + 9)} Z" fill="${sil}"/>`;
  const spire = (x, top, base, w) =>
    `<path d="M${f2(x - w)} ${base} L${f2(x - w * 0.8)} ${f2(top + 30)} C ${f2(x - w * 0.6)} ${f2(top + 12)}, ${f2(x - w * 0.25)} ${f2(top + 4)}, ${f2(x)} ${top} C ${f2(x + w * 0.25)} ${f2(top + 4)}, ${f2(x + w * 0.6)} ${f2(top + 12)}, ${f2(x + w * 0.8)} ${f2(top + 30)} L${f2(x + w)} ${base} Z" fill="${sil}"/>
     <path d="M${x} ${top} L${x} ${top - 9}" stroke="${sil}" stroke-width="1.2"/><path d="M${x} ${top - 9} L${x + 7} ${top - 6} L${x} ${top - 3.5} Z" fill="#c3160e" opacity="0.85"/>`;
  s += `<rect x="0" y="206" width="${W}" height="${H - 206}" fill="${sil}"/>`;
  s += dome(112, 196, 15, 13, 230) + dome(300, 194, 17, 14, 230) + dome(206, 186, 24, 20, 230);
  s += minaret(78, 160, 230) + minaret(146, 164, 230) + minaret(266, 162, 230) + minaret(334, 158, 230);
  s += spire(172, 164, 230, 13) + spire(242, 170, 230, 11);
  s += `<path d="M40 230 L40 204 L60 204 L60 196 L90 196 L90 230 Z M318 230 L318 200 L348 200 L348 206 L372 206 L372 230 Z" fill="${sil}"/>`;
  let win = '';
  for (let i = 0; i < 26; i++) {
    const x = 50 + r() * 312, y = 200 + r() * 26;
    win += `<rect x="${f2(x)}" y="${f2(y)}" width="1.8" height="2.4" rx="0.6" fill="#ffcf5a" opacity="${f2(0.5 + r() * 0.5)}"/>`;
  }
  return `<g opacity="0.96">${s}${win}</g>`;
}

module.exports = {
  width: W,
  height: H,
  scale: 2.5,
  out: 'assets/kismattota/scene.webp',
  quality: 86,
  svg: () => {
    const left = curtain('cl');
    const right = curtain('cr');
    const moon = L.moon('mo', 64, 146, 21);
    const p = L.parrot('sp', { card: true, turban: true });
    // the parrot's brass stand: a bar under its feet and a post going down behind the frame
    const stand = `<g filter="url(#ktDrop)">
        <rect x="355" y="236" width="7" height="40" fill="url(#standV)" stroke="#5c3304" stroke-width="0.6"/>
        <rect x="318" y="231" width="88" height="6" rx="3" fill="url(#gGoldD)" stroke="#5c3304" stroke-width="0.7"/>
        <circle cx="318" cy="234" r="3.6" fill="url(#gGold)" stroke="#5c3304" stroke-width="0.6"/>
        <circle cx="406" cy="234" r="3.6" fill="url(#gGold)" stroke="#5c3304" stroke-width="0.6"/>
        <path d="M322 237 C 322 246, 330 246, 330 240" fill="none" stroke="url(#gGoldD)" stroke-width="2"/>
      </g>`;
    const body = `
      <rect width="${W}" height="${H}" fill="url(#sky)"/>
      <ellipse cx="206" cy="150" rx="240" ry="90" fill="url(#nebula)"/>
      ${L.starField(31, 0, 20, W, 170, 120, { twinkles: 16 })}
      ${moon.body}
      ${town()}
      <ellipse cx="206" cy="${H}" rx="230" ry="40" fill="url(#footGlow)"/>
      ${L.lantern(104, 108, 1)}${L.lantern(304, 104, 0.9)}
      ${left.body}
      <g transform="translate(${W} 0) scale(-1 1)">${right.body}</g>
      ${valance()}
      ${stand}
      <g transform="translate(296 128) scale(0.56)">${p.body}</g>`;
    const defs =
      L.ktDefs() +
      L.goldDefs() +
      L.lanternDefs() +
      left.defs +
      right.defs +
      moon.defs +
      p.defs +
      L.gradient('sky', [[0, '#090320'], [0.45, '#1e0c48'], [0.8, '#44145e'], [1, '#5a1a66']]) +
      L.radial('nebula', [[0, '#b0308a', 0.32], [0.5, '#6a1a8a', 0.14], [1, '#2a0a4a', 0]]) +
      L.radial('footGlow', [[0, '#ff9a4a', 0.35], [1, '#ff9a4a', 0]]) +
      L.gradient('valVel', [[0, '#6a0a3e'], [1, '#3a0424']]) +
      L.gradient('standV', [[0, '#7a4806'], [0.5, '#ffd968'], [1, '#7a4806']], { x1: 0, y1: 0, x2: 1, y2: 0 });
    return L.svg(W, H, body, defs);
  },
};
