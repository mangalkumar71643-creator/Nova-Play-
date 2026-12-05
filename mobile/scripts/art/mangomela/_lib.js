// Shared pieces for the 7 x 7 cluster fruit slot's art (working name Mango Mela: an Indian fruit fair at dusk, marigold
// garlands, lanterns and a carved wooden fruit crate): the Garuda Gold library's gold, bevels and shadows, seeded random
// numbers, a juicy-fruit kit (glossy bodies, highlights, leaves), and the game's name read from the code.
const fs = require('fs');
const path = require('path');
const G = require('../garuda/_lib');
const K = require('../tiles/_kit');

const MOBILE = path.resolve(__dirname, '..', '..', '..');

/** The game's name as players see it (mobile/src/screens/mangomela/name.ts). */
function gameName() {
  const src = fs.readFileSync(path.join(MOBILE, 'src/screens/mangomela/name.ts'), 'utf8');
  const m = src.match(/MANGO_MELA_NAME\s*=\s*'([^']+)'/);
  if (!m) throw new Error('no MANGO_MELA_NAME in src/screens/mangomela/name.ts');
  return m[1];
}

/** Seeded random numbers, so a picture is the same every build. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f2 = (n) => (Math.round(n * 100) / 100).toString();

/** A leaf from (x, y) pointing at angle `a` (degrees), `len` long and `w` wide, with a midrib and veins. */
function leaf(id, x, y, a, len, w, { light = '#9be35a', mid = '#3f9a2a', dark = '#145a14', vein = '#0d3d0d' } = {}) {
  const pts = `M0 0 C ${f2(len * 0.25)} ${f2(-w * 0.62)} ${f2(len * 0.7)} ${f2(-w * 0.55)} ${f2(len)} 0 C ${f2(len * 0.7)} ${f2(w * 0.5)} ${f2(len * 0.25)} ${f2(w * 0.6)} 0 0 Z`;
  let veins = '';
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    veins += `M${f2(len * t)} 0 Q ${f2(len * (t + 0.06))} ${f2(-w * 0.2)} ${f2(len * (t + 0.13))} ${f2(-w * 0.36 * (1 - t * 0.5))} `;
    veins += `M${f2(len * t)} 0 Q ${f2(len * (t + 0.06))} ${f2(w * 0.2)} ${f2(len * (t + 0.13))} ${f2(w * 0.34 * (1 - t * 0.5))} `;
  }
  return {
    defs: G.gradient(`${id}`, [[0, light], [0.5, mid], [1, dark]], { x1: 0, y1: 0, x2: 0, y2: 1 }),
    body: `<g transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(a)})">
      <path d="${pts}" fill="url(#${id})" stroke="${vein}" stroke-width="0.9" stroke-linejoin="round"/>
      <path d="M0 0 L${f2(len * 0.96)} 0" stroke="${vein}" stroke-width="0.8" opacity="0.75" fill="none"/>
      <path d="${veins}" stroke="${vein}" stroke-width="0.45" opacity="0.5" fill="none"/>
      <path d="M${f2(len * 0.12)} ${f2(-w * 0.16)} Q ${f2(len * 0.45)} ${f2(-w * 0.42)} ${f2(len * 0.8)} ${f2(-w * 0.12)}" stroke="#fff" stroke-width="0.9" opacity="0.35" fill="none" stroke-linecap="round"/>
    </g>`,
  };
}

/** A glossy highlight: a soft white ellipse (and a small sharp one) at (x, y). */
function shine(x, y, rx, ry, rot = -30, opacity = 0.85) {
  return `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(rx)}" ry="${f2(ry)}" fill="#fff" opacity="${f2(opacity * 0.45)}" transform="rotate(${rot} ${f2(x)} ${f2(y)})" filter="url(#mmSoft)"/>
    <ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(rx * 0.45)}" ry="${f2(ry * 0.4)}" fill="#fff" opacity="${f2(opacity)}" transform="rotate(${rot} ${f2(x)} ${f2(y)})"/>`;
}

/** Defs every fruit piece uses: soft blur, the drop shadow, an outline glow. */
const fruitDefs = () =>
  `<filter id="mmSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>
   <filter id="mmSoft2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4"/></filter>
   <filter id="mmDrop" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.4" flood-color="#1a0600" flood-opacity="0.7"/></filter>`;

module.exports = { ...G, gameName, rng, f2, leaf, shine, fruitDefs, fontFaces: K.fontFaces, K };
