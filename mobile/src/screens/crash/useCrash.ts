import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { ApiClientError } from '../../api/client';
import { showAlert } from '../../components/AppAlert';
import { useGameState } from '../../state/GameStateContext';
import { crashApi } from './api';
import { FlightClock, ownTimes } from './clock';
import { type Config, type CrashGame, type HistoryEntry, type Jackpot, type MyBet, PANELS, type PanelBet, type PanelNo, type PanelSettings, type Riding, type RoundView } from './types';

const MIN_STAKE = 10;
const MAX_STAKE = 100_000;
/** So long after the button has turned into another one a tap does nothing: it was meant for the button that was there. */
const QUIET_MS = 800;
const START: PanelSettings = { stake: 10, autoBetOn: false, autoCashOutOn: false, cashOutAt: 2, halfOn: false, halfAt: 1.5 };
const isRiding = (b: PanelBet): b is Riding & { status: 'pending' | 'cashingOut' } => b.status === 'pending' || b.status === 'cashingOut';
export const isBusy = (b: PanelBet) => b.status === 'placing' || isRiding(b);
const messageOf = (err: unknown) => (err instanceof ApiClientError ? err.message : 'Please try again.');
const num = (v: string | null | undefined) => (v === null || v === undefined ? undefined : Number(v));

/** Something to tell under the header: a cash-out, or a few words. */
export type Note = { key: string; kind: 'win' | 'half' | 'bad' | 'info'; x: number; win: number; text?: string };

/**
 * The engine of a crash game: it follows the round, places the bets of the two panels, cashes them out, and picks up what the server has
 * paid by itself (auto cash-out). The server decides everything; this only asks and shows.
 */
export function useCrash(game: CrashGame) {
  const { refreshWallet } = useGameState();
  const api = useMemo(() => crashApi(game.path), [game.path]);
  const clock = useRef<FlightClock | null>(null);
  const flight = (clock.current ??= new FlightClock());

  const [config, setConfig] = useState<Config | null>(null);
  useEffect(() => {
    api
      .config()
      .then((c) => {
        setConfig(c);
        if (c.growthRate) flight.growthRate = c.growthRate;
      })
      .catch(() => {});
  }, [api, flight]);
  const minStake = Math.max(MIN_STAKE, config?.minStake ?? MIN_STAKE);
  const maxStake = config?.maxStake ?? MAX_STAKE;
  const minAuto = config?.minAutoCashout ?? 1.01;

  // ---------------------------------------------------------------- what the player has set
  const [sets, setSets] = useState<Record<PanelNo, PanelSettings>>({ 1: START, 2: START });
  // Read by the poll loop and by the bets themselves, so that they always use the latest values.
  const setsRef = useRef(sets);
  const change = useCallback((panel: PanelNo, next: Partial<PanelSettings>) => {
    setsRef.current = { ...setsRef.current, [panel]: { ...setsRef.current[panel], ...next } };
    setSets(setsRef.current);
  }, []);

  // ---------------------------------------------------------------- the round and the bets
  const [round, setRound] = useState<RoundView | null>(null);
  const roundRef = useRef(round);
  roundRef.current = round;
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [myBetIds, setMyBetIds] = useState<string[]>([]);
  const [bets, setBets] = useState<Record<PanelNo, PanelBet>>({ 1: { status: 'idle' }, 2: { status: 'idle' } });
  // Every change goes through here, so the ref is current at once: the poll loop decides from it whether to place a queued bet, and one
  // that was only renewed after the next render could let it place the same bet twice.
  const betsRef = useRef(bets);
  const quietUntil = useRef<Record<PanelNo, number>>({ 1: 0, 2: 0 });
  const betOf = useCallback((panel: PanelNo) => betsRef.current[panel], []);
  const setBet = useCallback((panel: PanelNo, next: PanelBet) => {
    // CASH OUT has become "Tap to bet again", or BET has become CANCEL
    if (next.status !== betsRef.current[panel].status && (next.status === 'won' || next.status === 'lost' || next.status === 'queued')) quietUntil.current[panel] = Date.now() + QUIET_MS;
    betsRef.current = { ...betsRef.current, [panel]: next };
    setBets(betsRef.current);
  }, []);
  /** Changes a bet that is in the round, if the panel still shows it. */
  const patch = useCallback(
    (panel: PanelNo, betId: string, next: Partial<Riding>) => {
      const now = betOf(panel);
      if (isRiding(now) && now.betId === betId) setBet(panel, { ...now, ...next });
    },
    [betOf, setBet],
  );

  const tell = useCallback((note: Note) => setNotes((prev) => (prev.some((n) => n.key === note.key) ? prev : [...prev.slice(-1), note])), []);
  const onNoteDone = useCallback((key: string) => setNotes((prev) => prev.filter((n) => n.key !== key)), []);

  const loadHistory = useCallback(() => {
    api
      .history()
      .then(setHistory)
      .catch(() => {});
  }, [api]);

  // ---------------------------------------------------------------- the jackpot (Sky Jet)
  const [jackpot, setJackpot] = useState<Jackpot | null>(null);
  const [jackpotWin, setJackpotWin] = useState<number | null>(null);
  /** The jackpots already shown, so that each is celebrated once; the ones from before the screen was opened never. */
  const seenJackpots = useRef<Set<string> | null>(null);
  const noteJackpots = useCallback(
    (mine: MyBet[]) => {
      if (!game.jackpot) return;
      const won = mine.filter((b) => Number(b.jackpotPayout ?? 0) > 0);
      const seen = seenJackpots.current;
      if (seen) {
        const fresh = won.filter((b) => !seen.has(b.id));
        if (fresh.length) {
          setJackpotWin(fresh.reduce((n, b) => n + Number(b.jackpotPayout), 0));
          refreshWallet().catch(() => {});
        }
      }
      seenJackpots.current = new Set([...(seen ?? []), ...won.map((b) => b.id)]);
    },
    [game.jackpot, refreshWallet],
  );
  const loadJackpot = useCallback(() => {
    if (!game.jackpot) return;
    api
      .jackpot()
      .then(setJackpot)
      .catch(() => {});
  }, [api, game.jackpot]);
  const onJackpotDone = useCallback(() => setJackpotWin(null), []);

  // ---------------------------------------------------------------- what became of a bet
  const resolve = useCallback(
    async (panel: PanelNo) => {
      const bet = betOf(panel);
      if (bet.status !== 'pending') return;
      try {
        const mine = await api.myBets();
        noteJackpots(mine);
        const match = mine.find((b) => b.id === bet.betId);
        const now = betOf(panel);
        // Only if the panel still shows this bet (not a newer one), and no cash-out of the player's own is on its way.
        if (!match || now.status !== 'pending' || now.betId !== bet.betId) return;
        if (match.status === 'WON') {
          const x = Number(match.cashoutMultiplier ?? 0);
          const all = Number(match.payout);
          setBet(panel, { status: 'won', payout: all, x, periodNumber: bet.periodNumber });
          // What a half has brought before has been told already.
          tell({ key: bet.betId, kind: 'win', x, win: Math.round((all - (now.half?.paid ?? 0)) * 100) / 100 });
          refreshWallet().catch(() => {});
        } else if (match.status === 'LOST') {
          setBet(panel, { status: 'lost', kept: Number(match.halfPayout ?? 0), blownAt: num(match.engineBlownAt), periodNumber: bet.periodNumber });
          if (Number(match.halfPayout ?? 0) > 0) refreshWallet().catch(() => {});
        }
      } catch {
        // A hiccup in the network: the next look tries again.
      }
    },
    [api, betOf, noteJackpots, refreshWallet, setBet, tell],
  );

  // Coming back to the game in the middle of a round: the bets still in it return to their panels, so they can be cashed out.
  const bringBack = useCallback(
    (mine: MyBet[], periodNumber: string) => {
      const inRound = mine.filter((b) => b.status === 'PENDING' && b.round.periodNumber === periodNumber).reverse();
      for (const b of inRound) {
        const shown = PANELS.some((p) => {
          const s = betOf(p);
          return isRiding(s) && s.betId === b.id;
        });
        const free = PANELS.find((p) => betOf(p).status === 'idle');
        if (shown || !free) continue;
        const half = num(b.halfCashoutMultiplier);
        setBet(free, {
          status: 'pending',
          betId: b.id,
          amount: Number(b.amount),
          periodNumber,
          autoCashoutAt: num(b.autoCashoutAt),
          autoHalfAt: num(b.autoHalfAt),
          half: half === undefined ? undefined : { at: half, paid: Number(b.halfPayout ?? 0) },
          nitroAt: num(b.nitroAt),
        });
      }
    },
    [betOf, setBet],
  );

  // ---------------------------------------------------------------- the bets
  // Takes the round explicitly: the auto bet in the poll loop hands in the one just fetched, as the state of the screen is a moment behind.
  const place = useCallback(
    async (panel: PanelNo, view: RoundView) => {
      const set = setsRef.current[panel];
      const auto = set.autoCashOutOn ? set.cashOutAt : undefined;
      const autoHalf = game.half?.auto && set.halfOn ? set.halfAt : undefined;
      if (auto !== undefined && autoHalf !== undefined && autoHalf >= auto) {
        setBet(panel, { status: 'idle' });
        tell({ key: `half-${view.periodNumber}-${panel}`, kind: 'bad', x: 0, win: 0, text: 'Auto ½ must be below the auto cash-out.' });
        return;
      }
      setBet(panel, { status: 'placing' });
      try {
        const bet = await api.bet(set.stake, auto, autoHalf);
        setMyBetIds((prev) => [...prev, bet.id]);
        setBet(panel, { status: 'pending', betId: bet.id, amount: Number(bet.amount), periodNumber: view.periodNumber, autoCashoutAt: auto, autoHalfAt: autoHalf });
        refreshWallet().catch(() => {});
      } catch (err) {
        const message = messageOf(err);
        // Missed the window by a hair (the screen is a poll behind): the bet goes into the next round instead of being dropped.
        if (/closed/i.test(message)) {
          setBet(panel, { status: 'queued' });
          return;
        }
        setBet(panel, { status: 'idle' });
        showAlert('Bet failed', message);
      }
    },
    [api, game.half?.auto, refreshWallet, setBet, tell],
  );
  const placeRef = useRef(place);
  placeRef.current = place;

  /** The button "Bet": now, or outside the betting time in the next round. */
  const bet = useCallback(
    (panel: PanelNo) => {
      const now = betOf(panel);
      if (isBusy(now) || now.status === 'queued' || Date.now() < quietUntil.current[panel]) return; // a second tap
      Keyboard.dismiss();
      const r = roundRef.current;
      if (r && r.phase === 'BETTING' && !('periodNumber' in now && now.periodNumber === r.periodNumber)) placeRef.current(panel, r);
      else setBet(panel, { status: 'queued' });
    },
    [betOf, setBet],
  );
  const cancel = useCallback(
    (panel: PanelNo) => {
      if (betOf(panel).status === 'queued' && Date.now() >= quietUntil.current[panel]) setBet(panel, { status: 'idle' });
    },
    [betOf, setBet],
  );

  /** The cash-out did not go through: the crash, or the bet's own auto cash-out, was a moment faster, or the network failed. */
  const refused = useCallback(
    (panel: PanelNo, betId: string, message: string) => {
      const blown = /blown at ([\d.]+)x/i.exec(message);
      const now = betOf(panel);
      if (blown && isRiding(now) && now.betId === betId) {
        setBet(panel, { status: 'lost', kept: 0, blownAt: Number(blown[1]), periodNumber: now.periodNumber });
        tell({ key: `blown-${betId}`, kind: 'bad', x: 0, win: 0, text: `Engine blown at ${blown[1]}x!` });
        return;
      }
      if (/already|too late/i.test(message)) {
        if (/too late/i.test(message)) tell({ key: `late-${betId}`, kind: 'bad', x: 0, win: 0, text: message });
        resolve(panel);
        return;
      }
      showAlert('Cash out failed', message);
    },
    [betOf, resolve, setBet, tell],
  );

  const cashOut = useCallback(
    async (panel: PanelNo) => {
      const now = betOf(panel);
      if (now.status !== 'pending') return;
      const { betId } = now;
      setBet(panel, { ...now, status: 'cashingOut' });
      try {
        const paid = await api.cashOut(betId);
        const then = betOf(panel);
        // With a half taken on the way the answer holds both parts; one taken before has been paid, and told, already.
        const before = isRiding(then) && then.betId === betId && !paid.halfAt ? (then.half?.paid ?? 0) : 0;
        setBet(panel, { status: 'won', payout: Math.round((before + paid.payout) * 100) / 100, x: paid.multiplier, periodNumber: now.periodNumber });
        tell({ key: betId, kind: 'win', x: paid.multiplier, win: paid.payout });
        refreshWallet().catch(() => {});
      } catch (err) {
        const then = betOf(panel);
        if (isRiding(then) && then.betId === betId) setBet(panel, { ...then, status: 'pending' });
        refused(panel, betId, messageOf(err));
      }
    },
    [api, betOf, refreshWallet, refused, setBet, tell],
  );

  /** Takes half the stake at the live multiplier; the rest rides on (once a bet). */
  const takeHalf = useCallback(
    async (panel: PanelNo) => {
      const now = betOf(panel);
      if (now.status !== 'pending' || now.half || now.working) return;
      const { betId } = now;
      patch(panel, betId, { working: 'half' });
      try {
        const paid = await api.cashOut(betId, true);
        patch(panel, betId, { working: undefined, half: { at: paid.multiplier, paid: paid.payout } });
        if (paid.half) tell({ key: `half-${betId}`, kind: 'half', x: paid.multiplier, win: paid.payout });
        else {
          // The auto cash-out had been reached: the server has paid the whole bet.
          const then = betOf(panel);
          if (isRiding(then) && then.betId === betId) setBet(panel, { status: 'won', payout: paid.payout, x: paid.multiplier, periodNumber: now.periodNumber });
          tell({ key: betId, kind: 'win', x: paid.multiplier, win: paid.payout });
        }
        refreshWallet().catch(() => {});
      } catch (err) {
        patch(panel, betId, { working: undefined });
        refused(panel, betId, messageOf(err));
      }
    },
    [api, betOf, patch, refreshWallet, refused, setBet, tell],
  );

  /** From here on the bet's own multiplier grows twice as fast, but its engine can blow. */
  const fireNitro = useCallback(
    async (panel: PanelNo) => {
      const now = betOf(panel);
      if (now.status !== 'pending' || now.nitroAt !== undefined || now.working) return;
      const { betId } = now;
      patch(panel, betId, { working: 'nitro' });
      try {
        const { nitroAt } = await api.nitro(betId);
        patch(panel, betId, { working: undefined, nitroAt });
        tell({ key: `nitro-${betId}`, kind: 'info', x: 0, win: 0, text: `NITRO! Fired at ${nitroAt.toFixed(2)}x` });
      } catch (err) {
        patch(panel, betId, { working: undefined });
        const message = messageOf(err);
        if (/already|too late/i.test(message)) resolve(panel);
        tell({ key: `nitro-${betId}-${Date.now()}`, kind: 'bad', x: 0, win: 0, text: message });
      }
    },
    [api, betOf, patch, resolve, tell],
  );

  // ---------------------------------------------------------------- the poll loop
  useEffect(() => {
    let mounted = true;
    let period: string | null = null;
    let phase: RoundView['phase'] | null = null;

    const poll = async () => {
      try {
        const sentAt = Date.now();
        const view = await api.current();
        if (!mounted) return;
        flight.noteServerTime(view.serverTime, sentAt, Date.now());
        if (view.phase === 'FLYING') flight.noteFlying(view);
        // The screen is drawn again only when the round really changes (new round, start, crash, jackpot); the multiplier ticks by itself.
        setRound((prev) =>
          prev && prev.periodNumber === view.periodNumber && prev.phase === view.phase && prev.crashMultiplier === view.crashMultiplier && prev.jackpot === view.jackpot ? prev : view,
        );

        if (period === null) {
          api
            .myBets()
            .then((mine) => {
              if (!mounted) return;
              noteJackpots(mine);
              setMyBetIds((prev) => [...new Set([...prev, ...mine.map((b) => b.id)])]);
              bringBack(mine, view.periodNumber);
            })
            .catch(() => {});
        }

        const newRound = period !== null && period !== view.periodNumber;
        if (newRound) {
          // A new round: finished results leave the panels, and so does a bet of an earlier round; one queued for this round, or already
          // placed on it, stays.
          let played = false;
          for (const panel of PANELS) {
            const b = betOf(panel);
            played ||= 'periodNumber' in b;
            if (b.status === 'won' || b.status === 'lost' || (isRiding(b) && b.periodNumber !== view.periodNumber)) setBet(panel, { status: 'idle' });
          }
          loadHistory();
          loadJackpot();
          // The jackpot is drawn after each round, for every bet that was in it.
          if (played && game.jackpot)
            api
              .myBets()
              .then((mine) => mounted && noteJackpots(mine))
              .catch(() => {});
        }
        const first = phase !== view.phase || newRound;
        period = view.periodNumber;
        phase = view.phase;

        // Betting is open: queued bets go in, and once a round the auto bets.
        if (view.phase === 'BETTING') {
          for (const panel of PANELS) {
            const status = betOf(panel).status;
            if (status === 'queued' || (newRound && setsRef.current[panel].autoBetOn && status === 'idle')) placeRef.current(panel, view);
          }
        }

        if (view.phase === 'CRASHED') {
          PANELS.forEach(resolve);
          // The result stands in the row at once; the history of the next round brings it with its seed.
          const x = view.crashMultiplier;
          if (first && x !== null)
            setHistory((prev) =>
              prev.some((h) => h.periodNumber === view.periodNumber)
                ? prev
                : [{ periodNumber: view.periodNumber, bettingStartTime: view.bettingStartTime, crashMultiplier: x, serverSeed: '', serverSeedHash: view.serverSeedHash }, ...prev],
            );
        }
      } catch {
        // A hiccup in the network: the next look tries again.
      }
    };

    loadHistory();
    loadJackpot();
    // One after the other, so a slow answer never piles up requests behind it; quicker in the flight, so the crash shows when it happens.
    let timer: ReturnType<typeof setTimeout> | null = null;
    const loop = async () => {
      await poll();
      if (mounted) timer = setTimeout(loop, phase === 'FLYING' ? 200 : 300);
    };
    loop();
    return () => {
      mounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [api, betOf, bringBack, flight, game.jackpot, loadHistory, loadJackpot, noteJackpots, resolve, setBet]);

  // The server pays an auto cash-out by itself the moment the round passes the target, and exactly the target; once the number on the
  // screen gets there too, the panel picks that up at once instead of waiting for the crash. Cashing out from here instead could land a
  // hair before the target and pay a little less. The automatic half is asked for here; past its target the server pays the target.
  const triedAt = useRef<Record<string, number>>({});
  useEffect(() => {
    const again = (key: string) => {
      if (Date.now() - (triedAt.current[key] ?? 0) < 500) return false;
      triedAt.current[key] = Date.now();
      return true;
    };
    const id = setInterval(() => {
      const r = roundRef.current;
      if (!r || r.phase !== 'FLYING') return;
      const m = flight.multiplier(r);
      for (const panel of PANELS) {
        const b = betOf(panel);
        if (b.status !== 'pending' || b.periodNumber !== r.periodNumber) continue;
        if (b.autoCashoutAt && ownTimes(m, b.nitroAt) >= b.autoCashoutAt) {
          if (again(b.betId)) resolve(panel);
        } else if (b.autoHalfAt && !b.half && m >= b.autoHalfAt && again(`half-${b.betId}`)) takeHalf(panel);
      }
    }, 100);
    return () => clearInterval(id);
  }, [betOf, flight, resolve, takeHalf]);

  // While a bet runs on nitro: has its engine blown?
  const onNitro = game.nitro ? PANELS.filter((p) => bets[p].status === 'pending' && (bets[p] as Riding).nitroAt !== undefined) : [];
  const nitroKey = round?.phase === 'FLYING' ? onNitro.join() : '';
  useEffect(() => {
    if (!nitroKey) return;
    let on = true;
    const id = setInterval(() => {
      for (const panel of PANELS) {
        const b = betOf(panel);
        if (b.status !== 'pending' || b.nitroAt === undefined) continue;
        api
          .nitroStatus(b.betId)
          .then((s) => on && s.blown && s.blownAt !== null && refused(panel, b.betId, `Engine blown at ${s.blownAt.toFixed(2)}x`))
          .catch(() => {});
      }
    }, 400);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, [api, betOf, nitroKey, refused]);

  return {
    api,
    clock: flight,
    config,
    minStake,
    maxStake,
    minAuto,
    sets,
    change,
    round,
    history,
    bets,
    myBetIds,
    notes,
    onNoteDone,
    bet,
    cancel,
    cashOut,
    takeHalf,
    fireNitro,
    nitroOn: nitroKey !== '',
    jackpot,
    jackpotWin,
    onJackpotDone,
  };
}
export type Crash = ReturnType<typeof useCrash>;
