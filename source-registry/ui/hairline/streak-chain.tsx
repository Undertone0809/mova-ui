"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/streak-chain).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";
import { Snowflake } from "lucide-react";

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
    <span className="relative inline-block [clip-path:inset(0)]">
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
    <span className={`inline-block ${entering ? "[clip-path:inset(0)] animate-[ui-col-in_500ms_cubic-bezier(0.16,1,0.3,1)_both]" : ""}`}>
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
          <span key={`out-${c.key}`} className="inline-block [clip-path:inset(0)] animate-[ui-col-out_400ms_cubic-bezier(0.16,1,0.3,1)_forwards]">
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
 * STREAK CHAIN: "don't break the chain", drawn big enough to care
 *
 *   chain     every day is a ring, joined to the next: done days in
 *             your colours, a frozen day pale with a frost mark that
 *             still holds, a missed day broken off and fallen
 *   today     today's ring hangs open off the end of the chain and
 *             sways a little, with the time left to save it under
 *   forge     complete today and the ring swings up and closes, your
 *             colour pours round it from the joint while sparks
 *             flick off, then the whole chain moves along one ring and
 *             tomorrow's empty ring slides in at the end: the chain
 *             visibly grew
 *   ahead     under the chain, the next milestone and how many days
 *             to it; at a milestone a glint runs the length of it
 *
 * The days are yours: pass the history, whether today is done, when
 * today ends and the freezes left. onCompleteToday saves it; if it
 * throws, the ring swings open again.
 * ───────────────────────────────────────────────────────── */

export type StreakDay = "done" | "missed" | "frozen";

export interface StreakChainProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Days before today, oldest first. */
  history: StreakDay[];
  /** Whether today is done, controlled; or leave it to the chain with defaultToday. */
  today?: boolean;
  defaultToday?: boolean;
  /** Save today. Throw or reject to undo it on screen. */
  onCompleteToday?: () => Promise<unknown> | void;
  /** When today ends, for "5h 12m left". */
  deadline?: Date | string | number;
  /** Streak freezes still available. */
  freezes?: number;
  /** The longest streak so far. */
  best?: number;
  /** Milestones to count toward. */
  milestones?: number[];
  /** Today's date, YYYY-MM-DD, for the day letters under the rings. */
  date?: string;
  title?: string;
  /** The button's words. */
  actionLabel?: string;
  /** The chain's two colours: any CSS colours. */
  colors?: [string, string];
  locale?: string;
}

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const DEFAULT_COLORS: [string, string] = ["var(--chart-5, var(--primary))", "var(--chart-2, var(--primary))"];
const MILESTONES = [7, 14, 30, 60, 100, 365];
const OPEN_ANGLE = 26;
const OPEN_GAP = 30;
const MS = 86_400_000;
const TICKS = "repeating-linear-gradient(to right, #000 0 2px, transparent 2px 4px)";

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);

const mix = (color: string, amount: number, into = "transparent") => `color-mix(in oklab, ${color} ${amount}%, ${into})`;

/** A stadium traced clockwise from its rightmost point, so a gap there opens the ring away from the chain. */
function stadium(cx: number, cy: number, w: number, h: number) {
  const r = h / 2;
  const x1 = cx - w / 2;
  const x2 = cx + w / 2;
  return `M ${x2} ${cy} A ${r} ${r} 0 0 1 ${x2 - r} ${cy + r} L ${x1 + r} ${cy + r} A ${r} ${r} 0 0 1 ${x1} ${cy} A ${r} ${r} 0 0 1 ${x1 + r} ${cy - r} L ${x2 - r} ${cy - r} A ${r} ${r} 0 0 1 ${x2} ${cy}`;
}

export function StreakChain({
  history,
  today: todayProp,
  defaultToday = false,
  onCompleteToday,
  deadline,
  freezes,
  best,
  milestones = MILESTONES,
  date,
  title = "Daily streak",
  actionLabel = "Complete today",
  colors = DEFAULT_COLORS,
  locale = "en-US",
  className = "",
  ...props
}: StreakChainProps) {
  const reduced = useReducedMotion();
  const [own, setOwn] = React.useState(defaultToday);
  const [optimistic, setOptimistic] = React.useState<boolean | null>(null);
  const done = optimistic ?? todayProp ?? own;
  // The chain grows a ring once the forge has played; already done on arrival, it has grown.
  const [grown, setGrown] = React.useState(done);
  if (!done && grown) setGrown(false);
  const [width, setWidth] = React.useState(0);
  const [now, setNow] = React.useState<number | null>(null);
  const [said, setSaid] = React.useState("");
  const [colorA, colorB] = colors;

  const rootRef = React.useRef<HTMLDivElement>(null);
  const boxRef = React.useRef<HTMLDivElement>(null);
  const chainRef = React.useRef<SVGGElement>(null);
  const todayRef = React.useRef<SVGGElement>(null);
  const todayPath = React.useRef<SVGPathElement>(null);
  const pourPath = React.useRef<SVGPathElement>(null);
  const sparkRef = React.useRef<SVGGElement>(null);
  const ringRefs = React.useRef<(SVGGElement | null)[]>([]);
  const springs = React.useRef<{ angle: Spring | null; gap: Spring | null }>({ angle: null, gap: null });
  const geo = React.useRef({ pivotX: 0, pivotY: 0, sway: 0, frame: 0, onScreen: false });
  const timer = React.useRef(0);

  // Done days back from today; a frozen day keeps the streak alive without adding to it.
  let streak = done ? 1 : 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i] === "missed") break;
    if (history[i] === "done") streak++;
  }
  const next = milestones.find((m) => m > streak) ?? null;
  const prevMilestone = [...milestones].reverse().find((m) => m <= streak) ?? 0;

  React.useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => setWidth((w) => (w === box.offsetWidth ? w : box.offsetWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // The clock for "left today": a minute is plenty.
  React.useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const every = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
    };
  }, []);

  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  // As many rings as fit at a size you can see, today (and tomorrow, once grown) at the end.
  const slots = Math.max(5, Math.min(9, Math.round((width || 320) / 46)));
  type Slot = StreakDay | "today" | "tomorrow";
  const days: Slot[] = grown ? [...history.slice(-(slots - 2)), "today", "tomorrow"] : [...history.slice(-(slots - 1)), "today"];
  const n = days.length;
  const P = (width || 320) / n;
  const ringW = P * 0.74;
  const ringH = Math.min(P * 0.52, 30);
  const stroke = Math.max(3, Math.min(5, P * 0.1));
  const H = Math.ceil(ringH * 2.4 + 8);
  const cy = ringH * 0.9 + 4;
  const todayIndex = days.indexOf("today");
  const colorAt = (i: number) => mix(colorA, Math.round(100 - (n > 1 ? i / (n - 1) : 1) * 100), colorB);
  const cxOf = (i: number) => (i + 0.5) * P;

  // Today's ring: an angle and a gap on springs, plus a small sway while it waits, written straight to the SVG.
  const paintToday = React.useCallback(() => {
    const g = todayRef.current;
    const p = todayPath.current;
    const { angle, gap } = springs.current;
    if (!g || !p || !angle || !gap) return;
    const a = angle.get() + geo.current.sway;
    const open = Math.max(0, gap.get());
    g.setAttribute("transform", `rotate(${a} ${geo.current.pivotX} ${geo.current.pivotY})`);
    p.style.strokeDasharray = `${100 - open} ${open}`;
    p.style.strokeDashoffset = `${-open / 2}`;
  }, []);

  const startDone = React.useRef(done);
  React.useLayoutEffect(() => {
    const s = springs.current;
    s.angle = createSpring(startDone.current ? 0 : OPEN_ANGLE, { stiffness: 300, damping: 12 }, paintToday, 0.02);
    s.gap = createSpring(startDone.current ? 0 : OPEN_GAP, { stiffness: 340, damping: 26 }, paintToday, 0.02);
    paintToday();
    return () => {
      s.angle?.stop();
      s.gap?.stop();
      s.angle = s.gap = null;
    };
  }, [paintToday]);

  React.useLayoutEffect(() => {
    // Today's ring hangs from where it hooks into yesterday's: its left end.
    geo.current.pivotX = cxOf(todayIndex) - ringW / 2 + stroke;
    geo.current.pivotY = cy;
    paintToday();
  });

  React.useEffect(() => {
    const { angle, gap } = springs.current;
    if (!angle || !gap) return;
    if (reduced) {
      angle.jump(done ? 0 : OPEN_ANGLE);
      gap.jump(done ? 0 : OPEN_GAP);
    } else {
      angle.set(done ? 0 : OPEN_ANGLE);
      gap.set(done ? 0 : OPEN_GAP);
    }
  }, [done, reduced]);

  // While today waits, the open ring sways a little, on screen only.
  React.useEffect(() => {
    const g = geo.current;
    const el = rootRef.current;
    if (done || reduced || !el) {
      g.sway = 0;
      paintToday();
      return;
    }
    const loop = (t: number) => {
      g.sway = Math.sin(t / 620) * 3.2;
      paintToday();
      g.frame = g.onScreen ? requestAnimationFrame(loop) : 0;
    };
    const observer = new IntersectionObserver(([entry]) => {
      g.onScreen = entry.isIntersecting;
      if (g.onScreen && !g.frame) g.frame = requestAnimationFrame(loop);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(g.frame);
      g.frame = 0;
      g.sway = 0;
    };
  }, [done, reduced, paintToday]);

  // The chain grows: everything moves along one ring as tomorrow's slides in.
  const grewFrom = React.useRef(grown);
  React.useLayoutEffect(() => {
    if (grewFrom.current === grown) return;
    grewFrom.current = grown;
    if (!grown || reduced) return;
    chainRef.current?.animate([{ transform: `translateX(${P}px)` }, { transform: "translateX(0)" }], { duration: 680, easing: "cubic-bezier(0.65,0,0.35,1)" });
    ringRefs.current[n - 1]?.animate(
      [
        { opacity: 0, transform: "translateX(18px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 620, delay: 120, easing: EASE, fill: "backwards" },
    );
    if (streak === prevMilestone && prevMilestone > 0)
      ringRefs.current.forEach((el, i) =>
        el?.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.5)" }, { filter: "brightness(1)" }], { duration: 520, delay: 700 + i * 50, easing: "ease-in-out" }),
      );
  }, [grown, reduced, P, n, streak, prevMilestone]);

  const forge = () => {
    if (reduced) return;
    // The snap: a kick past closed, colour poured round from the joint, sparks off it.
    springs.current.angle?.push(-150);
    pourPath.current?.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 560, delay: 120, easing: "cubic-bezier(0.4,0,0.2,1)", fill: "backwards" });
    sparkRef.current?.querySelectorAll("line").forEach((l, i) =>
      l.animate(
        [
          { opacity: 0, transform: "scale(0.3)" },
          { opacity: 1, transform: "scale(1)", offset: 0.3 },
          { opacity: 0, transform: "scale(1.7)" },
        ],
        { duration: 520, delay: 140 + i * 22, easing: EASE, fill: "backwards" },
      ),
    );
  };

  const complete = () => {
    if (done) return;
    setOptimistic(true);
    forge();
    setSaid(`Today is done. ${streak + 1}-day streak.`);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setGrown(true), reduced ? 0 : 760);
    const settle = () => {
      if (todayProp === undefined) setOwn(true);
      setOptimistic(null);
    };
    const refuse = () => {
      window.clearTimeout(timer.current);
      setOptimistic(false);
      setGrown(false);
      window.setTimeout(() => setOptimistic(null), 0);
      setSaid("Couldn’t save today. Try again.");
    };
    let result: unknown;
    try {
      result = onCompleteToday?.();
    } catch {
      refuse();
      return;
    }
    if (result && typeof (result as Promise<unknown>).then === "function") (result as Promise<unknown>).then(settle, refuse);
    else settle();
  };

  const letter = (i: number) => {
    if (!date) return "";
    const [y, m, d] = date.split("-").map(Number);
    const day = Date.UTC(y, m - 1, d) + (i - todayIndex) * MS;
    return new Date(day).toLocaleDateString(locale, { weekday: "narrow", timeZone: "UTC" });
  };

  const end = deadline !== undefined ? new Date(deadline).getTime() : null;
  const left = end !== null && now !== null ? Math.max(0, end - now) : null;
  const leftText = left === null ? "" : left < 3_600_000 ? `${Math.max(1, Math.round(left / 60_000))}m left today` : `${Math.floor(left / 3_600_000)}h ${Math.round((left % 3_600_000) / 60_000)}m left today`;
  const urgent = left !== null && left < 3 * 3_600_000 && !done;
  const toNext = next ? next - streak : 0;
  const nextFill = next ? (streak - prevMilestone) / (next - prevMilestone) : 1;
  const ink = mix("var(--foreground)", 26, "var(--border)");

  return (
    <div ref={rootRef} className={`w-full rounded-[22px] bg-background shadow-[0_0_0_1px_var(--border)] ${className}`} {...props}>
      <div aria-hidden="true" data-natural-width className="grid h-0" style={{ gridTemplateColumns: "minmax(0, 400px)" }} />
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[12.5px] text-muted-foreground">{title}</p>
            <p className="mt-1 flex items-baseline gap-1.5 text-foreground">
              <span className="text-[40px] font-medium leading-none tracking-[-0.045em] tabular-nums">
                <NumberRoll value={streak} duration={900} />
              </span>
              <span className="text-[14px] text-muted-foreground">{streak === 1 ? "day" : "days"}</span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 pt-0.5 text-[12px] text-muted-foreground tabular-nums">
            {best !== undefined && (
              <span>
                Best <span className="font-medium text-foreground">{Math.max(best, streak)}</span>
              </span>
            )}
            {freezes !== undefined && (
              <span className="inline-flex items-center gap-1" title="Streak freezes">
                <Snowflake aria-hidden="true" className="size-3.5" style={{ color: "var(--chart-1, var(--primary))" }} />
                <span className="font-medium text-foreground">{freezes}</span> {freezes === 1 ? "freeze" : "freezes"}
              </span>
            )}
          </div>
        </div>

        <div ref={boxRef} className="mt-4 w-full overflow-x-clip">
          {width > 0 && (
            <svg width={width} height={H + (date ? 16 : 0)} viewBox={`0 0 ${width} ${H + (date ? 16 : 0)}`} aria-hidden="true" className="block overflow-visible">
              <g ref={chainRef}>
                {/* The joints between rings: a short bar hooked through each pair, missing where the chain broke. */}
                {days.map((d, i) => {
                  if (i === 0 || d === "tomorrow" || d === "missed" || days[i - 1] === "missed" || (d === "today" && !done)) return null;
                  const x1 = cxOf(i - 1) + ringW / 2 - stroke * 1.4;
                  const x2 = cxOf(i) - ringW / 2 + stroke * 1.4;
                  const frozen = d === "frozen" || days[i - 1] === "frozen";
                  return (
                    <rect
                      key={`j${i}`}
                      x={x1}
                      y={cy - stroke * 0.7}
                      width={Math.max(2, x2 - x1)}
                      height={stroke * 1.4}
                      rx={stroke * 0.7}
                      fill={frozen ? mix("var(--chart-1, var(--primary))", 40, "var(--background)") : colorAt(i)}
                    />
                  );
                })}
                {days.map((d, i) => {
                  if (d === "today") return null;
                  const cx = cxOf(i);
                  const missed = d === "missed";
                  const frozen = d === "frozen";
                  const ghost = d === "tomorrow";
                  const color = missed ? ink : frozen ? mix("var(--chart-1, var(--primary))", 42, "var(--background)") : ghost ? mix("var(--foreground)", 22, "var(--border)") : colorAt(i);
                  return (
                    <g
                      key={`r${i}`}
                      ref={(el) => {
                        ringRefs.current[i] = el;
                      }}
                      transform={missed ? `translate(0 ${ringH * 0.55}) rotate(14 ${cx} ${cy})` : undefined}
                    >
                      <path
                        d={stadium(cx, cy, ringW, ringH)}
                        pathLength={100}
                        fill="none"
                        stroke={color}
                        strokeWidth={stroke}
                        strokeLinecap="round"
                        style={missed ? { strokeDasharray: "72 28", strokeDashoffset: 10 } : ghost ? { strokeDasharray: "5 5" } : undefined}
                      />
                      {frozen && <Snow cx={cx} cy={cy} r={ringH * 0.24} />}
                    </g>
                  );
                })}

                {/* Today: hanging open off the end, or forged shut. */}
                <g
                  ref={(el) => {
                    todayRef.current = el;
                    ringRefs.current[todayIndex] = el;
                  }}
                >
                  <path
                    ref={todayPath}
                    d={stadium(cxOf(todayIndex), cy, ringW, ringH)}
                    pathLength={100}
                    fill="none"
                    stroke={done ? colorAt(todayIndex) : ink}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    style={{ transition: reduced ? "none" : `stroke 300ms ${EASE} 500ms` }}
                  />
                  <path
                    ref={pourPath}
                    d={stadium(cxOf(todayIndex), cy, ringW, ringH)}
                    pathLength={100}
                    fill="none"
                    stroke={`url(#streak-pour)`}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    style={{ strokeDasharray: 100, strokeDashoffset: done ? 0 : 100, opacity: done ? 1 : 0, transition: `opacity 1ms linear ${done ? 0 : 300}ms` }}
                  />
                </g>
                <defs>
                  <linearGradient id="streak-pour" x1="0" x2="1">
                    <stop offset="0" stopColor={colorA} />
                    <stop offset="1" stopColor={colorB} />
                  </linearGradient>
                </defs>
              </g>

              <g ref={sparkRef} stroke={colorB} strokeWidth={1.6} strokeLinecap="round">
                {[-80, -45, -12, 20, 55].map((deg) => {
                  const a = (deg * Math.PI) / 180;
                  const x = cxOf(todayIndex) - ringW / 2 + stroke;
                  return (
                    <line
                      key={deg}
                      x1={x - Math.cos(a) * ringH * 0.7}
                      y1={cy + Math.sin(a) * ringH * 0.7}
                      x2={x - Math.cos(a) * ringH * 1.15}
                      y2={cy + Math.sin(a) * ringH * 1.15}
                      style={{ opacity: 0, transformBox: "view-box", transformOrigin: `${x}px ${cy}px` }}
                    />
                  );
                })}
              </g>

              {date &&
                days.map((d, i) => (
                  <text
                    key={`l${i}`}
                    x={cxOf(i)}
                    y={H + 11}
                    textAnchor="middle"
                    className={`text-[10px] ${d === "today" ? "fill-foreground font-semibold" : "fill-muted-foreground"}`}
                  >
                    {d === "today" ? "Today" : letter(i)}
                  </text>
                ))}
            </svg>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 text-[12px] tabular-nums">
          <span className={urgent ? "font-medium text-amber-600 dark:text-amber-400" : "text-muted-foreground"}>
            <TextMorph>{done ? "Saved for today" : leftText || "Today is still open"}</TextMorph>
          </span>
          {next && (
            <span className="text-muted-foreground">
              <span className="font-medium text-foreground">
                <NumberRoll value={toNext} duration={700} direction="down" />
              </span>{" "}
              {toNext === 1 ? "day" : "days"} to {next}
            </span>
          )}
        </div>
        {next && (
          <div aria-hidden="true" className="relative mt-1.5 h-2">
            <div className="absolute inset-0" style={{ background: mix("var(--foreground)", 14), maskImage: TICKS, WebkitMaskImage: TICKS }} />
            <div
              className="absolute inset-0 origin-left"
              style={{
                background: `linear-gradient(90deg, ${colorA}, ${colorB})`,
                maskImage: TICKS,
                WebkitMaskImage: TICKS,
                transform: `scaleX(${Math.max(0.02, nextFill)})`,
                transition: reduced ? "none" : `transform 700ms ${EASE} 600ms`,
              }}
            />
          </div>
        )}

        <button
          type="button"
          onClick={complete}
          disabled={done}
          className={`mt-4 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[13.5px] font-medium transition-[background-color,color,box-shadow,scale] duration-300 active:scale-[0.98] disabled:cursor-default disabled:active:scale-100 ${FOCUS}`}
          style={{
            background: done ? "var(--muted)" : `linear-gradient(100deg, ${colorA}, ${colorB})`,
            color: done ? "var(--muted-foreground)" : `oklch(from ${colorA} clamp(0.2, (0.72 - l) * 100, 0.99) 0 h)`,
            transitionTimingFunction: EASE,
          }}
        >
          <TextMorph>{done ? "Done for today" : actionLabel}</TextMorph>
        </button>
        <p className="sr-only" aria-live="polite">
          {said}
        </p>
        <div className="sr-only">
          <ul aria-label="Recent days">
            {days
              .filter((d) => d !== "tomorrow")
              .map((d, i) => (
                <li key={i}>
                  {date ? letter(i) : `Day ${i + 1}`}: {d === "today" ? (done ? "today, done" : "today, not done yet") : d}
                </li>
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Snow({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g stroke="var(--chart-1, var(--primary))" strokeWidth={1.2} strokeLinecap="round" opacity={0.8}>
      {[0, 60, 120].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return <line key={deg} x1={cx - Math.cos(a) * r} y1={cy - Math.sin(a) * r} x2={cx + Math.cos(a) * r} y2={cy + Math.sin(a) * r} />;
      })}
    </g>
  );
}
