// The animals of the wildlife ways slot, each a portrait drawn in a 200 x 200 box (the symbols, the scene and the Home tile
// place and scale them): the bison, the grizzly bear, the grey wolf, the bald eagle and the moose. Each returns { defs, body };
// `id` keeps the gradients of two copies apart.
const L = require('./_lib');

const C = 100;
const M = (half) => L.mirrored(C, half);
const S = (pts, closed = true) => L.smooth(pts, closed);
const eye = (x, y, rx, ry, iris, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt})">
    <ellipse rx="${rx + 2}" ry="${ry + 1.6}" fill="#1a0c04" opacity="0.55"/>
    <ellipse rx="${rx}" ry="${ry}" fill="${iris}"/>
    <ellipse cx="${rx * 0.1}" rx="${rx * 0.5}" ry="${ry * 0.78}" fill="#0c0602"/>
    <circle cx="${-rx * 0.28}" cy="${-ry * 0.35}" r="${Math.max(1.2, rx * 0.26)}" fill="#fff"/>
    <circle cx="${rx * 0.35}" cy="${ry * 0.3}" r="${Math.max(0.6, rx * 0.1)}" fill="#fff" opacity="0.7"/>
  </g>`;

function bison(id) {
  const mane = M([[0, 6], [34, 8], [66, 20], [88, 46], [94, 78], [86, 110], [66, 132], [40, 140], [0, 142]]);
  const face = M([[0, 56], [24, 60], [40, 76], [44, 100], [40, 126], [34, 150], [30, 170], [21, 183], [0, 188]]);
  const beard = M([[0, 150], [26, 160], [30, 178], [20, 194], [0, 200]]);
  const horn = (s) => {
    const p = (x, y) => `${(C + s * x).toFixed(1)} ${y}`;
    return `M${p(44, 100)} C ${p(66, 104)} ${p(86, 98)} ${p(92, 78)} C ${p(96, 64)} ${p(92, 52)} ${p(84, 40)} C ${p(86, 54)} ${p(84, 68)} ${p(76, 76)} C ${p(68, 84)} ${p(56, 86)} ${p(44, 84)} Z`;
  };
  const mop = M([[0, 30], [26, 32], [48, 44], [56, 64], [48, 84], [26, 90], [0, 88]]);
  const curls = (() => {
    const r = L.rng(11);
    let d = '';
    for (let i = 0; i < 70; i++) {
      const x = C + (r() - 0.5) * 108;
      const y = 34 + r() * 56;
      if (((x - C) / 56) ** 2 + ((y - 62) / 32) ** 2 > 1) continue;
      const s = 3 + r() * 3;
      d += `M${(x - s).toFixed(1)} ${y.toFixed(1)} a ${s} ${s * 0.8} 0 1 1 ${(s * 1.6).toFixed(1)} ${(-s * 0.4).toFixed(1)} `;
    }
    return d;
  })();
  return {
    defs: `${L.furFilter(`${id}Fur`, { scale: 9, freq: 0.07, seed: 5 })}${L.furFilter(`${id}FurS`, { scale: 4, freq: 0.12, seed: 9 })}
      ${L.radial(`${id}Mane`, [[0, '#9a6232'], [0.55, '#5a3416'], [1, '#2a1408']], { cx: 0.5, cy: 0.35, r: 0.7 })}
      ${L.gradient(`${id}Face`, [[0, '#a8743e'], [0.5, '#74461e'], [1, '#3e220c']])}
      ${L.gradient(`${id}Horn`, [[0, '#1a1410'], [0.55, '#4a4038'], [0.85, '#a89a86'], [1, '#e8dcc4']], { x1: 0, y1: 1, x2: 0.6, y2: 0 })}
      ${L.radial(`${id}Mop`, [[0, '#6a3c18'], [1, '#2c1608']])}
      ${L.radial(`${id}Muzzle`, [[0, '#4a2c18'], [0.7, '#24120a'], [1, '#120804']], { cx: 0.5, cy: 0.35, r: 0.7 })}`,
    body: `<g filter="url(#${id}Fur)"><path d="${mane}" fill="url(#${id}Mane)"/><path d="${beard}" fill="#2a1408"/></g>
      ${L.strands(21, 260, [10, 8, 190, 140], (x, y) => ((x - C) / 92) ** 2 + ((y - 74) / 66) ** 2 <= 1, (x, y) => Math.atan2(y - 150, x - C) + Math.PI * 0.05, ['#b07a40', '#2a1408', '#7a4a20'], { len: 9, width: 1.6, opacity: 0.6 })}
      <path d="${horn(1)}" fill="url(#${id}Horn)" stroke="#0c0806" stroke-width="1.2"/><path d="${horn(-1)}" fill="url(#${id}Horn)" stroke="#0c0806" stroke-width="1.2"/>
      <path d="M${C + 60} 92 C ${C + 78} 92, ${C + 88} 82, ${C + 88} 66 M${C - 60} 92 C ${C - 78} 92, ${C - 88} 82, ${C - 88} 66" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="0.35"/>
      <g filter="url(#${id}FurS)"><path d="${face}" fill="url(#${id}Face)"/></g>
      ${L.strands(22, 160, [56, 60, 144, 186], (x, y) => Math.abs(x - C) < 40 - (y - 60) * 0.08 && y < 180, (x, y) => Math.PI / 2 + (x - C) * 0.01, ['#c08a50', '#3a1e0a'], { len: 6, width: 1.1, opacity: 0.5 })}
      <g filter="url(#${id}Fur)"><path d="${mop}" fill="url(#${id}Mop)"/></g>
      <path d="${curls}" fill="none" stroke="#a06a34" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
      <path d="${curls}" fill="none" stroke="#1a0c04" stroke-width="0.9" stroke-linecap="round" opacity="0.5" transform="translate(1.5 1.5)"/>
      ${eye(C - 27, 106, 7, 5.2, '#4a2208', 8)}${eye(C + 27, 106, 7, 5.2, '#4a2208', -8)}
      <path d="M${C - 36} 98 Q ${C - 27} 92 ${C - 17} 99 M${C + 36} 98 Q ${C + 27} 92 ${C + 17} 99" fill="none" stroke="#1a0c04" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/>
      <ellipse cx="${C}" cy="168" rx="27" ry="20" fill="url(#${id}Muzzle)"/>
      <ellipse cx="${C}" cy="158" rx="16" ry="5" fill="#8a6040" opacity="0.4"/>
      <ellipse cx="${C - 11}" cy="170" rx="6" ry="4.6" fill="#050200" transform="rotate(-18 ${C - 11} 170)"/>
      <ellipse cx="${C + 11}" cy="170" rx="6" ry="4.6" fill="#050200" transform="rotate(18 ${C + 11} 170)"/>
      <path d="M${C - 9} 182 Q ${C} 186 ${C + 9} 182" fill="none" stroke="#050200" stroke-width="1.6" stroke-linecap="round"/>`,
  };
}

function bear(id) {
  const head = M([[0, 30], [36, 34], [62, 52], [76, 84], [74, 118], [60, 148], [36, 168], [0, 176]]);
  const muzzle = M([[0, 106], [18, 108], [32, 122], [34, 142], [24, 160], [0, 168]]);
  const ear = (s) => `<circle cx="${C + s * 56}" cy="42" r="22" fill="url(#${id}Fur)"/><circle cx="${C + s * 56}" cy="44" r="12" fill="#3a1e0c"/><circle cx="${C + s * 55}" cy="45" r="8" fill="#6a3c1c" opacity="0.6"/>`;
  return {
    defs: `${L.furFilter(`${id}Shag`, { scale: 7, freq: 0.08, seed: 13 })}
      ${L.radial(`${id}Fur`, [[0, '#c0803c'], [0.55, '#8a521e'], [1, '#4a260c']], { cx: 0.5, cy: 0.4, r: 0.65 })}
      ${L.radial(`${id}Muzzle`, [[0, '#e8c08a'], [0.6, '#c08a50'], [1, '#8a5a2a']], { cx: 0.5, cy: 0.3, r: 0.75 })}`,
    body: `<g filter="url(#${id}Shag)">${ear(1)}${ear(-1)}<path d="${head}" fill="url(#${id}Fur)"/></g>
      ${L.strands(31, 300, [24, 30, 176, 176], (x, y) => ((x - C) / 72) ** 2 + ((y - 100) / 70) ** 2 <= 1, (x, y) => Math.atan2(y - 128, x - C), ['#d8a060', '#4a260c', '#a86a2c'], { len: 7, width: 1.3, opacity: 0.55 })}
      <path d="M${C - 46} 84 Q ${C - 30} 74 ${C - 14} 82 M${C + 46} 84 Q ${C + 30} 74 ${C + 14} 82" fill="none" stroke="#e0a868" stroke-width="5" stroke-linecap="round" opacity="0.45"/>
      ${eye(C - 30, 94, 6.2, 5.4, '#3a1a06')}${eye(C + 30, 94, 6.2, 5.4, '#3a1a06')}
      <g filter="url(#${id}Shag)"><path d="${muzzle}" fill="url(#${id}Muzzle)"/></g>
      ${L.strands(32, 90, [66, 106, 134, 166], (x, y) => ((x - C) / 30) ** 2 + ((y - 138) / 28) ** 2 <= 1, (x, y) => Math.atan2(y - 120, x - C), ['#f4d4a4', '#a06a34'], { len: 4, width: 1, opacity: 0.5 })}
      <path d="M${C - 16} 120 C ${C - 16} 110, ${C + 16} 110, ${C + 16} 120 C ${C + 16} 130, ${C + 6} 136, ${C} 138 C ${C - 6} 136, ${C - 16} 130, ${C - 16} 120 Z" fill="#140a06"/>
      <ellipse cx="${C - 5}" cy="117" rx="5" ry="2.6" fill="#fff" opacity="0.45"/>
      <path d="M${C} 138 L ${C} 148 M${C - 12} 152 Q ${C} 158 ${C + 12} 152" fill="none" stroke="#3a1e0c" stroke-width="2" stroke-linecap="round"/>`,
  };
}

function wolf(id) {
  const head = M([[0, 46], [22, 50], [44, 62], [66, 86], [78, 110], [66, 128], [44, 144], [26, 164], [12, 180], [0, 184]]);
  const ear = (s) => `M${C + s * 18} 62 L ${C + s * 50} 8 L ${C + s * 68} 86 Z`;
  const earIn = (s) => `M${C + s * 28} 60 L ${C + s * 49} 24 L ${C + s * 60} 78 Z`;
  const mask = M([[0, 150], [12, 144], [18, 126], [30, 114], [48, 116], [66, 124], [50, 144], [32, 160], [16, 176], [0, 182]]);
  const bridge = `M${C - 16} 60 C ${C - 12} 96, ${C - 13} 128, ${C - 14} 152 Q ${C} 158 ${C + 14} 152 C ${C + 13} 128, ${C + 12} 96, ${C + 16} 60 Q ${C} 54 ${C - 16} 60 Z`;
  return {
    defs: `${L.furFilter(`${id}Shag`, { scale: 8, freq: 0.08, seed: 17 })}
      ${L.radial(`${id}Grey`, [[0, '#a8a8b0'], [0.5, '#6a6a78'], [1, '#2e2e3a']], { cx: 0.5, cy: 0.3, r: 0.75 })}
      ${L.gradient(`${id}Mask`, [[0, '#ffffff'], [1, '#c8c8d0']])}
      ${L.radial(`${id}Iris`, [[0, '#ffe07a'], [0.6, '#f0a020'], [1, '#a05a00']])}
      ${L.gradient(`${id}Bridge`, [[0, '#4a4a58'], [0.6, '#7a7a88'], [1, '#a8a8b4']])}`,
    body: `<g filter="url(#${id}Shag)">
        <path d="${ear(1)}" fill="url(#${id}Grey)"/><path d="${ear(-1)}" fill="url(#${id}Grey)"/>
        <path d="${head}" fill="url(#${id}Grey)"/>
      </g>
      <path d="${earIn(1)}" fill="#3a2a2e"/><path d="${earIn(-1)}" fill="#3a2a2e"/>
      <path d="M${C + 28} 60 L ${C + 49} 24 L ${C + 52} 40 Z M${C - 28} 60 L ${C - 49} 24 L ${C - 52} 40 Z" fill="#c8b8b8" opacity="0.5"/>
      ${L.strands(41, 260, [22, 46, 178, 180], (x, y) => ((x - C) / 76) ** 2 + ((y - 112) / 66) ** 2 <= 1, (x, y) => Math.atan2(y - 150, x - C), ['#d0d0d8', '#262630', '#8a8a98'], { len: 8, width: 1.2, opacity: 0.55 })}
      <g filter="url(#${id}Shag)"><path d="${mask}" fill="url(#${id}Mask)"/></g>
      <g filter="url(#${id}Shag)"><path d="${bridge}" fill="url(#${id}Bridge)"/></g>
      ${L.strands(42, 70, [84, 60, 116, 150], (x, y) => Math.abs(x - C) < 13, () => Math.PI / 2, ['#c8c8d4', '#30303c'], { len: 7, width: 1, opacity: 0.5 })}
      <path d="M${C} 54 L ${C - 9} 92 L ${C} 100 L ${C + 9} 92 Z" fill="#26262e" opacity="0.55"/>
      <path d="M${C - 40} 92 Q ${C - 28} 84 ${C - 15} 98 Q ${C - 28} 104 ${C - 40} 92 Z M${C + 40} 92 Q ${C + 28} 84 ${C + 15} 98 Q ${C + 28} 104 ${C + 40} 92 Z" fill="#0c0c12"/>
      ${eye(C - 27, 95, 6.4, 4, `url(#${id}Iris)`, 16)}${eye(C + 27, 95, 6.4, 4, `url(#${id}Iris)`, -16)}
      <path d="M${C - 40} 90 L ${C - 18} 100 M${C + 40} 90 L ${C + 18} 100" stroke="#14141c" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M${C - 12} 160 C ${C - 12} 152, ${C + 12} 152, ${C + 12} 160 C ${C + 12} 168, ${C + 4} 173, ${C} 174 C ${C - 4} 173, ${C - 12} 168, ${C - 12} 160 Z" fill="#0c0c12"/>
      <ellipse cx="${C - 4}" cy="157" rx="4" ry="2" fill="#fff" opacity="0.5"/>
      <path d="M${C} 174 L ${C} 181" stroke="#3a3a44" stroke-width="1.6"/>`,
  };
}

function eagle(id) {
  // in profile, looking right
  const head = S([[34, 196], [30, 160], [40, 120], [56, 82], [80, 56], [110, 46], [138, 52], [152, 64], [150, 84], [140, 100], [128, 112], [112, 126], [102, 150], [104, 180], [110, 196]]);
  const beak = `M146 66 C 168 64, 188 76, 192 98 C 194 110, 188 122, 178 126 C 182 116, 180 106, 172 102 C 162 108, 148 110, 138 104 C 140 92, 142 78, 146 66 Z`;
  const lower = `M140 102 C 152 108, 166 106, 172 102 C 170 110, 160 116, 146 114 Z`;
  return {
    defs: `${L.furFilter(`${id}Feath`, { scale: 7, freq: 0.06, seed: 23 })}
      ${L.radial(`${id}White`, [[0, '#ffffff'], [0.6, '#eceaf2'], [1, '#a8a6b8']], { cx: 0.6, cy: 0.3, r: 0.8 })}
      ${L.gradient(`${id}Beak`, [[0, '#fff2a0'], [0.45, '#f8c820'], [1, '#b87a00']], { x1: 0, y1: 0, x2: 0.4, y2: 1 })}
      ${L.gradient(`${id}Body`, [[0, '#6a4020'], [1, '#2a1608']])}`,
    body: `<path d="M20 200 C 30 172, 70 160, 120 168 C 150 172, 176 186, 186 200 Z" fill="url(#${id}Body)"/>
      ${L.strands(51, 90, [24, 168, 186, 200], (x, y) => y > 172 + Math.abs(x - 104) * 0.08, () => Math.PI * 0.4, ['#8a5a30', '#1a0c04'], { len: 8, width: 1.6, opacity: 0.6 })}
      <g filter="url(#${id}Feath)"><path d="${head}" fill="url(#${id}White)"/></g>
      ${L.strands(52, 160, [30, 48, 150, 196], (x, y) => x > 34 + (196 - y) * 0.05 && x < 140 - (y - 60) * 0.35 && y > 52, (x, y) => Math.PI * 0.62 + (y - 120) * 0.003, ['#c8c6d8', '#ffffff'], { len: 9, width: 1.2, opacity: 0.6 })}
      <path d="${beak}" fill="url(#${id}Beak)" stroke="#8a5400" stroke-width="1"/>
      <path d="${lower}" fill="#e8a810" stroke="#8a5400" stroke-width="0.8"/>
      <path d="M150 70 C 164 70, 178 78, 184 92" fill="none" stroke="#fff8c0" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
      <ellipse cx="158" cy="80" rx="3.4" ry="2" fill="#5a3400"/>
      <path d="M110 70 C 122 62, 138 62, 148 70 C 140 72, 128 74, 116 76 Z" fill="#7a7890" opacity="0.6"/>
      ${eye(128, 82, 6.6, 6, '#f8c820')}
      <path d="M112 74 C 124 66, 140 68, 146 74" fill="none" stroke="#2a2838" stroke-width="2.6" stroke-linecap="round"/>`,
  };
}

function moose(id) {
  const antler = (s) => {
    const p = (x, y) => `${(C + s * x).toFixed(1)} ${y}`;
    // the beam from the head, a broad palm, and tines along its top edge
    return `M${p(26, 64)} Q ${p(34, 52)} ${p(46, 48)} L ${p(50, 32)} Q ${p(55, 42)} ${p(60, 43)} L ${p(66, 28)} Q ${p(70, 40)} ${p(75, 41)} L ${p(83, 27)} Q ${p(86, 40)} ${p(90, 42)} L ${p(100, 31)} Q ${p(100, 44)} ${p(102, 47)} L ${p(112, 42)} Q ${p(108, 56)} ${p(103, 63)} Q ${p(94, 77)} ${p(72, 78)} Q ${p(50, 79)} ${p(32, 73)} Z`;
  };
  const face = M([[0, 46], [20, 48], [34, 60], [38, 84], [34, 110], [30, 134], [32, 156], [34, 172], [24, 184], [0, 188]]);
  const ear = (s) => `M${C + s * 32} 70 C ${C + s * 50} 60, ${C + s * 68} 66, ${C + s * 72} 76 C ${C + s * 62} 84, ${C + s * 46} 84, ${C + s * 34} 80 Z`;
  return {
    defs: `${L.furFilter(`${id}Shag`, { scale: 5, freq: 0.1, seed: 29 })}
      ${L.gradient(`${id}Antler`, [[0, '#f2dcae'], [0.5, '#c8a06a'], [1, '#7a5a32']])}
      ${L.gradient(`${id}Face`, [[0, '#7a5034'], [0.55, '#4a2c18'], [1, '#2a160a']])}
      ${L.radial(`${id}Nose`, [[0, '#6a4a34'], [1, '#2a180c']], { cx: 0.5, cy: 0.3, r: 0.7 })}`,
    body: `<g filter="url(#${id}Shag)"><path d="${antler(1)}" fill="url(#${id}Antler)"/><path d="${antler(-1)}" fill="url(#${id}Antler)"/></g>
      <path d="${antler(1)}" fill="none" stroke="#5a3e1e" stroke-width="1.2" opacity="0.7"/><path d="${antler(-1)}" fill="none" stroke="#5a3e1e" stroke-width="1.2" opacity="0.7"/>
      <path d="M${C + 40} 58 C ${C + 60} 54, ${C + 80} 50, ${C + 92} 48 M${C - 40} 58 C ${C - 60} 54, ${C - 80} 50, ${C - 92} 48" fill="none" stroke="#fff4d8" stroke-width="2" opacity="0.6"/>
      <g filter="url(#${id}Shag)"><path d="${ear(1)}" fill="#3a2214"/><path d="${ear(-1)}" fill="#3a2214"/>
      <path d="M${C} 176 C ${C + 8} 186, ${C + 6} 198, ${C} 200 C ${C - 6} 198, ${C - 8} 186, ${C} 176 Z" fill="#2a160a"/>
      <path d="${face}" fill="url(#${id}Face)"/></g>
      ${L.strands(61, 170, [62, 48, 138, 186], (x, y) => Math.abs(x - C) < 34 && y < 176, () => Math.PI / 2, ['#9a6a44', '#1a0c04'], { len: 7, width: 1.1, opacity: 0.5 })}
      ${eye(C - 26, 92, 5.6, 4.6, '#2a1206', 10)}${eye(C + 26, 92, 5.6, 4.6, '#2a1206', -10)}
      <ellipse cx="${C}" cy="160" rx="30" ry="24" fill="url(#${id}Nose)"/>
      <ellipse cx="${C}" cy="146" rx="18" ry="6" fill="#9a7458" opacity="0.35"/>
      <ellipse cx="${C - 13}" cy="164" rx="6" ry="8" fill="#0a0402" transform="rotate(14 ${C - 13} 164)"/>
      <ellipse cx="${C + 13}" cy="164" rx="6" ry="8" fill="#0a0402" transform="rotate(-14 ${C + 13} 164)"/>
      <path d="M${C - 14} 180 Q ${C} 186 ${C + 14} 180" fill="none" stroke="#0a0402" stroke-width="1.8" stroke-linecap="round"/>`,
  };
}

/**
 * A bison running to the right, in one shape (a 200 x 120 box): the great hump over the front legs, the head low with its
 * horn and beard, the slimmer hindquarters, the tail with its tuft, and the legs at a gallop.
 */
const runningBison = L.smooth(
  [
    [10, 50], [4, 63], [13, 60], [22, 44], [40, 31], [70, 26], [95, 13], [118, 5], [138, 12], [151, 27], [161, 35], [168, 30],
    [177, 22], [173, 37], [181, 49], [185, 63], [178, 71], [171, 84], [160, 81], [152, 86], [150, 92], [165, 100], [176, 111],
    [171, 116], [156, 105], [144, 99], [137, 112], [139, 118], [129, 118], [124, 100], [108, 96], [82, 92], [67, 91], [78, 107],
    [84, 116], [75, 118], [61, 101], [52, 91], [34, 104], [20, 112], [15, 106], [35, 92], [29, 80], [24, 63],
  ],
  true,
  0.38
);

module.exports = { bison, bear, wolf, eagle, moose, runningBison };
