// The steel bull of the power-wheel slot, seen from the front: a head built of riveted steel plates with heated horns, eyes that
// glow on the sides of the head, flared nostrils and a nose ring, and (for the scene) the armoured neck and shoulders with
// pistons and exhaust stacks. Drawn round x = 0 in its own units (the head from y = -92 to 130, the horns out to x = +-134 and
// up to y = -152), for the pieces to place and scale.
//
// Every part is drawn for the right side and mirrored; the bevel of a layer is applied outside the mirror, so both sides are lit
// alike (a lighting filter inside a mirror turns the surface away from the light).
const L = require('./_lib');

const f2 = L.f2;
const pts = (a) => a.map((p) => `${f2(p[0])} ${f2(p[1])}`).join(' L');

/** Points along a Catmull-Rom curve through `p`, `per` of them between each pair. */
function sample(p, per = 8) {
  const out = [];
  const P = (i) => p[Math.min(p.length - 1, Math.max(0, i))];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      const c = (a, b, c_, d) => 0.5 * (2 * b + (-a + c_) * t + (2 * a - 5 * b + 4 * c_ - d) * t2 + (-a + 3 * b - 3 * c_ + d) * t3);
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

/** A tapering band along a centre line: its outline and its two edges (for the bands across it). */
function taper(center, widths, per = 8) {
  const c = sample(center, per);
  const w = sample(widths.map((v, i) => [v, i]), per).map((p) => p[0]);
  const left = [];
  const right = [];
  c.forEach((p, i) => {
    const a = c[Math.max(0, i - 1)];
    const b = c[Math.min(c.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    left.push([p[0] + (nx * w[i]) / 2, p[1] + (ny * w[i]) / 2]);
    right.push([p[0] - (nx * w[i]) / 2, p[1] - (ny * w[i]) / 2]);
  });
  return { d: 'M' + pts([...left, ...right.slice().reverse()]) + ' Z', left, right, center: c };
}

/** Both sides of a part: the markup as drawn (right) and mirrored (left), under one filter if given. */
const both = (markup, filter) => `<g${filter ? ` filter="url(#${filter})"` : ''}>${markup}<g transform="scale(-1 1)">${markup}</g></g>`;

/**
 * The head. `id` prefixes its defs; `spread` pulls the horns in (1 = the scene's wide horns, less for a symbol); `lift` how high
 * their tips rise; `eyes` the glow of the eyes (0 to 1); `rim` the sunset on the top edges; `grime` rust and stains.
 */
function head(id, { spread = 1, lift = 1, eyes = 1, ring = true, rim = 0.8, grime = true } = {}) {
  // ---- horns ----
  const sx = (x) => 52 + (x - 52) * spread;
  const hc = [[46, -70], [sx(80), -84], [sx(108), -94 * lift - 2], [sx(128), -114 * lift - 2], [sx(132), -136 * lift - 2], [sx(121), -152 * lift - 2]];
  const horn = taper(hc, [32, 27, 21, 14, 8, 1.4], 10);
  const n = horn.center.length;
  let bands = '';
  let bandsLight = '';
  [0.14, 0.25, 0.36, 0.47, 0.58].forEach((t) => {
    const i = Math.round(t * (n - 1));
    const a = horn.left[i], b = horn.right[i];
    const a2 = horn.left[i + 1], b2 = horn.right[i + 1];
    bands += `M${f2(a[0])} ${f2(a[1])} L ${f2(b[0])} ${f2(b[1])} `;
    bandsLight += `M${f2(a2[0])} ${f2(a2[1])} L ${f2(b2[0])} ${f2(b2[1])} `;
  });
  const hotFrom = Math.round(0.66 * (n - 1));
  const tip = 'M' + pts([...horn.left.slice(hotFrom), ...horn.right.slice(hotFrom).reverse()]) + ' Z';
  const hornTop = 'M' + pts(horn.left);
  const hornUnder = 'M' + pts(horn.right);
  const horns = `
    ${both(`<path d="${horn.d}" fill="url(#${id}Horn)"/>`, 'sBevBig')}
    ${both(`<path d="${horn.d}" fill="url(#${id}HornShade)"/><path d="${bands}" stroke="#1a1e24" stroke-width="2.6" stroke-linecap="round"/><path d="${bandsLight}" stroke="#fff" stroke-opacity="0.4" stroke-width="1" stroke-linecap="round"/>`)}
    ${both(`<path d="${tip}" fill="url(#${id}Tip)"/>`, 'sGlowSoft')}
    ${both(`<path d="${hornTop}" fill="none" stroke="#ffb874" stroke-opacity="${rim}" stroke-width="1.8" stroke-linecap="round"/><path d="${hornUnder}" fill="none" stroke="#0c0e11" stroke-opacity="0.7" stroke-width="1.4"/>`)}
    ${both(`<g transform="translate(56 -74) rotate(-18)"><rect x="-11" y="-19" width="22" height="38" rx="5" fill="url(#sSteelH)"/></g>`, 'sBev')}
    ${both(`<g transform="translate(56 -74) rotate(-18)"><rect x="-11" y="-19" width="22" height="38" rx="5" fill="none" stroke="#15181c" stroke-width="1.2"/><path d="M-4 -18 V18 M4 -18 V18" stroke="#2a2f36" stroke-width="1"/>${L.rivet(0, -12, 2)}${L.rivet(0, 12, 2)}</g>`)}`;

  // ---- ears ----
  const ear = L.smooth([[54, -58], [80, -66], [104, -58], [98, -44], [76, -38], [58, -42]], true);
  const earIn = L.smooth([[64, -55], [82, -59], [96, -54], [84, -46], [66, -47]], true);

  // ---- plates of the face ----
  const skull = L.mirrored(0, [[0, -92], [28, -91], [50, -86], [63, -70], [65, -48], [61, -24], [53, 0], [45, 24], [41, 48], [46, 70], [49, 94], [40, 110], [21, 117], [0, 118]], 0.45);
  const forehead = L.mirrored(0, [[0, -86], [22, -85], [42, -78], [36, -58], [22, -36], [12, -18], [0, -10]], 0.4);
  const temple = L.smooth([[44, -80], [59, -68], [61, -50], [52, -44], [38, -58]], true, 0.4);
  const bridge = L.mirrored(0, [[0, -14], [12, -20], [19, -4], [19, 28], [22, 50], [0, 54]], 0.35);
  const brow = L.smooth([[28, -42], [50, -54], [68, -52], [66, -40], [48, -37], [32, -34]], true, 0.35);
  const socket = L.smooth([[34, -34], [50, -41], [66, -39], [64, -26], [49, -22], [36, -27]], true, 0.4);
  const eye = L.smooth([[38, -31], [51, -37], [62, -35], [60, -28], [49, -25], [39, -28]], true, 0.4);
  const cheek = L.smooth([[44, -22], [60, -24], [58, 0], [50, 24], [42, 40], [33, 26], [35, 0]], true, 0.35);
  const muzzle = L.mirrored(0, [[0, 46], [23, 46], [40, 56], [48, 78], [48, 96], [40, 110], [21, 117], [0, 118]], 0.45);
  const nostrilAt = 'translate(23 90) rotate(24)';

  const right = {
    temple: `<path d="${temple}" fill="url(#${id}Side)"/>`,
    cheek: `<path d="${cheek}" fill="url(#${id}Side)"/>`,
    brow: `<path d="${brow}" fill="url(#${id}Brow)"/>`,
  };

  const body = `
    ${horns}
    ${both(`<path d="${ear}" fill="url(#sDarkD)"/>`, 'sBevSoft')}
    ${both(`<path d="${earIn}" fill="url(#${id}EarIn)"/><path d="${ear}" fill="none" stroke="#101215" stroke-width="1"/>`)}
    <!-- the sunset behind lights the edges -->
    <path d="${skull}" fill="#ffa055" opacity="${f2(rim * 0.8)}" transform="translate(0 -2.6) scale(1.04 1.012)"/>
    ${ring ? `<circle cx="0" cy="121" r="13" fill="none" stroke="#101215" stroke-width="6.4"/><circle cx="0" cy="121" r="13" fill="none" stroke="url(#sSteelD)" stroke-width="4.4"/>` : ''}
    <g${grime ? ` filter="url(#${id}Grime)"` : ''}><g filter="url(#sBevBig)"><path d="${skull}" fill="url(#${id}Skull)"/></g></g>
    <path d="${skull}" fill="none" stroke="#0d0f12" stroke-width="1.5"/>
    <g${grime ? ` filter="url(#${id}Grime2)"` : ''}>
      <g filter="url(#sBev)"><path d="${forehead}" fill="url(#${id}Plate)"/>${both(right.temple)}<path d="${bridge}" fill="url(#${id}Plate)"/></g>
    </g>
    <path d="${forehead}" fill="none" stroke="#13161a" stroke-width="1.1"/>
    ${both(`<path d="${temple}" fill="none" stroke="#13161a" stroke-width="1.1"/>`)}
    <path d="${bridge}" fill="none" stroke="#13161a" stroke-width="1.1"/>
    <path d="M0 -84 V -12" stroke="#fff" stroke-opacity="0.5" stroke-width="1.4"/><path d="M1.5 -84 V -12" stroke="#15181c" stroke-opacity="0.5" stroke-width="1"/>
    ${[4, 18, 32].map((y) => `<path d="M-17 ${y} Q 0 ${y + 4} 17 ${y}" fill="none" stroke="#1a1d22" stroke-width="1.6"/><path d="M-17 ${y + 1.6} Q 0 ${y + 5.6} 17 ${y + 1.6}" fill="none" stroke="#fff" stroke-opacity="0.32" stroke-width="0.8"/>`).join('')}
    ${both([[24, -76], [30, -60], [52, -64], [12, -26]].map(([x, y]) => L.rivet(x, y, 2)).join(''))}
    ${both(right.cheek, 'sBev')}
    ${both(`<path d="${cheek}" fill="none" stroke="#13161a" stroke-width="1.1"/>${L.rivet(48, -14, 2)}${L.rivet(46, 14, 2)}<path d="${socket}" fill="#07080a"/>`)}
    ${eyes > 0 ? both(`<path d="${eye}" fill="url(#${id}Eye)" opacity="${eyes}"/>`, 'sGlow') + both(`<path d="M43 -30 Q 51 -33.5 57 -32" stroke="#fffbe0" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="${f2(0.9 * eyes)}"/>`) : both(`<path d="${eye}" fill="#3a1206"/>`)}
    ${both(right.brow, 'sBev')}
    ${both(`<path d="${brow}" fill="none" stroke="#101215" stroke-width="1.1"/>${L.rivet(58, -47, 1.9)}${L.rivet(40, -41, 1.7)}`)}
    <g filter="url(#sBev)"><path d="${muzzle}" fill="url(#${id}Muzzle)"/></g>
    <path d="${muzzle}" fill="none" stroke="#101216" stroke-width="1.3"/>
    <path d="M0 60 V 104" stroke="#1a1d22" stroke-width="2" stroke-linecap="round"/><path d="M1.6 60 V 104" stroke="#fff" stroke-opacity="0.35" stroke-width="0.9"/>
    ${both(`${L.rivet(30, 58, 1.9)}<g transform="${nostrilAt}"><ellipse rx="12.5" ry="8.6" fill="url(#sSteelD)"/><ellipse rx="12.5" ry="8.6" fill="none" stroke="#0e1013" stroke-width="1.2"/><ellipse rx="8.6" ry="5.4" fill="#0a0b0d"/><ellipse cx="0.6" cy="0.8" rx="5.6" ry="3.4" fill="url(#${id}Nos)"/></g>`)}
    <path d="M-30 112 Q 0 121 30 112" fill="none" stroke="#0b0c0e" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
    ${ring ? `<path d="M-12.6 124.4 A 13 13 0 0 0 12.6 124.4" fill="none" stroke="url(#sSteelD)" stroke-width="4.4"/><path d="M-12.6 124.4 A 13 13 0 0 0 12.6 124.4" fill="none" stroke="#101215" stroke-width="0.8" opacity="0.6"/><path d="M-9.8 129.2 A 13 13 0 0 0 9.8 129.2" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.1"/>` : ''}`;

  const defs = `
    ${L.gradient(`${id}Horn`, [[0, '#e4e9ef'], [0.3, '#a2abb6'], [0.65, '#59626d'], [1, '#22272e']], { x1: 0, y1: 0, x2: 0.35, y2: 1 })}
    ${L.gradient(`${id}HornShade`, [[0, '#000', 0], [0.5, '#000', 0], [1, '#000', 0.4]], { x1: 0, y1: 0, x2: 0, y2: 1 })}
    ${L.radial(`${id}Tip`, [[0, '#fffbe0'], [0.3, '#ffd040'], [0.62, '#ff6a14'], [1, '#c02008', 0.2]], { cx: 0.62, cy: 0.05, r: 0.95 })}
    ${L.gradient(`${id}EarIn`, [[0, '#d87436'], [1, '#5a1e08']])}
    ${L.gradient(`${id}Skull`, [[0, '#6c7580'], [0.35, '#454c55'], [0.75, '#292e35'], [1, '#16191d']])}
    ${L.gradient(`${id}Side`, [[0, '#aab3be'], [0.5, '#626b76'], [1, '#2c3239']], { x1: 0, y1: 0, x2: 1, y2: 1 })}
    ${L.gradient(`${id}Plate`, [[0, '#c3cbd4'], [0.45, '#7c8590'], [1, '#3a414a']])}
    ${L.gradient(`${id}Brow`, [[0, '#8a949f'], [1, '#22272d']])}
    ${L.gradient(`${id}Muzzle`, [[0, '#a7b0bb'], [0.5, '#5f6772'], [1, '#2a3037']])}
    ${L.radial(`${id}Eye`, [[0, '#ffffff'], [0.28, '#fff3a0'], [0.58, '#ffb020'], [1, '#ff3a08']], { cx: 0.5, cy: 0.5, r: 0.6 })}
    ${L.radial(`${id}Nos`, [[0, '#ffe08a'], [0.5, '#ff7a1a'], [1, '#6a1404']], { cx: 0.5, cy: 0.5, r: 0.55 })}
    ${L.grime(`${id}Grime`, { freq: '0.035 0.11', seed: 11, rust: 0.5, dirt: 0.3, dirtFreq: 0.09 })}
    ${L.grime(`${id}Grime2`, { freq: '0.04 0.13', seed: 5, rust: 0.35, dirt: 0.25, dirtFreq: 0.1 })}`;
  return { defs, body };
}

/**
 * The armoured neck and shoulders under the head (for the scene): the neck, two layered pauldrons, a chest plate with a
 * hazard band, two pistons from the shoulders to the jaw and two exhaust stacks. Drawn round x = 0, from y = 40 down to 216.
 */
function shoulders(id, { rim = 0.8 } = {}) {
  const neck = L.mirrored(0, [[0, 40], [42, 40], [64, 70], [92, 98], [132, 120], [178, 148], [208, 188], [216, 216], [0, 216]], 0.4);
  const paul1 = L.smooth([[96, 102], [146, 108], [192, 134], [214, 178], [214, 216], [166, 216], [146, 172], [118, 140]], true, 0.35);
  const paul2 = L.smooth([[120, 140], [160, 146], [196, 172], [208, 216], [162, 216], [146, 180]], true, 0.35);
  const chest = L.mirrored(0, [[0, 122], [42, 126], [56, 172], [48, 216], [0, 216]], 0.35);
  const stack = `<g transform="translate(154 102) rotate(8)">
      <rect x="-9" y="-64" width="18" height="70" rx="3" fill="url(#${id}Pipe)"/>
      ${[-46, -26].map((y) => `<rect x="-9.5" y="${y}" width="19" height="3.4" fill="#1a1e24"/>`).join('')}
      <rect x="-11.5" y="-70" width="23" height="9" rx="2" fill="url(#sSteelH)"/>
      <ellipse cx="0" cy="-70" rx="11.5" ry="3.4" fill="#0a0b0d"/>
      <ellipse cx="0" cy="-70" rx="7.5" ry="2" fill="#ff8a24"/>
    </g>`;
  const piston = `<g transform="translate(124 150) rotate(-40)">
      <rect x="-7.5" y="-72" width="15" height="42" rx="3" fill="url(#sSteelH)"/>
      <rect x="-3.4" y="-110" width="6.8" height="42" rx="2" fill="url(#sSteelH)"/>
      <rect x="-7.5" y="-72" width="15" height="42" rx="3" fill="none" stroke="#14171b" stroke-width="1"/>
      <rect x="-9" y="-74" width="18" height="5" rx="1.5" fill="#2a2f36"/>
      <circle cx="0" cy="-112" r="4.8" fill="url(#sSteelD)" stroke="#14171b"/>
    </g>`;
  const body = `
    ${both(stack)}
    <g filter="url(#${id}SGrime)"><g filter="url(#sBevBig)"><path d="${neck}" fill="url(#${id}Neck)"/></g></g>
    <path d="${neck}" fill="none" stroke="#0d0f12" stroke-width="1.4"/>
    ${both(piston)}
    <g filter="url(#${id}PGrime)">${both(`<path d="${paul1}" fill="url(#${id}Paul)"/><path d="${paul2}" fill="url(#${id}Paul2)"/>`, 'sBevBig')}</g>
    ${both(`<path d="${paul1}" fill="none" stroke="#0e1013" stroke-width="1.3"/><path d="${paul2}" fill="none" stroke="#0e1013" stroke-width="1.3"/>
      <path d="M100 103 Q 150 106 190 132" fill="none" stroke="#ffb874" stroke-opacity="${rim}" stroke-width="1.8" stroke-linecap="round"/>
      ${[[112, 112], [140, 116], [168, 128], [190, 152], [134, 150], [160, 158], [184, 184], [196, 206]].map(([x, y]) => L.rivet(x, y, 2.3)).join('')}`)}
    <g filter="url(#sBev)"><path d="${chest}" fill="url(#${id}Chest)"/></g>
    <path d="${chest}" fill="none" stroke="#0e1013" stroke-width="1.2"/>
    ${L.hazard(`${id}Haz`, -44, 186, 88, 13, { stripe: 6 })}
    ${both([[30, 138], [42, 170]].map(([x, y]) => L.rivet(x, y, 2.3)).join(''))}`;
  const defs = `
    ${L.gradient(`${id}Neck`, [[0, '#626b76'], [0.5, '#363c44'], [1, '#16191d']])}
    ${L.gradient(`${id}Chest`, [[0, '#b9c1cb'], [0.5, '#6e7782'], [1, '#2e343b']])}
    ${L.gradient(`${id}Paul`, [[0, '#aeb7c2'], [0.4, '#646d78'], [1, '#262b31']])}
    ${L.gradient(`${id}Paul2`, [[0, '#c07a40'], [0.5, '#7e3a14'], [1, '#3e1606']])}
    ${L.gradient(`${id}Pipe`, [[0, '#2e2018'], [0.35, '#8e5e36'], [0.6, '#5c341c'], [1, '#20130b']], { x1: 0, y1: 0, x2: 1, y2: 0 })}
    ${L.grime(`${id}SGrime`, { freq: '0.03 0.1', seed: 21, rust: 0.55, dirt: 0.3, dirtFreq: 0.08 })}
    ${L.grime(`${id}PGrime`, { freq: '0.035 0.12', seed: 8, rust: 0.45, dirt: 0.25, dirtFreq: 0.09 })}`;
  return { defs, body };
}

module.exports = { head, shoulders, taper, sample, both };
