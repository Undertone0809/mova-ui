"use client";

import * as React from "react";
import { X } from "lucide-react";

/* --- Internal helper: number-roll --- */
/* ─────────────────────────────────────────────────────────
 * NUMBER ROLL: numbers that change like an odometer
 *
 *   rolling   each digit is a column that rolls to its new
 *             value, in the direction the number moved: going
 *             up, a 9 rolls on to 0 instead of spinning back
 *   places    new places slide open from nothing; lost ones
 *             fold away
 *   format    anything Intl.NumberFormat does: currency,
 *             percent, compact ("1.2K"), decimals
 *
 * The real number is always there as text for screen readers
 * and copy and paste; the columns are only what you see.
 * ───────────────────────────────────────────────────────── */

interface NumberRollProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  value: number;
  /** Intl.NumberFormat options, e.g. { style: "currency", currency: "USD" }. */
  format?: Intl.NumberFormatOptions;
  /** Format in this locale everywhere. Without it, a server render and hydration use en-US and the visitor's locale takes over after mount. */
  locales?: string | string[];
  prefix?: string;
  suffix?: string;
  /** Start from this value and roll to `value` once mounted, e.g. 0 for stats. */
  from?: number;
  /** Roll duration in ms. */
  duration?: number;
  /** Always roll this way, e.g. "down" for a countdown's seconds, which wrap from 00 to 59. Defaults to the way the number moved. */
  direction?: "up" | "down";
}

type Column = { key: string; char: string; digit: number | null };

const __number_roll_EASE = "cubic-bezier(0.16,1,0.3,1)";
const SETS = 5; // the strip repeats 0–9 five times so a roll never runs out of digits
const MIDDLE = 20;
/** The strip as one text node, a digit a line: fifty lines, but one element to lay out instead of fifty. */
const STRIP = Array.from({ length: SETS * 10 }, (_, i) => i % 10).join("\n");

const __number_roll_reducedQuery = "(prefers-reduced-motion: reduce)";
const __number_roll_subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(__number_roll_reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const __number_roll_useReducedMotion = () =>
  React.useSyncExternalStore(__number_roll_subscribeReduced, () => window.matchMedia(__number_roll_reducedQuery).matches, () => false);

// Without `locales`, the server and the visitor's browser can format the same number differently ("$29" in Node,
// "US$29" in an en-GB browser) and hydration would fail. So the server render and the hydrating render share one
// fixed locale, and the visitor's own takes over straight after; a client-only mount uses the visitor's from the start.
const HYDRATION_LOCALE = "en-US";
const subscribeNothing = () => () => {};
const useHydrated = () =>
  React.useSyncExternalStore(subscribeNothing, () => true, () => false);

/** Digits are keyed by their place counted from the right, so the units column stays the units column. */
function columns(text: string): Column[] {
  const chars = [...text];
  const seen = new Map<string, number>();
  let place = 0;
  const out: Column[] = [];
  for (let i = chars.length - 1; i >= 0; i--) {
    const char = chars[i];
    if (/\d/.test(char)) out.push({ key: `d${place++}`, char, digit: Number(char) });
    else {
      // Symbols are keyed by how many of the same symbol sit to their right, so a comma that shifts is the same comma.
      const n = seen.get(char) ?? 0;
      seen.set(char, n + 1);
      out.push({ key: `s${char}${n}`, char, digit: null });
    }
  }
  return out.reverse();
}

// Memoised: a parent that re-renders with the same number doesn't rebuild the strips.
const Digit = React.memo(function Digit({ digit, trend, duration, reduced, rollIn }: { digit: number; trend: number; duration: number; reduced: boolean; rollIn: boolean }) {
  // Where the strip starts: a digit that arrives after the first paint rolls in from 0. The strip's position from then on
  // lives in a ref and goes straight to the element, so a roll never re-renders and React never undoes the rebase below.
  const [start] = React.useState(() => MIDDLE + (rollIn ? 0 : digit));
  const posRef = React.useRef(start);
  const stripRef = React.useRef<HTMLSpanElement>(null);

  const place = React.useCallback(
    (pos: number, animate: boolean) => {
      const strip = stripRef.current;
      if (!strip) return;
      strip.style.transition = animate ? `transform ${duration}ms ${__number_roll_EASE}` : "none";
      strip.style.transform = `translateY(${(-pos * 100) / (SETS * 10)}%)`;
    },
    [duration],
  );

  React.useLayoutEffect(() => {
    const current = posRef.current;
    const showing = ((current % 10) + 10) % 10;
    if (showing === digit) return;
    if (reduced) {
      posRef.current = MIDDLE + digit;
      place(posRef.current, false);
      return;
    }
    const up = trend > 0 || (trend === 0 && digit > showing);
    let target = up ? current + ((digit - showing + 10) % 10) : current - ((showing - digit + 10) % 10);
    // Values arriving faster than a roll (a progress percent) never let it re-centre, so before it runs off the strip,
    // jump the strip back by whole sets mid-roll (it looks identical) and roll on from there.
    if (target < 10 || target > SETS * 10 - 11) {
      const shift = Math.round((target - MIDDLE) / 10) * 10;
      const strip = stripRef.current;
      if (strip?.offsetHeight) {
        let visual = current;
        try {
          visual = -new DOMMatrixReadOnly(getComputedStyle(strip).transform).m42 / (strip.offsetHeight / (SETS * 10));
        } catch {}
        strip.style.transition = "none";
        strip.style.transform = `translateY(${(-(visual - shift) * 100) / (SETS * 10)}%)`;
        void strip.offsetHeight;
      }
      target -= shift;
    }
    posRef.current = target;
    place(target, true);
  }, [digit, trend, reduced, place]);

  // After a roll, quietly re-centre on the middle set so the next roll always has room.
  const settle = () => {
    posRef.current = MIDDLE + (((posRef.current % 10) + 10) % 10);
    place(posRef.current, false);
  };

  return (
    <span className="relative inline-block overflow-clip [clip-path:inset(0)]">
      <span className="invisible">{digit}</span>
      <span
        ref={stripRef}
        aria-hidden="true"
        onTransitionEnd={settle}
        className="absolute inset-x-0 top-0 block whitespace-pre text-center"
        style={{ transform: `translateY(${(-start * 100) / (SETS * 10)}%)` }}
      >
        {STRIP}
      </span>
    </span>
  );
});

/** A place that appeared after the first paint slides open; places that were there from the start just sit. */
function Place({ enter, children }: { enter: boolean; children: React.ReactNode }) {
  const [entering] = React.useState(enter);
  return (
    <span className={`inline-block ${entering ? "overflow-clip [clip-path:inset(0)] animate-[ui-col-in_500ms_cubic-bezier(0.16,1,0.3,1)_both]" : ""}`}>
      {children}
    </span>
  );
}

const NOTHING_NEW: ReadonlySet<string> = new Set();

function NumberRoll({ value, format, locales, prefix = "", suffix = "", from, duration = 900, direction, className = "", ...props }: NumberRollProps) {
  const reduced = __number_roll_useReducedMotion();
  const [shown, setShown] = React.useState(from ?? value);

  // Roll from `from` to the real value once on screen (a frame later, so the start is painted).
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const hydrated = useHydrated();
  const locale = locales ?? (hydrated ? undefined : HYDRATION_LOCALE);
  const localeKey = String(locale);
  const formatter = React.useMemo(() => new Intl.NumberFormat(locale, format), [localeKey, format && JSON.stringify(format)]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = `${prefix}${formatter.format(shown)}${suffix}`;
  const cols = React.useMemo(() => columns(text), [text]);

  // What changed since the last number: places that are new (they slide open and roll in from 0), places that are gone
  // (they fold away) and which way it moved. Worked out while rendering, from the last columns kept in state.
  // A change of locale (the visitor's taking over after hydration) isn't a change of number, so it swaps in place.
  const [last, setLast] = React.useState({ text, cols, shown, localeKey, snap: false, moved: 0, entering: NOTHING_NEW, leaving: [] as Column[] });
  let view = last;
  if (last.text !== text || last.shown !== shown || last.localeKey !== localeKey) {
    const before = new Set(last.cols.map((c) => c.key));
    const after = new Set(cols.map((c) => c.key));
    const snap = last.localeKey !== localeKey && last.shown === shown;
    view = {
      text,
      cols,
      shown,
      localeKey,
      snap,
      moved: Math.sign(shown - last.shown),
      entering: snap ? NOTHING_NEW : new Set(cols.filter((c) => !before.has(c.key)).map((c) => c.key)),
      leaving: reduced || snap ? [] : last.cols.filter((c) => !after.has(c.key)),
    };
    setLast(view);
  }
  const still = reduced || view.snap;
  const trend = direction === "up" ? 1 : direction === "down" ? -1 : view.moved;

  // Lost places are drawn folding away for as long as the fold takes.
  React.useEffect(() => {
    if (!last.leaving.length) return;
    const timer = window.setTimeout(() => setLast((l) => ({ ...l, leaving: [] })), 420);
    return () => window.clearTimeout(timer);
  }, [last.leaving]);

  return (
    <span className={`inline-flex tabular-nums ${className}`} {...props}>
      <span className="sr-only">{`${prefix}${formatter.format(value)}${suffix}`}</span>
      <span aria-hidden="true" className="inline-flex items-baseline whitespace-pre">
        {view.leaving.map((c) => (
          <span key={`out-${c.key}`} className="inline-block overflow-clip [clip-path:inset(0)] animate-[ui-col-out_400ms_cubic-bezier(0.16,1,0.3,1)_forwards]">
            {c.char}
          </span>
        ))}
        {cols.map((c) => {
          const isNew = view.entering.has(c.key);
          return (
            <Place key={c.key} enter={isNew && !still}>
              {c.digit === null ? c.char : <Digit digit={c.digit} trend={trend} duration={duration} reduced={still} rollIn={isNew} />}
            </Place>
          );
        })}
      </span>
    </span>
  );
}

/* --- Internal helper: ui-interaction-motion --- */
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_SETTLE = 'cubic-bezier(0.22, 1.18, 0.36, 1)';
/** Thrown things (indicators, thumbs): a slight overshoot on transform only. */
const EASE_THROW = 'cubic-bezier(0.34, 1.36, 0.64, 1)';
/**
 * The press every button primitive shares: a 3% give that eases in and settles back.
 * Tailwind v4's scale-* writes the `scale` property, so `scale` has to be in the list
 * or the press snaps.
 */
const INTERACTION_PRESS =
  'transition-[background-color,color,box-shadow,opacity,scale] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100';
const INTERACTION_FOCUS ='focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const query = '(prefers-reduced-motion: reduce)';
const subscribe = (notify: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};
const useInteractionReducedMotion = () => React.useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);

function useInteractionActivity<T extends Element>() {
  const ref = React.useRef<T>(null);
  const [visible, setVisible] = React.useState(false);
  const [hidden, setHidden] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(el);
    const visibility = () => setHidden(document.hidden);
    visibility(); document.addEventListener('visibilitychange', visibility);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  return { ref, active: visible && !hidden };
}

function interactionIcon(on: boolean, reduced: boolean): React.CSSProperties {
  return { opacity: on ? 1 : 0, transform: on ? 'none' : 'scale(0.6)', filter: on ? 'blur(0px)' : 'blur(3px)', transition: reduced ? 'none' : `opacity 220ms ${EASE_OUT}, transform 380ms ${EASE_OUT}, filter 220ms ${EASE_OUT}` };
}

/** A raised object: one tight contact shadow, one short ambient, a hairline of light on its top edge. */
const MATERIAL_LIFT =
  'shadow-[0_1px_1.5px_rgb(0_0_0/0.07),0_3px_8px_-2px_rgb(0_0_0/0.1),inset_0_0.5px_0_rgb(255_255_255/0.8)] dark:shadow-[0_1px_2px_rgb(0_0_0/0.5),0_4px_10px_-2px_rgb(0_0_0/0.35),inset_0_0.5px_0_rgb(255_255_255/0.1)]';
/** A trough something sits in, shaded from above, lit along its bottom edge. */
const MATERIAL_RECESS =
  'shadow-[inset_0_1px_2.5px_rgb(0_0_0/0.09),inset_0_-0.5px_0_rgb(255_255_255/0.7)] dark:shadow-[inset_0_1px_3px_rgb(0_0_0/0.45),inset_0_-0.5px_0_rgb(255_255_255/0.07)]';

type SpringConfig = { stiffness: number; damping: number; mass?: number };
interface Spring {
  get(): number;
  getVelocity(): number;
  getTarget(): number;
  /** Aim somewhere new from wherever it is now, keeping its speed. */
  set(target: number): void;
  /** Add speed (units per second), on top of what it already has. */
  push(velocity: number): void;
  /** Be there now, at rest. */
  jump(value: number): void;
  configure(config: SpringConfig): void;
  stop(): void;
}

// Every moving spring on the page shares one frame loop, which sleeps when the last one rests. Each spring's onFrame runs
// once per frame after all of them have stepped, so several springs that draw one shape paint it once.
const SPRING_STEP = 1 / 240;
type Running = { step: () => void };
const runningSprings = new Set<Running>();
const springPainters = new Set<() => void>();
let springFrame = 0;
let springLast = 0;
let springSpare = 0;

function springTick(now: number) {
  // A hidden tab stops the frames, so the first one back must not count the whole gap as time passed.
  springSpare += Math.min((now - springLast) / 1000, 0.05);
  springLast = now;
  while (springSpare >= SPRING_STEP) {
    runningSprings.forEach((spring) => spring.step());
    springSpare -= SPRING_STEP;
  }
  const painters = [...springPainters];
  springPainters.clear();
  painters.forEach((paint) => paint());
  springFrame = runningSprings.size ? requestAnimationFrame(springTick) : 0;
}

function wakeSprings(spring: Running) {
  runningSprings.add(spring);
  if (springFrame) return;
  springSpare = 0;
  springFrame = requestAnimationFrame((now) => {
    springLast = now - 1000 / 60;
    springTick(now);
  });
}

/**
 * A spring that carries its speed: re-aim it mid-flight and it curves on from where it is, push it while it swings and the
 * push adds to the swing. Use it for anything that can be interrupted; a curve restarts from a standstill every time.
 * `onFrame` should write straight to the DOM. `precision` is how close counts as there, in the value's own units.
 */
function createSpring(initial: number, config: SpringConfig, onFrame: () => void, precision = 0.01): Spring {
  let value = initial;
  let velocity = 0;
  let target = initial;
  let { stiffness, damping, mass = 1 } = config;
  const running: Running = {
    step() {
      velocity += ((-stiffness * (value - target) - damping * velocity) / mass) * SPRING_STEP;
      value += velocity * SPRING_STEP;
      if (Math.abs(value - target) < precision && Math.abs(velocity) < precision * 10) {
        value = target;
        velocity = 0;
        runningSprings.delete(running);
      }
      springPainters.add(onFrame);
    },
  };
  return {
    get: () => value,
    getVelocity: () => velocity,
    getTarget: () => target,
    set(next) {
      if (next === target && !runningSprings.has(running)) return;
      target = next;
      wakeSprings(running);
    },
    push(speed) {
      velocity += speed;
      wakeSprings(running);
    },
    jump(next) {
      value = next;
      target = next;
      velocity = 0;
      runningSprings.delete(running);
      onFrame();
    },
    configure(next) {
      ({ stiffness, damping, mass = 1 } = next);
    },
    stop() {
      runningSprings.delete(running);
    },
  };
}

/** Sample recent movement rather than averaging a long drag and losing its release velocity. */
type PointerSample = { x: number; time: number };
function samplePointer(samples: PointerSample[], x: number, time: number) {
  samples.push({ x, time });
  while (samples.length > 2 && time - samples[0].time > 100) samples.shift();
}
function releaseVelocity(samples: PointerSample[], now: number) {
  if (samples.length < 2 || now - samples[samples.length - 1].time > 100) return 0;
  const first = samples[0], last = samples[samples.length - 1];
  return (last.x - first.x) / Math.max(1, last.time - first.time);
}

/** Smooth Apple/rational rubber-band curve: continuous exponential-like resistance without linear kinks. */
function rubberBand(overshoot: number, dimension = 320, constant = 0.55): number {
  const d = dimension || 320;
  const abs = Math.abs(overshoot);
  return Math.sign(overshoot) * (1 - 1 / ((abs * constant) / d + 1)) * d;
}

/** Projects resting travel from release velocity (velocity in px/ms; time in seconds). */
function projectInertia(distance: number, velocity: number, time = 0.12): number {
  return distance + velocity * 1000 * time;
}

/** Smooths incoming release velocity toward a boundary so springs don't slam or clip into walls. */
function softenVelocity(velocity: number, distanceToTarget: number, factor = 10): number {
  const maxAllowed = Math.abs(distanceToTarget) * factor;
  return Math.sign(velocity) * Math.min(Math.abs(velocity), maxAllowed);
}

/** A damped spring sampled by WAAPI: tuned for organic lightness with a hint of life (3% breath). */
function springFrames(
  from: number,
  to: number,
  velocity = 0,
  duration = 480,
  config: { omega?: number; damping?: number; steps?: number } = {},
) {
  const { omega = 16, damping = 0.74, steps = 36 } = config;
  const damped = omega * Math.sqrt(Math.max(0.001, 1 - damping * damping));
  const displacement = from - to;
  const coefficient = (velocity * 1000 + damping * omega * displacement) / damped;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * (duration / 1000);
    const value = to + Math.exp(-damping * omega * t) * (displacement * Math.cos(damped * t) + coefficient * Math.sin(damped * t));
    return { value: i === steps ? to : value, offset: i / steps };
  });
}

/* --- Internal helper: ui-sounds --- */
/* ─────────────────────────────────────────────────────────
 * UI SOUNDS: small interface sounds, made in code
 *
 * No files and nothing to license: every sound is built from a
 * tone or a burst of noise with the Web Audio API the moment it
 * plays. They're short and quiet, made to sit under an interface,
 * and components only play them when you pass `sound`.
 *
 *   fold     paper creasing: two short crisp bursts
 *   unfold   paper opening: a soft rising sweep
 *   drop     something small landing: a low, soft knock
 *   tick     a light click
 *   pop      a quick bright blip
 *   success  two soft rising notes
 *   error    two low falling notes
 *
 * Browsers only start audio after the visitor has pressed
 * something on the page, so a sound before that stays silent.
 * ───────────────────────────────────────────────────────── */

type UiSound = "fold" | "unfold" | "drop" | "tick" | "pop" | "success" | "error";

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!context) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    context = new Ctx();
  }
  if (context.state === "suspended") void context.resume().catch(() => {});
  return context;
}

function noiseBuffer(ctx: AudioContext) {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

/** A burst of filtered noise. */
function burst(ctx: AudioContext, out: AudioNode, at: number, length: number, { type = "bandpass", from = 2000, to = from, q = 0.9, level = 0.5 }: { type?: BiquadFilterType; from?: number; to?: number; q?: number; level?: number }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), at + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + Math.min(0.012, length / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(filter).connect(gain).connect(out);
  src.start(at, Math.random() * 0.3, length + 0.02);
}

/** A tone that glides from one pitch to another. */
function tone(ctx: AudioContext, out: AudioNode, at: number, length: number, { type = "sine", from, to = from, level = 0.4 }: { type?: OscillatorType; from: number; to?: number; level?: number }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** Plays one sound. `volume` is 0 to 1; the default sits quietly under an interface. */
function playSound(name: UiSound, volume = 0.5) {
  const ctx = audio();
  if (!ctx) return;
  const out = ctx.createGain();
  out.gain.value = Math.max(0, Math.min(1, volume)) * 0.5;
  out.connect(ctx.destination);
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case "fold":
      burst(ctx, out, t, 0.05, { type: "highpass", from: 2600, q: 0.7, level: 0.45 });
      burst(ctx, out, t + 0.07, 0.07, { type: "bandpass", from: 3200, to: 1800, q: 1.2, level: 0.35 });
      break;
    case "unfold":
      burst(ctx, out, t, 0.16, { type: "bandpass", from: 900, to: 2800, q: 0.8, level: 0.3 });
      break;
    case "drop":
      tone(ctx, out, t, 0.12, { from: 180, to: 70, level: 0.55 });
      burst(ctx, out, t, 0.03, { type: "lowpass", from: 1200, q: 0.5, level: 0.2 });
      break;
    case "tick":
      tone(ctx, out, t, 0.025, { type: "triangle", from: 1900, to: 1500, level: 0.25 });
      break;
    case "pop":
      tone(ctx, out, t, 0.06, { from: 620, to: 980, level: 0.3 });
      break;
    case "success":
      tone(ctx, out, t, 0.11, { from: 660, level: 0.22 });
      tone(ctx, out, t + 0.09, 0.16, { from: 990, level: 0.22 });
      break;
    case "error":
      tone(ctx, out, t, 0.12, { type: "triangle", from: 330, level: 0.25 });
      tone(ctx, out, t + 0.1, 0.18, { type: "triangle", from: 247, level: 0.25 });
      break;
  }
  window.setTimeout(() => out.disconnect(), 600);
}

/* ─────────────────────────────────────────────────────────
 * LASSO: select a loose group of things and see exactly what
 * got caught
 *
 *   draw      drag across the empty space round your items and a
 *             band follows the hand; anything whose middle is
 *             inside the loop is caught as you go: a ring and a
 *             check pop onto it
 *   tighten   let go and the band draws tight round exactly what
 *             it caught, straight across the gaps between them and
 *             in round anything it didn't, with a touch of give,
 *             in about 0.4s; a chip riding the band says how many
 *   add       hold Shift (or start inside the band) to draw
 *             another loop: both loops glide onto one outline
 *             round the lot and become one band
 *   let go    click empty space, press Esc or the chip's × and
 *             the band snaps and is gone
 *
 * Your items are yours: mark them with data-lasso-id and read the
 * ids from onSelectedChange. The band's resting outline is worked
 * out once per change; each of its points springs there on one
 * canvas over your items, and the loop sleeps once it's at rest.
 * ───────────────────────────────────────────────────────── */

export interface LassoProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange"> {
  children: React.ReactNode;
  /** Selected ids, controlled. Leave out to let the lasso keep them. */
  selected?: string[];
  defaultSelected?: string[];
  onSelectedChange?: (ids: string[]) => void;
  /** What can be caught. Each must carry data-lasso-id. */
  itemSelector?: string;
  /** The band and the rings: any CSS colour. */
  color?: string;
  /** The chip's words. */
  label?: (count: number) => string;
  /** A soft snap as the band tightens, off by default. */
  sound?: boolean;
}

const N = 120; // points on the band
const PAD = 5; // how far the band sits off what it wraps
const LINK = 26; // items closer than this share a band
const OVER = 18; // the canvas reaches past the container for the band
const CLOSE = 18; // gaps narrower than twice this are bridged straight across
const OMEGA = 15; // the band's spring: about 0.4s to rest
const ZETA = 0.82; // a touch of give, no wobble
const DT = 1 / 120;
const EASE = "cubic-bezier(0.16,1,0.3,1)";
const NO_IDS: string[] = [];

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () => React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const backOut = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, alpha = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`;
const lum = (c: RGB) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
let probe: CanvasRenderingContext2D | null = null;
function toRgb(color: string, fallback: RGB): RGB {
  if (typeof document === "undefined" || !color) return fallback;
  probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!probe) return fallback;
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = "#000";
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  return a === 0 ? fallback : [r, g, b];
}

/* ── geometry ── */

type Item = { id: string; el: HTMLElement; x: number; y: number; w: number; h: number; r: number };

/** Signed distance from a point to an item grown by pad: negative inside. */
function sdItem(it: Item, px: number, py: number, pad = PAD) {
  const r = it.r + pad;
  const qx = Math.abs(px - (it.x + it.w / 2)) - it.w / 2 - pad + r;
  const qy = Math.abs(py - (it.y + it.h / 2)) - it.h / 2 - pad + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function inside(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number, px: number, py: number) {
  let hit = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    if (ys[i] > py !== ys[j] > py && px < ((xs[j] - xs[i]) * (py - ys[i])) / (ys[j] - ys[i]) + xs[i]) hit = !hit;
  }
  return hit;
}

/** Evenly spaced points round a closed path. */
function resample(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number, count: number) {
  const len: number[] = [0];
  for (let i = 1; i <= n; i++) {
    const a = i - 1;
    const b = i % n;
    len.push(len[a] + Math.hypot(xs[b] - xs[a], ys[b] - ys[a]));
  }
  const total = len[n] || 1;
  const ox = new Float32Array(count);
  const oy = new Float32Array(count);
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const at = (k / count) * total;
    while (seg < n - 1 && len[seg + 1] < at) seg++;
    const a = seg;
    const b = (seg + 1) % n;
    const span = len[seg + 1] - len[seg] || 1;
    const t = (at - len[seg]) / span;
    ox[k] = xs[a] + (xs[b] - xs[a]) * t;
    oy[k] = ys[a] + (ys[b] - ys[a]) * t;
  }
  return { xs: ox, ys: oy, total };
}

/* ── the engine ── */

type Band = {
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  tx: Float32Array; // where each point comes to rest
  ty: Float32Array;
  alpha: number;
  dying: boolean;
  fade: number; // ms to fade out once dying
  ids: Set<string>;
  key: string;
};
interface Engine {
  root: HTMLDivElement | null;
  canvas: HTMLCanvasElement | null;
  chip: HTMLDivElement | null;
  width: number;
  height: number;
  dpr: number;
  items: Item[];
  path: { x: number[]; y: number[] } | null; // while drawing
  bands: Band[];
  caught: Set<string>; // under the loop being drawn
  selected: Set<string>;
  badges: Map<string, { t: number; on: boolean }>;
  hold: { x: number; y: number; t: number } | null; // a touch held before drawing
  color: RGB;
  hi: RGB;
  dark: boolean;
  frame: number;
  last: number;
  reduced: boolean;
  sound: boolean;
}

function measure(e: Engine, selector: string) {
  const root = e.root;
  if (!root) return;
  const base = root.getBoundingClientRect();
  e.width = base.width;
  e.height = base.height;
  e.dpr = Math.min(3, window.devicePixelRatio || 1);
  e.items = Array.from(root.querySelectorAll<HTMLElement>(selector)).map((el) => {
    const r = el.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    return { id: el.dataset.lassoId ?? "", el, x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, r: Math.min(radius, r.width / 2, r.height / 2) };
  });
}

const keyOf = (ids: Set<string>) => [...ids].sort().join("\u0000");

function bandFrom(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number, ids: Set<string>): Band {
  const { xs: x, ys: y } = resample(xs, ys, n, N);
  return { x, y, vx: new Float32Array(N), vy: new Float32Array(N), tx: Float32Array.from(x), ty: Float32Array.from(y), alpha: 1, dying: false, fade: 0, ids, key: keyOf(ids) };
}

function cloneBand(b: Band): Band {
  const copy = (a: Float32Array) => Float32Array.from(a);
  return { ...b, x: copy(b.x), y: copy(b.y), vx: copy(b.vx), vy: copy(b.vy), tx: copy(b.tx), ty: copy(b.ty), ids: new Set(b.ids) };
}

function area(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number) {
  let a = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) a += (xs[j] + xs[i]) * (ys[j] - ys[i]);
  return a / 2;
}

function centre(b: Band) {
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < N; i++) {
    cx += b.x[i];
    cy += b.y[i];
  }
  return [cx / N, cy / N];
}

/** Gives the band its resting points: run the same way round as the band and started at the point nearest its own
 * first point, so every point takes the shortest way in and nothing twists. */
function aim(b: Band, tx: ArrayLike<number>, ty: ArrayLike<number>) {
  let xs = Array.from(tx);
  let ys = Array.from(ty);
  if (Math.sign(area(b.x, b.y, N)) !== Math.sign(area(xs, ys, N))) {
    xs = xs.reverse();
    ys = ys.reverse();
  }
  let best = 0;
  let bestCost = Infinity;
  for (let o = 0; o < N; o++) {
    let cost = 0;
    for (let i = 0; i < N && cost < bestCost; i++) {
      const k = (i + o) % N;
      cost += (b.x[i] - xs[k]) ** 2 + (b.y[i] - ys[k]) ** 2;
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = o;
    }
  }
  for (let i = 0; i < N; i++) {
    b.tx[i] = xs[(i + best) % N];
    b.ty[i] = ys[(i + best) % N];
  }
}

/** Let go: the band draws in towards its middle as it fades. */
function release(b: Band, ms = 220) {
  if (b.dying) return;
  b.dying = true;
  b.fade = ms;
  const [cx, cy] = centre(b);
  for (let i = 0; i < N; i++) {
    b.tx[i] = cx + (b.x[i] - cx) * 0.6;
    b.ty[i] = cy + (b.y[i] - cy) * 0.6;
  }
}

/** Selected items that sit next to each other share a band; one far away gets its own. */
function groups(e: Engine) {
  const its = e.items.filter((it) => e.selected.has(it.id));
  const parent = its.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < its.length; i++) {
    for (let j = i + 1; j < its.length; j++) {
      const a = its[i];
      const b = its[j];
      const gx = Math.max(0, Math.abs(a.x + a.w / 2 - (b.x + b.w / 2)) - (a.w + b.w) / 2);
      const gy = Math.max(0, Math.abs(a.y + a.h / 2 - (b.y + b.h / 2)) - (a.h + b.h) / 2);
      // Side by side (not just touching at a corner) and close: one band.
      if ((gx <= LINK && gy === 0) || (gy <= LINK && gx === 0)) parent[find(i)] = find(j);
    }
  }
  const out = new Map<number, Set<string>>();
  its.forEach((it, i) => {
    const root = find(i);
    if (!out.has(root)) out.set(root, new Set());
    out.get(root)!.add(it.id);
  });
  return [...out.values()];
}

const DIRS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

/** The outer edge of the filled cells, traced clockwise and smoothed off the grid's steps. */
function trace(grid: Uint8Array, W: number, H: number, x0: number, y0: number, S: number) {
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] === 1;
  let sx = -1;
  let sy = -1;
  for (let i = 0; i < W * H && sx < 0; i++) if (grid[i]) [sx, sy] = [i % W, Math.floor(i / W)];
  if (sx < 0) return null;
  // Moore-neighbour tracing, starting with the outside cell to the west as the one we came from.
  const xs: number[] = [];
  const ys: number[] = [];
  let cx = sx;
  let cy = sy;
  let back = 4;
  for (let guard = 0; guard < W * H * 4; guard++) {
    xs.push(x0 + cx * S);
    ys.push(y0 + cy * S);
    let moved = false;
    for (let k = 1; k <= 8; k++) {
      const d = (back + k) % 8;
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (filled(nx, ny)) {
        const pd = (d + 7) % 8;
        const bx = cx + DIRS[pd][0] - nx;
        const by = cy + DIRS[pd][1] - ny;
        back = DIRS.findIndex(([ax, ay]) => ax === bx && ay === by);
        cx = nx;
        cy = ny;
        moved = true;
        break;
      }
    }
    if (!moved || (cx === sx && cy === sy && xs.length > 2)) break;
  }
  const n = xs.length;
  if (n < 3) return null;
  for (let pass = 0; pass < 3; pass++) {
    const ox = xs.slice();
    const oy = ys.slice();
    for (let i = 0; i < n; i++) {
      xs[i] = (ox[(i + n - 1) % n] + ox[i] * 2 + ox[(i + 1) % n]) / 4;
      ys[i] = (oy[(i + n - 1) % n] + oy[i] * 2 + oy[(i + 1) % n]) / 4;
    }
  }
  return { xs, ys };
}

/** Where a band round these items comes to rest: PAD off their edges, straight across the gaps between neighbours
 * (the items grown by CLOSE, then shrunk back by CLOSE), in round anything it didn't catch. Worked out once per
 * change of selection, never per frame. */
function target(e: Engine, ids: Set<string>) {
  const its = e.items.filter((it) => ids.has(it.id));
  if (!its.length) return null;
  const S = 3;
  const margin = PAD + CLOSE + S * 3;
  const x0 = Math.min(...its.map((i) => i.x)) - margin;
  const y0 = Math.min(...its.map((i) => i.y)) - margin;
  const W = Math.ceil((Math.max(...its.map((i) => i.x + i.w)) + margin - x0) / S) + 1;
  const H = Math.ceil((Math.max(...its.map((i) => i.y + i.h)) + margin - y0) / S) + 1;
  // Distance to the nearest item, worked out only near each one.
  const near = new Float32Array(W * H).fill(Infinity);
  const reach = PAD + CLOSE + S;
  for (const it of its) {
    const gx0 = Math.max(0, Math.floor((it.x - reach - x0) / S));
    const gx1 = Math.min(W - 1, Math.ceil((it.x + it.w + reach - x0) / S));
    const gy0 = Math.max(0, Math.floor((it.y - reach - y0) / S));
    const gy1 = Math.min(H - 1, Math.ceil((it.y + it.h + reach - y0) / S));
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const d = sdItem(it, x0 + gx * S, y0 + gy * S);
        if (d < near[gy * W + gx]) near[gy * W + gx] = d;
      }
    }
  }
  // Grown by CLOSE, then each cell's depth from the grown edge (a two-pass chamfer); cells at least CLOSE deep stay.
  const deep = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) deep[i] = near[i] < CLOSE ? 1e9 : 0;
  const D = S * Math.SQRT2;
  for (let gy = 0; gy < H; gy++) {
    for (let gx = 0; gx < W; gx++) {
      const i = gy * W + gx;
      if (!deep[i]) continue;
      let d = deep[i];
      if (gx > 0) d = Math.min(d, deep[i - 1] + S);
      if (gy > 0) {
        d = Math.min(d, deep[i - W] + S);
        if (gx > 0) d = Math.min(d, deep[i - W - 1] + D);
        if (gx < W - 1) d = Math.min(d, deep[i - W + 1] + D);
      }
      deep[i] = d;
    }
  }
  for (let gy = H - 1; gy >= 0; gy--) {
    for (let gx = W - 1; gx >= 0; gx--) {
      const i = gy * W + gx;
      if (!deep[i]) continue;
      let d = deep[i];
      if (gx < W - 1) d = Math.min(d, deep[i + 1] + S);
      if (gy < H - 1) {
        d = Math.min(d, deep[i + W] + S);
        if (gx < W - 1) d = Math.min(d, deep[i + W + 1] + D);
        if (gx > 0) d = Math.min(d, deep[i + W - 1] + D);
      }
      deep[i] = d;
    }
  }
  const grid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) grid[i] = deep[i] >= CLOSE ? 1 : 0;
  const loop = trace(grid, W, H, x0, y0, S);
  if (!loop) return null;
  const r = resample(loop.xs, loop.ys, loop.xs.length, N);
  return { tx: r.xs, ty: r.ys };
}

/** Matches the bands to the selection's groups. Each group's band comes from whatever already holds most of it: the
 * band that was there, or the loop just drawn; a group nothing holds starts a little loose and draws in. A band that
 * gave its items to another glides onto the same outline as it fades, so two bands merge into one; one that holds
 * nothing any more draws in and fades. */
function rebuild(e: Engine, drawn?: { xs: number[]; ys: number[]; ids: Set<string> }) {
  const want = groups(e).sort((a, b) => b.size - a.size);
  const old = e.bands.filter((b) => b.dying);
  const sources = e.bands.filter((b) => !b.dying);
  if (drawn && drawn.xs.length > 2) sources.push(bandFrom(drawn.xs, drawn.ys, drawn.xs.length, drawn.ids));
  const overlap = (b: Band, g: Set<string>) => {
    let k = 0;
    for (const id of b.ids) if (g.has(id)) k++;
    return k;
  };
  const claimed = new Set<Band>();
  const kept: Band[] = [];
  const aims: { g: Set<string>; tx: Float32Array; ty: Float32Array }[] = [];
  for (const g of want) {
    const t = target(e, g);
    if (!t) continue;
    aims.push({ g, ...t });
    let best: Band | null = null;
    let bestK = 0;
    for (const s of sources) {
      const k = overlap(s, g);
      if (k > bestK) {
        best = s;
        bestK = k;
      }
    }
    let b: Band;
    if (best && !claimed.has(best)) {
      b = best;
      claimed.add(best);
    } else if (best) {
      // Split: the band that held both halves becomes two.
      b = cloneBand(best);
    } else {
      // Selected from outside (a click, your state): a loose loop fades in and draws in.
      b = bandFrom(t.tx, t.ty, N, g);
      const [cx, cy] = centre(b);
      for (let i = 0; i < N; i++) {
        b.x[i] = cx + (b.x[i] - cx) * 1.1;
        b.y[i] = cy + (b.y[i] - cy) * 1.1;
      }
      b.alpha = 0;
    }
    b.ids = g;
    b.key = keyOf(g);
    aim(b, t.tx, t.ty);
    kept.push(b);
  }
  const leaving: Band[] = [];
  for (const s of sources) {
    if (claimed.has(s)) continue;
    let into: (typeof aims)[number] | null = null;
    let bestK = 0;
    for (const a of aims) {
      const k = overlap(s, a.g);
      if (k > bestK) {
        into = a;
        bestK = k;
      }
    }
    if (into) {
      s.dying = true;
      s.fade = 340;
      aim(s, into.tx, into.ty);
    } else release(s);
    leaving.push(s);
  }
  e.bands = [...old, ...leaving, ...kept];
  if (e.reduced) {
    for (const b of e.bands) {
      if (b.dying) b.alpha = 0;
      else rest(b);
    }
  }
}

/** Puts a band straight onto its resting points. */
function rest(b: Band) {
  b.x.set(b.tx);
  b.y.set(b.ty);
  b.vx.fill(0);
  b.vy.fill(0);
  b.alpha = 1;
}

/** One step (1/120 s) of every point's spring towards its resting place; returns how far from rest the band still is. */
function stepBand(b: Band) {
  const k = OMEGA * OMEGA;
  const c = 2 * ZETA * OMEGA;
  let off = 0;
  for (let i = 0; i < N; i++) {
    b.vx[i] += (k * (b.tx[i] - b.x[i]) - c * b.vx[i]) * DT;
    b.vy[i] += (k * (b.ty[i] - b.y[i]) - c * b.vy[i]) * DT;
    b.x[i] += b.vx[i] * DT;
    b.y[i] += b.vy[i] * DT;
    off = Math.max(off, Math.abs(b.tx[i] - b.x[i]) + Math.abs(b.ty[i] - b.y[i]) + (Math.abs(b.vx[i]) + Math.abs(b.vy[i])) * 0.01);
  }
  return off;
}

function strokeLoop(ctx: CanvasRenderingContext2D, xs: ArrayLike<number>, ys: ArrayLike<number>, n: number, closed: boolean) {
  ctx.beginPath();
  // A smooth curve through the points: midpoints joined by quadratic curves.
  const at = (k: number) => (closed ? ((k % n) + n) % n : clamp(k, 0, n - 1));
  ctx.moveTo((xs[at(0)] + xs[at(1)]) / 2, (ys[at(0)] + ys[at(1)]) / 2);
  const end = closed ? n : n - 1;
  for (let k = 1; k < end; k++) {
    const a = at(k);
    const b = at(k + 1);
    ctx.quadraticCurveTo(xs[a], ys[a], (xs[a] + xs[b]) / 2, (ys[a] + ys[b]) / 2);
  }
  if (closed) ctx.closePath();
}

/** The band: a rubber cord in your colour with a lit top and a small contact shadow on the surface it lies on. */
function drawBand(ctx: CanvasRenderingContext2D, e: Engine, xs: ArrayLike<number>, ys: ArrayLike<number>, n: number, closed: boolean, alpha: number, width: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.save();
  ctx.shadowColor = css([0, 0, 0], e.dark ? 0.55 : 0.22);
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1.5;
  strokeLoop(ctx, xs, ys, n, closed);
  ctx.strokeStyle = css(mix(e.color, [0, 0, 0], 0.12));
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
  ctx.translate(-0.25, -0.6);
  strokeLoop(ctx, xs, ys, n, closed);
  ctx.strokeStyle = css(e.hi, 0.75);
  ctx.lineWidth = Math.max(0.8, width * 0.32);
  ctx.stroke();
  ctx.restore();
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function draw(e: Engine, now: number) {
  const canvas = e.canvas;
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return false;
  const W = e.width + OVER * 2;
  const H = e.height + OVER * 2;
  if (canvas.width !== Math.round(W * e.dpr) || canvas.height !== Math.round(H * e.dpr)) {
    canvas.width = Math.round(W * e.dpr);
    canvas.height = Math.round(H * e.dpr);
  }
  ctx.setTransform(e.dpr, 0, 0, e.dpr, e.dpr * OVER, e.dpr * OVER);
  ctx.clearRect(-OVER, -OVER, W, H);
  let busy = false;

  // Rings and checks on what's caught (while drawing) or selected (after).
  const shown = e.path ? new Set([...e.selected, ...e.caught]) : e.selected;
  for (const it of e.items) {
    const want = shown.has(it.id);
    const badge = e.badges.get(it.id);
    if (want && (!badge || !badge.on)) e.badges.set(it.id, { t: now, on: true });
    if (!want && badge?.on) e.badges.set(it.id, { t: now, on: false });
    const b = e.badges.get(it.id);
    if (!b) continue;
    const k = clamp((now - b.t) / (b.on ? 260 : 160), 0, 1);
    if (k < 1) busy = true;
    const s = e.reduced ? (b.on ? 1 : 0) : b.on ? backOut(k) : 1 - k;
    if (s <= 0.01) {
      if (!b.on) e.badges.delete(it.id);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = clamp(s, 0, 1);
    // While drawing, a ring shows what's caught; once let go, the band itself outlines the selection.
    if (e.path) {
      roundRectPath(ctx, it.x - 3, it.y - 3, it.w + 6, it.h + 6, it.r + 3);
      ctx.strokeStyle = css(e.color);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const bx = it.x + it.w - 13;
    const by = it.y + 13;
    ctx.translate(bx, by);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = css([255, 255, 255]);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = css(e.color);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-3.6, 0.2);
    ctx.lineTo(-1.1, 2.7);
    ctx.lineTo(3.8, -2.4);
    ctx.strokeStyle = css([255, 255, 255]);
    ctx.lineWidth = 1.9;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  // The loop being drawn: a slack cord from where it started to the hand, the closing gap shown faintly.
  if (e.path && e.path.x.length > 1) {
    const { x, y } = e.path;
    drawBand(ctx, e, x, y, x.length, false, 1, 3.4);
    ctx.save();
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(x[x.length - 1], y[y.length - 1]);
    ctx.lineTo(x[0], y[0]);
    ctx.strokeStyle = css(e.color, 0.45);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // A touch held before drawing: a ring fills under the finger.
  if (e.hold) {
    const k = clamp((now - e.hold.t) / 280, 0, 1);
    busy = true;
    ctx.beginPath();
    ctx.arc(e.hold.x, e.hold.y, 18, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
    ctx.strokeStyle = css(e.color, 0.8);
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  for (const b of e.bands) drawBand(ctx, e, b.x, b.y, N, true, b.alpha, 3);
  return busy;
}

function frame(e: Engine, now: number, onSettle: () => void) {
  e.frame = 0;
  const steps = clamp(Math.round(((now - e.last) / 1000) * 120), 1, 8);
  const ms = steps * DT * 1000;
  e.last = now;
  let busy = false;
  for (const b of e.bands) {
    let off = 0;
    for (let s = 0; s < steps; s++) off = stepBand(b);
    if (b.dying) {
      b.alpha = Math.max(0, b.alpha - ms / b.fade);
      busy = busy || b.alpha > 0;
      continue;
    }
    if (b.alpha < 1) {
      b.alpha = Math.min(1, b.alpha + ms / 200);
      busy = true;
    }
    // At rest: put it exactly on its points and let the loop sleep.
    if (off < 0.15) rest(b);
    else busy = true;
  }
  const before = e.bands.length;
  e.bands = e.bands.filter((b) => !(b.dying && b.alpha <= 0));
  if (draw(e, now)) busy = true;
  placeChip(e);
  if (before && !busy) onSettle();
  if (busy) e.frame = requestAnimationFrame((t) => frame(e, t, onSettle));
}

/** The chip sits centred above the bands. */
function placeChip(e: Engine) {
  const chip = e.chip;
  if (!chip) return;
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  for (const b of e.bands) {
    if (b.dying) continue;
    for (let i = 0; i < N; i++) {
      if (b.x[i] < x0) x0 = b.x[i];
      if (b.x[i] > x1) x1 = b.x[i];
      if (b.y[i] < y0) y0 = b.y[i];
    }
  }
  if (!isFinite(y0) || !e.selected.size || e.path) {
    chip.style.opacity = "0";
    chip.style.pointerEvents = "none";
    return;
  }
  const x = clamp((x0 + x1) / 2, 56, Math.max(56, e.width - 56));
  chip.style.opacity = "1";
  chip.style.pointerEvents = "auto";
  chip.style.transform = `translate3d(${x}px, ${y0 - 8}px, 0) translate(-50%, -100%)`;
}

/* ── the component ── */

export function Lasso({
  children,
  selected,
  defaultSelected = NO_IDS,
  onSelectedChange,
  itemSelector = "[data-lasso-id]",
  color,
  label = () => "selected",
  sound = false,
  className = "",
  style,
  onPointerDown,
  onKeyDown,
  ...props
}: LassoProps) {
  const reduced = useReducedMotion();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const chipRef = React.useRef<HTMLDivElement>(null);
  const probes = React.useRef<(HTMLSpanElement | null)[]>([]);
  const engineRef = React.useRef<Engine | null>(null);
  const [own, setOwn] = React.useState<string[]>(defaultSelected);
  const ids = selected ?? own;
  const [announce, setAnnounce] = React.useState("");

  const engine = React.useCallback((): Engine => {
    if (!engineRef.current) {
      engineRef.current = {
        root: null,
        canvas: null,
        chip: null,
        width: 0,
        height: 0,
        dpr: 1,
        items: [],
        path: null,
        bands: [],
        caught: new Set(),
        selected: new Set(),
        badges: new Map(),
        hold: null,
        color: [48, 93, 222],
        hi: [160, 185, 245],
        dark: false,
        frame: 0,
        last: 0,
        reduced: false,
        sound: false,
      };
    }
    return engineRef.current;
  }, []);

  const live = React.useRef({ onSelectedChange, controlled: selected !== undefined, itemSelector });
  React.useLayoutEffect(() => {
    live.current = { onSelectedChange, controlled: selected !== undefined, itemSelector };
  });

  const settle = React.useCallback(() => {
    const e = engine();
    if (e.sound && e.bands.length) playSound("tick", 0.18);
  }, [engine]);

  const kick = React.useCallback(() => {
    const e = engine();
    if (e.frame || !e.canvas) return;
    e.last = performance.now();
    e.frame = requestAnimationFrame((t) => frame(e, t, settle));
  }, [engine, settle]);

  const commit = React.useCallback(
    (next: Set<string>) => {
      const list = [...next];
      if (!live.current.controlled) setOwn(list);
      live.current.onSelectedChange?.(list);
      setAnnounce(list.length ? `${list.length} selected` : "Selection cleared");
    },
    [],
  );

  // Selection from the app (or a click on an item there): rings follow, and a band wraps the new set.
  React.useEffect(() => {
    const e = engine();
    const next = new Set(ids);
    const same = next.size === e.selected.size && [...next].every((id) => e.selected.has(id));
    if (same) return;
    e.selected = next;
    if (!e.path) {
      measure(e, live.current.itemSelector);
      rebuild(e);
    }
    kick();
  }, [engine, ids, kick]);

  React.useEffect(() => {
    const e = engine();
    e.reduced = reduced;
    e.sound = sound;
  }, [engine, reduced, sound]);

  React.useLayoutEffect(() => {
    const e = engine();
    e.root = rootRef.current;
    e.canvas = canvasRef.current;
    e.chip = chipRef.current;
    const root = rootRef.current;
    if (!root) return;
    const remeasure = () => {
      measure(e, live.current.itemSelector);
      // Taut bands re-wrap the selection where it now is.
      if (e.selected.size && !e.path) rebuild(e);
      kick();
    };
    remeasure();
    const observer = new ResizeObserver(remeasure);
    observer.observe(root);
    // Touch: once a hold has started a loop, the page mustn't scroll under the finger.
    const block = (ev: TouchEvent) => {
      if (e.path) ev.preventDefault();
    };
    root.addEventListener("touchmove", block, { passive: false });
    return () => {
      observer.disconnect();
      root.removeEventListener("touchmove", block);
      cancelAnimationFrame(e.frame);
      e.frame = 0;
    };
  }, [engine, kick]);

  // Theme colours, read again when the theme changes.
  React.useEffect(() => {
    const e = engine();
    const read = () => {
      const c = toRgb(probes.current[0] ? getComputedStyle(probes.current[0]).color : "", [48, 93, 222]);
      const bg = toRgb(probes.current[1] ? getComputedStyle(probes.current[1]).color : "", [255, 255, 255]);
      e.color = c;
      e.hi = mix(c, [255, 255, 255], 0.55);
      e.dark = lum(bg) < 0.5;
      kick();
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    const themedAncestor = rootRef.current?.closest("[data-theme]");
    if (themedAncestor && themedAncestor !== document.documentElement) {
      observer.observe(themedAncestor, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", read);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", read);
    };
  }, [engine, color, kick]);

  /* ── the hand ── */

  const gesture = React.useRef<{ id: number; x: number; y: number; started: boolean; add: boolean; timer: number } | null>(null);
  const local = (ev: { clientX: number; clientY: number }) => {
    const r = rootRef.current!.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };

  const begin = (x: number, y: number) => {
    const e = engine();
    const g = gesture.current;
    if (!g) return;
    g.started = true;
    e.hold = null;
    e.path = { x: [x], y: [y] };
    e.caught = new Set();
    if (!g.add) {
      e.selected = new Set();
      e.bands.forEach((b) => release(b));
    }
    rootRef.current?.setPointerCapture(g.id);
    kick();
  };

  const handleDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    onPointerDown?.(ev);
    if (ev.defaultPrevented || ev.button !== 0) return;
    const target = ev.target as HTMLElement;
    if (target.closest(itemSelector) || target.closest("button, a, input, textarea, select, [data-lasso-ignore]")) return;
    const e = engine();
    measure(e, itemSelector);
    const p = local(ev);
    const insideBand = e.bands.some((b) => !b.dying && inside(b.x, b.y, N, p.x, p.y));
    gesture.current = { id: ev.pointerId, x: p.x, y: p.y, started: false, add: ev.shiftKey || insideBand, timer: 0 };
    if (ev.pointerType === "touch") {
      // On touch a short hold starts the loop, so a plain swipe still scrolls the page.
      e.hold = { x: p.x, y: p.y, t: performance.now() };
      kick();
      gesture.current.timer = window.setTimeout(() => begin(p.x, p.y), 280);
    }
  };

  const handleMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    const e = engine();
    if (!g || g.id !== ev.pointerId) return;
    const p = local(ev);
    if (!g.started) {
      if (Math.hypot(p.x - g.x, p.y - g.y) < 5) return;
      if (ev.pointerType === "touch") {
        // Moved before the hold finished: it's a scroll.
        window.clearTimeout(g.timer);
        e.hold = null;
        gesture.current = null;
        return;
      }
      begin(g.x, g.y);
    }
    const path = e.path;
    if (!path) return;
    const lx = path.x[path.x.length - 1];
    const ly = path.y[path.y.length - 1];
    if (Math.hypot(p.x - lx, p.y - ly) < 3) return;
    path.x.push(p.x);
    path.y.push(p.y);
    // Caught as you go: anything whose middle is inside the loop so far.
    const caught = new Set<string>();
    if (path.x.length > 2) for (const it of e.items) if (inside(path.x, path.y, path.x.length, it.x + it.w / 2, it.y + it.h / 2)) caught.add(it.id);
    if (e.sound && caught.size > e.caught.size) playSound("pop", 0.15);
    e.caught = caught;
    kick();
  };

  const handleUp = (ev: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    const e = engine();
    if (!g || g.id !== ev.pointerId) return;
    window.clearTimeout(g.timer);
    gesture.current = null;
    e.hold = null;
    const path = e.path;
    e.path = null;
    if (!g.started || !path) {
      // A plain click on empty space lets the selection go.
      if (ev.type === "pointerup" && e.selected.size) letGo();
      kick();
      return;
    }
    const caughtNow = e.caught;
    const next = g.add ? new Set([...e.selected, ...caughtNow]) : new Set(caughtNow);
    e.caught = new Set();
    let area = 0;
    for (let i = 0, j = path.x.length - 1; i < path.x.length; j = i++) area += (path.x[j] + path.x[i]) * (path.y[j] - path.y[i]);
    if (Math.abs(area) / 2 < 400 || next.size === 0) {
      e.selected = next;
      rebuild(e);
      commit(next);
      kick();
      return;
    }
    e.selected = next;
    rebuild(e, { xs: path.x, ys: path.y, ids: caughtNow });
    commit(next);
    kick();
  };

  const letGo = () => {
    const e = engine();
    e.selected = new Set();
    e.bands.forEach((b) => {
      release(b);
      if (e.reduced) b.alpha = 0;
    });
    if (e.sound) playSound("tick", 0.2);
    commit(new Set());
    kick();
  };

  const handleKey = (ev: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(ev);
    if (ev.key === "Escape" && engine().selected.size) {
      ev.stopPropagation();
      letGo();
    }
  };

  // Selected items carry an attribute your styles can use.
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const set = new Set(ids);
    root.querySelectorAll<HTMLElement>(itemSelector).forEach((el) => {
      if (set.has(el.dataset.lassoId ?? "")) el.setAttribute("data-lasso-selected", "");
      else el.removeAttribute("data-lasso-selected");
    });
  }, [ids, itemSelector, children]);

  const count = ids.length;
  return (
    <div
      ref={rootRef}
      className={`relative select-none ${className}`}
      style={style}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onKeyDown={handleKey}
      {...props}
    >
      <span ref={(el) => void (probes.current[0] = el)} hidden style={{ color: color ?? "var(--primary)" }} />
      <span ref={(el) => void (probes.current[1] = el)} hidden className="text-background" />
      {children}
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute z-10"
        style={{ left: -OVER, top: -OVER, width: `calc(100% + ${OVER * 2}px)`, height: `calc(100% + ${OVER * 2}px)` }}
      />
      <div
        ref={chipRef}
        className="absolute left-0 top-0 z-20 flex h-8 items-center gap-1 rounded-full bg-foreground pl-3 pr-1 text-[12.5px] font-medium text-background"
        style={{ opacity: 0, pointerEvents: "none", transition: `opacity 220ms ${EASE}`, willChange: "transform" }}
        data-lasso-ignore
      >
        <span className="tabular-nums">
          <NumberRoll value={count} />
        </span>
        <span>{label(count)}</span>
        <button
          type="button"
          aria-label="Clear selection"
          onClick={letGo}
          className={`ml-1 grid size-6 cursor-pointer place-items-center rounded-full hover:bg-[color-mix(in_oklab,var(--background)_20%,var(--foreground))] ${INTERACTION_PRESS} ${INTERACTION_FOCUS}`}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
