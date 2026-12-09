// Baccarat, slide 1: PLAYER vs BANKER. Two hands facing each other; Player pays 1.98x, Banker 1.92x (baccaratService multiplierFor at the shared 98%, stake back on a tie).
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { card, cardDefs } = require('./_cards');
const { halo } = require('./_casino');
const [h, hd] = halo(glow, 'gGr', 450, 350, 410, 250, '#1DB25E', 0.45);
module.exports = {
  width: 900, height: 640, scale: 1, out: 'assets/promo/baccarat-slide-1.webp', lossless: true,
  svg: () => svg(`${h}
  <circle cx="450" cy="340" r="170" fill="url(#gGoldL)"/>
  ${card(150, 350, -12, { rank: '9', kind: 'H', scale: 0.8 })}${card(270, 352, 8, { rank: 'K', kind: 'S', scale: 0.8 })}
  ${card(630, 352, -8, { rank: '8', kind: 'D', scale: 0.8 })}${card(750, 350, 12, { rank: 'Q', kind: 'C', scale: 0.8 })}
  <text x="450" y="376" text-anchor="middle" font-family="SF" font-weight="900" font-size="64" fill="#FFE9B0" stroke="#4A0C08" stroke-width="8" paint-order="stroke">VS</text>
  ${bigText('BACCARAT', 450, 118, 96, { spacing: 4, sw: 8 })}
  ${spark(110, 214, 13, 10)}${spark(790, 222, 10, -12)}${spark(450, 200, 8)}
  ${pill(232, 566, 400, 70, 'plateBlue', 'PLAYER <tspan fill="url(#amountGold)" font-size="34">1.98x</tspan>', { size: 24 })}${pill(668, 566, 400, 70, 'plateRed', 'BANKER <tspan fill="url(#amountGold)" font-size="34">1.92x</tspan>', { size: 24 })}
`, `${hd}${glow('gGoldL', 450, 340, 170, '#FFD860', 0.5)}${cardDefs()}`),
};
