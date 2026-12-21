"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/week-calendar).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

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

/* --- Internal helper: use-time-grid --- */
/* ─────────────────────────────────────────────────────────
 * TIME GRID: the gestures of a calendar week
 *
 *   create    press on an empty slot and drag: a block grows
 *             from where you pressed to where you are, snapped
 *             to the step; on touch, hold for a moment first,
 *             so a swipe still scrolls
 *   move      drag an event: it keeps the spot you grabbed it
 *             by, snaps in time and jumps day to day
 *   resize    drag its top or bottom edge
 *   scroll    near the top or bottom of the scroller the grid
 *             scrolls itself, faster the closer you get
 *
 * The hook only turns pointers into snapped drafts
 * ({ day, start, end } in minutes) and reports a change of
 * step, not every move; the component lays drafts out like
 * any other event, so the overlap columns re-flow live.
 * Plus the date and overlap helpers it needs.
 * ───────────────────────────────────────────────────────── */

type GridItem = { id: string; day: number; start: number; end: number; busy?: boolean };
type GridDraftKind = "create" | "move" | "start" | "end";
type GridDraft = { kind: GridDraftKind; id: string; day: number; start: number; end: number };

// ── Dates ────────────────────────────────────────────────
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = (d: Date, weekStartsOn: number) => {
  const day = startOfDay(d);
  return addDays(day, -((day.getDay() - weekStartsOn + 7) % 7));
};
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();
const atMinutes = (day: Date, minutes: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);

// ── Overlaps ─────────────────────────────────────────────
/**
 * Side-by-side columns for one day: items that overlap (directly or through a chain) form a cluster, each takes the
 * first column that's free when it starts, and the whole cluster shares the cluster's column count.
 */
function layoutDay(items: { id: string; start: number; end: number }[]) {
  const out = new Map<string, { col: number; cols: number }>();
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  let cluster: string[] = [];
  let ends: number[] = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    for (const id of cluster) out.get(id)!.cols = ends.length;
    cluster = [];
    ends = [];
  };
  for (const it of sorted) {
    if (it.start >= clusterEnd && cluster.length) flush();
    let col = ends.findIndex((end) => end <= it.start);
    if (col === -1) {
      col = ends.length;
      ends.push(it.end);
    } else ends[col] = it.end;
    out.set(it.id, { col, cols: 1 });
    cluster.push(it.id);
    clusterEnd = cluster.length === 1 ? it.end : Math.max(clusterEnd, it.end);
  }
  flush();
  return out;
}

// ── Gestures ─────────────────────────────────────────────
type Options = {
  /** The day columns (inside the scroller): pointers are read against it. */
  columns: React.RefObject<HTMLElement | null>;
  scroller: React.RefObject<HTMLElement | null>;
  span: number;
  /** Visible range in minutes from midnight. */
  min: number;
  max: number;
  pxPerMinute: number;
  step: number;
  /** Length of an event made by holding (touch) before dragging. */
  holdDuration: number;
  items: GridItem[];
  /** A new snapped draft, or null when the gesture ends. Called per step, not per move. */
  onDraft: (draft: GridDraft | null) => void;
  /** The gesture ended on a draft. */
  onCommit: (draft: GridDraft) => void;
  /** A press that didn't become a drag: on an event (id) or an empty slot. */
  onTap: (target: { id: string } | { day: number; minute: number }, pointerType: string) => void;
  disabled?: boolean;
};

type Gesture = {
  pointerId: number;
  pointerType: string;
  kind: GridDraftKind;
  id: string;
  x: number;
  y: number;
  downDay: number;
  downMinute: number;
  /** Minutes between the grab point and the event's start. */
  offset: number;
  item: { day: number; start: number; end: number } | null;
  active: boolean;
  held: boolean;
  timer: number;
  draft: GridDraft | null;
};

const HOLD = 360;
const EDGE = 40;
let __use_time_grid_seq = 0;

function useTimeGrid(o: Options) {
  const opts = React.useRef(o);
  React.useLayoutEffect(() => {
    opts.current = o;
  });
  const g = React.useRef<Gesture | null>(null);
  const scrollLoop = React.useRef(0);

  const snap = (m: number) => Math.round(m / opts.current.step) * opts.current.step;
  const floorStep = (m: number) => Math.floor(m / opts.current.step) * opts.current.step;

  /** The grid's box, measured when a gesture starts and adjusted for scrolling, so a drag never forces a layout read. */
  const box = React.useRef<{ left: number; top: number; width: number; scroll: number } | null>(null);
  /** The scroller's offset, kept from its scroll events: reading scrollTop mid-transition would force a style flush. */
  const scrollY = React.useRef(0);
  const measure = () => {
    const r = opts.current.columns.current!.getBoundingClientRect();
    scrollY.current = opts.current.scroller.current?.scrollTop ?? 0;
    return { left: r.left, top: r.top, width: r.width, scroll: scrollY.current };
  };

  /** Pointer position to a day and a minute (unsnapped). */
  const locate = (x: number, y: number) => {
    const { span, min, max, pxPerMinute } = opts.current;
    const r = box.current ?? measure();
    const top = r.top - (scrollY.current - r.scroll);
    const day = Math.min(span - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * span)));
    const minute = Math.min(max, Math.max(min, min + (y - top) / pxPerMinute));
    return { day, minute };
  };

  const compute = () => {
    const s = g.current;
    if (!s?.active) return;
    const { min, max, step, holdDuration } = opts.current;
    const { day, minute } = locate(s.x, s.y);
    let next: GridDraft;
    if (s.kind === "create") {
      const a = floorStep(s.downMinute);
      const b = snap(minute);
      // Held without moving yet (touch): a block of the default length; then it follows the finger from the anchor.
      if (s.held && Math.abs(minute - s.downMinute) < step / 2) next = { kind: "create", id: s.id, day: s.downDay, start: a, end: Math.min(max, a + holdDuration) };
      else if (b > a) next = { kind: "create", id: s.id, day: s.downDay, start: a, end: Math.max(a + step, b) };
      else next = { kind: "create", id: s.id, day: s.downDay, start: Math.max(min, Math.min(b, a)), end: a + step };
    } else {
      const it = s.item!;
      const length = it.end - it.start;
      if (s.kind === "move") {
        const start = Math.min(max - length, Math.max(min, snap(minute - s.offset)));
        next = { kind: "move", id: s.id, day, start, end: start + length };
      } else if (s.kind === "start") next = { kind: "start", id: s.id, day: it.day, start: Math.min(it.end - step, Math.max(min, snap(minute))), end: it.end };
      else next = { kind: "end", id: s.id, day: it.day, start: it.start, end: Math.max(it.start + step, Math.min(max, snap(minute))) };
    }
    const prev = s.draft;
    if (prev && prev.day === next.day && prev.start === next.start && prev.end === next.end) return;
    s.draft = next;
    opts.current.onDraft(next);
  };

  /** Near the scroller's top or bottom edge, scroll it (faster the closer) and re-read the pointer against the moved grid. */
  const autoScroll = () => {
    cancelAnimationFrame(scrollLoop.current);
    const tick = () => {
      const s = g.current;
      const sc = opts.current.scroller.current;
      if (!s?.active || !sc) return;
      const r = sc.getBoundingClientRect();
      const up = s.y < r.top + EDGE ? (r.top + EDGE - s.y) / EDGE : 0;
      const down = s.y > r.bottom - EDGE ? (s.y - (r.bottom - EDGE)) / EDGE : 0;
      const speed = (down - up) * 14;
      if (!speed) return;
      const before = sc.scrollTop;
      sc.scrollTop += speed;
      scrollY.current = sc.scrollTop;
      if (scrollY.current !== before) compute();
      scrollLoop.current = requestAnimationFrame(tick);
    };
    scrollLoop.current = requestAnimationFrame(tick);
  };

  const activate = () => {
    const s = g.current;
    if (!s || s.active) return;
    s.active = true;
    if (s.pointerType === "touch") navigator.vibrate?.(8);
    compute();
  };

  const end = (commit: boolean) => {
    const s = g.current;
    if (!s) return;
    window.clearTimeout(s.timer);
    cancelAnimationFrame(scrollLoop.current);
    g.current = null;
    box.current = null;
    try {
      opts.current.columns.current?.releasePointerCapture(s.pointerId);
    } catch {}
    if (s.active) {
      if (commit && s.draft) opts.current.onCommit(s.draft);
      opts.current.onDraft(null);
    } else if (commit) {
      opts.current.onTap(s.item ? { id: s.id } : { day: s.downDay, minute: floorStep(s.downMinute) }, s.pointerType);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (opts.current.disabled || g.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, [data-grid-ignore]")) return;
    const el = target.closest<HTMLElement>("[data-event-id]");
    const edge = target.closest<HTMLElement>("[data-edge]")?.dataset.edge as "start" | "end" | undefined;
    box.current = measure();
    const { day, minute } = locate(e.clientX, e.clientY);
    const item = el && !el.dataset.busy ? opts.current.items.find((it) => it.id === el.dataset.eventId) ?? null : null;
    g.current = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      kind: item ? (edge ?? "move") : "create",
      id: item ? item.id : `new-${Date.now().toString(36)}-${__use_time_grid_seq++}`,
      x: e.clientX,
      y: e.clientY,
      downDay: day,
      downMinute: minute,
      offset: item ? minute - item.start : 0,
      item: item && { day: item.day, start: item.start, end: item.end },
      active: false,
      held: false,
      timer: 0,
      draft: null,
    };
    if (e.pointerType === "touch") {
      // Hold to pick up; moving first is a scroll.
      g.current.timer = window.setTimeout(() => {
        if (!g.current) return;
        g.current.held = true;
        activate();
      }, HOLD);
    } else {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const s = g.current;
    if (!s || s.pointerId !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - s.x, e.clientY - s.y);
    if (!s.active) {
      if (s.pointerType === "touch") {
        if (moved > 8) end(false);
        return;
      }
      if (moved < 4) return;
      s.x = e.clientX;
      s.y = e.clientY;
      activate();
    }
    s.x = e.clientX;
    s.y = e.clientY;
    compute();
    autoScroll();
  };

  const onPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (g.current?.pointerId === e.pointerId) end(true);
  };
  const onPointerCancel = (e: React.PointerEvent<HTMLElement>) => {
    if (g.current?.pointerId === e.pointerId) end(false);
  };

  // Once a held finger has picked something up, the page mustn't scroll under it (and no context menu).
  React.useEffect(() => {
    const el = o.columns.current;
    if (!el) return;
    const touchMove = (e: TouchEvent) => {
      if (g.current?.active && e.cancelable) e.preventDefault();
    };
    const menu = (e: Event) => {
      if (g.current) e.preventDefault();
    };
    el.addEventListener("touchmove", touchMove, { passive: false });
    el.addEventListener("contextmenu", menu);
    return () => {
      el.removeEventListener("touchmove", touchMove);
      el.removeEventListener("contextmenu", menu);
    };
  }, [o.columns]);

  React.useEffect(() => {
    const sc = o.scroller.current;
    if (!sc) return;
    const onScroll = () => {
      scrollY.current = sc.scrollTop;
    };
    sc.addEventListener("scroll", onScroll, { passive: true });
    return () => sc.removeEventListener("scroll", onScroll);
  }, [o.scroller]);

  React.useEffect(
    () => () => {
      cancelAnimationFrame(scrollLoop.current);
      if (g.current) window.clearTimeout(g.current.timer);
    },
    [],
  );

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture: onPointerCancel };
}

/* ─────────────────────────────────────────────────────────
 * WEEK CALENDAR: the scheduling week, held in the hand
 *
 *   create    drag down an empty slot and a block grows from
 *             where you pressed, snapping to the step while
 *             "9:15 – 10:30" rolls; let go and you name it in
 *             the block itself
 *   move      drag an event between slots and days: it glides
 *             step to step, its times roll, and anything it
 *             lands on eases aside into side-by-side columns
 *             while you're still holding
 *   resize    drag its top or bottom edge
 *   week      ‹ › slide the days in from the side you went
 *             toward; dates roll, the range morphs
 *   now       a hairline across today that moves with the
 *             clock
 *   fail      a save that throws puts the event back with a
 *             shake and says so
 *
 * Seven days wide, three in a narrow container, one on a
 * phone. Hold to pick up on touch, so a swipe still scrolls.
 * ───────────────────────────────────────────────────────── */

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  /** Which of the theme's five chart colours. */
  tone?: 1 | 2 | 3 | 4 | 5;
  /** Time taken by something else (another calendar): drawn as busy, can't be moved, and you can still book over it. */
  busy?: boolean;
}

export interface WeekCalendarProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue"> {
  events?: CalendarEvent[];
  defaultEvents?: CalendarEvent[];
  onEventsChange?: (events: CalendarEvent[]) => void;
  /** A new event, once it's named. Resolve with the stored event (to take its id) or nothing; throw to take it back. */
  onCreate?: (event: CalendarEvent) => Promise<CalendarEvent | void> | CalendarEvent | void;
  /** An event moved or resized. Throw to put it back. */
  onUpdate?: (event: CalendarEvent, previous: CalendarEvent) => Promise<void> | void;
  /** An event deleted (Delete or Backspace on it). Throw to bring it back. */
  onDelete?: (event: CalendarEvent) => Promise<void> | void;
  /** Any day in the range to show. */
  date?: Date;
  defaultDate?: Date;
  onDateChange?: (firstDay: Date) => void;
  /** Days side by side; "auto" shows 7, 3 or 1 to fit the width. 5 is Monday to Friday. */
  days?: 1 | 3 | 5 | 7 | "auto";
  weekStartsOn?: 0 | 1;
  startHour?: number;
  endHour?: number;
  /** Snap, in minutes. */
  step?: number;
  /** Length of an event made by a click or a hold, in minutes. */
  defaultDuration?: number;
  hourHeight?: number;
  /** Height of the scrolling hours, px. */
  height?: number;
  locale?: string;
  label?: string;
}

type Shown = GridItem & { ev: CalendarEvent; draft?: boolean };
type Gone = { key: number; ev: CalendarEvent; style: React.CSSProperties };

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const EMPTY: CalendarEvent[] = [];
/** Short events still get a line of text: drawn at least this tall (the overlap maths uses real times). */
const MIN_HEIGHT = 20;
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
const SHEEN =
  "[mask-image:linear-gradient(90deg,rgb(0_0_0/0.45)_35%,#000_50%,rgb(0_0_0/0.45)_65%)] [mask-size:200%_100%] animate-[ui-sheen_1.4s_linear_infinite] motion-reduce:animate-none motion-reduce:[mask-image:none]";
let seq = 0;

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);

const tint = (tone: number, amount: number) => `color-mix(in oklab, var(--chart-${tone}) ${amount}%, var(--background))`;
const ring = (tone: number, amount: number, width = 1) => `inset 0 0 0 ${width}px color-mix(in oklab, var(--chart-${tone}) ${amount}%, transparent)`;

/** A time whose figures roll when it changes (while an event is being moved), or plain text otherwise. */
const Clock = React.memo(function Clock({ minutes, hour12, live }: { minutes: number; hour12: boolean; live: boolean }) {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const hh = hour12 ? ((h + 11) % 12) + 1 : h;
  const period = h < 12 ? "am" : "pm";
  if (!live) return <span>{`${hh}:${String(m).padStart(2, "0")}${hour12 ? period : ""}`}</span>;
  return (
    <span className="inline-flex items-baseline">
      <NumberRoll value={hh} duration={520} />:
      <NumberRoll value={m} format={{ minimumIntegerDigits: 2 }} duration={520} />
      {hour12 && <TextMorph>{period}</TextMorph>}
    </span>
  );
});

/** A sentence that changes crossfades whole. */
function Line({ text, className = "" }: { text: string; className?: string }) {
  const [shown, setShown] = React.useState({ text, key: 0 });
  const [leaving, setLeaving] = React.useState<{ text: string; key: number }[]>([]);
  if (text !== shown.text) {
    if (shown.text) setLeaving((l) => [...l, shown]);
    setShown({ text, key: shown.key + 1 });
  }
  return (
    <span className={`relative block ${className}`}>
      <span
        key={shown.key}
        className="block truncate"
        ref={(el) => {
          if (!el || shown.key === 0 || el.dataset.in) return;
          el.dataset.in = "1";
          el.animate(
            [
              { opacity: 0, transform: "translateY(0.35em)", filter: "blur(4px)" },
              { opacity: 1, transform: "none", filter: "blur(0px)" },
            ],
            { duration: 420, delay: 60, easing: EASE, fill: "backwards" },
          );
        }}
      >
        {shown.text || " "}
      </span>
      {leaving.map((l) => (
        <span
          key={l.key}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 block truncate"
          ref={(el) => {
            if (!el || el.dataset.out) return;
            el.dataset.out = "1";
            el.animate(
              [
                { opacity: 1, transform: "none", filter: "blur(0px)" },
                { opacity: 0, transform: "translateY(-0.35em)", filter: "blur(4px)" },
              ],
              { duration: 200, easing: EASE, fill: "forwards" },
            ).onfinish = () => setLeaving((all) => all.filter((x) => x.key !== l.key));
          }}
        >
          {l.text}
        </span>
      ))}
    </span>
  );
}

type BlockActions = {
  key: (e: React.KeyboardEvent, id: string) => void;
  focus: (id: string) => void;
  blur: (id: string) => void;
  name: (id: string, value: string | null) => void;
};
type BlockProps = {
  id: string;
  title: string;
  tone: number;
  draft: boolean;
  top: number;
  height: number;
  left: string;
  width: string;
  zIndex: number;
  lifted: boolean;
  selected: boolean;
  tall: boolean;
  /** Tall enough to say what it lands on. */
  roomy: boolean;
  /** What it overlaps while held, or "". */
  over: string;
  live: boolean;
  naming: boolean;
  saving: boolean;
  start: number;
  end: number;
  hour12: boolean;
  reduced: boolean;
  label: string;
  keysId: string;
  actions: React.RefObject<BlockActions>;
};

/** One event. Memoised on plain values, so a drag step re-renders only the events that moved. */
const EventBlock = React.memo(function EventBlock(p: BlockProps) {
  const a = p.actions;
  const ref = React.useRef<HTMLDivElement>(null);
  const last = React.useRef<{ top: number; left: number } | null>(null);
  // While held, a step moves the block once in layout and the eye follows a transform glide (additive, so steps that
  // come quicker than the glide just stack): no layout work per frame.
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const now = { top: el.offsetTop, left: el.offsetLeft };
    const was = last.current;
    last.current = now;
    if (!was || !p.lifted || p.reduced) return;
    const dx = was.left - now.left;
    const dy = was.top - now.top;
    if (dx || dy) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], { duration: 220, easing: EASE, composite: "add" });
  });
  return (
    <div
      ref={ref}
      data-event-id={p.id}
      role="button"
      tabIndex={p.draft ? -1 : 0}
      aria-label={p.label}
      aria-describedby={p.keysId}
      aria-pressed={p.selected}
      onKeyDown={(e) => a.current.key(e, p.id)}
      onFocus={() => a.current.focus(p.id)}
      onBlur={() => a.current.blur(p.id)}
      className={`group/event absolute flex flex-col overflow-hidden rounded-[8px] px-1.5 text-left outline-none ${p.tall ? "py-1" : "justify-center"} ${
        p.lifted ? "cursor-grabbing" : "cursor-grab"
      } ${p.saving ? SHEEN : ""}`}
      style={{
        top: p.top,
        height: p.height,
        left: p.left,
        width: p.width,
        zIndex: p.lifted ? 40 : p.selected ? 30 : p.zIndex,
        background: tint(p.tone, p.lifted ? 20 : 13),
        boxShadow: ring(p.tone, p.lifted || p.selected ? 85 : 42, p.selected ? 1.5 : 1),
        transform: p.lifted ? "scale(1.015)" : "none",
        transition: p.reduced
          ? "none"
          : `${p.lifted ? "" : `top 200ms ${EASE}, left 260ms ${EASE}, `}height 200ms ${EASE}, width 260ms ${EASE}, transform 200ms ${EASE}, background-color 200ms, box-shadow 200ms`,
        willChange: p.lifted ? "translate" : undefined,
      }}
    >
      {p.naming ? (
        <input
          autoFocus
          defaultValue={p.title}
          placeholder="New event"
          aria-label="Event name"
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") a.current.name(p.id, e.currentTarget.value);
            if (e.key === "Escape") a.current.name(p.id, null);
          }}
          onBlur={(e) => a.current.name(p.id, e.currentTarget.value)}
          className="w-full min-w-0 bg-transparent text-[12px] font-medium outline-none placeholder:text-muted-foreground [@media(pointer:coarse)]:text-[16px]"
        />
      ) : (
        <span className={`truncate font-medium leading-tight ${p.tall ? "text-[12px]" : "text-[11px]"} ${p.title ? "" : "text-muted-foreground"}`}>
          {p.title || "New event"}
          {!p.tall && (
            <span className="ml-1 font-normal text-muted-foreground tabular-nums">
              <Clock minutes={p.start} hour12={p.hour12} live={p.live} />
            </span>
          )}
        </span>
      )}
      {p.tall && (
        <span className="mt-0.5 flex items-baseline gap-1 truncate text-[11px] leading-tight text-muted-foreground tabular-nums">
          <Clock minutes={p.start} hour12={p.hour12} live={p.live} />
          <span>–</span>
          <Clock minutes={p.end} hour12={p.hour12} live={p.live} />
        </span>
      )}
      {/* What it lands on, said while it's held over it. */}
      {p.roomy && (
        <span className="grid transition-[grid-template-rows,opacity] duration-200" style={{ gridTemplateRows: p.over ? "1fr" : "0fr", opacity: p.over ? 1 : 0, transitionTimingFunction: EASE }}>
          <span className="min-w-0 overflow-hidden">
            <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] leading-tight text-amber-700 dark:text-amber-400">
              <span className="size-1.5 shrink-0 rounded-full bg-current" />
              <span className="truncate">Overlaps {p.over}</span>
            </span>
          </span>
        </span>
      )}
      {!p.draft && !p.naming && (
        <>
          <span data-edge="start" aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 cursor-ns-resize" />
          <span data-edge="end" aria-hidden="true" className="absolute inset-x-0 bottom-0 flex h-2 cursor-ns-resize items-end justify-center pb-[3px]">
            <span className="h-px w-4 rounded-full bg-current opacity-0 transition-opacity group-hover/event:opacity-30" />
          </span>
        </>
      )}
    </div>
  );
});

const DayHead = React.memo(function DayHead({ weekday, date, today, dir }: { weekday: string; date: number; today: boolean; dir: "up" | "down" | undefined }) {
  return (
    <div className="flex flex-col items-center gap-0.5 border-l border-border py-2" aria-hidden="true">
      <span className="text-[11px] uppercase tracking-[0.04em] text-muted-foreground">
        <TextMorph>{weekday}</TextMorph>
      </span>
      <span className={`text-[15px] tabular-nums leading-none ${today ? "font-semibold text-primary" : "font-medium"}`}>
        <NumberRoll value={date} direction={dir} duration={700} />
      </span>
    </div>
  );
});

export function WeekCalendar({
  events: controlled,
  defaultEvents,
  onEventsChange,
  onCreate,
  onUpdate,
  onDelete,
  date,
  defaultDate,
  onDateChange,
  days: daysProp = "auto",
  weekStartsOn = 1,
  startHour = 7,
  endHour = 21,
  step = 15,
  defaultDuration = 30,
  hourHeight = 44,
  height = 420,
  locale,
  label = "Calendar",
  className = "",
  ...props
}: WeekCalendarProps) {
  const reduced = useReducedMotion();
  const uid = React.useId();
  const [own, setOwn] = React.useState<CalendarEvent[]>(defaultEvents ?? EMPTY);
  const events = controlled ?? own;
  const eventsRef = React.useRef(events);
  React.useLayoutEffect(() => {
    eventsRef.current = events;
  });
  const [anchorOwn, setAnchorOwn] = React.useState(() => startOfDay(defaultDate ?? new Date()));
  const anchor = date ? startOfDay(date) : anchorOwn;
  const [width, setWidth] = React.useState(0);
  const [draft, setDraft] = React.useState<GridDraft | null>(null);
  const [naming, setNaming] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState<ReadonlySet<string>>(() => new Set());
  const [rolling, setRolling] = React.useState<ReadonlySet<string>>(() => new Set());
  const [gone, setGone] = React.useState<Gone[]>([]);
  const [notice, setNotice] = React.useState<{ text: string; key: number } | null>(null);
  const [announce, setAnnounce] = React.useState("");
  const [cursor, setCursor] = React.useState<{ day: number; minute: number } | null>(null);
  const [now, setNow] = React.useState<Date | null>(null);
  const [slide, setSlide] = React.useState<{ dir: number; key: number } | null>(null);
  /** The range we just left: its events slide out the other way while the new ones come in. */
  const [outgoing, setOutgoing] = React.useState<{ key: number; dir: number; blocks: { id: string; style: React.CSSProperties; ev: CalendarEvent }[] } | null>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const columnsRef = React.useRef<HTMLDivElement>(null);
  const goneKey = React.useRef(0);
  const nextKey = React.useRef(0);

  // ── Range ──────────────────────────────────────────────
  const span = daysProp === "auto" ? (width === 0 || width >= 560 ? 7 : width >= 300 ? 3 : 1) : daysProp;
  const first = React.useMemo(
    () => (span === 7 ? startOfWeek(anchor, weekStartsOn) : span === 5 ? startOfWeek(anchor, 1) : anchor),
    [span, anchor, weekStartsOn],
  );
  const days = React.useMemo(() => Array.from({ length: span }, (_, i) => addDays(first, i)), [first, span]);
  const min = startHour * 60;
  const max = endHour * 60;
  const ppm = hourHeight / 60;
  const hour12 = React.useMemo(() => new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hour12 ?? false, [locale]);
  const fmt = React.useMemo(
    () => ({
      weekday: new Intl.DateTimeFormat(locale, { weekday: "short" }),
      long: new Intl.DateTimeFormat(locale, { weekday: "long", hour: "numeric", minute: "2-digit" }),
      time: new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }),
      hour: new Intl.DateTimeFormat(locale, { hour: "numeric" }),
      range: new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }),
      day: new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric" }),
    }),
    [locale],
  );
  const formatDateRange = (a: Date, b: Date) => {
    const withRange = fmt.range as Intl.DateTimeFormat & { formatRange?: (startDate: Date | number, endDate: Date | number) => string };
    return typeof withRange.formatRange === "function" ? withRange.formatRange(a, b) : `${fmt.range.format(a)} – ${fmt.range.format(b)}`;
  };
  const rangeLabel = span === 1 ? fmt.day.format(days[0]) : formatDateRange(days[0], days[span - 1]);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The clock: on mount (so the server never renders a stale "now"), then once a minute, on the minute.
  React.useEffect(() => {
    let timer = 0;
    const tick = () => {
      const d = new Date();
      setNow(d);
      timer = window.setTimeout(tick, 60_000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 20);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, []);

  // Open on the working day: an hour and a half before now when today is in view, else at 8.
  const scrolled = React.useRef(false);
  React.useLayoutEffect(() => {
    const sc = scrollerRef.current;
    if (!sc || scrolled.current || !now) return;
    scrolled.current = true;
    const today = days.some((d) => sameDay(d, now));
    const at = today ? minutesOf(now) - 90 : 8 * 60;
    sc.scrollTop = Math.max(0, (at - min) * ppm);
  }, [now, days, min, ppm]);

  const go = (dir: number) => {
    const by = span === 5 ? 7 : span;
    const next = dir === 0 ? startOfDay(new Date()) : addDays(anchor, dir * by);
    const nextFirst = span === 7 ? startOfWeek(next, weekStartsOn) : span === 5 ? startOfWeek(next, 1) : next;
    const d = Math.sign(nextFirst.getTime() - first.getTime());
    if (!d) return;
    if (!date) setAnchorOwn(next);
    onDateChange?.(nextFirst);
    if (!reduced) setOutgoing({ key: ++nextKey.current, dir: d, blocks: shown.map((it) => ({ id: it.id, style: geometry(it), ev: it.ev })) });
    setSlide((s) => ({ dir: d, key: (s?.key ?? 0) + 1 }));
    setSelected(null);
    setCursor(null);
    setAnnounce(span === 1 ? fmt.day.format(nextFirst) : formatDateRange(nextFirst, addDays(nextFirst, span - 1)));
  };

  // ── Events in view ─────────────────────────────────────
  const commit = (next: CalendarEvent[]) => {
    eventsRef.current = next;
    if (controlled === undefined) setOwn(next);
    onEventsChange?.(next);
  };
  const flash = (text: string) => {
    const key = ++nextKey.current;
    setNotice({ text, key });
    window.setTimeout(() => setNotice((n) => (n?.key === key ? null : n)), 3200);
  };

  const items: Shown[] = React.useMemo(
    () =>
      events.flatMap((ev) => {
        const s = new Date(ev.start);
        const e = new Date(ev.end);
        const day = days.findIndex((d) => sameDay(d, s));
        if (day < 0) return [];
        const end = sameDay(s, e) ? minutesOf(e) : 24 * 60;
        return [{ id: ev.id, day, start: Math.max(min, minutesOf(s)), end: Math.min(max, end), busy: ev.busy, ev }];
      }),
    [events, days, min, max],
  );

  const shown: Shown[] = !draft
    ? items
    : draft.kind === "create"
      ? [...items, { id: draft.id, day: draft.day, start: draft.start, end: draft.end, draft: true, ev: { id: draft.id, title: "", start: atMinutes(days[draft.day], draft.start), end: atMinutes(days[draft.day], draft.end), tone: 1 } }]
      : items.map((it) => (it.id === draft.id ? { ...it, day: draft.day, start: draft.start, end: draft.end } : it));

  const layout = new Map<string, { col: number; cols: number }>();
  for (let d = 0; d < span; d++) layoutDay(shown.filter((it) => it.day === d && !it.busy)).forEach((v, k) => layout.set(k, v));

  /**
   * Where an event sits. Overlapping events fan out rather than splitting into slivers: each takes its column's start,
   * reaches 1.6 columns across (never past the day), and later columns sit on top, so every title keeps some room.
   */
  const geometry = (it: { day: number; start: number; end: number; id: string; busy?: boolean }): React.CSSProperties & { zIndex: number } => {
    const l = it.busy ? { col: 0, cols: 1 } : (layout.get(it.id) ?? { col: 0, cols: 1 });
    const col = 100 / span;
    const reach = Math.min(l.cols - l.col, l.col === l.cols - 1 ? 1 : 1.6);
    return {
      top: (it.start - min) * ppm + 1,
      height: Math.max(MIN_HEIGHT, (it.end - it.start) * ppm - 2),
      left: `calc(${it.day * col + (l.col * col) / l.cols}% + ${l.col ? 0 : 2}px)`,
      width: `calc(${(col / l.cols) * reach}% - ${l.col ? 2 : 4}px)`,
      zIndex: 10 + l.col,
    };
  };

  const overlapsOf = (it: { id: string; day: number; start: number; end: number }) =>
    shown.filter((o) => o.id !== it.id && o.day === it.day && o.start < it.end && o.end > it.start).map((o) => (o.busy ? "busy time" : o.ev.title || "an event"));

  const describe = (ev: { title: string }, it: { day: number; start: number; end: number }) =>
    `${ev.title || "New event"}, ${fmt.long.format(atMinutes(days[it.day], it.start))} to ${fmt.time.format(atMinutes(days[it.day], it.end))}`;

  const roll = (id: string) => {
    setRolling((s) => new Set(s).add(id));
    window.setTimeout(() => setRolling((s) => {
      const n = new Set(s);
      n.delete(id);
      return n;
    }), 1200);
  };

  const shake = (id: string) => {
    if (reduced) return;
    rootRef.current?.querySelector<HTMLElement>(`[data-event-id="${CSS.escape(id)}"]`)?.animate(
      [{ transform: "none" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(-2px)" }, { transform: "none" }],
      { duration: 380, easing: "ease-out", composite: "add" },
    );
  };

  /** Leaves through a fold: a copy where it was shrinks a little and blurs out. */
  const fold = (ev: CalendarEvent) => {
    const it = items.find((x) => x.id === ev.id);
    if (!it || reduced) return;
    setGone((g) => [...g, { key: ++goneKey.current, ev, style: geometry(it) }]);
  };

  const update = async (next: CalendarEvent, prev: CalendarEvent, how: string) => {
    commit(eventsRef.current.map((e) => (e.id === next.id ? next : e)));
    roll(next.id);
    const it = { day: days.findIndex((d) => sameDay(d, next.start)), start: minutesOf(next.start), end: minutesOf(next.end) };
    const over = it.day >= 0 ? overlapsOf({ id: next.id, ...it }) : [];
    if (it.day >= 0) setAnnounce(`${how} ${describe(next, it)}.${over.length ? ` Overlaps ${over[0]}.` : ""}`);
    if (!onUpdate) return;
    try {
      await onUpdate(next, prev);
    } catch {
      commit(eventsRef.current.map((e) => (e.id === next.id ? prev : e)));
      roll(next.id);
      flash(`Couldn't move “${prev.title}”. It's back where it was.`);
      setAnnounce(`Couldn't save. ${prev.title} is back where it was.`);
      window.setTimeout(() => shake(next.id), 240);
    }
  };

  const remove = async (ev: CalendarEvent) => {
    fold(ev);
    commit(eventsRef.current.filter((e) => e.id !== ev.id));
    setSelected(null);
    setAnnounce(`Deleted ${ev.title}.`);
    columnsRef.current?.focus({ preventScroll: true });
    if (!onDelete) return;
    try {
      await onDelete(ev);
    } catch {
      commit([...eventsRef.current, ev]);
      flash(`Couldn't delete “${ev.title}”.`);
      window.setTimeout(() => shake(ev.id), 60);
    }
  };

  const create = (day: number, start: number, end: number, id?: string) => {
    const finalId = id ?? `new-${seq++}`;
    const ev: CalendarEvent = { id: finalId, title: "", start: atMinutes(days[day], start), end: atMinutes(days[day], end), tone: 1 };
    commit([...eventsRef.current, ev]);
    setNaming(finalId);
    setSelected(finalId);
    roll(finalId);
  };

  const finishNaming = async (id: string, title: string | null) => {
    if (naming !== id) return;
    setNaming(null);
    const ev = eventsRef.current.find((e) => e.id === id);
    if (!ev) return;
    if (title === null) {
      fold(ev);
      commit(eventsRef.current.filter((e) => e.id !== id));
      setAnnounce("Discarded the new event.");
      return;
    }
    const named = { ...ev, title: title.trim() || "New event" };
    commit(eventsRef.current.map((e) => (e.id === id ? named : e)));
    const it = { day: days.findIndex((d) => sameDay(d, named.start)), start: minutesOf(named.start), end: minutesOf(named.end) };
    setAnnounce(`Added ${describe(named, it)}.`);
    if (!onCreate) return;
    setSaving((s) => new Set(s).add(id));
    try {
      const stored = await onCreate(named);
      if (stored && stored.id !== id) commit(eventsRef.current.map((e) => (e.id === id ? { ...named, ...stored } : e)));
    } catch {
      shake(id);
      window.setTimeout(() => {
        const cur = eventsRef.current.find((e) => e.id === id);
        if (cur) fold(cur);
        commit(eventsRef.current.filter((e) => e.id !== id));
      }, reduced ? 0 : 420);
      flash(`Couldn't save “${named.title}”.`);
      setAnnounce(`Couldn't save ${named.title}.`);
    } finally {
      setSaving((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
    }
  };

  // ── Gestures ───────────────────────────────────────────
  const grid = useTimeGrid({
    columns: columnsRef,
    scroller: scrollerRef,
    span,
    min,
    max,
    pxPerMinute: ppm,
    step,
    holdDuration: defaultDuration,
    items: items.filter((it) => !it.busy && it.id !== naming),
    disabled: !!naming,
    onDraft: setDraft,
    onCommit: (d) => {
      if (d.kind === "create") return create(d.day, d.start, d.end, d.id);
      const prev = eventsRef.current.find((e) => e.id === d.id);
      if (!prev) return;
      const next = { ...prev, start: atMinutes(days[d.day], d.start), end: atMinutes(days[d.day], d.end) };
      if (next.start.getTime() === new Date(prev.start).getTime() && next.end.getTime() === new Date(prev.end).getTime()) return;
      setSelected(d.id);
      update(next, prev, d.kind === "move" ? "Moved to" : "Now");
    },
    onTap: (t, pointer) => {
      if ("id" in t) {
        setSelected(t.id);
        rootRef.current?.querySelector<HTMLElement>(`[data-event-id="${CSS.escape(t.id)}"]`)?.focus({ preventScroll: true });
        return;
      }
      setSelected(null);
      // A click makes an event; a tap on a phone only scrolls (hold to make one).
      if (pointer !== "touch") create(t.day, t.minute, Math.min(max, t.minute + defaultDuration));
    },
  });

  // ── Keys ───────────────────────────────────────────────
  const onEventKey = (e: React.KeyboardEvent, it: Shown) => {
    if (naming === it.id || it.busy) return;
    const ev = it.ev;
    const move = (dDay: number, dStart: number, dEnd: number) => {
      const day = it.day + dDay;
      if (day < 0 || day >= span) return;
      const start = it.start + dStart;
      const end = it.end + dEnd;
      if (start < min || end > max || end - start < step) return;
      update({ ...ev, start: atMinutes(days[day], start), end: atMinutes(days[day], end) }, ev, dStart === dEnd ? "Moved to" : "Now");
    };
    const keys: Record<string, () => void> = {
      ArrowUp: () => (e.shiftKey ? move(0, 0, -step) : move(0, -step, -step)),
      ArrowDown: () => (e.shiftKey ? move(0, 0, step) : move(0, step, step)),
      ArrowLeft: () => move(-1, 0, 0),
      ArrowRight: () => move(1, 0, 0),
      Enter: () => setNaming(it.id),
      Delete: () => remove(ev),
      Backspace: () => remove(ev),
      Escape: () => columnsRef.current?.focus({ preventScroll: true }),
    };
    const run = keys[e.key];
    if (!run) return;
    e.preventDefault();
    e.stopPropagation();
    run();
  };

  const onGridKey = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const c = cursor ?? { day: Math.max(0, now ? days.findIndex((d) => sameDay(d, now)) : 0), minute: 9 * 60 };
    const set = (day: number, minute: number) => {
      const next = { day: Math.max(0, Math.min(span - 1, day)), minute: Math.max(min, Math.min(max - step, minute)) };
      setCursor(next);
      setAnnounce(`${fmt.long.format(atMinutes(days[next.day], next.minute))}`);
      const sc = scrollerRef.current;
      const y = (next.minute - min) * ppm;
      if (sc && (y < sc.scrollTop || y > sc.scrollTop + sc.clientHeight - 40)) sc.scrollTop = y - sc.clientHeight / 3;
    };
    const keys: Record<string, () => void> = {
      ArrowUp: () => set(c.day, c.minute - step),
      ArrowDown: () => set(c.day, c.minute + step),
      ArrowLeft: () => set(c.day - 1, c.minute),
      ArrowRight: () => set(c.day + 1, c.minute),
      PageUp: () => go(-1),
      PageDown: () => go(1),
      Enter: () => create(c.day, c.minute, Math.min(max, c.minute + defaultDuration)),
    };
    const run = keys[e.key];
    if (!run) return;
    e.preventDefault();
    if (!cursor && e.key !== "Enter") setCursor(c);
    run();
  };

  // Handlers the memoised blocks call through a stable ref, so they never re-render just because these were re-created.
  const shownRef = React.useRef(shown);
  const fallbackActions = React.useMemo<BlockActions>(
    () => ({
      key: () => {},
      focus: () => {},
      blur: () => {},
      name: () => {},
    }),
    [],
  );
  const actions = React.useRef<BlockActions>(fallbackActions);
  React.useLayoutEffect(() => {
    shownRef.current = shown;
    actions.current = {
      key: (e, id) => {
        const it = shownRef.current.find((x) => x.id === id);
        if (it) onEventKey(e, it);
      },
      focus: (id) => setSelected(id),
      blur: (id) => setSelected((s) => (s === id ? null : s)),
      name: (id, value) => finishNaming(id, value),
    };
  });

  // ── Render ─────────────────────────────────────────────
  const today = now ? days.findIndex((d) => sameDay(d, now)) : -1;
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const gridHeight = (max - min) * ppm;

  return (
    <div ref={rootRef} className={`w-full text-foreground ${className}`} {...props}>
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-[14px] font-medium tracking-[-0.01em]">
          <TextMorph>{rangeLabel}</TextMorph>
        </p>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => go(0)}
            className={`mr-1 inline-flex h-7 cursor-pointer items-center rounded-full px-2.5 text-[12px] font-medium shadow-[inset_0_0_0_1px_var(--border)] transition-colors hover:bg-accent ${FOCUS}`}
          >
            Today
          </button>
          <button type="button" aria-label="Previous" onClick={() => go(-1)} className={`flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground ${FOCUS}`}>
            <ChevronLeft className="size-4" strokeWidth={1.75} />
          </button>
          <button type="button" aria-label="Next" onClick={() => go(1)} className={`flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground ${FOCUS}`}>
            <ChevronRight className="size-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
      <div className="grid transition-[grid-template-rows] duration-300" style={{ gridTemplateRows: notice ? "1fr" : "0fr", transitionTimingFunction: EASE }}>
        <div className="min-w-0 overflow-hidden">
          <Line text={notice?.text ?? ""} className="pt-1.5 text-[12.5px] text-red-600 dark:text-red-400" />
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-[16px] border border-border">
        {/* Day heads */}
        <div className="flex border-b border-border">
          <div className="w-11 shrink-0" />
          <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${span}, minmax(0, 1fr))` }}>
            {days.map((d, i) => (
              <DayHead key={i} weekday={fmt.weekday.format(d)} date={d.getDate()} today={i === today} dir={slide ? (slide.dir > 0 ? "up" : "down") : undefined} />
            ))}
          </div>
        </div>

        <div ref={scrollerRef} className="relative overflow-y-auto overscroll-contain" style={{ height }}>
          <div className="relative flex" style={{ height: gridHeight }}>
            {/* Hours */}
            <div className="relative w-11 shrink-0" aria-hidden="true">
              {hours.slice(1).map((h) => (
                <span key={h} className="absolute right-2 -translate-y-1/2 text-[10.5px] tabular-nums text-muted-foreground" style={{ top: (h * 60 - min) * ppm }}>
                  {fmt.hour.format(atMinutes(days[0], h * 60))}
                </span>
              ))}
            </div>

            <div
              ref={columnsRef}
              tabIndex={0}
              role="group"
              aria-label={`${label}, ${rangeLabel}`}
              aria-describedby={`${uid}-grid-keys`}
              onKeyDown={onGridKey}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setCursor(null);
              }}
              {...grid}
              className="relative flex-1 cursor-cell touch-pan-y select-none outline-none"
              style={{
                backgroundImage: `linear-gradient(to bottom, var(--border) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--border) 45%, transparent) 1px, transparent 1px)`,
                backgroundSize: `100% ${hourHeight}px, 100% ${hourHeight}px`,
                backgroundPosition: `0 ${hourHeight - 0.5}px, 0 ${hourHeight / 2 - 0.5}px`,
              }}
            >
              {/* Day separators */}
              <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${span}, minmax(0, 1fr))` }} aria-hidden="true">
                {days.map((_, i) => (
                  <div key={i} className="border-l border-border" />
                ))}
              </div>

              {/* The keyboard's slot */}
              {cursor && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute rounded-[8px] shadow-[inset_0_0_0_1.5px_var(--ring)]"
                  style={{ ...geometry({ id: "cursor", busy: true, day: cursor.day, start: cursor.minute, end: cursor.minute + defaultDuration }), transition: reduced ? "none" : `top 180ms ${EASE}, left 220ms ${EASE}` }}
                />
              )}

              {outgoing && (
                <div
                  key={outgoing.key}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  ref={(el) => {
                    if (!el || el.dataset.out) return;
                    el.dataset.out = "1";
                    el.animate(
                      [
                        { transform: "none", opacity: 1, filter: "blur(0px)" },
                        { transform: `translateX(${-outgoing.dir * 32}px)`, opacity: 0, filter: "blur(4px)" },
                      ],
                      { duration: 260, easing: EASE, fill: "forwards" },
                    ).onfinish = () => setOutgoing((o) => (o?.key === outgoing.key ? null : o));
                  }}
                >
                  {outgoing.blocks.map((b) => (
                    <div
                      key={b.id}
                      className="absolute overflow-hidden rounded-[8px] px-1.5 py-1 text-[12px] font-medium"
                      style={
                        b.ev.busy
                          ? { ...b.style, backgroundImage: "repeating-linear-gradient(135deg, color-mix(in oklab, var(--foreground) 9%, transparent) 0 1px, transparent 1px 6px)", boxShadow: "inset 0 0 0 1px var(--border)" }
                          : { ...b.style, background: tint(b.ev.tone ?? 1, 13), boxShadow: ring(b.ev.tone ?? 1, 42) }
                      }
                    >
                      <span className="block truncate">{b.ev.busy ? "" : b.ev.title || "New event"}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Events: one layer for the whole range, so an event dragged across days glides there. */}
              <div
                key={slide?.key ?? 0}
                className="absolute inset-0"
                ref={(el) => {
                  if (!el || !slide || reduced || el.dataset.in) return;
                  el.dataset.in = "1";
                  el.animate(
                    [
                      { transform: `translateX(${slide.dir * 32}px)`, opacity: 0, filter: "blur(4px)" },
                      { transform: "none", opacity: 1, filter: "blur(0px)" },
                    ],
                    { duration: 460, easing: EASE },
                  );
                }}
              >
                {shown.map((it) => {
                  const ev = it.ev;
                  const lifted = draft?.id === it.id;
                  const g = geometry(it);
                  if (it.busy)
                    return (
                      <div
                        key={it.id}
                        data-event-id={it.id}
                        data-busy="1"
                        aria-label={`Busy, ${fmt.long.format(atMinutes(days[it.day], it.start))} to ${fmt.time.format(atMinutes(days[it.day], it.end))}`}
                        role="note"
                        className="pointer-events-none absolute overflow-hidden rounded-[8px] px-1.5 py-1 text-[11px] text-muted-foreground"
                        style={{
                          ...g,
                          backgroundImage: "repeating-linear-gradient(135deg, color-mix(in oklab, var(--foreground) 9%, transparent) 0 1px, transparent 1px 6px)",
                          boxShadow: "inset 0 0 0 1px var(--border)",
                        }}
                      >
                        {ev.title || "Busy"}
                      </div>
                    );
                  const over = lifted ? (overlapsOf(it)[0] ?? "") : "";
                  const tall = (it.end - it.start) * ppm - 2 >= 34;
                  return (
                    <EventBlock
                      key={it.id}
                      id={it.id}
                      title={ev.title}
                      tone={ev.tone ?? 1}
                      draft={!!it.draft}
                      top={g.top as number}
                      height={g.height as number}
                      left={g.left as string}
                      width={g.width as string}
                      zIndex={g.zIndex}
                      lifted={lifted}
                      selected={selected === it.id && !lifted}
                      tall={tall}
                      roomy={tall && (it.end - it.start) * ppm >= 52}
                      over={over}
                      live={lifted || rolling.has(it.id)}
                      naming={naming === it.id}
                      saving={saving.has(it.id)}
                      start={it.start}
                      end={it.end}
                      hour12={hour12}
                      reduced={reduced}
                      label={describe(ev, it) + (over ? `. Overlaps ${over}.` : "")}
                      keysId={`${uid}-event-keys`}
                      actions={actions}
                    />
                  );
                })}

                {gone.map((g) => (
                  <div
                    key={g.key}
                    aria-hidden="true"
                    className="pointer-events-none absolute overflow-hidden rounded-[8px] px-1.5 py-1 text-[12px] font-medium"
                    style={{ ...g.style, background: tint(g.ev.tone ?? 1, 13), boxShadow: ring(g.ev.tone ?? 1, 42) }}
                    ref={(el) => {
                      if (!el || el.dataset.out) return;
                      el.dataset.out = "1";
                      el.animate(
                        [
                          { opacity: 1, transform: "none", filter: "blur(0px)" },
                          { opacity: 0, transform: "scale(0.94)", filter: "blur(4px)" },
                        ],
                        { duration: 280, easing: EASE, fill: "forwards" },
                      ).onfinish = () => setGone((all) => all.filter((x) => x.key !== g.key));
                    }}
                  >
                    {g.ev.title || "New event"}
                  </div>
                ))}
              </div>

              {/* Now */}
              {today >= 0 && now && minutesOf(now) >= min && minutesOf(now) <= max && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute z-50 h-px bg-primary"
                  style={{
                    top: (minutesOf(now) - min) * ppm,
                    left: `${(today / span) * 100}%`,
                    width: `${100 / span}%`,
                    transition: reduced ? "none" : `top 1s ${EASE}`,
                  }}
                >
                  <span className="absolute -left-[3.5px] -top-[3px] size-[7px] rounded-full bg-primary" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <p id={`${uid}-grid-keys`} className="sr-only">
        Arrow keys pick a time, Enter adds an event there, Page Up and Page Down change the {span === 1 ? "day" : "week"}. Tab moves to the events.
      </p>
      <p id={`${uid}-event-keys`} className="sr-only">
        Arrow keys move the event, Shift with up or down changes its length, Enter renames it, Delete removes it.
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
