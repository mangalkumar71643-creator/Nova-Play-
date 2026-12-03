// Shared pieces for the wildlife ways slot's art (working name Bison Thunder: a prairie at sunset under a thunderstorm, a
// stampede of bison, and portraits of the animals): the gold, bevels and shadows of the Garuda Gold library, the Rye and Alfa
// Slab One fonts, seeded random numbers, fur, and the game's name read from the code so the pictures always match it.
const fs = require('fs');
const path = require('path');
const G = require('../garuda/_lib');

const MOBILE = path.resolve(__dirname, '..', '..', '..');

/** The game's name as players see it (mobile/src/screens/bisonways/name.ts). */
function gameName() {
  const src = fs.readFileSync(path.join(MOBILE, 'src/screens/bisonways/name.ts'), 'utf8');
  const m = src.match(/BISON_WAYS_NAME\s*=\s*'([^']+)'/);
  if (!m) throw new Error('no BISON_WAYS_NAME in src/screens/bisonways/name.ts');
  return m[1];
}

const fontUrl = (file) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, 'fonts', file)).toString('base64');
/** The @font-face rules of 'Rye' (the western title face) and 'Alfa Slab One' (letters and numbers). */
const fontDefs = () => `<style>
  @font-face { font-family: 'Rye'; src: url(${fontUrl('rye-latin-400-normal.woff2')}) format('woff2'); }
  @font-face { font-family: 'Alfa Slab One'; src: url(${fontUrl('alfa-slab-one-latin-400-normal.woff2')}) format('woff2'); }
</style>`;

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

/** Shaggy edges: the shapes in a group wobble like fur (`scale` how far, `freq` how fine). */
const furFilter = (id, { scale = 6, freq = 0.09, seed = 3 } = {}) =>
  `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;

/**
 * Strands of fur: `n` short strokes inside a region (`inside(x, y)`), each pointing along `dir(x, y)` (an angle), in the given
 * colours. Returns path markup.
 */
function strands(seed, n, box, inside, dir, colors, { len = 7, width = 1.2, opacity = 0.55 } = {}) {
  const r = rng(seed);
  const by = colors.map(() => '');
  let made = 0;
  for (let tries = 0; tries < n * 8 && made < n; tries++) {
    const x = box[0] + r() * (box[2] - box[0]);
    const y = box[1] + r() * (box[3] - box[1]);
    if (!inside(x, y)) continue;
    const a = dir(x, y) + (r() - 0.5) * 0.5;
    const l = len * (0.6 + r() * 0.8);
    const x2 = x + Math.cos(a) * l;
    const y2 = y + Math.sin(a) * l;
    const mx = (x + x2) / 2 + Math.cos(a + Math.PI / 2) * l * 0.15 * (r() - 0.5);
    const my = (y + y2) / 2 + Math.sin(a + Math.PI / 2) * l * 0.15 * (r() - 0.5);
    by[made % colors.length] += `M${x.toFixed(1)} ${y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)} `;
    made++;
  }
  return colors.map((c, i) => `<path d="${by[i]}" fill="none" stroke="${c}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"/>`).join('');
}

/** Is (x, y) inside the ellipse at (cx, cy) with radii rx, ry? */
const inEllipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/** Every def the pieces share: the Garuda gold, bevels and shadows, and the fonts. */
const sharedDefs = () => G.goldDefs() + fontDefs();

module.exports = { ...G, gameName, fontDefs, sharedDefs, rng, furFilter, strands, inEllipse };
