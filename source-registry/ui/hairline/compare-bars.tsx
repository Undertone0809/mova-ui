"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/compare-bars).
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
 * COMPARE BARS: this period, and with one press, the one before
 *
 *   arrive    the bars grow out of the baseline one after another
 *   compare   press the period chip and each bar splits in two: it
 *             narrows and steps right while last period's bar slides
 *             out from behind it to the left. The split runs out
 *             from where you were (the bar you last pointed at, or
 *             the chip's end of the chart). Once a pair has split,
 *             what changed fills in: the part of this period over
 *             last period turns green; a shortfall shows as a pale
 *             red block up to where last period reached. The change
 *             chip unfolds beside the total and rolls to its figure
 *   point     a readout rides the top of the plot over the day you
 *             point at: this period, and when comparing, the one
 *             before and the change
 *   back      press again and it plays backwards: the change drains,
 *             then last period slides back behind
 *
 * The split is one even-paced progress, each pair easing its own
 * phase, so pressing again mid-way turns it round from where it is. Bars move by transform only.
 * ───────────────────────────────────────────────────────── */

export interface CompareBarsDatum {
  key: string;
  /** Under the bar, e.g. "Mon". */
  label: string;
  /** In the readout, e.g. "Monday 3 Nov". Defaults to label. */
  title?: string;
  current: number;
  previous: number;
}

export interface CompareBarsProps extends React.HTMLAttributes<HTMLDivElement> {
  data: CompareBarsDatum[];
  title?: string;
  /** e.g. "This week". */
  currentLabel?: string;
  /** e.g. "Last week": the chip that turns comparing on. */
  previousLabel?: string;
  compared?: boolean;
  defaultCompared?: boolean;
  onComparedChange?: (compared: boolean) => void;
  format?: Intl.NumberFormatOptions;
  locales?: string | string[];
}

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const THROW = "cubic-bezier(0.34,1.36,0.64,1)";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
/** The mark: 2px hairlines every 4px, counted up from the baseline. */
const RULE = "repeating-linear-gradient(to top, #000 0 2px, transparent 2px 4px)";
const SPREAD = 0.55; // how much of the move the stagger takes
const HEADROOM = 34;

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

export function CompareBars({
  data,
  title = "Revenue",
  currentLabel = "This week",
  previousLabel = "Last week",
  compared,
  defaultCompared = false,
  onComparedChange,
  format,
  locales,
  className = "",
  ...props
}: CompareBarsProps) {
  const reduced = useReducedMotion();
  const hydrated = useHydrated();
  const locale = locales ?? (hydrated ? undefined : "en-US");
  const [own, setOwn] = React.useState(defaultCompared);
  const on = compared ?? own;
  const n = data.length;
  const max = niceMax(Math.max(0, ...data.map((d) => Math.max(d.current, d.previous))));
  const total = data.reduce((s, d) => s + d.current, 0);
  const before = data.reduce((s, d) => s + d.previous, 0);
  const change = before ? (total - before) / before : 0;
  const up = change >= 0;

  const [visible, setVisible] = React.useState(false);
  const [active, setActive] = React.useState<number | null>(null);
  const [keyboard, setKeyboard] = React.useState(false);
  const [box, setBox] = React.useState({ width: 0, height: 0 });
  const plotH = Math.max(0, box.height - HEADROOM);

  const rootRef = React.useRef<HTMLDivElement>(null);
  const plotRef = React.useRef<HTMLDivElement>(null);
  const prevRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const curRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const gainRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const lossRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const springRef = React.useRef<Pacer | null>(null);
  const origin = React.useRef(n - 1);
  const live = React.useRef({ n, slot: 0, origin: n - 1 });

  // One frame: every pair at its own point of the split, staggered out from where you were.
  const paint = React.useCallback(() => {
    const s = springRef.current;
    if (!s) return;
    const { n: count, slot, origin: from } = live.current;
    if (!slot) return;
    const p = s.get();
    const single = Math.min(22, slot * 0.6);
    const half = Math.min(14, slot * 0.36);
    const gap = 2;
    const far = Math.max(from, count - 1 - from, 1);
    for (let i = 0; i < count; i++) {
      const delay = (Math.abs(i - from) / far) * SPREAD;
      const t = clamp01(p * (1 + SPREAD) - delay);
      const split = ease(clamp01(t / 0.7));
      const fill = ease(clamp01((t - 0.5) / 0.5));
      const width = single + (half - single) * split;
      const sx = width / single;
      const dx = (split * (half + gap)) / 2;
      const prev = prevRefs.current[i];
      const cur = curRefs.current[i];
      if (prev) {
        prev.style.transform = `translate3d(${-dx}px,0,0) scaleX(${sx})`;
        prev.style.opacity = String(clamp01(split * 1.6));
      }
      if (cur) cur.style.transform = `translate3d(${dx}px,0,0) scaleX(${sx})`;
      const gain = gainRefs.current[i];
      if (gain) gain.style.opacity = String(fill);
      const loss = lossRefs.current[i];
      if (loss) loss.style.opacity = String(fill);
    }
  }, []);

  // The spring is made once, where the chart starts; changes are aimed below.
  const startOn = React.useRef(on);
  React.useLayoutEffect(() => {
    const s = createPacer(startOn.current ? 1 : 0, 950, paint);
    springRef.current = s;
    paint();
    return () => {
      s.stop();
      springRef.current = null;
    };
  }, [paint]);

  React.useLayoutEffect(() => {
    live.current = { n, slot: n ? box.width / n : 0, origin: origin.current };
    paint();
  }, [n, box.width, paint, data]);

  React.useEffect(() => {
    const s = springRef.current;
    if (!s) return;
    live.current.origin = origin.current;
    if (reduced) s.jump(on ? 1 : 0);
    else s.set(on ? 1 : 0);
  }, [on, reduced]);

  React.useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const measure = () => setBox((b) => (b.width === el.offsetWidth && b.height === el.offsetHeight ? b : { width: el.offsetWidth, height: el.offsetHeight }));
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

  const toggle = () => {
    // The split starts from the bar you last read, or from the chip's end of the chart.
    origin.current = active ?? n - 1;
    const next = !on;
    if (compared === undefined) setOwn(next);
    onComparedChange?.(next);
  };

  const pointAt = (clientX: number) => {
    const r = plotRef.current?.getBoundingClientRect();
    if (!r || !n) return null;
    return Math.min(n - 1, Math.max(0, Math.floor(((clientX - r.left) / r.width) * n)));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!n) return;
    const from = active ?? n - 1;
    const moves: Record<string, number> = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: n - 1 };
    if (e.key === "Escape") return setActive(null);
    if (!(e.key in moves)) return;
    e.preventDefault();
    setKeyboard(true);
    setActive(Math.min(n - 1, Math.max(0, active === null ? from : moves[e.key])));
  };

  const fmt = (v: number) => new Intl.NumberFormat(locale, format).format(v);
  const pct = (v: number) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(v);
  const shown = active !== null ? data[active] : null;
  const shownChange = shown && shown.previous ? (shown.current - shown.previous) / shown.previous : 0;
  const slotPct = n ? 100 / n : 100;
  const single = Math.min(22, (box.width / Math.max(1, n)) * 0.6);
  const every = box.width && n ? Math.max(1, Math.ceil(34 / (box.width / n))) : 1;

  return (
    <div ref={rootRef} className={`w-full rounded-[22px] bg-background shadow-[0_0_0_1px_var(--border)] ${className}`} {...props}>
      {/* Its natural width where the parent sizes to its content (a centred flex column), without forcing it on narrow screens. */}
      <div aria-hidden="true" data-natural-width className="grid h-0" style={{ gridTemplateColumns: "minmax(0, 600px)" }} />
      <div className="@container w-full">
      <div className="p-4 @md:p-5 [--plot:150px] @md:[--plot:180px]">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] text-muted-foreground @md:text-[13px]">{title}</p>
          <button
            type="button"
            aria-pressed={on}
            onClick={toggle}
            className={`-my-1 inline-flex h-7 shrink-0 cursor-pointer items-center gap-2 rounded-full pl-2.5 pr-3 text-[12px] font-medium transition-[background-color,color,box-shadow,scale] duration-200 active:scale-[0.97] @md:text-[12.5px] ${FOCUS} ${
              on
                ? "bg-foreground/[0.06] text-foreground shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_18%,var(--border))]"
                : "text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:text-foreground"
            }`}
            style={{ transitionTimingFunction: EASE }}
          >
            {/* Two bars that split when it's on: the chip is a small picture of what it does. */}
            <span aria-hidden="true" className="relative h-3 w-3">
              <span
                className="absolute bottom-0 left-1/2 h-2 w-[5px] rounded-t-[1.5px] bg-foreground/30"
                style={{ transform: on ? "translateX(-5px)" : "translateX(-50%)", opacity: on ? 1 : 0, transition: reduced ? "none" : `transform 380ms ${THROW}, opacity 200ms ${EASE}` }}
              />
              <span
                className="absolute bottom-0 left-1/2 h-3 w-[5px] rounded-t-[1.5px]"
                style={{
                  background: "var(--chart-1, var(--primary))",
                  transform: on ? "translateX(0px)" : "translateX(-50%)",
                  transition: reduced ? "none" : `transform 380ms ${THROW}`,
                }}
              />
            </span>
            vs {previousLabel.toLowerCase()}
          </button>
        </div>
        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
          <p className="text-[22px] font-medium leading-tight tracking-[-0.03em] text-foreground tabular-nums @md:text-[26px]">
            <NumberRoll value={visible ? total : 0} format={format} locales={locale} duration={1000} />
          </p>
          {/* The change folds open beside the total while comparing. */}
          <span
            className="grid self-center"
            style={{ gridTemplateColumns: on ? "1fr" : "0fr", opacity: on ? 1 : 0, transition: reduced ? "none" : `grid-template-columns 460ms ${EASE} ${on ? 120 : 0}ms, opacity 260ms ${EASE} ${on ? 200 : 0}ms` }}
          >
            <span className="min-w-0 [clip-path:inset(-4px_-2px)]">
              <span
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-px text-[11.5px] font-medium tabular-nums @md:text-[12.5px] ${
                  up ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-red-500/10 text-red-600 dark:text-red-400"
                }`}
              >
                <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3" style={{ transform: up ? "none" : "rotate(180deg)" }}>
                  <path d="M6 9.5V2.5M2.8 5.6 6 2.5l3.2 3.1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <NumberRoll value={on ? Math.abs(change) : 0} format={{ style: "percent", maximumFractionDigits: 1 }} locales={locale} duration={900} />
              </span>
            </span>
          </span>
        </div>
        <p className="mt-0.5 text-[11.5px] text-muted-foreground @md:text-[12.5px]">
          <TextMorph>{on ? `${currentLabel} against ${previousLabel.toLowerCase()}` : currentLabel}</TextMorph>
        </p>

        <div
          ref={plotRef}
          role="group"
          tabIndex={0}
          aria-label={`${title}, ${currentLabel}${on ? ` against ${previousLabel}` : ""}. Use the arrow keys to read each bar.`}
          onKeyDown={onKeyDown}
          onBlur={() => keyboard && (setActive(null), setKeyboard(false))}
          onPointerMove={(e) => {
            if (e.pointerType === "touch" && e.buttons === 0) return;
            setKeyboard(false);
            setActive(pointAt(e.clientX));
          }}
          onPointerDown={(e) => setActive(pointAt(e.clientX))}
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
          className={`relative mt-4 touch-pan-y select-none rounded-lg @md:mt-5 ${FOCUS}`}
          style={{ height: `calc(var(--plot) + ${HEADROOM}px)` }}
        >
          <div aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-border" style={{ top: HEADROOM }} />
          <div aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-border" style={{ top: HEADROOM + plotH / 2 }} />
          {data.map((d, i) => {
            const hc = (Math.max(0, d.current) / max) * plotH;
            const hp = (Math.max(0, d.previous) / max) * plotH;
            const gained = d.current > d.previous;
            const dim = active !== null && active !== i;
            return (
              <div
                key={d.key}
                aria-hidden="true"
                className="absolute inset-y-0"
                style={{ left: `${i * slotPct}%`, width: `${slotPct}%`, opacity: dim ? 0.55 : 1, transition: reduced ? "none" : `opacity 200ms ${EASE}` }}
              >
                <div className="absolute inset-x-0 bottom-0 overflow-clip" style={{ height: visible ? plotH : 0, transition: reduced ? "none" : `height 640ms ${EASE} ${Math.min(i, 14) * 30}ms` }}>
                  {/* The mark: each bar is a full-height column of 2px hairlines (a mask counted up from the baseline),
                      faint where it's empty and lit as far as its value. Last period waits behind this one. */}
                  <div
                    ref={(el) => {
                      prevRefs.current[i] = el;
                    }}
                    className="absolute bottom-0 left-1/2 origin-bottom"
                    style={{ width: single, marginLeft: -single / 2, height: plotH, maskImage: RULE, WebkitMaskImage: RULE, willChange: "transform" }}
                  >
                    <div className="absolute inset-0 bg-foreground/[0.06]" />
                    <div className="absolute inset-x-0 bottom-0 bg-foreground/[0.28]" style={{ height: Math.max(2, hp) }} />
                  </div>
                  {/* This period: the part over last period lights green; a shortfall lights the lines up to where last period reached, in red. */}
                  <div
                    ref={(el) => {
                      curRefs.current[i] = el;
                    }}
                    className="absolute bottom-0 left-1/2"
                    style={{ width: single, marginLeft: -single / 2, height: plotH, maskImage: RULE, WebkitMaskImage: RULE, willChange: "transform" }}
                  >
                    <div className="absolute inset-0 bg-foreground/[0.06]" />
                    {!gained && hp - hc > 0.5 && (
                      <div
                        ref={(el) => {
                          lossRefs.current[i] = el;
                        }}
                        className="absolute inset-x-0 bg-red-500/45 dark:bg-red-400/50"
                        style={{ bottom: hc, height: hp - hc, opacity: 0 }}
                      />
                    )}
                    <div className="absolute inset-x-0 bottom-0 overflow-clip" style={{ height: Math.max(2, hc), background: "var(--chart-1, var(--primary))" }}>
                      {gained && (
                        <div
                          ref={(el) => {
                            gainRefs.current[i] = el;
                          }}
                          className="absolute inset-x-0 top-0 bg-emerald-500 dark:bg-emerald-400"
                          style={{ height: Math.max(0, hc - hp), opacity: 0 }}
                        />
                      )}
                    </div>
                  </div>
                </div>
                <span
                  className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10.5px] leading-4 text-muted-foreground"
                  style={{ opacity: (n - 1 - i) % every === 0 ? 1 : 0 }}
                >
                  {d.label}
                </span>
              </div>
            );
          })}
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 border-t border-border" />

          {/* The readout: this period, and when comparing, the one before and the change. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 flex h-[24px] -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-background px-2.5 text-[11.5px] shadow-[0_0_0_1px_var(--border)]"
            style={{
              left: active !== null ? `clamp(90px, ${(active + 0.5) * slotPct}%, calc(100% - 90px))` : "50%",
              opacity: shown ? 1 : 0,
              scale: shown ? "1" : "0.94",
              transition: reduced ? "none" : `left 380ms ${THROW}, opacity 200ms ${EASE}, scale 260ms ${EASE}`,
            }}
          >
            <span className="text-muted-foreground">
              {shown ? (shown.title ?? shown.label) : " "}
            </span>
            <span className="font-medium tabular-nums text-foreground">
              {shown ? fmt(shown.current) : " "}
            </span>
            <span
              className="grid"
              style={{ gridTemplateColumns: on ? "1fr" : "0fr", opacity: on ? 1 : 0, transition: reduced ? "none" : `grid-template-columns 380ms ${EASE}, opacity 220ms ${EASE}` }}
            >
              <span className="flex min-w-0 items-center gap-1.5 [clip-path:inset(-4px_-2px)]">
                <span className="pl-0.5 text-muted-foreground">vs</span>
                <span className="tabular-nums text-muted-foreground">
                  {shown ? fmt(shown.previous) : " "}
                </span>
                <span className={`font-medium tabular-nums ${shownChange >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                  {pct(shownChange)}
                </span>
              </span>
            </span>
          </div>
        </div>
        <div aria-hidden="true" className="h-5" />

        <p aria-live="polite" className="sr-only">
          {keyboard && shown ? `${shown.title ?? shown.label}: ${fmt(shown.current)}${on ? `, ${previousLabel} ${fmt(shown.previous)}, ${pct(shownChange)}` : ""}` : ""}
        </p>
        <div className="sr-only"><table>
          <caption>
            {title}: {currentLabel} {fmt(total)}, {previousLabel} {fmt(before)}, {pct(change)}
          </caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">{currentLabel}</th>
              <th scope="col">{previousLabel}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}>
                <th scope="row">{d.title ?? d.label}</th>
                <td>{fmt(d.current)}</td>
                <td>{fmt(d.previous)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
      </div>
    </div>
  );
}
