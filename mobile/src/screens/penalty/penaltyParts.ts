export interface Film { img: number; at: readonly number[]; x: readonly number[]; y: readonly number[]; w: number; h: number; cols: number; rows: number; foot: readonly (readonly number[])[]; up: readonly number[] }
export const CAMERA = { far: 24, up: 3, lens: 2.75, horizon: 0.268 };
export const HIGH = 1.02;
export const GOAL = [0.08, 0.31, 0.84, 0.3] as const;
const f = {} as Film; // stands in until pack.py has written the real tables
export const FILMS = { 'keeper-high': f, 'keeper-low': f, 'keeper-mid-high': f, 'keeper-mid-low': f, 'keeper-ready': f, 'striker-kick': f, 'striker-cheer': f, 'striker-ready': f } satisfies Record<string, Film>;
export const NETS: readonly { img: number; box: readonly number[] }[] = [];
export const CATCH = { high: [[0, 0, 0, 0]], low: [[0, 0, 0, 0]] };
