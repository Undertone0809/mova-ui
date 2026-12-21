"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/dot-meter).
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
 * DOT METER: several goals at once, each a small field of dots
 *
 *   arrive    each goal's dots pour in from above like grains and
 *             settle bottom row first, one goal after another
 *   grow      a bigger value pours only the new grains, from the
 *             top of the field down onto the ones already there
 *   shrink    the top grains lift out, last in first out
 *   over      past the goal a second, deeper lap of grains falls
 *             onto the first, from the bottom again
 *   point     point at (or focus) a goal and the others dim; its
 *             name becomes its share of the goal
 *
 * Every grain moves by transform only (one Web Animation each);
 * nothing re-renders while they fall.
 * ───────────────────────────────────────────────────────── */

export interface DotMeterItem {
  key: string;
  label: string;
  value: number;
  goal: number;
  /** Shown after the figures, e.g. "g" or "GB". */
  unit?: string;
  /** Any CSS colour. Defaults to your chart colours in turn. */
  color?: string;
  /** A small icon before the name. */
  icon?: React.ReactNode;
}

export interface DotMeterProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  items: DotMeterItem[];
  title?: string;
  /** A headline figure beside the title, e.g. today's calories. */
  total?: number;
  totalUnit?: string;
  /** Dots across and down in each field; together they stand for one goal. */
  columns?: number;
  rows?: number;
  format?: Intl.NumberFormatOptions;
  locales?: string | string[];
}

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-4 focus-visible:ring-offset-background";
const GAP = 3;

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

const mix = (color: string, amount: number, into = "transparent") => `color-mix(in oklab, ${color} ${amount}%, ${into})`;

export function DotMeter({
  items,
  title = "Today",
  total,
  totalUnit,
  columns = 8,
  rows = 5,
  format,
  locales,
  className = "",
  ...props
}: DotMeterProps) {
  const reduced = useReducedMotion();
  const hydrated = useHydrated();
  const locale = locales ?? (hydrated ? undefined : "en-US");
  const [visible, setVisible] = React.useState(false);
  const [active, setActive] = React.useState<string | null>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);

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

  const fmt = (v: number) => new Intl.NumberFormat(locale, format).format(v);

  return (
    <div ref={rootRef} className={`w-full rounded-[22px] bg-background shadow-[0_0_0_1px_var(--border)] ${className}`} {...props}>
      {/* Its natural width where the parent sizes to its content (a centred flex column), without forcing it on narrow screens. */}
      <div aria-hidden="true" data-natural-width className="grid h-0" style={{ gridTemplateColumns: "minmax(0, 440px)" }} />
      <div className="@container w-full">
        <div className="p-4 @md:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate text-[12.5px] text-muted-foreground @md:text-[13px]">{title}</p>
            {total !== undefined && (
              <p className="shrink-0 text-[15px] font-medium tracking-[-0.02em] text-foreground tabular-nums @md:text-[17px]">
                <NumberRoll value={visible ? total : 0} format={format} locales={locale} duration={1100} />
                {totalUnit && <span className="ml-1 text-[12px] font-normal tracking-normal text-muted-foreground @md:text-[13px]">{totalUnit}</span>}
              </p>
            )}
          </div>

          <div
            className="mt-4 grid gap-x-4 @md:mt-5 @md:gap-x-6"
            style={{ gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))` }}
            onPointerLeave={(e) => {
              if (e.pointerType !== "touch") setActive(null);
            }}
          >
            {items.map((item, i) => (
              <Field
                key={item.key}
                item={item}
                color={item.color ?? `var(--chart-${(i % 5) + 1}, var(--primary))`}
                index={i}
                columns={columns}
                rows={rows}
                visible={visible}
                reduced={reduced}
                dim={active !== null && active !== item.key}
                pointed={active === item.key}
                onPoint={setActive}
                fmt={fmt}
                format={format}
                locale={locale}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface FieldProps {
  item: DotMeterItem;
  color: string;
  index: number;
  columns: number;
  rows: number;
  visible: boolean;
  reduced: boolean;
  dim: boolean;
  pointed: boolean;
  onPoint: (key: string | null) => void;
  fmt: (v: number) => string;
  format?: Intl.NumberFormatOptions;
  locale?: string | string[];
}

const Field = React.memo(function Field({ item, color, index, columns, rows, visible, reduced, dim, pointed, onPoint, fmt, format, locale }: FieldProps) {
  const n = columns * rows;
  const ratio = item.goal > 0 ? Math.max(0, item.value) / item.goal : 0;
  const grains = Math.round(ratio * n);
  // Before it's seen the field is empty, so the first pour is the arrival.
  const first = visible ? Math.min(grains, n) : 0;
  const second = visible ? Math.min(Math.max(grains - n, 0), n) : 0;

  const gridRef = React.useRef<HTMLDivElement>(null);
  const laps = React.useRef<(HTMLSpanElement | null)[][]>([[], []]);
  const shown = React.useRef([0, 0]);
  const arrived = React.useRef(false);

  // Pour new grains in and lift old ones out, by fill order (bottom row first, left to right).
  React.useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const targets = [first, second];
    const cell = grid.firstElementChild as HTMLElement | null;
    const pitch = (cell?.offsetHeight ?? 10) + GAP;
    const opening = !arrived.current && first > 0;
    if (opening) arrived.current = true;
    // When both laps pour at once, the second waits for the first to land.
    let landed = 0;
    targets.forEach((target, lap) => {
      const from = shown.current[lap];
      if (target === from) return;
      shown.current[lap] = target;
      const els = laps.current[lap];
      if (target > from) {
        const count = target - from;
        const step = Math.min(opening ? 16 : 26, 640 / count);
        const wait = (opening ? index * 110 : 0) + (lap === 1 ? landed : 0);
        if (lap === 0) landed = count * step + 420;
        for (let i = from; i < target; i++) {
          const el = els[i];
          if (!el) continue;
          el.getAnimations().forEach((a) => a.cancel());
          el.style.opacity = "1";
          if (reduced) continue;
          const rowFromTop = rows - 1 - Math.floor(i / columns);
          const drop = (rowFromTop + 1.6) * pitch;
          const fall = 240 + 70 * Math.sqrt(rowFromTop + 1.6);
          el.animate(
            [
              { transform: `translate3d(0,${-drop}px,0)`, opacity: 0, offset: 0, easing: "cubic-bezier(0.5,0,0.95,0.6)" },
              { opacity: 1, offset: 0.3 },
              { transform: "translate3d(0,0,0)", offset: 0.76, easing: "cubic-bezier(0.2,0.7,0.4,1)" },
              { transform: `translate3d(0,${-Math.min(2, pitch * 0.18)}px,0)`, offset: 0.88, easing: "cubic-bezier(0.6,0,0.8,0.4)" },
              { transform: "translate3d(0,0,0)", opacity: 1, offset: 1 },
            ],
            { duration: fall / 0.76, delay: wait + (i - from) * step, easing: "linear", fill: "backwards" },
          );
        }
      } else {
        const count = from - target;
        const step = Math.min(18, 360 / count);
        for (let i = from - 1; i >= target; i--) {
          const el = els[i];
          if (!el) continue;
          el.getAnimations().forEach((a) => a.cancel());
          el.style.opacity = "0";
          if (reduced) continue;
          el.animate(
            [
              { transform: "translate3d(0,0,0) scale(1)", opacity: 1 },
              { transform: `translate3d(0,${-pitch * 0.9}px,0) scale(0.5)`, opacity: 0 },
            ],
            { duration: 280, delay: (from - 1 - i) * step, easing: EASE, fill: "backwards" },
          );
        }
      }
    });
  }, [first, second, columns, rows, index, reduced]);

  const unit = item.unit ? ` ${item.unit}` : "";
  const share = Math.round(ratio * 100);
  // Short enough for the narrowest field: the share alone, in the goal's colour.
  const caption = pointed ? `${share}%` : item.label;
  // The second lap is ink with a trace of the colour: darker in light, lighter in dark, never a muddy shade of it.
  const deep = mix(color, 30, "var(--foreground)");

  // The DOM lists the field top-down; fill order counts from the bottom-left.
  const cells = [];
  for (let p = 0; p < n; p++) {
    const fromTop = Math.floor(p / columns);
    const i = (rows - 1 - fromTop) * columns + (p % columns);
    cells.push(
      <span key={p} className="relative aspect-square rounded-full" style={{ background: mix(color, 17) }}>
        <span
          ref={(el) => {
            laps.current[0][i] = el;
          }}
          className="absolute inset-0 rounded-full opacity-0"
          style={{ background: color, willChange: "transform" }}
        />
        <span
          ref={(el) => {
            laps.current[1][i] = el;
          }}
          className="absolute inset-0 rounded-full opacity-0"
          style={{ background: deep, willChange: "transform" }}
        />
      </span>,
    );
  }

  return (
    <div
      role="meter"
      tabIndex={0}
      aria-label={item.label}
      aria-valuemin={0}
      aria-valuemax={item.goal}
      aria-valuenow={item.value}
      aria-valuetext={`${fmt(item.value)}${unit} of ${fmt(item.goal)}${unit}`}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse") onPoint(item.key);
      }}
      onPointerDown={() => onPoint(pointed ? null : item.key)}
      onFocus={() => onPoint(item.key)}
      onBlur={() => onPoint(null)}
      className={`min-w-0 cursor-default rounded-[6px] outline-none transition-opacity duration-200 ${FOCUS}`}
      style={{ opacity: dim ? 0.38 : 1, transitionTimingFunction: EASE }}
    >
      <div ref={gridRef} aria-hidden="true" className="grid max-w-[132px]" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: GAP }}>
        {cells}
      </div>
      <p className="mt-2.5 text-[15px] font-medium leading-tight tracking-[-0.02em] text-foreground tabular-nums @md:text-[17px]">
        <NumberRoll value={visible ? item.value : 0} format={format} locales={locale} duration={1000} />
        {item.unit && <span className="ml-0.5 text-[12px] font-normal tracking-normal text-muted-foreground @md:text-[13px]">{item.unit}</span>}
      </p>
      <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11.5px] text-muted-foreground @md:text-[12.5px]">
        {item.icon ? (
          <span className="flex size-3.5 shrink-0 items-center justify-center [&>svg]:size-3.5" style={{ color }}>
            {item.icon}
          </span>
        ) : (
          <span className="size-2 shrink-0 rounded-[2px]" style={{ background: color }} />
        )}
        <span className="min-w-0 truncate whitespace-nowrap">
          <TextMorph>{caption}</TextMorph>
        </span>
      </p>
    </div>
  );
});
