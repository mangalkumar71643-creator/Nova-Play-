// Shared by the "every game" slides: a slide for the HOME SLIDER (900 x 640, transparent, on the app's red stage) made from the game's
// own Home tile (assets/icons/<icon>.webp), three designs for each game. Same rules as hot-slides/_lib.js (transparent border, gold outer
// edges, red-brown shadows). The colours of a game's plates, rays and glow come from the main colour of its tile.
const { G, W, H, SHADOW, asset, svg, glow, spark, pill, bigText } = require('../hot-slides/_lib');
const fs = require('fs');
const path = require('path');

/** Main hue (0-1) of a tile: the commonest saturated colour, read from its pixels (a tiny PNG decoder is not needed: Python did it once, see hues.json). */
const HUES = JSON.parse(fs.readFileSync(path.join(__dirname, 'hues.json'), 'utf8'));

const hsl = (h, s, l) => {
  h = ((h % 1) + 1) % 1;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return `#${[f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
};

/** The plate colours of a game: [light, mid, deep, glow]. Deep stays well off black (the panel clears near black). */
const palette = (icon) => {
  const h = (HUES[icon] ?? { hue: 0.0 }).hue;
  return { h, light: hsl(h, 0.9, 0.62), mid: hsl(h, 0.85, 0.44), deep: hsl(h, 0.85, 0.26), glow: hsl(h, 0.95, 0.62) };
};

/** A tile (rounded square with the tile's own picture) at (cx, cy), `s` units, leaning `rot` degrees, in a gold frame. */
function tile(icon, cx, cy, s, rot = 0, id = 't') {
  const r = s * 0.17;
  const x = -s / 2;
  const f = 9;
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})">
    <g filter="url(#sShadow)">
      <g filter="url(#gBev)"><rect x="${x - f}" y="${x - f}" width="${s + f * 2}" height="${s + f * 2}" rx="${r + f}" fill="url(#gGoldD)"/></g>
      <clipPath id="${id}Clip"><rect x="${x}" y="${x}" width="${s}" height="${s}" rx="${r}"/></clipPath>
      <g clip-path="url(#${id}Clip)"><image href="${asset(`assets/icons/${icon}.webp`)}" x="${x}" y="${x}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid slice"/></g>
      <rect x="${x}" y="${x}" width="${s}" height="${s}" rx="${r}" fill="none" stroke="#FFF3B0" stroke-opacity="0.55" stroke-width="2"/>
    </g>
  </g>`;
}

/** Sun rays from (cx, cy): `n` wedges out to radius `R`, in the game's colour, fading to nothing (gradient `id` is made by rayDefs). */
function rays(cx, cy, R, n, id, rot = 0) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = rot + (i / n) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / n / 2;
    d += `M${cx} ${cy} L${(cx + Math.cos(a0) * R).toFixed(1)} ${(cy + Math.sin(a0) * R).toFixed(1)} L${(cx + Math.cos(a1) * R).toFixed(1)} ${(cy + Math.sin(a1) * R).toFixed(1)} Z `;
  }
  return `<path d="${d}" fill="url(#${id})"/>`;
}
const rayDefs = (id, cx, cy, R, color, opacity = 0.55) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${R}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="0.7" stop-color="${color}" stop-opacity="${opacity * 0.35}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

/** The plate of a game's colour as a gradient (id), for pills and ribbons. */
const plateDef = (id, p) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.light}"/><stop offset="0.5" stop-color="${p.mid}"/><stop offset="1" stop-color="${p.deep}"/></linearGradient>`;

/** Font size for a name of `len` letters that must fit in `maxW` units (Montserrat 900 capitals are about 0.74 em wide with spacing). */
const fit = (len, maxW, maxSize) => Math.min(maxSize, Math.floor(maxW / (Math.max(len, 3) * 0.76)));

/** Splits a name over up to `lines` lines at spaces, as even as it goes. */
function split(name, lines) {
  const words = name.split(' ');
  if (lines <= 1 || words.length === 1) return [name];
  let best = [name];
  let bestMax = name.length;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const m = Math.max(a.length, b.length);
    if (m < bestMax) { best = [a, b]; bestMax = m; }
  }
  return best;
}

module.exports = { W, H, SHADOW, svg, glow, spark, pill, bigText, palette, tile, rays, rayDefs, plateDef, fit, split, HUES, G };
