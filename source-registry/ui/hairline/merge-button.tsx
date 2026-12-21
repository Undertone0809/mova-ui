"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/merge-button).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";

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

const EASE = "cubic-bezier(0.16,1,0.3,1)";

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
      { duration: duration * 0.6, easing: EASE, fill: "forwards" },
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
          el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration, easing: EASE });
      } else {
        el.animate(
          [
            { opacity: 0, filter: "blur(4px)", transform: `translateY(${rise}em)` },
            { opacity: 1, filter: "blur(0px)", transform: "none" },
          ],
          { duration, easing: EASE, delay: Math.min(order++ * 16, 160), fill: "backwards" },
        );
      }
    }
    if (animateWidth && Math.abs(prev.width - box.width) > 0.5) {
      // Hold the words on one line while the box is narrower than them, or "No credits left" would wrap mid-morph.
      root.style.whiteSpace = "nowrap";
      const resize = root.animate([{ width: `${prev.width}px` }, { width: `${box.width}px` }], { duration, easing: EASE });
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

/* --- Internal helper: ui-sounds --- */
/* ─────────────────────────────────────────────────────────
 * UI SOUNDS: small interface sounds, made in code
 *
 * No files and nothing to license: every sound is built from a
 * tone or a burst of noise with the Web Audio API the moment it
 * plays. They're short and quiet, made to sit under an interface,
 * and components only play them when you pass `sound`.
 *
 *   fold     paper creasing: two short crisp bursts
 *   unfold   paper opening: a soft rising sweep
 *   drop     something small landing: a low, soft knock
 *   tick     a light click
 *   pop      a quick bright blip
 *   success  two soft rising notes
 *   error    two low falling notes
 *
 * Browsers only start audio after the visitor has pressed
 * something on the page, so a sound before that stays silent.
 * ───────────────────────────────────────────────────────── */

type UiSound = "fold" | "unfold" | "drop" | "tick" | "pop" | "success" | "error";

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!context) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    context = new Ctx();
  }
  if (context.state === "suspended") void context.resume().catch(() => {});
  return context;
}

function noiseBuffer(ctx: AudioContext) {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

/** A burst of filtered noise. */
function burst(ctx: AudioContext, out: AudioNode, at: number, length: number, { type = "bandpass", from = 2000, to = from, q = 0.9, level = 0.5 }: { type?: BiquadFilterType; from?: number; to?: number; q?: number; level?: number }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), at + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + Math.min(0.012, length / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(filter).connect(gain).connect(out);
  src.start(at, Math.random() * 0.3, length + 0.02);
}

/** A tone that glides from one pitch to another. */
function tone(ctx: AudioContext, out: AudioNode, at: number, length: number, { type = "sine", from, to = from, level = 0.4 }: { type?: OscillatorType; from: number; to?: number; level?: number }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** Plays one sound. `volume` is 0 to 1; the default sits quietly under an interface. */
function playSound(name: UiSound, volume = 0.5) {
  const ctx = audio();
  if (!ctx) return;
  const out = ctx.createGain();
  out.gain.value = Math.max(0, Math.min(1, volume)) * 0.5;
  out.connect(ctx.destination);
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case "fold":
      burst(ctx, out, t, 0.05, { type: "highpass", from: 2600, q: 0.7, level: 0.45 });
      burst(ctx, out, t + 0.07, 0.07, { type: "bandpass", from: 3200, to: 1800, q: 1.2, level: 0.35 });
      break;
    case "unfold":
      burst(ctx, out, t, 0.16, { type: "bandpass", from: 900, to: 2800, q: 0.8, level: 0.3 });
      break;
    case "drop":
      tone(ctx, out, t, 0.12, { from: 180, to: 70, level: 0.55 });
      burst(ctx, out, t, 0.03, { type: "lowpass", from: 1200, q: 0.5, level: 0.2 });
      break;
    case "tick":
      tone(ctx, out, t, 0.025, { type: "triangle", from: 1900, to: 1500, level: 0.25 });
      break;
    case "pop":
      tone(ctx, out, t, 0.06, { from: 620, to: 980, level: 0.3 });
      break;
    case "success":
      tone(ctx, out, t, 0.11, { from: 660, level: 0.22 });
      tone(ctx, out, t + 0.09, 0.16, { from: 990, level: 0.22 });
      break;
    case "error":
      tone(ctx, out, t, 0.12, { type: "triangle", from: 330, level: 0.25 });
      tone(ctx, out, t + 0.1, 0.18, { type: "triangle", from: 247, level: 0.25 });
      break;
  }
  window.setTimeout(() => out.disconnect(), 600);
}

/* ─────────────────────────────────────────────────────────
 * MERGE BUTTON: merge a pull request and see it go in
 *
 *   ready      the button carries a small graph: main along the
 *              bottom, your branch forking off it with its commits
 *   merging    while your onMerge runs, a pulse runs along the
 *              branch, the way checks run
 *   merged     each strategy draws what really happens:
 *                merge   the branch bends down into main and a
 *                        merge commit lands where they meet
 *                squash  the commits slide together into one, and
 *                        that one drops onto main
 *                rebase  each commit lifts off the branch and lands
 *                        on main in turn, the branch fades
 *   conflict   if onMerge throws, the branch dips towards main and
 *              the lines cross with a red mark and a shake; press
 *              again to retry
 *
 * One SVG, moved by a short frame loop that runs only while
 * something changes.
 * ───────────────────────────────────────────────────────── */

export type MergeStrategy = "merge" | "squash" | "rebase";
type Phase = "idle" | "pending" | "done" | "error";

export interface MergeButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children"> {
  /** Your merge call. Throw or reject to show a conflict (or any failure) with the reason in the label. */
  onMerge: () => Promise<unknown> | void;
  strategy?: MergeStrategy;
  /** How many commits to draw on the branch, 1 to 4. */
  commits?: number;
  /** Already merged: shows the merged state, still. */
  merged?: boolean;
  labels?: Partial<Record<Phase, string>>;
  /** A soft click as it lands, off by default. */
  sound?: boolean;
}

const LABELS: Record<MergeStrategy, Record<Phase, string>> = {
  merge: { idle: "Merge pull request", pending: "Merging", done: "Merged", error: "Resolve conflicts" },
  squash: { idle: "Squash and merge", pending: "Squashing", done: "Squashed and merged", error: "Resolve conflicts" },
  rebase: { idle: "Rebase and merge", pending: "Rebasing", done: "Rebased and merged", error: "Resolve conflicts" },
};

// The graph, in its own units (viewBox 92 × 32).
const MAIN_Y = 24;
const BRANCH_Y = 9;
const FORK = 9;
const HEAD = 62;
const JOIN = 78;
const END = 90;

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () => React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t: number) => 1 - (1 - t) ** 3;
const back = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/** Where commit i of n sits on the branch. */
const commitX = (i: number, n: number) => (n === 1 ? HEAD : 30 + ((HEAD - 30) * i) / (n - 1));
/** Where rebased commit i of n lands on main. */
const replayX = (i: number, n: number) => JOIN - 12 * (n - 1 - i) * (n > 3 ? 0.75 : 1);

export function MergeButton({ onMerge, strategy = "merge", commits = 3, merged = false, labels, sound = false, className = "", disabled, ...props }: MergeButtonProps) {
  const reduced = useReducedMotion();
  const n = clamp(Math.round(commits), 1, 4);
  const [phase, setPhase] = React.useState<Phase>(merged ? "done" : "idle");
  const [message, setMessage] = React.useState<string | null>(null);
  const text = { ...LABELS[strategy], ...labels };
  const label = phase === "error" && message ? message : text[phase];

  const svgRef = React.useRef<SVGSVGElement>(null);
  const timeline = React.useRef({ phase: phase as Phase, t0: 0, frame: 0, from: phase as Phase });

  /** Writes the graph for the current phase and time; returns whether it's still moving. */
  const draw = React.useCallback(
    (now: number) => {
      const svg = svgRef.current;
      if (!svg) return false;
      const tl = timeline.current;
      const t = reduced ? 1e6 : now - tl.t0;
      const q = <T extends Element>(sel: string) => svg.querySelector<T>(sel);
      const all = (sel: string) => Array.from(svg.querySelectorAll<SVGElement>(sel));
      const branch = q<SVGPathElement>("[data-branch]")!;
      const bend = q<SVGPathElement>("[data-bend]")!;
      const join = q<SVGGElement>("[data-join]")!;
      const extend = q<SVGPathElement>("[data-extend]")!;
      const pulse = q<SVGPathElement>("[data-pulse]")!;
      const cross = q<SVGGElement>("[data-cross]")!;
      const dots = all("[data-commit]") as SVGGElement[];
      let busy = false;
      const show = (el: SVGElement, o: number) => el.setAttribute("opacity", String(clamp(o, 0, 1)));
      const at = (el: SVGElement, x: number, y: number, s = 1) => el.setAttribute("transform", `translate(${x} ${y}) scale(${s})`);

      // Defaults: the ready graph, brightening back from the dimmed checks if they just ended.
      const lit = tl.from === "pending" && tl.phase !== "pending" ? out(seg(t, 0, 220)) : 1;
      branch.style.strokeDashoffset = "0";
      show(branch, 0.4 + 0.6 * lit);
      show(bend, 0);
      show(join, 0);
      show(extend, 0);
      show(pulse, 0);
      show(cross, 0);
      svg.style.translate = "";
      dots.forEach((d, i) => {
        show(d, 0.7 + 0.3 * lit);
        at(d, commitX(i, n), BRANCH_Y);
      });

      if (tl.phase === "pending") {
        // Checks running: the branch dims, a bright dash travels it from the fork, and each commit lights as it passes.
        busy = true;
        const ease = reduced ? 1 : out(seg(now - tl.t0, 0, 240));
        show(branch, 1 - 0.6 * ease);
        const k = ((now - tl.t0) % 1300) / 1300;
        const p = -0.16 + 1.3 * k;
        show(pulse, ease * (1 - seg(k, 0.85, 1)));
        pulse.style.strokeDashoffset = String(-p);
        const total = branch.getTotalLength();
        const curve = total - (HEAD - FORK - 17);
        dots.forEach((d, i) => {
          const pos = (curve + commitX(i, n) - FORK - 17) / total;
          show(d, 1 - ease * (p + 0.12 >= pos ? 0.1 : 0.5));
        });
      } else if (tl.phase === "error") {
        // The branch dips towards main, the lines cross, a red mark, a shake.
        const dip = out(seg(t, 0, 260)) * (1 - 0.6 * out(seg(t, 260, 520)));
        show(bend, dip);
        bend.style.strokeDashoffset = String(1 - dip * 0.55);
        show(cross, back(seg(t, 160, 420)));
        at(cross, JOIN - 6, (BRANCH_Y + MAIN_Y) / 2 + 1, Math.max(0.01, back(seg(t, 160, 420))));
        const shake = seg(t, 160, 560);
        svg.style.translate = shake > 0 && shake < 1 ? `${Math.sin(shake * Math.PI * 6) * 2.4 * (1 - shake)}px 0` : "";
        busy = t < 600;
      } else if (tl.phase === "done") {
        busy = t < 1300;
        if (strategy === "merge") {
          // The branch bends down into main; the merge commit lands where they meet; main runs on.
          const k = inOut(seg(t, 80, 520));
          show(bend, 1);
          bend.style.strokeDashoffset = String(1 - k);
          const pop = seg(t, 440, 720);
          show(join, pop > 0 ? 1 : 0);
          at(join, JOIN, MAIN_Y, Math.max(0.01, back(pop)));
          show(extend, 1);
          extend.style.strokeDashoffset = String(1 - out(seg(t, 560, 900)));
        } else if (strategy === "squash") {
          // The commits slide together into the head, then that one commit drops onto main.
          const gather = inOut(seg(t, 0, 380));
          const drop = seg(t, 360, 820);
          dots.forEach((d, i) => {
            const x = commitX(i, n) + (HEAD - commitX(i, n)) * gather;
            if (i < n - 1) {
              show(d, (0.7 + 0.3 * lit) * (1 - seg(t, 260, 400)));
              at(d, x, BRANCH_Y);
            } else {
              const e = inOut(drop);
              const dx = HEAD + (JOIN - HEAD) * e;
              const dy = BRANCH_Y + (MAIN_Y - BRANCH_Y) * e - Math.sin(Math.PI * e) * 5;
              const squashed = 1 + 0.25 * gather * (1 - e) - (drop > 0.92 ? 0.12 * Math.sin(Math.PI * seg(t, 780, 900)) : 0);
              at(d, dx, dy, squashed);
            }
          });
          // The branch it leaves behind draws back to the fork.
          branch.style.strokeDashoffset = String(-out(seg(t, 420, 900)));
          show(branch, (0.4 + 0.6 * lit) * (1 - seg(t, 700, 950)));
          show(extend, 1);
          extend.style.strokeDashoffset = String(1 - out(seg(t, 760, 1100)));
        } else {
          // Rebase: each commit lifts off the branch and lands on main in turn; the branch fades.
          dots.forEach((d, i) => {
            const k = inOut(seg(t, 80 + i * 150, 480 + i * 150));
            const x0 = commitX(i, n);
            const x1 = replayX(i, n);
            const x = x0 + (x1 - x0) * k;
            const y = BRANCH_Y + (MAIN_Y - BRANCH_Y) * k - Math.sin(Math.PI * k) * 6;
            at(d, x, y);
          });
          show(branch, (0.4 + 0.6 * lit) * (1 - seg(t, 300, 300 + n * 150 + 300)));
          show(extend, 1);
          extend.style.strokeDashoffset = String(1 - out(seg(t, 200, 520 + n * 150)));
          busy = t < 700 + n * 150;
        }
      }
      return busy;
    },
    [n, strategy, reduced],
  );

  const run = React.useCallback(() => {
    const tl = timeline.current;
    cancelAnimationFrame(tl.frame);
    const tick = (now: number) => {
      tl.frame = 0;
      if (draw(now)) tl.frame = requestAnimationFrame(tick);
    };
    tl.frame = requestAnimationFrame(tick);
  }, [draw]);

  const go = React.useCallback(
    (next: Phase) => {
      const tl = timeline.current;
      tl.from = tl.phase;
      tl.phase = next;
      tl.t0 = performance.now();
      setPhase(next);
      run();
    },
    [run],
  );

  React.useEffect(() => {
    draw(performance.now());
    const tl = timeline.current;
    return () => {
      cancelAnimationFrame(tl.frame);
      tl.frame = 0;
    };
  }, [draw]);

  const busy = phase === "pending";
  const finished = phase === "done";
  const click = async () => {
    if (busy || finished || disabled) return;
    setMessage(null);
    go("pending");
    try {
      await onMerge();
      go("done");
      if (sound) playSound("success", 0.35);
    } catch (err) {
      setMessage(err instanceof Error && err.message ? err.message : null);
      go("error");
      if (sound) playSound("error", 0.35);
    }
  };

  const bendPath = `M ${HEAD} ${BRANCH_Y} C ${HEAD + 9} ${BRANCH_Y}, ${JOIN - 4} ${MAIN_Y}, ${JOIN} ${MAIN_Y}`;

  return (
    <>
    <button
      type="button"
      onClick={click}
      aria-disabled={busy || finished || disabled || undefined}
      aria-busy={busy || undefined}
      className={`group inline-flex h-11 cursor-pointer items-center gap-2.5 rounded-full pl-2.5 pr-5 text-[13.5px] font-medium aria-disabled:cursor-default ${
        phase === "error" ? "bg-background text-foreground shadow-[inset_0_0_0_1px_var(--border)]" : "bg-primary text-primary-foreground"
      } transition-[background-color,color,box-shadow] duration-300 ${INTERACTION_PRESS} ${INTERACTION_FOCUS} ${className}`}
      {...props}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 92 32"
        width={92}
        height={32}
        aria-hidden
        className="shrink-0 overflow-visible"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* main, and where it runs on to once something lands */}
        <path d={`M 2 ${MAIN_Y} H ${JOIN - 6}`} stroke="currentColor" strokeOpacity={0.55} strokeWidth={2} />
        <path data-extend d={`M ${JOIN - 14} ${MAIN_Y} H ${END}`} pathLength={1} strokeDasharray="1 1" stroke="currentColor" strokeWidth={2} opacity={0} />
        {/* the branch, forking off main */}
        <path
          data-branch
          d={`M ${FORK} ${MAIN_Y} C ${FORK + 9} ${MAIN_Y}, ${FORK + 8} ${BRANCH_Y}, ${FORK + 17} ${BRANCH_Y} H ${HEAD}`}
          pathLength={1}
          strokeDasharray="1 1"
          stroke="currentColor"
          strokeWidth={2}
        />
        <path data-bend d={bendPath} pathLength={1} strokeDasharray="1 1" stroke="currentColor" strokeWidth={2} opacity={0} />
        {/* checks running along the branch */}
        <path
          data-pulse
          d={`M ${FORK} ${MAIN_Y} C ${FORK + 9} ${MAIN_Y}, ${FORK + 8} ${BRANCH_Y}, ${FORK + 17} ${BRANCH_Y} H ${HEAD}`}
          pathLength={1}
          strokeDasharray="0.16 2"
          stroke="currentColor"
          strokeWidth={2.6}
          opacity={0}
        />
        {/* the fork point on main */}
        <circle cx={FORK} cy={MAIN_Y} r={2.4} fill="currentColor" fillOpacity={0.55} />
        {/* commits: a ring with a filled centre */}
        {Array.from({ length: n }, (_, i) => (
          <g key={i} data-commit transform={`translate(${commitX(i, n)} ${BRANCH_Y})`}>
            <circle r={3.6} fill="currentColor" />
            <circle r={1.5} className={phase === "error" ? "fill-background" : "fill-primary"} />
          </g>
        ))}
        {/* the merge commit */}
        <g data-join opacity={0} transform={`translate(${JOIN} ${MAIN_Y})`}>
          <circle r={5} fill="currentColor" />
          <circle r={2.1} className="fill-primary" />
        </g>
        {/* a conflict */}
        <g data-cross opacity={0} transform={`translate(${JOIN - 6} ${(BRANCH_Y + MAIN_Y) / 2})`}>
          <circle r={5.4} className="fill-red-600 dark:fill-red-500" />
          <path d="M -2 -2 L 2 2 M 2 -2 L -2 2" stroke="white" strokeWidth={1.6} />
        </g>
      </svg>
      <span className={phase === "error" ? "text-red-600 dark:text-red-400" : undefined}>
        <TextMorph>{label}</TextMorph>
      </span>
    </button>
    <span className="sr-only" role="status" aria-live="polite">
      {phase === "done" ? text.done : phase === "error" ? label : ""}
    </span>
    </>
  );
}
