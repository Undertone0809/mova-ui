"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/time-overlap).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";

/* --- Internal helper: text-morph --- */
/* ─────────────────────────────────────────────────────────
 * TEXT MORPH: text that changes the way it should
 *
 *   shared   letters both texts share stay alive and slide to
 *            their new place ("Save" → "Saving" keeps "Sav")
 *   new      letters that weren't there rise in out of a blur,
 *            one after another
 *   gone     letters that leave lift away and blur out where
 *            they stood
 *   width    the box eases to its new width, so a button or
 *            pill holding it resizes with it
 *
 * Texts with little in common crossfade as a whole instead of
 * flinging single letters across. The real text is always
 * there for screen readers.
 * ───────────────────────────────────────────────────────── */

interface TextMorphProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  children: string;
  /** Morph time in ms. */
  duration?: number;
  /** Where new letters come from: below ("up") or above ("down"). */
  direction?: "up" | "down";
  /** Ease the box's width too; turn off for text that wraps. */
  animateWidth?: boolean;
}

type Glyph = { key: number; char: string };
type Leaving = Glyph & { x: number; y: number };

const __text_morph_EASE = "cubic-bezier(0.16,1,0.3,1)";

const __text_morph_reducedQuery = "(prefers-reduced-motion: reduce)";
const __text_morph_subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(__text_morph_reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const __text_morph_useReducedMotion = () =>
  React.useSyncExternalStore(
    __text_morph_subscribeReduced,
    () => window.matchMedia(__text_morph_reducedQuery).matches,
    () => false,
  );

/** Keep the letters two texts share (longest common subsequence); everything else is new. */
function morph(previous: Glyph[], text: string, nextKey: () => number): Glyph[] {
  const a = previous.map((g) => g.char);
  const b = Array.from(text);
  const fresh = () => b.map((char) => ({ key: nextKey(), char }));
  if (!a.length || !b.length) return fresh();

  const dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);

  // Too little in common reads as two different words: crossfade them instead.
  if (dp[0][0] < Math.min(a.length, b.length) * 0.5) return fresh();

  const out: Glyph[] = [];
  let i = 0;
  let j = 0;
  while (j < b.length) {
    if (i < a.length && a[i] === b[j]) {
      out.push(previous[i++]);
      j++;
    } else if (i < a.length && dp[i + 1][j] >= dp[i][j + 1]) i++;
    else out.push({ key: nextKey(), char: b[j++] });
  }
  return out;
}

function LeavingGlyph({ glyph, lift, duration, onDone }: { glyph: Leaving; lift: number; duration: number; onDone: (key: number) => void }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const animation = el.animate(
      [
        { opacity: 1, filter: "blur(0px)", transform: "none" },
        { opacity: 0, filter: "blur(4px)", transform: `translateY(${lift}em)` },
      ],
      { duration: duration * 0.6, easing: __text_morph_EASE, fill: "forwards" },
    );
    animation.onfinish = () => onDone(glyph.key);
    return () => animation.cancel();
  }, [glyph.key, lift, duration, onDone]);
  return (
    <span ref={ref} aria-hidden="true" className="pointer-events-none absolute whitespace-pre" style={{ left: glyph.x, top: glyph.y }}>
      {glyph.char}
    </span>
  );
}

function TextMorph({ children: text, duration = 460, direction = "up", animateWidth = true, className = "", ...props }: TextMorphProps) {
  const reduced = __text_morph_useReducedMotion();
  const counter = React.useRef(text.length);
  const nextKey = React.useCallback(() => ++counter.current, []);
  const [glyphs, setGlyphs] = React.useState<Glyph[]>(() => Array.from(text).map((char, i) => ({ key: i + 1, char })));
  const [leaving, setLeaving] = React.useState<Leaving[]>([]);
  const rootRef = React.useRef<HTMLSpanElement>(null);
  const els = React.useRef(new Map<number, HTMLSpanElement>());
  const before = React.useRef<{ at: Map<number, { x: number; y: number }>; width: number } | null>(null);
  const rise = direction === "up" ? 0.35 : -0.35;

  // 1. The text changed: note where every letter stands, then work out which letters stay.
  React.useLayoutEffect(() => {
    if (text === glyphs.map((g) => g.char).join("")) return;
    const root = rootRef.current;
    if (!root || reduced) {
      setLeaving([]);
      setGlyphs(Array.from(text).map((char) => ({ key: nextKey(), char })));
      return;
    }
    const box = root.getBoundingClientRect();
    const at = new Map<number, { x: number; y: number }>();
    els.current.forEach((el, key) => {
      const r = el.getBoundingClientRect();
      at.set(key, { x: r.left - box.left, y: r.top - box.top });
    });
    before.current = { at, width: box.width };
    const next = morph(glyphs, text, nextKey);
    const kept = new Set(next.map((g) => g.key));
    setLeaving((l) => [...l, ...glyphs.filter((g) => !kept.has(g.key)).map((g) => ({ ...g, ...(at.get(g.key) ?? { x: 0, y: 0 }) }))]);
    setGlyphs(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, reduced]);

  // 2. The new letters are in place: glide the ones that stayed, raise the new ones, ease the width.
  React.useLayoutEffect(() => {
    const prev = before.current;
    const root = rootRef.current;
    if (!prev || !root) return;
    before.current = null;
    const box = root.getBoundingClientRect();
    let order = 0;
    for (const g of glyphs) {
      const el = els.current.get(g.key);
      if (!el) continue;
      const from = prev.at.get(g.key);
      if (from) {
        const r = el.getBoundingClientRect();
        const dx = from.x - (r.left - box.left);
        const dy = from.y - (r.top - box.top);
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)
          el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration, easing: __text_morph_EASE });
      } else {
        el.animate(
          [
            { opacity: 0, filter: "blur(4px)", transform: `translateY(${rise}em)` },
            { opacity: 1, filter: "blur(0px)", transform: "none" },
          ],
          { duration, easing: __text_morph_EASE, delay: Math.min(order++ * 16, 160), fill: "backwards" },
        );
      }
    }
    if (animateWidth && Math.abs(prev.width - box.width) > 0.5) {
      // Hold the words on one line while the box is narrower than them, or "No credits left" would wrap mid-morph.
      root.style.whiteSpace = "nowrap";
      const resize = root.animate([{ width: `${prev.width}px` }, { width: `${box.width}px` }], { duration, easing: __text_morph_EASE });
      resize.onfinish = resize.oncancel = () => {
        root.style.whiteSpace = "";
      };
    }
  }, [glyphs, duration, rise, animateWidth]);

  const done = React.useCallback((key: number) => setLeaving((l) => l.filter((g) => g.key !== key)), []);

  // Words stay unbroken; lines may only wrap at spaces.
  const words: Glyph[][] = [];
  for (const g of glyphs) {
    if (g.char === " " || !words.length || words[words.length - 1][0]?.char === " ") words.push([g]);
    else words[words.length - 1].push(g);
  }

  return (
    <span ref={rootRef} className={`relative inline-block ${className}`} {...props}>
      <span className="sr-only">{text}</span>
      {words.map((word, w) => (
        <span key={w} aria-hidden="true" className="inline-block whitespace-pre">
          {word.map((g) => (
            <span
              key={g.key}
              ref={(el) => {
                if (el) els.current.set(g.key, el);
                else els.current.delete(g.key);
              }}
              className="inline-block"
            >
              {g.char}
            </span>
          ))}
        </span>
      ))}
      {leaving.map((g) => (
        <LeavingGlyph key={`out-${g.key}`} glyph={g} lift={-rise} duration={duration} onDone={done} />
      ))}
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

/* ─────────────────────────────────────────────────────────
 * TIME OVERLAP: when can everyone make it?
 *
 *   days       each person is a strip of one day in your time,
 *              drawn in hairline marks: lit in their colour while
 *              they're at work, faint while they're not
 *   overlap    where everyone is at work at once, a line runs along
 *              the ruler above the strips
 *   drag       a glass band the length of the meeting crosses every
 *              strip; drag it and each person's local time ticks
 *              beside their row as it moves
 *   settle     let go near the overlap and the band glides into it
 *              and settles; anywhere else it lands on the nearest
 *              quarter hour
 *   status     the header says whether everyone is in hours, or who
 *              isn't; their time turns amber
 *
 * The band moves by transform while you drag; the times change once
 * per quarter hour and React re-renders only then. The day is drawn
 * once per set of people.
 * ───────────────────────────────────────────────────────── */

export interface OverlapPerson {
  id: string;
  name: string;
  /** IANA time zone, e.g. "Europe/Lisbon". */
  timeZone: string;
  /** Working hours in their own time, [start, end) in hours. Defaults to 9–17. */
  hours?: [number, number];
  /** Any CSS colour. Defaults to your chart colours in turn. */
  color?: string;
}

export interface TimeOverlapProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title" | "defaultValue" | "onChange"> {
  people: OverlapPerson[];
  /** The meeting's start. Controlled or not. */
  value?: Date | number;
  defaultValue?: Date | number;
  onValueChange?: (start: Date) => void;
  /** Minutes. */
  duration?: number;
  /** The day shown, in your time zone. Defaults to today. */
  day?: Date | number;
  /** The time zone the day is laid out in. Defaults to the visitor's. */
  timeZone?: string;
  title?: string;
  locales?: string | string[];
}

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const SLOT = 15 * 60_000;
const SLOTS = 96;
const SNAP_REACH = 6; // slots: let go within 90 minutes of the overlap and the band goes into it
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);
const subscribeNothing = () => () => {};
const useHydrated = () => React.useSyncExternalStore(subscribeNothing, () => true, () => false);
// Today, read once in the browser and never while rendering on the server (prerendering refuses a moving clock).
let firstNow: number | undefined;
const readNow = () => (firstNow ??= Date.now());
const useNow = () => React.useSyncExternalStore(subscribeNothing, readNow, () => null);

const formats = new Map<string, Intl.DateTimeFormat>();
function fmt(key: string, make: () => Intl.DateTimeFormat) {
  let f = formats.get(key);
  if (!f) formats.set(key, (f = make()));
  return f;
}
/** Minutes past midnight in a time zone, and that zone's offset from UTC in ms. */
function clock(ms: number, timeZone: string) {
  const parts = fmt(`p|${timeZone}`, () =>
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }),
  ).formatToParts(ms);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  return { minutes: (get("hour") % 24) * 60 + get("minute"), offset: asUtc - Math.floor(ms / 60_000) * 60_000, y: get("year"), m: get("month"), d: get("day") };
}
/** The instant the day starts in a time zone. */
function dayStart(at: number, timeZone: string) {
  const { y, m, d } = clock(at, timeZone);
  const guess = Date.UTC(y, m - 1, d);
  return guess - clock(guess, timeZone).offset;
}
const inHours = (minutes: number, [a, b]: [number, number]) => (a <= b ? minutes >= a * 60 && minutes < b * 60 : minutes >= a * 60 || minutes < b * 60);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function TimeOverlap({
  people,
  value: valueProp,
  defaultValue,
  onValueChange,
  duration = 60,
  day,
  timeZone: zoneProp,
  title = "Find a time",
  locales,
  className = "",
  ...props
}: TimeOverlapProps) {
  const reduced = useReducedMotion();
  const hydrated = useHydrated();
  const locale = locales ?? (hydrated ? undefined : "en-US");
  // Times depend on the visitor's zone and clock: lay the day out once mounted.
  const zone = zoneProp ?? (hydrated ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC");
  const now = useNow();
  const start = React.useMemo(() => dayStart(day === undefined ? (now ?? 0) : +day, zone), [day, now, zone]);
  const span = clamp(Math.round(duration / 15), 1, SLOTS);

  // Who is at work in each quarter hour, and where everyone is.
  const grid = React.useMemo(
    () => people.map((p) => Array.from({ length: SLOTS }, (_, i) => inHours(clock(start + i * SLOT, p.timeZone).minutes, p.hours ?? [9, 17]))),
    [people, start],
  );
  const runs = React.useMemo(() => {
    const out: [number, number][] = [];
    let from = -1;
    for (let i = 0; i <= SLOTS; i++) {
      const all = i < SLOTS && grid.length > 0 && grid.every((g) => g[i]);
      if (all && from < 0) from = i;
      if (!all && from >= 0) {
        out.push([from, i]);
        from = -1;
      }
    }
    return out;
  }, [grid]);

  const controlled = valueProp !== undefined;
  const toSlot = React.useCallback((v: Date | number | undefined) => (v === undefined ? null : clamp(Math.round((+v - start) / SLOT), 0, SLOTS - span)), [start, span]);
  const firstFit = runs.find(([a, b]) => b - a >= span)?.[0] ?? 36;
  const [own, setOwn] = React.useState<number | null>(null);
  const slot = (controlled ? toSlot(valueProp) : (own ?? toSlot(defaultValue))) ?? firstFit;
  // While dragging, what the band is over (re-rendered once per quarter hour).
  const [preview, setPreview] = React.useState<number | null>(null);
  const shown = preview ?? slot;

  const trackRef = React.useRef<HTMLDivElement>(null);
  const bandRef = React.useRef<HTMLDivElement>(null);
  const pitch = React.useRef(0);
  const spring = React.useRef<Spring | null>(null);
  const drag = React.useRef<{ id: number; x0: number; s0: number; samples: PointerSample[]; moved: boolean } | null>(null);

  const paint = React.useCallback(() => {
    const band = bandRef.current;
    if (band && spring.current) band.style.transform = `translateX(${spring.current.get() * pitch.current}px)`;
  }, []);

  React.useLayoutEffect(() => {
    spring.current = createSpring(slot, { stiffness: 300, damping: 30 }, paint, 0.002);
    return () => spring.current?.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paint]);

  React.useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      pitch.current = track.clientWidth / SLOTS;
      paint();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [paint]);

  // The band follows the value when nothing is holding it.
  React.useEffect(() => {
    const s = spring.current;
    if (!s || drag.current) return;
    if (reduced) s.jump(slot);
    else s.set(slot);
  }, [slot, reduced]);

  const commit = (next: number) => {
    if (!controlled) setOwn(next);
    if (next !== slot) onValueChange?.(new Date(start + next * SLOT));
  };

  /** Where a band let go near `at` should come to rest. */
  const settle = (at: number) => {
    const free = clamp(Math.round(at), 0, SLOTS - span);
    let best: number | null = null;
    for (const [a, b] of runs) {
      if (b - a < span) continue;
      const inside = clamp(at, a, b - span);
      if (Math.abs(inside - at) <= SNAP_REACH && (best === null || Math.abs(inside - at) < Math.abs(best - at))) best = Math.round(inside);
    }
    return best ?? free;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !pitch.current) return;
    const s = spring.current!;
    const r = trackRef.current!.getBoundingClientRect();
    const scale = r.width / (trackRef.current!.clientWidth || 1);
    const at = (e.clientX - r.left) / scale / pitch.current;
    const onBand = at >= s.get() && at <= s.get() + span;
    // Pressing the strips away from the band brings the band to the pointer.
    const s0 = onBand ? s.get() : clamp(at - span / 2, 0, SLOTS - span);
    if (!onBand) {
      s.set(s0);
      if (reduced) s.jump(s0);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x0: e.clientX / scale, s0, samples: [], moved: !onBand };
    samplePointer(drag.current.samples, e.clientX / scale, e.timeStamp);
    setPreview(clamp(Math.round(s0), 0, SLOTS - span));
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const r = trackRef.current!.getBoundingClientRect();
    const scale = r.width / (trackRef.current!.clientWidth || 1);
    const x = e.clientX / scale;
    if (Math.abs(x - d.x0) > 3) d.moved = true;
    samplePointer(d.samples, x, e.timeStamp);
    const raw = d.s0 + (x - d.x0) / pitch.current;
    const max = SLOTS - span;
    // Past either end of the day the band gives a little, then stops.
    const soft = raw < 0 ? raw * 0.25 : raw > max ? max + (raw - max) * 0.25 : raw;
    spring.current!.jump(soft);
    const q = clamp(Math.round(raw), 0, max);
    setPreview((p) => (p === q ? p : q));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const s = spring.current!;
    const v = releaseVelocity(d.samples, e.timeStamp);
    const projected = s.get() + projectInertia(0, v, 0.12) / pitch.current;
    const target = settle(projected);
    s.push((v * 1000) / pitch.current);
    if (reduced) s.jump(target);
    else s.set(target);
    setPreview(null);
    commit(target);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const max = SLOTS - span;
    const keys: Record<string, number> = { ArrowLeft: slot - 1, ArrowRight: slot + 1, PageUp: slot + 4, PageDown: slot - 4, Home: 0, End: max };
    if (!(e.key in keys)) return;
    e.preventDefault();
    commit(clamp(keys[e.key], 0, max));
  };

  // Readouts.
  const time = (ms: number, tz: string) => fmt(`t|${tz}|${locale}`, () => new Intl.DateTimeFormat(locale, { timeZone: tz, hour: "numeric", minute: "2-digit" })).format(ms);
  const at = start + shown * SLOT;
  const out = people.filter((_, i) => !grid[i].slice(shown, shown + span).every(Boolean));
  const status = !people.length ? "" : out.length === 0 ? `Everyone’s in hours` : out.length === 1 ? `${out[0].name} is outside hours` : `${out.length} people outside hours`;
  const longest = runs.reduce((m, [a, b]) => Math.max(m, b - a), 0);
  const hoursText = (slots: number) => (slots % 4 === 0 ? `${slots / 4} h` : `${Math.floor(slots / 4) ? `${Math.floor(slots / 4)} h ` : ""}${(slots % 4) * 15} min`);
  const colorOf = (p: OverlapPerson, i: number) => p.color ?? `color-mix(in oklab, var(--chart-${(i % 5) + 1}, var(--primary)) 80%, var(--foreground))`;

  return (
    <div className={`w-full rounded-[20px] bg-background shadow-[0_0_0_1px_var(--border)] ${className}`} {...props}>
      <div aria-hidden="true" data-natural-width className="grid h-0" style={{ gridTemplateColumns: "minmax(0, 520px)" }} />
      <div className="@container w-full p-4 @md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <p className="truncate text-[12.5px] text-muted-foreground">{title}</p>
            <p className="mt-1 whitespace-nowrap text-[15px] font-medium tracking-[-0.02em] text-foreground tabular-nums @md:text-[17px]" suppressHydrationWarning>
              {hydrated ? `${time(at, zone)} – ${time(at + span * SLOT, zone)}` : " "}
            </p>
          </div>
          <p className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium">
            <span className={`size-1.5 rounded-full transition-colors duration-300 ${out.length ? "bg-amber-500" : "bg-emerald-500"}`} />
            <span className={out.length ? "text-amber-600 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}>
              <TextMorph>{status}</TextMorph>
            </span>
          </p>
        </div>

        <div className="mt-4 grid grid-cols-[minmax(0,60px)_minmax(0,1fr)_auto] items-center gap-x-2.5 @md:grid-cols-[minmax(0,96px)_minmax(0,1fr)_auto] @md:gap-x-3">
          {/* The ruler: your day, and where everyone overlaps. */}
          <span className="text-[11px] text-muted-foreground">{longest ? hoursText(longest) : "No"} overlap</span>
          <div className="relative h-5" aria-hidden="true">
            {[0, 6, 12, 18].map((h) => (
              <span key={h} className={`absolute top-0 -translate-x-1/2 whitespace-nowrap text-[10.5px] tabular-nums text-muted-foreground first:translate-x-0 ${h % 12 ? "@max-[24rem]:hidden" : ""}`} style={{ left: `${(h / 24) * 100}%` }} suppressHydrationWarning>
                {hydrated ? fmt(`h|${zone}|${locale}`, () => new Intl.DateTimeFormat(locale, { timeZone: zone, hour: "numeric" })).format(start + h * 4 * SLOT) : ""}
              </span>
            ))}
            {runs.map(([a, b]) => (
              <span key={a} className="absolute bottom-0.5 h-[3px] rounded-full bg-emerald-500" style={{ left: `${(a / SLOTS) * 100}%`, width: `${((b - a) / SLOTS) * 100}%` }} />
            ))}
          </div>
          <span />

          {people.map((p, i) => (
            <Row key={p.id} row={i + 2} person={p} color={colorOf(p, i)} slots={grid[i]} local={hydrated ? time(at, p.timeZone) : ""} out={out.includes(p)} />
          ))}

          {/* The band: over the strips, the length of the meeting. */}
          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label={`${title}, ${duration} minutes`}
            aria-valuemin={0}
            aria-valuemax={SLOTS - span}
            aria-valuenow={slot}
            aria-valuetext={hydrated ? `${time(start + slot * SLOT, zone)}. ${status}` : undefined}
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={`relative cursor-grab touch-pan-y self-stretch rounded-[10px] active:cursor-grabbing ${FOCUS}`}
            style={{ gridColumn: 2, gridRow: `2 / span ${Math.max(1, people.length)}` }}
          >
            <div
              ref={bandRef}
              aria-hidden="true"
              className="absolute inset-y-0 left-0 rounded-[9px] transition-[box-shadow,background-color] duration-300"
              style={{
                width: `${(span / SLOTS) * 100}%`,
                background: "color-mix(in oklab, var(--foreground) 6%, transparent)",
                boxShadow: out.length
                  ? "inset 0 0 0 1.5px color-mix(in oklab, var(--foreground) 30%, transparent)"
                  : "inset 0 0 0 1.5px color-mix(in oklab, var(--color-emerald-500, #10b981) 85%, var(--foreground))",
                transitionTimingFunction: EASE,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

const Row = React.memo(function Row({ row, person, color, slots, local, out }: { row: number; person: OverlapPerson; color: string; slots: boolean[]; local: string; out: boolean }) {
  const city = person.timeZone.split("/").pop()?.replace(/_/g, " ") ?? person.timeZone;
  return (
    <>
      <div className="flex h-9 min-w-0 flex-col justify-center" style={{ gridRow: row, gridColumn: 1 }}>
        <p className="truncate text-[12.5px] font-medium leading-tight text-foreground">{person.name}</p>
        <p className="truncate text-[11px] leading-tight text-muted-foreground">{city}</p>
      </div>
      <Strip slots={slots} color={color} row={row} />
      <p className={`h-9 min-w-[40px] whitespace-nowrap text-right text-[11.5px] leading-9 tabular-nums @md:min-w-[52px] @md:text-[12px] transition-colors duration-300 ${out ? "text-amber-600 dark:text-amber-400" : "text-foreground"}`} style={{ gridRow: row, gridColumn: 3 }} suppressHydrationWarning>
        {local}
      </p>
    </>
  );
});

/** One day in hairline marks, one every half hour: their colour at work, faint otherwise. */
const Strip = React.memo(function Strip({ slots, color, row }: { slots: boolean[]; color: string; row: number }) {
  const marks = [];
  for (let i = 0; i < SLOTS; i += 2) marks.push(slots[i]);
  return (
    <div aria-hidden="true" className="flex h-9 items-center" style={{ gridRow: row, gridColumn: 2 }}>
      {marks.map((on, i) => (
        <span key={i} className="flex h-5 flex-1 justify-center">
          <span className="w-[2px] rounded-full" style={{ background: on ? color : "color-mix(in oklab, var(--foreground) 11%, transparent)", height: on ? "100%" : "55%", marginTop: on ? 0 : "auto" }} />
        </span>
      ))}
    </div>
  );
});
