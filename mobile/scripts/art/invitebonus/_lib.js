// Shared pieces of the New Invitation Bonus pictures (the Promotion banner, the treasure chests and the gift box of the page):
// a green-and-gold treasure chest (closed with a padlock, or open and full of coins), gift boxes, a slot machine, a roulette
// wheel, balloons and a marquee sign with light bulbs. All drawn here (our own art): the owner's BG678 pages were the model for
// the layout and the words, with NovaPlay's name.
const W = require('../weeklybonus/_lib');

const { K, f2, L } = W;

/** Gradients and filters of these pieces (W.defs() has the coins, shadows and fonts). */
const defs = () =>
  W.defs() +
  L.gradient('ibGreen', [[0, '#3fc163'], [0.35, '#1c8f3e'], [0.75, '#0d6029'], [1, '#063d18']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('ibGreenLid', [[0, '#4fd472'], [0.5, '#1f9a43'], [1, '#0b5523']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('ibGreenIn', [[0, '#05300f'], [1, '#0d5a25']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('ibGold', [[0, '#fff4b8'], [0.3, '#ffd34a'], [0.62, '#e39a14'], [0.82, '#b86a04'], [1, '#ffd761']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('ibGoldH', [[0, '#a85e02'], [0.2, '#ffd45a'], [0.5, '#fff1a8'], [0.8, '#e9a21e'], [1, '#9a5402']], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
  L.gradient('ibBand', [[0, '#0a4a1c'], [0.5, '#06361a'], [1, '#03240f']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.radial('ibHoard', [[0, '#fffbe0'], [0.35, '#ffe46a'], [0.75, '#f2a91c'], [1, '#c77a06']], { cx: 0.5, cy: 0.35, r: 0.7 }) +
  L.radial('ibShine', [[0, '#fff7c0', 0.95], [0.4, '#ffe066', 0.5], [1, '#ffd23e', 0]], { cx: 0.5, cy: 0.5, r: 0.5 }) +
  L.gradient('ibGift', [[0, '#fff27a'], [0.35, '#ffd51e'], [0.75, '#f5a800'], [1, '#d98300']], { x1: 0, y1: 0, x2: 0.4, y2: 1 }) +
  L.gradient('ibGiftSide', [[0, '#e9a000'], [1, '#b86e00']], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
  L.gradient('ibRibbonY', [[0, '#fffbd0'], [0.5, '#ffe14a'], [1, '#f0a800']], { x1: 0, y1: 0, x2: 1, y2: 0 }) +
  L.gradient('ibRed', [[0, '#ff6a5a'], [0.45, '#d81e1e'], [1, '#7a0808']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.gradient('ibCream', [[0, '#fffbe6'], [1, '#f4e6b0']], { x1: 0, y1: 0, x2: 0, y2: 1 }) +
  L.radial('ibBalloonW', [[0, '#ffffff'], [0.55, '#eef1f4'], [1, '#aeb7c2']], { cx: 0.35, cy: 0.3, r: 0.75 }) +
  L.radial('ibBalloonG', [[0, '#fff6c6'], [0.5, '#ffd34a'], [1, '#c2780a']], { cx: 0.35, cy: 0.3, r: 0.75 }) +
  L.radial('ibBulb', [[0, '#ffffff'], [0.45, '#fff6b0'], [1, '#ffc21e']], { cx: 0.4, cy: 0.35, r: 0.6 }) +
  `<filter id="ibGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.6"/></filter>`;

/** A row of gold rivets from (x1, y) to (x2, y). */
function rivets(x1, x2, y, r, n) {
  let g = '';
  for (let i = 0; i < n; i++) {
    const x = x1 + ((x2 - x1) * i) / Math.max(1, n - 1);
    g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="#fff0a8" stroke="#8a4f00" stroke-width="${f2(r * 0.35)}"/>`;
  }
  return g;
}

/**
 * A treasure chest seen from the front, `s` units per unit, standing on (cx, base). The body is 100 wide and 46 high; the dark
 * band across its lower front (centre at base - 15 * s, 16 high) is where the app writes "10 People". `open` lifts the lid back
 * and fills the chest with glowing coins.
 */
function chest(cx, base, s = 1, { open = false, label = '' } = {}) {
  const X = (x) => f2(cx + x * s);
  const Y = (y) => f2(base + y * s);
  const P = (x, y) => `${X(x)} ${Y(y)}`;
  let g = `<ellipse cx="${X(0)}" cy="${Y(1.5)}" rx="${f2(56 * s)}" ry="${f2(5 * s)}" fill="#062a10" opacity="0.35" filter="url(#wbSoft)"/>`;
  if (open) {
    // the lid, tipped back: its inside shows above the chest
    g += `<path d="M${P(-50, -46)} L${P(-56, -88)} Q${P(0, -100)} ${P(56, -88)} L${P(50, -46)} Z" fill="url(#ibGreenIn)" stroke="#7a4300" stroke-width="${f2(1.2 * s)}"/>`;
    g += `<path d="M${P(-56, -88)} Q${P(0, -100)} ${P(56, -88)}" fill="none" stroke="url(#ibGoldH)" stroke-width="${f2(5 * s)}" stroke-linecap="round"/>`;
    g += `<path d="M${P(-50, -46)} L${P(-56, -88)} M${P(50, -46)} L${P(56, -88)}" stroke="url(#ibGoldH)" stroke-width="${f2(4.2 * s)}"/>`;
    // light pouring out
    g += `<ellipse cx="${X(0)}" cy="${Y(-54)}" rx="${f2(62 * s)}" ry="${f2(30 * s)}" fill="url(#ibShine)" opacity="0.95"/>`;
  }
  // the body
  g += `<g filter="url(#wbShadowS)">`;
  g += `<rect x="${X(-50)}" y="${Y(-46)}" width="${f2(100 * s)}" height="${f2(46 * s)}" rx="${f2(4 * s)}" fill="url(#ibGreen)" stroke="#4a2a00" stroke-width="${f2(1 * s)}"/>`;
  // wood planks
  for (const y of [-34, -22]) g += `<path d="M${P(-49, y)} L${P(49, y)}" stroke="#06381a" stroke-width="${f2(0.7 * s)}" opacity="0.6"/>`;
  if (open) {
    // the hoard heaped above the rim
    g += `<path d="M${P(-48, -46)} Q${P(-36, -64)} ${P(-14, -62)} Q${P(0, -72)} ${P(16, -63)} Q${P(38, -66)} ${P(48, -46)} Z" fill="url(#ibHoard)" stroke="#a86400" stroke-width="${f2(0.8 * s)}"/>`;
    const coinsIn = [[-34, -54, 7], [-18, -60, 7.5], [-2, -64, 8], [15, -60, 7.5], [31, -55, 7], [-26, -49, 6.5], [6, -52, 7], [24, -49, 6.5], [-8, -50, 6.5]];
    for (const [x, y, r] of coinsIn) g += W.rupeeCoin(cx + x * s, base + y * s, r * s, { tilt: 0.55 + ((x + 40) % 7) * 0.04, rot: x * 0.6 });
    g += K.sparkle(cx - 22 * s, base - 70 * s, 6 * s, '#fff') + K.sparkle(cx + 28 * s, base - 72 * s, 5 * s, '#fff') + K.sparkle(cx + 4 * s, base - 80 * s, 4.5 * s, '#fff6c0');
  }
  // gold trims: top and bottom bands, corner straps, and two straps on the front
  g += `<rect x="${X(-51)}" y="${Y(-48)}" width="${f2(102 * s)}" height="${f2(7 * s)}" rx="${f2(2 * s)}" fill="url(#ibGold)" stroke="#7a4300" stroke-width="${f2(0.7 * s)}"/>`;
  g += `<rect x="${X(-51)}" y="${Y(-6)}" width="${f2(102 * s)}" height="${f2(7 * s)}" rx="${f2(2 * s)}" fill="url(#ibGold)" stroke="#7a4300" stroke-width="${f2(0.7 * s)}"/>`;
  for (const x of [-51, 43]) g += `<rect x="${X(x)}" y="${Y(-47)}" width="${f2(8 * s)}" height="${f2(47 * s)}" rx="${f2(2 * s)}" fill="url(#ibGoldH)" stroke="#7a4300" stroke-width="${f2(0.7 * s)}"/>`;
  for (const x of [-30, 22]) g += `<rect x="${X(x)}" y="${Y(-47)}" width="${f2(8 * s)}" height="${f2(47 * s)}" fill="url(#ibGoldH)" stroke="#7a4300" stroke-width="${f2(0.6 * s)}"/>`;
  g += rivets(cx - 47 * s, cx + 47 * s, base - 44.5 * s, 1.1 * s, 13) + rivets(cx - 47 * s, cx + 47 * s, base - 2.5 * s, 1.1 * s, 13);
  // the band the label goes on
  g += `<rect x="${X(-47)}" y="${Y(-23)}" width="${f2(94 * s)}" height="${f2(16 * s)}" rx="${f2(2.4 * s)}" fill="url(#ibBand)" stroke="url(#ibGoldH)" stroke-width="${f2(1.6 * s)}"/>`;
  if (label) g += `<text x="${X(0)}" y="${Y(-11)}" text-anchor="middle" font-family="Lilita One" font-size="${f2(11.5 * s)}" letter-spacing="${f2(1.2 * s)}" fill="#ffd84a">${label}</text>`;
  g += `</g>`;
  if (!open) {
    // the domed lid, with its straps
    g += `<g filter="url(#wbShadowS)">`;
    g += `<path d="M${P(-51, -47)} L${P(-51, -60)} Q${P(-51, -80)} ${P(-30, -82)} L${P(30, -82)} Q${P(51, -80)} ${P(51, -60)} L${P(51, -47)} Z" fill="url(#ibGreenLid)" stroke="#4a2a00" stroke-width="${f2(1 * s)}"/>`;
    g += `<path d="M${P(-44, -76)} Q${P(0, -84)} ${P(44, -76)}" fill="none" stroke="#bff5c8" stroke-width="${f2(2 * s)}" stroke-linecap="round" opacity="0.55"/>`;
    for (const x of [-51, 43, -30, 22]) {
      const top = Math.abs(x + 4) > 40 ? -66 : -82;
      g += `<rect x="${X(x)}" y="${Y(top)}" width="${f2(8 * s)}" height="${f2(-47 - top)}" fill="url(#ibGoldH)" stroke="#7a4300" stroke-width="${f2(0.6 * s)}"/>`;
    }
    g += `<path d="M${P(-51, -60)} Q${P(-51, -80)} ${P(-30, -82)} L${P(30, -82)} Q${P(51, -80)} ${P(51, -60)}" fill="none" stroke="url(#ibGoldH)" stroke-width="${f2(3.2 * s)}"/>`;
    g += `<rect x="${X(-52)}" y="${Y(-50)}" width="${f2(104 * s)}" height="${f2(5 * s)}" rx="${f2(2 * s)}" fill="url(#ibGold)" stroke="#7a4300" stroke-width="${f2(0.7 * s)}"/>`;
    g += `</g>`;
    // the padlock on the seam
    g += `<g filter="url(#wbShadowS)">`;
    g += `<path d="M${P(-6.5, -52)} L${P(-6.5, -58)} Q${P(-6.5, -66)} ${P(0, -66)} Q${P(6.5, -66)} ${P(6.5, -58)} L${P(6.5, -52)}" fill="none" stroke="url(#ibGoldH)" stroke-width="${f2(3 * s)}"/>`;
    g += `<rect x="${X(-11)}" y="${Y(-55)}" width="${f2(22 * s)}" height="${f2(20 * s)}" rx="${f2(4 * s)}" fill="url(#ibGold)" stroke="#7a4300" stroke-width="${f2(0.9 * s)}" filter="url(#wbBevS)"/>`;
    g += `<circle cx="${X(0)}" cy="${Y(-47)}" r="${f2(2.6 * s)}" fill="#4a2600"/><path d="M${P(-1.2, -46)} L${P(1.2, -46)} L${P(1.8, -40.5)} L${P(-1.8, -40.5)} Z" fill="#4a2600"/>`;
    g += `</g>`;
  } else {
    // the hasp hangs open
    g += `<rect x="${X(-7)}" y="${Y(-50)}" width="${f2(14 * s)}" height="${f2(11 * s)}" rx="${f2(2.5 * s)}" fill="url(#ibGold)" stroke="#7a4300" stroke-width="${f2(0.8 * s)}"/>`;
  }
  return g;
}

/** A gift box (front and right side), `s` per unit, standing on (cx, base): 40 wide, 34 high with its lid. */
function giftBox(cx, base, s = 1, { fill = 'ibGift', side = 'ibGiftSide', ribbon = 'ibRibbonY', ribbonEdge = '#b86e00' } = {}) {
  const X = (x) => f2(cx + x * s);
  const Y = (y) => f2(base + y * s);
  const P = (x, y) => `${X(x)} ${Y(y)}`;
  let g = `<g filter="url(#wbShadowS)">`;
  g += `<path d="M${P(18, -26)} L${P(26, -32)} L${P(26, -6)} L${P(18, 0)} Z" fill="url(#${side})"/>`;
  g += `<rect x="${X(-18)}" y="${Y(-26)}" width="${f2(36 * s)}" height="${f2(26 * s)}" fill="url(#${fill})"/>`;
  // the lid
  g += `<path d="M${P(-21, -26)} L${P(21, -26)} L${P(29, -33)} L${P(-13, -33)} Z" fill="#ffe680" stroke="${ribbonEdge}" stroke-width="${f2(0.4 * s)}"/>`;
  g += `<rect x="${X(-21)}" y="${Y(-31)}" width="${f2(42 * s)}" height="${f2(7 * s)}" fill="url(#${fill})" stroke="${ribbonEdge}" stroke-width="${f2(0.4 * s)}"/>`;
  g += `<path d="M${P(21, -31)} L${P(29, -37)} L${P(29, -30)} L${P(21, -24)} Z" fill="url(#${side})"/>`;
  g += `<path d="M${P(-21, -31)} L${P(-13, -37)} L${P(29, -37)} L${P(21, -31)} Z" fill="#fff3a6"/>`;
  // the ribbon, both ways, and the bow
  g += `<rect x="${X(-4)}" y="${Y(-31)}" width="${f2(8 * s)}" height="${f2(31 * s)}" fill="url(#${ribbon})" stroke="${ribbonEdge}" stroke-width="${f2(0.4 * s)}"/>`;
  g += `<path d="M${P(-4, -31)} L${P(4, -37)} L${P(12, -37)} L${P(4, -31)} Z" fill="url(#${ribbon})"/>`;
  g += `<path d="M${P(22, -16)} L${P(26, -19)} L${P(26, -11)} L${P(22, -8)} Z" fill="url(#${ribbon})" opacity="0.9"/>`;
  g += `<path d="M${P(4, -36)} C${P(-10, -52)} ${P(-22, -40)} ${P(2, -36)} Z" fill="url(#${ribbon})" stroke="${ribbonEdge}" stroke-width="${f2(0.6 * s)}"/>`;
  g += `<path d="M${P(6, -36)} C${P(20, -54)} ${P(34, -40)} ${P(8, -35)} Z" fill="url(#${ribbon})" stroke="${ribbonEdge}" stroke-width="${f2(0.6 * s)}"/>`;
  g += `<ellipse cx="${X(5)}" cy="${Y(-36)}" rx="${f2(3.6 * s)}" ry="${f2(2.6 * s)}" fill="#ffe14a" stroke="${ribbonEdge}" stroke-width="${f2(0.6 * s)}"/>`;
  g += `<path d="M${P(-15, -24)} L${P(-15, -3)}" stroke="#ffffff" stroke-width="${f2(1.4 * s)}" opacity="0.45" stroke-linecap="round"/>`;
  return g + `</g>`;
}

/** A balloon on a string, centre (cx, cy), radius r. */
function balloon(cx, cy, r, fill = 'ibBalloonW', rot = 0) {
  return `<g transform="rotate(${rot} ${f2(cx)} ${f2(cy + r * 1.2)})">
    <path d="M${f2(cx)} ${f2(cy + r * 1.18)} q${f2(r * 0.25)} ${f2(r * 0.8)} ${f2(-r * 0.1)} ${f2(r * 1.6)}" fill="none" stroke="#e9e9e9" stroke-width="${f2(r * 0.05)}" opacity="0.8"/>
    <ellipse cx="${f2(cx)}" cy="${f2(cy)}" rx="${f2(r)}" ry="${f2(r * 1.18)}" fill="url(#${fill})" filter="url(#wbShadowS)"/>
    <path d="M${f2(cx - r * 0.18)} ${f2(cy + r * 1.3)} L${f2(cx + r * 0.18)} ${f2(cy + r * 1.3)} L${f2(cx)} ${f2(cy + r * 1.12)} Z" fill="#c9cdd3"/>
    <ellipse cx="${f2(cx - r * 0.38)}" cy="${f2(cy - r * 0.45)}" rx="${f2(r * 0.22)}" ry="${f2(r * 0.34)}" fill="#fff" opacity="0.85" transform="rotate(-25 ${f2(cx - r * 0.38)} ${f2(cy - r * 0.45)})"/>
  </g>`;
}

/** A slot machine: a red-and-gold cabinet with three 7s in its window and a lever, `s` per unit, top-left (x, y), 46 x 60. */
function slotMachine(x, y, s = 1) {
  const X = (v) => f2(x + v * s);
  const Y = (v) => f2(y + v * s);
  let g = `<g filter="url(#wbShadow)">`;
  g += `<rect x="${X(2)}" y="${Y(0)}" width="${f2(42 * s)}" height="${f2(12 * s)}" rx="${f2(6 * s)}" fill="url(#ibRed)" stroke="url(#ibGoldH)" stroke-width="${f2(1.6 * s)}"/>`;
  g += `<rect x="${X(0)}" y="${Y(10)}" width="${f2(46 * s)}" height="${f2(50 * s)}" rx="${f2(4 * s)}" fill="url(#ibRed)" stroke="url(#ibGoldH)" stroke-width="${f2(2 * s)}"/>`;
  g += `<rect x="${X(5)}" y="${Y(17)}" width="${f2(36 * s)}" height="${f2(18 * s)}" rx="${f2(2 * s)}" fill="#fff8e6" stroke="#7a4300" stroke-width="${f2(1.2 * s)}"/>`;
  for (let i = 0; i < 3; i++) {
    g += `<text x="${X(11 + i * 12)}" y="${Y(31.5)}" text-anchor="middle" font-family="Lilita One" font-size="${f2(15 * s)}" fill="#e01b1b" stroke="#7a0808" stroke-width="${f2(0.5 * s)}">7</text>`;
    if (i) g += `<path d="M${X(5 + i * 12)} ${Y(17)} L${X(5 + i * 12)} ${Y(35)}" stroke="#d6c7a0" stroke-width="${f2(0.6 * s)}"/>`;
  }
  g += `<rect x="${X(5)}" y="${Y(40)}" width="${f2(36 * s)}" height="${f2(8 * s)}" rx="${f2(2 * s)}" fill="url(#ibGold)"/>`;
  g += rivets(x + 7 * s, x + 39 * s, y + 54 * s, 1.2 * s, 6);
  g += `<path d="M${X(46)} ${Y(30)} L${X(52)} ${Y(30)} L${X(52)} ${Y(12)}" fill="none" stroke="#c9ccd2" stroke-width="${f2(2 * s)}"/><circle cx="${X(52)}" cy="${Y(10)}" r="${f2(3.6 * s)}" fill="url(#ibRed)" stroke="#7a0808" stroke-width="${f2(0.6 * s)}"/>`;
  return g + `</g>`;
}

/** A roulette wheel seen at an angle: centre (cx, cy), radius r. */
function roulette(cx, cy, r) {
  let g = `<g filter="url(#wbShadow)" transform="translate(${f2(cx)} ${f2(cy)}) scale(1 0.62)">`;
  g += `<circle r="${f2(r)}" fill="url(#ibGoldH)" stroke="#6a3a00" stroke-width="${f2(r * 0.03)}"/>`;
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a1 = (i / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2, ri = r * 0.84;
    const fill = i === 0 ? '#0c8a36' : i % 2 ? '#c0141a' : '#1b1b1b';
    g += `<path d="M0 0 L${f2(Math.cos(a1) * ri)} ${f2(Math.sin(a1) * ri)} A${f2(ri)} ${f2(ri)} 0 0 1 ${f2(Math.cos(a2) * ri)} ${f2(Math.sin(a2) * ri)} Z" fill="${fill}"/>`;
  }
  g += `<circle r="${f2(r * 0.5)}" fill="url(#ibGold)" stroke="#7a4300" stroke-width="${f2(r * 0.03)}"/>`;
  g += `<circle r="${f2(r * 0.14)}" fill="#fff0a8"/>`;
  g += `<circle cx="${f2(r * 0.62)}" cy="${f2(-r * 0.3)}" r="${f2(r * 0.07)}" fill="#ffffff"/>`;
  return g + `</g>`;
}

/** Light bulbs along a rounded rectangle (x, y, w, h, corner r), about `gap` apart. */
function bulbs(x, y, w, h, r, gap, size) {
  const pts = [];
  const per = 2 * (w + h - 4 * r) + 2 * Math.PI * r;
  const n = Math.round(per / gap);
  for (let i = 0; i < n; i++) {
    let d = (i / n) * per;
    const seg = [w - 2 * r, (Math.PI * r) / 2, h - 2 * r, (Math.PI * r) / 2, w - 2 * r, (Math.PI * r) / 2, h - 2 * r, (Math.PI * r) / 2];
    let k = 0;
    while (d > seg[k]) d -= seg[k++];
    const arc = (cx, cy, a0) => {
      const a = a0 + d / r;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    const p = [
      () => [x + r + d, y],
      () => arc(x + w - r, y + r, -Math.PI / 2),
      () => [x + w, y + r + d],
      () => arc(x + w - r, y + h - r, 0),
      () => [x + w - r - d, y + h],
      () => arc(x + r, y + h - r, Math.PI / 2),
      () => [x, y + h - r - d],
      () => arc(x + r, y + r, Math.PI),
    ][k]();
    pts.push(p);
  }
  return pts
    .map(([bx, by]) => `<circle cx="${f2(bx)}" cy="${f2(by)}" r="${f2(size * 1.9)}" fill="#fff3a0" opacity="0.35" filter="url(#ibGlow)"/><circle cx="${f2(bx)}" cy="${f2(by)}" r="${f2(size)}" fill="url(#ibBulb)" stroke="#b37a00" stroke-width="${f2(size * 0.18)}"/>`)
    .join('');
}

/** NovaPlay's round badge (where the BG678 card had its logo). */
function badge(cx, cy, r) {
  return `<g filter="url(#wbShadow)">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#ibBadge)"/>
    <circle cx="${cx}" cy="${cy}" r="${f2(r - 1.1)}" fill="none" stroke="url(#wbRim)" stroke-width="2"/>
    <path d="M${f2(cx - r * 0.86)} ${f2(cy + r * 0.2)} A${f2(r * 0.9)} ${f2(r * 0.9)} 0 0 1 ${f2(cx + r * 0.5)} ${f2(cy - r * 0.76)}" fill="none" stroke="#e9ffd9" stroke-width="1.4" stroke-linecap="round" opacity="0.9"/>
    <text x="${cx}" y="${f2(cy - 0.4)}" text-anchor="middle" font-family="Lilita One" font-size="${f2(r * 0.56)}" letter-spacing="0.4" fill="#fff" stroke="#063d17" stroke-width="0.9" paint-order="stroke">NOVA</text>
    <text x="${cx}" y="${f2(cy + r * 0.52)}" text-anchor="middle" font-family="Lilita One" font-size="${f2(r * 0.56)}" letter-spacing="0.4" fill="#ffd84a" stroke="#063d17" stroke-width="0.9" paint-order="stroke">PLAY</text>
  </g>`;
}
const badgeDefs = () => `<radialGradient id="ibBadge" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#2fae4a"/><stop offset="1" stop-color="#05441a"/></radialGradient>`;

module.exports = { W, K, f2, L, defs, chest, giftBox, balloon, slotMachine, roulette, bulbs, badge, badgeDefs, rivets };
