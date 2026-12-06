// The Weekly Deposit Bonus card of the app's Promotion tab (340 x 155 units at 3.2: 1088 x 496 px, the shape of the owner's
// BG678 card): green light, sun rays, the words in thick 3D gold on green, a gold pot of money where the BG678 card had a photo,
// coins along the bottom and NovaPlay's badge. `amount` false draws the card without the "BONUS UP TO" line (the app shows that one
// when the admin's tiers no longer add up to ₹11,678, so the card never promises a number the tiers don't pay).
const W = require('./_lib');

const { K, f2, GREEN_GOLD } = W;
const BW = 340;
const BH = 155;

/** Deterministic scatter (the same picture on every build). */
function rand(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function badge(cx, cy, r) {
  return `<g filter="url(#wbShadow)">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#bnBadge)"/>
    <circle cx="${cx}" cy="${cy}" r="${f2(r - 1.1)}" fill="none" stroke="url(#wbRim)" stroke-width="2"/>
    <path d="M${f2(cx - r * 0.86)} ${f2(cy + r * 0.2)} A${f2(r * 0.9)} ${f2(r * 0.9)} 0 0 1 ${f2(cx + r * 0.5)} ${f2(cy - r * 0.76)}" fill="none" stroke="#e9ffd9" stroke-width="1.4" stroke-linecap="round" opacity="0.9"/>
    <text x="${cx}" y="${f2(cy - 0.4)}" text-anchor="middle" font-family="Lilita One" font-size="${f2(r * 0.56)}" letter-spacing="0.4" fill="#fff" stroke="#063d17" stroke-width="0.9" paint-order="stroke">NOVA</text>
    <text x="${cx}" y="${f2(cy + r * 0.52)}" text-anchor="middle" font-family="Lilita One" font-size="${f2(r * 0.56)}" letter-spacing="0.4" fill="#ffd84a" stroke="#063d17" stroke-width="0.9" paint-order="stroke">PLAY</text>
  </g>`;
}

module.exports = ({ out, amount }) => ({
  width: BW,
  height: BH,
  scale: 3.2,
  out,
  quality: 80,
  svg: () => {
    const rnd = rand(20261206);
    const rays = K.rays('bnRays', 150, -14, 300, 22, '#f4ffb8', { opacity: 0.3, width: 0.45 });
    const potRays = K.rays('bnPotRays', 292, 70, 90, 16, '#fff6a0', { opacity: 0.35, width: 0.4, rot: 8 });
    const g1 = K.glow('bnGlow1', 140, 74, 165, 78, '#fff36b', 0.32);
    const g2 = K.glow('bnGlow2', 292, 76, 64, 58, '#fff7a8', 0.7);
    const t1 = K.title3D(
      'bnT1',
      [
        { text: 'WEEKLY', y: 43, size: 33, font: 'Lilita One', x: 146, max: 140, ls: 1.5 },
        { text: 'DEPOSIT BONUS', y: 78, size: 36, font: 'Lilita One', x: 140, max: 250, ls: 0.4 },
      ],
      { style: GREEN_GOLD, outline: 2.6, depth: 4.4, step: 0.4, shadow: 0.9, shine: 0.6 }
    );
    const t2 = K.title3D('bnT2', [{ text: 'SATURDAY', y: 112, size: 23, font: 'Lilita One', x: 240, max: 94, ls: 0.6 }], { style: GREEN_GOLD, outline: 2.2, depth: 3.4, step: 0.4, shadow: 0.9 });
    const t3 = amount
      ? K.title3D('bnT3', [{ text: '₹11,678', y: 140, size: 33, font: 'Lilita One, Montserrat', weight: 400, x: 148, max: 98, ls: 0.4 }], { style: GREEN_GOLD, outline: 2.6, depth: 4.2, step: 0.4, shadow: 0.9 })
      : K.title3D('bnT3', [{ text: 'WEEKLY REWARDS', y: 138, size: 22, font: 'Lilita One', x: 104, max: 180, ls: 0.4 }], { style: GREEN_GOLD, outline: 2.2, depth: 3.4, step: 0.4, shadow: 0.9 });

    const defs =
      W.defs() +
      `<radialGradient id="bnBg" cx="0.42" cy="0.36" r="0.78"><stop offset="0" stop-color="#86ea70"/><stop offset="0.32" stop-color="#34b24a"/><stop offset="0.68" stop-color="#0f7a30"/><stop offset="1" stop-color="#05481c"/></radialGradient>` +
      `<radialGradient id="bnBadge" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#2fae4a"/><stop offset="1" stop-color="#05441a"/></radialGradient>` +
      `<linearGradient id="bnFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03300f" stop-opacity="0"/><stop offset="1" stop-color="#03300f" stop-opacity="0.55"/></linearGradient>` +
      rays.defs + potRays.defs + g1.defs + g2.defs + t1.defs + t2.defs + t3.defs;

    let body = `<rect width="${BW}" height="${BH}" fill="url(#bnBg)"/>${rays.body}${g1.body}`;
    // out-of-focus lights
    body += K.bokeh([[30, 70, 9, '#c9ff9a', 0.25], [210, 20, 7, '#fff7a0', 0.35], [180, 140, 10, '#c9ff9a', 0.18], [100, 18, 5, '#ffffff', 0.3], [328, 120, 8, '#fff7a0', 0.25], [70, 128, 6, '#ffffff', 0.2]]);
    // a fan of notes in the top left, behind the ribbon
    body += `<g filter="url(#wbBlur1)" opacity="0.9">${W.note(22, 46, 40, 19, -38, 'wbNoteGreen')}${W.note(30, 40, 40, 19, -18, 'wbNoteGreen')}${W.note(40, 36, 40, 19, 2, 'wbNoteGreen')}${W.note(14, 60, 40, 19, -58, 'wbNoteGreen')}</g>`;
    body += `<rect x="0" y="${BH - 40}" width="${BW}" height="40" fill="url(#bnFloor)"/>`;
    // the pot on the right, in its own light
    body += `${potRays.body}${g2.body}`;
    body += W.rupeeCoin(258, 30, 6.5, { tilt: 0.85, rot: -22 }) + W.rupeeCoin(332, 46, 5.5, { tilt: 0.7, rot: 18 }) + W.rupeeCoin(244, 66, 4.6, { tilt: 0.9, rot: 10, blur: 1 });
    body += W.pot(294, 82, 0.92);
    // coins all along the bottom, thicker under the pot
    let coins = '';
    for (let i = 0; i < 46; i++) {
      const x = rnd() * BW, right = x > 210;
      const y = BH - 2 - rnd() * (right ? 18 : 9);
      coins += W.rupeeCoin(x, y, 4.2 + rnd() * (right ? 3.4 : 2.2), { tilt: 0.45 + rnd() * 0.3, rot: (rnd() - 0.5) * 40 });
    }
    body += coins + W.coinStack(236, 152, 8.5, 4) + W.coinStack(326, 154, 8, 6) + W.coinStack(214, 156, 7, 2);
    body += W.confetti([[120, 12, 4, 30, '#ffe14a'], [176, 30, 3.4, -20, '#ffffff'], [214, 10, 4, 60, '#ffd000'], [62, 96, 3.4, 15, '#ffe14a'], [196, 104, 3, -40, '#fff6c0'], [312, 104, 3.6, 25, '#ffffff'], [268, 132, 3.2, 70, '#ffe14a'], [12, 104, 3.2, -10, '#ffd000'], [150, 108, 2.6, 45, '#ffffff'], [104, 64, 2.8, -35, '#fff6c0']]);
    body += K.sparkle(252, 52, 4.5) + K.sparkle(320, 70, 3.6) + K.sparkle(60, 22, 3.2) + K.sparkle(204, 40, 3.8);
    body += badge(318, 19, 15);
    // NEW EVENT ribbon
    body += `<g filter="url(#wbShadow)"><path d="M9 6 L96 6 L90 24 L3 24 Z" fill="url(#wbRibbon)" stroke="#b37a00" stroke-width="0.6"/><path d="M11 7.4 L94 7.4 L92.6 11 L9.6 11 Z" fill="#fff" opacity="0.45"/>
      <text x="49" y="20.2" text-anchor="middle" font-family="Lilita One" font-size="14.2" letter-spacing="0.6" fill="#0b3d16" transform="translate(49 20) skewX(-12) translate(-49 -20)">NEW EVENT</text></g>`;
    // the words, all leaning up to the right
    let words = t1.body;
    words += `<text x="140" y="91" text-anchor="middle" font-family="MontI" font-style="italic" font-weight="800" font-size="7.1" letter-spacing="0.15" fill="#fff6a6" stroke="#063d17" stroke-width="1.9" stroke-linejoin="round" paint-order="stroke">UNLOCK WEEKLY REWARDS FOR EVERY DEPOSIT YOU MAKE</text>`;
    words += `<text x="10" y="110" font-family="MontI" font-style="italic" font-weight="800" font-size="8.2" fill="#ffffff" stroke="#063d17" stroke-width="2" stroke-linejoin="round" paint-order="stroke">Deposit More &amp; Get More Rewards Every</text>`;
    words += t2.body;
    if (amount) {
      words += `<text x="10" y="135" font-family="Lilita One" font-size="12" letter-spacing="0.4" fill="#ffffff" stroke="#063d17" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke">BONUS UP TO</text>`;
      words += t3.body;
      words += `<text x="202" y="133" font-family="Lilita One" font-size="12.4" letter-spacing="0.3" fill="#ffffff" stroke="#063d17" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke" transform="translate(202 133) skewX(-8) translate(-202 -133)">- DON'T MISS OUT!</text>`;
    } else {
      words += t3.body;
      words += `<text x="200" y="133" font-family="Lilita One" font-size="12.4" letter-spacing="0.3" fill="#ffffff" stroke="#063d17" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke" transform="translate(200 133) skewX(-8) translate(-200 -133)">- DON'T MISS OUT!</text>`;
    }
    body += `<g transform="rotate(-3.5 170 78)">${words}</g>`;
    return K.L.svg(BW, BH, body + K.FIT_SCRIPT, defs);
  },
});
