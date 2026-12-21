"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/job-queue).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";
import { Check, ChevronDown, Copy, Pause, Play, X } from "lucide-react";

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

type __text_morph_Glyph = { key: number; char: string };
type Leaving = __text_morph_Glyph & { x: number; y: number };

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
function morph(previous: __text_morph_Glyph[], text: string, nextKey: () => number): __text_morph_Glyph[] {
  const a = previous.map((g) => g.char);
  const b = Array.from(text);
  const fresh = () => b.map((char) => ({ key: nextKey(), char }));
  if (!a.length || !b.length) return fresh();

  const dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);

  // Too little in common reads as two different words: crossfade them instead.
  if (dp[0][0] < Math.min(a.length, b.length) * 0.5) return fresh();

  const out: __text_morph_Glyph[] = [];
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
  const [glyphs, setGlyphs] = React.useState<__text_morph_Glyph[]>(() => Array.from(text).map((char, i) => ({ key: i + 1, char })));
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
  const words: __text_morph_Glyph[][] = [];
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
 * JOB QUEUE: a worker pool's jobs, grouped by what needs you
 *
 *   groups    Needs review first, then Running, Failed, Queued,
 *             Completed; each a quiet label with its count. When a
 *             job moves to another group, its row glides there
 *   the clock each job's status mark is also its clock: a running
 *             job's ring fills with its progress, a review's amber
 *             ring drains as its window runs out, a failed job's red
 *             ring fills until it retries by itself. The draining
 *             and filling are single linear animations, so nothing
 *             re-renders to move them
 *   workers   the pool's workers as hairline slots in the header,
 *             each busy one filled to its job's progress
 *   act       Approve, Reject, Retry and Cancel call your async
 *             functions and show a pending state until you update
 *             the jobs; rows you remove fold away
 *   details   a payload or a stack opens in place under its row,
 *             with Copy
 *
 * Laid out for the card's own width: on a narrow card the buttons
 * take a line of their own under the reason; on a wide one they sit
 * at the end of the row. The jobs you pass are the truth: the
 * component never changes a job's status itself.
 * ───────────────────────────────────────────────────────── */

export type JobStatus = "running" | "approval" | "queued" | "failed" | "completed";

export interface JobItem {
  id: string;
  /** What the job is, e.g. "billing.refund-exec". */
  title: string;
  queue?: string;
  status: JobStatus;
  /** 0 to 100, for running jobs. */
  progress?: number;
  /** When it started (ms since epoch), for the running clock. */
  startedAt?: number;
  /** How long it took, for completed jobs. */
  durationMs?: number;
  approval?: {
    reason: string;
    /** When the review window closes (ms since epoch). */
    expiresAt?: number;
    /** When it was asked for (ms since epoch); sets how full the draining ring starts. */
    requestedAt?: number;
  };
  error?: {
    message: string;
    stack?: string;
    attempt?: number;
    maxAttempts?: number;
    /** When it will retry by itself (ms since epoch). */
    retryAt?: number;
    /** How long the backoff is; with retryAt it sets how full the ring starts, alone it counts from when the job first shows as failed. */
    backoffMs?: number;
  };
  payload?: Record<string, unknown> | string;
}

export interface JobQueueProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange"> {
  /** The pool or queue's name. */
  title?: string;
  jobs: JobItem[];
  /** How many workers the pool has. */
  concurrency?: number;
  /** Jobs finished per second. */
  throughput?: number;
  isPaused?: boolean;
  onTogglePause?: (paused: boolean) => void;
  onApprove?: (jobId: string) => Promise<unknown> | void;
  onReject?: (jobId: string) => Promise<unknown> | void;
  onRetry?: (jobId: string) => Promise<unknown> | void;
  onCancel?: (jobId: string) => Promise<unknown> | void;
}

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
const PRESS = "transition-[background-color,color,box-shadow,scale] duration-200 active:scale-[0.97] motion-reduce:active:scale-100";
/** The mark: 2px hairlines every 4px, counted up from the bottom. */
const RULE = "repeating-linear-gradient(to top, #000 0 2px, transparent 2px 4px)";
const ORDER: JobStatus[] = ["approval", "running", "failed", "queued", "completed"];
const GROUP: Record<JobStatus, string> = { approval: "Needs review", running: "Running", failed: "Failed", queued: "Queued", completed: "Completed" };
const R = 8;
const C = 2 * Math.PI * R;

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);

// The clock starts after hydration, so the server and the first client render agree and nothing reads the time while rendering.
const subscribeNothing = () => () => {};
const useHydrated = () => React.useSyncExternalStore(subscribeNothing, () => true, () => false);

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const seconds = (ms: number) => (ms < 10_000 ? `${(ms / 1000).toFixed(1)}s` : clock(ms));

/** A countdown on a ring: where it is now (0–1), where it ends, and how long until then. */
type Countdown = { from: number; to: number; ms: number; key: string };

function countdownOf(job: JobItem, now: number, firstSeen: number): Countdown | null {
  if (!now) return null;
  if (job.status === "approval" && job.approval?.expiresAt) {
    const start = job.approval.requestedAt ?? firstSeen;
    const total = Math.max(1, job.approval.expiresAt - start);
    const left = Math.max(0, job.approval.expiresAt - now);
    return { from: left / total, to: 0, ms: left, key: `a${job.approval.expiresAt}` };
  }
  if (job.status === "failed" && (job.error?.retryAt || job.error?.backoffMs)) {
    const at = job.error.retryAt ?? firstSeen + (job.error.backoffMs ?? 0);
    const start = job.error.retryAt && job.error.backoffMs ? job.error.retryAt - job.error.backoffMs : firstSeen;
    const total = Math.max(1, at - start);
    const left = Math.max(0, at - now);
    return { from: 1 - left / total, to: 1, ms: left, key: `f${at}` };
  }
  return null;
}

/**
 * The status mark, which is also the job's clock. Running: a ring filling with progress. Review: an amber ring draining
 * as the window closes. Failed: a red ring filling until the retry. A countdown runs as one linear animation of the
 * ring's dash, started from where it is now, so the per-second re-render never touches it.
 */
function Glyph({ job, paused, countdown, reduced }: { job: JobItem; paused: boolean; countdown: Countdown | null; reduced: boolean }) {
  const ring = React.useRef<SVGCircleElement>(null);
  const counting = !!countdown && countdown.ms > 0 && !reduced;
  const startFrom = countdown?.from ?? 0;
  const endAt = countdown?.to ?? 0;
  const ms = countdown?.ms ?? 0;
  React.useLayoutEffect(() => {
    const el = ring.current;
    if (!el || !counting) return;
    const run = el.animate([{ strokeDashoffset: C * (1 - startFrom) }, { strokeDashoffset: C * (1 - endAt) }], { duration: ms, easing: "linear", fill: "both" });
    return () => run.cancel();
    // Restarts only when the job's own times change, not on every second's re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown?.key, counting]);

  const s = job.status;
  const arc =
    s === "running"
      ? Math.max(0.04, (job.progress ?? 0) / 100)
      : countdown && !counting
        ? countdown.from
        : s === "approval" || s === "failed"
          ? 1
          : 0;
  const tone =
    s === "running" ? (paused ? "stroke-muted-foreground" : "stroke-primary") : s === "approval" ? "stroke-amber-500" : s === "failed" ? "stroke-red-500" : "";
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 shrink-0">
      {s === "completed" ? (
        <>
          <circle cx="10" cy="10" r={R} className="fill-emerald-500/12 stroke-emerald-500" strokeWidth="1.5" />
          <path d="M6.8 10.2l2.2 2.2 4.2-4.6" fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="stroke-emerald-600 dark:stroke-emerald-400" />
        </>
      ) : s === "queued" ? (
        <circle cx="10" cy="10" r={R} fill="none" strokeWidth="1.5" strokeDasharray="2.6 2.6" className="stroke-muted-foreground/60" />
      ) : (
        <>
          <circle cx="10" cy="10" r={R} fill="none" strokeWidth="1.5" className="stroke-border" />
          <circle
            ref={ring}
            cx="10"
            cy="10"
            r={R}
            fill="none"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - arc)}
            transform="rotate(-90 10 10)"
            className={tone}
            style={{ transition: counting || reduced ? "none" : `stroke-dashoffset 700ms ${EASE}, stroke 300ms` }}
          />
          {s === "approval" && (
            <>
              <path d="M10 6.4v4.2" strokeWidth="1.7" strokeLinecap="round" className="stroke-amber-600 dark:stroke-amber-400" />
              <circle cx="10" cy="13.3" r="1" className="fill-amber-600 dark:fill-amber-400" />
            </>
          )}
          {s === "failed" && <path d="M7.7 7.7l4.6 4.6M12.3 7.7l-4.6 4.6" strokeWidth="1.6" strokeLinecap="round" className="stroke-red-600 dark:stroke-red-400" />}
        </>
      )}
    </svg>
  );
}

/** A small button whose label morphs to its pending state. */
function Action({ label, busyLabel, busy, tone = "plain", onClick }: { label: string; busyLabel: string; busy: boolean; tone?: "plain" | "primary" | "outline"; onClick: () => void }) {
  const style =
    tone === "primary"
      ? "bg-primary text-primary-foreground hover:bg-primary/90"
      : tone === "outline"
        ? "text-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:bg-accent"
        : "text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:bg-accent hover:text-foreground";
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-disabled={busy || undefined}
      className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12px] font-medium aria-disabled:cursor-default ${PRESS} ${FOCUS} ${style}`}
    >
      {busy && <span aria-hidden="true" className="size-3 animate-spin rounded-full border-[1.5px] border-current border-r-transparent opacity-70 motion-reduce:animate-none" />}
      <TextMorph>{busy ? busyLabel : label}</TextMorph>
    </button>
  );
}

function CopyText({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void navigator.clipboard?.writeText(text);
        setCopied(true);
      }}
      className={`inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground ${PRESS} ${FOCUS}`}
    >
      <span className="relative size-3">
        <Copy aria-hidden="true" className="absolute inset-0 size-3 transition-[opacity,scale] duration-200" style={{ opacity: copied ? 0 : 1, scale: copied ? "0.6" : "1" }} />
        <Check aria-hidden="true" className="absolute inset-0 size-3 text-emerald-600 transition-[opacity,scale] duration-200 dark:text-emerald-400" style={{ opacity: copied ? 1 : 0, scale: copied ? "1" : "0.6" }} />
      </span>
      <TextMorph>{copied ? "Copied" : "Copy"}</TextMorph>
    </button>
  );
}

export function JobQueue({
  title = "dispatcher-pool",
  jobs,
  concurrency = 8,
  throughput,
  isPaused,
  onTogglePause,
  onApprove,
  onReject,
  onRetry,
  onCancel,
  className = "",
  ...props
}: JobQueueProps) {
  const reduced = useReducedMotion();
  const hydrated = useHydrated();
  const id = React.useId();
  const [ownPaused, setOwnPaused] = React.useState(false);
  const paused = isPaused ?? ownPaused;
  const [open, setOpen] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<Record<string, string>>({});

  // One clock for every countdown and running time, ticking once a second. Each tick also notes when a job was first
  // seen, for a backoff or review window given without a start.
  const [now, setNow] = React.useState(0);
  const [firstSeen, setFirstSeen] = React.useState<Record<string, number>>({});
  const jobsRef = React.useRef(jobs);
  React.useLayoutEffect(() => {
    jobsRef.current = jobs;
  });
  React.useEffect(() => {
    let t = 0;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      setFirstSeen((f) => {
        const fresh = jobsRef.current.filter((j) => f[j.id] === undefined);
        return fresh.length ? { ...f, ...Object.fromEntries(fresh.map((j) => [j.id, at])) } : f;
      });
      t = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
    return () => window.clearTimeout(t);
  }, []);

  // Rows that leave the list fold away in place instead of vanishing.
  const [last, setLast] = React.useState(jobs);
  const [leaving, setLeaving] = React.useState<JobItem[]>([]);
  if (last !== jobs) {
    const ids = new Set(jobs.map((j) => j.id));
    const gone = last.filter((j) => !ids.has(j.id));
    setLast(jobs);
    if (gone.length && !reduced) setLeaving((l) => [...l.filter((g) => !ids.has(g.id)), ...gone]);
  }
  React.useEffect(() => {
    if (!leaving.length) return;
    const t = window.setTimeout(() => setLeaving([]), 420);
    return () => window.clearTimeout(t);
  }, [leaving]);

  // A pending action ends when the job it was for changes or leaves.
  const statusKey = jobs.map((j) => `${j.id}:${j.status}`).join("|");
  const [lastKey, setLastKey] = React.useState(statusKey);
  const [pendingFor, setPendingFor] = React.useState<Record<string, string>>({});
  if (lastKey !== statusKey) {
    setLastKey(statusKey);
    const still: Record<string, string> = {};
    for (const [jid, kind] of Object.entries(pending)) {
      const job = jobs.find((j) => j.id === jid);
      if (job && pendingFor[jid] === job.status) still[jid] = kind;
    }
    setPending(still);
  }

  const rowRefs = React.useRef(new Map<string, HTMLElement>());
  const act = async (job: JobItem, kind: "approve" | "reject" | "retry" | "cancel") => {
    if (pending[job.id]) return;
    const fn = { approve: onApprove, reject: onReject, retry: onRetry, cancel: onCancel }[kind];
    setPending((p) => ({ ...p, [job.id]: kind }));
    setPendingFor((p) => ({ ...p, [job.id]: job.status }));
    try {
      await fn?.(job.id);
    } catch {
      setPending((p) => {
        const next = { ...p };
        delete next[job.id];
        return next;
      });
      // It didn't go through: the row gives a small shake and its buttons come back.
      if (!reduced) rowRefs.current.get(job.id)?.animate([{ translate: "0" }, { translate: "-4px" }, { translate: "4px" }, { translate: "-2px" }, { translate: "0" }], { duration: 380, easing: "ease-out" });
      return;
    }
    // It went through; if the jobs haven't moved on a moment later, stop showing it as pending anyway.
    window.setTimeout(() => {
      setPending((p) => {
        if (p[job.id] !== kind) return p;
        const next = { ...p };
        delete next[job.id];
        return next;
      });
    }, 2500);
  };

  // While the pointer or focus is in the list, every row keeps the group it had: a job finishing or a retry coming
  // round never moves the row someone is reaching for. Its own content still updates in place; when the pointer and
  // focus leave, the rows glide to their new groups.
  const [held, setHeld] = React.useState<Map<string, JobStatus> | null>(null);
  const inside = React.useRef({ pointer: false, focus: false });
  const hold = (part: "pointer" | "focus", on: boolean) => {
    inside.current[part] = on;
    const holding = inside.current.pointer || inside.current.focus;
    setHeld((h) => (holding ? (h ?? new Map(jobsRef.current.map((j) => [j.id, j.status]))) : null));
  };
  const placeOf = (j: JobItem) => held?.get(j.id) ?? j.status;
  const placeKey = jobs.map((j) => `${j.id}:${placeOf(j)}`).join("|");

  // Rows glide to their new place only when a job moves to another group. Positions are refreshed on every render (the
  // clock re-renders each second), so a fold opening between changes never leaves them stale; a new glide replaces any
  // that is still running, so they never stack.
  const tops = React.useRef(new Map<string, number>());
  const glidedKey = React.useRef(placeKey);
  React.useLayoutEffect(() => {
    const moved = glidedKey.current !== placeKey;
    glidedKey.current = placeKey;
    const next = new Map<string, number>();
    rowRefs.current.forEach((el, key) => {
      const top = el.offsetTop;
      next.set(key, top);
      const before = tops.current.get(key);
      if (moved && before !== undefined && Math.abs(before - top) > 1 && !reduced) {
        el.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
        const glide = el.animate([{ transform: `translateY(${before - top}px)` }, { transform: "none" }], { duration: 460, easing: EASE });
        glide.id = "glide";
      }
    });
    tops.current = next;
  });

  const togglePause = () => {
    const next = !paused;
    if (isPaused === undefined) setOwnPaused(next);
    onTogglePause?.(next);
  };

  const running = jobs.filter((j) => j.status === "running");
  const slots = Array.from({ length: Math.max(1, concurrency) }, (_, i) => running[i]);
  const review = jobs.filter((j) => j.status === "approval").length;
  const groups = ORDER.map((status) => ({
    status,
    rows: [...jobs.filter((j) => placeOf(j) === status), ...leaving.filter((j) => placeOf(j) === status)],
    count: jobs.filter((j) => placeOf(j) === status).length,
  })).filter((g) => g.rows.length);
  const tick = hydrated ? now : 0;

  return (
    <div className={`w-full rounded-[22px] bg-card text-card-foreground shadow-[0_0_0_1px_var(--border)] ${className}`} {...props}>
      {/* Its natural width where the parent sizes to its content (a centred flex column), without forcing it on narrow screens. */}
      <div aria-hidden="true" data-natural-width className="grid h-0" style={{ gridTemplateColumns: "minmax(0, 720px)" }} />
      <div className="@container w-full">
        {/* The pool: its name and Pause, then its workers as hairline slots beside the pace. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 px-4 pb-3.5 pt-4 @[34rem]:px-5">
          <p className="truncate pt-1 text-[14px] font-medium text-foreground">{title}</p>
          <button
            type="button"
            aria-pressed={paused}
            onClick={togglePause}
            className={`row-span-2 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full pl-2.5 pr-3 text-[12.5px] font-medium shadow-[inset_0_0_0_1px_var(--border)] hover:bg-accent ${PRESS} ${FOCUS} ${paused ? "text-amber-700 dark:text-amber-400" : "text-foreground"}`}
          >
            <span aria-hidden="true" className="relative size-3.5">
              <Pause className="absolute inset-0 size-3.5 fill-current transition-[opacity,scale] duration-300" style={{ opacity: paused ? 0 : 1, scale: paused ? "0.6" : "1" }} />
              <Play className="absolute inset-0 size-3.5 fill-current transition-[opacity,scale] duration-300" style={{ opacity: paused ? 1 : 0, scale: paused ? "1" : "0.6" }} />
            </span>
            <TextMorph>{paused ? "Resume" : "Pause"}</TextMorph>
          </button>
          <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground tabular-nums">
            <span aria-hidden="true" className="flex h-3.5 items-end gap-[2px]">
              {slots.map((job, i) => (
                <span key={i} className="relative h-full w-[5px]" style={{ maskImage: RULE, WebkitMaskImage: RULE }}>
                  <span className="absolute inset-0 bg-foreground/[0.1]" />
                  <span
                    className={`absolute inset-x-0 bottom-0 ${paused ? "bg-muted-foreground/60" : "bg-primary"}`}
                    style={{ height: job ? `${Math.max(14, job.progress ?? 0)}%` : "0%", transition: reduced ? "none" : `height 600ms ${EASE}, background-color 300ms` }}
                  />
                </span>
              ))}
            </span>
            <span className="whitespace-nowrap">
              <span className="font-medium text-foreground">
                <NumberRoll value={paused ? 0 : running.length} duration={600} />
              </span>{" "}
              of {concurrency} busy
            </span>
            {throughput !== undefined && (
              <span className="whitespace-nowrap">
                <span className="font-medium text-foreground">
                  <NumberRoll value={paused ? 0 : throughput} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} duration={600} />
                </span>{" "}
                jobs/s
              </span>
            )}
            {review > 0 && (
              <span className="whitespace-nowrap text-amber-700 dark:text-amber-400">
                {review} to review
              </span>
            )}
          </div>
        </div>

        <div
          className="border-t border-border pb-1.5"
          onPointerEnter={(e) => e.pointerType === "mouse" && hold("pointer", true)}
          onPointerLeave={() => hold("pointer", false)}
          onFocus={() => hold("focus", true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && hold("focus", false)}
        >
          {groups.length === 0 && <p className="px-5 py-10 text-center text-[12.5px] text-muted-foreground">No jobs in this pool.</p>}
          {groups.map((group, gi) => (
            <section key={group.status} aria-label={`${GROUP[group.status]}, ${group.count}`} className={gi > 0 ? "border-t border-border" : ""}>
              <p className="flex items-center gap-1.5 px-4 pb-0.5 pt-3 text-[11.5px] font-medium text-muted-foreground @[34rem]:px-5">
                {GROUP[group.status]}
                <span className="tabular-nums text-muted-foreground/70">
                  <NumberRoll value={group.count} duration={500} />
                </span>
              </p>
              {group.rows.map((job) => {
                const isLeaving = leaving.some((l) => l.id === job.id) && !jobs.some((j) => j.id === job.id);
                const busy = pending[job.id];
                const details = job.error?.stack ?? (job.payload ? (typeof job.payload === "string" ? job.payload : JSON.stringify(job.payload, null, 2)) : null);
                const isOpen = open === job.id && !!details;
                const seenAt = firstSeen[job.id] ?? tick;
                const countdown = countdownOf(job, tick, seenAt);
                const elapsed = job.status === "running" && job.startedAt ? clock(tick - job.startedAt) : "";
                const time =
                  job.status === "running"
                    ? `${Math.round(job.progress ?? 0)}%`
                    : job.status === "approval" && job.approval?.expiresAt
                      ? `${clock(job.approval.expiresAt - tick)} left`
                      : job.status === "failed" && (job.error?.retryAt || job.error?.backoffMs)
                        ? `retry in ${clock((job.error.retryAt ?? seenAt + (job.error.backoffMs ?? 0)) - tick)}`
                        : job.status === "completed" && job.durationMs !== undefined
                          ? seconds(job.durationMs)
                          : "";
                const meta =
                  job.status === "approval"
                    ? job.approval?.reason
                    : job.status === "failed"
                      ? job.error?.message
                      : job.status === "queued"
                        ? `${jobs.filter((j) => j.status === "queued").findIndex((j) => j.id === job.id) + 1} in line`
                        : undefined;
                const buttons =
                  (job.status === "approval" && (onApprove || onReject)) || (job.status === "failed" && onRetry) ? (
                    <>
                      {job.status === "approval" && onApprove && <Action label="Approve" busyLabel="Approving" busy={busy === "approve"} tone="primary" onClick={() => act(job, "approve")} />}
                      {job.status === "approval" && onReject && <Action label="Reject" busyLabel="Rejecting" busy={busy === "reject"} onClick={() => act(job, "reject")} />}
                      {job.status === "failed" && onRetry && <Action label="Retry now" busyLabel="Retrying" busy={busy === "retry"} tone="outline" onClick={() => act(job, "retry")} />}
                    </>
                  ) : null;
                return (
                  <div
                    key={job.id}
                    ref={(el) => {
                      if (el) rowRefs.current.set(job.id, el);
                      else rowRefs.current.delete(job.id);
                    }}
                    className="grid"
                    style={{
                      gridTemplateRows: isLeaving ? "0fr" : "1fr",
                      opacity: isLeaving ? 0 : 1,
                      transition: reduced ? "none" : `grid-template-rows 380ms ${EASE} 60ms, opacity 200ms ${EASE}`,
                    }}
                  >
                    {/* overflow: clip, not hidden: a hidden box still scrolls when a button inside it takes focus. */}
                    <div className="min-h-0 overflow-clip" inert={isLeaving || undefined}>
                      {/* One row, laid out by the card's own width: name and time on top, the reason under the name, and
                          the buttons on a line of their own on a narrow card or at the end of the row on a wide one. */}
                      <div
                        onClick={() => details && setOpen(isOpen ? null : job.id)}
                        className={`mx-1.5 grid grid-cols-[20px_minmax(0,1fr)_auto] gap-x-3 rounded-[14px] px-2.5 py-2.5 transition-colors duration-200 @[34rem]:mx-2.5 @[34rem]:grid-cols-[20px_minmax(0,1fr)_auto_auto] ${
                          details ? "cursor-pointer hover:bg-muted/50" : ""
                        }`}
                      >
                        <span className="row-span-2 pt-px">
                          <Glyph job={job} paused={paused} countdown={countdown} reduced={reduced} />
                        </span>
                        <p className="flex min-w-0 items-baseline gap-2 pt-px">
                          <span className="truncate text-[13.5px] font-medium text-foreground">{job.title}</span>
                          <span className="hidden shrink-0 font-mono text-[11px] text-muted-foreground/70 @[34rem]:inline">{job.id}</span>
                        </p>
                        <div className="col-start-3 row-start-1 flex items-center gap-1 self-start @[34rem]:row-span-2 @[34rem]:self-center">
                          {time && (
                            <span
                              className={`whitespace-nowrap pt-0.5 text-[12px] tabular-nums @[34rem]:pt-0 ${
                                job.status === "approval" ? "text-amber-700 dark:text-amber-400" : job.status === "failed" ? "text-red-600 dark:text-red-400" : "text-muted-foreground"
                              }`}
                            >
                              {hydrated ? time : ""}
                              {hydrated && elapsed ? <span className="hidden @[24rem]:inline"> · {elapsed}</span> : null}
                            </span>
                          )}
                          {job.status === "queued" && onCancel && (
                            <button
                              type="button"
                              aria-label={`Cancel ${job.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                void act(job, "cancel");
                              }}
                              className={`-my-1 -mr-1 flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground ${PRESS} ${FOCUS}`}
                            >
                              <X aria-hidden="true" className="size-3.5" />
                            </button>
                          )}
                          {details && (
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-controls={`${id}-${job.id}`}
                              aria-label={`${isOpen ? "Hide" : "Show"} details for ${job.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpen(isOpen ? null : job.id);
                              }}
                              className={`-my-1 -mr-1 flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground ${PRESS} ${FOCUS}`}
                            >
                              <ChevronDown aria-hidden="true" className="size-3.5" style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: reduced ? "none" : `transform 320ms ${EASE}` }} />
                            </button>
                          )}
                          {/* Every row ends in the same 28px slot, so the times line up down the card. */}
                          {!details && !(job.status === "queued" && onCancel) && <span aria-hidden="true" className="-mr-1 size-7 shrink-0" />}
                        </div>
                        <p
                          className={`col-start-2 col-end-4 mt-0.5 text-[12px] leading-[1.45] @[34rem]:col-end-3 ${
                            job.status === "approval" ? "text-amber-700 dark:text-amber-400" : job.status === "failed" ? "text-red-600 dark:text-red-400" : "text-muted-foreground"
                          }`}
                        >
                          {meta ? <span>{meta}</span> : null}
                          {job.queue ? <span className="text-muted-foreground">{meta ? " · " : ""}{job.queue}</span> : null}
                          {job.status === "failed" && job.error?.attempt && job.error.maxAttempts ? (
                            <span className="text-muted-foreground">
                              {" "}
                              · attempt {job.error.attempt} of {job.error.maxAttempts}
                            </span>
                          ) : null}
                        </p>
                        {buttons && (
                          <div className="col-start-2 col-end-4 mt-2.5 flex flex-wrap items-center gap-2 @[34rem]:col-start-4 @[34rem]:col-end-5 @[34rem]:row-span-2 @[34rem]:row-start-1 @[34rem]:mt-0 @[34rem]:ml-1 @[34rem]:flex-row-reverse @[34rem]:self-center">
                            {buttons}
                          </div>
                        )}
                      </div>

                      {/* Details open in place, under the row, aligned with its name. */}
                      {details && (
                        <div
                          id={`${id}-${job.id}`}
                          className="grid"
                          style={{ gridTemplateRows: isOpen ? "1fr" : "0fr", transition: reduced ? "none" : `grid-template-rows 380ms ${EASE}` }}
                        >
                          <div className="min-h-0 min-w-0 overflow-clip" inert={!isOpen || undefined}>
                            <div className="mb-2 ml-4 mr-4 mt-0.5 rounded-[12px] bg-muted/50 shadow-[inset_0_0_0_1px_var(--border)] @[34rem]:ml-[52px] @[34rem]:mr-5">
                              <div className="flex items-center justify-between gap-2 py-1 pl-3 pr-1">
                                <span className="text-[11.5px] font-medium text-muted-foreground">{job.error?.stack ? "Stack trace" : "Payload"}</span>
                                <CopyText text={details} />
                              </div>
                              <pre className="max-h-48 overflow-auto whitespace-pre border-t border-border px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-foreground/85">{details}</pre>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {paused ? `${title} paused` : ""}
      </p>
    </div>
  );
}
