/** Colours and number texts of Limbo. */
export const INK = '#EEF4FF';
export const MUTED = 'rgba(214,228,255,0.66)';
export const SKY = '#6FD0FF';
export const GOLD = '#FFD66B';
export const WIN = '#3CF091';
export const LOSE = '#FF5468';
export const EDGE = 'rgba(132,176,255,0.42)';

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const floor2 = (n: number) => Math.floor(n * 100 + 1e-9) / 100;
export const money = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtX = (v: number) => (v >= 10000 ? Math.floor(v).toLocaleString('en-IN') : v.toFixed(2));
