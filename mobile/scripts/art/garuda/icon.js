// The Home-screen tile of Garuda Gold, in the look of the older painted tiles (built with ../tiles/_kit.js): the owner's golden
// Garuda (the game's hero.webp) big in front of the temple at sunset, a golden sunburst behind it, the game's ruby and its
// 500x multiplier coin, coins and sparkles; "GARUDA" and "GOLD" in 3D gold letters. Build scene, symbols and coins first
// (and owner_hero.py for the Garuda).
const K = require('../tiles/_kit');
const { f2 } = K;

const img = (file) => K.asset(`garuda/${file}.webp`);
// the owner's Garuda (assets/garuda/hero.webp, 1030 x 750): big, its crown near the top and its face in the upper half
const HK = 0.36;
const HERO = { x: 85.5 - 515 * HK, y: 4 - 128 * HK, w: 1030 * HK, h: 750 * HK };

function scene() {
  const burst = K.rays('ggRays', 85.5, 52, 150, 24, '#fff0b0', { opacity: 0.55, width: 0.42, rot: 3 });
  const glowBack = K.glow('ggGlow', 85.5, 56, 96, 84, '#ffb43a', 0.85);
  const glowHalo = K.glow('ggHalo', 85.5, 40, 44, 40, '#fffbe0', 0.85);
  const band = K.band('ggBand', 106, '#200608', 0.95);
  const defs =
    burst.defs + glowBack.defs + glowHalo.defs + band.defs +
    `<filter id="ggHeroGlow" x="-10%" y="-10%" width="120%" height="120%"><feMorphology operator="dilate" radius="2" in="SourceAlpha"/><feGaussianBlur stdDeviation="3.2"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.86  0 0 0 0 0.45  0 0 0 0.85 0"/></filter>` +
    `<filter id="ggDrop" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.6"/></filter>`;
  const hero = `<image href="${img('hero')}" x="${f2(HERO.x)}" y="${f2(HERO.y)}" width="${f2(HERO.w)}" height="${f2(HERO.h)}" preserveAspectRatio="none"/>`;
  const body = `
    <image href="${img('scene')}" x="-84" y="-14" width="340" height="248" preserveAspectRatio="none"/>
    <rect width="${K.W}" height="${K.H}" fill="#3a0a06" opacity="0.3"/>
    ${glowBack.body}${burst.body}${glowHalo.body}
    ${K.bokeh([[16, 20, 2, '#fff3b0', 0.8], [156, 24, 2.2, '#fff3b0', 0.8], [26, 64, 1.5, '#fff', 0.7], [146, 62, 1.5, '#fff', 0.7]])}
    <g filter="url(#ggHeroGlow)" opacity="0.8">${hero}</g>
    ${hero}
    <g filter="url(#ggDrop)">
      <image href="${img('sym-ruby')}" x="-2" y="80" width="52" height="40"/>
      <image href="${img('coin-x500')}" x="121" y="74" width="48" height="48"/>
    </g>
    ${K.coin(46, 116, 7.5, { tilt: 0.62, rot: -14 })}
    ${K.coin(128, 118, 7, { tilt: 0.6, rot: 16 })}
    ${K.coin(152, 14, 5.5, { tilt: 0.74, rot: 10, blur: 1 })}
    ${band.body}`;
  return { defs, body, over: K.sparkle(112, 22, 6) + K.sparkle(58, 30, 4.5) + K.sparkle(130, 133, 4) };
}

module.exports = K.tile({
  out: 'assets/icons/garuda-gold.webp',
  rim: 'gold',
  scene,
  name: {
    lines: [
      { text: 'GARUDA', y: 147, size: 30, font: 'Cinzel', ls: 1.2, max: 150, cap: 0.7 },
      { text: 'GOLD', y: 168, size: 19, font: 'Cinzel', ls: 7, max: 110, cap: 0.7 },
    ],
    outline: 2.1,
    depth: 2.8,
  },
});
