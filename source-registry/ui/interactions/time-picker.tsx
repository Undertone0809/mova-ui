"use client";

import * as React from "react";
import { createPortal } from "react-dom";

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

/* --- Internal helper: field --- */
/* ─────────────────────────────────────────────────────────
 * FIELD: the column every text control sits in
 *
 *   label    above, with an optional aside on the right (a count)
 *   hint     under the control while all is well
 *   error    takes the hint's place: the hint folds away, the
 *            error rises in out of a blur, the control shakes once
 *
 * Shared by input, textarea, password, search and select so the
 * whole family has one surface, one focus ring and one error.
 * ───────────────────────────────────────────────────────── */

interface FieldProps {
  id: string;
  label?: React.ReactNode;
  /** Right side of the label row, e.g. a character count. */
  aside?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

type FieldSize = "sm" | "md";

/** The surface of a text control: a hairline that darkens on hover and turns to the ring on focus. */
function fieldSurface({ invalid, disabled, round = true }: { invalid?: boolean; disabled?: boolean; round?: boolean }) {
  const ring = invalid
    ? "shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-red-500)_55%,transparent)] focus-within:shadow-[inset_0_0_0_1px_var(--color-red-500),0_0_0_3px_color-mix(in_oklab,var(--color-red-500)_14%,transparent)]"
    : "shadow-[inset_0_0_0_1px_var(--border)] [&:not(:focus-within)]:hover:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_24%,var(--border))] focus-within:shadow-[inset_0_0_0_1px_var(--ring),0_0_0_3px_color-mix(in_oklab,var(--ring)_16%,transparent)]";
  return `relative flex w-full items-center bg-background text-foreground transition-[box-shadow,background-color,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${round ? "rounded-full" : "rounded-[14px]"} ${ring} ${
    disabled ? "pointer-events-none opacity-50" : ""
  }`;
}

/** ids for the control's label, hint and error. */
function useFieldIds(id?: string) {
  const auto = React.useId();
  const base = id ?? auto;
  return { id: base, hint: `${base}-hint`, error: `${base}-error` };
}

/** One short shake whenever `on` turns true (an error arrives). */
function useShake<T extends HTMLElement>(on: boolean) {
  const ref = React.useRef<T>(null);
  const reduced = useInteractionReducedMotion();
  React.useEffect(() => {
    if (!on || reduced) return;
    ref.current?.animate(
      [{ transform: "none" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(-2px)" }, { transform: "none" }],
      { duration: 380, easing: "ease-out" },
    );
  }, [on, reduced]);
  return ref;
}

/** Sets a native input's value so React's onChange still fires (clear buttons, pickers). */
function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/** A line under the control that folds open and closed; keeps its last words while closing. */
function Line({ show, children, id, tone, reduced }: { show: boolean; children: React.ReactNode; id: string; tone: string; reduced: boolean }) {
  const [kept, setKept] = React.useState(children);
  if (show && children !== kept) setKept(children);
  return (
    <div
      className="grid"
      style={{ gridTemplateRows: show ? "1fr" : "0fr", transition: reduced ? "none" : `grid-template-rows 320ms ${EASE_OUT}` }}
    >
      <div className="min-h-0 overflow-hidden">
        <p
          id={id}
          className={`pt-1.5 pl-3 text-[12.5px] leading-snug ${tone}`}
          style={{
            opacity: show ? 1 : 0,
            filter: show ? "blur(0px)" : "blur(4px)",
            transform: show ? "none" : "translateY(-4px)",
            transition: reduced ? "none" : show ? `opacity 280ms ${EASE_OUT} 60ms, filter 280ms ${EASE_OUT} 60ms, transform 380ms ${EASE_OUT}` : `opacity 140ms ${EASE_OUT}, filter 140ms ${EASE_OUT}, transform 200ms ${EASE_OUT}`,
          }}
        >
          {show ? children : kept}
        </p>
      </div>
    </div>
  );
}

function Field({ id, label, aside, hint, error, required, className = "", children }: FieldProps) {
  const reduced = useInteractionReducedMotion();
  const ids = { hint: `${id}-hint`, error: `${id}-error` };
  return (
    <div className={`flex w-full flex-col ${className}`}>
      {(label || aside) && (
        <div className="flex items-baseline justify-between gap-3 px-3 pb-1.5">
          {label && (
            <label htmlFor={id} className="text-[13px] font-medium text-foreground">
              {label}
              {required && (
                <span aria-hidden="true" className="ml-0.5 text-muted-foreground">
                  *
                </span>
              )}
            </label>
          )}
          {aside && <span className="text-[12px] tabular-nums text-muted-foreground">{aside}</span>}
        </div>
      )}
      {children}
      <Line show={!error && !!hint} id={ids.hint} tone="text-muted-foreground" reduced={reduced}>
        {hint}
      </Line>
      <Line show={!!error} id={ids.error} tone="text-red-600 dark:text-red-400" reduced={reduced}>
        {error}
      </Line>
    </div>
  );
}

/* --- Internal helper: floating --- */
/* ─────────────────────────────────────────────────────────
 * FLOATING: what every popover, menu and tooltip shares
 *
 *   place     beside an anchor on a side, lined up start, centre
 *             or end; flips to the other side when it doesn't fit
 *             and shifts to stay `padding` inside the viewport;
 *             follows scroll and resize
 *   presence  mounts on open, shows a frame later (so the entry
 *             transitions run), hides, then unmounts after `exit`
 *   dismiss   Escape and a press outside both close it
 *   theme     the portal carries the anchor's theme tokens, so a
 *             light specimen on a dark page stays light
 * ───────────────────────────────────────────────────────── */

type Side = "top" | "bottom" | "left" | "right";
type Align = "start" | "center" | "end";

const TOKENS = [
  "--background", "--foreground", "--popover", "--popover-foreground", "--border",
  "--accent", "--accent-foreground", "--primary", "--primary-foreground",
  "--secondary", "--secondary-foreground", "--muted", "--muted-foreground",
  "--destructive", "--destructive-foreground", "--input", "--ring",
  "--card", "--card-foreground", "--surface",
  "--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5",
  "--color-background", "--color-foreground", "--color-popover", "--color-popover-foreground",
  "--color-border", "--color-accent", "--color-accent-foreground",
  "--color-primary", "--color-primary-foreground", "--color-secondary", "--color-secondary-foreground",
  "--color-muted", "--color-muted-foreground", "--color-destructive", "--color-destructive-foreground",
  "--color-input", "--color-ring", "--color-card", "--color-card-foreground", "--color-surface",
];

/** The anchor's theme tokens as inline styles for something portalled out of its tree. */
function themeVars(anchor: Element | null): React.CSSProperties {
  if (!anchor) return {};
  const style = getComputedStyle(anchor);
  const vars: Record<string, string> = {};
  for (const t of TOKENS) {
    const v = style.getPropertyValue(t);
    if (v) vars[t] = v;
  }
  return vars as React.CSSProperties;
}

const OPPOSITE: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };

interface Placement {
  x: number;
  y: number;
  side: Side;
  /** Where the surface grows from, for transform-origin. */
  origin: string;
  ready: boolean;
}

/** Positions `floating` (position: fixed) next to `anchor` while `open`. Pass a point instead of an anchor for context menus. */
function useFloating({
  open,
  anchor,
  point,
  floating,
  side = "bottom",
  align = "center",
  offset = 8,
  padding = 8,
}: {
  open: boolean;
  anchor?: React.RefObject<Element | null>;
  point?: { x: number; y: number } | null;
  floating: React.RefObject<HTMLElement | null>;
  side?: Side;
  align?: Align;
  offset?: number;
  padding?: number;
}): Placement {
  const [place, setPlace] = React.useState<Placement>({ x: -9999, y: -9999, side, origin: "center", ready: false });

  React.useLayoutEffect(() => {
    if (!open) return;
    let frame = 0;
    const measure = () => {
      const el = floating.current;
      if (!el) return;
      const a = point
        ? { left: point.x, right: point.x, top: point.y, bottom: point.y, width: 0, height: 0 }
        : anchor?.current?.getBoundingClientRect();
      if (!a) return;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const room: Record<Side, number> = { top: a.top - padding, bottom: vh - a.bottom - padding, left: a.left - padding, right: vw - a.right - padding };
      const need = side === "top" || side === "bottom" ? h + offset : w + offset;
      const s = room[side] < need && room[OPPOSITE[side]] > room[side] ? OPPOSITE[side] : side;
      let x: number;
      let y: number;
      if (s === "top" || s === "bottom") {
        y = s === "bottom" ? a.bottom + offset : a.top - offset - h;
        x = align === "start" ? a.left : align === "end" ? a.right - w : a.left + a.width / 2 - w / 2;
        if (point) x = a.left;
      } else {
        x = s === "right" ? a.right + offset : a.left - offset - w;
        y = align === "start" ? a.top : align === "end" ? a.bottom - h : a.top + a.height / 2 - h / 2;
      }
      x = Math.max(padding, Math.min(vw - padding - w, x));
      y = Math.max(padding, Math.min(vh - padding - h, y));
      // Grow from the point on the anchor's edge nearest the surface.
      const ox = s === "left" ? "100%" : s === "right" ? "0%" : `${Math.max(0, Math.min(w, a.left + a.width / 2 - x))}px`;
      const oy = s === "top" ? "100%" : s === "bottom" ? "0%" : `${Math.max(0, Math.min(h, a.top + a.height / 2 - y))}px`;
      const next = { x: Math.round(x), y: Math.round(y), side: s, origin: `${ox} ${oy}`, ready: true };
      setPlace((p) => (p.x === next.x && p.y === next.y && p.side === next.side && p.origin === next.origin && p.ready ? p : next));
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    const ro = new ResizeObserver(schedule);
    if (floating.current) ro.observe(floating.current);
    window.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
    };
  }, [open, anchor, point, floating, side, align, offset, padding]);

  return open ? place : { ...place, ready: false };
}

/** Mount → show next frame → hide → unmount after `exit` ms. */
function usePresence(open: boolean, exit = 160) {
  const [mounted, setMounted] = React.useState(open);
  const [shown, setShown] = React.useState(false);
  if (open && !mounted) setMounted(true);
  React.useEffect(() => {
    if (open) {
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    const timer = window.setTimeout(() => {
      setMounted(false);
      setShown(false);
    }, exit);
    return () => window.clearTimeout(timer);
  }, [open, exit]);
  return { mounted: mounted || open, shown: open && shown };
}

/** Escape and presses outside `refs` call onDismiss while `open`. */
function useDismiss(open: boolean, onDismiss: (reason: "escape" | "outside") => void, refs: React.RefObject<Element | null>[]) {
  const latest = React.useRef({ onDismiss, refs });
  React.useEffect(() => {
    latest.current = { onDismiss, refs };
  });
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      latest.current.onDismiss("escape");
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (latest.current.refs.some((r) => r.current?.contains(target))) return;
      latest.current.onDismiss("outside");
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open]);
}

/** The entry pose for a surface on `side`: it comes 6px from the anchor, 0.96 and blurred. */
function enterStyle(shown: boolean, side: Side, reduced: boolean, ease = "cubic-bezier(0.16,1,0.3,1)"): React.CSSProperties {
  const d = 6;
  const shift = side === "top" ? `0 ${d}px` : side === "bottom" ? `0 -${d}px` : side === "left" ? `${d}px 0` : `-${d}px 0`;
  return {
    opacity: shown ? 1 : 0,
    translate: shown || reduced ? "0 0" : shift,
    scale: shown || reduced ? "1" : "0.96",
    filter: shown || reduced ? "blur(0px)" : "blur(4px)",
    transition: reduced
      ? "opacity 120ms ease-out"
      : shown
        ? `opacity 220ms ${ease}, translate 320ms ${ease}, scale 320ms ${ease}, filter 220ms ${ease}`
        : `opacity 140ms ${ease}, translate 180ms ${ease}, scale 180ms ${ease}, filter 140ms ${ease}`,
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
    <span className="relative inline-block overflow-clip [clip-path:inset(0)]">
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
    <span className={`inline-block ${entering ? "overflow-clip [clip-path:inset(0)] animate-[ui-col-in_500ms_cubic-bezier(0.16,1,0.3,1)_both]" : ""}`}>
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
          <span key={`out-${c.key}`} className="inline-block overflow-clip [clip-path:inset(0)] animate-[ui-col-out_400ms_cubic-bezier(0.16,1,0.3,1)_forwards]">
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

/* --- Internal helper: use-wheel-drum --- */
/*
 * One wheel's motion engine. The options sit on a ring of SLOTS faces round a cylinder; turning
 * the wheel is one rotateX on the drum (and the same on its copy in the lens), so a fling costs two
 * transforms a frame. Only faces turning round the back are relabelled, so a wheel of 60 minutes or
 * 200 years still has 18 faces. Nothing renders through React while it turns: the value is committed
 * once the wheel comes to rest.
 *
 *   drag     follows the finger one row per row height; past the ends of a wheel that doesn't
 *            loop it stretches with resistance
 *   fling    release velocity is projected forward and rounded to a row, then the wheel decays
 *            onto it exponentially, so it lands without a separate snap
 *   wheel    a mouse notch moves one row; trackpad scrolling turns it freely and settles when quiet
 *   tap      a row above or below the lens turns to the middle
 */

const SLOTS = 18;
const STEP = 360 / SLOTS;

type DrumOptions = {
  count: number;
  loop: boolean;
  itemHeight: number;
  reduced: boolean;
  haptics: boolean;
  label: (index: number) => string;
  disabled: (index: number) => boolean;
  /** The wheel came to rest on this option. */
  onRest: (index: number) => void;
};

const mod = (n: number, m: number) => ((n % m) + m) % m;
const rubber = (x: number) => (1 - 1 / (x * 0.6 + 1)) / 0.6;

function useWheelDrum(initial: number, options: DrumOptions) {
  const opts = React.useRef(options);
  React.useLayoutEffect(() => {
    opts.current = options;
  });
  const column = React.useRef<HTMLDivElement>(null);
  const drum = React.useRef<HTMLDivElement>(null);
  const lens = React.useRef<HTMLDivElement>(null);
  const faces = React.useRef<(HTMLElement | null)[]>([]);
  const lensFaces = React.useRef<(HTMLElement | null)[]>([]);
  const shown = React.useRef<number[]>([]);
  const sim = React.useRef({ p: initial, from: initial, target: initial, tau: 0.3, t0: 0, settling: false, spring: false, rested: initial, tick: Math.round(initial), buzz: 0, touch: false });
  const frame = React.useRef(0);

  const radius = options.itemHeight / (2 * Math.tan((STEP / 2) * (Math.PI / 180)));

  /** Write the drum's rotation and relabel the faces that crossed the back. */
  const paint = React.useCallback((force = false) => {
    const { count, loop, label, disabled, haptics } = opts.current;
    const s = sim.current;
    const r = opts.current.itemHeight / (2 * Math.tan((STEP / 2) * (Math.PI / 180)));
    const transform = `translateZ(${-r}px) rotateX(${s.p * STEP}deg)`;
    if (drum.current) drum.current.style.transform = transform;
    if (lens.current) lens.current.style.transform = transform;
    for (let k = 0; k < SLOTS; k++) {
      const i = k + SLOTS * Math.round((s.p - k) / SLOTS);
      if (!force && shown.current[k] === i) continue;
      shown.current[k] = i;
      const real = loop ? mod(i, count) : i;
      const empty = !loop && (i < 0 || i >= count);
      const text = empty || !count ? '' : label(real);
      const off = !empty && count > 0 && disabled(real);
      for (const el of [faces.current[k], lensFaces.current[k]]) {
        if (!el) continue;
        if (el.textContent !== text) el.textContent = text;
        el.toggleAttribute('data-off', off);
      }
    }
    // A tick under the finger for every row that passes the lens (phones that support it).
    const row = Math.round(s.p);
    if (row !== s.tick) {
      s.tick = row;
      const now = performance.now();
      if (haptics && s.touch && now - s.buzz > 45 && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        s.buzz = now;
        try { navigator.vibrate(3); } catch { /* not allowed yet */ }
      }
    }
  }, []);

  const rest = React.useCallback(() => {
    const { count, loop, disabled, onRest } = opts.current;
    const s = sim.current;
    s.settling = false;
    if (!count) return;
    const index = loop ? mod(Math.round(s.p), count) : Math.max(0, Math.min(count - 1, Math.round(s.p)));
    // Landed on an option that can't be chosen: turn on to the nearest one that can.
    if (disabled(index)) {
      for (let d = 1; d < count; d++) {
        const down = index - d, up = index + d;
        const ok = (i: number) => (loop || (i >= 0 && i < count)) && !disabled(mod(i, count));
        const next = ok(down) ? down : ok(up) ? up : null;
        if (next !== null) {
          settleTo(Math.round(s.p) + (next - index), 0.16);
          return;
        }
      }
      return;
    }
    s.rested = index;
    onRest(index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const step = React.useCallback(function runStep(now: number) {
    frame.current = 0;
    const s = sim.current;
    if (!s.settling) return;
    const t = (now - s.t0) / 1000;
    let k: number;
    if (s.spring) {
      // Harmonic spring for overdrag boundaries (omega = 16, zeta = 0.74)
      const omega = 16, zeta = 0.74, damped = 10.76;
      k = Math.exp(-zeta * omega * t) * (Math.cos(damped * t) + (zeta / 0.6726) * Math.sin(damped * t));
      if (t > 0.44 || Math.abs(s.p - s.target) < 0.002) {
        s.p = s.target;
        paint();
        rest();
        return;
      }
    } else {
      k = Math.exp(-t / s.tau);
      if (Math.abs(s.p - s.target) < 0.002) {
        s.p = s.target;
        paint();
        rest();
        return;
      }
    }
    s.p = s.target + (s.from - s.target) * k;
    paint();
    frame.current = requestAnimationFrame(runStep);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paint]);

  function settleTo(target: number, tau: number, spring = false) {
    const s = sim.current;
    s.from = s.p;
    s.target = target;
    s.tau = tau;
    s.spring = spring;
    s.t0 = performance.now();
    s.settling = true;
    if (opts.current.reduced) {
      s.p = target;
      paint();
      rest();
      return;
    }
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(step);
  }

  const clampTarget = (target: number) => {
    const { count, loop } = opts.current;
    return loop ? target : Math.max(0, Math.min(count - 1, target));
  };

  /** Turn to an option. Loops take the shorter way round. */
  const turnTo = React.useCallback((index: number, animate = true) => {
    const { count, loop } = opts.current;
    const s = sim.current;
    if (!count) return;
    let target = index;
    if (loop) {
      const base = Math.round(s.settling ? s.target : s.p);
      const delta = mod(index - mod(base, count) + count / 2, count) - count / 2;
      target = base + Math.round(delta);
    }
    s.rested = mod(index, count);
    if (!animate) {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      s.settling = false;
      s.p = s.target = target;
      paint();
      return;
    }
    settleTo(target, 0.16);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paint]);

  /** Move by whole rows from wherever the wheel is heading (keys, mouse notches). */
  const nudge = React.useCallback((rows: number) => {
    const s = sim.current;
    s.touch = false;
    const base = s.settling ? s.target : Math.round(s.p);
    settleTo(clampTarget(base + rows), 0.11);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pointer, wheel and the initial paint.
  React.useEffect(() => {
    const el = column.current;
    if (!el) return;
    paint(true);
    let drag: { id: number; y: number; p: number; moved: boolean; samples: { y: number; t: number }[] } | null = null;
    let quiet: ReturnType<typeof setTimeout> | null = null;
    const s = sim.current;
    const H = () => opts.current.itemHeight;

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || drag) return;
      el.setPointerCapture(e.pointerId);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      s.settling = false;
      s.touch = e.pointerType === 'touch';
      drag = { id: e.pointerId, y: e.clientY, p: s.p, moved: false, samples: [{ y: e.clientY, t: e.timeStamp }] };
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.abs(dy) < 3) return;
        drag.moved = true;
        drag.y = e.clientY;
      }
      drag.samples.push({ y: e.clientY, t: e.timeStamp });
      while (drag.samples.length > 2 && e.timeStamp - drag.samples[0].t > 90) drag.samples.shift();
      const { count, loop } = opts.current;
      let p = drag.p - (e.clientY - drag.y) / H();
      if (!loop) {
        if (p < 0) p = -rubber(-p);
        else if (p > count - 1) p = count - 1 + rubber(p - (count - 1));
      }
      s.p = p;
      paint();
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.moved) {
        // A tap above or below the lens turns that row to the middle.
        const r = el.getBoundingClientRect();
        const r0 = opts.current.itemHeight / (2 * Math.tan((STEP / 2) * (Math.PI / 180)));
        const off = (Math.asin(Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / r0))) * 180) / Math.PI / STEP;
        const rows = Math.round(off);
        if (rows) settleTo(clampTarget(Math.round(s.p) + rows), 0.16);
        else settleTo(clampTarget(Math.round(s.p)), 0.12);
        return;
      }
      const first = d.samples[0], last = d.samples[d.samples.length - 1];
      const fresh = e.timeStamp - last.t < 80 && last.t > first.t;
      const velocity = fresh ? -((last.y - first.y) / (last.t - first.t)) * (1000 / H()) : 0; // rows per second
      const { count, loop } = opts.current;
      const outside = !loop && (s.p < 0 || s.p > count - 1);
      const projected = outside ? s.p : s.p + velocity * 0.3;
      const target = clampTarget(Math.round(projected));
      settleTo(target, outside ? 0.38 : Math.abs(target - s.p) < 0.75 ? 0.12 : 0.3, outside);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      s.touch = false;
      const px = e.deltaMode === 1 ? e.deltaY * H() : e.deltaMode === 2 ? e.deltaY * H() * 5 : e.deltaY;
      // A mouse wheel notch is one row; a trackpad turns the wheel freely and settles once it goes quiet.
      if (Math.abs(px) >= 50 && Number.isInteger(e.deltaY)) {
        nudge(Math.sign(px));
        return;
      }
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      s.settling = false;
      const { count, loop } = opts.current;
      let p = s.p + px / H();
      if (!loop) p = Math.max(-0.35, Math.min(count - 1 + 0.35, p));
      s.p = p;
      paint();
      if (quiet) clearTimeout(quiet);
      quiet = setTimeout(() => settleTo(clampTarget(Math.round(s.p)), 0.14), 120);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      if (quiet) clearTimeout(quiet);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Options changed (a month with fewer days): relabel every face.
  const signature = `${options.count}|${options.loop}`;
  React.useEffect(() => {
    paint(true);
  }, [signature, paint]);

  const attachColumn = React.useCallback((el: HTMLDivElement | null) => { column.current = el; }, []);
  const attachDrum = React.useCallback((el: HTMLDivElement | null) => { drum.current = el; }, []);
  const attachLens = React.useCallback((el: HTMLDivElement | null) => { lens.current = el; }, []);
  const attachFace = React.useCallback((k: number, el: HTMLElement | null) => { faces.current[k] = el; }, []);
  const attachLensFace = React.useCallback((k: number, el: HTMLElement | null) => { lensFaces.current[k] = el; }, []);

  return { column, drum, lens, faces, lensFaces, attachColumn, attachDrum, attachLens, attachFace, attachLensFace, radius, turnTo, nudge, repaint: () => paint(true), resting: () => sim.current.rested, moving: () => sim.current.settling };
}

/* --- Internal helper: wheel-picker --- */
type WheelValue = string | number;
type WheelOption<T extends WheelValue = WheelValue> = T | { value: T; label?: string; disabled?: boolean };

interface WheelPickerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Row height in px; the drum's radius follows from it. */
  itemHeight?: number;
  /** Ticks on phones that can vibrate, one per row. */
  haptics?: boolean;
  children: React.ReactNode;
}

interface WheelProps<T extends WheelValue = WheelValue> {
  options: readonly WheelOption<T>[];
  value?: NoInfer<T>;
  defaultValue?: NoInfer<T>;
  onValueChange?: (value: NoInfer<T>) => void;
  /** Turn past the end back to the start, like minutes. */
  loop?: boolean;
  /** What the wheel sets, for screen readers: "Hours". */
  label: string;
  /** Fixed beside the lens: "min", or a function for "1 hour" / "2 hours". */
  unit?: string | ((value: NoInfer<T>) => string);
  /** Where the options sit in their column. */
  align?: 'start' | 'center' | 'end';
  className?: string;
  style?: React.CSSProperties;
}

const Ctx = React.createContext({ itemHeight: 36, haptics: true });
const PERSPECTIVE = 1000;

const valueOf = <T extends WheelValue>(o: WheelOption<T>) => (typeof o === 'object' ? o.value : o);
const labelOf = <T extends WheelValue>(o: WheelOption<T>) => (typeof o === 'object' ? (o.label ?? String(o.value)) : String(o));
const offOf = <T extends WheelValue>(o: WheelOption<T>) => typeof o === 'object' && Boolean(o.disabled);

function WheelPicker({ itemHeight = 36, haptics = true, className = '', style, children, ...props }: WheelPickerProps) {
  const H = Math.max(28, Math.min(56, itemHeight));
  const radius = H / (2 * Math.tan((STEP / 2) * (Math.PI / 180)));
  const ctx = React.useMemo(() => ({ itemHeight: H, haptics }), [H, haptics]);
  return (
    <Ctx.Provider value={ctx}>
      <div role="group" className={`relative flex w-full select-none justify-center px-2 ${className}`} style={{ height: Math.round(radius * 2), ...style }} {...props}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-[11px] bg-muted" style={{ height: H }} />
        {children}
      </div>
    </Ctx.Provider>
  );
}

function Wheel<T extends WheelValue = WheelValue>({
  options,
  value,
  defaultValue,
  onValueChange,
  loop = false,
  label,
  unit,
  align = 'center',
  className = '',
  style,
}: WheelProps<T>) {
  const { itemHeight: H, haptics } = React.useContext(Ctx);
  const reduced = useInteractionReducedMotion();
  const count = options.length;
  const indexOf = (v: T | undefined) => Math.max(0, options.findIndex((o) => valueOf(o) === v));
  const [own, setOwn] = React.useState<T | undefined>(defaultValue ?? (count ? valueOf(options[0]) : undefined));
  const current = value !== undefined ? value : own;
  const index = indexOf(current);

  const optionsRef = React.useRef(options);
  const report = React.useRef(onValueChange);
  React.useLayoutEffect(() => {
    optionsRef.current = options;
    report.current = onValueChange;
  });
  const controlled = value !== undefined;
  const committed = React.useRef(index);

  const drum = useWheelDrum(index, {
    count,
    loop,
    itemHeight: H,
    reduced,
    haptics,
    label: (i) => labelOf(optionsRef.current[i]),
    disabled: (i) => offOf(optionsRef.current[i]),
    onRest: (i) => {
      if (i === committed.current) return;
      committed.current = i;
      const next = valueOf(optionsRef.current[i]);
      if (!controlled) setOwn(next);
      report.current?.(next);
    },
  });

  // The value changed from outside (another wheel clamped it, or the app set it): turn to it.
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (index === committed.current) return;
    committed.current = index;
    drum.turnTo(index, !reduced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Labels or disabled options changed: relabel the faces in place.
  const labels = options.map((o) => `${labelOf(o)}${offOf(o) ? '·' : ''}`).join('|');
  React.useEffect(() => { drum.repaint(); }, [labels]); // eslint-disable-line react-hooks/exhaustive-deps

  // Faces are labelled once here; the drum relabels them directly as it turns.
  const [faceText] = React.useState(() =>
    Array.from({ length: SLOTS }, (_, k) => {
      const i = k + SLOTS * Math.round((index - k) / SLOTS);
      const real = loop ? ((i % count) + count) % count : i;
      return count && (loop || (i >= 0 && i < count)) ? labelOf(options[real]) : '';
    }),
  );

  const unitOf = (v: T) => (typeof unit === 'function' ? unit(v) : (unit ?? ''));
  const unitText = current !== undefined && unit ? unitOf(current) : '';
  const widest = unit ? options.map((o) => unitOf(valueOf(o))).reduce((a, b) => (b.length > a.length ? b : a), '') : '';

  const onKeyDown = (e: React.KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
    if (e.key in moves) {
      e.preventDefault();
      drum.nudge(moves[e.key]);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const to = e.key === 'Home' ? 0 : count - 1;
      drum.turnTo(to, !reduced);
    }
  };

  const justify = align === 'start' ? 'justify-start' : align === 'end' ? 'justify-end' : 'justify-center';
  const faceClass = `absolute inset-x-0 flex items-center whitespace-nowrap px-2.5 tabular-nums [backface-visibility:hidden] data-[off]:opacity-35 ${justify}`;
  const face = (k: number) => ({ top: -H / 2, height: H, transform: `rotateX(${-k * STEP}deg) translateZ(${drum.radius}px)` });
  const edge = `calc(50% - ${H / 2}px)`, edge2 = `calc(50% + ${H / 2}px)`;
  // The drum fades toward its rim and leaves a hole where the lens copy sits.
  const mask = `linear-gradient(to bottom, transparent 8%, #000 36%, #000 ${edge}, transparent ${edge}, transparent ${edge2}, #000 ${edge2}, #000 64%, transparent 92%)`;
  // The first frame's rotation; after that the drum writes its own transform, so React must never touch it.
  const [current3d] = React.useState(() => ({ transformStyle: 'preserve-3d' as const, transform: `translateZ(${-drum.radius}px) rotateX(${index * STEP}deg)` }));

  return (
    <div
      ref={(el) => drum.attachColumn(el)}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={index}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, count - 1)}
      aria-valuetext={`${count ? labelOf(options[index]) : ''}${unitText ? ` ${unitText}` : ''}`}
      onKeyDown={onKeyDown}
      className={`group relative flex h-full min-w-0 flex-1 cursor-grab touch-none items-center outline-none active:cursor-grabbing ${className}`}
      style={style}
    >
      <div className="relative h-full min-w-0 flex-1 tracking-[-0.01em]" style={{ fontSize: Math.round(H * 0.56) }}>
        <div aria-hidden="true" className="absolute inset-0 text-muted-foreground" style={{ perspective: PERSPECTIVE, maskImage: mask, WebkitMaskImage: mask }}>
          <div ref={(el) => drum.attachDrum(el)} className="absolute inset-x-0 top-1/2 h-0 will-change-transform" style={current3d}>
            {faceText.map((t, k) => (
              <span key={k} ref={(el) => drum.attachFace(k, el)} className={faceClass} style={face(k)}>{t}</span>
            ))}
          </div>
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden rounded-[11px] text-foreground group-focus-visible:ring-2 group-focus-visible:ring-ring/50"
          style={{ height: H, perspective: PERSPECTIVE }}
        >
          <div ref={(el) => drum.attachLens(el)} className="absolute inset-x-0 top-1/2 h-0 will-change-transform" style={current3d}>
            {faceText.map((t, k) => (
              <span key={k} ref={(el) => drum.attachLensFace(k, el)} className={faceClass} style={face(k)}>{t}</span>
            ))}
          </div>
        </div>
      </div>
      {unit && (
        <span aria-hidden="true" className="relative grid shrink-0 pr-2.5 text-[14px] font-medium text-foreground">
          <span className="invisible col-start-1 row-start-1 whitespace-nowrap">{widest}</span>
          <span className="col-start-1 row-start-1 whitespace-nowrap"><TextMorph animateWidth={false}>{unitText}</TextMorph></span>
        </span>
      )}
    </div>
  );
}

export interface TimePickerProps {
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  hour12?: boolean;
  minuteStep?: number;
  min?: string;
  max?: string;
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  name?: string;
  id?: string;
  className?: string;
}

const MINUTES = 24 * 60;
const pad = (n: number) => String(n).padStart(2, "0");
const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};
const timeOf = (minutes: number) => {
  const wrapped = ((minutes % MINUTES) + MINUTES) % MINUTES;
  return `${pad(Math.floor(wrapped / 60))}:${pad(wrapped % 60)}`;
};

export function parseTime(input: string): string | null {
  const text = input.trim().toLowerCase().replace(/\s+/g, "").replace(".", ":");
  const match = text.match(/^(\d{1,2})(?::?(\d{2}))?(am|pm|a|p)?$/);
  if (!match) return null;
  let h = Number(match[1]);
  const m = Number(match[2] ?? 0);
  const period = match[3];
  if (m > 59) return null;
  if (period) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (period.startsWith("p") ? 12 : 0);
  } else if (h > 23) return null;
  return `${pad(h)}:${pad(m)}`;
}

function snapTime(time: string, step: number) {
  return timeOf(Math.round(minutesOf(time) / step) * step);
}

function clampTime(time: string, min?: string, max?: string) {
  const value = minutesOf(time);
  if (min && value < minutesOf(min)) return min;
  if (max && value > minutesOf(max)) return max;
  return time;
}

function formatTime(time: string, hour12: boolean) {
  const [h, m] = time.split(":").map(Number);
  if (!hour12) return `${pad(h)}:${pad(m)}`;
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-3.5">
      <circle cx="8" cy="8" r="5.75" stroke="currentColor" strokeWidth="1.35" />
      <path d="M8 4.75V8l2.25 1.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TimePicker({
  value,
  defaultValue = null,
  onValueChange,
  hour12 = false,
  minuteStep = 5,
  min,
  max,
  label,
  hint,
  error,
  placeholder = "Choose a time",
  disabled,
  name,
  id,
  className = "",
}: TimePickerProps) {
  const reduced = useInteractionReducedMotion();
  const ids = useFieldIds(id);
  const [own, setOwn] = React.useState<string | null>(defaultValue);
  const current = value !== undefined ? value : own;
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [badInput, setBadInput] = React.useState(false);
  const anchor = React.useRef<HTMLDivElement>(null);
  const surface = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const shakeRef = useShake<HTMLDivElement>(badInput);
  const { mounted, shown } = usePresence(open, 180);
  const place = useFloating({ open: mounted, anchor, floating: surface, side: "bottom", align: "start", offset: 6 });
  const [vars, setVars] = React.useState<React.CSSProperties>({});
  const step = Math.max(1, Math.min(60, Math.round(minuteStep)));
  const selected = snapTime(parseTime(current ?? "") ?? "09:00", step);
  const selectedHour = Number(selected.slice(0, 2));
  const selectedMinute = Number(selected.slice(3));
  const hourOptions = React.useMemo(() => Array.from({ length: hour12 ? 12 : 24 }, (_, i) => (hour12 ? i + 1 : i)), [hour12]);
  const minuteOptions = React.useMemo(() => Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step).filter((n) => n < 60), [step]);
  const periodOptions = React.useMemo(() => ["AM", "PM"] as const, []);
  const shownText = current ? formatTime(current, hour12) : placeholder;

  React.useLayoutEffect(() => {
    if (mounted) setVars(themeVars(anchor.current));
  }, [mounted]);

  React.useEffect(() => {
    if (!open) return;
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  }, [open]);

  const commit = (next: string | null) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };

  const close = (refocus: boolean) => {
    setOpen(false);
    setBadInput(false);
    if (refocus) trigger.current?.focus({ preventScroll: true });
  };
  useDismiss(open, (reason) => close(reason === "escape"), [anchor, surface]);

  const openPanel = () => {
    setDraft(current ?? "");
    setBadInput(false);
    setOpen(true);
  };

  const change = (next: string) => {
    const snapped = clampTime(snapTime(next, step), min, max);
    commit(snapped);
    setDraft(snapped);
    setBadInput(false);
  };

  const settle = (closeAfter: boolean) => {
    if (!draft.trim()) {
      commit(null);
      if (closeAfter) close(true);
      return true;
    }
    const parsed = parseTime(draft);
    const next = parsed ? snapTime(parsed, step) : null;
    if (!next || (min && minutesOf(next) < minutesOf(min)) || (max && minutesOf(next) > minutesOf(max))) {
      setBadInput(true);
      return false;
    }
    commit(next);
    setDraft(next);
    setBadInput(false);
    if (closeAfter) close(true);
    return true;
  };

  const changeHour = (hour: number) => {
    const nextHour = hour12 ? (hour % 12) + (selectedHour >= 12 ? 12 : 0) : hour;
    change(`${pad(nextHour)}:${pad(selectedMinute)}`);
  };
  const changePeriod = (period: "AM" | "PM") => {
    const nextHour = (selectedHour % 12) + (period === "PM" ? 12 : 0);
    change(`${pad(nextHour)}:${pad(selectedMinute)}`);
  };

  const describedBy = [hint && !error ? ids.hint : null, error ? ids.error : null].filter(Boolean).join(" ") || undefined;

  return (
    <Field id={ids.id} label={label} hint={hint} error={error} className={className}>
      <div ref={anchor}>
        <button
          ref={trigger}
          id={ids.id}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-describedby={describedBy}
          onClick={() => (open ? close(false) : openPanel())}
          className={`${fieldSurface({ invalid: !!error, disabled })} h-9 cursor-pointer gap-2.5 px-3 text-left text-[16px] sm:text-[13.5px] ${INTERACTION_FOCUS}`}
        >
          <span className="flex shrink-0 text-muted-foreground"><ClockIcon /></span>
          {/* The hours and minutes roll the way the time moved, like a clock; AM and PM morph. */}
          <span className={`flex min-w-0 flex-1 items-baseline truncate tabular-nums ${current ? "text-foreground" : "text-muted-foreground/70"}`}>
            {current ? (
              <>
                <span className="sr-only">{shownText}</span>
                <span aria-hidden="true" className="inline-flex items-baseline">
                  <NumberRoll value={hour12 ? Number(current.slice(0, 2)) % 12 || 12 : Number(current.slice(0, 2))} format={{ minimumIntegerDigits: hour12 ? 1 : 2 }} />
                  <span className="px-px">:</span>
                  <NumberRoll value={Number(current.slice(3, 5))} format={{ minimumIntegerDigits: 2 }} />
                  {hour12 && (
                    <span className="pl-1">
                      <TextMorph>{Number(current.slice(0, 2)) < 12 ? "AM" : "PM"}</TextMorph>
                    </span>
                  )}
                </span>
              </>
            ) : (
              <TextMorph animateWidth={false}>{shownText}</TextMorph>
            )}
          </span>
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-300" style={{ transform: open ? "rotate(180deg)" : "none" }}>
            <path d="m4.5 6 3.5 3 3.5-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {name && <input type="hidden" name={name} value={current ?? ""} />}
      {mounted &&
        createPortal(
          <div
            ref={surface}
            role="dialog"
            aria-label="Choose a time"
            data-theme={anchor.current?.closest?.("[data-theme]")?.getAttribute("data-theme") ?? undefined}
            className="mova-ui-surface fixed left-0 top-0 z-[55] w-[284px] max-w-[calc(100vw-16px)] rounded-[18px] bg-popover p-3 text-popover-foreground shadow-[0_0_0_1px_var(--border)]"
            style={{ ...vars, left: place.x, top: place.y, transformOrigin: place.origin, ...enterStyle(shown, place.side, reduced) }}
          >
            <div ref={shakeRef} className="flex h-8 items-center rounded-full bg-background shadow-[inset_0_0_0_1px_var(--border)] focus-within:shadow-[inset_0_0_0_1px_var(--ring),0_0_0_3px_color-mix(in_oklab,var(--ring)_16%,transparent)]">
              <input
                ref={input}
                value={draft}
                placeholder={hour12 ? "9:30 am" : "09:30"}
                inputMode="numeric"
                aria-label="Type a time"
                aria-invalid={badInput || undefined}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setBadInput(false);
                }}
                onBlur={(e) => {
                  if (e.relatedTarget && !surface.current?.contains(e.relatedTarget as Node)) settle(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    settle(true);
                  }
                }}
                className="h-full min-w-0 flex-1 bg-transparent px-3 text-[13px] tabular-nums outline-none placeholder:text-muted-foreground/60"
              />
              <span className="pr-3 font-mono text-[10.5px] uppercase text-muted-foreground">{hour12 ? "12 hr" : "24 hr"}</span>
            </div>
            <div className="grid" style={{ gridTemplateRows: badInput ? "1fr" : "0fr", transition: reduced ? "none" : `grid-template-rows 280ms ${EASE_OUT}` }}>
              <p className="min-h-0 overflow-hidden pt-1.5 text-[11.5px] text-red-600 dark:text-red-400">
                Enter a valid time{min || max ? ` ${min ? `from ${formatTime(min, hour12)}` : ""}${min && max ? " " : ""}${max ? `to ${formatTime(max, hour12)}` : ""}` : ""}.
              </p>
            </div>

            <div className="mt-2 border-y border-border py-1">
              <WheelPicker itemHeight={32} aria-label="Time wheels" className="px-0">
                <Wheel options={hourOptions} value={hour12 ? selectedHour % 12 || 12 : selectedHour} onValueChange={changeHour} label="Hours" />
                <span aria-hidden="true" className="flex items-center pb-1 text-[18px] text-muted-foreground">:</span>
                <Wheel options={minuteOptions} value={selectedMinute} onValueChange={(minute) => change(`${pad(selectedHour)}:${pad(minute)}`)} label="Minutes" loop />
                {hour12 && <Wheel options={periodOptions} value={selectedHour < 12 ? "AM" : "PM"} onValueChange={changePeriod} label="AM or PM" />}
              </WheelPicker>
            </div>

            <div className="mt-2 flex items-center justify-between gap-1">
              <div className="flex">
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    change(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
                  }}
                  className={`h-7 rounded-full px-2.5 text-[12px] font-medium text-foreground cursor-pointer hover:bg-accent ${INTERACTION_PRESS} ${INTERACTION_FOCUS}`}
                >
                  Now
                </button>
                {current && (
                  <button
                    type="button"
                    onClick={() => {
                      commit(null);
                      setDraft("");
                      close(true);
                    }}
                    className={`h-7 rounded-full px-2.5 text-[12px] text-muted-foreground cursor-pointer hover:bg-accent hover:text-foreground ${INTERACTION_PRESS} ${INTERACTION_FOCUS}`}
                  >
                    Clear
                  </button>
                )}
              </div>
              <button type="button" onClick={() => settle(true)} className={`h-7 rounded-full bg-primary px-3 text-[12px] font-medium text-primary-foreground cursor-pointer ${INTERACTION_PRESS} ${INTERACTION_FOCUS}`}>
                Done
              </button>
            </div>
          </div>,
          document.body,
        )}
    </Field>
  );
}

export default TimePicker;
