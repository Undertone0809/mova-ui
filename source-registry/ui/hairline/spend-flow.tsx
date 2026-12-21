"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/spend-flow).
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

/* --- Internal helper: spend-flow-layout --- */
export type SpendLink = { source: string; target: string; amount: number };
export type SpendFocus = { side: "source" | "target"; label: string };

function layoutSpend(links: SpendLink[], selection: SpendFocus | null) {
  const rows = new Map<string, SpendLink>();
  for (const link of links) {
    if (!Number.isFinite(link.amount) || link.amount <= 0) continue;
    const key = JSON.stringify([link.source, link.target]);
    const prior = rows.get(key);
    if (prior) prior.amount += link.amount;
    else rows.set(key, { ...link });
  }
  const routes = [...rows.values()];
  const total = routes.reduce((sum, row) => sum + row.amount, 0);
  const focus = selection && routes.some(row => row[selection.side] === selection.label) ? selection : null;
  const matches = (row: SpendLink) => !focus || row[focus.side] === focus.label;
  const visible = routes.filter(matches);
  const amount = visible.reduce((sum, row) => sum + row.amount, 0);

  function column(side: SpendFocus["side"]) {
    const labels = [...new Set(routes.map(row => row[side]))];
    return labels.map((label, index) => {
      const group = routes.filter(row => row[side] === label);
      const sum = group.reduce((n, row) => n + row.amount, 0);
      const shown = group.reduce((n, row) => n + (matches(row) ? row.amount : 0), 0);
      return { side, label, index, sum, shown, y: 0, cursor: 0 };
    });
  }
  const left = column("source");
  const right = column("target");
  // Reserve a label and a gap even for a tiny node. Both ends use the same pixels per dollar.
  const height = Math.max(244, Math.max(left.length, right.length) * 64);
  let scale = total ? height * 0.74 / total : 0;
  for (const nodes of [left, right]) {
    const sorted = nodes.map(n => n.sum).sort((a, b) => b - a);
    let sum = 0;
    sorted.forEach((amount, i) => {
      sum += amount;
      scale = Math.min(scale, (height - 10 * nodes.length - 46 * (nodes.length - i - 1)) / sum);
    });
  }
  function place(nodes: typeof left) {
    const sizes = nodes.map(node => Math.max(46, node.sum * scale));
    const extra = (height - sizes.reduce((s, n) => s + n, 0)) / nodes.length;
    let top = 0;
    for (const node of nodes) {
      const size = sizes[node.index] + extra;
      node.y = top + size / 2;
      node.cursor = node.y - node.shown * scale / 2;
      top += size;
    }
  }
  place(left);
  place(right);

  const paths = [];
  for (const a of left) {
    for (const b of right) {
      const key = JSON.stringify([a.label, b.label]);
      const row = rows.get(key);
      if (!row) continue;
      const active = matches(row);
      const width = active ? row.amount * scale : 0;
      const curve = (offset: number) => {
        const y = a.cursor + offset, z = b.cursor + offset;
        return `M0 ${y} C46 ${y} 54 ${z} 100 ${z}`;
      };
      const band = curve(0) + ` V${b.cursor + width} C54 ${b.cursor + width} 46 ${a.cursor + width} 0 ${a.cursor + width} Z`;
      const count = Math.max(1, Math.round(row.amount * scale / 3));
      const fibres = Array.from({ length: count }, (_, i) => curve(width * (i + 0.5) / count)).join(" ");
      paths.push({ key, row, active, band, fibres, centre: curve(width / 2), index: a.index });
      a.cursor += width;
      b.cursor += width;
    }
  }
  return { left, right, paths, height, total, focus, amount, scale, routes };
}

export interface SpendFlowProps {
  links: SpendLink[];
  title?: string;
  period?: string;
  sourceLabel?: string;
  targetLabel?: string;
  currency?: string;
  locale?: string;
  value?: SpendFocus | null;
  defaultValue?: SpendFocus | null;
  onValueChange?: (focus: SpendFocus | null) => void;
  className?: string;
}

const colour = (i: number) => `var(--chart-${1 + i % 5}, var(--primary))`;
const travel = "duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none";
const outline = "cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1";

export function SpendFlow({
  links, title = "Total spend", period, sourceLabel = "Agents", targetLabel = "Models", currency = "USD", locale = "en-US",
  value, defaultValue = null, onValueChange, className = "",
}: SpendFlowProps) {
  const [own, setOwn] = React.useState(defaultValue);
  const selection = value === undefined ? own : value;
  const { left, right, paths, height, total, focus, amount, scale, routes } = React.useMemo(() => layoutSpend(links, selection), [links, selection]);
  const [hover, setHover] = React.useState<SpendFocus | null>(null);
  const format = { style: "currency", currency } as const;
  const money = new Intl.NumberFormat(locale, format);
  const change = (next: SpendFocus | null) => {
    if (value === undefined) setOwn(next);
    setHover(null);
    onValueChange?.(next);
  };
  const heading = focus?.label ?? title;
  const largest = paths.filter(path => path.active).reduce<typeof paths[number] | undefined>(
    (best, path) => !best || path.row.amount > best.row.amount ? path : best, undefined,
  );

  const trace = React.useRef<SVGPathElement>(null);
  const selectedSide = focus?.side;
  const selectedLabel = focus?.label;
  React.useLayoutEffect(() => {
    if (!selectedSide || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Follow the largest remaining charge from whichever end the reader selected.
    const direction = selectedSide === "target" ? -1 : 1;
    const animation = trace.current?.animate([
      { strokeDashoffset: 0.18 * direction, opacity: 0 },
      { opacity: 0.95, offset: 0.22 },
      { opacity: 0.95, offset: 0.76 },
      { strokeDashoffset: -direction, opacity: 0 },
    ], { duration: 610, easing: "ease-in-out" });
    return () => animation?.cancel();
  }, [selectedSide, selectedLabel]);

  function column(nodes: typeof left, start: boolean) {
    return (
      <div className="relative min-w-0" role="group" aria-label={start ? sourceLabel : targetLabel}>
        {nodes.map(({ label, side, sum, shown, index, y }) => {
          const selected = focus?.side === side && focus.label === label;
          const price = focus && focus.side !== side ? shown : sum;
          return (
            <div key={label} className={`absolute inset-x-0 top-0 transition-transform ${travel}`} style={{ transform: `translateY(${y}px)` }}>
              <button type="button" aria-pressed={selected} aria-label={`${label}, ${money.format(price)}`} title={label}
                onClick={() => change(selected ? null : { side, label })}
                onPointerEnter={e => { if (e.pointerType === "mouse") setHover({ side, label }); }}
                onPointerLeave={() => setHover(null)}
                onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setHover({ side, label }); }}
                onBlur={() => setHover(null)}
                className={`${outline} absolute top-0 h-11 w-[calc(100%_-_7px)] -translate-y-1/2 rounded-[10px] px-1 @[26rem]:px-2 text-xs @[26rem]:text-[13px] transition-colors hover:bg-muted aria-pressed:bg-muted ${start ? "left-0 text-left" : "right-0 text-right"}`}>
                <span className="block truncate font-medium">{label}</span>
                <span className="block truncate text-[11px] @[26rem]:text-xs tabular-nums text-muted-foreground">
                  <NumberRoll value={price} locales={locale} format={format} duration={550} />
                </span>
              </button>
              <span aria-hidden className={`absolute top-0 w-1 -translate-y-1/2 rounded-full transition-[height,opacity] ${travel} ${start ? "right-0" : "left-0"}`}
                style={{ height: Math.max(4, shown * scale), opacity: shown ? 1 : 0.15, background: start ? colour(index) : "var(--foreground)" }} />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`w-full max-w-[508px] rounded-[20px] border border-border bg-card text-card-foreground ${className}`}
      onKeyDown={e => { if (e.key === "Escape" && focus) { e.stopPropagation(); change(null); } }}>
      <div data-natural-width="" className="grid grid-cols-[minmax(0,508px)]"><div /></div>
      <div className="@container w-full">
        <div className="p-3 @[26rem]:p-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0 truncate text-[13px] text-muted-foreground"><TextMorph>{heading}</TextMorph></div>
            <button type="button" aria-label="Show all spending" disabled={!focus} aria-hidden={!focus && !period} onClick={() => change(null)}
              className={`${outline} shrink-0 rounded-full px-3 py-1.5 text-xs transition-colors enabled:bg-muted enabled:hover:bg-accent disabled:cursor-default disabled:text-muted-foreground disabled:px-0`}><TextMorph>{focus ? "Show all" : period ?? ""}</TextMorph></button>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3 px-1 tabular-nums">
            <NumberRoll className="text-[clamp(24px,9cqw,36px)] leading-tight tracking-[-0.04em]" value={amount} locales={locale} format={format} />
            <NumberRoll aria-hidden={!focus} className={`text-[13px] text-muted-foreground transition-opacity motion-reduce:transition-none ${focus ? "" : "opacity-0"}`} value={total ? amount / total : 0} locales={locale} format={{ style: "percent", maximumFractionDigits: 1 }} />
          </div>
          <span className="sr-only" role="status">{heading}, {money.format(amount)}</span>
          <div className="mt-3 flex justify-between gap-2 border-t border-border px-1 pt-3 text-xs text-muted-foreground">
            <span>{sourceLabel}</span><span>{targetLabel}</span>
          </div>
          {total ? (
            <div className="grid grid-cols-[min(33%,108px)_1fr_min(33%,108px)]" style={{ height }}>
              {column(left, true)}
              <svg aria-hidden viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="size-full">
                {paths.map(({ key, row, active, band, fibres, index }) => (
                  <g key={key} style={{ color: colour(index), opacity: !active ? 0 : hover && !focus && row[hover.side] !== hover.label ? 0.14 : 1 }}
                    className="transition-opacity duration-200 motion-reduce:transition-none">
                    <title>{`${row.source} → ${row.target} · ${money.format(row.amount)}`}</title>
                    <path d={band} fill="currentColor" opacity=".4" className={`transition-[d] ${travel}`} />
                    <path d={fibres} fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".82" vectorEffect="non-scaling-stroke" className={`transition-[d] ${travel}`} />
                  </g>
                ))}
                {largest && focus && (
                  <path ref={trace} d={largest.centre} pathLength="1" fill="none" stroke="var(--foreground)" strokeWidth="1.6"
                    strokeLinecap="round" strokeDasharray="0.18 2" opacity="0" pointerEvents="none" />
                )}
              </svg>
              {column(right, false)}
            </div>
          ) : <p className="py-10 text-center text-sm text-muted-foreground">No spend recorded</p>}
          {largest && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[color-mix(in_oklab,var(--foreground)_5%,var(--card))] px-3 py-2.5 text-xs dark:bg-background">
              <div className="min-w-0 max-w-full">
                <div className="mb-1 text-[11px] text-muted-foreground">Largest charge</div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 shrink-0 rounded-full transition-colors" style={{ background: colour(largest.index) }} />
                  <span className="truncate"><TextMorph>{largest.row.source}</TextMorph></span>
                  <span className="text-muted-foreground">→</span>
                  <span className="truncate"><TextMorph>{largest.row.target}</TextMorph></span>
                </div>
              </div>
              <NumberRoll className="ml-auto shrink-0 tabular-nums text-[13px]" value={largest.row.amount} locales={locale} format={format} />
            </div>
          )}
          <table className="sr-only">
            <caption>{title}</caption>
            <thead><tr><th>{sourceLabel}</th><th>{targetLabel}</th><th>Spend</th></tr></thead>
            <tbody>{routes.map(row => <tr key={JSON.stringify([row.source, row.target])}><td>{row.source}</td><td>{row.target}</td><td>{money.format(row.amount)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
