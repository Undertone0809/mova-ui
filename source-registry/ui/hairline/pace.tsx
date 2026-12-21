"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/pace).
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

/* ─────────────────────────────────────────────────────────
 * PACE: a goal for the month, and whether you'll make it
 *
 *   arrive    in three beats: the days so far rise one after
 *             another, each a column of hairlines as tall as the
 *             running total; then the rest of the month draws in
 *             ahead of today in finer lines, where this pace takes
 *             you; last, from the day the pace crosses the goal, the
 *             lines above the goal line light green, and the verdict
 *             comes in
 *   point     the day under the pointer lights and its neighbours
 *             fall away; a readout says what that day added and the
 *             total so far, or for a day ahead, where you'll be by
 *             then at this rate
 *   goal      a new target glides the goal line to its place and
 *             the verdict changes in place: on pace, reached, or
 *             short by how much
 *
 * Columns are masked stacks of 2px hairlines (finer 1px lines for
 * what's projected), faint where empty, so the month is one ruled
 * field the total climbs through. Arrow keys read each day.
 * ───────────────────────────────────────────────────────── */

export interface PaceDay {
  key: string;
  /** In the readout, e.g. "Tue 18 Nov". */
  label: string;
  /** Under the column, e.g. "18". */
  tick?: string;
  /** What the day added. Leave it out for days still to come. */
  value?: number;
}

export interface PaceProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Every day of the period, in order; days so far carry a value. */
  days: PaceDay[];
  target: number;
  title?: string;
  /** e.g. "November". Names the period in the verdict. */
  period?: string;
  format?: Intl.NumberFormatOptions;
  locales?: string | string[];
  /** Any CSS colour. Defaults to your first chart colour. */
  color?: string;
}

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
/** The mark: 2px hairlines every 4px, counted up from the baseline. */
const RULE = "repeating-linear-gradient(to top, #000 0 2px, transparent 2px 4px)";
/** What's projected: the same rhythm in 1px lines. */
const FINE = "repeating-linear-gradient(to top, #000 0 1px, transparent 1px 4px)";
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

export function Pace({
  days,
  target,
  title = "Revenue this month",
  period = "the month",
  format,
  locales,
  color = "var(--chart-1, var(--primary))",
  className = "",
  ...props
}: PaceProps) {
  const reduced = useReducedMotion();
  const hydrated = useHydrated();
  const locale = locales ?? (hydrated ? undefined : "en-US");
  const n = days.length;

  // Days so far are the leading run with a value; the rest is ahead.
  let elapsed = 0;
  while (elapsed < n && typeof days[elapsed].value === "number") elapsed++;
  const totals: number[] = [];
  let run = 0;
  for (let i = 0; i < elapsed; i++) totals.push((run += Math.max(0, days[i].value ?? 0)));
  const sofar = run;
  const rate = elapsed ? sofar / elapsed : 0;
  for (let i = elapsed; i < n; i++) totals.push(sofar + rate * (i - elapsed + 1));
  const forecast = n ? totals[n - 1] : 0;
  const max = niceMax(Math.max(target, forecast, 1) * 1.04);
  const hit = totals.findIndex((t) => t >= target);
  const reached = hit >= 0 && hit < elapsed;
  const onPace = hit >= 0;

  const [visible, setVisible] = React.useState(false);
  const [active, setActive] = React.useState<number | null>(null);
  const [keyboard, setKeyboard] = React.useState(false);
  const [plotH, setPlotH] = React.useState(160);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const plotRef = React.useRef<HTMLDivElement>(null);
  const colsRef = React.useRef<HTMLDivElement>(null);
  const barH = Math.max(0, plotH - HEADROOM);

  React.useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const measure = () => setPlotH((h) => (el.offsetHeight && el.offsetHeight !== h ? el.offsetHeight : h));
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

  const pointAt = (clientX: number) => {
    const r = colsRef.current?.getBoundingClientRect();
    if (!r || !n) return null;
    return Math.min(n - 1, Math.max(0, Math.floor(((clientX - r.left) / r.width) * n)));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!n) return;
    const from = active ?? Math.max(0, elapsed - 1);
    const moves: Record<string, number> = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: n - 1 };
    if (e.key === "Escape") return setActive(null);
    if (!(e.key in moves)) return;
    e.preventDefault();
    setKeyboard(true);
    setActive(Math.min(n - 1, Math.max(0, active === null ? from : moves[e.key])));
  };

  const fmt = (v: number) => new Intl.NumberFormat(locale, format).format(v);
  const short = (v: number) => new Intl.NumberFormat(locale, { ...format, notation: "compact", maximumFractionDigits: 1 }).format(v);
  const slot = n ? 100 / n : 100;
  const every = n > 16 ? 5 : 1;
  const goalY = HEADROOM + (1 - target / max) * barH;

  // Three beats on arrival: days so far, then the projection, then the goal day.
  const step = Math.min(28, 640 / Math.max(1, n));
  const pastEnd = elapsed * step + 520;
  const aheadEnd = pastEnd + (n - elapsed) * step + 420;

  const verdict = reached
    ? `Goal reached on ${days[hit].label}`
    : onPace
      ? `On pace to reach it on ${days[hit].label}`
      : `Short by ${short(target - forecast)} at this pace`;

  const readout =
    active === null
      ? null
      : active < elapsed
        ? { label: days[active].label, value: `${fmt(days[active].value ?? 0)} · ${short(totals[active])} so far` }
        : { label: `By ${days[active].label}`, value: `${short(totals[active])} at this pace` };

  return (
    <div ref={rootRef} className={`w-full rounded-[22px] bg-background shadow-[0_0_0_1px_var(--border)] ${className}`} {...props}>
      {/* Its natural width where the parent sizes to its content (a centred flex column), without forcing it on narrow screens. */}
      <div aria-hidden="true" data-natural-width className="grid h-0" style={{ gridTemplateColumns: "minmax(0, 600px)" }} />
      <div className="@container w-full">
        <div className="p-4 @md:p-5 [--plot:170px] @md:[--plot:200px]">
          <p className="text-[12px] text-muted-foreground @md:text-[13px]">{title}</p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <p className="text-[22px] font-medium leading-tight tracking-[-0.03em] text-foreground tabular-nums @md:text-[26px]">
              <NumberRoll value={visible ? sofar : 0} format={format} locales={locale} duration={1000} />
            </p>
            <p className="text-[13px] text-muted-foreground tabular-nums @md:text-[14px]">of {fmt(target)}</p>
          </div>
          <p
            className={`mt-1 inline-flex items-center gap-1.5 text-[11.5px] font-medium @md:text-[12.5px] ${
              onPace ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
            }`}
            style={{ opacity: visible ? 1 : 0, transition: reduced ? "none" : `opacity 420ms ${EASE} ${aheadEnd}ms` }}
          >
            <span aria-hidden="true" className={`size-1.5 rounded-full ${onPace ? "bg-emerald-500" : "bg-amber-500"}`} />
            {verdict}
          </p>

          <div
            ref={plotRef}
            role="group"
            tabIndex={0}
            aria-label={`${title}: ${fmt(sofar)} of ${fmt(target)}. ${verdict}. Use the arrow keys to read each day.`}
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
            <div ref={colsRef} className="absolute inset-0">
              {days.map((d, i) => {
                const past = i < elapsed;
                const h = (totals[i] / max) * barH;
                // Every day the total is over the goal lights its lines above the goal line.
                const overGoal = Math.max(0, h - (target / max) * barH);
                const delay = past ? i * step : pastEnd + (i - elapsed) * step;
                const dim = active === null ? 1 : Math.max(0.35, 1 - Math.abs(i - active) * 0.16);
                return (
                  <div
                    key={d.key}
                    aria-hidden="true"
                    className="absolute bottom-0"
                    style={{ left: `${i * slot}%`, width: `${slot}%`, height: barH, opacity: dim, transition: reduced ? "none" : `opacity 240ms ${EASE}` }}
                  >
                    <div
                      className="absolute inset-y-0 left-1/2 w-[min(14px,62%)] -translate-x-1/2"
                      style={{ maskImage: past ? RULE : FINE, WebkitMaskImage: past ? RULE : FINE }}
                    >
                      <div className="absolute inset-0 bg-foreground/[0.07]" />
                      <div
                        className="absolute inset-x-0 bottom-0 overflow-clip"
                        style={{
                          height: visible ? h : 0,
                          background: color,
                          opacity: past ? 1 : 0.7,
                          transition: reduced ? "none" : `height 620ms ${EASE} ${delay}ms`,
                        }}
                      >
                        {overGoal > 0 && (
                          <div
                            className="absolute inset-x-0 top-0 bg-emerald-500 dark:bg-emerald-400"
                            style={{ height: overGoal, opacity: visible ? 1 : 0, transition: reduced ? "none" : `opacity 360ms ${EASE} ${aheadEnd - 260 + Math.max(0, i - hit) * 40}ms` }}
                          />
                        )}
                      </div>
                    </div>
                    {d.tick && (n - 1 - i) % every === 0 && (
                      <span
                        className={`absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10.5px] leading-4 ${i === elapsed - 1 ? "font-medium text-foreground" : "text-muted-foreground"}`}
                      >
                        {d.tick}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Today: a hairline between the days so far and the days ahead. */}
            {elapsed > 0 && elapsed < n && (
              <div aria-hidden="true" className="pointer-events-none absolute bottom-0 w-px bg-foreground/25" style={{ left: `${elapsed * slot}%`, top: HEADROOM - 6 }}>
                <span className="absolute -top-4 left-1 whitespace-nowrap text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Today</span>
              </div>
            )}

            {/* The goal: a line across the month, its figure sitting on the line at the start, where the early days are short. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0"
              style={{ transform: `translateY(${goalY}px)`, transition: reduced ? "none" : `transform 620ms ${EASE}` }}
            >
              <div className="h-px bg-foreground/45" />
              <span className="absolute bottom-1.5 left-0 rounded-full bg-background px-2 py-px text-[10.5px] font-medium tabular-nums text-foreground shadow-[0_0_0_1px_var(--border)]">
                Goal {short(target)}
              </span>
            </div>

            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 border-t border-border" />

            {/* The readout: what the day added and where the total stood, or where this pace takes you by then. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 flex h-[24px] -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-background px-2.5 text-[11.5px] shadow-[0_0_0_1px_var(--border)]"
              style={{
                left: active !== null ? `clamp(110px, ${(active + 0.5) * slot}%, calc(100% - 110px))` : "50%",
                opacity: readout ? 1 : 0,
                transition: reduced ? "none" : `left 300ms ${EASE}, opacity 200ms ${EASE}`,
              }}
            >
              <span className="text-muted-foreground">{readout?.label ?? " "}</span>
              <span className="font-medium tabular-nums text-foreground">{readout?.value ?? " "}</span>
            </div>
          </div>
          <div aria-hidden="true" className="h-5" />

          <p aria-live="polite" className="sr-only">
            {keyboard && readout ? `${readout.label}: ${readout.value}` : ""}
          </p>
          <div className="sr-only">
            <table>
              <caption>
                {title}: {fmt(sofar)} of {fmt(target)}. {verdict}. At this pace, {fmt(forecast)} by the end of {period}.
              </caption>
              <tbody>
                {days.map((d, i) => (
                  <tr key={d.key}>
                    <th scope="row">{d.label}</th>
                    <td>{i < elapsed ? fmt(d.value ?? 0) : "ahead"}</td>
                    <td>{i < elapsed ? `${fmt(totals[i])} so far` : `${fmt(totals[i])} at this pace`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
