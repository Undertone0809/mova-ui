"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/share-bar).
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

/* ─────────────────────────────────────────────────────────
 * SHARE BAR: parts of a whole as one bar that opens into a list
 *
 *   arrive    the segments grow out from the left edge in turn and
 *             the total rolls up
 *   point     point at a segment and the rest dim; the total becomes
 *             that part's figure and the line under it its name and
 *             share
 *   open      press the bar (or Breakdown) and the stack comes apart:
 *             each segment drops out of the bar and slides left into
 *             a row of its own, largest first, keeping exactly its
 *             width, so the list and the bar are the same picture.
 *             Each row's name and figure arrive once its bar has
 *             landed; the card grows to fit as they go
 *   close     the last row goes back first, each segment sliding
 *             right and up into its place in the stack
 *
 * One even-paced progress drives the whole move, each segment easing
 * its own phase, so pressing again mid-way turns it round from where
 * it is. Segments move by transform only.
 * ───────────────────────────────────────────────────────── */

export interface ShareBarItem {
  key: string;
  label: string;
  value: number;
  /** Any CSS colour. Defaults to your chart colours in turn. */
  color?: string;
}

export interface ShareBarProps extends React.HTMLAttributes<HTMLDivElement> {
  items: ShareBarItem[];
  title?: string;
  /** Under the total, e.g. "Visitors by source, last 30 days". */
  caption?: string;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  format?: Intl.NumberFormatOptions;
  locales?: string | string[];
}

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
const BAR = 14; // the bar's height, stacked and in each row
/** The mark: a segment is a run of 2px upright hairlines, one every 4px. */
const TICKS = "repeating-linear-gradient(to right, #000 0 2px, transparent 2px 4px)";
const GAP = 3; // between stacked segments
const ROW = 46; // one row of the list
const LABEL = 18; // the name line over a row's bar
const STAGGER = 0.4; // how much of the move the stagger takes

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

/**
 * Progress that moves at an even pace toward its target (0 or 1) and turns round from wherever it is, so a second
 * press mid-way reverses the move without a jump. Each piece eases its own phase of it; a spring would front-load it.
 */
function createPacer(initial: number, duration: number, onFrame: () => void) {
  let value = initial;
  let target = initial;
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    const dt = last ? (now - last) / duration : 0;
    last = now;
    value = target > value ? Math.min(target, value + dt) : Math.max(target, value - dt);
    onFrame();
    if (value !== target) frame = requestAnimationFrame(tick);
    else frame = last = 0;
  };
  return {
    get: () => value,
    set(next: number) {
      target = next;
      if (!frame && value !== target) frame = requestAnimationFrame(tick);
    },
    jump(next: number) {
      value = target = next;
      if (frame) cancelAnimationFrame(frame);
      frame = last = 0;
      onFrame();
    },
    stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = last = 0;
    },
  };
}
type Pacer = ReturnType<typeof createPacer>;

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t: number) => 1 - (1 - t) ** 3;

export function ShareBar({
  items,
  title = "Traffic",
  caption,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  format,
  locales,
  className = "",
  ...props
}: ShareBarProps) {
  const reduced = useReducedMotion();
  const hydrated = useHydrated();
  const locale = locales ?? (hydrated ? undefined : "en-US");
  const id = React.useId();
  const [own, setOwn] = React.useState(defaultExpanded);
  const open = expanded ?? own;
  // Largest first, in the stack and in the list, so a segment's row is its rank.
  const ranked = React.useMemo(
    () => items.map((it, i) => ({ ...it, color: it.color ?? `var(--chart-${(i % 5) + 1}, var(--primary))` })).sort((a, b) => b.value - a.value),
    [items],
  );
  const n = ranked.length;
  const total = ranked.reduce((s, it) => s + Math.max(0, it.value), 0);

  const [visible, setVisible] = React.useState(false);
  const [active, setActive] = React.useState<string | null>(null);
  const [width, setWidth] = React.useState(0);
  const [legendH, setLegendH] = React.useState(20);

  const rootRef = React.useRef<HTMLDivElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const legendRef = React.useRef<HTMLDivElement>(null);
  const segRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const rowRefs = React.useRef<(HTMLLIElement | null)[]>([]);
  const trackRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const springRef = React.useRef<Pacer | null>(null);
  const live = React.useRef({ width: 0, n: 0, shares: [] as number[], legendH: 20 });

  const shares = React.useMemo(() => ranked.map((it) => (total ? Math.max(0, it.value) / total : 0)), [ranked, total]);

  // One frame: each segment between its place in the stack and its row, the card's height, and what fades.
  const paint = React.useCallback(() => {
    const s = springRef.current;
    const L = live.current;
    if (!s || !L.width) return;
    const p = s.get();
    let left = 0;
    for (let i = 0; i < L.n; i++) {
      const w = Math.max(2, L.shares[i] * (L.width - GAP * (L.n - 1)));
      const delay = L.n > 1 ? (i / (L.n - 1)) * STAGGER : 0;
      const t = clamp01((p * (1 + STAGGER) - delay) / 1);
      // It drops first and slides second, so it leaves the stack on a curve rather than a diagonal.
      const ty = ease(clamp01(t / 0.8));
      const tx = ease(clamp01((t - 0.15) / 0.85));
      const x = left * (1 - tx);
      const y = (i * ROW + LABEL) * ty;
      const seg = segRefs.current[i];
      if (seg) {
        seg.style.width = `${w}px`;
        seg.style.transform = `translate3d(${x}px,${y}px,0)`;
      }
      const row = rowRefs.current[i];
      const arrived = out(clamp01((t - 0.62) / 0.38));
      if (row) {
        row.style.opacity = String(arrived);
        row.style.transform = `translate3d(0,${(1 - arrived) * 4}px,0)`;
      }
      const track = trackRefs.current[i];
      if (track) track.style.opacity = String(arrived);
      left += w + GAP;
    }
    const legend = legendRef.current;
    if (legend) {
      const gone = clamp01(p * 3);
      legend.style.opacity = String(1 - gone);
      legend.style.transform = `translate3d(0,${gone * -4}px,0)`;
    }
    const stage = stageRef.current;
    if (stage) {
      const closedH = BAR + 14 + L.legendH;
      const openH = Math.max(1, L.n) * ROW - (ROW - LABEL - BAR);
      stage.style.height = `${closedH + (openH - closedH) * ease(clamp01(p * 1.1))}px`;
    }
  }, []);

  const startOpen = React.useRef(open);
  React.useLayoutEffect(() => {
    const s = createPacer(startOpen.current ? 1 : 0, 1100, paint);
    springRef.current = s;
    return () => {
      s.stop();
      springRef.current = null;
    };
  }, [paint]);

  React.useLayoutEffect(() => {
    live.current = { width, n, shares, legendH };
    paint();
  }, [width, n, shares, legendH, paint]);

  React.useEffect(() => {
    const s = springRef.current;
    if (!s) return;
    if (reduced) s.jump(open ? 1 : 0);
    else s.set(open ? 1 : 0);
  }, [open, reduced]);

  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    const legend = legendRef.current;
    if (!stage || !legend) return;
    const measure = () => {
      setWidth((w) => (w === stage.offsetWidth ? w : stage.offsetWidth));
      setLegendH((h) => (h === legend.offsetHeight ? h : legend.offsetHeight));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(legend);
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

  const toggle = () => {
    const next = !open;
    if (expanded === undefined) setOwn(next);
    onExpandedChange?.(next);
  };

  const fmt = (v: number) => new Intl.NumberFormat(locale, format).format(v);
  const pct = (share: number) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: share < 0.1 ? 1 : 0 }).format(share);
  const shownIndex = active ? ranked.findIndex((it) => it.key === active) : -1;
  const shown = shownIndex >= 0 ? ranked[shownIndex] : null;
  const point = (key: string | null) => (e: React.PointerEvent) => {
    if (e.pointerType === "touch" && e.type === "pointerleave") return;
    setActive(key);
  };

  return (
    <div ref={rootRef} className={`w-full rounded-[22px] bg-background shadow-[0_0_0_1px_var(--border)] ${className}`} {...props}>
      {/* Its natural width where the parent sizes to its content (a centred flex column), without forcing it on narrow screens. */}
      <div aria-hidden="true" data-natural-width className="grid h-0" style={{ gridTemplateColumns: "minmax(0, 480px)" }} />
      <div className="@container w-full">
      <div className="p-4 @md:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] text-muted-foreground @md:text-[13px]">{title}</p>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            onClick={toggle}
            className={`-my-1 inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full pl-3 pr-2 text-[12px] font-medium text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)] transition-[color,scale] duration-200 hover:text-foreground active:scale-[0.97] @md:text-[12.5px] ${FOCUS}`}
            style={{ transitionTimingFunction: EASE }}
          >
            <TextMorph>{open ? "Collapse" : "Breakdown"}</TextMorph>
            <svg
              viewBox="0 0 12 12"
              aria-hidden="true"
              className="size-3"
              style={{ transform: open ? "rotate(180deg)" : "none", transition: reduced ? "none" : `transform 420ms ${EASE}` }}
            >
              <path d="M3 4.5 6 7.5l3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <p className="mt-0.5 text-[22px] font-medium leading-tight tracking-[-0.03em] text-foreground tabular-nums @md:text-[26px]">
          <NumberRoll value={visible ? (shown ? shown.value : total) : 0} format={format} locales={locale} duration={shown ? 600 : 1000} />
        </p>
        <p className="mt-0.5 truncate whitespace-nowrap text-[11.5px] text-muted-foreground @md:text-[12.5px]">
          <TextMorph>{shown ? `${shown.label} · ${pct(shares[shownIndex])}` : (caption ?? "Total")}</TextMorph>
        </p>

        <div ref={stageRef} className="relative mt-4 @md:mt-5" style={{ height: BAR + 14 + legendH }} onPointerLeave={point(null)}>
          {/* Row tracks: the whole width is 100%, so a short bar reads as a small share. */}
          {ranked.map((it, i) => (
            <div
              key={`${it.key}-track`}
              ref={(el) => {
                trackRefs.current[i] = el;
              }}
              aria-hidden="true"
              className="absolute inset-x-0 bg-foreground/[0.1]"
              style={{ top: i * ROW + LABEL, height: BAR, opacity: 0, maskImage: TICKS, WebkitMaskImage: TICKS }}
            />
          ))}

          {/* The segments: one bar when closed, the bars of the list when open. */}
          <div
            aria-hidden="true"
            onClick={toggle}
            className="absolute inset-x-0 top-0 cursor-pointer"
            style={{ height: BAR, clipPath: visible || reduced ? "inset(-200px -10px -2000px -10px)" : "inset(-200px 100% -2000px -10px)", transition: reduced ? "none" : `clip-path 900ms ${EASE}` }}
          >
            {ranked.map((it, i) => (
              <div
                key={it.key}
                ref={(el) => {
                  segRefs.current[i] = el;
                }}
                onPointerMove={(e) => {
                  if (e.pointerType === "mouse" || e.buttons) setActive(it.key);
                }}
                onPointerDown={() => setActive(it.key)}
                className="absolute left-0 top-0"
                style={{
                  height: BAR,
                  background: it.color,
                  maskImage: TICKS,
                  WebkitMaskImage: TICKS,
                  opacity: active && active !== it.key ? 0.32 : 1,
                  transition: reduced ? "none" : `opacity 220ms ${EASE}`,
                  willChange: "transform",
                }}
              />
            ))}
          </div>

          {/* Closed: a legend under the bar. */}
          <div ref={legendRef} aria-hidden={open} className="absolute inset-x-0 flex flex-wrap gap-x-4 gap-y-1" style={{ top: BAR + 14, pointerEvents: open ? "none" : undefined }}>
            {ranked.map((it, i) => (
              <span
                key={it.key}
                onPointerEnter={point(it.key)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11.5px] text-muted-foreground transition-opacity duration-200 @md:text-[12.5px]"
                style={{ opacity: active && active !== it.key ? 0.45 : 1 }}
              >
                <span className="size-2 rounded-[2px]" style={{ background: it.color }} />
                {it.label}
                <span className="tabular-nums text-foreground">{pct(shares[i])}</span>
              </span>
            ))}
          </div>

          {/* Open: each row's name and figure, over the bar that landed there. */}
          <ul id={`${id}-list`} aria-label={`${title} by share`} className="absolute inset-x-0 top-0" style={{ pointerEvents: open ? undefined : "none" }}>
            {ranked.map((it, i) => (
              <li
                key={it.key}
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
                aria-hidden={!open}
                onPointerEnter={point(it.key)}
                className="absolute inset-x-0 flex items-baseline justify-between gap-3 text-[12px] @md:text-[13px]"
                style={{ top: i * ROW, height: LABEL + BAR + 4, opacity: 0, transition: reduced ? "none" : `color 200ms ${EASE}` }}
              >
                <span className={`truncate transition-colors duration-200 ${active && active !== it.key ? "text-muted-foreground" : "text-foreground"}`}>{it.label}</span>
                <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                  <span className="text-muted-foreground">{fmt(it.value)}</span>
                  <span className="w-[3.2em] text-right font-medium text-foreground">{pct(shares[i])}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="sr-only"><table>
          <caption>
            {title}: {fmt(total)}
          </caption>
          <tbody>
            {ranked.map((it, i) => (
              <tr key={it.key}>
                <th scope="row">{it.label}</th>
                <td>{fmt(it.value)}</td>
                <td>{pct(shares[i])}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
      </div>
    </div>
  );
}
