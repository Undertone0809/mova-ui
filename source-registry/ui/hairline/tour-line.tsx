"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/tour-line).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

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
 * TOUR LINE: a product tour drawn with one hairline frame
 *
 *   open      the frame draws itself round the first thing you're
 *             shown, the rest of the page dims a little, and the
 *             step card settles beside it
 *   next      the same frame glides and reshapes itself onto the next
 *             element on springs, corners and all, the dimmed window
 *             cut from it every frame and the card riding along
 *   close     the frame unwinds to nothing and the page comes back
 *
 * Non-blocking: the page stays usable, so people can try the thing
 * they're being shown. Esc closes, ← → step. Targets are CSS
 * selectors or elements; the frame follows them on scroll and
 * resize.
 * ───────────────────────────────────────────────────────── */

export interface TourStep {
  /** A CSS selector, or a function returning the element. */
  target: string | (() => Element | null);
  title: string;
  body?: React.ReactNode;
}

export interface TourLineProps {
  steps: TourStep[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  step?: number;
  defaultStep?: number;
  onStepChange?: (step: number) => void;
  /** The thread's colour: any CSS colour. Defaults to --primary. */
  color?: string;
  /** The last step's button. */
  doneLabel?: string;
}

type Rect = { x: number; y: number; w: number; h: number; r: number };

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-popover";
const PAD = 6;
const CARD_W = 300;
const GAP = 14;

interface Engine {
  rect: Rect | null;
  frame: number;
  moving: boolean;
  springs: { x: Spring; y: Spring; w: Spring; h: Spring; r: Spring } | null;
}

/** The frame's five springs, made once; a little under critical so it settles with the smallest give. */
function springsFor(e: Engine, paint: () => void) {
  if (!e.springs) {
    const make = () => createSpring(0, { stiffness: 190, damping: 24 }, paint, 0.05);
    e.springs = { x: make(), y: make(), w: make(), h: make(), r: make() };
  }
  return e.springs;
}

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);
const subscribeNothing = () => () => {};
const useMounted = () => React.useSyncExternalStore(subscribeNothing, () => true, () => false);

const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function resolve(target: TourStep["target"]) {
  if (typeof target === "function") return target();
  return document.querySelector(target);
}

function rectOf(el: Element | null): Rect | null {
  if (!el) return null;
  const b = el.getBoundingClientRect();
  const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  return { x: b.left - PAD, y: b.top - PAD, w: b.width + PAD * 2, h: b.height + PAD * 2, r: Math.min(radius + PAD, (b.height + PAD * 2) / 2, 24) };
}

/** A rounded rect as one closed path, from the top-left corner's end. */
const outline = (r: Rect) => {
  const k = Math.max(0, Math.min(r.r, r.w / 2, r.h / 2));
  return `M ${r.x + k} ${r.y} H ${r.x + r.w - k} A ${k} ${k} 0 0 1 ${r.x + r.w} ${r.y + k} V ${r.y + r.h - k} A ${k} ${k} 0 0 1 ${r.x + r.w - k} ${r.y + r.h} H ${r.x + k} A ${k} ${k} 0 0 1 ${r.x} ${r.y + r.h - k} V ${r.y + k} A ${k} ${k} 0 0 1 ${r.x + k} ${r.y} Z`;
};

export function TourLine({
  steps,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  step: stepProp,
  defaultStep = 0,
  onStepChange,
  color = "var(--primary)",
  doneLabel = "Done",
}: TourLineProps) {
  const reduced = useReducedMotion();
  const mounted = useMounted();
  const [ownOpen, setOwnOpen] = React.useState(defaultOpen);
  const [ownStep, setOwnStep] = React.useState(defaultStep);
  const open = openProp ?? ownOpen;
  const index = Math.max(0, Math.min(steps.length - 1, stepProp ?? ownStep));
  const step = steps[index];
  const titleId = React.useId();

  const [shown, setShown] = React.useState(false); // the layer stays while the thread unwinds on close
  const [card, setCard] = React.useState<{ x: number; y: number; above: boolean } | null>(null);
  const threadRef = React.useRef<SVGPathElement>(null);
  const dimRef = React.useRef<SVGPathElement>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const now = React.useRef<Engine>({ rect: null, frame: 0, moving: false, springs: null });

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };
  const goTo = (next: number) => {
    if (next < 0 || next >= steps.length) return;
    if (stepProp === undefined) setOwnStep(next);
    onStepChange?.(next);
  };

  const place = React.useCallback((r: Rect) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(CARD_W, vw - 24);
    const height = cardRef.current?.offsetHeight ?? 150;
    const above = r.y + r.h + GAP + height > vh - 12 && r.y - GAP - height > 12;
    const x = Math.max(12, Math.min(r.x, vw - width - 12));
    const y = above ? r.y - GAP - height : Math.min(r.y + r.h + GAP, vh - height - 12);
    setCard((c) => (c && c.x === x && c.y === y && c.above === above ? c : { x, y, above }));
  }, []);

  // Draw the thread at rest round one rect, and the dimmed window.
  const rest = React.useCallback((r: Rect) => {
    const thread = threadRef.current;
    const dim = dimRef.current;
    const svg = svgRef.current;
    if (svg) svg.setAttribute("viewBox", `0 0 ${window.innerWidth} ${window.innerHeight}`);
    if (thread) {
      thread.setAttribute("d", outline(r));
      thread.style.strokeDasharray = "none";
    }
    if (dim) dim.setAttribute("d", `M 0 0 H ${window.innerWidth} V ${window.innerHeight} H 0 Z ${outline(r)}`);
  }, []);

  // One frame of the glide: the frame and the dimmed window at the springs' rect; at rest it hands back to `rest`.
  const paintFrame = React.useCallback(() => {
    const e = now.current;
    const sp = e.springs;
    if (!sp) return;
    const r = { x: sp.x.get(), y: sp.y.get(), w: Math.max(4, sp.w.get()), h: Math.max(4, sp.h.get()), r: Math.max(0, sp.r.get()) };
    const thread = threadRef.current;
    const dim = dimRef.current;
    if (thread) {
      thread.setAttribute("d", outline(r));
      thread.style.strokeDasharray = "none";
    }
    if (dim) {
      dim.setAttribute("d", `M 0 0 H ${window.innerWidth} V ${window.innerHeight} H 0 Z ${outline(r)}`);
      dim.style.opacity = "1";
    }
    const still = [sp.x, sp.y, sp.w, sp.h, sp.r].every((s) => s.getVelocity() === 0 && s.get() === s.getTarget());
    if (still && e.moving && e.rect) {
      e.moving = false;
      rest(e.rect);
    }
  }, [rest]);

  // Open, step and close: one animation each, written straight to the SVG.
  React.useEffect(() => {
    if (!open) return;
    const e = now.current;
    const el = step ? resolve(step.target) : null;
    if (!el) return;
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      const to = rectOf(el);
      if (!to) return;
      const from = e.rect;
      setShown(true);
      place(to);
      cancelAnimationFrame(e.frame);
      const thread = threadRef.current;
      const dim = dimRef.current;
      if (!thread || !dim || reduced) {
        e.rect = to;
        rest(to);
        return;
      }
      svgRef.current?.setAttribute("viewBox", `0 0 ${window.innerWidth} ${window.innerHeight}`);
      if (from) {
        // Next: the same frame glides and reshapes itself onto the new target on springs, the dimmed window with it.
        const sp = springsFor(e, paintFrame);
        e.moving = true;
        sp.x.set(to.x);
        sp.y.set(to.y);
        sp.w.set(to.w);
        sp.h.set(to.h);
        sp.r.set(to.r);
        e.rect = to;
        return;
      }
      // Open: the frame draws itself round the first target while the page dims.
      const sp = springsFor(e, paintFrame);
      [sp.x, sp.y, sp.w, sp.h, sp.r].forEach((s, i) => s.jump([to.x, to.y, to.w, to.h, to.r][i]));
      thread.setAttribute("d", outline(to));
      const total = thread.getTotalLength();
      // Set the dash before the first frame paints, or the whole outline flashes for a frame.
      thread.style.strokeDasharray = `0.01 ${total + 20}`;
      dim.style.opacity = "0";
      e.moving = true;
      const start = performance.now();
      const tick = (t: number) => {
        const k = inOut(Math.min(1, (t - start) / 620));
        thread.style.strokeDasharray = `${Math.max(0.01, total * k)} ${total + 20}`;
        dim.style.opacity = String(k);
        if (k < 1) e.frame = requestAnimationFrame(tick);
        else {
          e.moving = false;
          e.rect = to;
          rest(to);
        }
      };
      e.frame = requestAnimationFrame(tick);
    };
    // Bring the target into view first, then draw.
    const b = el.getBoundingClientRect();
    const inView = b.top >= 0 && b.bottom <= window.innerHeight && b.left >= 0 && b.right <= window.innerWidth;
    if (inView) run();
    else {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: reduced ? "auto" : "smooth" });
      const timer = window.setTimeout(run, reduced ? 0 : 420);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }
    return () => {
      cancelled = true;
    };
  }, [open, step, reduced, place, rest, paintFrame]);

  // Close: the thread unwinds to nothing, then the layer goes.
  React.useEffect(() => {
    if (open || !shown) return;
    const e = now.current;
    const thread = threadRef.current;
    const dim = dimRef.current;
    cancelAnimationFrame(e.frame);
    if (e.springs) Object.values(e.springs).forEach((sp) => sp.stop());
    e.moving = false;
    if (!thread || !dim || reduced || !e.rect) {
      e.rect = null;
      const t = window.setTimeout(() => setShown(false), 0);
      return () => window.clearTimeout(t);
    }
    const total = thread.getTotalLength();
    const start = performance.now();
    const tick = (t: number) => {
      const k = inOut(Math.min(1, (t - start) / 420));
      thread.style.strokeDasharray = `0 ${total * k} ${Math.max(0.01, total * (1 - k))} ${total + 20}`;
      dim.style.opacity = String(1 - k);
      if (k < 1) e.frame = requestAnimationFrame(tick);
      else {
        e.rect = null;
        setShown(false);
      }
    };
    e.frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(e.frame);
  }, [open, shown, reduced]);

  // Follow the target on scroll and resize.
  React.useEffect(() => {
    if (!open) return;
    const follow = () => {
      const e = now.current;
      if (e.moving || !step) return;
      const r = rectOf(resolve(step.target));
      if (!r) return;
      e.rect = r;
      rest(r);
      place(r);
    };
    window.addEventListener("scroll", follow, { passive: true, capture: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, { capture: true });
      window.removeEventListener("resize", follow);
    };
  }, [open, step, rest, place]);

  // Keyboard: Esc closes, arrows step. Focus goes to the card when the tour opens.
  React.useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      else if (e.key === "ArrowRight") goTo(index + 1);
      else if (e.key === "ArrowLeft") goTo(index - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  // Focus moves to the card once, when the tour opens and the card has its place.
  const focusPending = React.useRef(false);
  React.useEffect(() => {
    if (open) focusPending.current = true;
  }, [open]);
  React.useEffect(() => {
    if (!open || !card || !focusPending.current) return;
    focusPending.current = false;
    cardRef.current?.focus({ preventScroll: true });
  }, [open, card]);

  React.useEffect(() => {
    const e = now.current;
    return () => {
      cancelAnimationFrame(e.frame);
      if (e.springs) Object.values(e.springs).forEach((sp) => sp.stop());
      e.springs = null;
    };
  }, []);

  if (!mounted || (!open && !shown)) return null;
  const last = index === steps.length - 1;
  const dimFill = `color-mix(in oklab, black ${26}%, transparent)`;

  const anchorThemeStyle = React.useMemo<React.CSSProperties>(() => {
    if (typeof window === "undefined" || !step?.target) return {};
    const el = typeof step.target === "string" ? document.querySelector(step.target) : step.target();
    if (!el) return {};
    const cs = getComputedStyle(el);
    const out: Record<string, string> = {};
    for (const key of [
      "--background", "--foreground", "--card", "--card-foreground",
      "--popover", "--popover-foreground", "--primary", "--primary-foreground",
      "--muted", "--muted-foreground", "--accent", "--accent-foreground",
      "--border", "--ring",
      "--color-background", "--color-foreground", "--color-card", "--color-card-foreground",
      "--color-popover", "--color-popover-foreground", "--color-primary", "--color-primary-foreground",
      "--color-muted", "--color-muted-foreground", "--color-accent", "--color-accent-foreground",
      "--color-border", "--color-ring",
    ]) {
      const val = cs.getPropertyValue(key);
      if (val) out[key] = val;
    }
    return out as React.CSSProperties;
  }, [step, open]);
  const anchorThemeMode = React.useMemo(() => {
    if (typeof document === "undefined" || !step?.target) return undefined;
    const el = typeof step.target === "string" ? document.querySelector(step.target) : step.target();
    return el?.closest?.("[data-theme]")?.getAttribute("data-theme") ?? undefined;
  }, [step, open]);

  return createPortal(
    <div
      className={anchorThemeMode === "dark" ? "mova-hl-theme dark pointer-events-none fixed inset-0 z-[90]" : anchorThemeMode === "light" ? "mova-hl-theme pointer-events-none fixed inset-0 z-[90]" : "pointer-events-none fixed inset-0 z-[90]"}
      data-theme={anchorThemeMode}
      style={anchorThemeStyle}
    >
      <svg ref={svgRef} aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
        <path ref={dimRef} fillRule="evenodd" style={{ fill: dimFill, opacity: 0 }} />
        <path ref={threadRef} fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {step && (
        <div
          ref={cardRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          tabIndex={-1}
          className="pointer-events-auto absolute left-0 top-0 rounded-[16px] bg-popover p-4 text-popover-foreground shadow-[0_0_0_1px_var(--border)] outline-none"
          style={{
            width: `min(${CARD_W}px, calc(100vw - 24px))`,
            transform: card ? `translate3d(${card.x}px, ${card.y}px, 0)` : "translate3d(-9999px,0,0)",
            opacity: open && card ? 1 : 0,
            transition: reduced ? "none" : `transform 620ms ${EASE}, opacity 260ms ${EASE}`,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11.5px] font-medium tabular-nums" style={{ color }}>
              <TextMorph>{`Step ${index + 1} of ${steps.length}`}</TextMorph>
            </p>
            <button
              type="button"
              aria-label="Close tour"
              onClick={() => setOpen(false)}
              className={`-m-1 flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground ${FOCUS}`}
            >
              <X className="size-3.5" />
            </button>
          </div>
          <h2 id={titleId} className="mt-1 text-[15px] font-medium tracking-[-0.01em] text-foreground">
            <TextMorph>{step.title}</TextMorph>
          </h2>
          {step.body && (
            <div key={index} className="mt-1 text-[13px] leading-[1.5] text-muted-foreground motion-safe:animate-[ui-fade-in_320ms_ease-out_80ms_backwards]">
              {step.body}
            </div>
          )}
          <div className="mt-3.5 flex items-center justify-between gap-2">
            <div className="flex gap-1" aria-hidden="true">
              {steps.map((_, i) => (
                <span
                  key={i}
                  className="h-1 rounded-full transition-[width,background-color] duration-500"
                  style={{ width: i === index ? 14 : 4, background: i <= index ? color : "color-mix(in oklab, var(--foreground) 16%, transparent)", transitionTimingFunction: EASE }}
                />
              ))}
            </div>
            <div className="flex gap-1.5">
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => goTo(index - 1)}
                  className={`h-8 cursor-pointer rounded-full px-3 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground ${FOCUS}`}
                >
                  Back
                </button>
              )}
              <button
                type="button"
                onClick={() => (last ? setOpen(false) : goTo(index + 1))}
                className={`h-8 cursor-pointer rounded-full bg-primary px-3.5 text-[12.5px] font-medium text-primary-foreground transition-[scale] duration-200 active:scale-[0.97] ${FOCUS}`}
              >
                <TextMorph>{last ? doneLabel : "Next"}</TextMorph>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
