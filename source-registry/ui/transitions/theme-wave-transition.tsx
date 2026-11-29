"use client";

import * as React from "react";
import { flushSync } from "react-dom";

export type ThemeWaveTheme = "light" | "dark";
export type ThemeWaveMode = "scoped" | "viewport";
export type ThemeWaveDirection = "auto" | "bottom-to-top" | "top-to-bottom";
export type ResolvedThemeWaveDirection = "bottom-to-top" | "top-to-bottom";

export interface ThemeWaveOptions {
  /** Sweep duration in milliseconds (default: 950, clamped 250–2500). */
  duration?: number;
  /** CSS easing function (default: "cubic-bezier(0.5, 0, 0.35, 1)"). */
  easing?: string;
  /** Direction override; "auto" sweeps bottom-to-top for dark and top-to-bottom for light. */
  direction?: ThemeWaveDirection;
  /** Peak frosted blur radius in pixels (default: 16, clamped 0–32). */
  blur?: number;
  /** Aurora veil opacity multiplier (default: 1, clamped 0–1.4). */
  intensity?: number;
  /** Override prefers-reduced-motion detection. */
  reducedMotion?: boolean;
  /** Called when a transition starts. */
  onStart?: (nextTheme: ThemeWaveTheme) => void;
  /** Called when a transition completes or settles. */
  onComplete?: (nextTheme: ThemeWaveTheme) => void;
}

export interface TriggerThemeWaveParams extends ThemeWaveOptions {
  /** Target theme for the transition. */
  nextTheme: ThemeWaveTheme;
  /** Synchronous or async callback that commits the new theme to React state and/or DOM. */
  applyTheme: (nextTheme: ThemeWaveTheme) => void | Promise<void>;
  /** Wrap applyTheme in react-dom flushSync for atomic View Transition snapshots (default: true). */
  useFlushSync?: boolean;
}

export interface ThemeWaveController {
  trigger: (
    nextTheme: ThemeWaveTheme,
    applyTheme: (nextTheme: ThemeWaveTheme) => void | Promise<void>,
    overrides?: ThemeWaveOptions,
  ) => Promise<void>;
  isTransitioning: boolean;
  cancel: () => void;
}

export interface ThemeWaveSurfaceRenderProps {
  theme: ThemeWaveTheme;
  toggle: () => void;
  setTheme: (nextTheme: ThemeWaveTheme) => void;
  isTransitioning: boolean;
}

export interface ThemeWaveToggleProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "children" | "onChange" | "onTransitionStart"
  > {
  /** Controlled theme value. Omit to manage state internally via defaultTheme. */
  theme?: ThemeWaveTheme;
  /** Initial theme when uncontrolled (default: "dark"). */
  defaultTheme?: ThemeWaveTheme;
  /** Called with the next theme; in viewport mode, invoked synchronously inside the transition snapshot. */
  onThemeChange?: (nextTheme: ThemeWaveTheme) => void;
  /** Optional DOM mutation callback invoked alongside onThemeChange inside the transition snapshot. */
  applyTheme?: (nextTheme: ThemeWaveTheme) => void | Promise<void>;
  /** "viewport" triggers the full-viewport sweep (default); "scoped" switches without mutating documentElement. */
  mode?: ThemeWaveMode;
  duration?: number;
  easing?: string;
  direction?: ThemeWaveDirection;
  blur?: number;
  intensity?: number;
  reducedMotion?: boolean;
  onTransitionStart?: (nextTheme: ThemeWaveTheme) => void;
  onTransitionComplete?: (nextTheme: ThemeWaveTheme) => void;
  /** Optional custom button content or render function. */
  children?:
    | React.ReactNode
    | ((state: { theme: ThemeWaveTheme; isTransitioning: boolean }) => React.ReactNode);
}

export interface ThemeWaveTransitionProps extends ThemeWaveOptions {
  /** Controlled theme value. Changing this prop after mount automatically sweeps in scoped mode. */
  theme?: ThemeWaveTheme;
  /** Initial theme when uncontrolled (default: "light"). */
  defaultTheme?: ThemeWaveTheme;
  /** Called when the theme changes via user interaction inside the stage. */
  onThemeChange?: (nextTheme: ThemeWaveTheme) => void;
  /** "scoped" animates inside this container (default); "viewport" triggers full-viewport switching. */
  mode?: ThemeWaveMode;
  /** Compact layout suitable for component catalog cards. */
  compact?: boolean;
  /** Custom render function receiving { theme, toggle, setTheme, isTransitioning }. */
  renderSurface?: (props: ThemeWaveSurfaceRenderProps) => React.ReactNode;
  /** Optional children or render function. */
  children?: React.ReactNode | ((props: ThemeWaveSurfaceRenderProps) => React.ReactNode);
  /** Accessible region label for the stage. */
  label?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const THEME_WAVE_DEFAULTS = {
  duration: 950,
  easing: "cubic-bezier(0.5, 0, 0.35, 1)",
  blur: 16,
  intensity: 1,
} as const;

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  updateCallbackDone: Promise<void>;
  skipTransition?: () => void;
}

interface DocumentWithViewTransition {
  startViewTransition?: (updateCallback: () => void | Promise<void>) => ViewTransitionLike;
}

const RUNTIME_STYLE_ATTR = "data-mova-theme-wave";
const ROOT_ACTIVE_ATTR = "data-mova-theme-wave-active";
const BLUR_PORTAL_ID = "mova-theme-wave-blur-portal";
const AURORA_PORTAL_ID = "mova-theme-wave-aurora-portal";
const FALLBACK_PORTAL_ID = "mova-theme-wave-fallback-portal";

const ACCENT_DOTS = [
  "#e06c65",
  "#d59a57",
  "#59b97c",
  "#5c90f7",
  "#a25ef6",
  "#fd53bd",
] as const;

function clamp(value: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function resolveDirection(
  nextTheme: ThemeWaveTheme,
  direction: ThemeWaveDirection = "auto",
): ResolvedThemeWaveDirection {
  if (direction === "bottom-to-top" || direction === "top-to-bottom") return direction;
  return nextTheme === "dark" ? "bottom-to-top" : "top-to-bottom";
}

function prefersReducedMotion(override?: boolean): boolean {
  if (typeof override === "boolean") return override;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function sanitizeEasing(easing: string | undefined): string {
  if (!easing || typeof easing !== "string") return THEME_WAVE_DEFAULTS.easing;
  const trimmed = easing.trim();
  if (!trimmed || /[;{}<>]/.test(trimmed)) return THEME_WAVE_DEFAULTS.easing;
  return trimmed;
}

function commitWithOptionalFlushSync(
  fn: () => void | Promise<void>,
  useFlushSync: boolean,
): void | Promise<void> {
  if (!useFlushSync) return fn();
  let result: void | Promise<void> = undefined;
  try {
    flushSync(() => {
      result = fn();
    });
  } catch {
    result = fn();
  }
  return result;
}

const REVEAL_MASK_UP =
  "radial-gradient(116% 62% at 48% 100%, #000 0%, #000 78%, rgba(0,0,0,0.94) 82.5%, rgba(0,0,0,0.74) 87%, rgba(0,0,0,0.44) 91.5%, rgba(0,0,0,0.16) 95.5%, rgba(0,0,0,0.04) 98%, transparent 100%)";

const REVEAL_MASK_DOWN =
  "radial-gradient(116% 62% at 48% 0%, #000 0%, #000 78%, rgba(0,0,0,0.94) 82.5%, rgba(0,0,0,0.74) 87%, rgba(0,0,0,0.44) 91.5%, rgba(0,0,0,0.16) 95.5%, rgba(0,0,0,0.04) 98%, transparent 100%)";

const BLUR_MASK_UP =
  "radial-gradient(116% 68% at 48% 100%, transparent 54%, rgba(0,0,0,0.08) 60%, rgba(0,0,0,0.28) 65.5%, rgba(0,0,0,0.62) 71%, rgba(0,0,0,0.92) 76%, #000 79.5%, #000 84.5%, rgba(0,0,0,0.92) 88%, rgba(0,0,0,0.58) 92%, rgba(0,0,0,0.24) 95.5%, rgba(0,0,0,0.06) 98%, transparent 100%)";

const BLUR_MASK_DOWN =
  "radial-gradient(116% 68% at 48% 0%, transparent 54%, rgba(0,0,0,0.08) 60%, rgba(0,0,0,0.28) 65.5%, rgba(0,0,0,0.62) 71%, rgba(0,0,0,0.92) 76%, #000 79.5%, #000 84.5%, rgba(0,0,0,0.92) 88%, rgba(0,0,0,0.58) 92%, rgba(0,0,0,0.24) 95.5%, rgba(0,0,0,0.06) 98%, transparent 100%)";

const AURORA_EDGE_MASK =
  "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.18) 14%, rgba(0,0,0,0.72) 28%, #000 42%, #000 58%, rgba(0,0,0,0.72) 72%, rgba(0,0,0,0.18) 86%, transparent 100%)";

function auroraLobe(
  rx: number,
  ry: number,
  cx: number,
  cy: number,
  r: number,
  g: number,
  b: number,
  peak: number,
): string {
  return `radial-gradient(${rx}% ${ry}% at ${cx}% ${cy}%, rgba(${r}, ${g}, ${b}, ${peak}) 0%, rgba(${r}, ${g}, ${b}, ${(peak * 0.72).toFixed(3)}) 26%, rgba(${r}, ${g}, ${b}, ${(peak * 0.34).toFixed(3)}) 52%, rgba(${r}, ${g}, ${b}, ${(peak * 0.09).toFixed(3)}) 76%, transparent 100%)`;
}

// Base orientation: bottom-to-top (Light -> Dark).
// Multi-stop Gaussian lobes prevent linear cutoff shelves along the leading and trailing edges.
const AURORA_LOBES: ReadonlyArray<readonly [number, number, number, number, number, number, number, number]> = [
  [38, 26, 48, 26, 104, 196, 255, 0.34],
  [46, 28, 68, 34, 92, 144, 247, 0.58],
  [44, 32, 84, 48, 162, 94, 246, 0.78],
  [52, 34, 38, 48, 253, 83, 189, 0.78],
  [40, 32, 14, 57, 249, 76, 195, 0.68],
  [38, 32, 90, 58, 186, 94, 247, 0.66],
  [40, 28, 24, 65, 242, 107, 158, 0.48],
  [42, 28, 76, 66, 244, 114, 166, 0.48],
  [44, 26, 46, 62, 255, 212, 148, 0.34],
];

const AURORA_GRADIENT_UP = AURORA_LOBES.map(([rx, ry, cx, cy, r, g, b, peak]) =>
  auroraLobe(rx, ry, cx, cy, r, g, b, peak),
).join(", ");

// Exact vertical mirror (y' = 100 - y): top-to-bottom (Dark -> Light).
const AURORA_GRADIENT_DOWN = AURORA_LOBES.map(([rx, ry, cx, cy, r, g, b, peak]) =>
  auroraLobe(rx, ry, cx, 100 - cy, r, g, b, peak),
).join(", ");

const VIEWPORT_RUNTIME_CSS = `
@keyframes mova-tw-hold {
  0%, 100% { opacity: 1; }
}
@keyframes mova-tw-reveal-up {
  0% { mask-position: 0% 0%; -webkit-mask-position: 0% 0%; }
  100% { mask-position: 0% 100%; -webkit-mask-position: 0% 100%; }
}
@keyframes mova-tw-reveal-down {
  0% { mask-position: 0% 100%; -webkit-mask-position: 0% 100%; }
  100% { mask-position: 0% 0%; -webkit-mask-position: 0% 0%; }
}
@keyframes mova-tw-blur-fade {
  0% { opacity: 0; }
  12% { opacity: 1; }
  78% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes mova-tw-aurora-sweep-up {
  0% { translate: 6% 64% 0; }
  100% { translate: -10% -81% 0; }
}
@keyframes mova-tw-aurora-sweep-down {
  0% { translate: 6% -64% 0; }
  100% { translate: -10% 81% 0; }
}
@keyframes mova-tw-aurora-breathe {
  0% { scale: 1.32 0.50; opacity: 0; }
  14% { scale: 1.32 0.78; opacity: calc(0.92 * var(--mova-tw-intensity, 1)); }
  48% { scale: 1.32 1.08; opacity: var(--mova-tw-intensity, 1); }
  78% { scale: 1.32 0.94; opacity: calc(0.76 * var(--mova-tw-intensity, 1)); }
  100% { scale: 1.32 0.58; opacity: 0; }
}

html[${ROOT_ACTIVE_ATTR}] *,
html[${ROOT_ACTIVE_ATTR}] *::before,
html[${ROOT_ACTIVE_ATTR}] *::after {
  transition-duration: 0s !important;
  transition-delay: 0s !important;
}

html[${ROOT_ACTIVE_ATTR}]::view-transition {
  isolation: auto;
  pointer-events: none;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-group(root) {
  z-index: 1;
  animation: none;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-image-pair(root) {
  isolation: auto;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-old(root) {
  animation: mova-tw-hold var(--mova-tw-dur, 950ms) linear both;
  mix-blend-mode: normal;
  z-index: 1;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-new(root) {
  mix-blend-mode: normal;
  z-index: 2;
  mask-size: 100% 265%;
  -webkit-mask-size: 100% 265%;
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
}
html[${ROOT_ACTIVE_ATTR}="bottom-to-top"]::view-transition-new(root) {
  mask-image: ${REVEAL_MASK_UP};
  -webkit-mask-image: ${REVEAL_MASK_UP};
  animation: mova-tw-reveal-up var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both;
}
html[${ROOT_ACTIVE_ATTR}="top-to-bottom"]::view-transition-new(root) {
  mask-image: ${REVEAL_MASK_DOWN};
  -webkit-mask-image: ${REVEAL_MASK_DOWN};
  animation: mova-tw-reveal-down var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both;
}

#${BLUR_PORTAL_ID} {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background: rgba(255, 255, 255, 0.004);
  view-transition-name: mova-theme-wave-blur;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-group(mova-theme-wave-blur) {
  z-index: 2;
  pointer-events: none;
  backdrop-filter: blur(var(--mova-tw-blur, 16px)) saturate(1.18) brightness(1.03);
  -webkit-backdrop-filter: blur(var(--mova-tw-blur, 16px)) saturate(1.18) brightness(1.03);
  mask-size: 100% 265%;
  -webkit-mask-size: 100% 265%;
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
}
html[${ROOT_ACTIVE_ATTR}="bottom-to-top"]::view-transition-group(mova-theme-wave-blur) {
  mask-image: ${BLUR_MASK_UP};
  -webkit-mask-image: ${BLUR_MASK_UP};
  animation:
    mova-tw-reveal-up var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-blur-fade var(--mova-tw-dur, 950ms) linear both;
}
html[${ROOT_ACTIVE_ATTR}="top-to-bottom"]::view-transition-group(mova-theme-wave-blur) {
  mask-image: ${BLUR_MASK_DOWN};
  -webkit-mask-image: ${BLUR_MASK_DOWN};
  animation:
    mova-tw-reveal-down var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-blur-fade var(--mova-tw-dur, 950ms) linear both;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-image-pair(mova-theme-wave-blur) {
  isolation: auto;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-old(mova-theme-wave-blur) {
  opacity: 0;
  animation: mova-tw-hold var(--mova-tw-dur, 950ms) linear both;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-new(mova-theme-wave-blur) {
  opacity: 1;
  animation: mova-tw-hold var(--mova-tw-dur, 950ms) linear both;
}

#${AURORA_PORTAL_ID} {
  position: fixed;
  inset: 0;
  pointer-events: none;
  filter: saturate(1.06);
  mask-image: ${AURORA_EDGE_MASK};
  -webkit-mask-image: ${AURORA_EDGE_MASK};
  mask-size: 100% 100%;
  -webkit-mask-size: 100% 100%;
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
  view-transition-name: mova-theme-wave-aurora;
}
#${AURORA_PORTAL_ID}[data-dir="bottom-to-top"] {
  background: ${AURORA_GRADIENT_UP};
}
#${AURORA_PORTAL_ID}[data-dir="top-to-bottom"] {
  background: ${AURORA_GRADIENT_DOWN};
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-group(mova-theme-wave-aurora) {
  z-index: 3;
  pointer-events: none;
  overflow: visible;
  animation: mova-tw-hold var(--mova-tw-dur, 950ms) linear both;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-image-pair(mova-theme-wave-aurora) {
  isolation: auto;
}
html[${ROOT_ACTIVE_ATTR}]::view-transition-new(mova-theme-wave-aurora) {
  mix-blend-mode: normal;
  transform-origin: 50% 50%;
}
html[${ROOT_ACTIVE_ATTR}="bottom-to-top"]::view-transition-new(mova-theme-wave-aurora) {
  animation:
    mova-tw-aurora-sweep-up var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-aurora-breathe var(--mova-tw-dur, 950ms) ease-in-out both;
}
html[${ROOT_ACTIVE_ATTR}="top-to-bottom"]::view-transition-new(mova-theme-wave-aurora) {
  animation:
    mova-tw-aurora-sweep-down var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-aurora-breathe var(--mova-tw-dur, 950ms) ease-in-out both;
}

#${FALLBACK_PORTAL_ID} {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  pointer-events: none;
  overflow: hidden;
  isolation: isolate;
}
#${FALLBACK_PORTAL_ID} .mova-tw-fb-blur,
#${FALLBACK_PORTAL_ID} .mova-tw-fb-aurora {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
#${FALLBACK_PORTAL_ID} .mova-tw-fb-blur {
  backdrop-filter: blur(var(--mova-tw-blur, 16px)) saturate(1.18) brightness(1.03);
  -webkit-backdrop-filter: blur(var(--mova-tw-blur, 16px)) saturate(1.18) brightness(1.03);
  mask-size: 100% 265%;
  -webkit-mask-size: 100% 265%;
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
}
#${FALLBACK_PORTAL_ID}[data-dir="bottom-to-top"] .mova-tw-fb-blur {
  mask-image: ${BLUR_MASK_UP};
  -webkit-mask-image: ${BLUR_MASK_UP};
  animation:
    mova-tw-reveal-up var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-blur-fade var(--mova-tw-dur, 950ms) linear both;
}
#${FALLBACK_PORTAL_ID}[data-dir="top-to-bottom"] .mova-tw-fb-blur {
  mask-image: ${BLUR_MASK_DOWN};
  -webkit-mask-image: ${BLUR_MASK_DOWN};
  animation:
    mova-tw-reveal-down var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-blur-fade var(--mova-tw-dur, 950ms) linear both;
}
#${FALLBACK_PORTAL_ID} .mova-tw-fb-aurora {
  filter: saturate(1.06);
  transform-origin: 50% 50%;
  mask-image: ${AURORA_EDGE_MASK};
  -webkit-mask-image: ${AURORA_EDGE_MASK};
  mask-size: 100% 100%;
  -webkit-mask-size: 100% 100%;
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
}
#${FALLBACK_PORTAL_ID}[data-dir="bottom-to-top"] .mova-tw-fb-aurora {
  background: ${AURORA_GRADIENT_UP};
  animation:
    mova-tw-aurora-sweep-up var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-aurora-breathe var(--mova-tw-dur, 950ms) ease-in-out both;
}
#${FALLBACK_PORTAL_ID}[data-dir="top-to-bottom"] .mova-tw-fb-aurora {
  background: ${AURORA_GRADIENT_DOWN};
  animation:
    mova-tw-aurora-sweep-down var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-aurora-breathe var(--mova-tw-dur, 950ms) ease-in-out both;
}
`;

function ensureViewportRuntimeStyle(): void {
  if (typeof document === "undefined") return;
  const existing = document.head.querySelector(`style[${RUNTIME_STYLE_ATTR}="true"]`);
  if (existing) return;
  const style = document.createElement("style");
  style.setAttribute(RUNTIME_STYLE_ATTR, "true");
  style.textContent = VIEWPORT_RUNTIME_CSS;
  document.head.appendChild(style);
}

interface ActiveViewportRun {
  id: number;
  cleanup: () => void;
}

let nextViewportRunId = 0;
let activeViewportRun: ActiveViewportRun | null = null;

function removeTransientViewportNodes(): void {
  if (typeof document === "undefined") return;
  for (const id of [BLUR_PORTAL_ID, AURORA_PORTAL_ID, FALLBACK_PORTAL_ID]) {
    document.getElementById(id)?.remove();
  }
}

function clearRootTransitionState(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.removeAttribute(ROOT_ACTIVE_ATTR);
  root.style.removeProperty("--mova-tw-dur");
  root.style.removeProperty("--mova-tw-ease");
  root.style.removeProperty("--mova-tw-blur");
  root.style.removeProperty("--mova-tw-intensity");
}

/** Cancels any in-flight full-viewport theme wave transition and cleans up transient DOM state. */
export function cancelThemeWaveTransition(): void {
  if (activeViewportRun) {
    const current = activeViewportRun;
    activeViewportRun = null;
    current.cleanup();
  } else {
    removeTransientViewportNodes();
    clearRootTransitionState();
  }
}

/**
 * Triggers a full-viewport luminous aurora theme transition synchronized with the View Transitions API
 * (with an automatic fixed-curtain fallback when startViewTransition is unavailable).
 */
export function triggerThemeWaveTransition(params: TriggerThemeWaveParams): Promise<void> {
  return runViewportThemeWaveTransition(params);
}

async function runViewportThemeWaveTransition(params: TriggerThemeWaveParams): Promise<void> {
  const {
    nextTheme,
    applyTheme,
    useFlushSync = true,
    duration: rawDuration,
    easing: rawEasing,
    direction: rawDirection = "auto",
    blur: rawBlur,
    intensity: rawIntensity,
    reducedMotion: reducedMotionOverride,
    onStart,
    onComplete,
  } = params;

  const duration = clamp(rawDuration, 250, 2500, THEME_WAVE_DEFAULTS.duration);
  const easing = sanitizeEasing(rawEasing);
  const blur = clamp(rawBlur, 0, 32, THEME_WAVE_DEFAULTS.blur);
  const intensity = clamp(rawIntensity, 0, 1.4, THEME_WAVE_DEFAULTS.intensity);
  const resolvedDirection = resolveDirection(nextTheme, rawDirection);

  // Cancel any in-flight viewport sweep before starting the next run.
  cancelThemeWaveTransition();

  if (typeof document === "undefined") {
    onStart?.(nextTheme);
    await applyTheme(nextTheme);
    onComplete?.(nextTheme);
    return;
  }

  const reduced = prefersReducedMotion(reducedMotionOverride);
  if (reduced) {
    ensureViewportRuntimeStyle();
    const root = document.documentElement;
    root.setAttribute(ROOT_ACTIVE_ATTR, resolvedDirection);
    onStart?.(nextTheme);
    try {
      await commitWithOptionalFlushSync(() => applyTheme(nextTheme), useFlushSync);
    } finally {
      clearRootTransitionState();
      onComplete?.(nextTheme);
    }
    return;
  }

  ensureViewportRuntimeStyle();

  const runId = ++nextViewportRunId;
  const root = document.documentElement;
  root.style.setProperty("--mova-tw-dur", `${duration}ms`);
  root.style.setProperty("--mova-tw-ease", easing);
  root.style.setProperty("--mova-tw-blur", `${blur}px`);
  root.style.setProperty("--mova-tw-intensity", `${intensity}`);
  root.setAttribute(ROOT_ACTIVE_ATTR, resolvedDirection);

  const doc = document as unknown as DocumentWithViewTransition;

  if (typeof doc.startViewTransition === "function") {
    let settled = false;
    let vt: ViewTransitionLike | null = null;
    let failsafeTimer: ReturnType<typeof setTimeout> | undefined;

    const finalize = (skipVt: boolean) => {
      if (settled) return;
      settled = true;
      if (failsafeTimer !== undefined) clearTimeout(failsafeTimer);
      if (skipVt) {
        try {
          vt?.skipTransition?.();
        } catch {
          // Ignore already-finished View Transitions.
        }
      }
      if (activeViewportRun?.id === runId) {
        activeViewportRun = null;
      }
      removeTransientViewportNodes();
      clearRootTransitionState();
    };

    activeViewportRun = { id: runId, cleanup: () => finalize(true) };
    onStart?.(nextTheme);

    try {
      vt = doc.startViewTransition(() => {
        const result = commitWithOptionalFlushSync(() => applyTheme(nextTheme), useFlushSync);
        if (activeViewportRun?.id === runId && document.body) {
          removeTransientViewportNodes();
          if (blur > 0) {
            const blurEl = document.createElement("div");
            blurEl.id = BLUR_PORTAL_ID;
            blurEl.setAttribute("aria-hidden", "true");
            document.body.appendChild(blurEl);
          }
          if (intensity > 0) {
            const auroraEl = document.createElement("div");
            auroraEl.id = AURORA_PORTAL_ID;
            auroraEl.setAttribute("aria-hidden", "true");
            auroraEl.setAttribute("data-dir", resolvedDirection);
            document.body.appendChild(auroraEl);
          }
        }
        return result;
      });

      const completion = new Promise<void>((resolve) => {
        failsafeTimer = setTimeout(() => {
          finalize(true);
          resolve();
        }, duration + 260);

        vt?.finished
          .catch(() => {
            // Skipped or interrupted transitions still require cleanup.
          })
          .finally(() => {
            finalize(false);
            resolve();
          });
      });

      await completion;
    } catch {
      finalize(false);
      await commitWithOptionalFlushSync(() => applyTheme(nextTheme), useFlushSync);
    } finally {
      onComplete?.(nextTheme);
    }
    return;
  }

  // Graceful fallback when document.startViewTransition is unavailable.
  let settled = false;
  let swapTimer: ReturnType<typeof setTimeout> | undefined;
  let endTimer: ReturnType<typeof setTimeout> | undefined;
  let resolvePromise: (() => void) | null = null;

  const finalize = () => {
    if (settled) return;
    settled = true;
    if (swapTimer !== undefined) clearTimeout(swapTimer);
    if (endTimer !== undefined) clearTimeout(endTimer);
    if (activeViewportRun?.id === runId) {
      activeViewportRun = null;
    }
    removeTransientViewportNodes();
    clearRootTransitionState();
    resolvePromise?.();
  };

  activeViewportRun = { id: runId, cleanup: finalize };
  onStart?.(nextTheme);

  const portal = document.createElement("div");
  portal.id = FALLBACK_PORTAL_ID;
  portal.setAttribute("aria-hidden", "true");
  portal.setAttribute("data-dir", resolvedDirection);

  if (blur > 0) {
    const blurLayer = document.createElement("div");
    blurLayer.className = "mova-tw-fb-blur";
    portal.appendChild(blurLayer);
  }
  if (intensity > 0) {
    const auroraLayer = document.createElement("div");
    auroraLayer.className = "mova-tw-fb-aurora";
    portal.appendChild(auroraLayer);
  }
  document.body?.appendChild(portal);

  await new Promise<void>((resolve) => {
    resolvePromise = resolve;
    swapTimer = setTimeout(() => {
      if (settled) return;
      void commitWithOptionalFlushSync(() => applyTheme(nextTheme), useFlushSync);
    }, Math.round(duration * 0.44));

    endTimer = setTimeout(() => {
      finalize();
    }, duration + 40);
  });

  onComplete?.(nextTheme);
}

/**
 * Headless React hook for wiring any custom control (header button, mobile drawer row, keyboard shortcut)
 * to the full-viewport ThemeWaveTransition engine.
 */
export function useThemeWaveTransition(defaultOptions: ThemeWaveOptions = {}): ThemeWaveController {
  const [isTransitioning, setIsTransitioning] = React.useState(false);
  const mountedRef = React.useRef(true);
  const optionsRef = React.useRef(defaultOptions);
  optionsRef.current = defaultOptions;

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const cancel = React.useCallback(() => {
    cancelThemeWaveTransition();
    if (mountedRef.current) setIsTransitioning(false);
  }, []);

  const trigger = React.useCallback(
    async (
      nextTheme: ThemeWaveTheme,
      applyTheme: (theme: ThemeWaveTheme) => void | Promise<void>,
      overrides: ThemeWaveOptions = {},
    ) => {
      const merged: ThemeWaveOptions = { ...optionsRef.current, ...overrides };
      if (mountedRef.current) setIsTransitioning(true);
      try {
        await triggerThemeWaveTransition({
          ...merged,
          nextTheme,
          applyTheme,
        });
      } finally {
        if (mountedRef.current) setIsTransitioning(false);
      }
    },
    [],
  );

  return { trigger, isTransitioning, cancel };
}

function SunMoonGlyph({ theme }: { theme: ThemeWaveTheme }) {
  const isDark = theme === "dark";
  return (
    <span className="mova-tw-glyph" data-theme={theme} aria-hidden="true">
      <svg
        className="mova-tw-glyph-sun"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          opacity: isDark ? 1 : 0,
          transform: isDark ? "scale(1) rotate(0deg)" : "scale(0.55) rotate(-75deg)",
        }}
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
      <svg
        className="mova-tw-glyph-moon"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          opacity: isDark ? 0 : 1,
          transform: isDark ? "scale(0.55) rotate(75deg)" : "scale(1) rotate(0deg)",
        }}
      >
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </svg>
    </span>
  );
}

/**
 * Compact, accessible 36x36 circular theme toggle button wired directly to the ThemeWaveTransition engine.
 * Drop into any navbar or drawer in `mode="viewport"` (default) or `mode="scoped"`.
 */
export function ThemeWaveToggle({
  theme: controlledTheme,
  defaultTheme = "dark",
  onThemeChange,
  applyTheme,
  mode = "viewport",
  duration,
  easing,
  direction,
  blur,
  intensity,
  reducedMotion,
  onTransitionStart,
  onTransitionComplete,
  children,
  className = "",
  onClick,
  "aria-label": ariaLabel,
  "aria-pressed": ariaPressed,
  type = "button",
  ...rest
}: ThemeWaveToggleProps) {
  const [uncontrolledTheme, setUncontrolledTheme] = React.useState<ThemeWaveTheme>(defaultTheme);
  const currentTheme = controlledTheme ?? uncontrolledTheme;
  const { trigger, isTransitioning } = useThemeWaveTransition({
    duration,
    easing,
    direction,
    blur,
    intensity,
    reducedMotion,
    onStart: onTransitionStart,
    onComplete: onTransitionComplete,
  });

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    const nextTheme: ThemeWaveTheme = currentTheme === "dark" ? "light" : "dark";
    const commit = async () => {
      if (controlledTheme === undefined) {
        setUncontrolledTheme(nextTheme);
      }
      onThemeChange?.(nextTheme);
      await applyTheme?.(nextTheme);
    };

    if (mode === "viewport") {
      void trigger(nextTheme, commit);
    } else {
      void commit();
    }
  };

  const resolvedAriaLabel =
    ariaLabel ?? `Switch to ${currentTheme === "dark" ? "light" : "dark"} theme`;
  const resolvedAriaPressed = ariaPressed ?? currentTheme === "dark";

  return (
    <>
      <style>{TOGGLE_CSS}</style>
      <button
        {...rest}
        type={type}
        className={`mova-tw-toggle ${className}`.trim()}
        data-theme={currentTheme}
        data-transitioning={isTransitioning ? "true" : "false"}
        aria-label={resolvedAriaLabel}
        aria-pressed={resolvedAriaPressed}
        onClick={handleClick}
      >
        {typeof children === "function"
          ? children({ theme: currentTheme, isTransitioning })
          : children ?? <SunMoonGlyph theme={currentTheme} />}
      </button>
    </>
  );
}

interface ScopedDefaultSurfaceProps {
  theme: ThemeWaveTheme;
  compact: boolean;
  interactive: boolean;
  isTransitioning: boolean;
  onToggle: () => void;
  onSelect: (next: ThemeWaveTheme) => void;
}

function ScopedDefaultSurface({
  theme,
  compact,
  interactive,
  isTransitioning,
  onToggle,
  onSelect,
}: ScopedDefaultSurfaceProps) {
  const isDark = theme === "dark";
  return (
    <div
      className={`mova-tw-demo${compact ? " is-compact" : ""}`}
      data-theme={theme}
    >
      <header className="mova-tw-demo-head">
        <div className="mova-tw-demo-heading">
          <h3 className="mova-tw-demo-title">Appearance</h3>
          {!compact && (
            <p className="mova-tw-demo-sub">
              {isDark ? "Dark surface active" : "Light surface active"}
            </p>
          )}
        </div>
        <button
          type="button"
          className="mova-tw-toggle mova-tw-demo-btn"
          data-theme={theme}
          data-transitioning={isTransitioning ? "true" : "false"}
          tabIndex={interactive ? 0 : -1}
          aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
          aria-pressed={isDark}
          onClick={interactive ? onToggle : undefined}
        >
          <SunMoonGlyph theme={theme} />
        </button>
      </header>

      <div className="mova-tw-demo-card">
        <div className="mova-tw-demo-row">
          <div className="mova-tw-demo-meta">
            <span className="mova-tw-demo-label">Theme</span>
            {!compact && (
              <span className="mova-tw-demo-hint">
                Bottom-up for dark, top-down for light
              </span>
            )}
          </div>
          <div className="mova-tw-demo-segment" role="group" aria-label="Theme selection">
            <button
              type="button"
              className="mova-tw-demo-pill"
              data-active={!isDark ? "true" : "false"}
              aria-pressed={!isDark}
              tabIndex={interactive ? 0 : -1}
              onClick={interactive ? () => onSelect("light") : undefined}
            >
              Light
            </button>
            <button
              type="button"
              className="mova-tw-demo-pill"
              data-active={isDark ? "true" : "false"}
              aria-pressed={isDark}
              tabIndex={interactive ? 0 : -1}
              onClick={interactive ? () => onSelect("dark") : undefined}
            >
              Dark
            </button>
          </div>
        </div>

        <div className="mova-tw-demo-divider" />

        <div className="mova-tw-demo-row">
          <div className="mova-tw-demo-meta">
            <span className="mova-tw-demo-label">Accent palette</span>
            {!compact && (
              <span className="mova-tw-demo-hint">
                Refracts softly through the frosted seam
              </span>
            )}
          </div>
          <div className="mova-tw-demo-dots" aria-hidden="true">
            {ACCENT_DOTS.map((color, index) => (
              <span
                key={color}
                className="mova-tw-demo-dot"
                data-selected={index === 4 ? "true" : "false"}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Luminous aurora theme-switching transition component.
 * Supports both `mode="scoped"` (contained preview stage for catalog/playgrounds without touching `<html>`)
 * and `mode="viewport"` (full-viewport View Transitions API + curtain fallback).
 */
export function ThemeWaveTransition({
  theme: controlledTheme,
  defaultTheme = "light",
  onThemeChange,
  mode = "scoped",
  compact = false,
  duration: rawDuration,
  easing: rawEasing,
  direction: rawDirection = "auto",
  blur: rawBlur,
  intensity: rawIntensity,
  reducedMotion: reducedMotionOverride,
  onStart,
  onComplete,
  renderSurface,
  children,
  label = "Theme wave transition",
  className = "",
  style,
}: ThemeWaveTransitionProps = {}) {
  const duration = clamp(rawDuration, 250, 2500, THEME_WAVE_DEFAULTS.duration);
  const easing = sanitizeEasing(rawEasing);
  const blur = clamp(rawBlur, 0, 32, compact ? 12 : THEME_WAVE_DEFAULTS.blur);
  const intensity = clamp(rawIntensity, 0, 1.4, THEME_WAVE_DEFAULTS.intensity);

  const [uncontrolledTheme, setUncontrolledTheme] = React.useState<ThemeWaveTheme>(defaultTheme);
  const activeTheme = controlledTheme ?? uncontrolledTheme;

  const [outgoingTheme, setOutgoingTheme] = React.useState<ThemeWaveTheme | null>(null);
  const [activeDirection, setActiveDirection] = React.useState<ResolvedThemeWaveDirection>(
    resolveDirection(activeTheme, rawDirection),
  );
  const [transitionKey, setTransitionKey] = React.useState(0);
  const [announcement, setAnnouncement] = React.useState("");

  const viewport = useThemeWaveTransition({
    duration,
    easing,
    direction: rawDirection,
    blur,
    intensity,
    reducedMotion: reducedMotionOverride,
    onStart,
    onComplete,
  });

  const previousThemeRef = React.useRef<ThemeWaveTheme>(activeTheme);
  const scopedTimerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scopedRunIdRef = React.useRef(0);
  const onStartRef = React.useRef(onStart);
  const onCompleteRef = React.useRef(onComplete);
  onStartRef.current = onStart;
  onCompleteRef.current = onComplete;

  const clearScopedTimer = React.useCallback(() => {
    if (scopedTimerRef.current !== undefined) {
      clearTimeout(scopedTimerRef.current);
      scopedTimerRef.current = undefined;
    }
  }, []);

  React.useEffect(() => clearScopedTimer, [clearScopedTimer]);

  const startScopedSweep = React.useCallback(
    (fromTheme: ThemeWaveTheme, toTheme: ThemeWaveTheme) => {
      clearScopedTimer();
      const runId = ++scopedRunIdRef.current;
      const nextDirection = resolveDirection(toTheme, rawDirection);
      setAnnouncement(toTheme === "dark" ? "Dark theme active" : "Light theme active");

      if (prefersReducedMotion(reducedMotionOverride)) {
        setOutgoingTheme(null);
        onStartRef.current?.(toTheme);
        onCompleteRef.current?.(toTheme);
        return;
      }

      setOutgoingTheme(fromTheme);
      setActiveDirection(nextDirection);
      setTransitionKey((count) => count + 1);
      onStartRef.current?.(toTheme);

      scopedTimerRef.current = setTimeout(() => {
        if (scopedRunIdRef.current !== runId) return;
        scopedTimerRef.current = undefined;
        setOutgoingTheme(null);
        onCompleteRef.current?.(toTheme);
      }, duration + 32);
    },
    [clearScopedTimer, duration, rawDirection, reducedMotionOverride],
  );

  // Trigger scoped sweep automatically whenever controlled `theme` prop changes after mount.
  React.useEffect(() => {
    const prev = previousThemeRef.current;
    if (prev === activeTheme) return;
    previousThemeRef.current = activeTheme;
    if (mode === "scoped") {
      startScopedSweep(prev, activeTheme);
    }
  }, [activeTheme, mode, startScopedSweep]);

  const setTheme = React.useCallback(
    (nextTheme: ThemeWaveTheme) => {
      if (nextTheme === activeTheme) return;

      if (mode === "viewport") {
        void viewport.trigger(nextTheme, () => {
          previousThemeRef.current = nextTheme;
          if (controlledTheme === undefined) {
            setUncontrolledTheme(nextTheme);
          }
          onThemeChange?.(nextTheme);
        });
        setAnnouncement(nextTheme === "dark" ? "Dark theme active" : "Light theme active");
        return;
      }

      if (controlledTheme === undefined) {
        const prev = activeTheme;
        previousThemeRef.current = nextTheme;
        setUncontrolledTheme(nextTheme);
        startScopedSweep(prev, nextTheme);
      }
      onThemeChange?.(nextTheme);
    },
    [activeTheme, controlledTheme, mode, onThemeChange, startScopedSweep, viewport],
  );

  const toggle = React.useCallback(() => {
    setTheme(activeTheme === "dark" ? "light" : "dark");
  }, [activeTheme, setTheme]);

  const isTransitioning = mode === "viewport" ? viewport.isTransitioning : outgoingTheme !== null;
  const stageId = React.useId().replace(/:/g, "");

  const renderContent = (surfaceTheme: ThemeWaveTheme, interactive: boolean) => {
    const renderProps: ThemeWaveSurfaceRenderProps = {
      theme: surfaceTheme,
      toggle: interactive ? toggle : () => {},
      setTheme: interactive ? setTheme : () => {},
      isTransitioning,
    };
    if (renderSurface) return renderSurface(renderProps);
    if (typeof children === "function") return children(renderProps);
    if (children !== undefined) return children;
    return (
      <ScopedDefaultSurface
        theme={surfaceTheme}
        compact={compact}
        interactive={interactive}
        isTransitioning={isTransitioning}
        onToggle={toggle}
        onSelect={setTheme}
      />
    );
  };

  const stageStyle = {
    "--mova-tw-dur": `${duration}ms`,
    "--mova-tw-ease": easing,
    "--mova-tw-blur": `${blur}px`,
    "--mova-tw-intensity": `${intensity}`,
    ...style,
  } as React.CSSProperties;

  return (
    <section
      id={`mova-tw-${stageId}`}
      className={`mova-tw-stage${compact ? " is-compact" : ""} ${className}`.trim()}
      data-theme={activeTheme}
      data-mode={mode}
      data-transitioning={isTransitioning ? "true" : "false"}
      data-direction={activeDirection}
      aria-label={label}
      style={stageStyle}
    >
      <style>{TOGGLE_CSS + STAGE_CSS}</style>

      {mode === "scoped" && outgoingTheme !== null ? (
        <>
          {/* Layer 1: Frozen outgoing theme */}
          <div className="mova-tw-layer mova-tw-layer-old" aria-hidden="true">
            {renderContent(outgoingTheme, false)}
          </div>

          {/* Layer 2: Incoming theme revealed through the arched soft-feathered mask */}
          <div
            key={`in-${transitionKey}`}
            className="mova-tw-layer mova-tw-layer-new"
            data-dir={activeDirection}
          >
            {renderContent(activeTheme, true)}
          </div>

          {/* Layer 3: Co-traveling frosted Gaussian blur refraction veil (~30% H) */}
          {blur > 0 && (
            <div
              key={`blur-${transitionKey}`}
              className="mova-tw-layer mova-tw-layer-blur"
              data-dir={activeDirection}
              aria-hidden="true"
            />
          )}

          {/* Layer 4: Multi-lobed iridescent aurora cloud (~62% H) */}
          {intensity > 0 && (
            <div className="mova-tw-layer-aurora-wrap" aria-hidden="true">
              <div
                key={`aurora-${transitionKey}`}
                className="mova-tw-layer mova-tw-layer-aurora"
                data-dir={activeDirection}
              />
            </div>
          )}
        </>
      ) : (
        <div className="mova-tw-layer mova-tw-layer-idle">
          {renderContent(activeTheme, true)}
        </div>
      )}

      <span className="mova-tw-sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </section>
  );
}

const TOGGLE_CSS = `
:where(.mova-tw-toggle) {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 9999px;
  border: 1px solid rgba(128, 128, 138, 0.24);
  background: rgba(255, 255, 255, 0.85);
  color: #17171a;
  cursor: pointer;
  flex-shrink: 0;
  box-sizing: border-box;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease, transform 150ms ease;
}
:where(.mova-tw-toggle[data-theme="dark"]) {
  background: rgba(28, 28, 32, 0.88);
  border-color: rgba(255, 255, 255, 0.14);
  color: #f4f4f6;
}
:where(.mova-tw-toggle:hover) {
  border-color: rgba(128, 128, 138, 0.44);
}
:where(.mova-tw-toggle:active) {
  transform: scale(0.94);
}
:where(.mova-tw-toggle:focus-visible) {
  outline: 2px solid #5c90f7;
  outline-offset: 2px;
}
.mova-tw-glyph {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
}
.mova-tw-glyph-sun,
.mova-tw-glyph-moon {
  position: absolute;
  inset: 0;
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
@media (prefers-reduced-motion: reduce) {
  :where(.mova-tw-toggle),
  .mova-tw-glyph-sun,
  .mova-tw-glyph-moon {
    transition: none !important;
  }
}
`;

const STAGE_CSS = `
@keyframes mova-tw-scoped-reveal-up {
  0% { mask-position: 0% 0%; -webkit-mask-position: 0% 0%; }
  100% { mask-position: 0% 100%; -webkit-mask-position: 0% 100%; }
}
@keyframes mova-tw-scoped-reveal-down {
  0% { mask-position: 0% 100%; -webkit-mask-position: 0% 100%; }
  100% { mask-position: 0% 0%; -webkit-mask-position: 0% 0%; }
}
@keyframes mova-tw-scoped-blur-fade {
  0% { opacity: 0; }
  12% { opacity: 1; }
  78% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes mova-tw-scoped-aurora-up {
  0% { translate: 6% 64% 0; }
  100% { translate: -10% -81% 0; }
}
@keyframes mova-tw-scoped-aurora-down {
  0% { translate: 6% -64% 0; }
  100% { translate: -10% 81% 0; }
}
@keyframes mova-tw-scoped-aurora-breathe {
  0% { scale: 1.32 0.50; opacity: 0; }
  14% { scale: 1.32 0.78; opacity: calc(0.92 * var(--mova-tw-intensity, 1)); }
  48% { scale: 1.32 1.08; opacity: var(--mova-tw-intensity, 1); }
  78% { scale: 1.32 0.94; opacity: calc(0.76 * var(--mova-tw-intensity, 1)); }
  100% { scale: 1.32 0.58; opacity: 0; }
}

.mova-tw-stage {
  --mova-tw-radius: 16px;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  overflow: clip;
  clip-path: inset(0 round var(--mova-tw-radius, 16px));
  width: 100%;
  border-radius: var(--mova-tw-radius, 16px);
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
}
.mova-tw-stage * {
  box-sizing: border-box;
}
.mova-tw-layer-idle {
  position: relative;
  z-index: 1;
  border-radius: inherit;
}
.mova-tw-layer-old {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
  pointer-events: none;
  user-select: none;
}
.mova-tw-layer-new {
  position: relative;
  z-index: 2;
  border-radius: inherit;
  mask-size: 100% 265%;
  -webkit-mask-size: 100% 265%;
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
}
.mova-tw-layer-new[data-dir="bottom-to-top"] {
  mask-image: ${REVEAL_MASK_UP};
  -webkit-mask-image: ${REVEAL_MASK_UP};
  animation: mova-tw-scoped-reveal-up var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both;
}
.mova-tw-layer-new[data-dir="top-to-bottom"] {
  mask-image: ${REVEAL_MASK_DOWN};
  -webkit-mask-image: ${REVEAL_MASK_DOWN};
  animation: mova-tw-scoped-reveal-down var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both;
}
.mova-tw-layer-blur {
  position: absolute;
  inset: 0;
  z-index: 3;
  border-radius: inherit;
  pointer-events: none;
  backdrop-filter: blur(var(--mova-tw-blur, 16px)) saturate(1.18) brightness(1.03);
  -webkit-backdrop-filter: blur(var(--mova-tw-blur, 16px)) saturate(1.18) brightness(1.03);
  mask-size: 100% 265%;
  -webkit-mask-size: 100% 265%;
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
}
.mova-tw-layer-blur[data-dir="bottom-to-top"] {
  mask-image: ${BLUR_MASK_UP};
  -webkit-mask-image: ${BLUR_MASK_UP};
  animation:
    mova-tw-scoped-reveal-up var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-scoped-blur-fade var(--mova-tw-dur, 950ms) linear both;
}
.mova-tw-layer-blur[data-dir="top-to-bottom"] {
  mask-image: ${BLUR_MASK_DOWN};
  -webkit-mask-image: ${BLUR_MASK_DOWN};
  animation:
    mova-tw-scoped-reveal-down var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-scoped-blur-fade var(--mova-tw-dur, 950ms) linear both;
}
.mova-tw-layer-aurora-wrap {
  position: absolute;
  inset: 0;
  z-index: 4;
  border-radius: inherit;
  overflow: hidden;
  overflow: clip;
  pointer-events: none;
}
.mova-tw-layer-aurora {
  position: absolute;
  inset: -18% -12%;
  pointer-events: none;
  filter: saturate(1.06);
  transform-origin: 50% 50%;
  mask-image: ${AURORA_EDGE_MASK};
  -webkit-mask-image: ${AURORA_EDGE_MASK};
  mask-size: 100% 100%;
  -webkit-mask-size: 100% 100%;
  mask-repeat: no-repeat;
  -webkit-mask-repeat: no-repeat;
}
.mova-tw-layer-aurora[data-dir="bottom-to-top"] {
  background: ${AURORA_GRADIENT_UP};
  animation:
    mova-tw-scoped-aurora-up var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-scoped-aurora-breathe var(--mova-tw-dur, 950ms) ease-in-out both;
}
.mova-tw-layer-aurora[data-dir="top-to-bottom"] {
  background: ${AURORA_GRADIENT_DOWN};
  animation:
    mova-tw-scoped-aurora-down var(--mova-tw-dur, 950ms) var(--mova-tw-ease, cubic-bezier(0.5, 0, 0.35, 1)) both,
    mova-tw-scoped-aurora-breathe var(--mova-tw-dur, 950ms) ease-in-out both;
}

/* Built-in default Appearance preview surface */
.mova-tw-demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
  min-height: 256px;
  background: #f5f5f7;
  color: #141416;
  border: 1px solid rgba(20, 20, 22, 0.08);
  border-radius: inherit;
}
.mova-tw-demo[data-theme="dark"] {
  background: #141416;
  color: #f5f5f7;
  border-color: rgba(255, 255, 255, 0.09);
}
.mova-tw-demo.is-compact {
  gap: 12px;
  padding: 14px;
  min-height: 176px;
}
.mova-tw-demo-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.mova-tw-demo-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.mova-tw-demo-title {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -0.02em;
}
.mova-tw-demo.is-compact .mova-tw-demo-title {
  font-size: 14px;
}
.mova-tw-demo-sub {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: rgba(20, 20, 22, 0.56);
}
.mova-tw-demo[data-theme="dark"] .mova-tw-demo-sub {
  color: rgba(245, 245, 247, 0.56);
}
.mova-tw-demo-card {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid rgba(20, 20, 22, 0.08);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
}
.mova-tw-demo[data-theme="dark"] .mova-tw-demo-card {
  background: #1d1d20;
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: none;
}
.mova-tw-demo-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
}
.mova-tw-demo.is-compact .mova-tw-demo-row {
  padding: 10px 12px;
}
.mova-tw-demo-divider {
  height: 1px;
  margin: 0 16px;
  background: rgba(20, 20, 22, 0.07);
}
.mova-tw-demo[data-theme="dark"] .mova-tw-demo-divider {
  background: rgba(255, 255, 255, 0.07);
}
.mova-tw-demo.is-compact .mova-tw-demo-divider {
  margin: 0 12px;
}
.mova-tw-demo-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.mova-tw-demo-label {
  font-size: 13px;
  font-weight: 550;
  line-height: 1.35;
}
.mova-tw-demo.is-compact .mova-tw-demo-label {
  font-size: 12px;
}
.mova-tw-demo-hint {
  font-size: 11px;
  line-height: 1.35;
  color: rgba(20, 20, 22, 0.52);
}
.mova-tw-demo[data-theme="dark"] .mova-tw-demo-hint {
  color: rgba(245, 245, 247, 0.52);
}
.mova-tw-demo-segment {
  display: inline-flex;
  padding: 2px;
  gap: 2px;
  border-radius: 8px;
  background: rgba(20, 20, 22, 0.06);
  flex-shrink: 0;
}
.mova-tw-demo[data-theme="dark"] .mova-tw-demo-segment {
  background: rgba(255, 255, 255, 0.07);
}
.mova-tw-demo-pill {
  border: 0;
  margin: 0;
  padding: 4px 10px;
  border-radius: 6px;
  font: 500 12px/1.3 inherit;
  color: rgba(20, 20, 22, 0.62);
  background: transparent;
  cursor: pointer;
}
.mova-tw-demo[data-theme="dark"] .mova-tw-demo-pill {
  color: rgba(245, 245, 247, 0.62);
}
.mova-tw-demo-pill[data-active="true"] {
  background: #ffffff;
  color: #141416;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}
.mova-tw-demo[data-theme="dark"] .mova-tw-demo-pill[data-active="true"] {
  background: #2f2f35;
  color: #f5f5f7;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.32);
}
.mova-tw-demo-pill:focus-visible {
  outline: 2px solid #5c90f7;
  outline-offset: 1px;
}
.mova-tw-demo-dots {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.mova-tw-demo.is-compact .mova-tw-demo-dots {
  gap: 6px;
}
.mova-tw-demo-dot {
  width: 14px;
  height: 14px;
  border-radius: 9999px;
}
.mova-tw-demo.is-compact .mova-tw-demo-dot {
  width: 12px;
  height: 12px;
}
.mova-tw-demo-dot[data-selected="true"] {
  box-shadow: 0 0 0 2px #ffffff, 0 0 0 3.5px rgba(162, 94, 246, 0.85);
}
.mova-tw-demo[data-theme="dark"] .mova-tw-demo-dot[data-selected="true"] {
  box-shadow: 0 0 0 2px #1d1d20, 0 0 0 3.5px rgba(162, 94, 246, 0.9);
}

.mova-tw-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

@media (prefers-reduced-motion: reduce) {
  .mova-tw-layer-new,
  .mova-tw-layer-blur,
  .mova-tw-layer-aurora {
    animation: none !important;
  }
}
`;

export default ThemeWaveTransition;
