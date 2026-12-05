// A golden jaguar idol seen from the front: a carved gold head with engraved rosettes, glowing emerald eyes, a jade stone on
// the brow and ivory fangs. Drawn in a 200 x 210 box (x = 100 is its middle); returns { defs, body }, `id` keeps the
// gradients and filters of two copies apart. Used by the Home tile (icon.js).
const L = require('./_lib');

const C = 100;
const f2 = (n) => Number(n).toFixed(2);
const M = (half) => L.mirrored(C, half);
// a piece drawn on the right and its mirror image on the left, lit together (so the light comes from one side for both)
const pair = (markup) => `${markup}<g transform="translate(${2 * C} 0) scale(-1 1)">${markup}</g>`;

// A jaguar rosette cut into the metal: four or five spots in a broken ring round a smaller one, each with a lit lower edge.
function rosette(x, y, r, seed = 1) {
  const n = 4 + (seed % 2);
  let dark = '', lit = '';
  for (let i = 0; i < n; i++) {
    const a = ((i + (seed % 3) * 0.3) / n) * Math.PI * 2;
    const px = x + Math.cos(a) * r * 0.82, py = y + Math.sin(a) * r * 0.82;
    const rx = r * (0.42 + ((seed * (i + 3)) % 5) * 0.04), ry = r * 0.27;
    const rot = (a * 180) / Math.PI + 90;
    lit += `<ellipse cx="${f2(px + 0.6)}" cy="${f2(py + 0.8)}" rx="${f2(rx)}" ry="${f2(ry)}" transform="rotate(${f2(rot)} ${f2(px + 0.6)} ${f2(py + 0.8)})"/>`;
    dark += `<ellipse cx="${f2(px)}" cy="${f2(py)}" rx="${f2(rx)}" ry="${f2(ry)}" transform="rotate(${f2(rot)} ${f2(px)} ${f2(py)})"/>`;
  }
  return `<g fill="#fff3b8" opacity="0.5">${lit}<circle cx="${f2(x + 0.5)}" cy="${f2(y + 0.7)}" r="${f2(r * 0.26)}"/></g>
    <g fill="#5a2e00" opacity="0.82">${dark}<circle cx="${x}" cy="${y}" r="${f2(r * 0.26)}"/></g>`;
}

function idol(id) {
  const head = M([[0, 30], [20, 30], [40, 36], [58, 46], [72, 60], [82, 78], [88, 100], [88, 120], [82, 140], [72, 156], [58, 170], [42, 182], [24, 192], [0, 196]]);
  const plate = M([[0, 32], [14, 34], [24, 44], [26, 60], [20, 74], [10, 84], [0, 88]]);
  const bridge = M([[0, 86], [11, 90], [13, 110], [19, 126], [0, 130]]);
  const chin = M([[0, 184], [15, 186], [18, 196], [0, 204]]);
  const ear = 'M126 58 C 122 30, 148 12, 170 20 C 188 28, 188 56, 174 72 Z';
  const earIn = 'M135 56 C 134 36, 152 26, 166 31 C 177 37, 176 54, 167 63 Z';
  const ruff = 'M166 92 L 197 104 L 181 114 L 200 130 L 179 135 L 196 154 L 170 152 L 181 172 L 152 166 Z';
  const brow = 'M104 92 C 116 79, 138 72, 163 81 C 157 88, 145 90, 134 92 C 122 94, 112 98, 106 103 Z';
  const eye = 'M110 104 C 120 92, 139 88, 157 94 C 151 106, 137 113, 122 113 C 116 112, 112 109, 110 104 Z';
  const nose = 'M78 127 C 90 120, 110 120, 122 127 C 120 140, 110 148, 100 153 C 90 148, 80 140, 78 127 Z';
  const mouth = 'M73 173 C 86 187, 114 187, 127 173 C 116 182, 106 184, 100 184 C 94 184, 84 182, 73 173 Z';
  const fang = 'M107 176 L 118 174 L 111 197 Z';
  const spots = [
    [58, 60, 6], [46, 82, 5], [50, 112, 6.5], [62, 134, 5.4], [40, 134, 4.4], [72, 150, 3.8], [34, 104, 3.6], [70, 40, 4.2],
  ];
  // fur grooves on the cheeks
  const grooves = 'M150 120 q 14 4 22 14 M146 132 q 12 6 18 16 M156 108 q 12 0 22 6';
  let dots = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) dots += `<circle cx="${f2(108 + c * 5 + r * 1.2)}" cy="${f2(161 + r * 4.4)}" r="1.15" fill="#5a2e00" opacity="0.8"/>`;

  const defs = `
    ${L.radial(`${id}Gold`, [[0, '#fff6cf'], [0.28, '#ffd650'], [0.62, '#e09a1a'], [0.86, '#a8600c'], [1, '#6a3804']], { cx: 0.4, cy: 0.3, r: 0.75 })}
    ${L.gradient(`${id}GoldV`, [[0, '#fff3c0'], [0.35, '#ffd24a'], [0.7, '#d8901a'], [1, '#8a4c06']])}
    ${L.gradient(`${id}Deep`, [[0, '#e8a628'], [0.55, '#a8640e'], [1, '#5a2e02']])}
    ${L.gradient(`${id}Pale`, [[0, '#fffbe6'], [0.5, '#ffe9a2'], [1, '#e8b448']])}
    ${L.gradient(`${id}Nose`, [[0, '#8a4a1a'], [0.5, '#4a1e08'], [1, '#2a0e02']])}
    ${L.gradient(`${id}Ivory`, [[0, '#ffffff'], [0.6, '#f4ead2'], [1, '#c8b48a']])}
    ${L.radial(`${id}Eye`, [[0, '#f0ffe8'], [0.3, '#9dff8a'], [0.65, '#22c454'], [1, '#06501e']], { cx: 0.45, cy: 0.45, r: 0.6 })}
    ${L.radial(`${id}Jade`, [[0, '#e0fff0'], [0.35, '#5fe08f'], [0.8, '#0f7a3c'], [1, '#064a22']], { cx: 0.38, cy: 0.35, r: 0.7 })}
    ${L.bevel(`${id}Bev`, { rel: 2.6, depth: 4.5, shine: 0.85, shade: 0.5, exp: 20, az: 235, el: 52 })}
    ${L.bevel(`${id}BevS`, { rel: 1.3, depth: 3, shine: 0.9, shade: 0.4, exp: 22, az: 235, el: 55 })}
    <filter id="${id}EyeGlow" x="-60%" y="-80%" width="220%" height="260%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="${id}Drop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity="0.6"/></filter>`;

  const body = `<g filter="url(#${id}Drop)">
    <g filter="url(#${id}BevS)">${pair(`<path d="${ruff}" fill="url(#${id}Deep)"/>`)}</g>
    <g filter="url(#${id}BevS)">${pair(`<path d="${ear}" fill="url(#${id}GoldV)"/>`)}</g>
    ${pair(`<path d="${earIn}" fill="url(#${id}Deep)" opacity="0.9"/><path d="M142 50 q 8 -12 20 -14 M146 56 q 8 -8 18 -8" fill="none" stroke="#5a2e00" stroke-width="1.2" opacity="0.6"/>`)}
    <g filter="url(#${id}Bev)"><path d="${head}" fill="url(#${id}Gold)"/></g>
    <g>${spots.map(([x, y, r], i) => rosette(x, y, r, i + 2) + rosette(2 * C - x, y, r, i + 5)).join('')}</g>
    ${pair(`<path d="${grooves}" fill="none" stroke="#5a2e00" stroke-width="1.3" stroke-linecap="round" opacity="0.55"/>`)}
    <g filter="url(#${id}BevS)"><path d="${plate}" fill="url(#${id}GoldV)"/></g>
    <g filter="url(#${id}BevS)"><path d="${bridge}" fill="url(#${id}GoldV)"/></g>
    <g filter="url(#${id}BevS)">${pair(`<path d="${brow}" fill="url(#${id}GoldV)"/>`)}</g>
    <g filter="url(#${id}EyeGlow)" opacity="0.9">${pair(`<path d="${eye}" fill="#3dff7a"/>`)}</g>
    ${pair(`<path d="${eye}" fill="url(#${id}Eye)" stroke="#3a1a00" stroke-width="1.6"/>
      <ellipse cx="134" cy="101" rx="2.8" ry="8" fill="#03140a"/>
      <circle cx="127.5" cy="97" r="2.3" fill="#fff"/><circle cx="139.5" cy="106" r="1" fill="#fff" opacity="0.8"/>`)}
    <g filter="url(#${id}BevS)">${pair(`<ellipse cx="113" cy="165" rx="16" ry="12" fill="url(#${id}Pale)"/>`)}</g>
    ${pair(dots)}
    <g filter="url(#${id}BevS)"><path d="${nose}" fill="url(#${id}Nose)"/></g>
    <ellipse cx="100" cy="129" rx="13" ry="3.2" fill="#fff" opacity="0.35"/>
    <path d="M100 153 L 100 163" stroke="#5a2e00" stroke-width="1.6" stroke-linecap="round"/>
    <g filter="url(#${id}BevS)"><path d="${chin}" fill="url(#${id}GoldV)"/></g>
    <path d="${mouth}" fill="#2a0e00"/>
    <g filter="url(#${id}BevS)">${pair(`<path d="${fang}" fill="url(#${id}Ivory)" stroke="#6a4a20" stroke-width="0.6"/>`)}</g>
    <g filter="url(#${id}BevS)"><circle cx="100" cy="58" r="10" fill="url(#${id}GoldV)"/></g>
    <circle cx="100" cy="58" r="7" fill="url(#${id}Jade)" stroke="#3a2000" stroke-width="0.8"/>
    <ellipse cx="97.5" cy="55" rx="3" ry="1.8" fill="#fff" opacity="0.75" transform="rotate(-25 97.5 55)"/>
  </g>`;
  return { defs, body };
}

module.exports = { idol, rosette };
