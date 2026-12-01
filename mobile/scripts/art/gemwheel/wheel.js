// The Lucky Wheel (400 x 400 units, its centre at 200, 200), in layers the screen stacks and turns:
//   wheel-outer         the outer ring's 16 segments (r 110-178); it turns
//   wheel-outer-labels  their prizes and the ROYAL crown; it turns with the ring
//   wheel-inner         the royal (inner) ring's 8 segments (r 56-110); it turns on its own
//   wheel-inner-labels  their prizes
//   wheel-rim           the gold rim with 32 lamp sockets and the pointer at the top (still)
//   wheel-lights        16 lit lamps; the screen turns it by one socket (11.25 degrees) to make them chase
//   wheel-hub           the gold hub with the small pointer of the royal ring (still)
//   wheel-banner        LUCKY WHEEL over the wheel (360 x 76)
// The prizes come from the server's engine (backend/src/services/gemWheelEngine.ts) and are written to
// assets/gemwheel/wheel.json, so the app can tell whether the pictures still match the server's wheel.
const fs = require('fs');
const path = require('path');
const L = require('./_lib');

const S = 400;
const C = 200;
const OUT = { r1: 110, r2: 178 };
const IN = { r1: 56, r2: 110 };

const rings = L.wheelRings();
fs.mkdirSync(path.resolve(__dirname, '..', '..', '..', 'assets', 'gemwheel'), { recursive: true });
fs.writeFileSync(path.resolve(__dirname, '..', '..', '..', 'assets', 'gemwheel', 'wheel.json'), JSON.stringify(rings) + '\n');

const f2 = (n) => n.toFixed(2);
/** A ring segment from angle a1 to a2 (degrees clockwise from the top) between radii r1 and r2. */
function seg(a1, a2, r1, r2) {
  const p1 = L.polar(C, C, r2, a1);
  const p2 = L.polar(C, C, r2, a2);
  const p3 = L.polar(C, C, r1, a2);
  const p4 = L.polar(C, C, r1, a1);
  return `M${f2(p1[0])} ${f2(p1[1])} A ${r2} ${r2} 0 0 1 ${f2(p2[0])} ${f2(p2[1])} L ${f2(p3[0])} ${f2(p3[1])} A ${r1} ${r1} 0 0 0 ${f2(p4[0])} ${f2(p4[1])} Z`;
}

const piece = (id, body, defs = '', { w = S, h = S, scale = 2, quality = 88 } = {}) => ({
  _id: id,
  width: w,
  height: h,
  scale,
  out: `assets/gemwheel/${id}.webp`,
  quality,
  svg: () => L.svg(w, h, body(), L.sharedDefs() + defs),
});

/** A ring of segments: colours by index, gold dividers, a sheen; segment i is centred on i * (360 / n) (segment 0 at the top). */
function ringBody(values, { r1, r2 }, colors, royalFill) {
  const n = values.length;
  const step = 360 / n;
  let out = '';
  values.forEach((v, i) => {
    const fill = v === 'ROYAL' ? royalFill : colors[i % colors.length];
    out += `<path d="${seg(i * step - step / 2, i * step + step / 2, r1, r2)}" fill="${fill}"/>`;
  });
  // the light falls from the top: a soft sheen over the whole ring, and the inner shade
  out += `<circle cx="${C}" cy="${C}" r="${r2}" fill="url(#ringSheen)"/>`;
  let dividers = '';
  for (let i = 0; i < n; i++) {
    const a = i * step - step / 2;
    const p1 = L.polar(C, C, r1, a);
    const p2 = L.polar(C, C, r2, a);
    dividers += `M${f2(p1[0])} ${f2(p1[1])} L ${f2(p2[0])} ${f2(p2[1])} `;
  }
  out += `<g filter="url(#gBev)"><path d="${dividers}" stroke="url(#gGoldD)" stroke-width="4.2" stroke-linecap="round"/></g>`;
  out += `<path d="${dividers}" stroke="#3a1a02" stroke-opacity="0.5" stroke-width="0.8"/>`;
  // studs where the dividers meet the outer edge
  out += `<g filter="url(#gBev)" fill="url(#gGold)">${Array.from({ length: n }, (_, i) => {
    const p = L.polar(C, C, r2 - 7, i * step - step / 2);
    return `<circle cx="${f2(p[0])}" cy="${f2(p[1])}" r="3.4"/>`;
  }).join('')}</g>`;
  return out;
}

const outerColors = ['url(#segViolet)', 'url(#segTeal)'];
const innerColors = ['url(#segCrimson)', 'url(#segRoyal)'];
const segDefs = `${L.radial('segViolet', [[0.55, '#7a3ce0'], [0.8, '#4a1aa8'], [1, '#2a0a6a']], { cx: 0.5, cy: 0.5, r: 0.5 })}
  ${L.radial('segTeal', [[0.55, '#22b8b0'], [0.8, '#0a7a78'], [1, '#04484a']], { cx: 0.5, cy: 0.5, r: 0.5 })}
  ${L.radial('segRoyalGold', [[0.55, '#ffe680'], [0.8, '#e8a420'], [1, '#9a5a04']], { cx: 0.5, cy: 0.5, r: 0.5 })}
  ${L.radial('segCrimson', [[0.25, '#ff4a6a'], [0.6, '#c0103a'], [1, '#6a0420']], { cx: 0.5, cy: 0.5, r: 0.5 })}
  ${L.radial('segRoyal', [[0.25, '#4a7aff'], [0.6, '#1a40c0'], [1, '#0a1a6a']], { cx: 0.5, cy: 0.5, r: 0.5 })}
  ${L.radial('ringSheen', [[0, '#ffffff', 0], [0.55, '#ffffff', 0.0], [0.8, '#ffffff', 0.1], [1, '#000000', 0.25]], { cx: 0.5, cy: 0.42, r: 0.55 })}`;

/** The prizes, written along the radius (read from the rim inwards) in gold. */
function labels(values, { r1, r2 }, { size, royalSize = 0 }) {
  const n = values.length;
  const step = 360 / n;
  let out = '';
  values.forEach((v, i) => {
    const a = i * step;
    const r = (r1 + r2) / 2;
    const [x, y] = L.polar(C, C, r, a);
    if (v === 'ROYAL') {
      out += `<g transform="translate(${f2(x)} ${f2(y)}) rotate(${a})">
        <g filter="url(#gBev)"><path d="M-13 9 L -15 -7 L -7 0 L 0 -13 L 7 0 L 15 -7 L 13 9 Z" fill="url(#gGoldD)" stroke="#4a2602" stroke-width="1"/></g>
        <circle cx="0" cy="3" r="3" fill="#ff2a50" stroke="#6a0010" stroke-width="0.6"/>
        <circle cx="-15" cy="-7" r="2" fill="#fff4c0"/><circle cx="0" cy="-13" r="2.2" fill="#fff4c0"/><circle cx="15" cy="-7" r="2" fill="#fff4c0"/>
        <text x="0" y="${royalSize + 14}" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="${royalSize}" letter-spacing="0.6" fill="#7a0018" stroke="#fff4c0" stroke-width="2" paint-order="stroke">ROYAL</text>
      </g>`;
      return;
    }
    const text = `${v}×`;
    const fs = text.length >= 5 ? size * 0.8 : text.length === 4 ? size * 0.9 : size;
    // along the radius: the text runs from the rim towards the hub
    out += `<g transform="translate(${f2(x)} ${f2(y)}) rotate(${a - 90})">
      <text x="0" y="${f2(fs * 0.36)}" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="${f2(fs)}" letter-spacing="-0.5" fill="url(#labelGold)" stroke="#1a0802" stroke-width="${f2(fs * 0.17)}" paint-order="stroke" stroke-linejoin="round" transform="rotate(180)">${text}</text>
    </g>`;
  });
  return out;
}
const labelDefs = L.gradient('labelGold', [[0, '#fffbe6'], [0.4, '#ffe68a'], [0.75, '#f4b030'], [1, '#d08a10']]);

const outer = piece('wheel-outer', () => ringBody(rings.outer, OUT, outerColors, 'url(#segRoyalGold)'), segDefs);
const outerLabels = piece('wheel-outer-labels', () => labels(rings.outer, OUT, { size: 25, royalSize: 10.5 }), labelDefs, { quality: 90 });
const inner = piece('wheel-inner', () => ringBody(rings.inner, IN, innerColors, 'url(#segRoyalGold)'), segDefs);
const innerLabels = piece('wheel-inner-labels', () => labels(rings.inner, IN, { size: 21 }), labelDefs, { quality: 90 });

/** The rim: a thick gold ring with 32 lamp sockets, a dark outer edge, and the jewelled pointer at the top. */
const rim = piece(
  'wheel-rim',
  () => {
    let sockets = '';
    for (let i = 0; i < 32; i++) {
      const [x, y] = L.polar(C, C, 188, i * 11.25);
      sockets += `<circle cx="${f2(x)}" cy="${f2(y)}" r="4.6" fill="#3a1a02"/><circle cx="${f2(x)}" cy="${f2(y)}" r="3.4" fill="url(#bulbOff)"/>`;
    }
    return `<circle cx="${C}" cy="${C}" r="199" fill="url(#rimShadow)"/>
      <g filter="url(#gBev)"><path d="M${C} ${C - 198} A 198 198 0 1 1 ${C - 0.01} ${C - 198} Z M${C} ${C - 177} A 177 177 0 1 0 ${C + 0.01} ${C - 177} Z" fill-rule="evenodd" fill="url(#gGoldD)"/></g>
      <circle cx="${C}" cy="${C}" r="177.5" fill="none" stroke="#3a1a02" stroke-width="1.6"/>
      <circle cx="${C}" cy="${C}" r="197" fill="none" stroke="#5a3204" stroke-width="1.2"/>
      <circle cx="${C}" cy="${C}" r="181" fill="none" stroke="#fff4c0" stroke-opacity="0.45" stroke-width="0.8"/>
      ${sockets}
      <g filter="url(#gDrop)">
        <g filter="url(#gBev)"><path d="M${C - 22} 2 L ${C + 22} 2 C ${C + 24} 14, ${C + 12} 30, ${C} 52 C ${C - 12} 30, ${C - 24} 14, ${C - 22} 2 Z" fill="url(#gGoldD)"/></g>
        <path d="M${C - 22} 2 L ${C + 22} 2 C ${C + 24} 14, ${C + 12} 30, ${C} 52 C ${C - 12} 30, ${C - 24} 14, ${C - 22} 2 Z" fill="none" stroke="#4a2602" stroke-width="1"/>
        <circle cx="${C}" cy="17" r="8" fill="url(#rubyPin)" stroke="#5a0010" stroke-width="1"/>
        <ellipse cx="${C - 2.6}" cy="14" rx="3" ry="1.8" fill="#fff" opacity="0.8"/>
      </g>`;
  },
  `${L.radial('bulbOff', [[0, '#fff0c0'], [0.6, '#c89a40'], [1, '#6a4a10']], { cx: 0.4, cy: 0.35, r: 0.7 })}
  ${L.radial('rimShadow', [[0.9, '#000', 0.6], [1, '#000', 0]])}
  ${L.radial('rubyPin', [[0, '#ffb0c0'], [0.5, '#ff2a50'], [1, '#7a0018']], { cx: 0.38, cy: 0.32, r: 0.7 })}`,
  { quality: 88 }
);

/** The lamps that are lit: every other socket, with a warm glow. */
const lights = piece(
  'wheel-lights',
  () => {
    let out = '';
    for (let i = 0; i < 32; i += 2) {
      const [x, y] = L.polar(C, C, 188, i * 11.25);
      out += `<circle cx="${f2(x)}" cy="${f2(y)}" r="10" fill="url(#bulbGlow)"/><circle cx="${f2(x)}" cy="${f2(y)}" r="3.6" fill="url(#bulbOn)"/>`;
    }
    return out;
  },
  `${L.radial('bulbGlow', [[0, '#fff6c0', 0.95], [0.4, '#ffd040', 0.6], [1, '#ff9a00', 0]])}
  ${L.radial('bulbOn', [[0, '#ffffff'], [0.6, '#fff2a0'], [1, '#ffc020']])}`,
  { quality: 86 }
);

/** The hub: a gold medallion with a peacock-feather eye of jewels, and the small pointer of the royal ring at its top. */
const hub = piece(
  'wheel-hub',
  () => `<circle cx="${C}" cy="${C}" r="58" fill="url(#hubShadow)"/>
    <g filter="url(#gDrop)">
      <g filter="url(#gBev)">
        <circle cx="${C}" cy="${C}" r="52" fill="url(#gGoldD)"/>
        <path d="M${C - 11} ${C - 50} L ${C + 11} ${C - 50} L ${C} ${C - 66} Z" fill="url(#gGoldD)"/>
      </g>
      <path d="M${C - 11} ${C - 50} L ${C + 11} ${C - 50} L ${C} ${C - 66} Z" fill="none" stroke="#4a2602" stroke-width="0.9"/>
      <circle cx="${C}" cy="${C}" r="52" fill="none" stroke="#4a2602" stroke-width="1.2"/>
      <circle cx="${C}" cy="${C}" r="44" fill="url(#gGoldDeep)"/>
      <g filter="url(#gBev)" fill="url(#gGold)">${Array.from({ length: 16 }, (_, i) => {
        const [x, y] = L.polar(C, C, 48, i * 22.5);
        return `<circle cx="${f2(x)}" cy="${f2(y)}" r="2.2"/>`;
      }).join('')}</g>
      <ellipse cx="${C}" cy="${C + 1}" rx="34" ry="40" fill="url(#eyeGold)"/>
      <ellipse cx="${C}" cy="${C + 3}" rx="27" ry="32" fill="#14a86a"/>
      <ellipse cx="${C}" cy="${C + 5}" rx="20" ry="24" fill="#19c8c0"/>
      <ellipse cx="${C}" cy="${C + 7}" rx="14" ry="17" fill="url(#eyeBlue)"/>
      <path d="M${C} ${C - 2} C ${C + 8} ${C + 2}, ${C + 7} ${C + 15}, ${C} ${C + 18} C ${C - 7} ${C + 15}, ${C - 8} ${C + 2}, ${C} ${C - 2} Z" fill="#160a4a"/>
      <ellipse cx="${C - 10}" cy="${C - 18}" rx="9" ry="5" fill="#fff" opacity="0.55" transform="rotate(-25 ${C - 10} ${C - 18})"/>
    </g>`,
  `${L.radial('hubShadow', [[0.85, '#000', 0.55], [1, '#000', 0]])}
  ${L.radial('eyeGold', [[0.6, '#ffe080'], [1, '#a86a08']])}
  ${L.radial('eyeBlue', [[0, '#8fc0ff'], [0.6, '#2a56e0'], [1, '#1a1a8a']], { cx: 0.4, cy: 0.35, r: 0.7 })}`,
  { quality: 90 }
);

/** LUCKY WHEEL on a royal banner (360 x 76). */
const banner = piece(
  'wheel-banner',
  () => `<g filter="url(#gDrop)">
      <g filter="url(#gBevSoft)"><path d="M6 20 L 40 14 L 40 66 L 6 60 L 18 40 Z" fill="url(#ribDark)"/><path d="M354 20 L 320 14 L 320 66 L 354 60 L 342 40 Z" fill="url(#ribDark)"/></g>
      <g filter="url(#gBev)"><path d="M30 10 Q 180 -6 330 10 L 330 66 Q 180 50 30 66 Z" fill="url(#ribbon)"/></g>
      <path d="M30 10 Q 180 -6 330 10 L 330 66 Q 180 50 30 66 Z" fill="none" stroke="url(#gGoldD)" stroke-width="3"/>
      <path d="M36 16 Q 180 1 324 16 M36 60 Q 180 45 324 60" fill="none" stroke="#ffe080" stroke-opacity="0.8" stroke-width="1"/>
      <text x="180" y="50" text-anchor="middle" font-family="Cinzel Decorative" font-weight="900" font-size="31" letter-spacing="1.5" fill="url(#labelGold)" stroke="#3a0010" stroke-width="3.6" paint-order="stroke" stroke-linejoin="round">Lucky Wheel</text>
    </g>`,
  `${labelDefs}
  ${L.gradient('ribbon', [[0, '#ff4a7a'], [0.45, '#c0104a'], [1, '#5a0024']])}
  ${L.gradient('ribDark', [[0, '#a00a3a'], [1, '#40000f']])}`,
  { w: 360, h: 76, scale: 2.5, quality: 90 }
);

module.exports = [outer, outerLabels, inner, innerLabels, rim, lights, hub, banner];
