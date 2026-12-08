// Dice, slide 1: YOU PICK THE CHANCE. Two big ivory dice tumble over the game's roll slider (red below the target, green above:
// Roll Over 50.00), the name above, and what the game really pays for a chance you pick: 10% pays 9x (the multiplier is 90 divided
// by the chance, GET /dice/config). Our own drawing.
const { svg, glow, spark, pill, bigText } = require('./_lib');

/** The pips of a face (1-6) on a die of `s` units, centred on 0,0. */
function pips(n, s, fill) {
  const o = s * 0.27;
  const P = { 1: [[0, 0]], 2: [[-o, -o], [o, o]], 3: [[-o, -o], [0, 0], [o, o]], 4: [[-o, -o], [o, -o], [-o, o], [o, o]], 5: [[-o, -o], [o, -o], [0, 0], [-o, o], [o, o]], 6: [[-o, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [o, o]] };
  return P[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${s * 0.085}" fill="${fill}"/><circle cx="${x - s * 0.02}" cy="${y - s * 0.025}" r="${s * 0.03}" fill="#fff" opacity="0.5"/>`).join('');
}

/** A die centred at (cx, cy), `s` units, leaning by `rot`: a thick edge below, a gold rim, an ivory face. */
function die(cx, cy, rot, s, n, pip) {
  const x = -s / 2;
  const r = s * 0.18;
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})">
    <g filter="url(#sShadow)">
      <rect x="${x + 4}" y="${x + 16}" width="${s}" height="${s}" rx="${r}" fill="#7A4A12"/>
      <g filter="url(#gBev)"><rect x="${x}" y="${x}" width="${s}" height="${s}" rx="${r}" fill="url(#gGoldD)"/></g>
      <rect x="${x + 8}" y="${x + 8}" width="${s - 16}" height="${s - 16}" rx="${r - 6}" fill="url(#ivory)"/>
      <rect x="${x + 8}" y="${x + 8}" width="${s - 16}" height="${s - 16}" rx="${r - 6}" fill="none" stroke="#C58F33" stroke-opacity="0.7" stroke-width="2"/>
      ${pips(n, s, pip)}
    </g>
  </g>`;
}

module.exports = {
  width: 900,
  height: 640,
  scale: 1,
  out: 'assets/promo/dice-slide-1.webp',
  lossless: true,
  svg: () =>
    svg(
      `
  <ellipse cx="450" cy="340" rx="400" ry="240" fill="url(#gTeal)"/>
  <circle cx="450" cy="330" r="150" fill="url(#gGoldL)"/>

  ${bigText('DICE', 450, 132, 112, { spacing: 6, sw: 8 })}
  ${die(318, 330, -14, 196, 5, '#C4172E')}
  ${die(604, 350, 16, 176, 6, '#1B1530')}
  ${spark(170, 220, 13, 10)}${spark(738, 226, 10, -12)}${spark(450, 206, 8)}${spark(112, 400, 8)}${spark(796, 430, 9, 8)}

  <!-- the roll slider: red below the target, green above, the gold handle at 50.00 -->
  <g filter="url(#sShadow)">
    <rect x="100" y="474" width="700" height="26" rx="13" fill="url(#gGold)"/>
    <rect x="106" y="480" width="344" height="14" rx="7" fill="#D0213A"/>
    <rect x="450" y="480" width="344" height="14" rx="7" fill="#1DB25E"/>
    <circle cx="450" cy="487" r="26" fill="url(#gGold)"/><circle cx="450" cy="487" r="17" fill="url(#plateRed)"/><circle cx="445" cy="481" r="5" fill="#fff" opacity="0.4"/>
  </g>
  <text x="450" y="540" text-anchor="middle" font-family="SF" font-weight="900" font-size="26" fill="url(#amountGold)" stroke="#4A0C08" stroke-width="5" paint-order="stroke">ROLL OVER 50.00</text>
  ${pill(450, 596, 600, 66, 'plateRed', '10% CHANCE PAYS <tspan fill="url(#amountGold)" font-size="34">9x</tspan>', { size: 26 })}
`,
      `${glow('gTeal', 450, 340, 1, '#14B8A6', 0.4).replace('r="1"', 'r="400" gradientTransform="translate(450 340) scale(1 0.6) translate(-450 -340)"')}${glow('gGoldL', 450, 330, 150, '#FFD860', 0.5)}
  <linearGradient id="ivory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFDF4"/><stop offset="1" stop-color="#F1E3C0"/></linearGradient>`
    ),
};
