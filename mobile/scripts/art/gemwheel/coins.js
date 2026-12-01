// The coins of the multiplier reel (64 x 64 units each): a "chakra" coin, a gold rim set with studs round an enamel disc in the
// colour of the coin's tier with its multiplier, and the WHEEL coin (a little Lucky Wheel with a gold pointer and WHEEL on a
// ribbon). Transparent outside the coin.
const L = require('./_lib');

const S = 64;
const C = 32;

const TIERS = {
  copper: ['#ffd9b8', '#c8743a', '#7a3810', '#341402', '#e9a070'],
  green: L.JEWELS.emerald,
  teal: L.JEWELS.teal,
  blue: L.JEWELS.sapphire,
  purple: L.JEWELS.amethyst,
  red: L.JEWELS.ruby,
};

function studs(n, r, size) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = L.polar(C, C, r, (360 * i) / n);
    out += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${size}"/>`;
  }
  return out;
}

function rays(n, r1, r2) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (360 * i) / n;
    const p1 = L.polar(C, C, r1, a - 360 / n / 4);
    const p2 = L.polar(C, C, r2, a);
    const p3 = L.polar(C, C, r1, a + 360 / n / 4);
    d += `M${C} ${C} L ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} L ${p2[0].toFixed(2)} ${p2[1].toFixed(2)} L ${p3[0].toFixed(2)} ${p3[1].toFixed(2)} Z `;
  }
  return d;
}

function coin(id, label, tier, { size = 22, glow = false } = {}) {
  const [lt, mid, dk, deep, gl] = TIERS[tier];
  return {
    _id: id,
    width: S,
    height: S,
    scale: 3,
    out: `assets/gemwheel/coin-${id}.webp`,
    quality: 90,
    svg: () =>
      L.svg(
        S,
        S,
        `${glow ? `<circle cx="${C}" cy="${C}" r="32" fill="url(#halo)"/>` : ''}
        <g filter="url(#gDrop)">
          <g filter="url(#gBev)">
            <circle cx="${C}" cy="${C}" r="27.5" fill="url(#gGoldD)"/>
            <g fill="url(#gGold)">${studs(16, 25.2, 1.9)}</g>
          </g>
          <circle cx="${C}" cy="${C}" r="27.5" fill="none" stroke="#4a2602" stroke-width="0.9"/>
          <circle cx="${C}" cy="${C}" r="21.4" fill="url(#gGoldDeep)"/>
          <circle cx="${C}" cy="${C}" r="20.2" fill="url(#field)"/>
          <path d="${rays(16, 9, 20)}" fill="${lt}" opacity="0.16"/>
          <circle cx="${C}" cy="${C}" r="20.2" fill="url(#gloss)"/>
          <circle cx="${C}" cy="${C}" r="20.2" fill="none" stroke="${deep}" stroke-width="1"/>
          <circle cx="${C}" cy="${C}" r="27" fill="none" stroke="#fff6c8" stroke-opacity="0.55" stroke-width="0.6"/>
          <text x="${C}" y="${C + size * 0.36}" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="${size}" letter-spacing="-0.5" fill="url(#num)" stroke="#2a1202" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round">${label}</text>
        </g>`,
        `${L.sharedDefs()}
        ${L.radial('field', [[0, gl], [0.45, mid], [0.85, dk], [1, deep]], { cx: 0.42, cy: 0.36, r: 0.72 })}
        ${L.radial('gloss', [[0, '#ffffff', 0.45], [0.5, '#ffffff', 0.05], [1, '#ffffff', 0]], { cx: 0.35, cy: 0.22, r: 0.6 })}
        ${L.gradient('num', [[0, '#fffbe6'], [0.35, '#ffe68a'], [0.7, '#f4b030'], [1, '#d08a10']])}
        ${L.radial('halo', [[0.6, gl, 0.8], [1, gl, 0]])}`
      ),
  };
}

/** The WHEEL coin: a little two-colour wheel with gold spokes and a crown hub, a pointer on top and WHEEL on a ribbon. */
const wheelCoin = {
  _id: 'wheel',
  width: S,
  height: S,
  scale: 3,
  out: 'assets/gemwheel/coin-wheel.webp',
  quality: 92,
  svg: () => {
    const n = 12;
    let segs = '';
    for (let i = 0; i < n; i++) {
      const a1 = (360 * i) / n;
      const a2 = (360 * (i + 1)) / n;
      const p1 = L.polar(C, C - 2, 21, a1);
      const p2 = L.polar(C, C - 2, 21, a2);
      segs += `<path d="M${C} ${C - 2} L ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} A 21 21 0 0 1 ${p2[0].toFixed(2)} ${p2[1].toFixed(2)} Z" fill="${i % 3 === 0 ? 'url(#segGold)' : i % 2 ? 'url(#segPink)' : 'url(#segTeal)'}"/>`;
    }
    let spokes = '';
    for (let i = 0; i < n; i++) {
      const p = L.polar(C, C - 2, 21, (360 * i) / n);
      spokes += `M${C} ${C - 2} L ${p[0].toFixed(2)} ${p[1].toFixed(2)} `;
    }
    return L.svg(
      S,
      S,
      `<circle cx="${C}" cy="${C}" r="32" fill="url(#halo)"/>
      <g filter="url(#gDrop)">
        <g filter="url(#gBev)">
          <circle cx="${C}" cy="${C - 2}" r="26" fill="url(#gGoldD)"/>
          <g fill="#fff3b0">${Array.from({ length: 16 }, (_, i) => {
            const [x, y] = L.polar(C, C - 2, 23.6, (360 * i) / 16 + 11.25);
            return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.5"/>`;
          }).join('')}</g>
        </g>
        ${segs}
        <path d="${spokes}" stroke="url(#gGold)" stroke-width="1.4"/>
        <circle cx="${C}" cy="${C - 2}" r="21" fill="url(#gloss)"/>
        <circle cx="${C}" cy="${C - 2}" r="21" fill="none" stroke="#4a2602" stroke-width="0.9"/>
        <g filter="url(#gBev)"><circle cx="${C}" cy="${C - 2}" r="7.2" fill="url(#gGoldD)"/></g>
        <path d="M${C - 4.2} ${C - 0.4} L ${C - 4.6} ${C - 5.6} L ${C - 2.2} ${C - 3.4} L ${C} ${C - 6.6} L ${C + 2.2} ${C - 3.4} L ${C + 4.6} ${C - 5.6} L ${C + 4.2} ${C - 0.4} Z" fill="#c4102a" stroke="#5a0010" stroke-width="0.5"/>
        <g filter="url(#gBev)"><path d="M${C - 5} 1.5 L ${C + 5} 1.5 L ${C} 10.5 Z" fill="url(#gGoldD)"/></g>
        <circle cx="${C}" cy="4.6" r="1.6" fill="#ff3a5a"/>
      </g>
      <g filter="url(#gDrop)">
        <g filter="url(#gBevSoft)"><path d="M3 47 L 61 47 L 58 54 L 61 61 L 3 61 L 6 54 Z" fill="url(#rib)"/></g>
        <path d="M3 48.2 H61 M3 59.8 H61" stroke="#ffe080" stroke-width="0.9"/>
        <text x="${C}" y="58.2" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="11.5" letter-spacing="1.2" fill="url(#num)" stroke="#3a0006" stroke-width="2" paint-order="stroke" stroke-linejoin="round">WHEEL</text>
      </g>`,
      `${L.sharedDefs()}
      ${L.radial('segPink', [[0, '#ff7ac8'], [1, '#a8106a']], { cx: 0.5, cy: 0.5, r: 0.6 })}
      ${L.radial('segTeal', [[0, '#5ff0e0'], [1, '#06706a']], { cx: 0.5, cy: 0.5, r: 0.6 })}
      ${L.radial('segGold', [[0, '#fff0a0'], [1, '#d08a10']], { cx: 0.5, cy: 0.5, r: 0.6 })}
      ${L.radial('gloss', [[0, '#ffffff', 0.5], [0.5, '#ffffff', 0.05], [1, '#ffffff', 0]], { cx: 0.35, cy: 0.22, r: 0.6 })}
      ${L.gradient('rib', [[0, '#ff5a8a'], [0.45, '#c4104a'], [1, '#600022']])}
      ${L.gradient('num', [[0, '#fffbe6'], [0.35, '#ffe68a'], [0.7, '#f4b030'], [1, '#d08a10']])}
      ${L.radial('halo', [[0.55, '#ffd2f0', 0.85], [1, '#ff7ad0', 0]])}`
    );
  },
};

module.exports = [
  coin('x1', '1×', 'copper'),
  coin('x2', '2×', 'green'),
  coin('x3', '3×', 'teal'),
  coin('x5', '5×', 'blue'),
  coin('x10', '10×', 'purple', { size: 18.5, glow: true }),
  coin('x15', '15×', 'red', { size: 18.5, glow: true }),
  wheelCoin,
];
