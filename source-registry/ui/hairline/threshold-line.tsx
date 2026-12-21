"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/threshold-line).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";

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
const __number_roll_subscribeNothing = () => () => {};
const __number_roll_useHydrated = () =>
  React.useSyncExternalStore(__number_roll_subscribeNothing, () => true, () => false);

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

  const hydrated = __number_roll_useHydrated();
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
 * THRESHOLD LINE: set an alert by seeing what it would have done
 *
 *   arrive    the bars grow out of the baseline one after another
 *   drag      grab the line (or its value tag) and pull it up or
 *             down. Every bar it passes under turns red from the line
 *             up, so the part of each day over the limit is the part
 *             that's red; a dot drops into the strip under each day
 *             that would have fired, and the count in the header rolls
 *   throw     let go mid-pull and the line keeps its speed, then
 *             settles on the nearest round step; past the ends it
 *             pulls back like a rubber band
 *   below     for "alert when below", days under the line turn red
 *             and the shortfall up to the line shows as a pale block
 *
 * The value tag is a slider: arrow keys move a step, Page keys ten.
 * The line is one spring; the bars are moved by transforms, so
 * dragging never lays out the page.
 * ───────────────────────────────────────────────────────── */

export interface ThresholdLineDatum {
  key: string;
  value: number;
  /** For screen readers and the hidden table, e.g. "Tue, 14 Oct". */
  label: string;
  /** A tick under this bar, e.g. "14 Oct". */
  tick?: string;
}

export interface ThresholdLineProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  data: ThresholdLineDatum[];
  value?: number;
  defaultValue?: number;
  /** Called as the line settles on a new step, while dragging too. */
  onValueChange?: (value: number) => void;
  /** Called once when a drag or key press is done. */
  onValueCommit?: (value: number) => void;
  /** Fire when a day is above the line, or below it. */
  direction?: "above" | "below";
  min?: number;
  /** The top of the scale. Defaults to a round number over the data and the line. */
  max?: number;
  /** What the line snaps to. Defaults to a round step about a fortieth of the scale. */
  step?: number;
  /** Over the count, e.g. "Alert when p95 latency is above the line". */
  title?: string;
  /** Under the count, e.g. "would have fired in the last 30 days". */
  period?: string;
  /** Names the slider, e.g. "p95 latency threshold". */
  label?: string;
  format?: Intl.NumberFormatOptions;
  locales?: string | string[];
}

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const THROW = "cubic-bezier(0.34,1.36,0.64,1)";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
const HIT = 28; // the grab band around the line, in px
/** The mark: 2px hairlines every 4px, counted up from the baseline. */
const RULE = "repeating-linear-gradient(to top, #000 0 2px, transparent 2px 4px)";

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);

// Formatting waits for hydration: the server and the hydrating render share one fixed locale, then the visitor's takes over.
const subscribeNothing = () => () => {};
const useHydrated = () => React.useSyncExternalStore(subscribeNothing, () => true, () => false);

function niceMax(value: number) {
  if (value <= 0) return 1;
  const step = 10 ** Math.floor(Math.log10(value));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * step >= value) return m * step;
  return 10 * step;
}

function niceStep(range: number) {
  const raw = range / 40;
  const base = 10 ** Math.floor(Math.log10(raw || 1));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * base >= raw) return m * base;
  return 10 * base;
}

const snap = (v: number, step: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min));

export function ThresholdLine({
  data,
  value,
  defaultValue,
  onValueChange,
  onValueCommit,
  direction = "above",
  min = 0,
  max,
  step,
  title = "Alert when above the line",
  period = "would have fired in this period",
  label = "Threshold",
  format,
  locales,
  className = "",
  ...props
}: ThresholdLineProps) {
  const reduced = useReducedMotion();
  const hydrated = useHydrated();
  const locale = locales ?? (hydrated ? undefined : "en-US");
  const dataMax = Math.max(0, ...data.map((d) => d.value));
  const [own, setOwn] = React.useState(() => defaultValue ?? Math.round(dataMax * 0.7));
  const current = value ?? own;
  const top = max ?? niceMax(Math.max(dataMax, current) * 1.08);
  const unit = step ?? niceStep(top - min);
  const above = direction === "above";

  const [visible, setVisible] = React.useState(false);
  const [firing, setFiring] = React.useState(() => data.map((d) => (above ? d.value > current : d.value < current)));
  const [plotH, setPlotH] = React.useState(160);
  const [dragging, setDragging] = React.useState(false);
  const count = firing.filter(Boolean).length;

  const rootRef = React.useRef<HTMLDivElement>(null);
  const plotRef = React.useRef<HTMLDivElement>(null);
  const lineRef = React.useRef<HTMLDivElement>(null);
  const tagTextRef = React.useRef<HTMLSpanElement>(null);
  const fillRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const ghostRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const springRef = React.useRef<Spring | null>(null);
  const live = React.useRef({ data, top, min, unit, plotH, above, shown: current, firingKey: "", format, locales: locale });
  const callbacks = React.useRef({ onValueChange, onValueCommit, setOwn: (v: number) => setOwn(v), controlled: value !== undefined });
  // Layout effect, declared first: the paints below must see this render's sizes.
  React.useLayoutEffect(() => {
    live.current = { ...live.current, data, top, min, unit, plotH, above, format, locales: locale };
    callbacks.current = { onValueChange, onValueCommit, setOwn: (v: number) => setOwn(v), controlled: value !== undefined };
  });

  const fmt = React.useCallback((v: number) => new Intl.NumberFormat(locale, format).format(v), [format, locale]);

  // One frame: the line, every bar's red part, and the count when the set of firing days changes.
  const paint = React.useCallback(() => {
    const s = springRef.current;
    const L = live.current;
    if (!s) return;
    const v = s.get();
    const h = L.plotH;
    const px = ((v - L.min) / (L.top - L.min)) * h; // the line's height over the baseline
    if (lineRef.current) lineRef.current.style.transform = `translate3d(0,${h - px}px,0)`;
    let key = "";
    for (let i = 0; i < L.data.length; i++) {
      const fill = fillRefs.current[i];
      if (fill) fill.style.transform = L.above ? `translate3d(0,${-px}px,0)` : "none";
      const ghost = ghostRefs.current[i];
      // The shortfall block hangs in a box from the plot's top down to the bar; its top edge rides the line.
      if (ghost) ghost.style.transform = `translate3d(0,${Math.max(0, h - px)}px,0)`;
      key += (L.above ? L.data[i].value > v : L.data[i].value < v) ? "1" : "0";
    }
    if (key !== L.firingKey) {
      L.firingKey = key;
      setFiring(Array.from(key, (c) => c === "1"));
    }
    const shown = snap(v, L.unit, L.min, L.top);
    if (shown !== L.shown) {
      L.shown = shown;
      if (tagTextRef.current) tagTextRef.current.textContent = new Intl.NumberFormat(L.locales, L.format).format(shown);
    }
  }, []);

  React.useEffect(() => {
    const s = createSpring(live.current.shown, { stiffness: 520, damping: 44 }, paint, 0.0005 * (live.current.top - live.current.min));
    springRef.current = s;
    paint();
    return () => {
      s.stop();
      springRef.current = null;
    };
  }, [paint]);

  // A value from outside (controlled, or a key press) moves the line on its spring.
  React.useEffect(() => {
    const s = springRef.current;
    if (!s || dragging) return;
    if (reduced) s.jump(current);
    else s.set(current);
  }, [current, dragging, reduced]);

  React.useLayoutEffect(() => paint(), [paint, plotH, top, data, direction]);

  React.useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const measure = () => setPlotH((p) => (el.offsetHeight === p || !el.offsetHeight ? p : el.offsetHeight));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const settle = React.useCallback((next: number, commit: boolean) => {
    const C = callbacks.current;
    if (!C.controlled) C.setOwn(next);
    C.onValueChange?.(next);
    if (commit) C.onValueCommit?.(next);
  }, []);

  // Dragging: the line follows the hand 1:1, rubber-bands past the ends, and is thrown onto a step when let go.
  const drag = React.useRef<{ id: number; startY: number; startV: number; samples: PointerSample[]; lastStep: number } | null>(null);
  const toValue = (dy: number) => {
    const L = live.current;
    return (dy / L.plotH) * (L.top - L.min);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const s = springRef.current;
    if (!s) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startY: e.clientY, startV: s.get(), samples: [], lastStep: snap(s.get(), unit, min, top) };
    samplePointer(drag.current.samples, e.clientY, e.timeStamp);
    s.jump(s.get());
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const s = springRef.current;
    if (!d || d.id !== e.pointerId || !s) return;
    samplePointer(d.samples, e.clientY, e.timeStamp);
    const L = live.current;
    let v = d.startV + toValue(d.startY - e.clientY);
    // Past either end the line gives less and less, in pixels so it feels the same at any scale.
    const span = L.top - L.min;
    if (v > L.top) v = L.top + toValue(rubberBand(((v - L.top) / span) * L.plotH, L.plotH));
    if (v < L.min) v = L.min - toValue(rubberBand(((L.min - v) / span) * L.plotH, L.plotH));
    s.jump(v);
    const stepped = snap(v, L.unit, L.min, L.top);
    if (stepped !== d.lastStep) {
      d.lastStep = stepped;
      callbacks.current.onValueChange?.(stepped);
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const s = springRef.current;
    if (!d || d.id !== e.pointerId || !s) return;
    drag.current = null;
    const L = live.current;
    const vy = -releaseVelocity(d.samples, e.timeStamp); // px per ms, up is positive
    const speed = toValue(vy * 1000); // value per second
    const projected = projectInertia(s.get(), toValue(vy), 0.12);
    const next = snap(projected, L.unit, L.min, L.top);
    if (!reduced) {
      // Keep the throw's speed, but never so much that it slams past the step it is headed for.
      const room = Math.abs(next - s.get()) * 10;
      s.push(Math.sign(speed) * Math.min(Math.abs(speed), room));
      s.set(next);
    } else s.jump(next);
    setDragging(false);
    settle(next, true);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowUp: current + unit,
      ArrowRight: current + unit,
      ArrowDown: current - unit,
      ArrowLeft: current - unit,
      PageUp: current + unit * 10,
      PageDown: current - unit * 10,
      Home: min,
      End: top,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    const next = snap(moves[e.key], unit, min, top);
    if (next !== current) settle(next, true);
  };

  const slot = data.length ? 100 / data.length : 100;
  const every = data.length > 16 ? Math.ceil(data.length / 7) : 1;
  const compact = { ...format, notation: "compact" as const, minimumFractionDigits: 0, maximumFractionDigits: 1 };

  return (
    <div ref={rootRef} className={`w-full rounded-[22px] bg-background shadow-[0_0_0_1px_var(--border)] ${className}`} {...props}>
      {/* Its natural width where the parent sizes to its content (a centred flex column), without forcing it on narrow screens. */}
      <div aria-hidden="true" data-natural-width className="grid h-0" style={{ gridTemplateColumns: "minmax(0, 600px)" }} />
      <div className="@container w-full">
      <div className="p-4 @md:p-5 [--plot:150px] @md:[--plot:180px] [--gutter:30px] @md:[--gutter:38px]">
        <p className="text-[12px] text-muted-foreground @md:text-[13px]">{title}</p>
        <p className="mt-0.5 flex items-baseline gap-1.5 text-foreground">
          <span className="text-[22px] font-medium leading-tight tracking-[-0.03em] tabular-nums @md:text-[26px]">
            <NumberRoll value={count} duration={700} />
          </span>
          <span className="text-[13px] text-muted-foreground @md:text-[14px]">
            <TextMorph>{count === 1 ? "alert" : "alerts"}</TextMorph>
          </span>
        </p>
        <p className="mt-0.5 text-[11.5px] text-muted-foreground @md:text-[12.5px]">{period}</p>

        <div className="relative mt-4 select-none @md:mt-5" style={{ paddingLeft: "var(--gutter)" }}>
          {/* The scale: top and middle as hairlines with rolling labels. */}
          {[1, 0.5].map((f) => (
            <div key={f} aria-hidden="true" className="pointer-events-none absolute inset-x-0" style={{ top: (1 - f) * plotH }}>
              <span
                className="absolute left-0 top-0 -translate-y-1/2 text-right text-[10.5px] tabular-nums leading-none text-muted-foreground/80"
                style={{ width: "calc(var(--gutter) - 8px)" }}
              >
                <NumberRoll value={min + (top - min) * f} format={compact} locales={locale} duration={700} />
              </span>
              <div className="border-t border-dashed border-border" style={{ marginLeft: "var(--gutter)" }} />
            </div>
          ))}

          <div ref={plotRef} className="relative" style={{ height: "var(--plot)" }}>
            {data.map((d, i) => {
              const barH = (Math.max(0, d.value - min) / (top - min)) * plotH;
              const fires = firing[i];
              return (
                <div key={d.key} aria-hidden="true" className="absolute inset-y-0" style={{ left: `${i * slot}%`, width: `${slot}%` }}>
                  {/* The mark: one column of 2px hairlines (a mask counted up from the baseline). Its empty part is the
                      same lines, faint; the bar lights the lines it reaches, and the alert colour lights the lines past the line. */}
                  <div className="absolute inset-y-0 left-1/2 w-[min(18px,64%)] -translate-x-1/2" style={{ maskImage: RULE, WebkitMaskImage: RULE }}>
                    <div className="absolute inset-0 bg-foreground/[0.07]" />
                    {/* Below mode: the shortfall from the bar's top up to the line. */}
                    {!above && (
                      <div className="absolute inset-x-0 top-0 overflow-clip" style={{ bottom: barH, opacity: visible ? 1 : 0, transition: reduced ? "none" : `opacity 300ms ${EASE}` }}>
                        <div
                          ref={(el) => {
                            ghostRefs.current[i] = el;
                          }}
                          className="absolute inset-x-0 top-0 bg-red-500/40 dark:bg-red-400/45"
                          style={{ height: plotH, willChange: "transform" }}
                        />
                      </div>
                    )}
                    <div
                      className="absolute inset-x-0 bottom-0 overflow-clip bg-foreground/[0.3]"
                      style={{
                        height: visible ? Math.max(2, barH) : 0,
                        transition: reduced ? "none" : `height 640ms ${EASE} ${Math.min(i, 30) * 18}ms`,
                      }}
                    >
                      <div
                        ref={(el) => {
                          fillRefs.current[i] = el;
                        }}
                        className="absolute inset-x-0 bottom-0 bg-red-500 dark:bg-red-400"
                        style={{
                          height: above ? plotH : "100%",
                          opacity: above || fires ? 1 : 0,
                          willChange: above ? "transform" : undefined,
                          transition: reduced || above ? "none" : `opacity 220ms ${EASE}`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}

            {/* The line and its tag: a wide grab band with a 1px line through it. */}
            <div
              ref={lineRef}
              className="absolute inset-x-0 top-0 z-10"
              style={{ height: 0, willChange: "transform", marginLeft: "calc(var(--gutter) * -1)" }}
            >
              <div
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                className="group absolute inset-x-0 flex cursor-ns-resize touch-none items-center"
                style={{ top: -HIT / 2, height: HIT }}
              >
                <div
                  className={`h-px flex-1 transition-colors duration-300 ${count ? "bg-red-500 dark:bg-red-400" : "bg-foreground/55"}`}
                  style={{ marginLeft: "var(--gutter)" }}
                />
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label={label}
                  aria-valuemin={min}
                  aria-valuemax={top}
                  aria-valuenow={current}
                  aria-valuetext={`${fmt(current)}, ${count} ${count === 1 ? "alert" : "alerts"} ${period}`}
                  aria-orientation="vertical"
                  onKeyDown={onKeyDown}
                  className={`flex h-[24px] shrink-0 cursor-ns-resize items-center gap-1.5 rounded-full bg-background pl-2 pr-2.5 text-[11.5px] font-medium tabular-nums text-foreground shadow-[0_0_0_1px_var(--border)] transition-[scale,box-shadow] duration-200 ${FOCUS} ${
                    dragging ? "scale-[1.04]" : "group-hover:shadow-[0_0_0_1px_color-mix(in_oklab,var(--foreground)_30%,var(--border))]"
                  }`}
                  style={{ transitionTimingFunction: EASE }}
                >
                  <svg viewBox="0 0 8 10" aria-hidden="true" className="h-2.5 w-2 text-muted-foreground">
                    <path d="M1 3.5 4 1l3 2.5M1 6.5 4 9l3-2.5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span ref={tagTextRef}>{fmt(snap(current, unit, min, top))}</span>
                </div>
              </div>
            </div>
          </div>

          <div aria-hidden="true" className="border-t border-border" />
          {/* One dot under each day that would have fired. */}
          <div aria-hidden="true" className="relative h-3">
            {data.map((d, i) => (
              <span
                key={d.key}
                className="absolute top-[5px] size-[5px] -translate-x-1/2 rounded-full bg-red-500 dark:bg-red-400"
                style={{
                  left: `${(i + 0.5) * slot}%`,
                  scale: firing[i] ? "1" : "0",
                  opacity: firing[i] ? 1 : 0,
                  transition: reduced ? "none" : `scale 320ms ${firing[i] ? THROW : EASE}, opacity 200ms ${EASE}`,
                }}
              />
            ))}
          </div>
          <div aria-hidden="true" className="relative h-4">
            {data.map((d, i) =>
              d.tick && (data.length - 1 - i) % every === 0 ? (
                <span
                  key={d.key}
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[10.5px] leading-4 text-muted-foreground"
                  style={{ left: `clamp(14px, ${(i + 0.5) * slot}%, calc(100% - 14px))` }}
                >
                  {d.tick}
                </span>
              ) : null,
            )}
          </div>
        </div>

        <div className="sr-only"><table>
          <caption>
            {label} at {fmt(current)}: {count} {count === 1 ? "alert" : "alerts"} {period}
          </caption>
          <tbody>
            {data.map((d, i) => (
              <tr key={d.key}>
                <th scope="row">{d.label}</th>
                <td>
                  {fmt(d.value)}
                  {firing[i] ? ", would fire" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
      </div>
    </div>
  );
}
