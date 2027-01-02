import { useEffect, useRef, useState } from 'react';
import type { RoundView } from './types';

// The screen runs this far behind the server: news of the crash takes a poll and a round trip to arrive, and the number should never climb
// past the crash point and then drop back to it. A cash-out is paid at the server's (slightly higher) multiplier, so nobody loses by it.
const DISPLAY_LAG_MS = 450;
// The number only runs this far past the server's last word that the round still goes on. If replies stop coming (weak network, app
// paused), it holds there instead of climbing on and on to a figure the round never reached.
const MAX_AHEAD_OF_SERVER_MS = 700;

/**
 * The live multiplier, worked out on the phone every frame. The server fixes each round's timing (flyStartTime) and its curve
 * m(t) = e^(growthRate * t); only the crash point is secret. So the number is computed from the server's clock instead of jumping from
 * poll to poll, and the server stays the only judge of cash-outs and the crash.
 */
export class FlightClock {
  private offsetMs = 0;
  private bestRttMs = Infinity;
  private flying = { periodNumber: '', serverMs: 0 };
  growthRate = Math.log(2) / 5;

  now() {
    return Date.now() + this.offsetMs;
  }

  /** Learns the server's clock from a reply: its time plus half the round trip, trusting the quickest replies most. */
  noteServerTime(serverTime: string | undefined, sentAt: number, receivedAt: number) {
    if (!serverTime) return;
    const rtt = receivedAt - sentAt;
    // Slowly forget the best round trip so a changed network is followed.
    this.bestRttMs += 2;
    if (rtt > this.bestRttMs * 1.5 + 30) return;
    this.bestRttMs = Math.min(this.bestRttMs, rtt);
    this.offsetMs = Date.parse(serverTime) + rtt / 2 - receivedAt;
  }

  /** The server said that this round still goes on. */
  noteFlying(view: RoundView) {
    const at = view.serverTime ? Date.parse(view.serverTime) : this.now();
    if (this.flying.periodNumber !== view.periodNumber || at > this.flying.serverMs) this.flying = { periodNumber: view.periodNumber, serverMs: at };
  }

  /** How long the round has been going on this screen, in ms (below 0: it is about to start). */
  shownMs(r: RoundView) {
    return this.now() - DISPLAY_LAG_MS - Date.parse(r.flyStartTime);
  }

  /** What the multiplier reads right now: 1.00x before the start, the crash point once crashed. */
  multiplier(r: RoundView | null): number {
    if (!r) return 1;
    if (r.phase === 'CRASHED') return r.crashMultiplier ?? r.multiplier;
    // Only once the server says it has started: a round can crash at 1.00x, right at the start.
    if (r.phase !== 'FLYING') return 1;
    let shownAt = this.now() - DISPLAY_LAG_MS;
    if (this.flying.periodNumber === r.periodNumber) shownAt = Math.min(shownAt, this.flying.serverMs + MAX_AHEAD_OF_SERVER_MS);
    const ms = shownAt - Date.parse(r.flyStartTime);
    if (ms <= 0) return 1;
    // Floored like the server's own values, so the screen never reads above them.
    return Math.floor(Math.exp((this.growthRate * ms) / 1000) * 100) / 100;
  }
}

/** A bet's own multiplier: from the moment its nitro was fired it grows twice as fast (Night Racer). */
export const ownTimes = (m: number, nitroAt?: number) => (nitroAt === undefined ? m : Math.round(nitroAt * (m / nitroAt) ** 2 * 100) / 100);

/** Something read from the clock every frame; the caller is drawn again only when it changes. */
export function useLive<T extends number | string>(read: () => T): T {
  const readRef = useRef(read);
  readRef.current = read;
  const [value, setValue] = useState(read);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      setValue(readRef.current());
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return value;
}
