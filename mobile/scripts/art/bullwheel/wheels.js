// The three power wheels (320 x 320 units, the centre at 160, 160), in layers the screen stacks and turns:
//   wheel-1, -2, -3     the discs of level 1 (SPARK: copper), 2 (VOLT: electric blue) and 3 (INFERNO: fire red), ten equal
//                       slices with their multipliers (slice 0 under the pointer at rest, the others clockwise); they turn.
//                       A LEVEL UP slice wears the colour of the wheel it leads to.
//   wheel-rim           the steel rim with its bolts, the lamp sockets and the pointer at the top (still)
//   wheel-lights        the lamps lit (every other socket); the screen turns it by one socket to make them chase
//   wheel-hub-1, -2, -3 the hub of each level (100 x 100 units, for the middle of the wheel)
//   levelup             LEVEL UP! on a burst (260 x 96), shown when a wheel stops on LEVEL UP
// The slices come from the server's engine (backend/src/services/bullWheelEngine.ts, WHEELS) and are written to
// assets/bullwheel/wheels.json, so the app can tell whether the pictures still match the server's wheels.
const fs = require('fs');
const path = require('path');
const L = require('./_lib');

const S = 320;
const C = 160;
const R1 = 42;
const R2 = 136;
const f2 = L.f2;

const WHEELS = L.wheels();
fs.mkdirSync(path.resolve(__dirname, '..', '..', '..', 'assets', 'bullwheel'), { recursive: true });
fs.writeFileSync(path.resolve(__dirname, '..', '..', '..', 'assets', 'bullwheel', 'wheels.json'), JSON.stringify(WHEELS) + '\n');

/** The look of each level: slice colours (alternating), label fill, LEVEL UP colours, hub colours, name. */
const LOOK = [
  { name: 'SPARK', a: ['#f08a3a', '#c4561a', '#6a2406'], b: ['#b85e22', '#7e3410', '#3e1404'], up: ['#7ff0ff', '#1a9ad8', '#08345a'], hub: ['#ffb070', '#c4561a', '#4a1804'] },
  { name: 'VOLT', a: ['#5ab4ff', '#1c6ad8', '#082c6a'], b: ['#2c7ae0', '#0e3e94', '#041a44'], up: ['#ff9a5a', '#d82a12', '#5a0804'], hub: ['#9fd8ff', '#1c6ad8', '#06204a'] },
  { name: 'INFERNO', a: ['#ff6a4a', '#d8201a', '#5a0404'], b: ['#d43a1c', '#8a0c08', '#3a0202'], up: ['#ffe68a', '#e8a420', '#7a4a04'], hub: ['#ffd27a', '#d8201a', '#4a0402'] },
];

/** A wedge from angle a1 to a2 (degrees clockwise from the top) between radii r1 and r2. */
function wedge(a1, a2, r1, r2) {
  const p1 = L.polar(C, C, r2, a1);
  const p2 = L.polar(C, C, r2, a2);
  const p3 = L.polar(C, C, r1, a2);
  const p4 = L.polar(C, C, r1, a1);
  return `M${f2(p1[0])} ${f2(p1[1])} A ${r2} ${r2} 0 0 1 ${f2(p2[0])} ${f2(p2[1])} L ${f2(p3[0])} ${f2(p3[1])} A ${r1} ${r1} 0 0 0 ${f2(p4[0])} ${f2(p4[1])} Z`;
}

const piece = (id, body, defs = '', { w = S, h = S, scale = 2.4, quality = 86 } = {}) => ({
  _id: id,
  width: w,
  height: h,
  scale,
  out: `assets/bullwheel/${id}.webp`,
  quality,
  svg: () => L.svg(w, h, body(), L.sharedDefs() + defs),
});

/** A disc: ten slices in the level's colours, steel dividers, a sheen, and the multipliers upright at the top of each slice. */
function disc(level) {
  const look = LOOK[level];
  const values = WHEELS[level];
  const step = 360 / values.length;
  const top = Math.max(...values.filter((v) => v !== 'UP'));
  let slices = '';
  let labels = '';
  values.forEach((v, i) => {
    const fill = v === 'UP' ? 'url(#sliceUp)' : v === top && level === 2 ? 'url(#sliceTop)' : i % 2 ? 'url(#sliceB)' : 'url(#sliceA)';
    slices += `<path d="${wedge(i * step - step / 2, i * step + step / 2, R1, R2)}" fill="${fill}"/>`;
    // the label stands upright when its slice is under the pointer
    const inner = `<g transform="rotate(${i * step} ${C} ${C})">`;
    if (v === 'UP') {
      labels += `${inner}
        <path d="M${C} ${C - 128} L ${C + 11} ${C - 114} L ${C + 5} ${C - 114} L ${C + 5} ${C - 104} L ${C - 5} ${C - 104} L ${C - 5} ${C - 114} L ${C - 11} ${C - 114} Z" fill="#ffffff" stroke="#0a1a2a" stroke-width="1.4" stroke-linejoin="round"/>
        <text x="${C}" y="${C - 88}" text-anchor="middle" font-family="Russo One" font-size="14" fill="#ffffff" stroke="#0a0a0a" stroke-width="3" paint-order="stroke" stroke-linejoin="round">LEVEL</text>
        <text x="${C}" y="${C - 72}" text-anchor="middle" font-family="Russo One" font-size="15" fill="#ffffff" stroke="#0a0a0a" stroke-width="3" paint-order="stroke" stroke-linejoin="round">UP</text>
      </g>`;
    } else {
      const text = `${v}×`;
      const size = text.length >= 4 ? 25 : 29;
      labels += `${inner}
        <text x="${C}" y="${C - 92}" text-anchor="middle" font-family="Russo One" font-size="${size}" letter-spacing="-0.5" fill="url(#labelFill)" stroke="#120604" stroke-width="4.2" paint-order="stroke" stroke-linejoin="round">${text}</text>
      </g>`;
    }
  });
  let dividers = '';
  for (let i = 0; i < values.length; i++) {
    const a = i * step - step / 2;
    const p1 = L.polar(C, C, R1, a);
    const p2 = L.polar(C, C, R2, a);
    dividers += `M${f2(p1[0])} ${f2(p1[1])} L ${f2(p2[0])} ${f2(p2[1])} `;
  }
  const studs = Array.from({ length: values.length }, (_, i) => {
    const p = L.polar(C, C, R2 - 7, i * step - step / 2);
    return L.rivet(p[0], p[1], 2.8);
  }).join('');
  return piece(
    `wheel-${level + 1}`,
    () => `
      <circle cx="${C}" cy="${C}" r="${R2 + 2}" fill="#0a0b0d"/>
      ${slices}
      <circle cx="${C}" cy="${C}" r="${R2}" fill="url(#sheen)"/>
      <g filter="url(#sBev)"><path d="${dividers}" stroke="url(#sSteelD)" stroke-width="4.6" stroke-linecap="round"/></g>
      <path d="${dividers}" stroke="#0e1012" stroke-opacity="0.6" stroke-width="0.9"/>
      ${studs}
      ${labels}
      <circle cx="${C}" cy="${C}" r="${R1 + 1}" fill="none" stroke="#0e1012" stroke-width="2"/>`,
    `${L.radial('sliceA', [[0.3, look.a[0]], [0.7, look.a[1]], [1, look.a[2]]], { cx: 0.5, cy: 0.5, r: 0.5 })}
    ${L.radial('sliceB', [[0.3, look.b[0]], [0.7, look.b[1]], [1, look.b[2]]], { cx: 0.5, cy: 0.5, r: 0.5 })}
    ${L.radial('sliceUp', [[0.3, look.up[0]], [0.7, look.up[1]], [1, look.up[2]]], { cx: 0.5, cy: 0.5, r: 0.5 })}
    ${L.radial('sliceTop', [[0.3, '#fff0a0'], [0.7, '#f0b020'], [1, '#7a4a04']], { cx: 0.5, cy: 0.5, r: 0.5 })}
    ${L.radial('sheen', [[0, '#ffffff', 0], [0.5, '#ffffff', 0], [0.78, '#ffffff', 0.12], [1, '#000000', 0.32]], { cx: 0.5, cy: 0.42, r: 0.55 })}
    ${L.gradient('labelFill', [[0, '#ffffff'], [0.5, '#fff4d0'], [1, '#ffd47a']])}`,
    { quality: 88 }
  );
}

const LAMPS = 20;
const LAMP_R = 147;

/** The rim: a thick steel ring with bolts and lamp sockets, hazard marks at four points, and the pointer at the top. */
const rim = piece(
  'wheel-rim',
  () => {
    let sockets = '';
    for (let i = 0; i < LAMPS; i++) {
      const [x, y] = L.polar(C, C, LAMP_R, i * (360 / LAMPS) + 360 / LAMPS / 2);
      sockets += `<circle cx="${f2(x)}" cy="${f2(y)}" r="5.2" fill="#14171b"/><circle cx="${f2(x)}" cy="${f2(y)}" r="3.8" fill="url(#bulbOff)"/>`;
    }
    let bolts = '';
    for (let i = 0; i < LAMPS; i++) {
      const [x, y] = L.polar(C, C, LAMP_R, i * (360 / LAMPS));
      bolts += L.rivet(x, y, 2.6);
    }
    return `<circle cx="${C}" cy="${C}" r="159.5" fill="none" stroke="#000" stroke-opacity="0.45" stroke-width="3" filter="url(#hubSoftRim)"/>
      <g filter="url(#rimGrime)"><g filter="url(#sBevBig)"><path d="M${C} ${C - 158} A 158 158 0 1 1 ${C - 0.01} ${C - 158} Z M${C} ${C - R2} A ${R2} ${R2} 0 1 0 ${C + 0.01} ${C - R2} Z" fill-rule="evenodd" fill="url(#rimSteel)"/></g></g>
      <circle cx="${C}" cy="${C}" r="${R2 + 0.5}" fill="none" stroke="#0a0b0d" stroke-width="2"/>
      <circle cx="${C}" cy="${C}" r="157" fill="none" stroke="#0a0b0d" stroke-width="1.4"/>
      <circle cx="${C}" cy="${C}" r="${R2 + 4}" fill="none" stroke="#fff" stroke-opacity="0.25" stroke-width="0.8"/>
      ${sockets}${bolts}
      <g filter="url(#gDropBig)">
        <g filter="url(#sBevBig)"><path d="M${C - 24} 4 L ${C + 24} 4 C ${C + 26} 18, ${C + 12} 34, ${C} 58 C ${C - 12} 34, ${C - 26} 18, ${C - 24} 4 Z" fill="url(#sSteelD)"/></g>
        <path d="M${C - 24} 4 L ${C + 24} 4 C ${C + 26} 18, ${C + 12} 34, ${C} 58 C ${C - 12} 34, ${C - 26} 18, ${C - 24} 4 Z" fill="none" stroke="#0e1012" stroke-width="1.2"/>
        <circle cx="${C}" cy="20" r="9" fill="url(#pinGem)" stroke="#3a0602" stroke-width="1"/>
        <ellipse cx="${C - 3}" cy="16.6" rx="3.2" ry="2" fill="#fff" opacity="0.85"/>
        ${L.rivet(C - 15, 10, 2)}${L.rivet(C + 15, 10, 2)}
      </g>`;
  },
  `${L.radial('bulbOff', [[0, '#ffe0b0'], [0.6, '#a86a30'], [1, '#4a2a10']], { cx: 0.4, cy: 0.35, r: 0.7 })}
  <filter id="hubSoftRim" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.5"/></filter>
  ${L.gradient('rimSteel', [[0, '#d8dee6'], [0.3, '#8a939e'], [0.6, '#4a515a'], [1, '#9aa3ae']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
  ${L.radial('pinGem', [[0, '#fff0b0'], [0.4, '#ff7a1a'], [1, '#8a1404']], { cx: 0.38, cy: 0.32, r: 0.7 })}
  ${L.grime('rimGrime', { freq: '0.03 0.09', seed: 13, rust: 0.4, dirt: 0.25, dirtFreq: 0.08 })}`,
  { quality: 86 }
);

/** The lit lamps: every other socket, with a hot glow. */
const lights = piece(
  'wheel-lights',
  () => {
    let out = '';
    for (let i = 0; i < LAMPS; i += 2) {
      const [x, y] = L.polar(C, C, LAMP_R, i * (360 / LAMPS) + 360 / LAMPS / 2);
      out += `<circle cx="${f2(x)}" cy="${f2(y)}" r="11" fill="url(#bulbGlow)"/><circle cx="${f2(x)}" cy="${f2(y)}" r="4" fill="url(#bulbOn)"/>`;
    }
    return out;
  },
  `${L.radial('bulbGlow', [[0, '#fff2c0', 0.95], [0.4, '#ffb040', 0.6], [1, '#ff6a00', 0]])}
  ${L.radial('bulbOn', [[0, '#ffffff'], [0.6, '#fff0a0'], [1, '#ffb020']])}`,
  { quality: 84 }
);

/** The hub of a level: a steel collar with bolts round a plate in the level's colours, with LEVEL and its number. */
function hub(level) {
  const look = LOOK[level];
  return piece(
    `wheel-hub-${level + 1}`,
    () => {
      const bolts = Array.from({ length: 8 }, (_, i) => {
        const [x, y] = L.polar(50, 50, 38, i * 45 + 22.5);
        return L.rivet(x, y, 2.4);
      }).join('');
      return `<circle cx="50" cy="51" r="47" fill="#000" opacity="0.5" filter="url(#hubSoft)"/>
        <g filter="url(#sBevBig)"><circle cx="50" cy="50" r="44" fill="url(#sSteelD)"/></g>
        <circle cx="50" cy="50" r="44" fill="none" stroke="#0e1012" stroke-width="1.4"/>
        ${bolts}
        <g filter="url(#sBev)"><circle cx="50" cy="50" r="31" fill="url(#hubPlate)"/></g>
        <circle cx="50" cy="50" r="31" fill="none" stroke="#0e1012" stroke-width="1.2"/>
        <circle cx="50" cy="50" r="27.5" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="0.8"/>
        <text x="50" y="40" text-anchor="middle" font-family="Russo One" font-size="10" letter-spacing="1.2" fill="#fff" stroke="#0a0a0a" stroke-width="2.4" paint-order="stroke">LEVEL</text>
        <text x="50" y="69" text-anchor="middle" font-family="Black Ops One" font-size="31" fill="url(#hubNum)" stroke="#0a0a0a" stroke-width="3.4" paint-order="stroke" stroke-linejoin="round">${level + 1}</text>`;
    },
    `${L.radial('hubPlate', [[0, look.hub[0]], [0.6, look.hub[1]], [1, look.hub[2]]], { cx: 0.42, cy: 0.36, r: 0.7 })}
    ${L.gradient('hubNum', [[0, '#ffffff'], [0.55, '#fff4c8'], [1, '#ffc860']])}
    <filter id="hubSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.5"/></filter>`,
    { w: 100, h: 100, scale: 2.4, quality: 88 }
  );
}

/** LEVEL UP! on an electric burst (260 x 96). */
const levelUp = piece(
  'levelup',
  () => {
    const r = L.rng(7);
    let rays = '';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const len = 40 + r() * 26;
      rays += `M130 48 L ${f2(130 + Math.cos(a) * len * 2)} ${f2(48 + Math.sin(a) * len * 0.62)} `;
    }
    return `<g opacity="0.85"><path d="${rays}" stroke="url(#rayFill)" stroke-width="5" stroke-linecap="round" filter="url(#sGlowSoft)"/></g>
      <ellipse cx="130" cy="48" rx="104" ry="30" fill="url(#burst)"/>
      <g filter="url(#gDropBig)"><g filter="url(#sBev)">
        <text x="130" y="61" text-anchor="middle" font-family="Black Ops One" font-size="38" letter-spacing="1" fill="url(#upFill)" stroke="#06203a" stroke-width="4.6" paint-order="stroke" stroke-linejoin="round">LEVEL UP!</text>
      </g></g>`;
  },
  `${L.radial('burst', [[0, '#e8ffff', 0.95], [0.45, '#40d0ff', 0.6], [1, '#0a5aff', 0]])}
  ${L.gradient('rayFill', [[0, '#bff8ff'], [1, '#22a8ff']])}
  ${L.gradient('upFill', [[0, '#ffffff'], [0.45, '#fff7c0'], [0.75, '#ffc430'], [1, '#ff8a10']])}`,
  { w: 260, h: 96, scale: 2.4, quality: 88 }
);

module.exports = [disc(0), disc(1), disc(2), rim, lights, hub(0), hub(1), hub(2), levelUp];
