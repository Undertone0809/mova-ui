"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/pillar-chart).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

/* --- Internal helper: lacquer --- */
type LacquerTone = "cobalt" | "ember" | "rose" | "emerald" | "midnight" | "violet";

const LACQUER: Record<LacquerTone, string> = {
  cobalt: "#3462eb",
  ember: "#ce3e1a",
  rose: "#d0306c",
  emerald: "#0f9f74",
  midnight: "#3a4fd6",
  violet: "#7e22f5",
};

/** Any named tone or CSS colour, as the colour the lacquer is mixed from. */
const toneColor = (tone: LacquerTone | (string & {})) => (tone in LACQUER ? LACQUER[tone as LacquerTone] : tone);

const BASE = "#060609";

type Rgb = [number, number, number];
const hex = (h: string): Rgb | null => {
  const m = /^#([0-9a-f]{6})$/i.exec(h.trim());
  return m ? [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)] : null;
};
const rgba = ([r, g, b]: Rgb, a = 1) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] * t + b[0] * (1 - t), a[1] * t + b[1] * (1 - t), a[2] * t + b[2] * (1 - t)];

/**
 * A tone mixed with another colour: `share` of the tone (0 to 1). Plain rgba() for hex colours (named tones included);
 * anything else (oklch(), a theme variable) falls back to color-mix(), which needs a browser that paints it.
 */
function mixTone(tone: LacquerTone | (string & {}), share: number, other: "transparent" | (string & {}) = "transparent") {
  const t = hex(toneColor(tone));
  const o = other === "transparent" ? null : hex(other);
  if (t && other === "transparent") return rgba(t, share);
  if (t && o) return rgba(blend(t, o, share));
  return `color-mix(in oklab, ${toneColor(tone)} ${Math.round(share * 100)}%, ${other})`;
}

/** The lacquer as inline styles: background, the lit top edge and a hairline border. Text on it is white. */
function lacquer(tone: LacquerTone | (string & {})): React.CSSProperties {
  const m = (share: number, over: "transparent" | (string & {}) = "transparent") => mixTone(tone, share, over);
  return {
    // Longhands, not the `background` shorthand: React re-applying a changed shorthand beside a longhand (a new tone)
    // resets the colour and warns. A gradient a browser can't paint drops only this line, and the card stays dark.
    backgroundImage: [
      `radial-gradient(88% 78% at 10% 8%, ${m(0.74)} 0%, ${m(0.32)} 46%, transparent 76%)`,
      `radial-gradient(82% 76% at 92% 96%, ${m(0.6)} 0%, ${m(0.26)} 52%, transparent 80%)`,
      `linear-gradient(150deg, ${m(0.34, BASE)} 0%, ${m(0.09, BASE)} 52%, ${m(0.28, BASE)} 100%)`,
    ].join(", "),
    backgroundColor: BASE,
    boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.26), inset 0 -1px 0 rgb(0 0 0 / 0.35)",
    border: "1px solid rgb(255 255 255 / 0.14)",
    color: "#fff",
    colorScheme: "dark",
  };
}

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

type __number_roll_Column = { key: string; char: string; digit: number | null };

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
const __number_roll_subscribeNothing = () => () => {};
const __number_roll_useHydrated = () =>
  React.useSyncExternalStore(__number_roll_subscribeNothing, () => true, () => false);

/** Digits are keyed by their place counted from the right, so the units column stays the units column. */
function columns(text: string): __number_roll_Column[] {
  const chars = [...text];
  const seen = new Map<string, number>();
  let place = 0;
  const out: __number_roll_Column[] = [];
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

  const hydrated = __number_roll_useHydrated();
  const locale = locales ?? (hydrated ? undefined : HYDRATION_LOCALE);
  const localeKey = String(locale);
  const formatter = React.useMemo(() => new Intl.NumberFormat(locale, format), [localeKey, format && JSON.stringify(format)]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = `${prefix}${formatter.format(shown)}${suffix}`;
  const cols = React.useMemo(() => columns(text), [text]);

  // What changed since the last number: places that are new (they slide open and roll in from 0), places that are gone
  // (they fold away) and which way it moved. Worked out while rendering, from the last columns kept in state.
  // A change of locale (the visitor's taking over after hydration) isn't a change of number, so it swaps in place.
  const [last, setLast] = React.useState({ text, cols, shown, localeKey, snap: false, moved: 0, entering: NOTHING_NEW, leaving: [] as __number_roll_Column[] });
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
 * PILLAR CHART: a period of activity as glass pillars
 *
 *   pillars  each day (or week, or month) is a frosted glass
 *            capsule; the one you point at turns solid white and
 *            a small marker glides above it; the line under the
 *            total says what it is
 *   range    the switch slides to the new range; the pillars on
 *            show sink away and the new ones rise in a wave from
 *            the side you moved toward, the curve over them draws
 *            itself again, and the total and the change roll
 *
 * An object with its own dark lacquer finish: the same on a light
 * page or a dark one.
 *
 * Reduced motion: no rise, sink or roll; everything changes in place.
 * ───────────────────────────────────────────────────────── */

export interface PillarBar {
  label: string;
  value: number;
  /** The line under the total for this pillar; by default its label and value. */
  detail?: string;
}

export interface PillarRange {
  id: string;
  /** On the switch: W, M, Y. */
  label: string;
  /** Read out for the switch, "Week". */
  name?: string;
  total: number;
  /** Percent against the previous period: 12.4 for +12.4%. */
  change?: number;
  bars: PillarBar[];
  /** Which pillar is picked when the range opens; the tallest by default. */
  focus?: number;
}

export interface PillarChartProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title" | "defaultValue" | "onChange"> {
  ranges: PillarRange[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  title?: string;
  icon?: React.ReactNode;
  /** After every figure: " hrs", " km". */
  unit?: string;
  format?: Intl.NumberFormatOptions;
  locales?: string | string[];
  /** The lacquer: a named tone or any CSS colour. */
  tone?: LacquerTone | (string & {});
  /** The marker and the change pill. */
  accent?: string;
}

const AREA = 108;
const subscribeNothing = () => () => {};
/** False while hydrating: text formatted with the visitor's locale waits for it, so the server's HTML matches. */
const useHydrated = () => React.useSyncExternalStore(subscribeNothing, () => true, () => false);
const FORMAT: Intl.NumberFormatOptions = { maximumFractionDigits: 1 };

type Column = { x: number; top: number };

function Pillars({
  range,
  selected,
  onSelect,
  enter,
  leaving,
  reduced,
  accent,
}: {
  range: PillarRange;
  selected: number;
  onSelect: (i: number) => void;
  enter: number;
  leaving: boolean;
  reduced: boolean;
  accent: string;
}) {
  const row = React.useRef<HTMLDivElement>(null);
  const pillars = React.useRef<(HTMLSpanElement | null)[]>([]);
  const curve = React.useRef<SVGPathElement>(null);
  const marker = React.useRef<HTMLSpanElement>(null);
  const [cols, setCols] = React.useState<Column[]>([]);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const max = Math.max(...range.bars.map((b) => b.value), 1);
  const heights = range.bars.map((b) => Math.max(0.18, b.value / max) * 0.96);

  // Where each pillar's middle and top sit, for the marker and the curve: measured, and again when the card resizes.
  React.useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const measure = () => {
      const next = Array.from(el.children)
        .filter((c): c is HTMLElement => c instanceof HTMLElement && c.dataset.col !== undefined)
        .map((c, i) => ({ x: c.offsetLeft + c.offsetWidth / 2, top: c.offsetTop + c.offsetHeight - 22 - AREA * heights[i] }));
      setCols((p) => (p.length === next.length && p.every((c, i) => c.x === next[i].x && c.top === next[i].top) ? p : next));
      setSize((p) => (p.w === el.offsetWidth && p.h === el.offsetHeight ? p : { w: el.offsetWidth, h: el.offsetHeight }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  // The new pillars rise from the floor in a wave from the side you moved toward, and the curve draws itself.
  React.useLayoutEffect(() => {
    if (reduced || !enter) return;
    const n = pillars.current.length;
    pillars.current.forEach((el, i) => {
      const order = enter > 0 ? i : n - 1 - i;
      el?.animate([{ transform: "translateY(100%)" }, { transform: `translateY(${(1 - heights[i]) * 100}%)` }], {
        duration: 720,
        delay: 60 + order * 42,
        easing: EASE_OUT,
        fill: "backwards",
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  React.useEffect(() => {
    if (reduced || !cols.length) return;
    curve.current?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, delay: 120, easing: EASE_OUT, fill: "backwards" });
    // On a new range the marker settles in once its pillar has risen, rather than waiting in the air.
    if (enter) marker.current?.animate([{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { duration: 320, delay: 560, easing: EASE_OUT, fill: "backwards" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cols.length > 0]);

  const path = React.useMemo(() => {
    if (cols.length < 2) return "";
    const pts = cols.map((c) => ({ x: c.x, y: c.top - 16 }));
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mx = ((a.x + b.x) / 2).toFixed(1);
      d += ` C ${mx} ${a.y.toFixed(1)}, ${mx} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    }
    return d;
  }, [cols]);

  const mark = cols[selected];

  return (
    <div
      className="absolute inset-0"
      style={{
        opacity: leaving ? 0 : 1,
        transform: leaving ? "translateY(10px)" : "none",
        filter: leaving ? "blur(4px)" : "none",
        transition: reduced ? "none" : `opacity 260ms ease-out, transform 320ms ${EASE_OUT}, filter 260ms ease-out`,
        pointerEvents: leaving ? "none" : undefined,
      }}
      aria-hidden={leaving || undefined}
    >
      {size.w > 0 && path && (
        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`}>
          <path ref={curve} d={path} pathLength={1} strokeDasharray="1 1" fill="none" stroke="rgb(255 255 255 / 0.42)" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      )}
      {mark && (
        <span
          ref={marker}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 size-1.5 rounded-full"
          style={{
            background: accent,
            transform: `translate(${mark.x - 3}px, ${mark.top - 12}px)`,
            transition: reduced ? "none" : `transform 380ms ${EASE_THROW}`,
          }}
        />
      )}
      <div ref={row} role="radiogroup" aria-label="Pick a bar" className="relative flex h-full items-end justify-between gap-2.5">
        {range.bars.map((bar, i) => {
          const on = i === selected;
          return (
            <button
              key={bar.label}
              data-col=""
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              aria-label={bar.detail ?? bar.label}
              onClick={() => onSelect(i)}
              onPointerMove={(e) => e.pointerType === "mouse" && !on && onSelect(i)}
              onKeyDown={(e) => {
                const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                const to = step ? Math.max(0, Math.min(range.bars.length - 1, i + step)) : e.key === "Home" ? 0 : e.key === "End" ? range.bars.length - 1 : -1;
                if (to < 0) return;
                e.preventDefault();
                onSelect(to);
                (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
              }}
              className="group flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-end gap-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <span className="relative block w-full max-w-[26px] overflow-clip rounded-full" style={{ height: AREA }}>
                <span
                  ref={(el) => {
                    pillars.current[i] = el;
                  }}
                  className="absolute inset-0 rounded-full"
                  style={{ transform: `translateY(${(1 - heights[i]) * 100}%)`, transition: reduced ? "none" : `transform 640ms ${EASE_OUT}`, willChange: "transform" }}
                >
                  <span
                    className="absolute inset-0 rounded-full"
                    style={{
                      background: "linear-gradient(180deg, rgb(255 255 255 / 0.3) 0%, rgb(255 255 255 / 0.12) 62%, rgb(255 255 255 / 0.04) 100%)",
                      boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.22)",
                    }}
                  />
                  <span
                    className="absolute inset-0 rounded-full transition-opacity duration-200"
                    style={{ opacity: on ? 1 : 0, background: "linear-gradient(180deg, #fff 0%, rgb(255 255 255 / 0.94) 78%, rgb(255 255 255 / 0.82) 100%)" }}
                  />
                </span>
              </span>
              <span className={`text-[10.5px] font-medium transition-colors duration-150 ${on ? "text-white" : "text-white/50 group-hover:text-white/80"}`}>{bar.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PillarChart({
  ranges,
  value,
  defaultValue,
  onValueChange,
  title = "Activity",
  icon,
  unit = "",
  format = FORMAT,
  locales,
  tone = "cobalt",
  accent = "#dcfc4e",
  className = "",
  style,
  ...props
}: PillarChartProps) {
  const reduced = useInteractionReducedMotion();
  const [own, setOwn] = React.useState(defaultValue ?? ranges[0]?.id);
  const current = ranges.find((r) => r.id === (value ?? own)) ?? ranges[0];
  const tallest = (r: PillarRange) => r.focus ?? r.bars.reduce((best, b, i, all) => (b.value > all[best].value ? i : best), 0);
  const [picked, setPicked] = React.useState<{ range: string; index: number }>({ range: current.id, index: tallest(current) });
  const selected = picked.range === current.id ? Math.min(picked.index, current.bars.length - 1) : tallest(current);
  const bar = current.bars[selected];
  const hydrated = useHydrated();
  const lang = hydrated ? locales : (locales ?? "en-US");
  const nf = React.useMemo(() => new Intl.NumberFormat(lang, format), [lang, format]);

  // The range on show and the one sinking away; a change is spotted while rendering, so both draw in the same frame.
  const [shown, setShown] = React.useState({ id: current.id, enter: 0, key: 0 });
  const [leaving, setLeaving] = React.useState<{ id: string; key: number } | null>(null);
  if (shown.id !== current.id) {
    const from = ranges.findIndex((r) => r.id === shown.id);
    const to = ranges.findIndex((r) => r.id === current.id);
    setLeaving({ id: shown.id, key: shown.key });
    setShown({ id: current.id, enter: to >= from ? 1 : -1, key: shown.key + 1 });
  }
  React.useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setLeaving(null), 340);
    return () => window.clearTimeout(t);
  }, [leaving]);

  const choose = (id: string) => {
    if (id === current.id) return;
    if (value === undefined) setOwn(id);
    onValueChange?.(id);
  };

  // The switch's pill slides to the choice; placed without a transition the first time.
  const switchRef = React.useRef<HTMLDivElement>(null);
  const [pill, setPill] = React.useState<{ x: number; w: number; ready: boolean } | null>(null);
  React.useLayoutEffect(() => {
    const el = switchRef.current?.querySelector<HTMLElement>(`[data-range="${CSS.escape(current.id)}"]`);
    if (!el) return;
    setPill((p) => (p && p.x === el.offsetLeft && p.w === el.offsetWidth ? p : { x: el.offsetLeft, w: el.offsetWidth, ready: !!p }));
  }, [current.id]);

  const up = (current.change ?? 0) >= 0;
  const leavingRange = leaving ? ranges.find((r) => r.id === leaving.id) : undefined;

  return (
    <div
      className={`relative flex w-full flex-col overflow-clip rounded-[22px] p-5 select-none ${className}`}
      style={{ ...lacquer(tone), ...style }}
      {...props}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-white/85">
          {icon}
          <span>{title}</span>
        </div>
        {ranges.length > 1 && (
          <div
            ref={switchRef}
            role="radiogroup"
            aria-label="Range"
            className="relative inline-flex items-center gap-0.5 rounded-full p-0.5"
            style={{ background: "rgb(0 0 0 / 0.25)", boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.14)" }}
          >
            {pill && (
              <span
                aria-hidden
                className="absolute left-0 top-0.5 h-6 rounded-full bg-white"
                style={{ width: pill.w, transform: `translateX(${pill.x}px)`, transition: pill.ready && !reduced ? `transform 420ms ${EASE_THROW}, width 300ms ${EASE_OUT}` : "none" }}
              />
            )}
            {ranges.map((r) => {
              const on = r.id === current.id;
              return (
                <button
                  key={r.id}
                  data-range={r.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={r.name ?? r.label}
                  tabIndex={on ? 0 : -1}
                  onClick={() => choose(r.id)}
                  onKeyDown={(e) => {
                    const i = ranges.indexOf(r);
                    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                    if (!step) return;
                    e.preventDefault();
                    const next = ranges[(i + step + ranges.length) % ranges.length];
                    choose(next.id);
                    (switchRef.current?.querySelector(`[data-range="${CSS.escape(next.id)}"]`) as HTMLElement | null)?.focus();
                  }}
                  className={`relative z-10 grid h-6 min-w-6 cursor-pointer place-items-center rounded-full px-1.5 text-[11px] font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-white/70 ${
                    on ? "text-[#0b0b10]" : "text-white/65 hover:text-white"
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="flex items-center gap-2.5">
          <span className="text-[34px] font-normal leading-none tracking-[-0.03em] tabular-nums text-white">
            <NumberRoll value={current.total} format={format} locales={lang} suffix={unit} />
          </span>
          {current.change !== undefined && (
            <span
              className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-tight tabular-nums"
              style={up ? { background: accent, color: "#11140a" } : { background: "rgb(255 255 255 / 0.14)", color: "#fff" }}
            >
              {up ? <ArrowUpRight className="size-3" strokeWidth={2.6} aria-hidden /> : <ArrowDownRight className="size-3" strokeWidth={2.6} aria-hidden />}
              <NumberRoll value={Math.abs(current.change)} format={{ maximumFractionDigits: 1 }} locales={lang} suffix="%" />
            </span>
          )}
        </div>
        <p className="mt-1.5 h-[18px] text-[12px] tabular-nums text-white/65">
          <TextMorph>{bar ? (bar.detail ?? `${bar.label} · ${nf.format(bar.value)}${unit}`) : ""}</TextMorph>
        </p>
      </div>

      <div className="relative mt-4 h-[148px]">
        {leavingRange && (
          <Pillars key={`out-${leaving!.key}`} range={leavingRange} selected={-1} onSelect={() => {}} enter={0} leaving reduced={reduced} accent={accent} />
        )}
        <Pillars
          key={`in-${shown.key}`}
          range={current}
          selected={selected}
          onSelect={(i) => setPicked({ range: current.id, index: i })}
          enter={shown.enter}
          leaving={false}
          reduced={reduced}
          accent={accent}
        />
      </div>

      <table className="sr-only">
        <caption>
          {title}, {current.name ?? current.label}: {nf.format(current.total)}
          {unit}
        </caption>
        <tbody>
          {current.bars.map((b) => (
            <tr key={b.label}>
              <th scope="row">{b.label}</th>
              <td>
                {nf.format(b.value)}
                {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
