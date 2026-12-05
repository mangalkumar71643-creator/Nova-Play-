// The game's name over the fair (412 x 86 units, drawn over the scene): the name from src/screens/mangomela/name.ts in thick 3D
// letters (the Home tiles' kit: dark outline, an extrusion stepping down, a bevelled face from cream through mango yellow to deep
// orange, a gloss), a ripe mango with its leaves on each side and sparkles. Build the symbols first (it draws sym-mango.webp).
const K = require('../tiles/_kit');
const L = require('./_lib');
const { f2 } = L;

const NAME = L.gameName().toUpperCase();
const S = 412 / K.W; // the kit draws on a 171-wide tile: scale it up to the 412-wide machine

const MANGO_STYLE = {
  face: [[0, '#fffbe0'], [0.16, '#fff27a'], [0.38, '#ffd21e'], [0.5, '#ffb60a'], [0.54, '#ff8c0a'], [0.76, '#f05a06'], [0.9, '#c43a02'], [1, '#ff9a2a']],
  extrude: ['#9a2a04', '#3a0a00'],
  edge: '#2a0600',
  gloss: 0.55,
};

module.exports = {
  width: 412,
  height: 86,
  scale: 2.5,
  out: 'assets/mangomela/title.webp',
  quality: 90,
  svg: () => {
    const t = K.title3D('mmT', [{ text: NAME, y: 27.6, size: 23, font: 'Titan One', ls: 0.6, max: 124, cap: 0.7 }], { style: MANGO_STYLE, outline: 1.9, depth: 2.6, step: 0.35, shine: 0.6 });
    const mango = K.asset('mangomela/sym-mango.webp');
    const side = (x, flip) => `<g transform="translate(${x} 4) ${flip ? 'scale(-1 1)' : ''} rotate(-14 34 40)"><image href="${mango}" x="0" y="0" width="68" height="68" filter="url(#ttDrop)"/></g>`;
    const body = `
      <ellipse cx="206" cy="48" rx="180" ry="30" fill="url(#ttGlow)"/>
      ${side(-2, false)}${side(414, true)}
      <g transform="scale(${f2(S)})">${t.body}</g>
      ${K.sparkle(82, 20, 6)}${K.sparkle(332, 22, 5)}${K.sparkle(250, 76, 4, '#fff6c0')}`;
    const defs =
      L.fontFaces(['Titan One']) +
      `<filter id="kGlintBlur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.2"/></filter>` +
      `<filter id="ttDrop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="2.4" flood-color="#1a0400" flood-opacity="0.7"/></filter>` +
      L.radial('ttGlow', [[0, '#2a0418', 0.55], [0.7, '#2a0418', 0.25], [1, '#2a0418', 0]]) +
      t.defs;
    // the kit's script shrinks the name to its room once the font is in
    const fit = `<script>window.__afterFonts = function () {
      document.querySelectorAll('g[data-fit]').forEach(function (g) {
        var face = g.querySelector('.face');
        var w = face ? face.getBBox().width : 0, max = +g.getAttribute('data-fit');
        if (w > max) {
          var k = max / w, cx = +g.getAttribute('data-cx'), cy = +g.getAttribute('data-cy');
          g.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + k + ') translate(' + -cx + ' ' + -cy + ')');
        }
      });
    };</script>`;
    return L.svg(412, 86, body + fit, defs);
  },
};
