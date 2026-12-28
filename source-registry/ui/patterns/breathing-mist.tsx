"use client";

import * as React from "react";

export type BreathingMistPresetId =
  | "optimus-peach"
  | "glacier-mist"
  | "sakura-silk"
  | "citrus-sun"
  | "wisteria-air"
  | "matcha-dew"
  | "coral-dawn"
  | "honey-champagne"
  | "lagoon-breeze"
  | "rose-quartz";

export type BreathingMistVariant = "ambient" | "bloom" | "horizon";
export type BreathingMistTheme = "light" | "dark";
export type BreathingMistSpeed = "slow" | "normal" | "brisk" | number;
export type BreathingMistIntensity = "soft" | "balanced" | "vivid";
export type BreathingMistHoverEffect =
  | "none"
  | "attract"
  | "disperse"
  | "sheen"
  | "bloom";

export interface BreathingMistHoverEffectOption {
  readonly id: BreathingMistHoverEffect;
  readonly name: string;
  readonly description: string;
}

export const BREATHING_MIST_HOVER_EFFECTS: readonly BreathingMistHoverEffectOption[] = [
  {
    id: "none",
    name: "Off",
    description: "Pure continuous ambient mist with no hover coupling.",
  },
  {
    id: "attract",
    name: "Attract",
    description: "Spring-damped mist particles pull and merge with nearby background clouds.",
  },
  {
    id: "disperse",
    name: "Disperse",
    description: "Viscous pointer wake gently parts and swirls surrounding mist clouds.",
  },
  {
    id: "sheen",
    name: "Sheen",
    description: "Velocity-sheared clouds with inertia-damped prismatic mist refraction.",
  },
  {
    id: "bloom",
    name: "Bloom",
    description: "Harmonic cloud expansion with softly orbiting mist motes and edge glow.",
  },
] as const;

export type BreathingMistColors = readonly [string, string, string];

export interface BreathingMistPreset {
  readonly id: BreathingMistPresetId;
  readonly name: string;
  readonly eyebrow: string;
  readonly tagline: string;
  readonly colors: BreathingMistColors;
  readonly darkColors: BreathingMistColors;
  readonly baseLight: string;
  readonly baseDark: string;
}

export const BREATHING_MIST_PRESETS: readonly BreathingMistPreset[] = [
  {
    id: "optimus-peach",
    name: "Optimus Peach",
    eyebrow: "OPTIMUS CLOUD · DAYLIGHT",
    tagline: "Warm rose blush and sunlit apricot floating on pure white.",
    colors: ["#FFABAB", "#FE9E8E", "#FB9D6A"],
    darkColors: ["#D96B74", "#DE6B58", "#D97B42"],
    baseLight: "#FFFFFF",
    baseDark: "#0B0A0D",
  },
  {
    id: "glacier-mist",
    name: "Glacier Mist",
    eyebrow: "ARCTIC VAPOR · CLEAR",
    tagline: "Translucent aqua and cerulean mist drifting over snow white.",
    colors: ["#A2EFE8", "#70C4FA", "#4E8BFF"],
    darkColors: ["#32B5AD", "#2D8AD8", "#3563E6"],
    baseLight: "#FFFFFF",
    baseDark: "#080B11",
  },
  {
    id: "sakura-silk",
    name: "Sakura Silk",
    eyebrow: "SPRING PETAL · SOFT",
    tagline: "Delicate sakura petals dissolving into quiet morning air.",
    colors: ["#FFD8E2", "#FAA6C4", "#E97EA6"],
    darkColors: ["#B85B7B", "#CF5B8C", "#B84274"],
    baseLight: "#FFFFFF",
    baseDark: "#0D090C",
  },
  {
    id: "citrus-sun",
    name: "Citrus Sun",
    eyebrow: "SOLAR NECTAR · WARM",
    tagline: "Sunlit lemon cream melting softly into warm mandarin light.",
    colors: ["#FFE89B", "#FFBA70", "#FA845E"],
    darkColors: ["#C9A238", "#D87E34", "#D45735"],
    baseLight: "#FFFFFF",
    baseDark: "#0C0A08",
  },
  {
    id: "wisteria-air",
    name: "Wisteria Air",
    eyebrow: "MORNING BLOOM · AIRY",
    tagline: "Soft blush lilac fading gently into clear periwinkle sky.",
    colors: ["#F7C2E4", "#C6A8FC", "#87A8FF"],
    darkColors: ["#B5629E", "#7F5CD9", "#4B6EE0"],
    baseLight: "#FFFFFF",
    baseDark: "#0A0A12",
  },
  {
    id: "matcha-dew",
    name: "Matcha Dew",
    eyebrow: "KYOTO MORNING · FRESH",
    tagline: "Young lime mist and cool jade suspended in clean daylight.",
    colors: ["#E3F4A0", "#96E0AA", "#4FC098"],
    darkColors: ["#89A83B", "#3BA86D", "#228E6E"],
    baseLight: "#FFFFFF",
    baseDark: "#080D0B",
  },
  {
    id: "coral-dawn",
    name: "Coral Dawn",
    eyebrow: "HORIZON DRIFT · DUAL",
    tagline: "Cool dawn sky meeting warm coral light in open white air.",
    colors: ["#B2DAFF", "#FFB0BA", "#FC9272"],
    darkColors: ["#4885CC", "#CC647A", "#D46042"],
    baseLight: "#FFFFFF",
    baseDark: "#0B0A0E",
  },
  {
    id: "honey-champagne",
    name: "Honey Champagne",
    eyebrow: "QUIET WARMTH · SILK",
    tagline: "Brushed champagne light softening into toasted almond.",
    colors: ["#F8E6C6", "#EBC194", "#D69470"],
    darkColors: ["#B8945C", "#B57E4C", "#9E5E3E"],
    baseLight: "#FFFFFF",
    baseDark: "#0C0A09",
  },
  {
    id: "lagoon-breeze",
    name: "Lagoon Breeze",
    eyebrow: "COASTAL CLEAR · BREEZE",
    tagline: "Pale seafoam vapor drifting smoothly into clear lagoon blue.",
    colors: ["#C0F4DC", "#68D4DA", "#3B92E8"],
    darkColors: ["#3EB58F", "#2499A8", "#2868C7"],
    baseLight: "#FFFFFF",
    baseDark: "#080C10",
  },
  {
    id: "rose-quartz",
    name: "Rose Quartz",
    eyebrow: "QUARTZ GLOW · STILL",
    tagline: "Muted lavender mist warming into rosy coral quartz light.",
    colors: ["#E6CCFA", "#F8AEBA", "#EE7F76"],
    darkColors: ["#9B6EC7", "#C76378", "#CC524B"],
    baseLight: "#FFFFFF",
    baseDark: "#0C090D",
  },
] as const;

const PRESET_MAP: Readonly<Record<BreathingMistPresetId, BreathingMistPreset>> =
  BREATHING_MIST_PRESETS.reduce(
    (acc, preset) => {
      acc[preset.id] = preset;
      return acc;
    },
    {} as Record<BreathingMistPresetId, BreathingMistPreset>,
  );

export function getBreathingMistPreset(
  preset: BreathingMistPresetId = "optimus-peach",
): BreathingMistPreset {
  return PRESET_MAP[preset] ?? BREATHING_MIST_PRESETS[0];
}

export interface BreathingMistProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  /** Curated soft-mist color preset (default: "optimus-peach"). */
  preset?: BreathingMistPresetId;
  /** Custom 3-stop palette overriding the preset colors. */
  colors?: BreathingMistColors;
  /** Surface mode adjusting base canvas, lobe saturation, and foreground legibility (default: "light"). */
  theme?: BreathingMistTheme;
  /** Optional base canvas color override (defaults to pure white in light or obsidian ink in dark). */
  baseColor?: string;
  /**
   * Spatial composition mode:
   * - "ambient": full-bleed continuous atmospheric background (default)
   * - "bloom": centered floating silk cloud framed by generous negative space
   * - "horizon": soft upper-horizon glow leaving the lower canvas calm for content
   */
  variant?: BreathingMistVariant;
  /** Breathing pace preset or positive numeric speed multiplier (default: "normal"). */
  speed?: BreathingMistSpeed;
  /** Chromatic presence calibrated for readable foreground overlays (default: "balanced"). */
  intensity?: BreathingMistIntensity;
  /** Subtle fine-art micro-grain tile that eliminates 8-bit gradient banding (default: true). */
  grain?: boolean;
  /** Custom grain opacity from 0 to 0.14 (default: 0.032 light / 0.044 dark). */
  grainOpacity?: number;
  /**
   * Smoothly cycle across multiple presets over time so the background continuously evolves.
   * Pass `true` to drift through all 10 curated presets, or pass an explicit preset array.
   */
  cyclePresets?: boolean | readonly BreathingMistPresetId[];
  /** Milliseconds to hold each palette while cycling (default: 7200, min: 2400). */
  cycleIntervalMs?: number;
  /** Crossfade duration in milliseconds when switching presets or colors (default: 1500). */
  transitionMs?: number;
  /** Subtle spring-damped pointer drift toward the cursor (default: false). */
  interactive?: boolean;
  /**
   * Optional spring-damped, mist-coupled hover interaction.
   * Pass `true` as shorthand for `"attract"`, or choose `"attract"`, `"disperse"`, `"sheen"`, or `"bloom"`.
   * Defaults to `"none"`.
   */
  hoverEffect?: boolean | BreathingMistHoverEffect;
  /** Intensity multiplier for the coupled hover physics & optics, clamped 0.4–1.6 (default: 1). */
  hoverIntensity?: number;
  /** Pause continuous breathing animation while keeping the current mist rendered. */
  paused?: boolean;
  /** Explicit reduced-motion override; defaults to OS prefers-reduced-motion media query. */
  reducedMotion?: boolean;
  /** Optional callback fired whenever the active preset changes (including during cycling). */
  onActivePresetChange?: (preset: BreathingMistPresetId) => void;
  /** Optional className applied to the foreground children wrapper. */
  contentClassName?: string;
  /** Foreground UI rendered cleanly above the breathing mist background. */
  children?: React.ReactNode;
}

const STYLE_ATTR = "data-mova-breathing-mist-style";

const GRAIN_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.76' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E";

const RUNTIME_CSS = `
@keyframes mova-bm-envelope {
  0% {
    transform: translate3d(0%, 0%, 0) scale(0.955) rotate(-3deg);
  }
  33% {
    transform: translate3d(1.6%, -1.8%, 0) scale(1.065) rotate(2.8deg);
  }
  67% {
    transform: translate3d(-1.8%, 1.4%, 0) scale(0.985) rotate(-1.5deg);
  }
  100% {
    transform: translate3d(0%, 0%, 0) scale(0.955) rotate(-3deg);
  }
}

@keyframes mova-bm-lobe-a {
  0% {
    transform: translate3d(-8%, 6%, 0) scale(0.96, 1.04) rotate(0deg);
    opacity: var(--bm-op-a-low, 0.78);
  }
  38% {
    transform: translate3d(7%, -9%, 0) scale(1.11, 0.94) rotate(14deg);
    opacity: var(--bm-op-a-high, 0.96);
  }
  72% {
    transform: translate3d(-3%, -5%, 0) scale(1.02, 1.09) rotate(-9deg);
    opacity: var(--bm-op-a-mid, 0.88);
  }
  100% {
    transform: translate3d(-8%, 6%, 0) scale(0.96, 1.04) rotate(0deg);
    opacity: var(--bm-op-a-low, 0.78);
  }
}

@keyframes mova-bm-lobe-b {
  0% {
    transform: translate3d(3%, -2%, 0) scale(1.04, 0.96) rotate(0deg);
    opacity: var(--bm-op-b-low, 0.82);
  }
  42% {
    transform: translate3d(-9%, 8%, 0) scale(0.92, 1.1) rotate(-12deg);
    opacity: var(--bm-op-b-high, 0.98);
  }
  76% {
    transform: translate3d(8%, 5%, 0) scale(1.09, 0.97) rotate(10deg);
    opacity: var(--bm-op-b-mid, 0.88);
  }
  100% {
    transform: translate3d(3%, -2%, 0) scale(1.04, 0.96) rotate(0deg);
    opacity: var(--bm-op-b-low, 0.82);
  }
}

@keyframes mova-bm-lobe-c {
  0% {
    transform: translate3d(9%, -7%, 0) scale(1.0, 1.0) rotate(0deg);
    opacity: var(--bm-op-c-low, 0.78);
  }
  34% {
    transform: translate3d(-6%, 9%, 0) scale(1.12, 0.93) rotate(-15deg);
    opacity: var(--bm-op-c-high, 0.95);
  }
  68% {
    transform: translate3d(4%, 4%, 0) scale(0.94, 1.08) rotate(11deg);
    opacity: var(--bm-op-c-mid, 0.86);
  }
  100% {
    transform: translate3d(9%, -7%, 0) scale(1.0, 1.0) rotate(0deg);
    opacity: var(--bm-op-c-low, 0.78);
  }
}

@keyframes mova-bm-lobe-d {
  0% {
    transform: translate3d(-11%, -8%, 0) scale(0.9, 1.06) rotate(-8deg);
    opacity: 0.42;
  }
  50% {
    transform: translate3d(11%, 10%, 0) scale(1.14, 0.92) rotate(12deg);
    opacity: 0.68;
  }
  100% {
    transform: translate3d(-11%, -8%, 0) scale(0.9, 1.06) rotate(-8deg);
    opacity: 0.42;
  }
}

@keyframes mova-bm-lobe-e {
  0% {
    transform: translate3d(10%, 10%, 0) scale(1.06, 0.92) rotate(6deg);
    opacity: 0.36;
  }
  46% {
    transform: translate3d(-10%, -9%, 0) scale(0.92, 1.12) rotate(-14deg);
    opacity: 0.62;
  }
  100% {
    transform: translate3d(10%, 10%, 0) scale(1.06, 0.92) rotate(6deg);
    opacity: 0.36;
  }
}

@keyframes mova-bm-veil {
  0%, 100% {
    transform: translate3d(-2%, -2%, 0) scale(0.94);
    opacity: var(--bm-veil-low, 0.14);
  }
  50% {
    transform: translate3d(3%, 2%, 0) scale(1.1);
    opacity: var(--bm-veil-high, 0.34);
  }
}

@keyframes mova-bm-sheen-glide {
  0% {
    transform: translate3d(-46%, 0%, 0);
    opacity: 0;
  }
  26% {
    opacity: 0.85;
  }
  100% {
    transform: translate3d(46%, 0%, 0);
    opacity: 0;
  }
}

.mova-bm-root {
  position: relative;
  overflow: hidden;
  isolation: isolate;
}

.mova-bm-stage {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
  transform: translate3d(var(--bm-px, 0px), var(--bm-py, 0px), 0);
  transition: filter 600ms cubic-bezier(0.22, 1, 0.36, 1);
}

.mova-bm-root[data-hover-effect="bloom"][data-hovered="true"][data-theme="dark"] .mova-bm-stage {
  filter: brightness(1.07) saturate(1.1);
}

.mova-bm-root[data-hover-effect="bloom"][data-hovered="true"][data-theme="light"] .mova-bm-stage {
  filter: brightness(1.01) saturate(1.12) contrast(1.015);
}

.mova-bm-root[data-hover-effect="attract"][data-hovered="true"][data-theme="dark"] .mova-bm-stage {
  filter: saturate(1.08);
}

.mova-bm-lobe-couple {
  position: absolute;
  pointer-events: none;
  transform-origin: 50% 50%;
  will-change: transform;
}

.mova-bm-couple-a {
  transform: translate3d(var(--bm-la-x, 0%), var(--bm-la-y, 0%), 0) scale(var(--bm-la-s, 1));
}

.mova-bm-couple-b {
  transform: translate3d(var(--bm-lb-x, 0%), var(--bm-lb-y, 0%), 0) scale(var(--bm-lb-s, 1));
}

.mova-bm-couple-c {
  transform: translate3d(var(--bm-lc-x, 0%), var(--bm-lc-y, 0%), 0) scale(var(--bm-lc-s, 1));
}

.mova-bm-couple-d {
  transform: translate3d(var(--bm-ld-x, 0%), var(--bm-ld-y, 0%), 0) scale(var(--bm-ld-s, 1));
}

.mova-bm-couple-e {
  transform: translate3d(var(--bm-le-x, 0%), var(--bm-le-y, 0%), 0) scale(var(--bm-le-s, 1));
}

.mova-bm-optics {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  border-radius: inherit;
  z-index: 1;
  opacity: var(--bm-presence, 0);
}

.mova-bm-particle-field {
  position: absolute;
  inset: -12%;
  pointer-events: none;
  filter: blur(42px);
}

.mova-bm-particle {
  position: absolute;
  top: 0;
  left: 0;
  border-radius: 9999px;
  pointer-events: none;
  will-change: transform, opacity;
  transform-origin: 50% 50%;
}

.mova-bm-p0 {
  width: 34%;
  height: 44%;
  left: var(--bm-p0-x, 50%);
  top: var(--bm-p0-y, 50%);
  transform: translate3d(-50%, -50%, 0) rotate(var(--bm-p0-ang, 0deg))
    scale(var(--bm-p0-sx, 1), var(--bm-p0-sy, 1));
}

.mova-bm-p1 {
  width: 30%;
  height: 38%;
  left: var(--bm-p1-x, 50%);
  top: var(--bm-p1-y, 50%);
  transform: translate3d(-50%, -50%, 0) rotate(var(--bm-p1-ang, 0deg))
    scale(var(--bm-p1-sx, 1), var(--bm-p1-sy, 1));
}

.mova-bm-p2 {
  width: 26%;
  height: 34%;
  left: var(--bm-p2-x, 50%);
  top: var(--bm-p2-y, 50%);
  transform: translate3d(-50%, -50%, 0) scale(var(--bm-p2-s, 1));
}

.mova-bm-p3 {
  width: 38%;
  height: 46%;
  left: var(--bm-p3-x, 50%);
  top: var(--bm-p3-y, 50%);
  transform: translate3d(-50%, -50%, 0) rotate(var(--bm-p3-ang, 0deg))
    scale(var(--bm-p3-sx, 1), var(--bm-p3-sy, 1));
}

.mova-bm-opt-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.mova-bm-opt-sheen-tilt {
  position: absolute;
  inset: -40%;
  pointer-events: none;
  filter: blur(26px);
  will-change: transform;
  transform: translate3d(
      calc(var(--bm-tx, 0) * 24%),
      calc(var(--bm-ty, 0) * 11%),
      0
    )
    rotate(calc(var(--bm-tx, 0) * 6deg + var(--bm-sheen-vel, 0deg)));
}

.mova-bm-opt-sheen-pass {
  position: absolute;
  inset: -34%;
  pointer-events: none;
  filter: blur(20px);
  opacity: 0;
  will-change: transform, opacity;
}

.mova-bm-root[data-hover-effect="sheen"][data-hovered="true"]:not([data-reduced-motion="true"]) .mova-bm-opt-sheen-pass {
  animation: mova-bm-sheen-glide 980ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.mova-bm-rim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
  border-radius: inherit;
  padding: 1px;
  opacity: var(--bm-presence, 0);
  -webkit-mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  mask-composite: exclude;
}

.mova-bm-root[data-reduced-motion="true"] .mova-bm-optics,
.mova-bm-root[data-reduced-motion="true"] .mova-bm-rim,
.mova-bm-root[data-reduced-motion="true"] .mova-bm-stage {
  transition: opacity 150ms ease, filter 150ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .mova-bm-root:not([data-reduced-motion="false"]) .mova-bm-opt-sheen-pass {
    animation: none !important;
  }
  .mova-bm-root:not([data-reduced-motion="false"]) .mova-bm-optics,
  .mova-bm-root:not([data-reduced-motion="false"]) .mova-bm-rim,
  .mova-bm-root:not([data-reduced-motion="false"]) .mova-bm-stage {
    transition: opacity 150ms ease, filter 150ms ease;
  }
}

.mova-bm-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  will-change: opacity;
}

.mova-bm-envelope {
  position: absolute;
  inset: 0;
  pointer-events: none;
  transform-origin: 50% 50%;
  will-change: transform;
  animation: mova-bm-envelope calc(19s * var(--bm-dur-scale, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
}

.mova-bm-lobe {
  position: absolute;
  border-radius: 9999px;
  pointer-events: none;
  will-change: transform, opacity;
}

.mova-bm-lobe-a {
  animation: mova-bm-lobe-a calc(17s * var(--bm-dur-scale, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
}

.mova-bm-lobe-b {
  animation: mova-bm-lobe-b calc(23s * var(--bm-dur-scale, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
}

.mova-bm-lobe-c {
  animation: mova-bm-lobe-c calc(29s * var(--bm-dur-scale, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
}

.mova-bm-lobe-d {
  animation: mova-bm-lobe-d calc(13s * var(--bm-dur-scale, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
}

.mova-bm-lobe-e {
  animation: mova-bm-lobe-e calc(15s * var(--bm-dur-scale, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
}

.mova-bm-veil {
  position: absolute;
  border-radius: 9999px;
  pointer-events: none;
  will-change: transform, opacity;
  animation: mova-bm-veil calc(11s * var(--bm-dur-scale, 1)) cubic-bezier(0.37, 0, 0.63, 1) infinite;
}

.mova-bm-root[data-paused="true"] .mova-bm-envelope,
.mova-bm-root[data-paused="true"] .mova-bm-lobe,
.mova-bm-root[data-paused="true"] .mova-bm-veil,
.mova-bm-root[data-reduced-motion="true"] .mova-bm-envelope,
.mova-bm-root[data-reduced-motion="true"] .mova-bm-lobe,
.mova-bm-root[data-reduced-motion="true"] .mova-bm-veil {
  animation-play-state: paused !important;
}

@media (prefers-reduced-motion: reduce) {
  .mova-bm-root:not([data-reduced-motion="false"]) .mova-bm-envelope,
  .mova-bm-root:not([data-reduced-motion="false"]) .mova-bm-lobe,
  .mova-bm-root:not([data-reduced-motion="false"]) .mova-bm-veil {
    animation-play-state: paused !important;
  }
}

.mova-bm-grain {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  background-repeat: repeat;
  background-size: 180px 180px;
}

.mova-bm-content {
  position: relative;
  z-index: 3;
  width: 100%;
  height: 100%;
}
`;

function ensureRuntimeStyle(): void {
  if (typeof document === "undefined") return;
  if (document.head.querySelector(`style[${STYLE_ATTR}="true"]`)) return;
  const style = document.createElement("style");
  style.setAttribute(STYLE_ATTR, "true");
  style.textContent = RUNTIME_CSS;
  document.head.appendChild(style);
}

function parseHexColor(color: string): readonly [number, number, number] | null {
  const cleaned = color.trim();
  const shortMatch = /^#([0-9a-f]{3})$/i.exec(cleaned);
  if (shortMatch) {
    const h = shortMatch[1];
    return [
      parseInt(h[0] + h[0], 16),
      parseInt(h[1] + h[1], 16),
      parseInt(h[2] + h[2], 16),
    ];
  }
  const longMatch = /^#([0-9a-f]{6})$/i.exec(cleaned);
  if (longMatch) {
    const h = longMatch[1];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  return null;
}

/**
 * Builds a 7-stop Gaussian-eased radial gradient so mist lobes dissolve seamlessly
 * without concentric banding or hard circular edges.
 */
function buildGaussianMist(color: string, peakAlpha: number): string {
  const rgb = parseHexColor(color);
  const clamped = Math.max(0.05, Math.min(1, peakAlpha));
  if (!rgb) {
    return `radial-gradient(closest-side, ${color} 0%, transparent 100%)`;
  }
  const [r, g, b] = rgb;
  const stops: readonly [number, number][] = [
    [0, 1.0],
    [24, 0.94],
    [44, 0.76],
    [62, 0.48],
    [78, 0.21],
    [91, 0.05],
    [100, 0],
  ];
  const gradientStops = stops
    .map(([pos, weight]) => {
      const alpha = +(clamped * weight).toFixed(3);
      return `rgba(${r}, ${g}, ${b}, ${alpha}) ${pos}%`;
    })
    .join(", ");
  return `radial-gradient(closest-side, ${gradientStops})`;
}

function resolveHoverEffect(
  hoverEffect: boolean | BreathingMistHoverEffect | string | undefined,
): BreathingMistHoverEffect {
  if (hoverEffect === true || hoverEffect === "spotlight") return "attract";
  if (hoverEffect === "depth") return "disperse";
  if (
    hoverEffect === "attract" ||
    hoverEffect === "disperse" ||
    hoverEffect === "sheen" ||
    hoverEffect === "bloom"
  ) {
    return hoverEffect;
  }
  return "none";
}

type LobeId = "a" | "b" | "c" | "d" | "e";

const LOBE_IDS: readonly LobeId[] = ["a", "b", "c", "d", "e"];

function getLobeCenters(variant: BreathingMistVariant): Readonly<Record<LobeId, readonly [number, number]>> {
  if (variant === "bloom") {
    return {
      a: [0.40, 0.40],
      b: [0.48, 0.55],
      c: [0.63, 0.47],
      d: [0.36, 0.43],
      e: [0.62, 0.51],
    };
  }
  if (variant === "horizon") {
    return {
      a: [0.22, 0.16],
      b: [0.50, 0.13],
      c: [0.79, 0.19],
      d: [0.28, 0.23],
      e: [0.75, 0.21],
    };
  }
  return {
    a: [0.21, 0.28],
    b: [0.49, 0.58],
    c: [0.76, 0.33],
    d: [0.22, 0.58],
    e: [0.75, 0.57],
  };
}

function toRgbTriplet(color: string, fallback: string): string {
  const rgb = parseHexColor(color);
  return rgb ? `${rgb[0]}, ${rgb[1]}, ${rgb[2]}` : fallback;
}

function resolveDurationScale(speed: BreathingMistSpeed): number {
  if (typeof speed === "number" && Number.isFinite(speed) && speed > 0) {
    const clampedSpeed = Math.max(0.25, Math.min(3.5, speed));
    return +(1 / clampedSpeed).toFixed(3);
  }
  switch (speed) {
    case "slow":
      return 1.48;
    case "brisk":
      return 0.62;
    default:
      return 1;
  }
}

function resolvePeakAlpha(
  intensity: BreathingMistIntensity,
  theme: BreathingMistTheme,
): number {
  if (theme === "dark") {
    switch (intensity) {
      case "soft":
        return 0.48;
      case "vivid":
        return 0.84;
      default:
        return 0.68;
    }
  }
  switch (intensity) {
    case "soft":
      return 0.68;
    case "vivid":
      return 1.0;
    default:
      return 0.92;
  }
}

interface LobeGeometry {
  blurPx: number;
  a: React.CSSProperties;
  b: React.CSSProperties;
  c: React.CSSProperties;
  d: React.CSSProperties;
  e: React.CSSProperties;
  veil: React.CSSProperties;
}

function getVariantGeometry(variant: BreathingMistVariant): LobeGeometry {
  if (variant === "bloom") {
    return {
      blurPx: 26,
      // Stop 1 (cool/light airy hue): distinct upper-left & left presence
      a: {
        width: "54%",
        height: "58%",
        left: "13%",
        top: "11%",
      },
      // Stop 2 (silk chromatic bridge): soft lower-center heart
      b: {
        width: "54%",
        height: "56%",
        left: "21%",
        top: "27%",
      },
      // Stop 3 (warm/deep anchor): distinct right-flank richness
      c: {
        width: "56%",
        height: "60%",
        left: "35%",
        top: "17%",
      },
      // Echo wisps for living organic silhouette undulation
      d: {
        width: "40%",
        height: "42%",
        left: "16%",
        top: "22%",
      },
      e: {
        width: "42%",
        height: "44%",
        left: "41%",
        top: "29%",
      },
      veil: {
        width: "32%",
        height: "32%",
        left: "24%",
        top: "18%",
      },
    };
  }

  if (variant === "horizon") {
    return {
      blurPx: 38,
      a: {
        width: "68%",
        height: "76%",
        left: "-12%",
        top: "-22%",
      },
      b: {
        width: "68%",
        height: "74%",
        left: "16%",
        top: "-24%",
      },
      c: {
        width: "70%",
        height: "78%",
        left: "44%",
        top: "-20%",
      },
      d: {
        width: "52%",
        height: "58%",
        left: "2%",
        top: "-6%",
      },
      e: {
        width: "54%",
        height: "58%",
        left: "48%",
        top: "-8%",
      },
      veil: {
        width: "44%",
        height: "44%",
        left: "28%",
        top: "-12%",
      },
    };
  }

  // "ambient": full-bleed atmospheric field with unmistakable multi-hue diagonal separation
  return {
    blurPx: 40,
    // Stop 1 anchors upper-left / left horizon
    a: {
      width: "78%",
      height: "84%",
      left: "-18%",
      top: "-14%",
    },
    // Stop 2 forms luminous diagonal heart across center-bottom
    b: {
      width: "78%",
      height: "80%",
      left: "10%",
      top: "18%",
    },
    // Stop 3 anchors upper-right / right luminous bloom
    c: {
      width: "80%",
      height: "86%",
      left: "36%",
      top: "-10%",
    },
    // Secondary drifting wisps keep color temperature alive across the frame
    d: {
      width: "60%",
      height: "64%",
      left: "-8%",
      top: "26%",
    },
    e: {
      width: "62%",
      height: "66%",
      left: "44%",
      top: "24%",
    },
    veil: {
      width: "46%",
      height: "46%",
      left: "26%",
      top: "16%",
    },
  };
}

interface PaletteSnapshot {
  id: number;
  key: string;
  colors: BreathingMistColors;
}

interface MistCloudLayerProps {
  colors: BreathingMistColors;
  theme: BreathingMistTheme;
  variant: BreathingMistVariant;
  intensity: BreathingMistIntensity;
  opacity: number;
  transitionMs: number;
}

const MistCloudLayer = React.memo(function MistCloudLayer({
  colors,
  theme,
  variant,
  intensity,
  opacity,
  transitionMs,
}: MistCloudLayerProps) {
  const [c1, c2, c3] = colors;
  const peak = resolvePeakAlpha(intensity, theme);
  const geom = getVariantGeometry(variant);
  const veilColor = theme === "dark" ? "#0B0C11" : "#FFFFFF";

  const bgA = React.useMemo(() => buildGaussianMist(c1, peak), [c1, peak]);
  const bgB = React.useMemo(() => buildGaussianMist(c2, peak * 0.96), [c2, peak]);
  const bgC = React.useMemo(() => buildGaussianMist(c3, peak * 0.98), [c3, peak]);
  const bgD = React.useMemo(() => buildGaussianMist(c1, peak * 0.8), [c1, peak]);
  const bgE = React.useMemo(() => buildGaussianMist(c3, peak * 0.74), [c3, peak]);
  const bgVeil = React.useMemo(
    () => buildGaussianMist(veilColor, theme === "dark" ? 0.28 : 0.26),
    [veilColor, theme],
  );

  return (
    <div
      className="mova-bm-layer"
      style={{
        opacity,
        transition: `opacity ${transitionMs}ms cubic-bezier(0.37, 0, 0.63, 1)`,
        filter: `blur(${geom.blurPx}px)`,
      }}
    >
      <div className="mova-bm-envelope">
        <div className="mova-bm-lobe-couple mova-bm-couple-b" style={geom.b}>
          <div
            className="mova-bm-lobe mova-bm-lobe-b"
            style={{ inset: 0, background: bgB }}
          />
        </div>
        <div className="mova-bm-lobe-couple mova-bm-couple-c" style={geom.c}>
          <div
            className="mova-bm-lobe mova-bm-lobe-c"
            style={{ inset: 0, background: bgC }}
          />
        </div>
        <div className="mova-bm-lobe-couple mova-bm-couple-a" style={geom.a}>
          <div
            className="mova-bm-lobe mova-bm-lobe-a"
            style={{ inset: 0, background: bgA }}
          />
        </div>
        <div className="mova-bm-lobe-couple mova-bm-couple-d" style={geom.d}>
          <div
            className="mova-bm-lobe mova-bm-lobe-d"
            style={{ inset: 0, background: bgD }}
          />
        </div>
        <div className="mova-bm-lobe-couple mova-bm-couple-e" style={geom.e}>
          <div
            className="mova-bm-lobe mova-bm-lobe-e"
            style={{ inset: 0, background: bgE }}
          />
        </div>
        <div
          className="mova-bm-veil"
          style={{ ...geom.veil, background: bgVeil }}
        />
      </div>
    </div>
  );
});

export const BreathingMist = React.forwardRef<HTMLDivElement, BreathingMistProps>(
  function BreathingMist(
    {
      preset = "optimus-peach",
      colors,
      theme = "light",
      baseColor,
      variant = "ambient",
      speed = "normal",
      intensity = "balanced",
      grain = true,
      grainOpacity,
      cyclePresets = false,
      cycleIntervalMs = 7200,
      transitionMs = 1500,
      interactive = false,
      hoverEffect = "none",
      hoverIntensity = 1,
      paused = false,
      reducedMotion,
      onActivePresetChange,
      contentClassName,
      className,
      style,
      children,
      onPointerEnter,
      onPointerMove,
      onPointerLeave,
      ...rest
    },
    forwardedRef,
  ) {
    const internalRef = React.useRef<HTMLDivElement | null>(null);
    const stageRef = React.useRef<HTMLDivElement | null>(null);
    const [systemReduced, setSystemReduced] = React.useState(false);
    const [isHovered, setIsHovered] = React.useState(false);
    const resolvedHoverEffect = resolveHoverEffect(hoverEffect);
    const hasHoverOptics = resolvedHoverEffect !== "none";
    const resolvedHoverIntensity =
      typeof hoverIntensity === "number" && Number.isFinite(hoverIntensity)
        ? Math.max(0.4, Math.min(1.6, hoverIntensity))
        : 1;

    const setMergedRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        internalRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );

    React.useEffect(() => {
      ensureRuntimeStyle();
    }, []);

    React.useEffect(() => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return;
      }
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      const sync = () => setSystemReduced(mq.matches);
      sync();
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", sync);
        return () => mq.removeEventListener("change", sync);
      }
      return undefined;
    }, []);

    const effectiveReducedMotion =
      typeof reducedMotion === "boolean" ? reducedMotion : systemReduced;
    const isMotionStopped = paused || effectiveReducedMotion;

    const cycleList = React.useMemo<readonly BreathingMistPresetId[] | null>(() => {
      if (colors) return null;
      if (cyclePresets === true) {
        return BREATHING_MIST_PRESETS.map((p) => p.id);
      }
      if (Array.isArray(cyclePresets) && cyclePresets.length > 1) {
        return cyclePresets;
      }
      return null;
    }, [cyclePresets, colors]);

    const [cycledPreset, setCycledPreset] =
      React.useState<BreathingMistPresetId>(preset);

    React.useEffect(() => {
      setCycledPreset(preset);
    }, [preset]);

    React.useEffect(() => {
      if (!cycleList || isMotionStopped) return;
      const interval = Math.max(2400, cycleIntervalMs);
      const timer = window.setInterval(() => {
        setCycledPreset((current) => {
          const idx = cycleList.indexOf(current);
          const next = cycleList[(idx + 1) % cycleList.length] ?? cycleList[0];
          return next;
        });
      }, interval);
      return () => window.clearInterval(timer);
    }, [cycleList, cycleIntervalMs, isMotionStopped]);

    const activePresetId = cycleList ? cycledPreset : preset;

    const lastNotifiedRef = React.useRef<BreathingMistPresetId>(activePresetId);
    React.useEffect(() => {
      if (lastNotifiedRef.current !== activePresetId) {
        lastNotifiedRef.current = activePresetId;
        onActivePresetChange?.(activePresetId);
      }
    }, [activePresetId, onActivePresetChange]);

    const resolvedPreset = getBreathingMistPreset(activePresetId);
    const [c1, c2, c3] =
      colors ?? (theme === "dark" ? resolvedPreset.darkColors : resolvedPreset.colors);
    const paletteKey = `${theme}:${c1},${c2},${c3}`;
    const layerIdRef = React.useRef(1);

    const [currentLayer, setCurrentLayer] = React.useState<PaletteSnapshot>(() => ({
      id: 1,
      key: paletteKey,
      colors: [c1, c2, c3] as const,
    }));
    const currentLayerRef = React.useRef<PaletteSnapshot>(currentLayer);
    const [previousLayer, setPreviousLayer] = React.useState<PaletteSnapshot | null>(null);
    const [fadeInCurrent, setFadeInCurrent] = React.useState(true);

    React.useEffect(() => {
      const prev = currentLayerRef.current;
      if (prev.key === paletteKey) return;
      const nextColors: BreathingMistColors = [c1, c2, c3];
      const safeTransition = effectiveReducedMotion ? 0 : Math.max(150, transitionMs);
      const nextId = ++layerIdRef.current;
      const nextSnapshot: PaletteSnapshot = { id: nextId, key: paletteKey, colors: nextColors };
      currentLayerRef.current = nextSnapshot;

      if (safeTransition === 0) {
        setPreviousLayer(null);
        setCurrentLayer(nextSnapshot);
        setFadeInCurrent(true);
        return;
      }
      setPreviousLayer(prev);
      setCurrentLayer(nextSnapshot);
      setFadeInCurrent(false);
      let raf1 = 0;
      let raf2 = 0;
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setFadeInCurrent(true);
        });
      });
      const cleanupTimer = window.setTimeout(() => {
        setPreviousLayer(null);
      }, safeTransition + 80);
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
        window.clearTimeout(cleanupTimer);
      };
    }, [paletteKey, c1, c2, c3, transitionMs, effectiveReducedMotion]);

    // Second-order spring-damper physics coupling 4 blurred mist particles with the 5 background mist lobes
    const physicsRef = React.useRef({
      // Pointer parallax offset (for interactive={true})
      px: 0,
      py: 0,
      pvx: 0,
      pvy: 0,
      targetPx: 0,
      targetPy: 0,
      // Hover target in normalized 0..1 coordinates
      targetX: 0.5,
      targetY: 0.42,
      hoveredTarget: 0,
      presence: 0,
      presenceVel: 0,
      // 4 viscous damped optical mist particles (lead, mid eddy, deep tail, lobe-bridge mote)
      p0: { x: 0.5, y: 0.42, vx: 0, vy: 0 },
      p1: { x: 0.5, y: 0.42, vx: 0, vy: 0 },
      p2: { x: 0.5, y: 0.42, vx: 0, vy: 0 },
      p3: { x: 0.5, y: 0.42, vx: 0, vy: 0 },
      // 5 background lobe spring states (dx/dy in % of container, s = scale)
      lobes: {
        a: { dx: 0, dy: 0, vx: 0, vy: 0, s: 1, vs: 0 },
        b: { dx: 0, dy: 0, vx: 0, vy: 0, s: 1, vs: 0 },
        c: { dx: 0, dy: 0, vx: 0, vy: 0, s: 1, vs: 0 },
        d: { dx: 0, dy: 0, vx: 0, vy: 0, s: 1, vs: 0 },
        e: { dx: 0, dy: 0, vx: 0, vy: 0, s: 1, vs: 0 },
      } as Record<LobeId, { dx: number; dy: number; vx: number; vy: number; s: number; vs: number }>,
      sheenVel: 0,
      clock: 0,
      lastTs: 0,
    });
    const rafRef = React.useRef<number | null>(null);
    const configRef = React.useRef({
      variant,
      hoverEffect: resolvedHoverEffect,
      hoverIntensity: resolvedHoverIntensity,
      interactive,
      isMotionStopped,
      effectiveReducedMotion,
    });
    configRef.current = {
      variant,
      hoverEffect: resolvedHoverEffect,
      hoverIntensity: resolvedHoverIntensity,
      interactive,
      isMotionStopped,
      effectiveReducedMotion,
    };

    const flushPhysicsVars = React.useCallback(() => {
      const st = physicsRef.current;
      const root = internalRef.current;
      if (stageRef.current) {
        stageRef.current.style.setProperty("--bm-px", `${st.px.toFixed(2)}px`);
        stageRef.current.style.setProperty("--bm-py", `${st.py.toFixed(2)}px`);
      }
      if (!root) return;

      const clampedPresence = Math.max(0, Math.min(1, st.presence));
      const scaledOpacity = Math.min(1, clampedPresence * Math.min(1.1, configRef.current.hoverIntensity));
      root.style.setProperty("--bm-presence", scaledOpacity.toFixed(3));
      root.style.setProperty("--bm-hx", `${(st.p0.x * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-hy", `${(st.p0.y * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-tx", ((st.p0.x - 0.5) * 2).toFixed(3));
      root.style.setProperty("--bm-ty", ((st.p0.y - 0.5) * 2).toFixed(3));
      root.style.setProperty("--bm-sheen-vel", `${st.sheenVel.toFixed(2)}deg`);

      // Velocity-coupled elliptical stretch for p0 (lead) and p1 (trailing eddy)
      const spd0 = Math.hypot(st.p0.vx, st.p0.vy);
      const ang0 = spd0 > 0.015 ? (Math.atan2(st.p0.vy, st.p0.vx) * 180) / Math.PI : 0;
      const sx0 = 1 + Math.min(0.62, spd0 * 0.42);
      const sy0 = 1 / (1 + Math.min(0.28, spd0 * 0.19));

      const spd1 = Math.hypot(st.p1.vx, st.p1.vy);
      const ang1 = spd1 > 0.015 ? (Math.atan2(st.p1.vy, st.p1.vx) * 180) / Math.PI : ang0;
      const sx1 = 1 + Math.min(0.48, spd1 * 0.36);
      const sy1 = 1 / (1 + Math.min(0.22, spd1 * 0.16));

      // Bridge particle p3 stretches along the axis between p0 and p3
      const bx = st.p3.x - st.p0.x;
      const by = st.p3.y - st.p0.y;
      const bDist = Math.hypot(bx, by);
      const ang3 = bDist > 0.01 ? (Math.atan2(by, bx) * 180) / Math.PI : 0;
      const sx3 = 1 + Math.min(0.75, bDist * 2.4);
      const sy3 = 1 / (1 + Math.min(0.24, bDist * 0.85));

      root.style.setProperty("--bm-p0-x", `${(st.p0.x * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-p0-y", `${(st.p0.y * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-p0-ang", `${ang0.toFixed(1)}deg`);
      root.style.setProperty("--bm-p0-sx", sx0.toFixed(3));
      root.style.setProperty("--bm-p0-sy", sy0.toFixed(3));

      root.style.setProperty("--bm-p1-x", `${(st.p1.x * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-p1-y", `${(st.p1.y * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-p1-ang", `${ang1.toFixed(1)}deg`);
      root.style.setProperty("--bm-p1-sx", sx1.toFixed(3));
      root.style.setProperty("--bm-p1-sy", sy1.toFixed(3));

      root.style.setProperty("--bm-p2-x", `${(st.p2.x * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-p2-y", `${(st.p2.y * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-p2-s", (0.94 + Math.min(0.32, spd1 * 0.25)).toFixed(3));

      root.style.setProperty("--bm-p3-x", `${(st.p3.x * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-p3-y", `${(st.p3.y * 100).toFixed(2)}%`);
      root.style.setProperty("--bm-p3-ang", `${ang3.toFixed(1)}deg`);
      root.style.setProperty("--bm-p3-sx", sx3.toFixed(3));
      root.style.setProperty("--bm-p3-sy", sy3.toFixed(3));

      for (const id of LOBE_IDS) {
        const lobe = st.lobes[id];
        root.style.setProperty(`--bm-l${id}-x`, `${lobe.dx.toFixed(2)}%`);
        root.style.setProperty(`--bm-l${id}-y`, `${lobe.dy.toFixed(2)}%`);
        root.style.setProperty(`--bm-l${id}-s`, lobe.s.toFixed(4));
      }
    }, []);

    const stopPhysicsLoop = React.useCallback(() => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      physicsRef.current.lastTs = 0;
    }, []);

    const startPhysicsLoop = React.useCallback(() => {
      if (rafRef.current !== null) return;
      const stepSpring = (
        val: number,
        vel: number,
        target: number,
        stiffness: number,
        damping: number,
        dt: number,
      ): readonly [number, number] => {
        const acc = (target - val) * stiffness - vel * damping;
        const nextVel = vel + acc * dt;
        const nextVal = val + nextVel * dt;
        return [nextVal, nextVel];
      };

      const tick = (ts: number) => {
        const st = physicsRef.current;
        const cfg = configRef.current;
        const dt = st.lastTs > 0 ? Math.min(0.04, Math.max(0.004, (ts - st.lastTs) / 1000)) : 1 / 60;
        st.lastTs = ts;
        st.clock += dt;

        let energy = 0;

        // 1. Damped parallax spring (when interactive={true})
        const [npx, npvx] = stepSpring(st.px, st.pvx, st.targetPx, 28, 9.2, dt);
        const [npy, npvy] = stepSpring(st.py, st.pvy, st.targetPy, 28, 9.2, dt);
        st.px = npx;
        st.pvx = npvx;
        st.py = npy;
        st.pvy = npvy;
        energy += Math.abs(st.targetPx - st.px) + Math.abs(st.pvx) + Math.abs(st.targetPy - st.py) + Math.abs(st.pvy);

        // 2. Hover presence spring (smooth liquid fade-in and lingering dissolve)
        const presenceStiff = st.hoveredTarget > 0.5 ? 24 : 11;
        const presenceDamp = st.hoveredTarget > 0.5 ? 9.6 : 6.6;
        const [nPres, nPresVel] = stepSpring(
          st.presence,
          st.presenceVel,
          st.hoveredTarget,
          presenceStiff,
          presenceDamp,
          dt,
        );
        st.presence = Math.max(0, Math.min(1.05, nPres));
        st.presenceVel = nPresVel;
        energy += Math.abs(st.hoveredTarget - st.presence) * 18 + Math.abs(st.presenceVel) * 8;

        const effect = cfg.hoverEffect;
        const strength = cfg.hoverIntensity;
        const activePresence = Math.max(0, Math.min(1, st.presence));
        const centers = getLobeCenters(cfg.variant);

        // 3. Lead viscous particle p0 (second-order spring toward pointer)
        const [p0x, p0vx] = stepSpring(st.p0.x, st.p0.vx, st.targetX, 46, 11.4, dt);
        const [p0y, p0vy] = stepSpring(st.p0.y, st.p0.vy, st.targetY, 46, 11.4, dt);
        st.p0.x = p0x;
        st.p0.vx = p0vx;
        st.p0.y = p0y;
        st.p0.vy = p0vy;

        // 4. Trailing eddy p1 (coupled behind p0 with subtle perpendicular fluid curl)
        const orbitAngle = st.clock * (effect === "bloom" ? 1.15 : 1.75);
        const p1TargetX =
          effect === "disperse"
            ? st.p0.x + Math.cos(orbitAngle) * 0.135 - st.p0.vy * 0.055
            : effect === "bloom"
              ? st.p0.x + Math.cos(orbitAngle) * 0.12
              : st.p0.x - st.p0.vy * 0.045;
        const p1TargetY =
          effect === "disperse"
            ? st.p0.y + Math.sin(orbitAngle) * 0.135 + st.p0.vx * 0.055
            : effect === "bloom"
              ? st.p0.y + Math.sin(orbitAngle) * 0.10
              : st.p0.y + st.p0.vx * 0.045;
        const [p1x, p1vx] = stepSpring(st.p1.x, st.p1.vx, p1TargetX, 24, 8.2, dt);
        const [p1y, p1vy] = stepSpring(st.p1.y, st.p1.vy, p1TargetY, 24, 8.2, dt);
        st.p1.x = p1x;
        st.p1.vx = p1vx;
        st.p1.y = p1y;
        st.p1.vy = p1vy;

        // 5. Deep inertia wake p2 (slow heavy air-drag tail behind p1)
        const p2TargetX =
          effect === "disperse"
            ? st.p0.x + Math.cos(orbitAngle + 2.35) * 0.155
            : effect === "bloom"
              ? st.p0.x + Math.cos(-orbitAngle * 0.78 + 2.1) * 0.17
              : st.p1.x;
        const p2TargetY =
          effect === "disperse"
            ? st.p0.y + Math.sin(orbitAngle + 2.35) * 0.155
            : effect === "bloom"
              ? st.p0.y + Math.sin(-orbitAngle * 0.78 + 2.1) * 0.14
              : st.p1.y;
        const [p2x, p2vx] = stepSpring(st.p2.x, st.p2.vx, p2TargetX, 13, 6.4, dt);
        const [p2y, p2vy] = stepSpring(st.p2.y, st.p2.vy, p2TargetY, 13, 6.4, dt);
        st.p2.x = p2x;
        st.p2.vx = p2vx;
        st.p2.y = p2y;
        st.p2.vy = p2vy;

        // 6. Sympathetic bridge mote p3 (bridges p0 and the nearest background mist lobe!)
        let nearestCenter: readonly [number, number] = centers.b;
        let minDist = Infinity;
        for (const id of LOBE_IDS) {
          const [cx, cy] = centers[id];
          const d = Math.hypot(st.p0.x - cx, st.p0.y - cy);
          if (d < minDist) {
            minDist = d;
            nearestCenter = [cx, cy];
          }
        }
        const bridgeMix = effect === "disperse" ? 0.62 : 0.44;
        const p3TargetX = st.p0.x + (nearestCenter[0] - st.p0.x) * bridgeMix;
        const p3TargetY = st.p0.y + (nearestCenter[1] - st.p0.y) * bridgeMix;
        const [p3x, p3vx] = stepSpring(st.p3.x, st.p3.vx, p3TargetX, 18, 7.6, dt);
        const [p3y, p3vy] = stepSpring(st.p3.y, st.p3.vy, p3TargetY, 18, 7.6, dt);
        st.p3.x = p3x;
        st.p3.vx = p3vx;
        st.p3.y = p3y;
        st.p3.vy = p3vy;

        // Velocity-coupled sheen tilt
        const targetSheenVel = Math.max(-14, Math.min(14, st.p0.vx * 18));
        st.sheenVel += (targetSheenVel - st.sheenVel) * Math.min(1, dt * 8);

        energy +=
          (Math.abs(st.targetX - st.p0.x) +
            Math.abs(st.targetY - st.p0.y) +
            Math.abs(st.p0.vx) +
            Math.abs(st.p0.vy) +
            Math.abs(st.p1.vx) +
            Math.abs(st.p1.vy) +
            Math.abs(st.p2.vx) +
            Math.abs(st.p2.vy) +
            Math.abs(st.p3.vx) +
            Math.abs(st.p3.vy)) *
          60;

        // 7. Physical coupling with all 5 background mist lobes (individual spring-damper lag)
        for (let idx = 0; idx < LOBE_IDS.length; idx++) {
          const id = LOBE_IDS[idx];
          const lobe = st.lobes[id];
          const [cx, cy] = centers[id];
          const rx = st.p0.x - cx;
          const ry = st.p0.y - cy;
          const dist = Math.hypot(rx, ry);
          const kernel = Math.exp(-(dist * dist) / (2 * 0.42 * 0.42)) * activePresence * strength;

          let tDx = 0;
          let tDy = 0;
          let tScale = 1;

          if (effect === "attract" && activePresence > 0.002) {
            // Pull nearby background clouds toward the damped pointer with soft fluid swirl & swell
            tDx = (rx * 24 - ry * 3.8) * kernel;
            tDy = (ry * 24 + rx * 3.8) * kernel;
            tScale = 1 + 0.16 * kernel;
          } else if (effect === "disperse" && activePresence > 0.002) {
            // Gently part and swirl surrounding clouds outward around the wake
            const inv = 1 / (dist + 0.12);
            const nx = rx * inv;
            const ny = ry * inv;
            tDx = (-nx * 14.5 - ny * 4.6 + st.p0.vx * 3.2) * kernel;
            tDy = (-ny * 14.5 + nx * 4.6 + st.p0.vy * 3.2) * kernel;
            tScale = 1 + (dist < 0.24 ? -0.10 : 0.08) * kernel;
          } else if (effect === "sheen" && activePresence > 0.002) {
            // Subtle viscous shear along cursor velocity + gentle chromatic drift
            tDx = (st.p0.vx * 8.5 + rx * 5.2) * kernel;
            tDy = (st.p0.vy * 6.5 + ry * 4.2) * kernel;
            tScale = 1 + 0.06 * kernel;
          } else if (effect === "bloom" && activePresence > 0.002) {
            // Harmonic expansion & soft gravitational lean toward pointer center of mass
            tDx = rx * 9.5 * kernel;
            tDy = ry * 9.5 * kernel;
            tScale = 1 + (0.075 + 0.095 * kernel) * activePresence;
          }

          // Stagger spring stiffness slightly per lobe so clouds move organically, never in lockstep
          const lobeStiff = 15 + idx * 2.2;
          const lobeDamp = 6.8 + idx * 0.45;
          const [ndx, nvx] = stepSpring(lobe.dx, lobe.vx, tDx, lobeStiff, lobeDamp, dt);
          const [ndy, nvy] = stepSpring(lobe.dy, lobe.vy, tDy, lobeStiff, lobeDamp, dt);
          const [ns, nvs] = stepSpring(lobe.s, lobe.vs, tScale, 16, 7.2, dt);
          lobe.dx = ndx;
          lobe.vx = nvx;
          lobe.dy = ndy;
          lobe.vy = nvy;
          lobe.s = ns;
          lobe.vs = nvs;

          energy +=
            Math.abs(tDx - lobe.dx) +
            Math.abs(tDy - lobe.dy) +
            Math.abs(lobe.vx) +
            Math.abs(lobe.vy) +
            Math.abs(tScale - lobe.s) * 20;
        }

        flushPhysicsVars();

        const keepOrbiting =
          st.hoveredTarget > 0.5 &&
          (effect === "disperse" || effect === "bloom") &&
          !cfg.effectiveReducedMotion;

        if (keepOrbiting || energy > 0.06) {
          rafRef.current = window.requestAnimationFrame(tick);
        } else {
          st.lastTs = 0;
          rafRef.current = null;
        }
      };
      rafRef.current = window.requestAnimationFrame(tick);
    }, [flushPhysicsVars]);

    React.useEffect(() => {
      const st = physicsRef.current;
      if (!hasHoverOptics) {
        setIsHovered(false);
        st.hoveredTarget = 0;
      }
      const allowParallax = interactive && !isMotionStopped;
      const allowPhysics = hasHoverOptics && !effectiveReducedMotion;
      if (!allowParallax) {
        st.targetPx = 0;
        st.targetPy = 0;
        st.px = 0;
        st.py = 0;
        st.pvx = 0;
        st.pvy = 0;
      }
      if (!allowPhysics) {
        st.hoveredTarget = 0;
        st.presence = hasHoverOptics && isHovered ? 1 : 0;
        st.presenceVel = 0;
        st.sheenVel = 0;
        st.p0 = { x: 0.5, y: 0.42, vx: 0, vy: 0 };
        st.p1 = { x: 0.5, y: 0.42, vx: 0, vy: 0 };
        st.p2 = { x: 0.5, y: 0.42, vx: 0, vy: 0 };
        st.p3 = { x: 0.5, y: 0.42, vx: 0, vy: 0 };
        for (const id of LOBE_IDS) {
          st.lobes[id] = { dx: 0, dy: 0, vx: 0, vy: 0, s: 1, vs: 0 };
        }
        stopPhysicsLoop();
        flushPhysicsVars();
      } else if (isHovered) {
        st.hoveredTarget = 1;
        startPhysicsLoop();
      }
      return stopPhysicsLoop;
    }, [
      interactive,
      hasHoverOptics,
      isHovered,
      isMotionStopped,
      effectiveReducedMotion,
      resolvedHoverEffect,
      stopPhysicsLoop,
      startPhysicsLoop,
      flushPhysicsVars,
    ]);

    const handlePointerEnter = React.useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        onPointerEnter?.(event);
        if (!hasHoverOptics) return;
        const st = physicsRef.current;
        if (effectiveReducedMotion) {
          st.presence = 1;
          flushPhysicsVars();
          setIsHovered(true);
          return;
        }
        if (internalRef.current) {
          const rect = internalRef.current.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
            const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
            st.targetX = nx;
            st.targetY = ny;
            // When waking from rest, seed the particle chain near the entry edge so it drifts in naturally.
            if (st.presence < 0.08) {
              st.p0 = { x: nx, y: ny, vx: 0, vy: 0 };
              st.p1 = { x: nx, y: ny, vx: 0, vy: 0 };
              st.p2 = { x: nx, y: ny, vx: 0, vy: 0 };
              st.p3 = { x: nx, y: ny, vx: 0, vy: 0 };
            }
          }
        }
        st.hoveredTarget = 1;
        setIsHovered(true);
        startPhysicsLoop();
      },
      [effectiveReducedMotion, flushPhysicsVars, hasHoverOptics, onPointerEnter, startPhysicsLoop],
    );

    const handlePointerMove = React.useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        onPointerMove?.(event);
        const trackParallax = interactive && !isMotionStopped;
        const trackOptics = hasHoverOptics && !effectiveReducedMotion;
        if ((!trackParallax && !trackOptics) || !internalRef.current) return;
        const rect = internalRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const normX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        const normY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
        const st = physicsRef.current;

        if (trackParallax) {
          const travel = variant === "bloom" ? 22 : 30;
          st.targetPx = Math.max(-travel, Math.min(travel, (normX - 0.5) * travel * 2));
          st.targetPy = Math.max(-travel, Math.min(travel, (normY - 0.5) * travel * 2));
        }
        if (trackOptics) {
          st.targetX = normX;
          st.targetY = normY;
          st.hoveredTarget = 1;
          if (!isHovered) setIsHovered(true);
        }
        startPhysicsLoop();
      },
      [
        effectiveReducedMotion,
        hasHoverOptics,
        interactive,
        isHovered,
        isMotionStopped,
        onPointerMove,
        startPhysicsLoop,
        variant,
      ],
    );

    const handlePointerLeave = React.useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        onPointerLeave?.(event);
        const st = physicsRef.current;
        if (hasHoverOptics) {
          setIsHovered(false);
          if (effectiveReducedMotion) {
            st.presence = 0;
            flushPhysicsVars();
          } else {
            st.hoveredTarget = 0;
            startPhysicsLoop();
          }
        }
        if (interactive && !isMotionStopped) {
          st.targetPx = 0;
          st.targetPy = 0;
          startPhysicsLoop();
        }
      },
      [
        effectiveReducedMotion,
        flushPhysicsVars,
        hasHoverOptics,
        interactive,
        isMotionStopped,
        onPointerLeave,
        startPhysicsLoop,
      ],
    );

    const resolvedBase =
      baseColor ?? (theme === "dark" ? resolvedPreset.baseDark : resolvedPreset.baseLight);
    const durScale = resolveDurationScale(speed);
    const resolvedGrainOpacity =
      typeof grainOpacity === "number"
        ? Math.max(0, Math.min(0.14, grainOpacity))
        : theme === "dark"
          ? 0.044
          : 0.032;
    const safeTransitionMs = effectiveReducedMotion ? 0 : Math.max(150, transitionMs);
    const c1Rgb = toRgbTriplet(c1, "255, 171, 171");
    const c2Rgb = toRgbTriplet(c2, "254, 158, 142");
    const c3Rgb = toRgbTriplet(c3, "251, 157, 106");
    const isDarkTheme = theme === "dark";

    const rootStyle = {
      backgroundColor: resolvedBase,
      "--bm-dur-scale": String(durScale),
      "--bm-veil-low": isDarkTheme ? "0.08" : "0.14",
      "--bm-veil-high": isDarkTheme ? "0.24" : "0.34",
      "--bm-hx": "50%",
      "--bm-hy": "42%",
      "--bm-tx": "0",
      "--bm-ty": "0",
      "--bm-presence": "0",
      "--bm-c1-rgb": c1Rgb,
      "--bm-c2-rgb": c2Rgb,
      "--bm-c3-rgb": c3Rgb,
      ...style,
    } as React.CSSProperties;

    const scaleAlpha = (base: number) =>
      +Math.min(0.92, base * resolvedHoverIntensity).toFixed(3);

    const p0Bg = React.useMemo(
      () =>
        buildGaussianMist(
          c2,
          isDarkTheme ? scaleAlpha(0.58) : scaleAlpha(0.54),
        ),
      [c2, isDarkTheme, resolvedHoverIntensity],
    );
    const p1Bg = React.useMemo(
      () =>
        buildGaussianMist(
          c1,
          isDarkTheme ? scaleAlpha(0.56) : scaleAlpha(0.62),
        ),
      [c1, isDarkTheme, resolvedHoverIntensity],
    );
    const p2Bg = React.useMemo(
      () =>
        buildGaussianMist(
          c3,
          isDarkTheme ? scaleAlpha(0.50) : scaleAlpha(0.52),
        ),
      [c3, isDarkTheme, resolvedHoverIntensity],
    );
    const p3Bg = React.useMemo(
      () =>
        buildGaussianMist(
          c2,
          isDarkTheme ? scaleAlpha(0.46) : scaleAlpha(0.48),
        ),
      [c2, isDarkTheme, resolvedHoverIntensity],
    );

    const renderHoverOptics = () => {
      if (!hasHoverOptics) return null;

      if (resolvedHoverEffect === "attract") {
        // Blurred chromatic mist particles that fuse seamlessly with the moving background lobes
        return (
          <div className="mova-bm-optics" aria-hidden="true">
            <div
              className="mova-bm-particle-field"
              style={{ mixBlendMode: isDarkTheme ? "screen" : "normal" }}
            >
              <div className="mova-bm-particle mova-bm-p3" style={{ background: p3Bg }} />
              <div className="mova-bm-particle mova-bm-p2" style={{ background: p2Bg }} />
              <div className="mova-bm-particle mova-bm-p1" style={{ background: p1Bg }} />
              <div className="mova-bm-particle mova-bm-p0" style={{ background: p0Bg }} />
            </div>
          </div>
        );
      }

      if (resolvedHoverEffect === "disperse") {
        // Soft atmospheric pocket at p0 surrounded by swirling chromatic eddy particles
        const pocketBg = buildGaussianMist(
          resolvedBase,
          isDarkTheme ? scaleAlpha(0.72) : scaleAlpha(0.78),
        );
        return (
          <div className="mova-bm-optics" aria-hidden="true">
            <div className="mova-bm-particle-field">
              <div
                className="mova-bm-particle mova-bm-p0"
                style={{
                  background: pocketBg,
                  width: "30%",
                  height: "38%",
                }}
              />
            </div>
            <div
              className="mova-bm-particle-field"
              style={{ mixBlendMode: isDarkTheme ? "screen" : "normal" }}
            >
              <div className="mova-bm-particle mova-bm-p3" style={{ background: p3Bg }} />
              <div className="mova-bm-particle mova-bm-p2" style={{ background: p2Bg }} />
              <div className="mova-bm-particle mova-bm-p1" style={{ background: p1Bg }} />
            </div>
          </div>
        );
      }

      if (resolvedHoverEffect === "sheen") {
        return (
          <div className="mova-bm-optics" aria-hidden="true">
            <div
              className="mova-bm-particle-field"
              style={{
                mixBlendMode: isDarkTheme ? "screen" : "normal",
                opacity: 0.65,
              }}
            >
              <div className="mova-bm-particle mova-bm-p1" style={{ background: p1Bg }} />
              <div className="mova-bm-particle mova-bm-p2" style={{ background: p2Bg }} />
            </div>
            <div
              className="mova-bm-opt-sheen-tilt"
              style={{
                background: isDarkTheme
                  ? `linear-gradient(116deg, transparent 26%, rgba(${c1Rgb}, ${scaleAlpha(0.16)}) 39%, rgba(255, 255, 255, ${scaleAlpha(0.14)}) 50%, rgba(${c3Rgb}, ${scaleAlpha(0.15)}) 61%, transparent 74%)`
                  : `linear-gradient(116deg, transparent 26%, rgba(${c1Rgb}, ${scaleAlpha(0.16)}) 38%, rgba(255, 255, 255, ${scaleAlpha(0.72)}) 50%, rgba(${c3Rgb}, ${scaleAlpha(0.18)}) 62%, transparent 74%)`,
                mixBlendMode: isDarkTheme ? "screen" : "normal",
              }}
            />
            <div
              className="mova-bm-opt-sheen-pass"
              style={{
                background: isDarkTheme
                  ? `linear-gradient(112deg, transparent 36%, rgba(${c2Rgb}, ${scaleAlpha(0.24)}) 50%, transparent 64%)`
                  : `linear-gradient(112deg, transparent 36%, rgba(255, 255, 255, ${scaleAlpha(0.78)}) 50%, transparent 64%)`,
                mixBlendMode: isDarkTheme ? "screen" : "normal",
              }}
            />
          </div>
        );
      }

      // "bloom": softly orbiting chromatic motes + calm horizon radiance
      return (
        <div className="mova-bm-optics" aria-hidden="true">
          <div
            className="mova-bm-particle-field"
            style={{
              mixBlendMode: isDarkTheme ? "screen" : "normal",
              opacity: 0.72,
            }}
          >
            <div className="mova-bm-particle mova-bm-p1" style={{ background: p1Bg }} />
            <div className="mova-bm-particle mova-bm-p2" style={{ background: p2Bg }} />
            <div className="mova-bm-particle mova-bm-p3" style={{ background: p3Bg }} />
          </div>
          <div
            className="mova-bm-opt-layer"
            style={{
              background: isDarkTheme
                ? `radial-gradient(ellipse 76% 52% at var(--bm-hx) -12%, rgba(${c2Rgb}, ${scaleAlpha(0.26)}) 0%, rgba(${c1Rgb}, ${scaleAlpha(0.12)}) 46%, transparent 78%)`
                : `radial-gradient(ellipse 78% 50% at var(--bm-hx) -12%, rgba(255, 255, 255, ${scaleAlpha(0.78)}) 0%, rgba(${c2Rgb}, ${scaleAlpha(0.18)}) 46%, transparent 78%)`,
              mixBlendMode: isDarkTheme ? "screen" : "normal",
            }}
          />
        </div>
      );
    };

    const renderHoverRim = () => {
      if (!hasHoverOptics) return null;
      let background: string;
      if (resolvedHoverEffect === "bloom") {
        background = isDarkTheme
          ? `linear-gradient(180deg, rgba(255, 255, 255, ${scaleAlpha(0.32)}) 0%, rgba(${c1Rgb}, ${scaleAlpha(0.22)}) 26%, transparent 58%)`
          : `linear-gradient(180deg, rgba(255, 255, 255, ${scaleAlpha(0.86)}) 0%, rgba(${c2Rgb}, ${scaleAlpha(0.28)}) 30%, transparent 60%)`;
      } else if (resolvedHoverEffect === "sheen") {
        background = isDarkTheme
          ? `linear-gradient(116deg, transparent 22%, rgba(${c1Rgb}, ${scaleAlpha(0.32)}) 44%, rgba(255, 255, 255, ${scaleAlpha(0.34)}) 50%, rgba(${c3Rgb}, ${scaleAlpha(0.26)}) 58%, transparent 78%)`
          : `linear-gradient(116deg, transparent 22%, rgba(255, 255, 255, ${scaleAlpha(0.9)}) 50%, rgba(${c3Rgb}, ${scaleAlpha(0.3)}) 62%, transparent 78%)`;
      } else {
        background = isDarkTheme
          ? `radial-gradient(circle 300px at var(--bm-hx) var(--bm-hy), rgba(${c2Rgb}, ${scaleAlpha(0.42)}) 0%, rgba(${c1Rgb}, ${scaleAlpha(0.22)}) 44%, transparent 78%)`
          : `radial-gradient(circle 300px at var(--bm-hx) var(--bm-hy), rgba(255, 255, 255, ${scaleAlpha(0.9)}) 0%, rgba(${c3Rgb}, ${scaleAlpha(0.36)}) 46%, transparent 78%)`;
      }
      return (
        <div
          className="mova-bm-rim"
          aria-hidden="true"
          style={{ background }}
        />
      );
    };

    return (
      <div
        ref={setMergedRef}
        className={className ? `mova-bm-root ${className}` : "mova-bm-root"}
        style={rootStyle}
        data-preset={activePresetId}
        data-variant={variant}
        data-theme={theme}
        data-intensity={intensity}
        data-hover-effect={resolvedHoverEffect}
        data-hovered={isHovered ? "true" : "false"}
        data-paused={paused ? "true" : "false"}
        data-reduced-motion={effectiveReducedMotion ? "true" : "false"}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        {...rest}
      >
        <div ref={stageRef} className="mova-bm-stage" aria-hidden="true">
          {previousLayer && (
            <MistCloudLayer
              key={previousLayer.id}
              colors={previousLayer.colors}
              theme={theme}
              variant={variant}
              intensity={intensity}
              opacity={fadeInCurrent ? 0 : 1}
              transitionMs={safeTransitionMs}
            />
          )}
          <MistCloudLayer
            key={currentLayer.id}
            colors={currentLayer.colors}
            theme={theme}
            variant={variant}
            intensity={intensity}
            opacity={fadeInCurrent ? 1 : 0}
            transitionMs={safeTransitionMs}
          />
        </div>

        {renderHoverOptics()}

        {grain && resolvedGrainOpacity > 0 && (
          <div
            className="mova-bm-grain"
            aria-hidden="true"
            style={{
              backgroundImage: `url("${GRAIN_SVG}")`,
              opacity: resolvedGrainOpacity,
              mixBlendMode: isDarkTheme ? "soft-light" : "multiply",
            }}
          />
        )}

        {children !== undefined && children !== null && (
          <div
            className={
              contentClassName
                ? `mova-bm-content ${contentClassName}`
                : "mova-bm-content"
            }
          >
            {children}
          </div>
        )}

        {renderHoverRim()}
      </div>
    );
  },
);

BreathingMist.displayName = "BreathingMist";

export default BreathingMist;
