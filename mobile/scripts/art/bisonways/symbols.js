// The symbols of the wildlife ways slot (64 x 62 units each, the size of a cell): the five animals as portraits in gold-framed
// tiles of their own colours, the six royals (A K Q J 10 9) as slab letters, the WILD (a sunset medallion with the running
// bison and WILD on a ribbon; the free games' WILDs carry a x2, x3 or x5 badge) and the SCATTER (a gold coin with a storm and
// lightning). Transparent outside the art.
const L = require('./_lib');
const A = require('./_animals');

const W = 64;
const H = 62;
const MID = W / 2;

const piece = (id, build) => ({
  _id: id,
  width: W,
  height: H,
  scale: 3,
  out: `assets/bisonways/sym-${id}.webp`,
  quality: 90,
  svg: () => {
    const g = build();
    return L.svg(W, H, g.body, L.sharedDefs() + g.defs);
  },
});

/** An animal's portrait in a rounded tile of its colour, with a gold frame. */
function tile(id, animal, [light, dark], { scale = 0.3, dx = 0, dy = 2 } = {}) {
  const a = A[animal](id);
  const x = MID - 100 * scale + dx;
  const y = H / 2 - 100 * scale + dy;
  return {
    defs: `${a.defs}${L.radial(`${id}Bg`, [[0, light], [0.75, dark], [1, '#120604']], { cx: 0.5, cy: 0.38, r: 0.75 })}
      <clipPath id="${id}Clip"><rect x="3.5" y="3.5" width="${W - 7}" height="${H - 7}" rx="7"/></clipPath>
      ${L.gradient(`${id}Shine`, [[0, '#ffffff', 0.28], [0.5, '#ffffff', 0], [1, '#000000', 0.25]])}`,
    body: `<g filter="url(#gDrop)">
        <rect x="3.5" y="3.5" width="${W - 7}" height="${H - 7}" rx="7" fill="url(#${id}Bg)"/>
        <g clip-path="url(#${id}Clip)"><g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale})">${a.body}</g></g>
        <rect x="3.5" y="3.5" width="${W - 7}" height="${H - 7}" rx="7" fill="url(#${id}Shine)"/>
        <g filter="url(#gBev)"><rect x="2.5" y="2.5" width="${W - 5}" height="${H - 5}" rx="8" fill="none" stroke="url(#gGoldD)" stroke-width="3.2"/></g>
        <rect x="4.3" y="4.3" width="${W - 8.6}" height="${H - 8.6}" rx="6.4" fill="none" stroke="#2a1404" stroke-width="0.7" opacity="0.8"/>
      </g>`,
  };
}

const bison = () => tile('bi', 'bison', ['#ffa040', '#a8340c'], { scale: 0.29, dy: 2 });
const bear = () => tile('be', 'bear', ['#5aa860', '#14502a'], { scale: 0.29, dy: 3 });
const wolf = () => tile('wo', 'wolf', ['#6a8ae0', '#1a2a6a'], { scale: 0.29, dy: 1 });
const eagle = () => tile('ea', 'eagle', ['#7ad8e8', '#156a8a'], { scale: 0.3, dx: -3, dy: 0 });
const moose = () => tile('mo', 'moose', ['#c070c8', '#4a144a'], { scale: 0.29, dy: 2 });

/** A royal: a slab letter in its colour with a gold rim and a dark edge, on a soft glow. */
function royal(ch, [lt, md, dk], size = 46) {
  return {
    defs: `${L.gradient('rf', [[0, lt], [0.45, md], [1, dk]])}
      ${L.radial('rg', [[0, md, 0.45], [0.7, md, 0.08], [1, md, 0]])}
      ${L.gradient('rr', [[0, '#fff6c8'], [0.4, '#ffcf50'], [0.75, '#b8760a'], [1, '#ffe090']])}`,
    body: `<ellipse cx="${MID}" cy="${H / 2 + 1}" rx="28" ry="26" fill="url(#rg)"/>
      <g filter="url(#gDrop)">
        <text x="${MID}" y="${H / 2 + size * 0.36}" text-anchor="middle" font-family="Alfa Slab One" font-size="${size}" fill="none" stroke="#1e0a02" stroke-width="6" stroke-linejoin="round">${ch}</text>
        <g filter="url(#gBev)"><text x="${MID}" y="${H / 2 + size * 0.36}" text-anchor="middle" font-family="Alfa Slab One" font-size="${size}" fill="url(#rf)" stroke="url(#rr)" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round">${ch}</text></g>
        <text x="${MID}" y="${H / 2 + size * 0.36}" text-anchor="middle" font-family="Alfa Slab One" font-size="${size}" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="0.6">${ch}</text>
      </g>`,
  };
}
const RED = ['#ff9a8a', '#e8243a', '#7a0614'];
const BLUE = ['#9ac8ff', '#2a6ae8', '#0a2a7a'];
const PURPLE = ['#e0a8ff', '#9a3ae0', '#4a0a7a'];
const GREEN = ['#a8f0a0', '#2aa83a', '#0a5414'];
const ORANGE = ['#ffd08a', '#f08a1a', '#8a3a04'];
const TEAL = ['#9af0e8', '#1ab0a8', '#06504a'];

/** The bison running to the right, as one shape in a 200 x 120 box (the WILD, the scene's herd and the Home tile use it). */
const runner = A.runningBison;

/** The WILD: a sunset medallion in a gold ring with the running bison, WILD on a red ribbon; `mult` adds the free games' badge. */
function wild(mult) {
  return () => ({
    defs: `${L.radial('sun', [[0, '#fff0a0'], [0.35, '#ffb030'], [0.7, '#e0501a'], [1, '#6a0c20']], { cx: 0.5, cy: 0.62, r: 0.62 })}
      ${L.gradient('rib', [[0, '#ff6050'], [0.5, '#c4141e'], [1, '#600408']])}
      ${L.gradient('wt', [[0, '#fffbe6'], [0.4, '#ffe27a'], [0.75, '#f4a820'], [1, '#c87808']])}
      ${L.radial('badge', [[0, '#5a1a8a'], [1, '#22063a']])}`,
    body: `<g filter="url(#gDrop)">
        <circle cx="${MID}" cy="27" r="24" fill="url(#sun)"/>
        <path d="M${MID - 23} 33 Q ${MID} 29 ${MID + 23} 33 L ${MID + 23} 40 Q ${MID} 50 ${MID - 23} 40 Z" fill="#3a1006" opacity="0.85"/>
        <g transform="translate(${MID - 19} 13) scale(0.19)"><path d="${runner}" fill="#1a0602"/></g>
        <g filter="url(#gBev)"><circle cx="${MID}" cy="27" r="24.5" fill="none" stroke="url(#gGoldD)" stroke-width="3.4"/></g>
      </g>
      <g filter="url(#gDrop)">
        <g filter="url(#gBevSoft)"><path d="M3 41 L 61 41 L 58 49.5 L 61 58 L 3 58 L 6 49.5 Z" fill="url(#rib)"/></g>
        <path d="M3 42.4 H61 M3 56.6 H61" stroke="#ffd060" stroke-width="1" opacity="0.9"/>
        <text x="${MID}" y="55.6" text-anchor="middle" font-family="Rye" font-size="14" letter-spacing="1" fill="url(#wt)" stroke="#3a0204" stroke-width="2" paint-order="stroke" stroke-linejoin="round">WILD</text>
      </g>
      ${
        mult
          ? `<g filter="url(#gDrop)"><g filter="url(#gBev)"><circle cx="52" cy="10" r="10" fill="url(#gGoldD)"/></g><circle cx="52" cy="10" r="7.8" fill="url(#badge)"/>
             <text x="52" y="14" text-anchor="middle" font-family="Alfa Slab One" font-size="${mult >= 10 ? 8 : 10}" fill="#fff3b0" stroke="#22063a" stroke-width="1.2" paint-order="stroke">×${mult}</text></g>`
          : ''
      }`,
  });
}

/** The SCATTER: a gold coin with a storm cloud and a lightning bolt, SCATTER on a dark ribbon. */
function scatter() {
  return {
    defs: `${L.radial('sky', [[0, '#7a6ab8'], [0.6, '#2a1a5a'], [1, '#0c0620']], { cx: 0.5, cy: 0.3, r: 0.7 })}
      ${L.gradient('bolt', [[0, '#ffffff'], [0.4, '#fff2a0'], [1, '#ffb020']])}
      ${L.radial('glow', [[0, '#ffe680', 0.9], [1, '#ffe680', 0]])}
      ${L.gradient('st', [[0, '#fffbe6'], [0.5, '#ffe27a'], [1, '#e8a020']])}`,
    body: `<circle cx="${MID}" cy="28" r="30" fill="url(#glow)"/>
      <g filter="url(#gDrop)">
        <g filter="url(#gBev)"><circle cx="${MID}" cy="27" r="25" fill="url(#gGoldD)"/>
          ${Array.from({ length: 24 }, (_, i) => {
            const [x, y] = [MID + Math.sin((i * Math.PI) / 12) * 22.6, 27 - Math.cos((i * Math.PI) / 12) * 22.6];
            return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.1" fill="#fff3b0"/>`;
          }).join('')}
        </g>
        <circle cx="${MID}" cy="27" r="19.5" fill="url(#sky)"/>
        <path d="M${MID - 15} 24 C ${MID - 17} 17, ${MID - 9} 13, ${MID - 4} 16 C ${MID - 1} 9, ${MID + 10} 9, ${MID + 11} 17 C ${MID + 17} 16, ${MID + 18} 24, ${MID + 13} 25 Z" fill="#cfc8e8"/>
        <path d="M${MID - 15} 24 C ${MID - 8} 26, ${MID + 6} 26, ${MID + 13} 25" fill="none" stroke="#8a80b0" stroke-width="1.2"/>
        <path d="M${MID + 1} 22 L ${MID - 6} 33 L ${MID - 1} 33 L ${MID - 5} 43 L ${MID + 7} 29 L ${MID + 2} 29 L ${MID + 6} 22 Z" fill="url(#bolt)" stroke="#a86a00" stroke-width="0.7"/>
      </g>
      <g filter="url(#gDrop)">
        <g filter="url(#gBevSoft)"><path d="M2 43 L 62 43 L 59 51 L 62 59 L 2 59 L 5 51 Z" fill="#2a0c40"/></g>
        <path d="M2 44.2 H62 M2 57.8 H62" stroke="#ffd060" stroke-width="0.9"/>
        <text x="${MID}" y="55.8" text-anchor="middle" font-family="Rye" font-size="10.2" letter-spacing="0.4" fill="url(#st)" stroke="#12001e" stroke-width="1.6" paint-order="stroke">SCATTER</text>
      </g>`,
  };
}

module.exports = [
  piece('bison', bison),
  piece('bear', bear),
  piece('wolf', wolf),
  piece('eagle', eagle),
  piece('moose', moose),
  piece('a', () => royal('A', RED)),
  piece('k', () => royal('K', BLUE)),
  piece('q', () => royal('Q', PURPLE, 44)),
  piece('j', () => royal('J', GREEN)),
  piece('ten', () => royal('10', ORANGE, 38)),
  piece('nine', () => royal('9', TEAL)),
  piece('wild', wild(0)),
  piece('wild-x2', wild(2)),
  piece('wild-x3', wild(3)),
  piece('wild-x5', wild(5)),
  piece('scatter', scatter),
];
