"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/quorum-track).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";
import { AlertTriangle, Check, RotateCcw, ShieldCheck } from "lucide-react";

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

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const SETS = 5; // the strip repeats 0–9 five times so a roll never runs out of digits
const MIDDLE = 20;
/** The strip as one text node, a digit a line: fifty lines, but one element to lay out instead of fifty. */
const STRIP = Array.from({ length: SETS * 10 }, (_, i) => i % 10).join("\n");

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);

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
      strip.style.transition = animate ? `transform ${duration}ms ${EASE}` : "none";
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
  const reduced = useReducedMotion();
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

/* --- Internal helper: use-quorum-pulse --- */
type QuorumReviewerStatus = "approved" | "pending" | "changes_requested";

export interface QuorumReviewer {
  id: string;
  name: string;
  role: string;
  initials: string;
  status: QuorumReviewerStatus;
  /** Optional blocker reason or sign-off note. */
  note?: string;
  /** Optional relative timestamp (e.g. "4m ago"). */
  updatedAt?: string;
}

export interface QuorumState {
  approvedCount: number;
  required: number;
  remaining: number;
  blockers: QuorumReviewer[];
  isBlocked: boolean;
  isMet: boolean;
  /** 0..1 fill progress along the main hairline rail toward the Quorum pill. */
  progress: number;
}

function computeQuorumState(reviewers: readonly QuorumReviewer[], required: number): QuorumState {
  const safeReq = Math.max(1, Math.min(reviewers.length || 1, Math.round(required)));
  const approvedCount = reviewers.filter((r) => r.status === "approved").length;
  const blockers = reviewers.filter((r) => r.status === "changes_requested");
  const isBlocked = blockers.length > 0;
  const isMet = !isBlocked && approvedCount >= safeReq;
  const remaining = Math.max(0, safeReq - approvedCount);
  const progress = Math.min(1, approvedCount / safeReq);

  return {
    approvedCount,
    required: safeReq,
    remaining,
    blockers,
    isBlocked,
    isMet,
    progress,
  };
}

/**
 * Spring engine driving:
 *  1) `railFillRef` — the hairline approval progress rail pulling taut into the Quorum pill
 *  2) `gateBarRef` — the crisp vertical amber blocker gate dropping straight across the rail
 * All per-frame DOM updates bypass React state for smooth 60fps transitions.
 */
function useQuorumRailSpring(options: { progress: number; isBlocked: boolean; isMet: boolean }) {
  const reduced = useInteractionReducedMotion();
  const railFillRef = React.useRef<HTMLDivElement>(null);
  const gateBarRef = React.useRef<HTMLDivElement>(null);

  const railSpringRef = React.useRef<Spring | null>(null);
  const gateSpringRef = React.useRef<Spring | null>(null);

  const initialProgressRef = React.useRef(options.progress);
  const initialBlockedRef = React.useRef(options.isBlocked ? 1 : 0);

  const paintRail = React.useCallback((v: number) => {
    const el = railFillRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(1, v));
    el.style.transform = `scaleX(${clamped.toFixed(4)})`;
  }, []);

  const paintGate = React.useCallback((v: number) => {
    const el = gateBarRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(1.08, v));
    const yPct = (1 - clamped) * -100;
    el.style.transform = `translate3d(0, ${yPct.toFixed(2)}%, 0)`;
    el.style.opacity = `${Math.max(0, Math.min(1, clamped * 1.35)).toFixed(3)}`;
  }, []);

  React.useEffect(() => {
    const rSpring = createSpring(
      initialProgressRef.current,
      { stiffness: 260, damping: 24 },
      () => paintRail(rSpring.get()),
      0.0005,
    );
    const gSpring = createSpring(
      initialBlockedRef.current,
      { stiffness: 420, damping: 28 },
      () => paintGate(gSpring.get()),
      0.001,
    );
    railSpringRef.current = rSpring;
    gateSpringRef.current = gSpring;
    paintRail(initialProgressRef.current);
    paintGate(initialBlockedRef.current);

    return () => {
      rSpring.stop();
      gSpring.stop();
      railSpringRef.current = null;
      gateSpringRef.current = null;
    };
  }, [paintGate, paintRail]);

  React.useEffect(() => {
    const rSpring = railSpringRef.current;
    // When blocked, rail runs flush up against the dropped vertical gate before the Quorum pill
    const target = options.isBlocked ? Math.min(0.955, Math.max(0.35, options.progress)) : options.progress;
    if (!rSpring) {
      paintRail(target);
      return;
    }
    if (reduced) {
      rSpring.jump(target);
    } else {
      rSpring.configure(options.isMet ? { stiffness: 320, damping: 22 } : { stiffness: 240, damping: 26 });
      rSpring.set(target);
      if (options.isMet) rSpring.push(0.45);
    }
  }, [options.isBlocked, options.isMet, options.progress, paintRail, reduced]);

  React.useEffect(() => {
    const gSpring = gateSpringRef.current;
    const target = options.isBlocked ? 1 : 0;
    if (!gSpring) {
      paintGate(target);
      return;
    }
    if (reduced) {
      gSpring.jump(target);
    } else {
      gSpring.set(target);
      if (options.isBlocked) gSpring.push(2.4);
    }
  }, [options.isBlocked, paintGate, reduced]);

  return { railFillRef, gateBarRef };
}

/* ─────────────────────────────────────────────────────────
 * QUORUM TRACK: multi-reviewer approval & deploy gate rail
 *
 *   hierarchy  open card with rolling quorum fraction (1 / 2),
 *              pinned gate action button, continuous hairline
 *              approval rail feeding into the Quorum pill, and
 *              interactive reviewer rows with blocker fold
 *   signature  approvals pulse down a spring-driven hairline rail
 *              until quorum pulls taut into the Quorum pill; any
 *              change request drops a crisp vertical amber gate
 *              bar straight across the rail right before the pill
 *   palette    calm monochrome ink for approved reviewers,
 *              --primary when the rail pulls taut at quorum,
 *              amber strictly for the blocking vertical gate;
 *              zero green washes, zero dividers, zero nested boxes
 * ───────────────────────────────────────────────────────── */

export interface QuorumTrackProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  /** Action or release subject (e.g. "Deploy billing-worker v4.18"). */
  subject: string;
  /** Environment or scope note (e.g. "prod-us-east · PR #418"). */
  context?: string;
  /** Number of approvals required to unlock the gate. */
  required: number;
  /** Initial reviewer roster (uncontrolled mode) or controlled roster. */
  reviewers: readonly QuorumReviewer[];
  /** Label for the gated primary action once quorum is met (e.g. "Deploy", "Release funds"). */
  actionLabel?: string;
  /** Completed label shown after executing the gated action. */
  completedLabel?: string;
  /** Callback when a reviewer's decision changes interactively. */
  onReviewerStatusChange?: (reviewerId: string, status: QuorumReviewerStatus) => void;
  /** Callback fired when the unlocked gate action is triggered. */
  onExecute?: () => void | Promise<void>;
}

const INT_FMT: Intl.NumberFormatOptions = { maximumFractionDigits: 0 };

export function QuorumTrack({
  subject,
  context,
  required,
  reviewers: reviewersProp,
  actionLabel = "Deploy",
  completedLabel = "Deployed",
  onReviewerStatusChange,
  onExecute,
  className = "",
  ...rest
}: QuorumTrackProps) {
  const reduced = useInteractionReducedMotion();
  const propSignature = React.useMemo(
    () => reviewersProp.map((r) => `${r.id}:${r.status}`).join("|"),
    [reviewersProp],
  );

  const [edits, setEdits] = React.useState<{
    sig: string;
    map: Record<string, { status: QuorumReviewerStatus; note?: string; updatedAt?: string }>;
  }>(() => ({ sig: propSignature, map: {} }));
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [exec, setExec] = React.useState<{ sig: string; state: "idle" | "running" | "done" }>(() => ({
    sig: propSignature,
    state: "idle",
  }));

  const execState = exec.sig === propSignature ? exec.state : "idle";

  const localReviewers = React.useMemo(() => {
    const activeMap = edits.sig === propSignature ? edits.map : {};
    return reviewersProp.map((r) => (activeMap[r.id] ? { ...r, ...activeMap[r.id] } : r));
  }, [edits, propSignature, reviewersProp]);

  const quorum = React.useMemo(() => computeQuorumState(localReviewers, required), [localReviewers, required]);
  const { railFillRef, gateBarRef } = useQuorumRailSpring({
    progress: quorum.progress,
    isBlocked: quorum.isBlocked,
    isMet: quorum.isMet,
  });

  function updateReviewer(id: string, nextStatus: QuorumReviewerStatus, customNote?: string) {
    const base = localReviewers.find((r) => r.id === id);
    const note =
      customNote !== undefined
        ? customNote
        : nextStatus === "changes_requested"
          ? base?.note || "Needs rollback guard before prod release"
          : nextStatus === "approved"
            ? "Signed off"
            : undefined;

    setEdits((prev) => ({
      sig: propSignature,
      map: {
        ...(prev.sig === propSignature ? prev.map : {}),
        [id]: {
          status: nextStatus,
          note,
          updatedAt: nextStatus === "pending" ? undefined : "Just now",
        },
      },
    }));
    if (execState === "done") setExec({ sig: propSignature, state: "idle" });
    onReviewerStatusChange?.(id, nextStatus);
  }

  async function handleExecute() {
    if (execState === "running") return;
    if (execState === "done") {
      setExec({ sig: propSignature, state: "idle" });
      return;
    }
    if (!quorum.isMet) return;
    setExec({ sig: propSignature, state: "running" });
    try {
      await onExecute?.();
      setExec({ sig: propSignature, state: "done" });
    } catch {
      setExec({ sig: propSignature, state: "idle" });
    }
  }

  const primaryBlocker = quorum.blockers[0] ?? null;

  const statusHeadline = quorum.isBlocked
    ? `Blocked by ${primaryBlocker?.name ?? "reviewer"}`
    : quorum.isMet
      ? "Quorum met · ready"
      : `${quorum.remaining} more ${quorum.remaining === 1 ? "approval" : "approvals"} needed`;

  return (
    <div className={`w-full max-w-[600px] ${className}`} {...rest}>
      <div data-natural-width="" className="grid grid-cols-[minmax(0,600px)]">
        <div />
      </div>
      <div className="@container w-full">
        <div className="rounded-[20px] border border-border bg-card p-4 text-card-foreground @[26rem]:p-6">
          {/* Open header with rolling quorum count & pinned gate action */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground/85">{subject}</span>
                {context ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{context}</span>
                  </>
                ) : null}
              </div>

              <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <div
                  className={`flex items-baseline text-[28px] font-medium leading-none tracking-[-0.03em] ${
                    quorum.isBlocked
                      ? "text-amber-600 dark:text-amber-400"
                      : quorum.isMet
                        ? "text-foreground"
                        : "text-foreground"
                  }`}
                >
                  <NumberRoll value={quorum.approvedCount} duration={300} format={INT_FMT} />
                  <span className="ml-1 text-[19px] font-normal text-muted-foreground">/ {quorum.required}</span>
                </div>

                <span
                  className={`text-xs ${
                    quorum.isBlocked
                      ? "font-medium text-amber-600 dark:text-amber-400"
                      : quorum.isMet
                        ? "font-medium text-foreground"
                        : "text-muted-foreground"
                  }`}
                >
                  <TextMorph>{statusHeadline}</TextMorph>
                </span>
              </div>
            </div>

            {/* Pinned gate button — unlocks only when quorum is met and zero blockers remain */}
            <button
              type="button"
              disabled={(!quorum.isMet && execState !== "done") || execState === "running"}
              onClick={handleExecute}
              className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors disabled:cursor-default disabled:opacity-45 ${
                execState === "done"
                  ? "bg-muted text-foreground hover:bg-accent"
                  : quorum.isMet
                    ? "bg-primary text-primary-foreground hover:opacity-92"
                    : "bg-muted text-muted-foreground"
              } ${INTERACTION_PRESS} ${INTERACTION_FOCUS}`}
            >
              <span className="relative flex size-3.5 items-center justify-center">
                <ShieldCheck aria-hidden="true" className="absolute size-3.5" style={interactionIcon(execState !== "done", reduced)} />
                <RotateCcw aria-hidden="true" className="absolute size-3" style={interactionIcon(execState === "done", reduced)} />
              </span>
              <TextMorph>
                {execState === "done"
                  ? completedLabel
                  : execState === "running"
                    ? "Running"
                    : actionLabel}
              </TextMorph>
            </button>
          </div>

          {/* Signature Hairline Approval Rail feeding reviewer nodes into the Quorum Pill */}
          <div className="mt-5 overflow-x-clip">
            <div className="flex items-end gap-2.5 @[24rem]:gap-3">
              {/* Reviewers + spring rail */}
              <div className="min-w-0 flex-1">
                {/* Reviewer avatar nodes positioned above the hairline rail with flush feeder stems */}
                <div className="flex items-end justify-between px-2">
                  {localReviewers.map((rev) => {
                    const isSelected = selectedId === rev.id;
                    const approved = rev.status === "approved";
                    const blocked = rev.status === "changes_requested";
                    return (
                      <div key={rev.id} className="flex flex-col items-center">
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`${rev.name}: ${rev.status.replace("_", " ")}`}
                          onClick={() => setSelectedId((prev) => (prev === rev.id ? null : rev.id))}
                          className={`relative flex size-8 cursor-pointer items-center justify-center rounded-full text-[11px] font-medium transition-transform duration-200 @[24rem]:size-9 ${
                            approved
                              ? "bg-foreground text-background"
                              : blocked
                                ? "border border-amber-500/80 bg-muted text-amber-600 dark:border-amber-400/80 dark:text-amber-400"
                                : "border border-dashed border-foreground/30 bg-card text-muted-foreground hover:border-foreground/55 hover:text-foreground"
                          } ${isSelected ? "scale-105 ring-2 ring-ring/50 ring-offset-2 ring-offset-card" : ""} ${INTERACTION_FOCUS}`}
                        >
                          <span>{rev.initials}</span>
                          {approved ? (
                            <span
                              aria-hidden="true"
                              className="absolute -right-0.5 -bottom-0.5 flex size-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground ring-[1.5px] ring-card"
                            >
                              <Check className="size-2 stroke-[3]" />
                            </span>
                          ) : blocked ? (
                            <span
                              aria-hidden="true"
                              className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full bg-amber-500 ring-[1.5px] ring-card dark:bg-amber-400"
                            />
                          ) : null}
                        </button>

                        {/* Crisp vertical feeder hairline stem connecting flush down onto the rail */}
                        <span
                          aria-hidden="true"
                          className={`mt-1.5 h-5 w-px transition-colors duration-300 ${
                            approved
                              ? quorum.isMet
                                ? "bg-primary"
                                : "bg-foreground/75"
                              : blocked
                                ? "bg-amber-500 dark:bg-amber-400"
                                : "bg-border"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Main horizontal hairline rail + spring fill + vertical blocker gate */}
                <div className="relative flex h-6 -mt-[11px] items-center">
                  {/* Base hairline track */}
                  <div className="relative h-[2px] w-full overflow-hidden rounded-full bg-border">
                    <div
                      ref={railFillRef}
                      data-quorum-rail=""
                      className={`h-full w-full origin-left will-change-transform transition-colors duration-300 ${
                        quorum.isBlocked
                          ? "bg-amber-500/80 dark:bg-amber-400/80"
                          : quorum.isMet
                            ? "bg-primary"
                            : "bg-foreground"
                      }`}
                    />
                  </div>

                  {/* Crisp vertical amber gate dropping right across the rail before the Quorum pill */}
                  <div
                    ref={gateBarRef}
                    data-quorum-gate=""
                    aria-hidden={!quorum.isBlocked}
                    className="pointer-events-none absolute right-[4.5%] flex h-6 flex-col items-center justify-center will-change-transform"
                  >
                    <span className="h-6 w-[2.5px] rounded-full bg-amber-500 dark:bg-amber-400" />
                  </div>
                </div>
              </div>

              {/* Terminal Quorum Pill */}
              <div
                aria-label={`Quorum ${quorum.approvedCount} of ${quorum.required}`}
                className={`mb-0.5 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors duration-300 ${
                  quorum.isMet
                    ? "bg-primary text-primary-foreground"
                    : quorum.isBlocked
                      ? "bg-muted text-amber-600 dark:text-amber-400"
                      : "bg-muted text-foreground"
                }`}
              >
                {quorum.isMet ? (
                  <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
                    <path
                      d="M2.2 6.3 L4.8 8.8 L9.8 3.4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : quorum.isBlocked ? (
                  <AlertTriangle aria-hidden="true" className="size-3" />
                ) : null}
                <span className="font-mono tabular-nums">
                  {quorum.approvedCount}/{quorum.required}
                </span>
              </div>
            </div>
          </div>

          {/* Smooth inline blocker plate when any reviewer holds the gate */}
          <div
            className="grid transition-[grid-template-rows,opacity,margin] duration-350 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
            style={{
              gridTemplateRows: quorum.isBlocked ? "1fr" : "0fr",
              opacity: quorum.isBlocked ? 1 : 0,
              marginTop: quorum.isBlocked ? 14 : 0,
            }}
          >
            <div className={`min-h-0 min-w-0 overflow-clip ${quorum.isBlocked ? "" : "pointer-events-none"}`}>
              {primaryBlocker ? (
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] bg-muted/45 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-400">
                      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400" />
                      <span>Gate held by {primaryBlocker.name}</span>
                    </div>
                    {primaryBlocker.note ? (
                      <p className="mt-0.5 text-muted-foreground">{primaryBlocker.note}</p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => updateReviewer(primaryBlocker.id, "approved", "Blocker addressed")}
                    className={`shrink-0 cursor-pointer rounded-full bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent ${INTERACTION_PRESS} ${INTERACTION_FOCUS}`}
                  >
                    Resolve & approve
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {/* Interactive borderless reviewer roster (tap any row to test Approve / Block / Reset) */}
          <div className="mt-4 space-y-1" role="list" aria-label="Reviewers">
            {localReviewers.map((rev) => {
              const isSelected = selectedId === rev.id;
              const approved = rev.status === "approved";
              const blocked = rev.status === "changes_requested";

              return (
                <div
                  key={`row-${rev.id}`}
                  role="listitem"
                  className={`rounded-[12px] px-2.5 py-2 transition-colors ${
                    isSelected ? "bg-muted/55" : "hover:bg-muted/35"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId((prev) => (prev === rev.id ? null : rev.id))}
                      className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left ${INTERACTION_FOCUS}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`size-2 shrink-0 rounded-full ${
                          approved
                            ? "bg-foreground"
                            : blocked
                              ? "bg-amber-500 dark:bg-amber-400"
                              : "bg-muted-foreground/35"
                        }`}
                      />
                      <span className="truncate text-[13px] font-medium text-foreground">{rev.name}</span>
                      <span className="hidden truncate text-xs text-muted-foreground @[24rem]:inline">
                        {rev.role}
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-pressed={approved}
                        onClick={() => updateReviewer(rev.id, approved ? "pending" : "approved")}
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          approved
                            ? "bg-muted text-foreground"
                            : "text-muted-foreground hover:bg-muted/65 hover:text-foreground"
                        } ${INTERACTION_FOCUS}`}
                      >
                        {approved ? "Approved" : "Approve"}
                      </button>

                      <button
                        type="button"
                        aria-pressed={blocked}
                        onClick={() =>
                          updateReviewer(
                            rev.id,
                            blocked ? "pending" : "changes_requested",
                            blocked ? undefined : rev.note || "Needs rollback guard before prod release",
                          )
                        }
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          blocked
                            ? "bg-muted text-amber-600 dark:text-amber-400"
                            : "text-muted-foreground hover:bg-muted/65 hover:text-foreground"
                        } ${INTERACTION_FOCUS}`}
                      >
                        {blocked ? "Blocked" : "Block"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
