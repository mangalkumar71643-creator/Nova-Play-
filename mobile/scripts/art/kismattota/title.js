// The game's name over the tent (412 x 86 units, drawn over the scene): the name from src/screens/kismattota/name.ts in thick
// 3D Yatra One letters (the Home tiles' kit: dark outline, a ruby extrusion stepping down, a bevelled gold face, a gloss), a small
// gold kundli medallion and stars at its ends.
const K = require('../tiles/_kit');
const L = require('./_lib');
const { f2 } = L;

const NAME = L.gameName().toUpperCase();
const S = 412 / K.W; // the kit draws on a 171-wide tile: scale it up to the 412-wide machine

const TOTA_STYLE = {
  face: [[0, '#fffbe6'], [0.18, '#fff0a0'], [0.4, '#ffd23a'], [0.52, '#f0a81e'], [0.56, '#d8820a'], [0.78, '#b05e06'], [0.92, '#8a4204'], [1, '#ffc84a']],
  extrude: ['#a0124e', '#3a0420'],
  edge: '#1e0212',
  gloss: 0.55,
};

module.exports = {
  width: 412,
  height: 86,
  scale: 2.5,
  out: 'assets/kismattota/title.webp',
  quality: 90,
  svg: () => {
    const t = K.title3D('ktT', [{ text: NAME, y: 28.6, size: 22.5, font: 'Yatra One', ls: 0.8, max: 132, cap: 0.68 }], { style: TOTA_STYLE, outline: 1.9, depth: 2.6, step: 0.35, shine: 0.6 });
    const medal = (x) => {
      const k = L.kundli(`tk${x}`, x, 45, 15, { width: 1.1, glow: false });
      return { defs: k.defs, body: `<circle cx="${x}" cy="45" r="14" fill="url(#gGoldD)" filter="url(#gBev)"/><circle cx="${x}" cy="45" r="11.6" fill="#1a0b3a" stroke="#5c3304" stroke-width="0.8"/>${k.body}` };
    };
    const mL = medal(26);
    const mR = medal(386);
    const body = `
      <ellipse cx="206" cy="46" rx="190" ry="32" fill="url(#ttGlow)"/>
      <g filter="url(#ktDrop)">${mL.body}${mR.body}</g>
      <g transform="scale(${f2(S)})">${t.body}</g>
      ${K.sparkle(70, 18, 6)}${K.sparkle(340, 20, 5)}${K.sparkle(262, 76, 4, '#fff6c0')}${K.sparkle(130, 74, 3.5, '#fff6c0')}`;
    const defs =
      L.fontFaces(['Yatra One']) +
      L.goldDefs() +
      L.ktDefs() +
      mL.defs +
      mR.defs +
      `<filter id="kGlintBlur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.2"/></filter>` +
      L.radial('ttGlow', [[0, '#12042a', 0.7], [0.7, '#12042a', 0.35], [1, '#12042a', 0]]) +
      t.defs;
    return L.svg(412, 86, body + K.FIT_SCRIPT, defs);
  },
};
