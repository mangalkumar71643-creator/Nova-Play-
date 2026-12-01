// The symbols of reels 1-3 (98 x 76 units each, the size of a cell): three cut jewels in gold settings (a diamond, a heart
// amethyst and a pear topaz), the four royal letters in jewel colours with gold rims, and the WILD (the golden peacock on a
// gold-framed arch of night blue, WILD on a ribbon). Transparent outside the art.
const L = require('./_lib');

const W = 98;
const H = 76;
const MID = W / 2;

const piece = (id, build) => ({
  _id: id,
  width: W,
  height: H,
  scale: 3,
  out: `assets/gemwheel/sym-${id}.webp`,
  quality: 90,
  svg: () => {
    const g = build();
    return L.svg(W, H, g.body, L.sharedDefs() + g.defs);
  },
});

/** A jewel in a gold bezel, on a soft glow of its colour. */
function jewel(id, outline, c, colors, opts) {
  const gem = L.facetGem(id, outline, c, colors, opts);
  const rim = L.polyD(outline.map((p) => L.mix(c, p, 1.1)));
  return {
    defs: `${gem.defs}${L.radial(`${id}Halo`, [[0, colors[4], 0.55], [0.5, colors[1], 0.22], [1, colors[1], 0]])}`,
    body: `<ellipse cx="${c[0]}" cy="${c[1]}" rx="46" ry="36" fill="url(#${id}Halo)"/>
      <g filter="url(#gDrop)">
        <g filter="url(#gBev)"><path d="${rim}" fill="url(#gGoldD)"/></g>
        <path d="${rim}" fill="none" stroke="#5c3304" stroke-width="0.8" stroke-opacity="0.8"/>
        ${gem.body}
      </g>`,
  };
}

const diamond = () => jewel('di', L.roundOutline([MID, 38], 28.5, 16), [MID, 38], L.JEWELS.diamond, { fire: true });
const amethyst = () => jewel('am', L.heartOutline([MID, 37], 31, 24), [MID, 39], L.JEWELS.amethyst, { mid: 0.7, table: 0.42 });
const topaz = () => jewel('to', L.pearOutline([MID, 38], 31, 22), [MID, 44], L.JEWELS.topaz, { mid: 0.7, table: 0.42 });

/** A royal letter: Cinzel, filled with a jewel colour, a gold rim and a dark edge, on a soft glow. */
function letter(ch, colors, dx = 0, size = 64, y = 64) {
  const [lt, md, dk, deep, glow] = colors;
  return {
    defs: `${L.gradient('lf', [[0, lt], [0.38, md], [0.75, dk], [1, deep]])}
      ${L.radial('lh', [[0, glow, 0.45], [0.6, md, 0.12], [1, md, 0]])}
      ${L.gradient('lrim', [[0, '#fff7cf'], [0.3, '#ffd660'], [0.6, '#c8820c'], [1, '#ffe08a']])}`,
    body: `<ellipse cx="${MID}" cy="40" rx="40" ry="34" fill="url(#lh)"/>
      <g filter="url(#gDrop)">
        <text x="${MID + dx}" y="${y}" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="${size}" fill="none" stroke="#2a1202" stroke-width="7.5" stroke-linejoin="round">${ch}</text>
        <g filter="url(#gBev)">
          <text x="${MID + dx}" y="${y}" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="${size}" fill="url(#lf)" stroke="url(#lrim)" stroke-width="3.6" paint-order="stroke" stroke-linejoin="round">${ch}</text>
        </g>
        <text x="${MID + dx}" y="${y}" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="${size}" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="0.8">${ch}</text>
      </g>`,
  };
}
const A = () => letter('A', L.JEWELS.ruby);
const K = () => letter('K', L.JEWELS.emerald, 1);
const Q = () => letter('Q', L.JEWELS.sapphire, -7, 53, 53);
const J = () => letter('J', L.JEWELS.teal, -1);

/** The WILD: the golden peacock on a night-blue arch in a gold frame, WILD on a red ribbon. */
function wild() {
  const bird = L.peacock('pw', MID, 49, 33, { spread: 104, rows: [[0.98, 13], [0.74, 10], [0.5, 7]], detail: 0.6 });
  const arch = `M8 74 L 8 30 C 8 12, 26 3, ${MID} 3 C 72 3, 90 12, 90 30 L 90 74 Z`;
  const ribbon = `M6 56 L 92 56 L 88 64.5 L 92 73 L 6 73 L 10 64.5 Z`;
  return {
    defs: `${bird.defs}
      ${L.radial('night', [[0, '#2a6ab8'], [0.45, '#18307a'], [1, '#0a0a3a']], { cx: 0.5, cy: 0.62, r: 0.75 })}
      ${L.gradient('rib', [[0, '#ff6070'], [0.45, '#d0102a'], [1, '#6a0010']])}
      ${L.gradient('wildText', [[0, '#fffbe0'], [0.4, '#ffe27a'], [0.75, '#f0a820'], [1, '#c87a08']])}`,
    body: `<g filter="url(#gDrop)">
        <path d="${arch}" fill="url(#night)"/>
        ${[[24, 14], [74, 12], [16, 34], [84, 30], [36, 8], [64, 22]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${0.6 + (i % 3) * 0.3}" fill="#fff" opacity="0.8"/>`).join('')}
        <g clip-path="url(#archClip)">${bird.body}</g>
        <g filter="url(#gBev)"><path d="${arch}" fill="none" stroke="url(#gGoldD)" stroke-width="4"/></g>
        <path d="${arch}" fill="none" stroke="#4a2602" stroke-width="0.8" transform="translate(0 0)" opacity="0.6"/>
      </g>
      <g filter="url(#gDrop)">
        <g filter="url(#gBevSoft)"><path d="${ribbon}" fill="url(#rib)"/></g>
        <path d="M6 57.4 H92 M6 71.6 H92" stroke="#ffd060" stroke-width="1.2" opacity="0.9"/>
        <text x="${MID}" y="70.4" text-anchor="middle" font-family="Cinzel" font-weight="900" font-size="15.5" letter-spacing="2" fill="url(#wildText)" stroke="#3a0204" stroke-width="2.2" paint-order="stroke" stroke-linejoin="round">WILD</text>
      </g>`,
  };
}
const wildPiece = () => {
  const w = wild();
  return { defs: w.defs + `<clipPath id="archClip"><path d="M8 74 L 8 30 C 8 12, 26 3, ${MID} 3 C 72 3, 90 12, 90 30 L 90 74 Z"/></clipPath>`, body: w.body };
};

module.exports = [
  piece('diamond', diamond),
  piece('amethyst', amethyst),
  piece('topaz', topaz),
  piece('a', A),
  piece('k', K),
  piece('q', Q),
  piece('j', J),
  piece('wild', wildPiece),
];
