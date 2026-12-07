// The New Invitation Bonus card of the app's Promotion tab (340 x 155 units at 3.2: 1088 x 496 px, the shape of the owner's
// BG678 card): green light and gold rays, a marquee sign with light bulbs ("NEW" on top, INVITATION BONUS in thick 3D gold across
// it, the offer on a cream plate, EARN NOW! below), a slot machine and a roulette wheel on the left, a treasure chest and gift boxes
// on the right where the BG678 card had a photo, coins along the bottom and NovaPlay's badge. `amount` false writes the offer
// without "UP TO ₹352,632" (the app shows that one when the admin's chests no longer add up to it).
const I = require('./_lib');

const { K, W, f2 } = I;
const BW = 340;
const BH = 155;

function rand(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

module.exports = ({ out, amount }) => ({
  width: BW,
  height: BH,
  scale: 3.2,
  out,
  quality: 80,
  svg: () => {
    const rnd = rand(20261207);
    const rays = K.rays('ibRays', 170, 40, 300, 24, '#f6ffc0', { opacity: 0.28, width: 0.42 });
    const g1 = K.glow('ibG1', 170, 70, 150, 70, '#fff36b', 0.28);
    const g2 = K.glow('ibG2', 291, 100, 62, 50, '#fff7a8', 0.6);
    const tNew = K.title3D('ibNew', [{ text: 'NEW', y: 33.5, size: 25, font: 'Lilita One', x: 170, max: 50, ls: 1 }], { style: W.GREEN_GOLD, outline: 2.2, depth: 3.2, step: 0.4, shadow: 0.9 });
    const tBig = K.title3D('ibBig', [{ text: 'INVITATION BONUS', y: 70, size: 35, font: 'Lilita One', x: 170, max: 252, ls: 0.3 }], { style: W.GREEN_GOLD, outline: 2.6, depth: 4.4, step: 0.4, shadow: 0.9, shine: 0.6 });

    const defs =
      I.defs() +
      I.badgeDefs() +
      `<radialGradient id="ibBg" cx="0.5" cy="0.38" r="0.8"><stop offset="0" stop-color="#9af07a"/><stop offset="0.3" stop-color="#36b54c"/><stop offset="0.68" stop-color="#0f7a30"/><stop offset="1" stop-color="#05481c"/></radialGradient>` +
      `<linearGradient id="ibSign" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d9a46"/><stop offset="1" stop-color="#075a24"/></linearGradient>` +
      `<linearGradient id="ibFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03300f" stop-opacity="0"/><stop offset="1" stop-color="#03300f" stop-opacity="0.55"/></linearGradient>` +
      rays.defs + g1.defs + g2.defs + tNew.defs + tBig.defs;

    let body = `<rect width="${BW}" height="${BH}" fill="url(#ibBg)"/>${rays.body}${g1.body}`;
    body += K.bokeh([[110, 20, 7, '#fff7a0', 0.35], [236, 16, 6, '#ffffff', 0.3], [70, 70, 8, '#c9ff9a', 0.22], [262, 70, 9, '#c9ff9a', 0.2], [330, 30, 7, '#fff7a0', 0.3]]);
    body += `<rect x="0" y="${BH - 40}" width="${BW}" height="40" fill="url(#ibFloor)"/>`;

    // the left: balloons, a roulette wheel, a slot machine, a gift
    body += I.balloon(54, 22, 10, 'ibBalloonW', -8) + I.balloon(74, 34, 8.5, 'ibBalloonG', 6) + I.balloon(38, 44, 7.5, 'ibBalloonW', -14);
    body += I.roulette(52, 104, 34);
    body += I.slotMachine(6, 70, 0.98);
    body += I.giftBox(84, 150, 0.78, { fill: 'ibRed', side: 'ibRed', ribbon: 'ibRibbonY', ribbonEdge: '#8a4f00' });

    // the right: the chest in its own light, a gift box, balloons
    body += g2.body;
    body += I.balloon(318, 26, 9.5, 'ibBalloonG', 10) + I.balloon(296, 16, 8, 'ibBalloonW', -6);
    body += I.chest(291, 141, 0.8, { label: 'BONUS' });
    body += I.giftBox(334, 156, 0.56);
    body += W.rupeeCoin(258, 40, 6.5, { tilt: 0.85, rot: -20 }) + W.rupeeCoin(334, 62, 5.5, { tilt: 0.7, rot: 16 }) + W.rupeeCoin(250, 98, 5, { tilt: 0.9, rot: 8, blur: 0.8 });

    // coins all along the bottom
    let coins = '';
    for (let i = 0; i < 52; i++) {
      const x = rnd() * BW, side = x < 90 || x > 250;
      const y = BH - 2 - rnd() * (side ? 16 : 8);
      coins += W.rupeeCoin(x, y, 4 + rnd() * (side ? 3.2 : 2), { tilt: 0.45 + rnd() * 0.3, rot: (rnd() - 0.5) * 40 });
    }
    body += coins + W.coinStack(102, 154, 7.5, 3) + W.coinStack(240, 153, 7.5, 4) + W.coinStack(262, 156, 6.5, 2);

    // the marquee sign
    body += `<g filter="url(#wbShadow)">
      <rect x="96" y="42" width="148" height="84" rx="14" fill="url(#ibSign)" stroke="url(#ibGoldH)" stroke-width="4"/>
      <rect x="101.5" y="47.5" width="137" height="73" rx="10" fill="none" stroke="#063d17" stroke-width="1.2" opacity="0.8"/>
    </g>`;
    body += I.bulbs(96, 42, 148, 84, 14, 9.2, 1.9);
    // "NEW" on its own small sign
    body += `<g filter="url(#wbShadow)"><rect x="140" y="10" width="60" height="30" rx="8" fill="url(#ibSign)" stroke="url(#ibGoldH)" stroke-width="3"/></g>`;
    body += I.bulbs(140, 10, 60, 30, 8, 8.4, 1.6);
    body += tNew.body;
    // the offer on a cream plate
    body += `<rect x="114" y="78" width="112" height="${amount ? 38 : 38}" rx="7" fill="url(#ibCream)" stroke="#b37a00" stroke-width="1.4"/>`;
    const line = (t, y, size, fill = '#0b5a26', weight = 900) =>
      `<text x="170" y="${y}" text-anchor="middle" font-family="Montserrat" font-weight="${weight}" font-size="${size}" letter-spacing="0.2" fill="${fill}">${t}</text>`;
    if (amount) {
      body += line('INVITE FRIENDS AND', 88.5, 7.6) + line('CLAIM UP TO', 98.5, 7.6);
      body += `<text x="170" y="112.5" text-anchor="middle" font-family="Lilita One, Montserrat" font-size="13.5" letter-spacing="0.3" fill="#0b5a26" stroke="#fff6c0" stroke-width="0.6" paint-order="stroke">₹352,632 BONUS</text>`;
    } else {
      body += line('INVITE FRIENDS AND', 88.5, 7.6) + line('OPEN GOLDEN CHESTS', 98.5, 7.6);
      body += `<text x="170" y="112.5" text-anchor="middle" font-family="Lilita One" font-size="13.5" letter-spacing="0.3" fill="#0b5a26" stroke="#fff6c0" stroke-width="0.6" paint-order="stroke">OF BONUS!</text>`;
    }
    // INVITATION BONUS across the sign
    body += tBig.body;
    // EARN NOW! plate
    body += `<g filter="url(#wbShadow)"><path d="M128 120 L212 120 L206 137 L134 137 Z" fill="#064d1d" stroke="url(#ibGoldH)" stroke-width="2"/></g>
      <text x="170" y="133" text-anchor="middle" font-family="Lilita One" font-size="13" letter-spacing="0.8" fill="#ffe14a" stroke="#032a0e" stroke-width="1.2" paint-order="stroke">EARN NOW!</text>`;
    body += W.confetti([[120, 8, 4, 30, '#ffe14a'], [222, 26, 3.4, -20, '#ffffff'], [252, 8, 4, 60, '#ffd000'], [90, 50, 3.4, 15, '#ffe14a'], [86, 128, 3, -40, '#fff6c0'], [248, 128, 3.6, 25, '#ffffff'], [24, 120, 3.2, 70, '#ffe14a'], [330, 120, 3.2, -10, '#ffd000'], [212, 46, 2.6, 45, '#ffffff'], [124, 34, 2.8, -35, '#fff6c0']]);
    body += K.sparkle(214, 20, 4.5) + K.sparkle(128, 140, 3.4) + K.sparkle(270, 60, 3.8) + K.sparkle(30, 58, 3.4) + K.sparkle(236, 74, 3.2);
    body += I.badge(18, 17, 14);
    return K.L.svg(BW, BH, body + K.FIT_SCRIPT, defs);
  },
});
