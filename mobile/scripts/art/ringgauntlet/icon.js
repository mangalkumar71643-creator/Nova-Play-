// The Home-screen tile of Ring Gauntlet: the game's own 3D board (b3d/board.py, packed by b3d/pack.py) with some segments lit and the
// square coin in its well, shafts of light behind it, and the name in gold.
const K = require('../tiles/_kit');
const fs = require('fs');
const path = require('path');

const CX = 85.5;
const CY = 66;
const SIZE = 128; // the board's width on the tile
const LIT = ['c1', 'c2', 'c3', 't1', 't2', 't3', 's1', 's2', 's3', 's4'];

function scene() {
  const k = SIZE / 380;
  const x0 = CX - SIZE / 2;
  const y0 = CY - SIZE / 2;
  const src = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'src', 'screens', 'ring', 'board.ts'), 'utf8');
  const pic = (name, x, y, w, h, extra = '') => `<image href="${K.asset(`ringgauntlet/${name}.webp`)}" x="${K.f2(x)}" y="${K.f2(y)}" width="${K.f2(w)}" height="${K.f2(h)}" ${extra}/>`;
  const lit = LIT.map((n) => {
    const [, x, y, w, h] = src.match(new RegExp(`lit-${n}\\.webp'\\), box: \\[(\\d+), (\\d+), (\\d+), (\\d+)\\]`)).map(Number);
    return pic(`lit-${n}`, x0 + x * k, y0 + y * k, w * k, h * k, 'preserveAspectRatio="none"');
  }).join('');
  const coin = 108 * k * 1.1;
  const burst = K.rays('rgRays', CX, CY, 150, 22, '#ffd98a', { opacity: 0.34, width: 0.42, rot: 4 });
  const back = K.glow('rgBack', CX, CY, 104, 92, '#ff9a1f', 0.75);
  const low = K.glow('rgLow', CX, 150, 90, 40, '#a85a00', 0.5);
  const band = K.band('rgBand', 108, '#0a0502', 0.95);
  const defs =
    burst.defs + back.defs + low.defs + band.defs +
    K.L.gradient('rgSky', [[0, '#1c0f04'], [0.45, '#4a2606'], [1, '#0c0602']]) +
    `<filter id="rgDrop" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity="0.75"/></filter>`;
  const body = `
    <rect width="${K.W}" height="${K.H}" fill="url(#rgSky)"/>
    ${back.body}${burst.body}${low.body}
    ${K.bokeh([[14, 40, 2, '#ffd98a', 0.7], [158, 30, 1.8, '#fff3c4', 0.8], [156, 92, 1.5, '#ffd98a', 0.7], [16, 96, 1.6, '#fff3c4', 0.6]])}
    <g filter="url(#rgDrop)">${pic('board', x0, y0, SIZE, SIZE)}</g>
    ${lit}
    <svg x="${K.f2(CX - coin / 2)}" y="${K.f2(CY - coin / 2)}" width="${K.f2(coin)}" height="${K.f2(coin)}" viewBox="768 1024 256 256"><image href="${K.asset('ringgauntlet/coin.webp')}" width="1792" height="1280"/></svg>
    ${band.body}
    ${K.coin(20, 112, 10, { tilt: 0.6, rot: -16 })}${K.coin(152, 114, 9, { tilt: 0.62, rot: 14 })}
    ${K.sparkle(CX - 42, CY - 40, 6.5)}${K.sparkle(CX + 47, CY + 22, 5)}`;
  return { defs, body };
}

module.exports = K.tile({
  out: 'assets/icons/ring-gauntlet.webp',
  rim: 'gold',
  scene,
  name: {
    lines: [
      { text: 'RING', y: 147, size: 32, font: 'Montserrat', ls: 1.5, max: 112 },
      { text: 'GAUNTLET', y: 167, size: 19, font: 'Montserrat', ls: 1.2, max: 134 },
    ],
    outline: 2.2,
    depth: 3,
  },
});
