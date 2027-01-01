import React, { forwardRef, memo, useCallback, useImperativeHandle, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Image, StyleSheet, View } from 'react-native';
import { Mover, useClocks } from '../../components/motion/Motion';
import type { Clocks, Track } from '../../components/motion/types';
import { RUN } from './timing';
import { CAMERA, CATCH, FILMS, GOAL, HIGH, NETS, type Film } from './penaltyParts';

/**
 * The stadium of Penalty Hero: a striker who runs up and shoots, a keeper who dives, a ball that flies, and a net that gives.
 * Both men are films: sheets of pictures of a 3D figure (scripts/art/penalty), of which a window shows one at a time. All of it runs on
 * clocks (see motion/types.ts), so no JavaScript runs while they move. Lengths are metres in the stadium; `seen` turns them into pixels.
 */
export const SCENE_HIGH = HIGH;
export const GOAL_BOX = GOAL;

/** Seconds: the boot meets the ball (in the striker's film), the ball reaches the goal and the net (after the kick). */
const KICK = RUN.kick / 1000;
const STRIDE = RUN.stride / 1000;
const AT_GOAL = 0.5;
const AT_NET = 0.56;
const BALL_TIME = 1.7;
const SPOT = 11;
/** The ball is drawn larger than life, so that it can be followed on a phone. */
const BALL_R = 0.17;
const STADIUM = require('../../../assets/penalty/stadium.webp');
const BALL = require('../../../assets/penalty/ball.webp');
const SHADOW = require('../../../assets/penalty/shadow.webp');

type Place = [x: number, y: number, z: number];
const near = (y: number) => CAMERA.lens / (y + CAMERA.far);
const seen = ([x, y, z]: Place, S: number) => ({ x: (0.5 + near(y) * x) * S, y: (CAMERA.horizon + near(y) * (CAMERA.up - z)) * S });
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const wait = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));

// ---- tables that jump from picture to picture ----
const SNAP = 0.000001; // so short that no frame ever falls between two pictures
/** The moments of a table that keeps each value until the next one comes. */
function jumps(at: readonly number[], end: number): number[] {
  const out = [at[0]];
  for (let i = 1; i < at.length; i++) out.push(at[i] - SNAP, at[i]);
  out.push(Math.max(end, at[at.length - 1] + SNAP));
  return out;
}
function which(at: readonly number[], v: number): number {
  let i = at.length - 1;
  while (i > 0 && at[i] > v + SNAP / 4) i--;
  return i;
}

/** A film of one of the men. It is seen while the clock `show` stands at 1 (at 0 for the films of waiting, which are seen first). */
const Play = memo(function Play({ clocks, film, clock, end, show, first, S }: { clocks: Clocks; film: Film; clock: string; end: number; show: string; first?: boolean; S: number }) {
  const w = film.w * S;
  const h = film.h * S;
  const made = useMemo(() => {
    const at = jumps(film.at, end);
    const pic = (v: number) => which(film.at, v);
    const wide = (v: number) => mix(1.9, 0.95, Math.min(1, film.up[pic(v)] / 0.85));
    return {
      seen: [{ clock: show, at: [0, 1], opacity: (v: number) => (first ? 1 - v : v) }] as Track[],
      place: [{ clock, at, x: (v: number) => film.x[pic(v)] * S, y: (v: number) => film.y[pic(v)] * S }] as Track[],
      sheet: [{ clock, at, x: (v: number) => -(pic(v) % film.cols) * w, y: (v: number) => -Math.floor(pic(v) / film.cols) * h }] as Track[],
      shade: [{ clock, at, x: (v: number) => film.foot[pic(v)][0] * S, y: (v: number) => film.foot[pic(v)][1] * S, scaleX: wide }] as Track[],
    };
  }, [film, clock, end, show, first, S, w, h]);
  const m = (film.foot[0][1] - CAMERA.horizon) / CAMERA.up; // a metre at his feet, in widths of the picture
  const sw = m * S * 1.15;
  const sh = sw * 0.24;
  return (
    <Mover clocks={clocks} tracks={made.seen} box={{ left: 0, top: 0, width: S, height: S * HIGH }}>
      <Mover clocks={clocks} tracks={made.shade} box={{ left: -sw / 2, top: -sh / 2, width: sw, height: sh }}>
        <Image source={SHADOW} style={{ width: sw, height: sh, opacity: 0.75 }} resizeMode="stretch" fadeDuration={0} />
      </Mover>
      <Mover clocks={clocks} tracks={made.place} box={{ left: 0, top: 0, width: w, height: h }}>
        <View style={{ width: w, height: h, overflow: 'hidden' }}>
          <Mover clocks={clocks} tracks={made.sheet} box={{ left: 0, top: 0, width: w * film.cols, height: h * film.rows }}>
            <Image source={film.img} style={{ width: w * film.cols, height: h * film.rows }} resizeMode="stretch" fadeDuration={0} />
          </Mover>
        </View>
      </Mover>
    </Mover>
  );
});

// ---- the ball ----
export interface Shot {
  zone: number;
  dive: number;
  saved: boolean;
}
const REST: Place = [0, -SPOT, BALL_R];

/** Where the ball is `t` seconds after the kick. */
function path(shot: Shot | null): (t: number) => Place {
  if (!shot) return () => REST;
  const col = (shot.zone % 3) - 1;
  const top = shot.zone < 3;
  const held = shot.saved && col === 0;
  const table = top ? CATCH.high : CATCH.low;
  const goal: Place = held ? [table[0][1], table[0][2], table[0][3]] : [col * 2.44, shot.saved ? -0.3 : 0, top ? 1.95 : 0.62];
  const loft = top ? 0.3 : 0.16;
  const bend = col ? -col * 0.3 : 0.18;
  const net: Place = [goal[0] + (goal[0] - bend * 3) * 0.05, 1.15, goal[2] * 0.99];
  return (t) => {
    if (t <= AT_GOAL) {
      const u = Math.max(0, t / AT_GOAL);
      const arc = 4 * u * (1 - u);
      return [goal[0] * u + bend * arc, mix(-SPOT, goal[1], u), mix(BALL_R, goal[2], u) + loft * arc];
    }
    const s = t - AT_GOAL;
    if (held) {
      let i = 1;
      while (i < table.length - 1 && table[i][0] < t) i++;
      const k = Math.min(1, (t - table[i - 1][0]) / (table[i][0] - table[i - 1][0]));
      return [mix(table[i - 1][1], table[i][1], k), mix(table[i - 1][2], table[i][2], k), mix(table[i - 1][3], table[i][3], k)];
    }
    if (shot.saved) {
      // pushed round the post
      const z = goal[2] + (top ? 1.6 : 2.6) * s - 4.9 * s * s;
      return [goal[0] + col * 5.2 * s, goal[1] - 2.6 * s, Math.max(BALL_R, z)];
    }
    if (t <= AT_NET) {
      const u = s / (AT_NET - AT_GOAL);
      return [mix(goal[0], net[0], u), mix(goal[1], net[1], u), mix(goal[2], net[2], u)];
    }
    // the net stops it; it drops, hops once and lies still
    const f = t - AT_NET;
    const down = Math.sqrt((net[2] - BALL_R) / 4.9);
    const hop = f - down;
    const v = 2.1;
    const z = hop < 0 ? net[2] - 4.9 * f * f : Math.max(BALL_R, BALL_R + v * hop - 4.9 * hop * hop);
    return [net[0], net[1] - 0.28 * Math.min(1, f / 0.7) + 0.12 * Math.exp(-f * 9), z];
  };
}

const MOMENTS = Array.from({ length: 69 }, (_, i) => +(i * 0.025).toFixed(3));
const TURNS = 5.2;

/** The ball (or a trace of it, `late` seconds behind), seen from `from` to `until`. */
function Flying({ clocks, go, S, from = 0, until = 9, late = 0, strong = 1 }: { clocks: Clocks; go: (t: number) => Place; S: number; from?: number; until?: number; late?: number; strong?: number }) {
  const size = near(-SPOT) * 2.1 * BALL_R * S;
  const made = useMemo(() => {
    const p = (v: number) => go(Math.max(0, v - late));
    const at = [...new Set([...MOMENTS, from, from + SNAP, until, until + SNAP, AT_GOAL, AT_NET].filter((v) => v >= 0 && v <= BALL_TIME))].sort((a, b) => a - b);
    const shows = (v: number) => (v >= from - SNAP / 2 && v <= until + SNAP / 2 && (from === 0 || v > from + SNAP / 2) ? strong : 0);
    const turns = Array.from({ length: 16 * 4 }, (_, i) => +((i * AT_GOAL * 1.3) / 64).toFixed(4)); // it spins, then lies still
    const face = (v: number) => Math.round((which(turns, v) / 64) * 16 * TURNS) % 16;
    return {
      place: [{ clock: 'ball', at, x: (v: number) => seen(p(v), S).x, y: (v: number) => seen(p(v), S).y, scale: (v: number) => near(p(v)[1]) / near(-SPOT), opacity: shows }] as Track[],
      face: [{ clock: 'ball', at: jumps(turns, BALL_TIME), x: (v: number) => -(face(v) % 4) * size, y: (v: number) => -Math.floor(face(v) / 4) * size }] as Track[],
    };
  }, [go, S, from, until, late, strong, size]);
  return (
    <Mover clocks={clocks} tracks={made.place} box={{ left: -size / 2, top: -size / 2, width: size, height: size }}>
      <View style={{ width: size, height: size, overflow: 'hidden' }}>
        <Mover clocks={clocks} tracks={made.face} box={{ left: 0, top: 0, width: size * 4, height: size * 4 }}>
          <Image source={BALL} style={{ width: size * 4, height: size * 4 }} resizeMode="stretch" fadeDuration={0} />
        </Mover>
      </View>
    </Mover>
  );
}

function BallShade({ clocks, go, S }: { clocks: Clocks; go: (t: number) => Place; S: number }) {
  const w = near(-SPOT) * 0.62 * S;
  const tracks = useMemo<Track[]>(() => {
    const spot = (v: number) => seen([go(v)[0], go(v)[1], 0], S);
    return [{ clock: 'ball', at: MOMENTS, x: (v) => spot(v).x, y: (v) => spot(v).y, scale: (v) => near(go(v)[1]) / near(-SPOT), opacity: (v) => Math.max(0.12, 0.85 - go(v)[2] * 0.4) }];
  }, [go, S]);
  return (
    <Mover clocks={clocks} tracks={tracks} box={{ left: -w / 2, top: -w * 0.13, width: w, height: w * 0.26 }}>
      <Image source={SHADOW} style={{ width: w, height: w * 0.26 }} resizeMode="stretch" fadeDuration={0} />
    </Mover>
  );
}

// ---- the net ----
const NET_AT = [0, 0.03, 0.15, 0.25, 0.34, 0.43, 0.52];
const NET_PIC = [0, 1, 2, 0, 2, 0, -1];
function Net({ clocks, zone, S }: { clocks: Clocks; zone: number; S: number }) {
  const [x, y, bw, bh] = NETS[zone].box;
  const w = bw * S;
  const h = bh * S;
  const made = useMemo(() => {
    const at = jumps(NET_AT, 0.6);
    const pic = (v: number) => NET_PIC[which(NET_AT, v)];
    return {
      seen: [{ clock: 'net', at, opacity: (v: number) => (v <= 0 || pic(v) < 0 ? 0 : 1) }] as Track[],
      sheet: [{ clock: 'net', at, x: (v: number) => -Math.max(0, pic(v)) * w }] as Track[],
    };
  }, [w]);
  return (
    <Mover clocks={clocks} tracks={made.seen} box={{ left: x * S, top: y * S, width: w, height: h }}>
      <View style={{ width: w, height: h, overflow: 'hidden' }}>
        <Mover clocks={clocks} tracks={made.sheet} box={{ left: 0, top: 0, width: w * 3, height: h }}>
          <Image source={NETS[zone].img} style={{ width: w * 3, height: h }} resizeMode="stretch" fadeDuration={0} />
        </Mover>
      </View>
    </Mover>
  );
}

// ---- all together ----
const ROUNDS = { idle: 1200, breath: 2400 };
const DIVES = ['high', 'low', 'mid-high', 'mid-low'] as const;
type Dive = (typeof DIVES)[number];
const diveTo = (zone: number): Dive => (zone % 3 === 1 ? (zone < 3 ? 'mid-high' : 'mid-low') : zone < 3 ? 'high' : 'low');
const lengthOf = (f: Film) => f.at[f.at.length - 1];
const SIDE: Track[] = [{ clock: 'side', at: [0, 1], scaleX: (v) => 1 - 2 * v }];
const FRESH: Track[] = [{ clock: 'fresh', at: [0, 1], opacity: (v) => 1 - v }];

export interface SceneHandle {
  /** The striker runs up, and slows down before the kick while `known` says that the server has not answered. Done when his boot meets the ball. */
  runUp(known: () => boolean): Promise<void>;
  /** What will become of this kick. Done when everything lies ready for it. */
  prepare(shot: Shot): Promise<void>;
  /** The ball flies and the keeper dives. Done when the net has given, or the keeper lies on the ground. */
  fly(inTheNet: () => void): Promise<void>;
  /** Everybody back to his place. */
  reset(): Promise<void>;
}

interface Props {
  S: number;
  /** Lies between the net and the players. */
  behind?: React.ReactNode;
  /** Lies over the keeper and under the striker. */
  children?: React.ReactNode;
}

export const PenaltyScene = memo(
  forwardRef<SceneHandle, Props>(function PenaltyScene({ S, behind, children }, ref) {
    const clocks = useClocks(ROUNDS);
    const [shot, setShot] = useState<Shot | null>(null);
    const plan = React.useRef<Shot | null>(null);
    const gone = React.useRef(false);
    const turns = React.useRef(0);
    const go = useMemo(() => path(shot), [shot]);

    useFocusEffect(
      useCallback(() => {
        clocks.start();
        return () => clocks.stop();
      }, [clocks]),
    );

    useImperativeHandle(
      ref,
      () => ({
        async runUp(known) {
          gone.current = true;
          const turn = ++turns.current;
          clocks.run('kick', 0, STRIDE, STRIDE * 1000);
          clocks.level('see-kick', 1, 0);
          clocks.level('off-striker', 1, 0);
          await wait(STRIDE);
          if (turn !== turns.current) return;
          const ms = (KICK - STRIDE) * 1000 * (known() ? 1 : RUN.slow);
          clocks.run('kick', STRIDE, KICK, ms);
          await wait(ms / 1000);
        },
        async prepare(s) {
          plan.current = s;
          setShot(s);
          await wait(0.06);
        },
        async fly(inTheNet) {
          const s = plan.current;
          if (!s) return;
          const kick = FILMS['striker-kick'];
          const dive = diveTo(s.dive);
          const long = lengthOf(FILMS[`keeper-${dive}`]);
          clocks.level('side', s.dive % 3 === 0 ? 1 : 0, 0);
          clocks.run('kick', KICK, lengthOf(kick), (lengthOf(kick) - KICK) * 1000);
          clocks.run('ball', 0, BALL_TIME, BALL_TIME * 1000);
          clocks.run(dive, 0, long, long * 1000);
          clocks.level(`see-${dive}`, 1, 0);
          clocks.level('off-keeper', 1, 0);
          if (s.saved) {
            await wait(long);
            return;
          }
          await wait(AT_NET);
          clocks.run('net', 0.001, 0.6, 599);
          inTheNet();
          // (his own film is over a moment later; then he cheers)
          setTimeout(
            () => {
              if (plan.current !== s) return;
              const cheer = lengthOf(FILMS['striker-cheer']);
              clocks.run('cheer', 0, cheer, cheer * 1000);
              clocks.level('see-cheer', 1, 0);
              clocks.level('see-kick', 0, 0);
            },
            Math.max(0, lengthOf(kick) - KICK - AT_NET) * 1000,
          );
          await wait(0.42);
        },
        async reset() {
          turns.current++;
          if (!gone.current) return;
          gone.current = false;
          plan.current = null;
          for (const d of DIVES) clocks.level(`see-${d}`, 0, 260);
          clocks.level('see-kick', 0, 260);
          clocks.level('see-cheer', 0, 260);
          clocks.level('off-keeper', 0, 260);
          clocks.level('off-striker', 0, 260);
          clocks.level('ball', 0, 0);
          clocks.level('net', 0, 0);
          clocks.run('fresh', 1, 0, 260);
          setShot(null);
          await wait(0.28);
        },
      }),
      [clocks],
    );

    const all = { left: 0, top: 0, width: S, height: S * HIGH };
    const goal = shot && !shot.saved;
    return (
      <View style={{ position: 'absolute', ...all }}>
        <Image source={STADIUM} style={{ position: 'absolute', ...all }} resizeMode="stretch" fadeDuration={0} />
        {NETS.map((n, i) =>
          shot?.zone === i && goal ? (
            <Net key={i} clocks={clocks} zone={i} S={S} />
          ) : (
            <Image key={`n${i}`} source={n.img} style={[styles.ready, { width: n.box[2] * 3 * S, height: n.box[3] * S }]} fadeDuration={0} />
          ),
        )}
        {behind}
        <Mover clocks={clocks} tracks={FRESH} box={all}>
          <BallShade clocks={clocks} go={go} S={S} />
          {goal && <Flying clocks={clocks} go={go} S={S} from={AT_GOAL} />}
        </Mover>
        <Play clocks={clocks} film={FILMS['keeper-ready']} clock="idle" end={1} show="off-keeper" first S={S} />
        <Mover clocks={clocks} tracks={SIDE} box={all}>
          {DIVES.map((d) => (
            <Play key={d} clocks={clocks} film={FILMS[`keeper-${d}`]} clock={d} end={lengthOf(FILMS[`keeper-${d}`])} show={`see-${d}`} S={S} />
          ))}
        </Mover>
        {shot && (
          <>
            <Flying clocks={clocks} go={go} S={S} from={0.05} until={AT_GOAL - 0.03} late={0.045} strong={0.16} />
            <Flying clocks={clocks} go={go} S={S} from={0.03} until={AT_GOAL - 0.02} late={0.022} strong={0.3} />
          </>
        )}
        <Mover clocks={clocks} tracks={FRESH} box={all}>
          <Flying clocks={clocks} go={go} S={S} until={goal ? AT_GOAL : 9} />
        </Mover>
        {children}
        <Play clocks={clocks} film={FILMS['striker-ready']} clock="breath" end={1} show="off-striker" first S={S} />
        <Play clocks={clocks} film={FILMS['striker-kick']} clock="kick" end={lengthOf(FILMS['striker-kick'])} show="see-kick" S={S} />
        <Play clocks={clocks} film={FILMS['striker-cheer']} clock="cheer" end={lengthOf(FILMS['striker-cheer'])} show="see-cheer" S={S} />
      </View>
    );
  }),
);

/** The ball by itself, for the banner. */
export const StillBall = memo(function StillBall({ size }: { size: number }) {
  return (
    <View style={{ width: size, height: size, overflow: 'hidden' }}>
      <Image source={BALL} style={{ width: size * 4, height: size * 4 }} resizeMode="stretch" fadeDuration={0} />
    </View>
  );
});

const styles = StyleSheet.create({
  // loaded (at the size it will have) and waiting, so that it is there the moment the ball hits the net
  ready: { position: 'absolute', left: 0, top: 0, opacity: 0 },
});
