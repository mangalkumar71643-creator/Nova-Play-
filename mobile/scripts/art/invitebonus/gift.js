// The gift box at the top of the Invitation bonus page (130 x 112 units at 2.5: 325 x 280 px, transparent, for the page's green
// header): a big yellow gift box with a bow, coins flying round it and a few sparkles.
const I = require('./_lib');

module.exports = {
  width: 130,
  height: 112,
  scale: 2.5,
  out: 'assets/invitebonus/gift.webp',
  quality: 80,
  svg: () => {
    const g1 = I.K.glow('gfGlow', 62, 66, 60, 46, '#fff6a0', 0.45);
    let body = g1.body;
    body += I.giftBox(60, 106, 1.9);
    body += I.W.rupeeCoin(16, 86, 7.5, { tilt: 0.8, rot: -18 }) + I.W.rupeeCoin(112, 60, 8, { tilt: 0.85, rot: 16 }) + I.W.rupeeCoin(118, 96, 6, { tilt: 0.7, rot: 30 });
    body += I.W.rupeeCoin(14, 40, 5.5, { tilt: 0.75, rot: 10, blur: 0.6 });
    body += I.K.sparkle(24, 22, 4.5, '#ffffff') + I.K.sparkle(104, 18, 3.6, '#fff6c0') + I.K.sparkle(96, 80, 3, '#ffffff') + I.K.sparkle(30, 66, 3, '#fff6c0');
    return I.L.svg(130, 112, body, I.defs() + g1.defs);
  },
};
