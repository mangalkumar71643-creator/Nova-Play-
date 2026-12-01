// The reel housing of the gem-wheel slot (local units; the screen puts its top at y = 334 of the 412-wide machine):
//   bg           412 x 900  the backdrop of the whole screen: the night palace's indigo wall with a faint gold jali
//   frame        412 x 248  royal-blue lacquer and gold round the reels: arches over the three reels, pillars set with
//                           peacock-feather eyes, transparent openings for the reels and the multiplier reel
//   reels-bg     294 x 228  the velvet behind the three reels' symbols
//   mult-bg       76 x 228  the teal, gold-latticed column of the multiplier reel
//   mult-window   84 x 84   the gold frame of the centre coin (the one that counts)
const L = require('./_lib');

const REELS = { x: 16, y: 8, w: 294, h: 228 };
const MULT = { x: 320, y: 8, w: 76, h: 228 };

/** A little peacock-feather eye (gold, emerald, teal, sapphire), r tall. */
const eye = (x, y, r) => `<g transform="translate(${x} ${y})">
  <ellipse rx="${r * 0.72}" ry="${r}" fill="url(#gGoldD)"/>
  <ellipse cy="${r * 0.08}" rx="${r * 0.52}" ry="${r * 0.74}" fill="#14a86a"/>
  <ellipse cy="${r * 0.14}" rx="${r * 0.36}" ry="${r * 0.52}" fill="#19c8c0"/>
  <ellipse cy="${r * 0.2}" rx="${r * 0.22}" ry="${r * 0.32}" fill="#2a3ac8"/>
</g>`;

const bg = {
  _id: 'bg',
  width: 412,
  height: 900,
  scale: 1.5,
  out: 'assets/gemwheel/bg.webp',
  quality: 78,
  svg: () => {
    // a faint lattice of quatrefoils, as on a palace's carved stone screens
    let jali = '';
    for (let y = 0; y < 900; y += 36) {
      for (let x = (Math.round(y / 36) % 2) * 18; x < 430; x += 36) {
        jali += `<path d="M${x} ${y - 9} C ${x + 6} ${y - 9}, ${x + 9} ${y - 6}, ${x + 9} ${y} C ${x + 9} ${y + 6}, ${x + 6} ${y + 9}, ${x} ${y + 9} C ${x - 6} ${y + 9}, ${x - 9} ${y + 6}, ${x - 9} ${y} C ${x - 9} ${y - 6}, ${x - 6} ${y - 9}, ${x} ${y - 9} Z" fill="none" stroke="#c8a050" stroke-opacity="0.09" stroke-width="1.2"/>`;
      }
    }
    return L.svg(
      412,
      900,
      `<rect width="412" height="900" fill="url(#wall)"/>
  ${jali}
  <rect width="412" height="900" fill="url(#shade)"/>`,
      `${L.gradient('wall', [[0, '#0a0a2e'], [0.5, '#170c46'], [1, '#0a0624']])}
  ${L.radial('shade', [[0.45, '#000', 0], [1, '#000', 0.6]], { cx: 0.5, cy: 0.5, r: 0.75 })}`
    );
  },
};

const frame = {
  _id: 'frame',
  width: 412,
  height: 248,
  scale: 2.5,
  out: 'assets/gemwheel/frame.webp',
  quality: 86,
  svg: () => {
    const openR = `M${REELS.x} ${REELS.y} h ${REELS.w} v ${REELS.h} h ${-REELS.w} Z`;
    const openM = `M${MULT.x} ${MULT.y} h ${MULT.w} v ${MULT.h} h ${-MULT.w} Z`;
    return L.svg(
      412,
      248,
      `
  <path d="M0 0 H412 V248 H0 Z ${openR} ${openM}" fill-rule="evenodd" fill="url(#lacquer)"/>
  <!-- the base below the reels -->
  <rect x="0" y="236" width="412" height="12" fill="url(#base)"/>
  <path d="M0 236.5 H412" stroke="#ffe08a" stroke-opacity="0.55" stroke-width="1"/>
  <!-- pillars at the sides and between the reels and the multiplier reel, set with feather eyes -->
  ${[0, 396].map((x) => `<rect x="${x}" y="0" width="16" height="236" fill="url(#pillar)"/><path d="M${x + 3} 4 V232 M${x + 13} 4 V232" stroke="url(#gGold)" stroke-width="1.2"/>`).join('')}
  <rect x="310" y="0" width="10" height="236" fill="url(#pillar)"/>
  ${[44, 122, 200].map((y) => eye(8, y, 5.6) + eye(404, y, 5.6)).join('')}
  ${[84, 160].map((y) => eye(315, y, 4.2)).join('')}
  <!-- gold trim round both openings -->
  <g filter="url(#gBev)" fill="none" stroke="url(#gGoldD)">
    <rect x="${REELS.x - 2}" y="${REELS.y - 2}" width="${REELS.w + 4}" height="${REELS.h + 4}" rx="4" stroke-width="4.4"/>
    <rect x="${MULT.x - 2}" y="${MULT.y - 2}" width="${MULT.w + 4}" height="${MULT.h + 4}" rx="4" stroke-width="4.4"/>
  </g>
  <rect x="${REELS.x - 4}" y="${REELS.y - 4}" width="${REELS.w + 8}" height="${REELS.h + 8}" rx="5" fill="none" stroke="#0a0620" stroke-width="1.2"/>
  <rect x="${MULT.x - 4}" y="${MULT.y - 4}" width="${MULT.w + 8}" height="${MULT.h + 8}" rx="5" fill="none" stroke="#0a0620" stroke-width="1.2"/>
  <!-- thin gold lines between the reels -->
  ${[98, 196].map((x) => `<rect x="${REELS.x + x - 1}" y="${REELS.y}" width="2" height="${REELS.h}" fill="url(#gGold)" opacity="0.75"/>`).join('')}
  <!-- the shade inside the openings (the reels sit a little deep) -->
  <rect x="${REELS.x}" y="${REELS.y}" width="${REELS.w}" height="12" fill="url(#shadeTop)"/>
  <rect x="${REELS.x}" y="${REELS.y + REELS.h - 12}" width="${REELS.w}" height="12" fill="url(#shadeBottom)"/>
  <rect x="${MULT.x}" y="${MULT.y}" width="${MULT.w}" height="16" fill="url(#shadeTop)"/>
  <rect x="${MULT.x}" y="${MULT.y + MULT.h - 16}" width="${MULT.w}" height="16" fill="url(#shadeBottom)"/>
  <!-- gold studs along the base -->
  <g filter="url(#gBev)" fill="url(#gGold)">${Array.from({ length: 14 }, (_, i) => `<circle cx="${16 + i * 29.2}" cy="242" r="2.3"/>`).join('')}</g>
`,
      `${L.sharedDefs()}
  ${L.gradient('lacquer', [[0, '#1a2a8a'], [0.5, '#101a5a'], [1, '#0a0e3a']])}
  ${L.gradient('pillar', [[0, '#0a1040'], [0.5, '#24349a'], [1, '#0a1040']], { x1: 0, y1: 0, x2: 1, y2: 0 })}
  ${L.gradient('base', [[0, '#c89a3a'], [0.4, '#8a5a14'], [1, '#3a2204']])}
  ${L.gradient('shadeTop', [[0, '#000', 0.6], [1, '#000', 0]])}
  ${L.gradient('shadeBottom', [[0, '#000', 0], [1, '#000', 0.6]])}`
    );
  },
};

const reelsBg = {
  _id: 'reels-bg',
  width: REELS.w,
  height: REELS.h,
  scale: 2.5,
  out: 'assets/gemwheel/reels-bg.webp',
  quality: 82,
  svg: () => {
    let motif = '';
    for (let c = 0; c < 3; c++)
      for (let r = 0; r < 3; r++) {
        const x = c * 98 + 49;
        const y = r * 76 + 38;
        motif += `<path d="M${x} ${y - 26} L ${x + 20} ${y} L ${x} ${y + 26} L ${x - 20} ${y} Z" fill="none" stroke="#b08a40" stroke-opacity="0.13" stroke-width="1"/><circle cx="${x}" cy="${y}" r="30" fill="url(#cellGlow)"/>`;
      }
    return L.svg(REELS.w, REELS.h, `<rect width="${REELS.w}" height="${REELS.h}" fill="url(#velvet)"/>${motif}`, `${L.gradient('velvet', [[0, '#1a0e52'], [0.5, '#0e0836'], [1, '#1a0e52']])}${L.radial('cellGlow', [[0, '#3a2a9a', 0.35], [1, '#3a2a9a', 0]])}`);
  },
};

const multBg = {
  _id: 'mult-bg',
  width: MULT.w,
  height: MULT.h,
  scale: 2.5,
  out: 'assets/gemwheel/mult-bg.webp',
  quality: 82,
  svg: () => {
    let pattern = '';
    for (let y = -10; y < MULT.h + 20; y += 20) {
      for (let x = (Math.round(y / 20) % 2) * 19; x < MULT.w + 20; x += 38) {
        pattern += `<path d="M${x} ${y - 7} L ${x + 6} ${y} L ${x} ${y + 7} L ${x - 6} ${y} Z" fill="none" stroke="#e8c060" stroke-opacity="0.3" stroke-width="1"/><circle cx="${x}" cy="${y}" r="1.3" fill="#ffe080" opacity="0.45"/>`;
      }
    }
    return L.svg(
      MULT.w,
      MULT.h,
      `<rect width="${MULT.w}" height="${MULT.h}" fill="url(#teal)"/>
  ${pattern}
  <rect width="${MULT.w}" height="${MULT.h}" fill="url(#sides)"/>`,
      `${L.gradient('teal', [[0, '#04484c'], [0.5, '#0a7a78'], [1, '#04484c']])}
  ${L.gradient('sides', [[0, '#001418', 0.65], [0.25, '#001418', 0], [0.75, '#001418', 0], [1, '#001418', 0.65]], { x1: 0, y1: 0, x2: 1, y2: 0 })}`
    );
  },
};

const multWindow = {
  _id: 'mult-window',
  width: 84,
  height: 84,
  scale: 3,
  out: 'assets/gemwheel/mult-window.webp',
  quality: 88,
  svg: () =>
    L.svg(
      84,
      84,
      `<g filter="url(#gDrop)"><g filter="url(#gBev)">
    <path d="M4 4 H80 V80 H4 Z M9 9 V75 H75 V9 Z" fill-rule="evenodd" fill="url(#gGoldD)"/>
  </g></g>
  <path d="M9.5 9.5 H74.5 V74.5 H9.5 Z" fill="none" stroke="#4a2602" stroke-width="1"/>
  ${[[4, 4], [80, 4], [4, 80], [80, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.4" fill="url(#gGold)" filter="url(#gBev)"/><circle cx="${x}" cy="${y}" r="2" fill="#ff2a50"/>`).join('')}
  <g filter="url(#gBev)"><path d="M0 42 L 6 36 L 6 48 Z" fill="url(#gGold)"/><path d="M84 42 L 78 36 L 78 48 Z" fill="url(#gGold)"/></g>`,
      L.sharedDefs()
    ),
};

module.exports = [bg, frame, reelsBg, multBg, multWindow];
