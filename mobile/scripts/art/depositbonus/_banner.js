// The Deposit Bonus card of the app's Promotion tab (340 x 155 units at 3.2: 1088 x 496 px, the shape of the other Promotion
// cards): a violet-and-gold scene with sun rays, DEPOSIT BONUS in thick 3D gold letters, a red DEPOSIT NOW button, a gold money pot
// full of coins, gift boxes and coins along the bottom, and NovaPlay's badge. It names no amount: what a deposit earns is the
// admin's own setting (Admin -> Deposit bonus), so the card promises nothing it does not know.
const I = require('../invitebonus/_lib');
const W = require('../weeklybonus/_lib');

const { K, f2 } = W;
const BW = 340;
const BH = 155;

function rand(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

module.exports = ({ out }) => ({
  width: BW,
  height: BH,
  scale: 3.2,
  out,
  quality: 80,
  svg: () => {
    const rnd = rand(20261208);
    const rays = K.rays('dbRays', 170, 78, 320, 28, '#ffe9a8', { opacity: 0.2, width: 0.4 });
    const g1 = K.glow('dbG1', 250, 84, 120, 70, '#ffc94a', 0.42);
    const g2 = K.glow('dbG2', 86, 70, 110, 60, '#c27dff', 0.35);
    const style = { ...K.STYLES.gold };
    const t1 = K.title3D('dbT1', [{ text: 'DEPOSIT', y: 66, size: 44, font: 'Lilita One', x: 104, max: 176, ls: 0.6 }], { style, outline: 2.8, depth: 4.6, step: 0.4, shadow: 0.9, shine: 0.6 });
    const t2 = K.title3D('dbT2', [{ text: 'BONUS', y: 108, size: 50, font: 'Lilita One', x: 104, max: 176, ls: 1 }], { style, outline: 3, depth: 5, step: 0.4, shadow: 0.9, shine: 0.6 });

    const defs =
      I.defs() +
      I.badgeDefs() +
      `<radialGradient id="dbBg" cx="0.55" cy="0.4" r="0.85"><stop offset="0" stop-color="#9a52ff"/><stop offset="0.35" stop-color="#5a24c8"/><stop offset="0.7" stop-color="#2a0f7a"/><stop offset="1" stop-color="#12043c"/></radialGradient>` +
      `<linearGradient id="dbFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c0230" stop-opacity="0"/><stop offset="1" stop-color="#0c0230" stop-opacity="0.6"/></linearGradient>` +
      `<linearGradient id="dbBtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a5a"/><stop offset="0.5" stop-color="#e01e2a"/><stop offset="1" stop-color="#9a0a18"/></linearGradient>` +
      rays.defs + g1.defs + g2.defs + t1.defs + t2.defs;

    let body = `<rect width="${BW}" height="${BH}" fill="url(#dbBg)"/>${rays.body}${g2.body}${g1.body}`;
    body += K.bokeh([[40, 24, 8, '#d9b3ff', 0.28], [170, 14, 6, '#ffe9a8', 0.3], [210, 120, 9, '#d9b3ff', 0.2], [320, 20, 7, '#ffe9a8', 0.28], [20, 100, 7, '#ffe9a8', 0.2]]);
    body += `<rect x="0" y="${BH - 40}" width="${BW}" height="40" fill="url(#dbFloor)"/>`;

    // the right: the money pot in its own light, a gift box, flying coins
    body += W.pot(262, 84, 1.35);
    body += W.rupeeCoin(214, 34, 7, { tilt: 0.85, rot: -20 }) + W.rupeeCoin(322, 44, 6, { tilt: 0.7, rot: 16 }) + W.rupeeCoin(208, 96, 5.5, { tilt: 0.9, rot: 8, blur: 0.8 }) + W.rupeeCoin(330, 96, 5, { tilt: 0.8, rot: -12 });

    // coins all along the bottom
    let coins = '';
    for (let i = 0; i < 46; i++) {
      const x = rnd() * BW, y = BH - 2 - rnd() * 12;
      coins += W.rupeeCoin(x, y, 4 + rnd() * 2.4, { tilt: 0.45 + rnd() * 0.3, rot: (rnd() - 0.5) * 40 });
    }
    body += coins + W.coinStack(20, 154, 8, 4) + W.coinStack(40, 155, 7, 2);
    body += I.giftBox(322, 148, 0.7, { fill: 'ibRed', side: 'ibRed', ribbon: 'ibRibbonY', ribbonEdge: '#8a4f00' });
    body += I.giftBox(204, 150, 0.6);

    // the title
    body += t1.body + t2.body;
    // a small line over it, and the red DEPOSIT NOW button
    body += `<text x="126" y="27" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="9" letter-spacing="0.6" fill="#ffe9a8" stroke="#2a0f7a" stroke-width="1.6" paint-order="stroke">EXTRA MONEY ON YOUR DEPOSIT</text>`;
    body += `<g filter="url(#wbShadow)"><rect x="52" y="120" width="104" height="23" rx="11.5" fill="url(#dbBtn)" stroke="url(#ibGoldH)" stroke-width="2"/></g>
      <path d="M58 124 Q104 118 150 124 L150 129 Q104 123 58 129 Z" fill="#fff" opacity="0.28"/>
      <text x="104" y="136.4" text-anchor="middle" font-family="Lilita One" font-size="14" letter-spacing="0.8" fill="#fff6c0" stroke="#5a0610" stroke-width="1.2" paint-order="stroke">DEPOSIT NOW</text>`;
    body += W.confetti([[28, 12, 4, 30, '#ffe14a'], [150, 10, 3.4, -20, '#ffffff'], [196, 20, 4, 60, '#ffd000'], [20, 70, 3.4, 15, '#ffe14a'], [180, 140, 3, -40, '#fff6c0'], [336, 126, 3.2, -10, '#ffd000'], [190, 70, 2.8, 45, '#ffffff']]);
    body += K.sparkle(186, 44, 4.5) + K.sparkle(40, 134, 3.4) + K.sparkle(300, 20, 3.8) + K.sparkle(168, 110, 3.2) + K.sparkle(24, 52, 3.4);
    body += I.badge(18, 17, 14);
    return K.L.svg(BW, BH, body + K.FIT_SCRIPT, defs);
  },
});
