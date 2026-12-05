// The Home-screen tile of Jaguar Temple, in the look of the older painted tiles (built with ../tiles/_kit.js): a golden jaguar
// idol with emerald eyes (_idol.js) in front of a stepped temple, a golden sunburst behind it, jungle leaves round the edges,
// coins and jade; "JAGUAR" in 3D gold and "TEMPLE" in emerald.
const K = require('../tiles/_kit');
const { idol } = require('./_idol');
const { f2 } = K;

// A palm leaf from (x, y), `len` long, turned by `ang` degrees (as in scene.js).
const leaf = (x, y, len, ang, fill, w = 22) => `<g transform="translate(${x} ${y}) rotate(${ang})">
  <path d="M0 0 C ${w} ${-len * 0.25}, ${w * 1.1} ${-len * 0.7}, 0 ${-len} C ${-w * 1.1} ${-len * 0.7}, ${-w} ${-len * 0.25}, 0 0 Z" fill="url(#${fill})"/>
  <path d="M0 -3 L0 ${f2(-len + 5)}" stroke="#d6ffb0" stroke-opacity=".4" stroke-width="1"/>
  ${Array.from({ length: 6 }, (_, i) => `<path d="M0 ${f2(-len * (0.16 + i * 0.13))} l ${f2(w * 0.9 * (1 - i * 0.12))} ${f2(-len * 0.09)} M0 ${f2(-len * (0.16 + i * 0.13))} l ${f2(-w * 0.9 * (1 - i * 0.12))} ${f2(-len * 0.09)}" stroke="#0a3a1a" stroke-opacity=".3" stroke-width="1" fill="none"/>`).join('')}
</g>`;

// A cut jade gem (an octagon with facets).
function jade(x, y, r, rot = 0) {
  const pts = (k) => Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    return `${f2(Math.cos(a) * r * k)} ${f2(Math.sin(a) * r * k * 0.8)}`;
  });
  return `<g transform="translate(${x} ${y}) rotate(${rot})" filter="url(#jgGemDrop)">
    <path d="M${pts(1).join(' L')} Z" fill="url(#jgJadeEdge)" stroke="#043a1a" stroke-width="0.6"/>
    <path d="M${pts(0.58).join(' L')} Z" fill="url(#jgJadeTop)"/>
    <ellipse cx="${f2(-r * 0.25)}" cy="${f2(-r * 0.22)}" rx="${f2(r * 0.28)}" ry="${f2(r * 0.14)}" fill="#fff" opacity="0.8"/>
  </g>`;
}

function scene() {
  const head = idol('jgI');
  const burst = K.rays('jgRays', 85.5, 58, 150, 22, '#fff0b0', { opacity: 0.55, width: 0.44, rot: 6 });
  const glowBack = K.glow('jgGlow', 85.5, 60, 94, 80, '#ffbf3a', 0.9);
  const sun = K.glow('jgSun', 85.5, 58, 46, 46, '#fffbe0', 1);
  const mist = K.glow('jgMist', 85.5, 118, 110, 26, '#9affc8', 0.35);
  const band = K.band('jgBand', 106, '#03140b', 0.95);

  // the stepped temple behind the idol, lit along its top edges by the sun behind it
  const steps = [[150, 124], [124, 113], [100, 102], [78, 91], [58, 80]];
  let temple = '', edges = '';
  for (const [w, y] of steps) {
    temple += `<rect x="${f2(85.5 - w / 2)}" y="${y - 11}" width="${w}" height="12" fill="url(#jgStone)"/>`;
    edges += `<path d="M${f2(85.5 - w / 2)} ${y - 11} H${f2(85.5 + w / 2)}" stroke="#ffd870" stroke-width="1.1" opacity="0.75"/>`;
  }
  temple += `<rect x="71.5" y="52" width="28" height="18" fill="url(#jgStone)"/><rect x="79" y="58" width="13" height="12" fill="#0a1a10"/>`;
  edges += `<path d="M71.5 52 H99.5" stroke="#ffd870" stroke-width="1.1" opacity="0.8"/>`;

  const defs =
    head.defs + burst.defs + glowBack.defs + sun.defs + mist.defs + band.defs +
    K.L.gradient('jgSky', [[0, '#04281a'], [0.5, '#0d5232'], [1, '#05190f']]) +
    K.L.gradient('jgStone', [[0, '#3a4a32'], [1, '#141c12']]) +
    K.L.gradient('jgLeaf1', [[0, '#1f8a3a'], [1, '#0a3a18']], { x1: 0, y1: 1, x2: 0, y2: 0 }) +
    K.L.gradient('jgLeaf2', [[0, '#3fbf52'], [1, '#0f5a24']], { x1: 0, y1: 1, x2: 0, y2: 0 }) +
    K.L.gradient('jgJadeEdge', [[0, '#7affb0'], [0.5, '#16a050'], [1, '#05502a']], { x1: 0, y1: 0, x2: 1, y2: 1 }) +
    K.L.radial('jgJadeTop', [[0, '#e8fff0'], [0.5, '#6ff0a0'], [1, '#18a85a']], { cx: 0.4, cy: 0.35 }) +
    `<filter id="jgGemDrop" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="1.4" stdDeviation="1.2" flood-opacity="0.6"/></filter>` +
    `<filter id="jgHalo" x="-20%" y="-20%" width="140%" height="140%"><feMorphology operator="dilate" radius="3" in="SourceAlpha"/><feGaussianBlur stdDeviation="6"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.85  0 0 0 0 0.4  0 0 0 1 0"/></filter>` +
    `<filter id="jgLeafShade" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.55"/></filter>`;

  const body = `
    <rect width="${K.W}" height="${K.H}" fill="url(#jgSky)"/>
    ${glowBack.body}${burst.body}${sun.body}
    ${temple}${edges}${mist.body}
    ${K.bokeh([[18, 20, 2, '#fff3b0', 0.8], [154, 24, 2.2, '#fff3b0', 0.7], [30, 72, 1.4, '#c8ffd8', 0.7], [140, 70, 1.6, '#c8ffd8', 0.6]])}
    <g filter="url(#jgLeafShade)">
      ${leaf(-8, 112, 78, 58, 'jgLeaf1', 17)}${leaf(179, 112, 78, -58, 'jgLeaf1', 17)}
      ${leaf(-6, 40, 64, 104, 'jgLeaf2', 14)}${leaf(177, 40, 64, -104, 'jgLeaf2', 14)}
      ${leaf(2, 150, 70, 30, 'jgLeaf2', 15)}${leaf(169, 150, 70, -30, 'jgLeaf2', 15)}
    </g>
    <g transform="translate(${f2(85.5 - 100 * 0.57)} 5) scale(0.57)"><g filter="url(#jgHalo)" opacity="0.8">${head.body}</g>${head.body}</g>
    ${K.coin(22, 104, 9.5, { tilt: 0.66, rot: -16 })}
    ${K.coin(150, 106, 9, { tilt: 0.6, rot: 14 })}
    ${jade(38, 112, 6.5, -10)}${jade(134, 113, 6, 12)}
    ${band.body}`;
  return { defs, body, over: K.sparkle(116, 40, 6) + K.sparkle(58, 70, 4) + K.sparkle(124, 133, 4) };
}

module.exports = K.tile({
  out: 'assets/icons/jaguar-temple.webp',
  rim: 'green',
  scene,
  name: {
    lines: [
      { text: 'JAGUAR', y: 146, size: 31, font: 'Montserrat', ls: 0.8, max: 146 },
      { text: 'TEMPLE', y: 166.5, size: 16.5, font: 'Montserrat', ls: 4, max: 120, style: 'emerald' },
    ],
    outline: 2.2,
    depth: 3,
  },
});
