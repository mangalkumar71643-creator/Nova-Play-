// The Home tiles of Win Go, K3 and 5D: one set of green cards with the name on top, 3D balls or dice (make_objects.py) and GO.
const fs = require('fs');
const path = require('path');

const W = 216;
const H = 233;
const FONT = fs.readFileSync(path.join(__dirname, '../../../assets/fonts/Montserrat_800ExtraBold.ttf')).toString('base64');
const picture = (name) => 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, `objects-${name}.webp`)).toString('base64');

/** art: where the 960 x 660 picture stands on the card (x, y, width). */
const tile = (name, title, out, art) => ({
  _id: name,
  width: W,
  height: H,
  scale: 2,
  out: `assets/icons/${out}.webp`,
  quality: 80,
  svg: () => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <style>@font-face{font-family:T;src:url(data:font/ttf;base64,${FONT})} text{font-family:T;fill:#fff}</style>
    <linearGradient id="card" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03502d"/><stop offset=".45" stop-color="#0c6a3d"/><stop offset="1" stop-color="#23985a"/></linearGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#002a16" flood-opacity=".45"/></filter>
    <filter id="name" x="-10%" y="-20%" width="120%" height="160%"><feDropShadow dx="0" dy="2.2" stdDeviation=".5" flood-color="#b3262e"/></filter>
  </defs>
  <!-- The owner's choice: a plain card, nothing drawn behind the balls and no line around it. -->
  <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="24" fill="url(#card)"/>
  <text x="108" y="41" font-size="33" text-anchor="middle" filter="url(#name)">${title}</text>
  <image href="${picture(name)}" x="${art.x}" y="${art.y}" width="${art.w}" height="${(art.w * 660) / 960}" filter="url(#soft)"/>
  <g transform="translate(116 190)">
    <rect width="86" height="30" rx="15" fill="none" stroke="#fff" stroke-width="2.2"/>
    <text x="14" y="21.4" font-size="18">GO</text>
    <path d="M49 15 H71 M63.5 7.8 L71 15 L63.5 22.2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`,
});

module.exports = [
  tile('wingo', 'Win Go', 'wingo', { x: 20, y: 52, w: 178 }),
  tile('k3', 'K3', 'k3-lottery', { x: 15, y: 50, w: 186 }),
  tile('fived', '5D', 'five-d-lottery', { x: 18, y: 52, w: 182 }),
];
