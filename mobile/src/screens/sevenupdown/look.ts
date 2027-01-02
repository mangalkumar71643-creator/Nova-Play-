import type { SevenUpDownArea } from '../../api/backend';

/** Colours and small number helpers of 7 Up Down. */
export const GOLD = '#FFD66B';
export const CREAM = '#FFF3D6';
export const WOOD = '#C9A77A';

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function shortAmount(n: number): string {
  if (n >= 1000) return `${round2(n / 1000)}k`;
  return String(round2(n));
}

export function totalColor(total: number): string {
  if (total === 7) return '#1F82DC';
  return total < 7 ? '#1E9E3C' : '#E0322B';
}

export const sideOf = (total: number): 'DOWN' | 'SEVEN' | 'UP' => (total === 7 ? 'SEVEN' : total < 7 ? 'DOWN' : 'UP');

export function areaWins(area: SevenUpDownArea, total: number): boolean {
  if (area === 'DOWN' || area === 'UP' || area === 'SEVEN') return sideOf(total) === area;
  return total === Number(area.slice(1));
}
