import { fetchRound } from '../../api/backend';
import { apiFetch } from '../../api/client';
import type { Bet, CashedOut, Config, HistoryEntry, Jackpot, MyBet, PublicBet, RoundView } from './types';

/** What the server offers under the path of a crash game: the same for all of them, with a few extras for some. */
export const crashApi = (path: string) => {
  const post = <T>(rest: string, body: object) => apiFetch<T>(`${path}${rest}`, { method: 'POST', body: JSON.stringify(body) });
  return {
    config: () => apiFetch<Config>(`${path}/config`),
    current: () => fetchRound<RoundView>(`${path}/current`),
    history: (limit = 30) => apiFetch<HistoryEntry[]>(`${path}/history?limit=${limit}`),
    bet: (amount: number, autoCashoutAt?: number, autoHalfAt?: number) => post<Bet>('/bet', { amount, autoCashoutAt, autoHalfAt }),
    /** The whole bet, or with `half` half the stake, while the rest rides on (once a bet). */
    cashOut: (betId: string, half?: boolean) => post<CashedOut>('/cashout', half ? { betId, half } : { betId }),
    myBets: () => apiFetch<MyBet[]>(`${path}/my-bets`),
    roundBets: (periodNumber: string, limit = 100) => apiFetch<PublicBet[]>(`${path}/round-bets?periodNumber=${encodeURIComponent(periodNumber)}&limit=${limit}`),
    jackpot: () => apiFetch<Jackpot>(`${path}/jackpot`),
    /** Fires the bet's nitro at the live multiplier. */
    nitro: (betId: string) => post<{ nitroAt: number }>('/nitro', { betId }),
    nitroStatus: (betId: string) => apiFetch<{ nitroAt: number | null; blown: boolean; blownAt: number | null }>(`${path}/nitro-status?betId=${encodeURIComponent(betId)}`),
  };
};
export type CrashApi = ReturnType<typeof crashApi>;
