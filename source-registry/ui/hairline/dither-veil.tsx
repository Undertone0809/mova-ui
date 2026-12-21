"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/dither-veil).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";
import { Check, Copy, Eye, EyeOff } from "lucide-react";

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
 * DITHER VEIL & DITHER SECRET: optical 8×8 Bayer privacy layer
 *
 * Two pieces for real production infrastructure:
 *
 *   DitherVeil    an inline <span> primitive for balances, salaries
 *                 and figures inside <h1>, <p> and <td> (0px width shift).
 *                 Scrubbing a pointer parts the fine 8×8 Bayer grain in a
 *                 magnetic circular lens; clicking fires a directional
 *                 shutter sweep that clears to 100% unobstructed ink.
 *
 *   DitherSecret  a complete hairline secret field for API keys, webhook
 *                 signing secrets, env vars and card numbers: a single
 *                 full-viewport optical Bayer pane covers 100% of the value
 *                 slot edge-to-edge up to a hairline divider and Reveal/Copy
 *                 controls. Supports lazy server-side fetching via onReveal()
 *                 with a full-width optical Bayer scan while pending, and
 *                 copies straight to clipboard even while veiled without
 *                 mounting plaintext into the DOM.
 *
 * Inherent auto-relock (no artificial progress bar):
 *   When autoHideMs is set, the secret stays 100% crystal-clear while you
 *   read it; during the final ~2.2 seconds, fine 8×8 Bayer frost condenses
 *   organically inward from both outer edges before locking shut. Moving
 *   your pointer back over the secret pushes the condensing frost back out
 *   and resets the hold window.
 * ───────────────────────────────────────────────────────── */

export type DitherVeilTone = "ink" | "primary" | "spectral";

export interface DitherVeilHandle {
  /** Flash a directional optical Bayer pulse across the element (e.g. emerald lift on copy). */
  flash: (kind?: "copy" | "error") => void;
}

export interface DitherVeilProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  ref?: React.Ref<DitherVeilHandle>;
  /** Sensitive figure, key or inline node. Exact typography and width stay intact. */
  children: React.ReactNode;
  /** Controlled revealed state. Omit for uncontrolled click-to-toggle via defaultRevealed. */
  revealed?: boolean;
  defaultRevealed?: boolean;
  onRevealedChange?: (revealed: boolean) => void;
  /** True while fetching a secret lazily from the server: runs a horizontal optical Bayer scan. */
  pending?: boolean;
  /** Fill the full container viewport (used inside DitherSecret) instead of tight inline text bounds. */
  fill?: boolean;
  /** Scrubbing a cursor or finger magnetically parts the Bayer grain underneath to peek. */
  peek?: boolean;
  /** Radius of the magnetic pointer peek aperture in CSS px (default 34). */
  peekRadius?: number;
  /** Clicking or pressing Enter/Space toggles full reveal (default true). */
  toggleOnClick?: boolean;
  /** Auto re-veil after this many ms once revealed (0 disables). Grain condenses inherently from the edges before locking. */
  autoHideMs?: number;
  /** Immediately re-veil when the window or tab loses focus. */
  hideOnBlur?: boolean;
  /** Subtle ambient optical shimmer while veiled (false sleeps completely when pointer is away). */
  ambient?: boolean;
  /** Rim & active accent palette: "ink" (monochrome hairline, default), "primary" (--primary rim), or "spectral". */
  tone?: DitherVeilTone;
  /** Optical Bayer grain pitch in CSS px (default 1.5). */
  cellSize?: number;
  /** Accessible name describing what is masked, e.g. "Account balance" or "Signing secret". */
  label?: string;
  /** Opt-in quiet Web Audio cues on reveal / re-veil (from ui-sounds.ts). */
  sound?: boolean;
}

type Rgb = [number, number, number];

// Recursive 8×8 ordered Bayer threshold matrix (64 tonal steps -> fine halftone grain, never coarse blocks).
const BAYER8: Float32Array = (() => {
  const m = [
    [0, 32, 8, 40, 2, 34, 10, 42],
    [48, 16, 56, 24, 50, 18, 58, 26],
    [12, 44, 4, 36, 14, 46, 6, 38],
    [60, 28, 52, 20, 62, 30, 54, 22],
    [3, 35, 11, 43, 1, 33, 9, 41],
    [51, 19, 59, 27, 49, 17, 57, 25],
    [15, 47, 7, 39, 13, 45, 5, 37],
    [63, 31, 55, 23, 61, 29, 53, 21],
  ];
  const out = new Float32Array(64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      out[(y << 3) | x] = (m[y][x] + 0.5) / 64;
    }
  }
  return out;
})();

const SPECTRAL_STOPS: Rgb[] = [
  [56, 189, 248],
  [129, 140, 248],
  [232, 121, 249],
  [251, 113, 133],
  [251, 191, 36],
  [52, 211, 153],
];

const IS_LE = (() => {
  const b = new ArrayBuffer(4);
  new Uint32Array(b)[0] = 0x0a0b0c0d;
  return new Uint8Array(b)[0] === 0x0d;
})();

function packRgba(r: number, g: number, b: number, a: number): number {
  const ri = r < 0 ? 0 : r > 255 ? 255 : r | 0;
  const gi = g < 0 ? 0 : g > 255 ? 255 : g | 0;
  const bi = b < 0 ? 0 : b > 255 ? 255 : b | 0;
  const ai = a < 0 ? 0 : a > 255 ? 255 : a | 0;
  return IS_LE ? ((ai << 24) | (bi << 16) | (gi << 8) | ri) >>> 0 : ((ri << 24) | (gi << 16) | (bi << 8) | ai) >>> 0;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const clamp01 = (v: number) => (Number.isFinite(v) ? clamp(v, 0, 1) : 0);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function sampleSpectral(pos: number, out: Rgb): Rgb {
  const n = SPECTRAL_STOPS.length;
  const w = ((pos % 1) + 1) % 1;
  const sc = w * n;
  const i0 = Math.floor(sc) % n;
  const i1 = (i0 + 1) % n;
  const f = sc - Math.floor(sc);
  const a = SPECTRAL_STOPS[i0];
  const b = SPECTRAL_STOPS[i1];
  out[0] = a[0] + (b[0] - a[0]) * f;
  out[1] = a[1] + (b[1] - a[1]) * f;
  out[2] = a[2] + (b[2] - a[2]) * f;
  return out;
}

let swatchCtx: CanvasRenderingContext2D | null = null;
function cssToRgb(host: Element, cssColor: string, fallback: Rgb): Rgb {
  const probe = document.createElement("span");
  probe.style.display = "none";
  probe.style.color = cssColor;
  host.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  if (/^rgba?\(/.test(resolved)) {
    const m = resolved.match(/[\d.]+/g)?.map(Number);
    if (m && m.length >= 3) return [m[0], m[1], m[2]];
  }
  if (!swatchCtx) {
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 1;
    swatchCtx = c.getContext("2d", { willReadFrequently: true });
  }
  if (swatchCtx) {
    swatchCtx.clearRect(0, 0, 1, 1);
    swatchCtx.fillStyle = "#808080";
    swatchCtx.fillStyle = resolved;
    swatchCtx.fillRect(0, 0, 1, 1);
    const d = swatchCtx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2]];
  }
  return fallback;
}

function detectLightHost(el: Element | null): boolean {
  if (!el) return false;
  const rgb = cssToRgb(el, getComputedStyle(el).color, [240, 240, 240]);
  return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 < 0.52;
}

const SHUTTER_SPRING = { stiffness: 175, damping: 24 };
const PEEK_SPRING = { stiffness: 260, damping: 26 };

export function DitherVeil({
  ref,
  children,
  revealed: controlledRevealed,
  defaultRevealed = false,
  onRevealedChange,
  pending = false,
  fill = false,
  peek = true,
  peekRadius = 34,
  toggleOnClick = true,
  autoHideMs = 0,
  hideOnBlur = false,
  ambient = true,
  tone = "ink",
  cellSize = 1.5,
  label,
  sound = false,
  className = "",
  onClick,
  onKeyDown,
  ...props
}: DitherVeilProps) {
  const reduced = useInteractionReducedMotion();
  const { ref: rootRef, active: onScreen } = useInteractionActivity<HTMLSpanElement>();
  const [ownRevealed, setOwnRevealed] = React.useState(defaultRevealed);
  const revealed = controlledRevealed ?? ownRevealed;

  const setRevealed = React.useCallback(
    (next: boolean, playCue = true) => {
      if (controlledRevealed === undefined) setOwnRevealed(next);
      onRevealedChange?.(next);
      if (sound && playCue) playSound(next ? "unfold" : "fold", 0.35);
    },
    [controlledRevealed, onRevealedChange, sound],
  );

  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const contentRef = React.useRef<HTMLSpanElement>(null);

  const cfgRef = React.useRef({ revealed, pending, fill, peek, peekRadius, autoHideMs, ambient, tone, cellSize, reduced });
  React.useLayoutEffect(() => {
    cfgRef.current = { revealed, pending, fill, peek, peekRadius, autoHideMs, ambient, tone, cellSize, reduced };
  });

  const relockCbRef = React.useRef<() => void>(() => {});
  React.useLayoutEffect(() => {
    relockCbRef.current = () => setRevealed(false);
  });

  const engineRef = React.useRef<{
    w: number;
    h: number;
    dpr: number;
    isLight: boolean;
    ink: Rgb;
    primary: Rgb;
    time: number;
    shutterOriginU: number;
    shutter: Spring;
    peekOn: Spring;
    hoverOn: Spring;
    ptrX: Spring;
    ptrY: Spring;
    hovered: boolean;
    /** Inherent auto-relock elapsed ms while revealed & not hovered (no external progress bar). */
    relockElapsed: number;
    relockFired: boolean;
    flashKind: "none" | "copy" | "error";
    flashAge: number;
    flashLife: number;
    lastMaskKey: string;
    refreshTheme: () => void;
    triggerFlash: (kind: "copy" | "error") => void;
    stepAndDraw: (dt: number) => boolean;
    wake: () => void;
  } | null>(null);

  const rafRef = React.useRef(0);
  const runningRef = React.useRef(false);
  const wakeRef = React.useRef<() => void>(() => {});

  React.useImperativeHandle(
    ref,
    () => ({
      flash(kind = "copy") {
        engineRef.current?.triggerFlash(kind);
      },
    }),
    [],
  );

  // Optional window-blur safety lock
  React.useEffect(() => {
    if (!revealed || !hideOnBlur) return;
    const hide = () => setRevealed(false, false);
    const onVis = () => {
      if (document.hidden) hide();
    };
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [revealed, hideOnBlur, setRevealed]);

  // Core 8×8 Bayer Uint32Array optical veil, magnetic peek, inherent edge condensation & flash sweep
  React.useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!root || !canvas || !ctx) return;

    const gridCanvas = document.createElement("canvas");
    const gridCtx = gridCanvas.getContext("2d");
    if (!gridCtx) return;
    let gridImg: ImageData | null = null;
    let gridU32: Uint32Array | null = null;
    let gCols = 0;
    let gRows = 0;

    const ensureGrid = (cols: number, rows: number) => {
      if (cols === gCols && rows === gRows && gridImg && gridU32) return;
      gCols = cols;
      gRows = rows;
      gridCanvas.width = cols;
      gridCanvas.height = rows;
      gridImg = gridCtx.createImageData(cols, rows);
      gridU32 = new Uint32Array(gridImg.data.buffer);
    };

    // Every spring frame wakes the canvas loop directly -> makes stalled frames impossible.
    const wakeOnSpring = () => wakeRef.current();
    const initRev = cfgRef.current.revealed ? 1 : 0;
    const shutter = createSpring(initRev, SHUTTER_SPRING, wakeOnSpring, 0.002);
    const peekOn = createSpring(0, PEEK_SPRING, wakeOnSpring, 0.003);
    const hoverOn = createSpring(0, PEEK_SPRING, wakeOnSpring, 0.003);
    const ptrX = createSpring(0, { stiffness: 320, damping: 28 }, wakeOnSpring, 0.2);
    const ptrY = createSpring(0, { stiffness: 320, damping: 28 }, wakeOnSpring, 0.2);
    const specRgb: Rgb = [0, 0, 0];

    const eng: NonNullable<typeof engineRef.current> = {
      w: 0,
      h: 0,
      dpr: Math.min(2, window.devicePixelRatio || 1),
      isLight: false,
      ink: [164, 170, 182],
      primary: [48, 93, 222],
      time: 0.7,
      shutterOriginU: 0,
      shutter,
      peekOn,
      hoverOn,
      ptrX,
      ptrY,
      hovered: false,
      relockElapsed: 0,
      relockFired: false,
      flashKind: "none",
      flashAge: 0,
      flashLife: 0.56,
      lastMaskKey: "",

      refreshTheme() {
        eng.isLight = detectLightHost(root);
        eng.primary = cssToRgb(root, "var(--primary)", [48, 93, 222]);
        // Refined neutral optical grain (never loud coloured blocks at rest)
        eng.ink = eng.isLight ? [72, 80, 94] : [168, 174, 186];
      },

      triggerFlash(kind) {
        if (cfgRef.current.reduced) return;
        eng.flashKind = kind;
        eng.flashAge = 0;
        eng.flashLife = kind === "copy" ? 0.56 : 0.44;
        // Copying while revealed gently resets the inherent auto-relock hold so it never locks mid-action
        if (kind === "copy") eng.relockElapsed = 0;
        eng.wake();
      },

      stepAndDraw(dt: number): boolean {
        const w = eng.w;
        const h = eng.h;
        if (w <= 0 || h <= 0) return false;

        const {
          revealed: isRev,
          pending: isPending,
          fill: isFill,
          peek: allowPeek,
          peekRadius: rawR,
          autoHideMs: hideMs,
          ambient: isAmb,
          tone: curTone,
          cellSize: rawCell,
          reduced: isRed,
        } = cfgRef.current;

        const sh = clamp01(eng.shutter.get());
        const pk = allowPeek && !isRev && !isPending && !isRed ? clamp01(eng.peekOn.get()) : 0;
        const hv = !allowPeek && !isRev && !isPending && !isRed ? clamp01(eng.hoverOn.get()) : 0;
        const px = eng.ptrX.get();
        const py = eng.ptrY.get();
        const radius = Math.max(18, rawR);

        // Coordinate offset from canvas space to contentRef border-box space:
        // fill mode: canvas is inset-1 (+4px, +4px) inside contentRef
        // inline mode: canvas bleeds -inset-x-[5px] -inset-y-[2px] (-5px, -2px) around contentRef
        const offX = isFill ? 4 : -5;
        const offY = isFill ? 4 : -2;

        if ((isAmb || isPending) && !isRed) eng.time += dt;

        // Advance active copy/error Bayer flash
        if (eng.flashKind !== "none" && dt > 0) {
          eng.flashAge += dt;
          if (eng.flashAge >= eng.flashLife) eng.flashKind = "none";
        }

        // INHERENT AUTO-RELOCK: no bottom progress bar!
        // Secret stays 100% clear while reading; during the final ~2.2s, fine Bayer frost condenses inward from both edges.
        // Moving the pointer back over the secret smoothly dissolves the frost back out and holds it open.
        let condense = 0;
        if (isRev && hideMs > 0 && sh >= 0.96 && !isRed) {
          if (eng.hovered) {
            eng.relockElapsed = Math.max(0, eng.relockElapsed - dt * 2600);
          } else {
            eng.relockElapsed += dt * 1000;
          }
          const warnWindow = Math.min(2400, hideMs * 0.45);
          const warnStart = Math.max(400, hideMs - warnWindow);
          if (eng.relockElapsed > warnStart) {
            condense = clamp01((eng.relockElapsed - warnStart) / Math.max(1, hideMs - warnStart));
          }
          if (eng.relockElapsed >= hideMs && !eng.relockFired) {
            eng.relockFired = true;
            eng.shutterOriginU = 0.5;
            relockCbRef.current();
          }
        }

        // 1) Synchronise underlying text visibility / aperture mask (100% crisp ink when revealed, 0 bleed when veiled)
        const content = contentRef.current;
        if (content) {
          let nextKey: string;
          if (sh >= 0.985) {
            nextKey = "full";
            if (eng.lastMaskKey !== nextKey) {
              eng.lastMaskKey = nextKey;
              content.style.opacity = "1";
              content.style.maskImage = "none";
              content.style.webkitMaskImage = "none";
            }
          } else if (sh <= 0.01 && pk <= 0.015) {
            nextKey = "hidden";
            if (eng.lastMaskKey !== nextKey) {
              eng.lastMaskKey = nextKey;
              content.style.opacity = "0";
              content.style.maskImage = "none";
              content.style.webkitMaskImage = "none";
            }
          } else if (sh > 0.01) {
            // Directional elliptical shutter opening smoothly from click X
            const oxPx = eng.shutterOriginU * w;
            const maxDist = Math.max(oxPx, w - oxPx) + 18;
            const curR = sh * maxDist;
            const soft = 16;
            const mx = Math.round(oxPx + offX);
            nextKey = `sh:${mx}:${Math.round(curR)}`;
            if (eng.lastMaskKey !== nextKey) {
              eng.lastMaskKey = nextKey;
              const grad = `radial-gradient(ellipse ${Math.round(curR * 1.15)}px ${Math.round(h * 2.1)}px at ${mx}px 50%, #000 ${Math.max(0, Math.round(curR - soft))}px, transparent ${Math.round(curR + soft)}px)`;
              content.style.opacity = "1";
              content.style.maskImage = grad;
              content.style.webkitMaskImage = grad;
            }
          } else {
            // Magnetic circular peek aperture aligned subpixel-exact with the Bayer canvas
            const rPx = radius * pk;
            const inner = Math.max(0, rPx * 0.68);
            const outer = rPx * 1.04;
            const mx = Math.round(px + offX);
            const my = Math.round(py + offY);
            nextKey = `pk:${mx}:${my}:${Math.round(rPx)}`;
            if (eng.lastMaskKey !== nextKey) {
              eng.lastMaskKey = nextKey;
              const grad = `radial-gradient(circle at ${mx}px ${my}px, #000 ${inner.toFixed(1)}px, transparent ${outer.toFixed(1)}px)`;
              content.style.opacity = "1";
              content.style.maskImage = grad;
              content.style.webkitMaskImage = grad;
            }
          }
        }

        // 2) Render optical 8×8 Bayer canvas ONLY when veiled, transitioning, pending, condensing, or flashing
        ctx.setTransform(eng.dpr, 0, 0, eng.dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        const needsPaint = sh < 0.985 || condense > 0.01 || eng.flashKind !== "none" || isPending;
        if (needsPaint) {
          const pitch = clamp(rawCell, 1.25, 3.5);
          const cols = Math.max(1, Math.ceil(w / pitch));
          const rows = Math.max(1, Math.ceil(h / pitch));
          ensureGrid(cols, rows);
          const u32 = gridU32!;
          u32.fill(0);

          const oxPx = eng.shutterOriginU * w;
          const maxDist = Math.max(oxPx, w - oxPx) + 18;
          const shutterR = sh * maxDist;
          const rPeek = radius * pk;
          const t = eng.time;
          const isSpec = curTone === "spectral";
          const isPrim = curTone === "primary";

          // Pending fetch scanline sweeps smoothly edge-to-edge
          const scanU = ((t * 0.92) % 1.32) - 0.16;
          // Copy / error flash wavefront sweeps left -> right across entire viewport
          const fk = eng.flashKind !== "none" ? eng.flashAge / eng.flashLife : 0;
          const flashFront = (1 - Math.pow(1 - fk, 2.15)) * 1.18 - 0.06;
          const flashFade = Math.sin(Math.PI * Math.pow(fk, 0.72));

          const rimAccent: Rgb = isPrim
            ? eng.isLight
              ? eng.primary
              : [96, 165, 250]
            : eng.isLight
              ? [37, 99, 235]
              : [236, 242, 255];
          const copyRgb: Rgb = eng.isLight ? [5, 150, 105] : [52, 211, 153];
          const errRgb: Rgb = eng.isLight ? [220, 38, 38] : [248, 113, 113];
          const paneTintAlpha = eng.isLight ? 11 : 12;

          for (let r = 0; r < rows; r++) {
            const cy = (r + 0.5) * pitch;
            const v = cy / h;
            const vFade = isFill ? Math.min(1, Math.min(v, 1 - v) * 9) : Math.min(1, Math.min(v, 1 - v) * 6.5);
            const rowOff = r * cols;
            const bRow = (r & 7) << 3;

            for (let c = 0; c < cols; c++) {
              const cx = (c + 0.5) * pitch;
              const u = cx / w;
              const uFade = isFill ? Math.min(1, Math.min(u, 1 - u) * 26) : Math.min(1, Math.min(u, 1 - u) * 14);

              let density = 0;
              let rimBoost = 0;
              let flashBoost = 0;
              let paneMask = 0;

              // A) Main optical veil (active while veiled or mid-shutter)
              if (sh < 0.985) {
                paneMask = 1;
                // Layered diagonal optical sheen spanning [0.14..0.76] so all 64 Bayer halftone levels breathe
                // organically like etched frosted glass — never collapsing into a flat 50% checkerboard!
                const phase = isAmb && !isRed ? t : 0.7;
                const w1 = Math.sin(u * 5.4 - v * 2.2 + phase * 0.95);
                const w2 = Math.cos(u * 11.8 + v * 4.6 - phase * 0.55);
                const w3 = Math.sin((u * 2.6 + v * 1.4) + phase * 0.35);
                const sheen = 0.43 + 0.19 * w1 + 0.1 * w2 + 0.07 * w3;
                const edgeK = isFill ? 0.7 + 0.3 * vFade * uFade : 0.5 + 0.5 * vFade * uFade;
                density = clamp01(sheen * edgeK);

                // While fetching secret from API: crisp horizontal optical scan inside the Bayer grain
                if (isPending && !isRed) {
                  const dScan = u - scanU;
                  const band = Math.exp(-(dScan * dScan) / 0.02);
                  density = Math.min(0.95, density + band * 0.36);
                  rimBoost = Math.max(rimBoost, band * 0.95);
                }

                // Subtle magnetic ferrofluid shimmer on hover when plaintext isn't loaded yet (peek=false)
                if (hv > 0.015) {
                  const dist = Math.hypot(cx - px, cy - py);
                  const swell = Math.exp(-(dist * dist) / (radius * radius * 1.45)) * hv;
                  density = Math.min(0.92, density + swell * 0.24);
                  rimBoost = Math.max(rimBoost, swell * 0.58);
                }

                // Magnetic circular lens parting around pointer when peek is enabled
                if (pk > 0.015) {
                  const dist = Math.hypot(cx - px, cy - py);
                  if (dist < rPeek * 0.72) {
                    density = 0;
                    paneMask = 0;
                  } else if (dist < rPeek * 1.48) {
                    const k = (dist - rPeek * 0.72) / (rPeek * 0.76);
                    const ring = Math.exp(-((k - 0.34) ** 2) / 0.048) * pk;
                    const openK = clamp01(k * 1.25);
                    density = density * openK + ring * 0.44;
                    paneMask *= openK;
                    rimBoost = Math.max(rimBoost, ring);
                  }
                }

                // Directional shutter clearing cleanly out from click origin across full viewport
                if (sh > 0.01) {
                  const distFromOrigin = Math.abs(cx - oxPx);
                  const diff = distFromOrigin - shutterR;
                  if (diff < -10) {
                    density = 0;
                    paneMask = 0;
                  } else if (diff < 24) {
                    const front = Math.exp(-((diff - 2) ** 2) / 72);
                    const clearK = clamp01((diff + 10) / 18);
                    density = density * clearK + front * 0.52;
                    paneMask *= clearK;
                    rimBoost = Math.max(rimBoost, front);
                  }
                }
              }

              // B) Inherent edge-condensing Bayer frost during final phase of autoHideMs (NO progress bar!)
              if (condense > 0.01 && sh >= 0.96) {
                const edgeDist = Math.min(u, 1 - u) * 2; // 0 at outer left/right viewport edges, 1 at centre
                const reach = Math.pow(condense, 1.32) * 0.74;
                const creep = clamp01((reach - edgeDist + 0.14) / 0.24) * condense;
                const organic = 0.72 + 0.28 * Math.sin(u * 26 + v * 14 + t * 2.2);
                const frost = creep * organic * 0.64 * (0.58 + 0.42 * vFade);
                if (frost > density) density = frost;
                paneMask = Math.max(paneMask, creep * 0.65);
              }

              // C) Copy emerald lift / error flash wavefront sweeping edge-to-edge across the viewport
              if (eng.flashKind !== "none") {
                const df = u - flashFront;
                const lead = Math.exp(-(df * df) / 0.016);
                const tail = df < 0 ? Math.exp(df / 0.2) * 0.5 : 0;
                flashBoost = (lead + tail) * flashFade * (0.58 + 0.42 * Math.sin(Math.PI * v));
                if (flashBoost * 0.76 > density) density = flashBoost * 0.76;
              }

              const bayer = BAYER8[bRow | (c & 7)];
              const hit = density > 0.03 ? clamp01((density - bayer + 0.055) / 0.12) : 0;

              if (hit <= 0.02) {
                // In fill mode, lay a whisper-subtle frosted glass substrate behind the active veiled pane
                if (isFill && paneMask > 0.02) {
                  u32[rowOff + c] = packRgba(eng.ink[0], eng.ink[1], eng.ink[2], paneTintAlpha * paneMask);
                }
                continue;
              }

              // Refined neutral optical ink at rest; colour appears strictly with semantic intent (rim, scan, copy, spectral)
              let cr = eng.ink[0];
              let cg = eng.ink[1];
              let cb = eng.ink[2];

              if (isSpec) {
                sampleSpectral(u * 1.15 + v * 0.25 - t * 0.12, specRgb);
                const specMix = 0.22 + 0.72 * rimBoost;
                cr = lerp(cr, specRgb[0], specMix);
                cg = lerp(cg, specRgb[1], specMix);
                cb = lerp(cb, specRgb[2], specMix);
              } else if (rimBoost > 0.04) {
                const boost = clamp01(rimBoost * 0.88);
                cr = lerp(cr, rimAccent[0], boost);
                cg = lerp(cg, rimAccent[1], boost);
                cb = lerp(cb, rimAccent[2], boost);
              }

              if (flashBoost > 0.05) {
                const fRgb = eng.flashKind === "error" ? errRgb : copyRgb;
                const fm = clamp01(flashBoost * 1.1);
                cr = lerp(cr, fRgb[0], fm);
                cg = lerp(cg, fRgb[1], fm);
                cb = lerp(cb, fRgb[2], fm);
              }

              const baseAlpha = eng.isLight ? 0.66 : 0.74;
              const alpha = hit * clamp01(baseAlpha + rimBoost * 0.24 + flashBoost * 0.18);
              u32[rowOff + c] = packRgba(cr, cg, cb, alpha * 255);
            }
          }

          gridCtx.putImageData(gridImg!, 0, 0);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(gridCanvas, 0, 0, cols * pitch, rows * pitch);
          ctx.restore();
        }

        // Bulletproof wakeup condition: checks BOTH velocity AND distance to spring target so canvas never stalls mid-transition!
        const springsPending =
          Math.abs(eng.shutter.getTarget() - sh) > 0.002 ||
          Math.abs(eng.peekOn.getTarget() - pk) > 0.002 ||
          Math.abs(eng.hoverOn.getTarget() - hv) > 0.002 ||
          Math.abs(eng.shutter.getVelocity()) > 0.004 ||
          Math.abs(eng.peekOn.getVelocity()) > 0.004 ||
          Math.abs(eng.hoverOn.getVelocity()) > 0.004 ||
          Math.abs(eng.ptrX.getVelocity()) > 0.25 ||
          Math.abs(eng.ptrY.getVelocity()) > 0.25;

        const relockActive = isRev && hideMs > 0 && !isRed && !eng.relockFired;
        const wantsAmbient = !isRev && sh < 0.985 && (isAmb || isPending) && !isRed;
        return springsPending || pk > 0.015 || hv > 0.015 || eng.flashKind !== "none" || relockActive || wantsAmbient;
      },

      wake() {
        wakeRef.current();
      },
    };

    engineRef.current = eng;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nw = Math.round(rect.width);
      const nh = Math.round(rect.height);
      if (nw <= 0 || nh <= 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (nw !== eng.w || nh !== eng.h || dpr !== eng.dpr) {
        eng.w = nw;
        eng.h = nh;
        eng.dpr = dpr;
        canvas.width = Math.round(nw * dpr);
        canvas.height = Math.round(nh * dpr);
      }
      eng.refreshTheme();
      eng.stepAndDraw(0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const mo = new MutationObserver(() => {
      eng.refreshTheme();
      eng.stepAndDraw(0);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });

    return () => {
      ro.disconnect();
      mo.disconnect();
      shutter.stop();
      peekOn.stop();
      hoverOn.stop();
      ptrX.stop();
      ptrY.stop();
      engineRef.current = null;
    };
  }, [rootRef]);

  React.useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.relockElapsed = 0;
    eng.relockFired = false;
    if (reduced) {
      eng.peekOn.jump(0);
      eng.hoverOn.jump(0);
      eng.shutter.jump(revealed ? 1 : 0);
      eng.stepAndDraw(0);
      return;
    }
    eng.shutter.set(revealed ? 1 : 0);
    if (revealed) {
      eng.peekOn.set(0);
      eng.hoverOn.set(0);
    }
    eng.wake();
  }, [revealed, pending, reduced]);

  // Under reduced motion, still honour autoHideMs via a plain timer (no canvas loop)
  React.useEffect(() => {
    if (!reduced || !revealed || autoHideMs <= 0) return;
    const id = window.setTimeout(() => setRevealed(false), autoHideMs);
    return () => window.clearTimeout(id);
  }, [reduced, revealed, autoHideMs, setRevealed]);

  React.useEffect(() => {
    if (!onScreen || reduced) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      runningRef.current = false;
      if (reduced) engineRef.current?.stepAndDraw(0);
      return;
    }

    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(1 / 24, (now - last) / 1000) : 1 / 60;
      last = now;
      const eng = engineRef.current;
      if (!eng) {
        rafRef.current = 0;
        runningRef.current = false;
        return;
      }
      if (eng.stepAndDraw(dt)) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = 0;
        runningRef.current = false;
      }
    };

    const start = () => {
      if (runningRef.current) return;
      runningRef.current = true;
      last = 0;
      rafRef.current = requestAnimationFrame(tick);
    };
    wakeRef.current = start;
    start();

    return () => {
      wakeRef.current = () => {};
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      runningRef.current = false;
    };
  }, [onScreen, reduced]);

  const handlePointerMove = (event: React.PointerEvent<HTMLSpanElement>) => {
    props.onPointerMove?.(event);
    const eng = engineRef.current;
    if (!eng) return;
    eng.hovered = true;
    if (revealed || pending || reduced) {
      eng.wake();
      return;
    }
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const activeSpring = peek ? eng.peekOn : eng.hoverOn;
    if (activeSpring.getTarget() === 0) {
      eng.ptrX.jump(x);
      eng.ptrY.jump(y);
    } else {
      eng.ptrX.set(x);
      eng.ptrY.set(y);
    }
    if (peek) {
      eng.peekOn.set(1);
      eng.hoverOn.set(0);
    } else {
      eng.hoverOn.set(1);
      eng.peekOn.set(0);
    }
    eng.wake();
  };

  const handlePointerLeave = (event: React.PointerEvent<HTMLSpanElement>) => {
    props.onPointerLeave?.(event);
    const eng = engineRef.current;
    if (!eng) return;
    eng.hovered = false;
    eng.peekOn.set(0);
    eng.hoverOn.set(0);
    eng.wake();
  };

  const handleClick = (event: React.MouseEvent<HTMLSpanElement>) => {
    // Capture directional shutter origin before delegating (works for both standalone and DitherSecret!)
    const eng = engineRef.current;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (eng && rect && rect.width > 0) {
      eng.shutterOriginU = clamp01((event.clientX - rect.left) / rect.width);
    }
    // Don't accidentally re-veil when the user just drag-selected revealed text
    if (revealed && typeof window !== "undefined" && window.getSelection()?.toString()) {
      return;
    }
    onClick?.(event);
    if (event.defaultPrevented || !toggleOnClick || pending) return;
    setRevealed(!revealed);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (toggleOnClick && !pending && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      if (engineRef.current) engineRef.current.shutterOriginU = 0;
      setRevealed(!revealed);
    } else if (event.key === "Escape" && revealed) {
      event.preventDefault();
      if (engineRef.current) engineRef.current.shutterOriginU = 0.5;
      setRevealed(false);
    }
  };

  const accessibleLabel = `${label ? `${label}, ` : ""}${pending ? "fetching" : revealed ? "revealed, activate to hide" : "hidden, activate to reveal"}`;

  return (
    <span
      ref={rootRef}
      data-revealed={revealed ? "true" : "false"}
      data-pending={pending ? "true" : undefined}
      role={toggleOnClick ? "button" : undefined}
      tabIndex={toggleOnClick ? 0 : undefined}
      aria-expanded={toggleOnClick ? revealed : undefined}
      aria-busy={pending || undefined}
      aria-label={toggleOnClick ? accessibleLabel : label}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
      className={
        fill
          ? `relative grid h-full w-full min-w-0 items-center rounded-[inherit] ${toggleOnClick && !pending ? "cursor-pointer" : ""} ${
              revealed ? "" : "select-none"
            } ${INTERACTION_FOCUS} ${className}`
          : `relative inline-grid align-baseline rounded-[7px] ${toggleOnClick && !pending ? "cursor-pointer" : ""} ${
              revealed ? "" : "select-none"
            } ${INTERACTION_FOCUS} ${className}`
      }
      {...props}
    >
      {/* Real value: exact typography and width stay intact; opacity/mask driven cleanly by the shutter engine. */}
      <span
        ref={contentRef}
        aria-hidden={!revealed || undefined}
        className={
          fill
            ? "[grid-area:1/1] flex h-full w-full min-w-0 items-center overflow-x-auto px-3.5 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : "[grid-area:1/1] inline-block"
        }
        style={{ opacity: defaultRevealed ? 1 : 0 }}
      >
        {children}
      </span>

      {/* Optical 8×8 Bayer grain shield (strictly transparent once revealed unless inherent condensation or flash is active). */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={
          fill
            ? "pointer-events-none absolute inset-1 z-10 h-[calc(100%_-_8px)] w-[calc(100%_-_8px)] rounded-[9px]"
            : "pointer-events-none absolute -inset-x-[5px] -inset-y-[2px] z-10 h-[calc(100%_+_4px)] w-[calc(100%_+_10px)] rounded-[7px]"
        }
      />

      <span className="sr-only" role="status" aria-live="polite">
        {revealed ? `${label ?? "Value"} revealed` : ""}
      </span>
    </span>
  );
}

/* ─────────────────────────────────────────────────────────
 * DITHER SECRET: real-infra hairline secret field (API keys, signing secrets, cards)
 *
 * Built for real production settings screens:
 * - Full-viewport 8×8 Bayer optical pane covers 100% of the secret slot
 *   edge-to-edge (never half-veiled or leaking token length) up to a crisp
 *   1px hairline divider and Reveal/Copy controls
 * - Optional lazy onReveal() promise: plaintext never needs to live in SSR
 *   HTML; clicking Reveal runs a full-width optical Bayer scan before
 *   sweeping open, and clicking Copy while veiled writes straight to the
 *   clipboard without mounting plaintext into the DOM
 * - Inherent edge-condensing auto-relock + Escape / window-blur protection
 * ───────────────────────────────────────────────────────── */

export interface DitherSecretProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "onCopy"> {
  /** Plaintext secret if already client-side. Omit when fetching lazily via onReveal. */
  value?: string;
  /** Fetch plaintext lazily from your backend on reveal or copy (returns the full secret string). */
  onReveal?: () => Promise<string>;
  /** Called after the secret is copied to the clipboard. */
  onCopy?: (secret: string) => void;
  /** Accessible name (e.g. "Webhook signing secret"). */
  label?: string;
  /** Auto re-veil after this many ms once revealed (default 8000; 0 disables). Uses inherent Bayer condensation. */
  autoHideMs?: number;
  /** Immediately re-veil when the tab loses focus (default true). */
  hideOnBlur?: boolean;
  /** Show the built-in Copy button (default true). */
  copyable?: boolean;
  /** Allow magnetic cursor peek when client-side value is present (default true). */
  peek?: boolean;
  /** Accent rim tone: "ink" (default), "primary", or "spectral". */
  tone?: DitherVeilTone;
  /** Opt-in quiet Web Audio cues. */
  sound?: boolean;
}

export function DitherSecret({
  value,
  onReveal,
  onCopy,
  label = "Secret",
  autoHideMs = 8000,
  hideOnBlur = true,
  copyable = true,
  peek = true,
  tone = "primary",
  sound = false,
  className = "",
  ...props
}: DitherSecretProps) {
  const reduced = useInteractionReducedMotion();
  const veilRef = React.useRef<DitherVeilHandle>(null);
  const [revealed, setRevealed] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [fetched, setFetched] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const mountedRef = React.useRef(true);
  const copyTimerRef = React.useRef(0);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const fullPlaintext = fetched ?? value ?? null;

  const resolveSecret = React.useCallback(
    async (storeInDom: boolean): Promise<string | null> => {
      if (fullPlaintext) return fullPlaintext;
      if (!onReveal) return null;
      setError(null);
      setPending(true);
      try {
        const secret = await onReveal();
        if (!mountedRef.current) return null;
        if (storeInDom) setFetched(secret);
        setPending(false);
        return secret;
      } catch (err: unknown) {
        if (!mountedRef.current) return null;
        setPending(false);
        setError(err instanceof Error && err.message ? err.message : "Could not load secret.");
        veilRef.current?.flash("error");
        if (sound) playSound("error", 0.4);
        return null;
      }
    },
    [fullPlaintext, onReveal, sound],
  );

  const handleToggle = React.useCallback(async () => {
    if (pending) return;
    if (revealed) {
      setRevealed(false);
      if (sound) playSound("fold", 0.35);
      // Drop lazily fetched plaintext from memory when re-veiled if `onReveal` is the source of truth
      if (onReveal && !value) {
        window.setTimeout(() => {
          if (mountedRef.current) setFetched(null);
        }, 320);
      }
      return;
    }
    const secret = await resolveSecret(true);
    if (!secret || !mountedRef.current) return;
    setRevealed(true);
    if (sound) playSound("unfold", 0.35);
  }, [pending, revealed, resolveSecret, sound, onReveal, value]);

  const handleCopy = React.useCallback(async () => {
    if (pending) return;
    // If veiled with lazy onReveal(), copy straight to clipboard without mounting plaintext into the DOM!
    const secret = await resolveSecret(revealed);
    if (!secret || !mountedRef.current) return;
    try {
      await navigator.clipboard?.writeText(secret);
    } catch {
      // Fallback for non-secure preview environments
    }
    setCopied(true);
    veilRef.current?.flash("copy");
    if (sound) playSound("success", 0.38);
    onCopy?.(secret);
    window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setCopied(false);
    }, 1800);
  }, [pending, revealed, resolveSecret, sound, onCopy]);

  const canPeek = peek && Boolean(fullPlaintext);

  return (
    <div className={`flex w-full flex-col ${className}`} {...props}>
      <div className="flex min-h-[44px] w-full items-stretch rounded-[14px] border border-border bg-card text-card-foreground shadow-[inset_0_0.5px_0_rgb(255_255_255/0.75)] dark:shadow-[inset_0_0.5px_0_rgb(255_255_255/0.06)]">
        {/* Full-viewport optical secret pane */}
        <div className="relative flex min-w-0 flex-1 items-stretch overflow-hidden rounded-l-[13px]">
          <DitherVeil
            ref={veilRef}
            fill
            label={label}
            revealed={revealed}
            pending={pending}
            peek={canPeek}
            toggleOnClick={false}
            autoHideMs={autoHideMs}
            hideOnBlur={hideOnBlur}
            tone={tone}
            sound={false}
            onClick={() => void handleToggle()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                void handleToggle();
              } else if (e.key === "Escape" && revealed) {
                e.preventDefault();
                void handleToggle();
              }
            }}
            role="button"
            tabIndex={0}
            aria-expanded={revealed}
            aria-label={`${label}, ${pending ? "fetching" : revealed ? "revealed, activate to hide" : "hidden, activate to reveal"}`}
            className={pending ? "" : "cursor-pointer"}
            onRevealedChange={(next) => {
              setRevealed(next);
              if (!next && onReveal && !value) {
                window.setTimeout(() => {
                  if (mountedRef.current) setFetched(null);
                }, 320);
              }
            }}
          >
            <code className="whitespace-nowrap font-mono text-[13.5px] leading-6 tracking-[-0.01em] text-foreground">
              {fullPlaintext ?? "\u00A0"}
            </code>
          </DitherVeil>
        </div>

        {/* Crisp 1px hairline instrument divider */}
        <span aria-hidden="true" className="my-2.5 w-px shrink-0 bg-border" />

        {/* Integrated Reveal/Hide + Copy controls */}
        <div className="flex shrink-0 items-center gap-0.5 px-1.5">
          <button
            type="button"
            disabled={pending}
            aria-label={revealed ? `Hide ${label}` : `Reveal ${label}`}
            aria-pressed={revealed}
            onClick={() => void handleToggle()}
            className={`relative flex size-8 cursor-pointer items-center justify-center rounded-[10px] text-muted-foreground hover:bg-accent hover:text-foreground disabled:cursor-default disabled:opacity-45 ${INTERACTION_PRESS} ${INTERACTION_FOCUS}`}
          >
            <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center" style={interactionIcon(!revealed, reduced)}>
              <Eye className="size-[15px]" strokeWidth={1.9} />
            </span>
            <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center" style={interactionIcon(revealed, reduced)}>
              <EyeOff className="size-[15px]" strokeWidth={1.9} />
            </span>
          </button>

          {copyable && (
            <button
              type="button"
              disabled={pending}
              aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
              onClick={() => void handleCopy()}
              className={`relative flex size-8 cursor-pointer items-center justify-center rounded-[10px] hover:bg-accent disabled:cursor-default disabled:opacity-45 ${
                copied ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground hover:text-foreground"
              } ${INTERACTION_PRESS} ${INTERACTION_FOCUS}`}
            >
              <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center" style={interactionIcon(!copied, reduced)}>
                <Copy className="size-[15px]" strokeWidth={1.9} />
              </span>
              <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center" style={interactionIcon(copied, reduced)}>
                <Check className="size-[15px]" strokeWidth={2.3} />
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Inline error fold when lazy onReveal() fails */}
      <div
        aria-hidden={!error || undefined}
        className={`grid ${!error ? "pointer-events-none" : ""}`}
        style={{
          gridTemplateRows: error ? "1fr" : "0fr",
          opacity: error ? 1 : 0,
          transition: reduced ? "none" : `grid-template-rows 280ms ${EASE_OUT}, opacity 200ms ${EASE_OUT}`,
        }}
      >
        <div className="min-h-0 overflow-hidden">
          <p role="alert" className="px-1 pt-1.5 text-[12px] leading-5 text-red-600 dark:text-red-400">
            {error}
          </p>
        </div>
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {copied ? `${label} copied to clipboard` : ""}
      </span>
    </div>
  );
}

export default DitherVeil;
