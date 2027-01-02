// The Home-screen tile of Limbo: the game's own 3D rocket (b3d/rocket.py) on its jet of fire (b3d/fire.py) under stars and planets, and the name in gold.
const K = require('../tiles/_kit');

const pic = (name, x, y, w, h, extra = '') => `<image href="${K.asset(`limbo/${name}.webp`)}" x="${K.f2(x)}" y="${K.f2(y)}" width="${K.f2(w)}" height="${K.f2(h)}" preserveAspectRatio="none" ${extra}/>`;
/** One picture of a film: cell `i` of a sheet with `cols` columns of w x h pixels. */
const cell = (name, i, cols, rows, w, h, x, y, dw, dh, extra = '') =>
  `<svg x="${K.f2(x)}" y="${K.f2(y)}" width="${K.f2(dw)}" height="${K.f2(dh)}" viewBox="${(i % cols) * w} ${Math.floor(i / cols) * h} ${w} ${h}" preserveAspectRatio="none" ${extra}><image href="${K.asset(`limbo/${name}.webp`)}" width="${cols * w}" height="${rows * h}"/></svg>`;

function scene() {
  const cx = 88;
  const k = 0.47; // the rocket's picture is 170 x 250 units
  const top = 6;
  const back = K.glow('lbBack', cx, 62, 88, 78, '#4f8dff', 0.5);
  const fire = K.glow('lbFire', cx, 118, 60, 46, '#ff8a2b', 0.85);
  const band = K.band('lbBand', 124, '#050a22', 0.93);
  const ship = `${cell('flame', 7, 6, 2, 200, 420, cx - 61 * k * 1.1, top + 200 * k, 122 * k * 1.1, 256 * k * 0.86)}${cell('flight', 6, 6, 4, 340, 500, cx - 85 * k, top, 170 * k, 250 * k)}`;
  const body = `
    ${pic('space', -6, -40, 184, 392)}
    ${pic('streaks', 0, -60, K.W, 266, 'opacity="0.9"')}
    ${back.body}
    ${pic('ringed', -30, 34, 96, 57)}${pic('red', 130, 20, 27, 27)}
    ${fire.body}
    <g transform="rotate(9 ${cx} 70)">${ship}</g>
    ${band.body}
    ${K.sparkle(42, 24, 5)}${K.sparkle(143, 74, 5.5)}${K.sparkle(122, 12, 3.6)}`;
  return { defs: back.defs + fire.defs + band.defs, body };
}

module.exports = K.tile({
  out: 'assets/icons/limbo.webp',
  rim: 'gold',
  scene,
  name: { lines: [{ text: 'LIMBO', y: 164, size: 38, font: 'Montserrat', ls: 1.5, max: 130 }], outline: 2.4, depth: 3.4 },
});
