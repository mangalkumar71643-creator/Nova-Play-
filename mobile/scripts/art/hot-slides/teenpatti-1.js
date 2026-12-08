// Teen Patti, slide 1: THE TRAIL. Three aces fanned out (the best hand of the game, a trail) over a green felt glow, the name above
// in big gold letters, and under them what the table pays when Player A or Player B wins (1.96x: GET /teen-patti/config at the
// shared 98% return). Our own drawing, the suits are the app's.
const { svg, glow, spark, pill, bigText } = require('./_lib');
const { card, cardDefs } = require('./_cards');

module.exports = {
  width: 900,
  height: 640,
  scale: 1,
  out: 'assets/promo/teen-patti-slide-1.webp',
  lossless: true,
  svg: () =>
    svg(
      `
  <ellipse cx="450" cy="372" rx="400" ry="250" fill="url(#gGreen)"/>
  <circle cx="450" cy="352" r="170" fill="url(#gGoldL)"/>

  ${card(262, 392, -22, { rank: 'A', kind: 'D', scale: 0.86 })}
  ${card(638, 392, 22, { rank: 'A', kind: 'H', scale: 0.86 })}
  ${card(450, 366, 0, { rank: 'A', kind: 'S', scale: 0.98, halo: '#FFD860' })}
  ${spark(210, 214, 13, 10)}${spark(704, 232, 10, -12)}${spark(450, 196, 8)}${spark(112, 392, 8, 6)}${spark(808, 410, 9)}

  ${bigText('TEEN PATTI', 450, 128, 104, { spacing: 3, sw: 8 })}
  ${pill(450, 580, 560, 72, 'plateRed', 'A OR B WINS · PAYS <tspan fill="url(#amountGold)" font-size="38">1.96x</tspan>', { size: 28 })}
`,
      `${glow('gGreen', 450, 372, 1, '#1DB25E', 0.5).replace('r="1"', 'r="400" gradientTransform="translate(450 372) scale(1 0.62) translate(-450 -372)"')}${glow('gGoldL', 450, 352, 170, '#FFD860', 0.55)}${cardDefs()}`
    ),
};
