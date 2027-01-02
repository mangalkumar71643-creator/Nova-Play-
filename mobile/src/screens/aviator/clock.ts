import { useEffect, useRef, useState } from 'react';
import { AviatorRoundView } from '../../api/backend';

// --- Live multiplier, worked out on the phone every frame ---
// The server fixes each round's timing (flyStartTime) and its growth curve
// m(t) = e^(growthRate * t); only the crash point is secret. So the number
// on screen is computed locally from the server's clock every frame instead
// of jumping from poll to poll, and the server stays the only judge of
// cash-outs and the crash (aviatorService.ts).
export const clock = { offsetMs: 0, bestRttMs: Infinity, growthRate: Math.log(2) / 5 };
// The screen runs this far behind the server: news of the crash takes a
// poll and a round trip to arrive, and the number should never climb past
// the crash point and then drop back to it. A cash-out is paid at the
// server's (slightly higher) multiplier, so the player never loses by it.
const DISPLAY_LAG_MS = 450;
// The number only runs this far past the server's last word that the plane
// is still flying. If replies stop coming (weak network, app paused), it
// holds there instead of climbing on and on to a figure the round never
// reached, and goes on as soon as the server answers again.
const MAX_AHEAD_OF_SERVER_MS = 700;
const lastFlying = { periodNumber: '', serverMs: 0 };

export function serverNow() {
  return Date.now() + clock.offsetMs;
}

/** Learns the server clock from a reply: its time plus half the round trip, trusting the quickest replies most. */
export function noteServerTime(serverTime: string | undefined, sentAt: number, receivedAt: number) {
  if (!serverTime) return;
  const rtt = receivedAt - sentAt;
  // Slowly forget the best round trip so a changed network is followed.
  clock.bestRttMs += 2;
  if (rtt > clock.bestRttMs * 1.5 + 30) return;
  clock.bestRttMs = Math.min(clock.bestRttMs, rtt);
  clock.offsetMs = Date.parse(serverTime) + rtt / 2 - receivedAt;
}

/** The server said that this round's plane is still in the air. */
export function noteFlying(view: AviatorRoundView) {
  const at = view.serverTime ? Date.parse(view.serverTime) : serverNow();
  if (lastFlying.periodNumber !== view.periodNumber || at > lastFlying.serverMs) {
    lastFlying.periodNumber = view.periodNumber;
    lastFlying.serverMs = at;
  }
}

/** How long the plane has been flying on this screen, in ms (below 0: it is about to take off). */
export const shownFlightMs = (r: AviatorRoundView) => serverNow() - DISPLAY_LAG_MS - Date.parse(r.flyStartTime);

/** What the round's multiplier reads right now: 1.00x before takeoff, the crash point once crashed. */
export function displayMultiplier(r: AviatorRoundView | null): number {
  if (!r) return 1;
  if (r.phase === 'CRASHED') return r.crashMultiplier ?? r.multiplier;
  // Only once the server says it took off: a round can crash at 1.00x, right at take-off.
  if (r.phase !== 'FLYING') return 1;
  let shownAt = serverNow() - DISPLAY_LAG_MS;
  if (lastFlying.periodNumber === r.periodNumber) shownAt = Math.min(shownAt, lastFlying.serverMs + MAX_AHEAD_OF_SERVER_MS);
  const flyMs = shownAt - Date.parse(r.flyStartTime);
  if (flyMs <= 0) return 1;
  // Floored like the server's own values, so the screen never reads above them.
  return Math.floor(Math.exp((clock.growthRate * flyMs) / 1000) * 100) / 100;
}

/** The live multiplier, re-rendering the caller only when its two-decimal value changes. */
export function useLiveMultiplier(round: AviatorRoundView | null): number {
  const roundRef = useRef(round);
  roundRef.current = round;
  const [value, setValue] = useState(() => displayMultiplier(round));
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const v = displayMultiplier(roundRef.current);
      setValue((prev) => (prev === v ? prev : v));
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return value;
}
