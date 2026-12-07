// A treasure chest of the Invitation bonus page (120 x 104 units at 2.5: 300 x 260 px, transparent). Both pictures put the chest
// in the same place, so the app writes "10 People" on the band of either one at the same spot: the band's centre is at 85/104
// of the height, 16/104 high and 94/120 of the width wide.
const I = require('./_lib');

module.exports = ({ out, open }) => ({
  width: 120,
  height: 104,
  scale: 2.5,
  out,
  quality: 80,
  svg: () => {
    let body = '';
    if (open) body += I.K.rays('cpRays', 60, 52, 70, 16, '#fff3a0', { opacity: 0.4, width: 0.5 }).body;
    body += I.chest(60, 100, 1, { open });
    const defs = I.defs() + (open ? I.K.rays('cpRays', 60, 52, 70, 16, '#fff3a0', { opacity: 0.4, width: 0.5 }).defs : '');
    return I.L.svg(120, 104, body, defs);
  },
});
