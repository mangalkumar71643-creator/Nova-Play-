// The buttons of the gem-wheel slot: the big spin button (a gold rim set with studs, a royal-blue face with a circling gold
// arrow round a diamond), its lit state, the small round buttons (the app draws their icons) and the EX switch (off / on).
const L = require('./_lib');

/** The circling arrow of the spin button: a thick arc with an arrow head. */
function arrow(cx, cy, r, w) {
  const a0 = (-40 * Math.PI) / 180;
  const a1 = (250 * Math.PI) / 180;
  const p = (a, rr) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  const [x0, y0] = p(a0, r);
  const [x1, y1] = p(a1, r);
  const tip = p(a1 + 0.42, r);
  const hIn = p(a1, r - w * 1.15);
  const hOut = p(a1, r + w * 1.15);
  return `<path d="M${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 1 1 ${x1.toFixed(2)} ${y1.toFixed(2)}" fill="none" stroke="url(#arrowGold)" stroke-width="${w}" stroke-linecap="round"/>
    <path d="M${hIn[0].toFixed(2)} ${hIn[1].toFixed(2)} L ${tip[0].toFixed(2)} ${tip[1].toFixed(2)} L ${hOut[0].toFixed(2)} ${hOut[1].toFixed(2)} Z" fill="url(#arrowGold)"/>`;
}

function spin(lit) {
  const gem = L.facetGem('sg', L.roundOutline([50, 50], 10, 12), [50, 50], L.JEWELS.diamond, { fire: true });
  return {
    _id: lit ? 'spin-lit' : 'spin',
    width: 100,
    height: 100,
    scale: 3,
    out: `assets/gemwheel/${lit ? 'spin-lit' : 'spin'}.webp`,
    quality: 90,
    svg: () =>
      L.svg(
        100,
        100,
        `
  ${lit ? '<circle cx="50" cy="50" r="50" fill="url(#halo)"/>' : ''}
  <g filter="url(#gDropBig)">
    <g filter="url(#gBev)">
      <circle cx="50" cy="50" r="45" fill="url(#gGoldD)"/>
      ${Array.from({ length: 24 }, (_, i) => {
        const [x, y] = L.polar(50, 50, 41.5, i * 15);
        return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.7" fill="url(#gGold)"/>`;
      }).join('')}
    </g>
    <circle cx="50" cy="50" r="36.5" fill="url(#${lit ? 'faceLit' : 'face'})"/>
    <circle cx="50" cy="50" r="36.5" fill="none" stroke="#0a0620" stroke-width="1.4"/>
    <g filter="url(#gBev)">${arrow(50, 50, 24, 7)}</g>
    ${gem.body}
    <ellipse cx="40" cy="30" rx="16" ry="7" fill="#fff" opacity="${lit ? 0.35 : 0.2}" transform="rotate(-25 40 30)"/>
  </g>
`,
        `${L.sharedDefs()}${gem.defs}
  ${L.radial('face', [[0, '#3a4ac8'], [0.7, '#16207a'], [1, '#0a0e40']], { cx: 0.45, cy: 0.4, r: 0.7 })}
  ${L.radial('faceLit', [[0, '#c04aff'], [0.7, '#6a14b0'], [1, '#30065a']], { cx: 0.45, cy: 0.4, r: 0.7 })}
  ${L.gradient('arrowGold', [[0, '#fffbe0'], [0.35, '#ffd660'], [0.75, '#e09a18'], [1, '#a8620c']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
  ${L.radial('halo', [[0.6, '#ff9ae0', 0.7], [1, '#ff9ae0', 0]])}`
      ),
  };
}

function small(on) {
  return {
    _id: on ? 'btn-on' : 'btn',
    width: 56,
    height: 56,
    scale: 3,
    out: `assets/gemwheel/${on ? 'btn-on' : 'btn'}.webp`,
    quality: 90,
    svg: () =>
      L.svg(
        56,
        56,
        `<g filter="url(#gDrop)">
    <g filter="url(#gBev)"><circle cx="28" cy="28" r="25" fill="url(#gGoldD)"/></g>
    <circle cx="28" cy="28" r="21" fill="url(#${on ? 'lit' : 'body'})"/>
    <circle cx="28" cy="28" r="21" fill="none" stroke="#0a0620" stroke-width="1.2"/>
    <ellipse cx="22" cy="17" rx="10" ry="4.5" fill="#fff" opacity="0.18" transform="rotate(-25 22 17)"/>
  </g>`,
        `${L.sharedDefs()}
  ${L.radial('body', [[0, '#2e3ca8'], [0.75, '#141c66'], [1, '#0a0e3a']], { cx: 0.45, cy: 0.38, r: 0.75 })}
  ${L.radial('lit', [[0, '#ffe27a'], [0.6, '#f0a820'], [1, '#a8620c']], { cx: 0.45, cy: 0.38, r: 0.75 })}`
      ),
  };
}

function ex(on) {
  return {
    _id: on ? 'ex-on' : 'ex-off',
    width: 72,
    height: 44,
    scale: 3,
    out: `assets/gemwheel/${on ? 'ex-on' : 'ex-off'}.webp`,
    quality: 90,
    svg: () =>
      L.svg(
        72,
        44,
        `${on ? '<rect x="0" y="0" width="72" height="44" rx="22" fill="url(#halo)"/>' : ''}
  <g filter="url(#gDrop)">
    <g filter="url(#gBev)"><rect x="4" y="5" width="64" height="34" rx="17" fill="url(#gGoldD)"/></g>
    <rect x="7.5" y="8.5" width="57" height="27" rx="13.5" fill="url(#${on ? 'lit' : 'body'})"/>
    <text x="31" y="29.4" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="19" fill="url(#txt)" stroke="${on ? '#4a0030' : '#06041a'}" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round">EX</text>
    <path d="M47 23 L 53 14 L 59 23 L 55.5 23 L 55.5 30 L 50.5 30 L 50.5 23 Z" fill="${on ? '#fff3b0' : '#8a86c8'}" stroke="${on ? '#4a0030' : '#06041a'}" stroke-width="1.2"/>
  </g>`,
        `${L.sharedDefs()}
  ${L.gradient('body', [[0, '#24309a'], [1, '#0c1048']])}
  ${L.gradient('lit', [[0, '#ff5ab8'], [0.5, '#c0107a'], [1, '#6a0848']])}
  ${L.gradient('txt', [[0, '#fffbe0'], [0.45, '#ffe07a'], [1, '#f0a820']])}
  ${L.radial('halo', [[0.55, '#ff80d0', 0.7], [1, '#ff80d0', 0]])}`
      ),
  };
}

module.exports = [spin(false), spin(true), small(false), small(true), ex(false), ex(true)];
