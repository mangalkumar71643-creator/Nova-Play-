/* Figures and times as the premium games write them. */

/** 1,23,456.50 */
export const sum = (n: number | string) => Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** ₹1,23,456.50 */
export const rupees = (n: number | string) => `₹${sum(n)}`;
/** ₹500, ₹12.50: whole rupees without their ".00" */
export const short = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
/** 2.00x */
export const times = (x: number | string) => `${sum(x)}x`;
/** 2x, 1.5x, 1,000x */
export const plainTimes = (x: number) => `${x.toLocaleString('en-IN', { maximumFractionDigits: 2 })}x`;

/** About how wide a short line of figures is, in heights of its letters. */
export function widthOf(text: string): number {
  let em = 0;
  for (const c of text) em += c === '.' || c === ',' ? 0.31 : 0.72;
  return em;
}
/** The size at which a short line of figures fits into its room; the website has no "shrink to fit" of its own. */
export const fitSize = (text: string, room: number, size: number) => Math.min(size, Math.floor((room / widthOf(text)) * 2) / 2);

const two = (n: number) => String(n).padStart(2, '0');
/** 02.01.27 */
export const dayOf = (iso: string) => {
  const d = new Date(iso);
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${two(d.getFullYear() % 100)}`;
};
/** 18:05 */
export const timeOf = (iso: string) => {
  const d = new Date(iso);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
};

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
