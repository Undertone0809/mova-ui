"use client";

import * as React from "react";

export type SpatialCardTheme = "light" | "dark";
export type SpatialCardMotionMode = "spring" | "instant";
export type SpatialCardFinish = "titanium" | "silver" | "plum" | "obsidian";

export interface SpatialCardItem {
  /** Stable unique identifier for this card tier. */
  id: string;
  /** Display tier title shown in the picker and confirmation sheet. */
  name: string;
  /** Formatted price cadence label (e.g. `"$199 / year"`). */
  priceLabel: string;
  /** Short price tag shown in the confirmation summary (e.g. `"$199"`). */
  shortPrice: string;
  /** Exact charge amount formatted for checkout CTA (e.g. `"$199.00"`). */
  feeAmount: string;
  /** Masked card number rendered across front faces. */
  number?: string;
  /** Cardholder label rendered on the card front. */
  holder?: string;
  /** Network mark label (default: `"VISA"`). */
  brand?: string;
  /** 3-digit security code revealed on the magnetic-stripe back face during 3D flips. */
  cvv?: string;
  /** Metallic brushed finish preset. */
  finish?: SpatialCardFinish;
  /** Optional custom CSS background gradient overriding `finish`. */
  customSurface?: string;
  /** Subtitle in the confirmation modal summary. */
  subtitle?: string;
}

export interface SpatialCardTransaction {
  id: string;
  title: string;
  timestamp: string;
  amount: string;
  positive?: boolean;
  icon?: "out" | "in" | "swap";
}

export interface SpatialCardTransitionProps {
  /** Card tiers available in the shared-element picker and 3D flip carousel. */
  cards?: readonly SpatialCardItem[];
  /** Greeting text shown at the top of the home wallet surface. */
  greeting?: string;
  /** Formatted available balance displayed on the home wallet surface. */
  balance?: string;
  /** Balance label shown above the balance value. */
  balanceLabel?: string;
  /** Recent activity rows rendered beneath the horizontal card. */
  transactions?: readonly SpatialCardTransaction[];
  /** Controlled expanded picker state (`false` = Home wallet, `true` = Card picker). */
  open?: boolean;
  /** Initial expanded state when uncontrolled (default: `false`). */
  defaultOpen?: boolean;
  /** Called whenever the shared-element transition opens or returns to Home. */
  onOpenChange?: (open: boolean) => void;
  /** Controlled active card index. */
  activeIndex?: number;
  /** Initial active card index when uncontrolled (default: `0`). */
  defaultActiveIndex?: number;
  /** Called when the user flips/switches to another card. */
  onActiveIndexChange?: (index: number) => void;
  /** Controlled spatial-depth confirmation modal state. */
  modalOpen?: boolean;
  /** Initial modal open state when uncontrolled (default: `false`). */
  defaultModalOpen?: boolean;
  /** Called when the confirmation sheet opens or dismisses. */
  onModalOpenChange?: (open: boolean) => void;
  /** Called when the user confirms payment in the spatial-depth sheet. */
  onConfirm?: (card: SpatialCardItem, index: number) => void;
  /** Spring stiffness for spatial transitions (default: `230`, clamped 90–480). */
  stiffness?: number;
  /** Spring damping coefficient (default: `25`, clamped 10–55). */
  damping?: number;
  /** Background scale when the spatial-depth modal sheet is open (default: `0.92`, clamped 0.84–0.98). */
  depthScale?: number;
  /** Background dimming opacity when the modal sheet is open (default: `0.34`, clamped 0.1–0.6). */
  depthDim?: number;
  /** Underlying page horizontal parallax ratio during edge swipe back (default: `0.3`, clamped 0.1–0.5). */
  parallaxRatio?: number;
  /** Simulation playback speed multiplier (default: `1`, clamped 0.2–1.5; use `0.35` for slow-mo inspection). */
  timeScale?: number;
  /** Toggle between spring physics and stiff non-continuous mode for comparison (default: `"spring"`). */
  motionMode?: SpatialCardMotionMode;
  /** Native app surface color scheme (default: `"light"`). */
  theme?: SpatialCardTheme;
  /** Show live 60fps physics telemetry readout pill inside the viewport (default: `false`). */
  showTelemetry?: boolean;
  /** Compact catalog card layout sizing (default: `false`). */
  compact?: boolean;
  /** Override `prefers-reduced-motion` detection. */
  reducedMotion?: boolean;
  /** Optional wrapper class name. */
  className?: string;
  /** Optional wrapper inline styles. */
  style?: React.CSSProperties;
}

export const SPATIAL_CARD_DEFAULTS = Object.freeze({
  stiffness: 230,
  damping: 25,
  depthScale: 0.92,
  depthDim: 0.34,
  parallaxRatio: 0.3,
  timeScale: 1,
  motionMode: "spring" as SpatialCardMotionMode,
  theme: "light" as SpatialCardTheme,
});

export const DEFAULT_SPATIAL_CARDS: readonly SpatialCardItem[] = Object.freeze([
  {
    id: "titanium",
    name: "Titanium",
    priceLabel: "$199 / year",
    shortPrice: "$199",
    feeAmount: "$199.00",
    number: "4514 •••• 9385",
    holder: "ALEX MORGAN",
    brand: "VISA",
    cvv: "842",
    finish: "titanium",
    subtitle: "Brushed metal · Instant virtual",
  },
  {
    id: "silver",
    name: "Silver",
    priceLabel: "$99 / year",
    shortPrice: "$99",
    feeAmount: "$99.00",
    number: "4514 •••• 9385",
    holder: "ALEX MORGAN",
    brand: "VISA",
    cvv: "319",
    finish: "silver",
    subtitle: "Anodized steel · Instant virtual",
  },
  {
    id: "plum",
    name: "Obsidian Plum",
    priceLabel: "$49 / year",
    shortPrice: "$49",
    feeAmount: "$49.00",
    number: "4514 •••• 9385",
    holder: "ALEX MORGAN",
    brand: "VISA",
    cvv: "604",
    finish: "plum",
    subtitle: "Matte alloy · Instant virtual",
  },
]);

export const DEFAULT_SPATIAL_TRANSACTIONS: readonly SpatialCardTransaction[] = Object.freeze([
  { id: "tx-1", title: "Transfer", timestamp: "Today · 4:07 PM", amount: "-$1,050.00", icon: "out" },
  { id: "tx-2", title: "Treasury Payout", timestamp: "Today · 2:20 PM", amount: "+$2,400.00", positive: true, icon: "in" },
  { id: "tx-3", title: "FX Conversion", timestamp: "Yesterday · 6:15 PM", amount: "$950.00", icon: "swap" },
]);

interface SpringState {
  x: number;
  v: number;
  target: number;
  k: number;
  c: number;
}

const BASE_W = 366;
const BASE_H = 618;
const CARD_W = 318;
const CARD_H = 198;
const HOME_CARD_X = (BASE_W - CARD_W) / 2; // 24px
const HOME_CARD_Y = 122;
const PICKER_CARD_X = (BASE_W - CARD_W) / 2; // 24px
const PICKER_CARD_Y = 204;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function createSpring(value: number, k: number, c: number): SpringState {
  return { x: value, v: 0, target: value, k, c };
}

function stepSpring(s: SpringState, dt: number, instant: boolean): void {
  if (instant) {
    s.x = s.target;
    s.v = 0;
    return;
  }
  const force = -s.k * (s.x - s.target) - s.c * s.v;
  s.v += force * dt;
  s.x += s.v * dt;
  if (Math.abs(s.target - s.x) < 0.0008 && Math.abs(s.v) < 0.004) {
    s.x = s.target;
    s.v = 0;
  }
}

function finishClass(finish?: SpatialCardFinish): string {
  switch (finish) {
    case "silver":
      return "mova-sct-metal-silver";
    case "plum":
      return "mova-sct-metal-plum";
    case "obsidian":
      return "mova-sct-metal-obsidian";
    default:
      return "mova-sct-metal-titanium";
  }
}

const SCOPED_STYLES = `
.mova-sct-root {
  --sct-bg: #f4f4f2;
  --sct-surface: #ffffff;
  --sct-surface-subtle: #ebebea;
  --sct-ink: #141513;
  --sct-muted: #70746c;
  --sct-border: rgba(20, 21, 19, 0.08);
  --sct-border-strong: rgba(20, 21, 19, 0.16);
  --sct-cta-bg: #141513;
  --sct-cta-fg: #ffffff;
  --sct-positive: #15803d;
  --sct-sheet-bg: #ffffff;
  --sct-sheet-subcard: #f5f5f2;
  --sct-shadow-color: rgba(16, 17, 15, 0.22);
  --sct-font: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", sans-serif;
  --sct-mono: "SF Mono", ui-monospace, Menlo, Consolas, monospace;
  position: relative;
  width: 100%;
  max-width: 390px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-family: var(--sct-font);
  color: var(--sct-ink);
  -webkit-font-smoothing: antialiased;
  user-select: none;
  box-sizing: border-box;
}
.mova-sct-root[data-theme="dark"] {
  --sct-bg: #0e0e10;
  --sct-surface: #18181b;
  --sct-surface-subtle: #242429;
  --sct-ink: #f4f4f2;
  --sct-muted: #93968e;
  --sct-border: rgba(255, 255, 255, 0.09);
  --sct-border-strong: rgba(255, 255, 255, 0.18);
  --sct-cta-bg: #f4f4f2;
  --sct-cta-fg: #111113;
  --sct-positive: #4ade80;
  --sct-sheet-bg: #1a1b1e;
  --sct-sheet-subcard: #232429;
  --sct-shadow-color: rgba(0, 0, 0, 0.56);
}
.mova-sct-viewport {
  position: relative;
  width: 100%;
  height: 618px;
  overflow: hidden;
  background: var(--sct-bg);
  isolation: isolate;
  touch-action: none;
  box-sizing: border-box;
}
.mova-sct-root.is-compact {
  width: 248px;
  max-width: 248px;
  flex-shrink: 0;
}
.mova-sct-root.is-compact .mova-sct-viewport {
  width: 248px;
  height: 418px;
  border-radius: 20px;
  border: 1px solid var(--sct-border-strong);
}
.mova-sct-canvas {
  position: absolute;
  top: 0;
  left: 50%;
  width: 366px;
  height: 618px;
  margin-left: -183px;
  transform-origin: top center;
  overflow: hidden;
  background: var(--sct-bg);
}
.mova-sct-root.is-compact .mova-sct-canvas {
  transform: scale(0.6776);
}

/* =========================================================
   SCREEN 1: WALLET HOME (Frameless native mobile canvas)
   ========================================================= */
.mova-sct-home {
  position: absolute;
  inset: 0;
  background: var(--sct-bg);
  z-index: 10;
  will-change: transform;
  padding: 12px 24px 0;
  box-sizing: border-box;
}
.mova-sct-home-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.mova-sct-greeting {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--sct-ink);
}
.mova-sct-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mova-sct-circle-btn {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid var(--sct-border);
  background: var(--sct-surface);
  color: var(--sct-ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  transition: background-color 150ms ease, transform 120ms ease;
}
.mova-sct-circle-btn:active {
  transform: scale(0.93);
}
.mova-sct-circle-btn:focus-visible,
.mova-sct-back-btn:focus-visible,
.mova-sct-cta:focus-visible,
.mova-sct-dot:focus-visible,
.mova-sct-card-anchor:focus-visible,
.mova-sct-sheet-close:focus-visible,
.mova-sct-pay-btn:focus-visible,
.mova-sct-dock-btn:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}
.mova-sct-balance-label {
  font-size: 12px;
  color: var(--sct-muted);
  margin-bottom: 2px;
}
.mova-sct-balance-val {
  font-size: 34px;
  font-weight: 700;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
  line-height: 1.08;
  color: var(--sct-ink);
}
.mova-sct-rest-card {
  position: absolute;
  top: 122px;
  left: 24px;
  width: 318px;
  height: 198px;
  border-radius: 17px;
  overflow: hidden;
  pointer-events: none;
  opacity: 0;
}
.mova-sct-activity {
  margin-top: 222px;
}
.mova-sct-act-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 13.5px;
  font-weight: 650;
  color: var(--sct-ink);
}
.mova-sct-act-more {
  font-size: 12px;
  font-weight: 500;
  color: var(--sct-muted);
}
.mova-sct-tx-card {
  background: var(--sct-surface);
  border: 1px solid var(--sct-border);
  border-radius: 16px;
  padding: 2px 14px;
}
.mova-sct-tx-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 0;
  border-bottom: 1px solid var(--sct-border);
}
.mova-sct-tx-row:last-child {
  border-bottom: 0;
}
.mova-sct-tx-left {
  display: flex;
  align-items: center;
  gap: 11px;
}
.mova-sct-tx-ico {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: var(--sct-surface-subtle);
  color: var(--sct-ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}
.mova-sct-tx-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--sct-ink);
  line-height: 1.25;
}
.mova-sct-tx-time {
  font-size: 11px;
  color: var(--sct-muted);
}
.mova-sct-tx-amt {
  font-size: 13px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  color: var(--sct-ink);
}
.mova-sct-tx-amt.is-pos {
  color: var(--sct-positive);
}
.mova-sct-dock {
  position: absolute;
  bottom: 14px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px;
  border-radius: 999px;
  background: var(--sct-cta-bg);
}
.mova-sct-dock-btn {
  width: 40px;
  height: 34px;
  border-radius: 999px;
  border: 0;
  background: transparent;
  color: var(--sct-cta-fg);
  opacity: 0.56;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
}
.mova-sct-dock-btn.is-active {
  background: var(--sct-cta-fg);
  color: var(--sct-cta-bg);
  opacity: 1;
}
.mova-sct-home-scrim {
  position: absolute;
  inset: 0;
  background: #000000;
  opacity: 0;
  pointer-events: none;
  z-index: 15;
}

/* =========================================================
   SCREEN 2: CARD PICKER
   ========================================================= */
.mova-sct-picker-shell {
  position: absolute;
  inset: 0;
  z-index: 20;
  pointer-events: none;
  will-change: transform;
}
.mova-sct-picker-shell.is-interactive {
  pointer-events: auto;
}
.mova-sct-picker {
  position: absolute;
  inset: 0;
  background: var(--sct-bg);
  overflow: hidden;
  will-change: transform, border-radius, opacity;
  transform-origin: center top;
}
.mova-sct-edge-shadow {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -18px;
  width: 18px;
  background: linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.22) 100%);
  pointer-events: none;
  opacity: 0;
}
.mova-sct-picker-dim {
  position: absolute;
  inset: 0;
  background: #000000;
  opacity: 0;
  pointer-events: none;
  z-index: 45;
}
.mova-sct-picker-top {
  padding: 12px 22px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.mova-sct-picker-nav {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.mova-sct-back-btn {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--sct-ink);
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 550;
  padding: 4px 6px 4px 0;
  cursor: pointer;
  border-radius: 6px;
}
.mova-sct-swipe-hint {
  font-size: 11px;
  color: var(--sct-muted);
}
.mova-sct-tier-title {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--sct-ink);
  line-height: 1.15;
  transition: opacity 180ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 180ms ease;
}
.mova-sct-tier-price {
  font-size: 12.5px;
  color: var(--sct-muted);
  font-variant-numeric: tabular-nums;
  margin-top: 3px;
  transition: opacity 180ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.mova-sct-tier-title.is-swapping {
  opacity: 0;
  transform: translateY(5px);
  filter: blur(2px);
}
.mova-sct-tier-price.is-swapping {
  opacity: 0;
  transform: translateY(4px);
}
.mova-sct-carousel {
  position: relative;
  width: 100%;
  height: 400px;
  margin-top: 6px;
}
.mova-sct-peek {
  position: absolute;
  top: 44px;
  width: 34px;
  height: 318px;
  cursor: pointer;
  opacity: 0;
  z-index: 32;
  border: 1px solid rgba(255, 255, 255, 0.24);
  padding: 0;
}
.mova-sct-peek-left {
  left: 0;
  border-left: 0;
  border-radius: 0 18px 18px 0;
}
.mova-sct-peek-right {
  right: 0;
  border-right: 0;
  border-radius: 18px 0 0 18px;
}
.mova-sct-ground-shadow {
  position: absolute;
  left: 50%;
  top: 382px;
  width: 204px;
  height: 18px;
  transform: translateX(-50%);
  border-radius: 999px;
  background: radial-gradient(ellipse at center, var(--sct-shadow-color) 0%, rgba(0, 0, 0, 0) 76%);
  pointer-events: none;
  opacity: 0;
}
.mova-sct-picker-bottom {
  position: absolute;
  bottom: 16px;
  left: 24px;
  right: 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}
.mova-sct-dots {
  display: flex;
  align-items: center;
  gap: 7px;
}
.mova-sct-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  border: 0;
  padding: 0;
  background: var(--sct-border-strong);
  cursor: pointer;
  transition: width 220ms cubic-bezier(0.22, 1, 0.36, 1), background-color 180ms ease;
}
.mova-sct-dot.is-active {
  width: 20px;
  background: var(--sct-ink);
}
.mova-sct-cta {
  width: 100%;
  height: 48px;
  border-radius: 14px;
  border: 0;
  background: var(--sct-cta-bg);
  color: var(--sct-cta-fg);
  font-family: inherit;
  font-size: 14.5px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 150ms ease, transform 120ms ease;
}
.mova-sct-cta:active {
  transform: scale(0.985);
}
.mova-sct-edge-zone {
  position: absolute;
  top: 72px;
  left: 0;
  bottom: 84px;
  width: 28px;
  z-index: 38;
  cursor: ew-resize;
  display: flex;
  align-items: center;
  padding-left: 4px;
}
.mova-sct-edge-pill {
  width: 3px;
  height: 46px;
  border-radius: 999px;
  background: var(--sct-border-strong);
}

/* =========================================================
   SHARED HERO CARD (Horizontal Wallet <-> Vertical Picker)
   ========================================================= */
.mova-sct-card-anchor {
  position: absolute;
  top: 0;
  left: 0;
  width: 318px;
  height: 198px;
  z-index: 35;
  perspective: 1200px;
  transform-origin: center center;
  cursor: pointer;
  will-change: transform;
}
.mova-sct-card-3d {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  will-change: transform;
}
.mova-sct-face {
  position: absolute;
  inset: 0;
  border-radius: 17px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.28);
  box-sizing: border-box;
}
.mova-sct-front {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 18px 20px;
  color: rgba(22, 23, 21, 0.88);
}
.mova-sct-back {
  transform: rotateX(180deg);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 20px 0 16px;
  color: rgba(255, 255, 255, 0.88);
}
.mova-sct-card-dim {
  position: absolute;
  inset: 0;
  border-radius: 17px;
  background: #000000;
  opacity: 0;
  pointer-events: none;
  z-index: 8;
}
.mova-sct-sheen {
  position: absolute;
  inset: -20%;
  background: linear-gradient(115deg, transparent 32%, rgba(255, 255, 255, 0.34) 50%, transparent 68%);
  pointer-events: none;
}
.mova-sct-metal-titanium {
  background: repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 3px), linear-gradient(135deg, #c6bfb3 0%, #9b9284 48%, #7f7668 100%);
}
.mova-sct-metal-silver {
  background: repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0 1px, transparent 1px 3px), linear-gradient(135deg, #dce1e6 0%, #b1b8c0 48%, #9098a2 100%);
}
.mova-sct-metal-plum {
  background: repeating-linear-gradient(90deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 3px), linear-gradient(135deg, #b5a7cc 0%, #8a79a8 50%, #685985 100%);
  color: rgba(255, 255, 255, 0.94);
}
.mova-sct-metal-obsidian {
  background: repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 3px), linear-gradient(135deg, #3c3e3b 0%, #242623 50%, #151614 100%);
  color: rgba(246, 246, 243, 0.94);
}
.mova-sct-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  z-index: 2;
}
.mova-sct-chip {
  width: 34px;
  height: 24px;
  border-radius: 5px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45), rgba(0, 0, 0, 0.08));
  border: 1px solid rgba(255, 255, 255, 0.35);
}
.mova-sct-card-num {
  position: relative;
  z-index: 2;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
  margin-top: 6px;
}
.mova-sct-card-bot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  position: relative;
  z-index: 2;
}
.mova-sct-holder {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  opacity: 0.74;
}
.mova-sct-brand {
  font-size: 16px;
  font-weight: 800;
  font-style: italic;
}
.mova-sct-tap-pill {
  position: absolute;
  right: 46px;
  top: 17px;
  z-index: 4;
  font-size: 10.5px;
  font-weight: 600;
  padding: 3.5px 9px;
  border-radius: 999px;
  background: rgba(20, 21, 19, 0.68);
  color: #ffffff;
  pointer-events: none;
}
.mova-sct-magstripe {
  width: 100%;
  height: 34px;
  background: #171816;
}
.mova-sct-sig {
  margin: 0 20px;
  height: 26px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.82);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0 11px;
  color: #161715;
  font-family: var(--sct-mono);
  font-size: 12px;
  font-weight: 700;
}
.mova-sct-back-foot {
  padding: 0 20px;
  display: flex;
  justify-content: space-between;
  font-size: 9.5px;
  opacity: 0.72;
  letter-spacing: 0.06em;
}

/* =========================================================
   SCREEN 3: SPATIAL DEPTH MODAL SHEET
   ========================================================= */
.mova-sct-modal-backdrop {
  position: absolute;
  inset: 0;
  z-index: 50;
  pointer-events: none;
}
.mova-sct-modal-backdrop.is-open {
  pointer-events: auto;
}
.mova-sct-sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 416px;
  border-radius: 24px 24px 0 0;
  background: var(--sct-sheet-bg);
  color: var(--sct-ink);
  border-top: 1px solid var(--sct-border);
  padding: 10px 22px 20px;
  display: flex;
  flex-direction: column;
  transform: translateY(105%);
  cursor: grab;
  box-sizing: border-box;
}
.mova-sct-grabber {
  width: 40px;
  height: 4px;
  border-radius: 999px;
  background: var(--sct-border-strong);
  margin: 0 auto 12px;
}
.mova-sct-sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 14px;
}
.mova-sct-sheet-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--sct-ink);
}
.mova-sct-sheet-sub {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--sct-muted);
}
.mova-sct-sheet-close {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: 0;
  background: var(--sct-surface-subtle);
  color: var(--sct-ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.mova-sct-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 13px;
  border-radius: 13px;
  background: var(--sct-sheet-subcard);
  border: 1px solid var(--sct-border);
  margin-bottom: 14px;
}
.mova-sct-mini-card {
  width: 46px;
  height: 30px;
  border-radius: 5px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  flex-shrink: 0;
}
.mova-sct-sheet-rows {
  display: flex;
  flex-direction: column;
  margin-bottom: auto;
}
.mova-sct-sheet-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 0;
  border-bottom: 1px solid var(--sct-border);
  font-size: 12.5px;
}
.mova-sct-sheet-row:last-child {
  border-bottom: 0;
  font-weight: 650;
}
.mova-sct-pay-btn {
  width: 100%;
  height: 46px;
  border-radius: 12px;
  border: 0;
  background: var(--sct-cta-bg);
  color: var(--sct-cta-fg);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.mova-sct-pay-btn.is-done {
  background: #16794b;
  color: #ffffff;
}
.mova-sct-drag-tip {
  text-align: center;
  font-size: 11px;
  color: var(--sct-muted);
  margin-top: 8px;
}

/* Optional floating telemetry strip */
.mova-sct-telemetry {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 72px;
  z-index: 60;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  padding: 7px 10px;
  border-radius: 12px;
  background: var(--sct-surface);
  border: 1px solid var(--sct-border-strong);
  pointer-events: none;
  box-sizing: border-box;
}
.mova-sct-tel-cell {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.mova-sct-tel-k {
  font-size: 9.5px;
  color: var(--sct-muted);
}
.mova-sct-tel-v {
  font-family: var(--sct-mono);
  font-size: 11px;
  font-weight: 650;
  color: var(--sct-ink);
  font-variant-numeric: tabular-nums;
}
.mova-sct-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@media (prefers-reduced-motion: reduce) {
  .mova-sct-tier-title,
  .mova-sct-tier-price,
  .mova-sct-dot {
    transition: none !important;
  }
}
`;

export function SpatialCardTransition({
  cards = DEFAULT_SPATIAL_CARDS,
  greeting = "Hello Alex",
  balance = "$24,800",
  balanceLabel = "Available balance",
  transactions = DEFAULT_SPATIAL_TRANSACTIONS,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  activeIndex: controlledIndex,
  defaultActiveIndex = 0,
  onActiveIndexChange,
  modalOpen: controlledModalOpen,
  defaultModalOpen = false,
  onModalOpenChange,
  onConfirm,
  stiffness = SPATIAL_CARD_DEFAULTS.stiffness,
  damping = SPATIAL_CARD_DEFAULTS.damping,
  depthScale = SPATIAL_CARD_DEFAULTS.depthScale,
  depthDim = SPATIAL_CARD_DEFAULTS.depthDim,
  parallaxRatio = SPATIAL_CARD_DEFAULTS.parallaxRatio,
  timeScale = SPATIAL_CARD_DEFAULTS.timeScale,
  motionMode = SPATIAL_CARD_DEFAULTS.motionMode,
  theme = SPATIAL_CARD_DEFAULTS.theme,
  showTelemetry = false,
  compact = false,
  reducedMotion,
  className,
  style,
}: SpatialCardTransitionProps): React.ReactElement {
  const safeCards = cards.length > 0 ? cards : DEFAULT_SPATIAL_CARDS;
  const clampedK = clamp(stiffness, 90, 480);
  const clampedC = clamp(damping, 10, 55);
  const clampedDepthScale = clamp(depthScale, 0.84, 0.98);
  const clampedDepthDim = clamp(depthDim, 0.1, 0.6);
  const clampedParallax = clamp(parallaxRatio, 0.1, 0.5);
  const clampedTimeScale = clamp(timeScale, 0.2, 1.5);
  const renderTelemetry = !compact && showTelemetry;

  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const [uncontrolledIndex, setUncontrolledIndex] = React.useState(
    clamp(defaultActiveIndex, 0, safeCards.length - 1),
  );
  const [uncontrolledModal, setUncontrolledModal] = React.useState(defaultModalOpen);
  const [confirmed, setConfirmed] = React.useState(false);
  const [swappingText, setSwappingText] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState("");
  const [systemReducedMotion, setSystemReducedMotion] = React.useState(false);
  const [viewportScale, setViewportScale] = React.useState(1);

  const isOpen = controlledOpen ?? uncontrolledOpen;
  const currentIndex = clamp(controlledIndex ?? uncontrolledIndex, 0, safeCards.length - 1);
  const isModalOpen = controlledModalOpen ?? uncontrolledModal;
  const isReduced = reducedMotion ?? systemReducedMotion;
  const isInstant = isReduced || motionMode === "instant";

  const activeCard = safeCards[currentIndex];
  const prevCard = safeCards[(currentIndex - 1 + safeCards.length) % safeCards.length];
  const nextCard = safeCards[(currentIndex + 1) % safeCards.length];

  const springsRef = React.useRef({
    openP: createSpring(isOpen ? 1 : 0, clampedK, clampedC),
    modalP: createSpring(isModalOpen ? 1 : 0, clampedK + 40, clampedC + 3),
    swipeP: createSpring(0, clampedK + 20, clampedC + 2),
    flipDeg: createSpring(0, Math.max(120, clampedK - 55), Math.max(16, clampedC - 3)),
    slideX: createSpring(0, clampedK, clampedC),
  });

  const gestureRef = React.useRef({
    dragModal: false,
    modalStartY: 0,
    modalLastY: 0,
    modalStartP: 1,
    modalVelY: 0,
    dragSwipe: false,
    swipeStartX: 0,
    swipeLastX: 0,
    swipeVelX: 0,
    dragCard: false,
    cardStartX: 0,
    cardDeltaX: 0,
    cardMoved: false,
  });

  const configRef = React.useRef({
    clampedK,
    clampedC,
    clampedDepthScale,
    clampedDepthDim,
    clampedParallax,
    clampedTimeScale,
    isInstant,
  });
  configRef.current = {
    clampedK,
    clampedC,
    clampedDepthScale,
    clampedDepthDim,
    clampedParallax,
    clampedTimeScale,
    isInstant,
  };

  const viewportRef = React.useRef<HTMLDivElement>(null);
  const homeRef = React.useRef<HTMLDivElement>(null);
  const homeHeadRef = React.useRef<HTMLDivElement>(null);
  const homeBalRef = React.useRef<HTMLDivElement>(null);
  const homeActRef = React.useRef<HTMLDivElement>(null);
  const homeDockRef = React.useRef<HTMLDivElement>(null);
  const homeRestRef = React.useRef<HTMLDivElement>(null);
  const homeScrimRef = React.useRef<HTMLDivElement>(null);

  const pickerShellRef = React.useRef<HTMLDivElement>(null);
  const pickerRef = React.useRef<HTMLDivElement>(null);
  const edgeShadowRef = React.useRef<HTMLDivElement>(null);
  const pickerTopRef = React.useRef<HTMLDivElement>(null);
  const pickerBotRef = React.useRef<HTMLDivElement>(null);
  const pickerDimRef = React.useRef<HTMLDivElement>(null);
  const peekLeftRef = React.useRef<HTMLButtonElement>(null);
  const peekRightRef = React.useRef<HTMLButtonElement>(null);
  const shadowRef = React.useRef<HTMLDivElement>(null);

  const cardAnchorRef = React.useRef<HTMLDivElement>(null);
  const card3dRef = React.useRef<HTMLDivElement>(null);
  const cardSheenRef = React.useRef<HTMLDivElement>(null);
  const cardDimRef = React.useRef<HTMLDivElement>(null);
  const tapPillRef = React.useRef<HTMLDivElement>(null);

  const modalBackdropRef = React.useRef<HTMLDivElement>(null);
  const modalSheetRef = React.useRef<HTMLDivElement>(null);

  const telRotateRef = React.useRef<HTMLSpanElement>(null);
  const telFlipRef = React.useRef<HTMLSpanElement>(null);
  const telScaleRef = React.useRef<HTMLSpanElement>(null);
  const telParallaxRef = React.useRef<HTMLSpanElement>(null);

  // Proportionally fit frameless 366x618 canvas to any mobile viewport width without distortion
  React.useEffect(() => {
    if (compact || typeof window === "undefined") return;
    const node = viewportRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const w = node.clientWidth;
      if (w > 0) {
        setViewportScale(clamp(w / BASE_W, 0.72, 1.07));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, [compact]);

  const setOpenState = React.useCallback(
    (next: boolean, msg?: string) => {
      if (controlledOpen === undefined) setUncontrolledOpen(next);
      onOpenChange?.(next);
      if (msg) setAnnouncement(msg);
    },
    [controlledOpen, onOpenChange],
  );

  const setModalState = React.useCallback(
    (next: boolean, msg?: string) => {
      if (controlledModalOpen === undefined) setUncontrolledModal(next);
      onModalOpenChange?.(next);
      if (msg) setAnnouncement(msg);
    },
    [controlledModalOpen, onModalOpenChange],
  );

  const switchCardBy = React.useCallback(
    (delta: number) => {
      if (safeCards.length <= 1) return;
      const nextIdx = (currentIndex + delta + safeCards.length) % safeCards.length;
      const dir = delta >= 0 ? 1 : -1;
      setModalState(false);
      setConfirmed(false);
      if (!isOpen) setOpenState(true);

      const s = springsRef.current;
      if (!configRef.current.isInstant) {
        s.flipDeg.target += dir * 360;
        s.slideX.x = dir * 60;
        s.slideX.v = -dir * 125;
        s.slideX.target = 0;
        setSwappingText(true);
        const swapDelay = Math.round(130 / configRef.current.clampedTimeScale);
        window.setTimeout(() => {
          if (controlledIndex === undefined) setUncontrolledIndex(nextIdx);
          onActiveIndexChange?.(nextIdx);
          setSwappingText(false);
          setAnnouncement(`Switched to ${safeCards[nextIdx].name} card`);
        }, swapDelay);
      } else {
        s.flipDeg.x = 0;
        s.flipDeg.target = 0;
        if (controlledIndex === undefined) setUncontrolledIndex(nextIdx);
        onActiveIndexChange?.(nextIdx);
        setAnnouncement(`Switched to ${safeCards[nextIdx].name} card`);
      }
    },
    [controlledIndex, currentIndex, isOpen, onActiveIndexChange, safeCards, setModalState, setOpenState],
  );

  React.useEffect(() => {
    const s = springsRef.current;
    s.openP.k = clampedK;
    s.openP.c = clampedC;
    s.modalP.k = clampedK + 40;
    s.modalP.c = clampedC + 3;
    s.swipeP.k = clampedK + 20;
    s.swipeP.c = clampedC + 2;
    s.flipDeg.k = Math.max(120, clampedK - 55);
    s.flipDeg.c = Math.max(16, clampedC - 3);
    s.slideX.k = clampedK;
    s.slideX.c = clampedC;
    s.openP.target = isOpen ? 1 : 0;
    s.modalP.target = isModalOpen ? 1 : 0;
    if (isOpen) {
      s.swipeP.target = 0;
    }
    if (isInstant) {
      s.openP.x = s.openP.target;
      s.modalP.x = s.modalP.target;
      s.swipeP.x = 0;
      s.flipDeg.x = 0;
      s.flipDeg.target = 0;
    }
  }, [clampedK, clampedC, isInstant, isModalOpen, isOpen]);

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setSystemReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isModalOpen) {
        setModalState(false, "Confirmation sheet dismissed");
      } else if (isOpen) {
        setOpenState(false, "Returned to wallet home");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen, isOpen, setModalState, setOpenState]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (ts: number) => {
      const cfg = configRef.current;
      const dt = Math.min(0.032, (ts - lastTs) / 1000) * cfg.clampedTimeScale;
      lastTs = ts;

      const s = springsRef.current;
      const g = gestureRef.current;

      stepSpring(s.openP, dt, cfg.isInstant);
      if (!g.dragModal) stepSpring(s.modalP, dt, cfg.isInstant);
      if (!g.dragSwipe) stepSpring(s.swipeP, dt, cfg.isInstant);
      if (!g.dragCard) {
        stepSpring(s.flipDeg, dt, cfg.isInstant);
        stepSpring(s.slideX, dt, cfg.isInstant);
      }

      if (!g.dragSwipe && s.swipeP.target === 1 && s.swipeP.x > 0.99) {
        s.openP.x = 0;
        s.openP.v = 0;
        s.openP.target = 0;
        s.swipeP.x = 0;
        s.swipeP.v = 0;
        s.swipeP.target = 0;
        s.flipDeg.x = 0;
        s.flipDeg.target = 0;
        s.flipDeg.v = 0;
        setOpenState(false, "Returned to wallet via edge swipe");
      }

      const op = clamp(s.openP.x, 0, 1.08);
      const opC = clamp(s.openP.x, 0, 1);
      const mp = clamp(s.modalP.x, 0, 1.12);
      const mpC = clamp(s.modalP.x, 0, 1);
      const sp = clamp(s.swipeP.x, 0, 1);

      // 1. Home screen & 0.3x Parallax
      if (sp > 0.001) {
        const shift = cfg.isInstant ? 0 : -BASE_W * cfg.clampedParallax * (1 - sp);
        if (homeRef.current) homeRef.current.style.transform = `translate3d(${shift.toFixed(2)}px, 0, 0)`;
        if (homeRestRef.current) homeRestRef.current.style.opacity = "1";
        if (homeHeadRef.current) {
          homeHeadRef.current.style.opacity = "1";
          homeHeadRef.current.style.transform = "none";
        }
        if (homeBalRef.current) {
          homeBalRef.current.style.opacity = "1";
          homeBalRef.current.style.transform = "none";
        }
        if (homeActRef.current) {
          homeActRef.current.style.opacity = "1";
          homeActRef.current.style.transform = "none";
        }
        if (homeDockRef.current) {
          homeDockRef.current.style.opacity = "1";
          homeDockRef.current.style.transform = "translateX(-50%)";
        }
        if (homeScrimRef.current) {
          homeScrimRef.current.style.opacity = cfg.isInstant ? "0" : (0.32 * (1 - sp)).toFixed(3);
        }
      } else {
        if (homeRef.current) homeRef.current.style.transform = "translate3d(0, 0, 0)";
        if (homeRestRef.current) homeRestRef.current.style.opacity = "0";
        if (homeScrimRef.current) homeScrimRef.current.style.opacity = "0";
        const fadeOut = clamp(1 - opC * 1.85, 0, 1);
        const actFade = clamp(1 - opC * 2.1, 0, 1);
        const liftY = cfg.isInstant ? 0 : -14 * opC;
        if (homeHeadRef.current) {
          homeHeadRef.current.style.opacity = fadeOut.toFixed(3);
          homeHeadRef.current.style.transform = `translate3d(0, ${liftY.toFixed(2)}px, 0)`;
        }
        if (homeBalRef.current) {
          homeBalRef.current.style.opacity = fadeOut.toFixed(3);
          homeBalRef.current.style.transform = `translate3d(0, ${(liftY * 1.15).toFixed(2)}px, 0)`;
        }
        if (homeActRef.current) {
          homeActRef.current.style.opacity = actFade.toFixed(3);
          homeActRef.current.style.transform = `translate3d(0, ${(cfg.isInstant ? 0 : 22 * opC).toFixed(2)}px, 0)`;
        }
        if (homeDockRef.current) {
          homeDockRef.current.style.opacity = actFade.toFixed(3);
          homeDockRef.current.style.transform = `translate3d(-50%, ${(cfg.isInstant ? 0 : 18 * opC).toFixed(2)}px, 0)`;
        }
      }

      // 2. Picker screen & Spatial Depth
      const pickerX = sp * BASE_W;
      const dScale = cfg.isInstant ? 1 : 1 - (1 - cfg.clampedDepthScale) * mpC;
      const dY = cfg.isInstant ? 0 : 10 * mpC;
      const dRad = cfg.isInstant ? 0 : 20 * mpC;

      if (pickerShellRef.current) {
        pickerShellRef.current.classList.toggle("is-interactive", opC > 0.55);
        pickerShellRef.current.style.transform = `translate3d(${pickerX.toFixed(2)}px, 0, 0)`;
      }
      if (pickerRef.current) {
        pickerRef.current.style.opacity = opC.toFixed(3);
        pickerRef.current.style.transform = `translate3d(0, ${dY.toFixed(2)}px, 0) scale(${dScale.toFixed(4)})`;
        pickerRef.current.style.borderRadius = `${dRad.toFixed(1)}px`;
      }
      if (edgeShadowRef.current) {
        edgeShadowRef.current.style.opacity = sp > 0.005 && sp < 0.995 && !cfg.isInstant ? "1" : "0";
      }
      if (pickerDimRef.current) {
        pickerDimRef.current.style.opacity = (cfg.clampedDepthDim * mpC).toFixed(3);
      }

      const chromeIn = clamp((opC - 0.28) / 0.72, 0, 1);
      const chromeShift = cfg.isInstant ? 0 : (1 - chromeIn) * 14;
      if (pickerTopRef.current) {
        pickerTopRef.current.style.opacity = chromeIn.toFixed(3);
        pickerTopRef.current.style.transform = `translate3d(0, ${(-chromeShift).toFixed(2)}px, 0)`;
      }
      if (pickerBotRef.current) {
        pickerBotRef.current.style.opacity = chromeIn.toFixed(3);
        pickerBotRef.current.style.transform = `translate3d(0, ${chromeShift.toFixed(2)}px, 0)`;
      }

      const peekOp = clamp((opC - 0.55) / 0.45, 0, 1);
      if (peekLeftRef.current) peekLeftRef.current.style.opacity = peekOp.toFixed(3);
      if (peekRightRef.current) peekRightRef.current.style.opacity = peekOp.toFixed(3);

      // 3. Shared Hero Card + 3D Flip + Independent Ground Contact Shadow
      const cardX = HOME_CARD_X + (PICKER_CARD_X - HOME_CARD_X) * op + s.slideX.x + pickerX;
      const cardY = HOME_CARD_Y + (PICKER_CARD_Y - HOME_CARD_Y) * op + dY * opC;
      const rotZ = cfg.isInstant ? (opC > 0.5 ? 90 : 0) : 90 * op;
      const cardScale = (1 + 0.14 * op) * (1 - (1 - dScale) * opC);
      const flipAngle = cfg.isInstant ? 0 : s.flipDeg.x;

      if (cardAnchorRef.current) {
        cardAnchorRef.current.style.pointerEvents = mpC > 0.2 || sp > 0.1 ? "none" : "auto";
        cardAnchorRef.current.style.transform = `translate3d(${cardX.toFixed(2)}px, ${cardY.toFixed(2)}px, 0) scale(${cardScale.toFixed(4)}) rotate(${rotZ.toFixed(2)}deg)`;
      }
      if (cardDimRef.current) {
        cardDimRef.current.style.opacity = (cfg.clampedDepthDim * mpC).toFixed(3);
      }
      if (card3dRef.current) {
        card3dRef.current.style.transform = `rotateX(${flipAngle.toFixed(2)}deg)`;
      }
      if (cardSheenRef.current) {
        const phase = Math.sin((flipAngle * Math.PI) / 180);
        cardSheenRef.current.style.transform = `translate3d(${(phase * 65).toFixed(1)}%, 0, 0)`;
      }
      if (tapPillRef.current) {
        tapPillRef.current.style.opacity = clamp(1 - opC * 3, 0, 1).toFixed(2);
      }
      if (shadowRef.current) {
        const sx = 0.38 + 0.62 * Math.abs(Math.cos((flipAngle * Math.PI) / 180));
        shadowRef.current.style.opacity = (peekOp * (1 - mpC * 0.5)).toFixed(3);
        shadowRef.current.style.transform = `translate3d(calc(-50% + ${(s.slideX.x * 0.65).toFixed(1)}px), 0, 0) scaleX(${sx.toFixed(3)})`;
      }

      // 4. Spatial Depth Modal Sheet
      if (modalBackdropRef.current) {
        modalBackdropRef.current.classList.toggle("is-open", mpC > 0.05);
      }
      if (modalSheetRef.current) {
        modalSheetRef.current.style.transform = `translate3d(0, ${((1 - mp) * 105).toFixed(2)}%, 0)`;
      }

      // 5. Optional Live Telemetry
      if (telRotateRef.current) telRotateRef.current.textContent = `${rotZ.toFixed(1)}°`;
      if (telFlipRef.current) telFlipRef.current.textContent = `${((Math.round(flipAngle) % 360) + 360) % 360}°`;
      if (telScaleRef.current) telScaleRef.current.textContent = `${dScale.toFixed(2)}×`;
      if (telParallaxRef.current) telParallaxRef.current.textContent = `${Math.round(sp * 100)}%`;

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [setOpenState]);

  const cardSurfaceStyle: React.CSSProperties | undefined = activeCard.customSurface
    ? { background: activeCard.customSurface }
    : undefined;

  const canvasScaleStyle: React.CSSProperties | undefined = !compact
    ? { transform: `scale(${viewportScale.toFixed(4)})` }
    : undefined;

  const viewportHeightStyle: React.CSSProperties | undefined = !compact
    ? { height: `${Math.round(BASE_H * viewportScale)}px` }
    : undefined;

  return (
    <div
      className={["mova-sct-root", compact ? "is-compact" : "", className ?? ""].filter(Boolean).join(" ")}
      data-theme={theme}
      data-motion-mode={motionMode}
      data-frameless="true"
      style={style}
    >
      <style>{SCOPED_STYLES}</style>

      <div className="mova-sct-viewport" ref={viewportRef} style={viewportHeightStyle}>
        <div className="mova-sct-canvas" style={canvasScaleStyle}>
          {/* SCREEN 1: WALLET HOME */}
          <div className="mova-sct-home" ref={homeRef}>
            <div className="mova-sct-home-head" ref={homeHeadRef}>
              <span className="mova-sct-greeting">{greeting}</span>
              <div className="mova-sct-head-actions">
                <button
                  type="button"
                  className="mova-sct-circle-btn"
                  aria-label="Inspect cards"
                  onClick={() => setOpenState(true, `Expanded ${activeCard.name} card`)}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              </div>
            </div>
            <div ref={homeBalRef}>
              <div className="mova-sct-balance-label">{balanceLabel}</div>
              <div className="mova-sct-balance-val">{balance}</div>
            </div>

            {/* Resting horizontal card shown underneath during Parallax Edge Swipe Back */}
            <div className="mova-sct-rest-card" ref={homeRestRef} aria-hidden="true">
              <div
                className={`mova-sct-face mova-sct-front ${finishClass(activeCard.finish)}`}
                style={{ position: "relative", width: "100%", height: "100%", ...cardSurfaceStyle }}
              >
                <div className="mova-sct-card-top">
                  <div className="mova-sct-chip" />
                </div>
                <div className="mova-sct-card-num">{activeCard.number ?? "4514 •••• 9385"}</div>
                <div className="mova-sct-card-bot">
                  <div className="mova-sct-holder">{activeCard.holder ?? "ALEX MORGAN"}</div>
                  <div className="mova-sct-brand">{activeCard.brand ?? "VISA"}</div>
                </div>
              </div>
            </div>

            <div className="mova-sct-activity" ref={homeActRef}>
              <div className="mova-sct-act-head">
                <span>Recent transactions</span>
                <span className="mova-sct-act-more">See all</span>
              </div>
              <div className="mova-sct-tx-card">
                {transactions.map((tx) => (
                  <div className="mova-sct-tx-row" key={tx.id}>
                    <div className="mova-sct-tx-left">
                      <div className="mova-sct-tx-ico" aria-hidden="true">
                        {tx.icon === "in" ? "+" : tx.icon === "swap" ? "⇄" : "↗"}
                      </div>
                      <div>
                        <div className="mova-sct-tx-name">{tx.title}</div>
                        <div className="mova-sct-tx-time">{tx.timestamp}</div>
                      </div>
                    </div>
                    <div className={`mova-sct-tx-amt${tx.positive ? " is-pos" : ""}`}>{tx.amount}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mova-sct-dock" ref={homeDockRef} aria-label="Wallet navigation">
              <button type="button" className="mova-sct-dock-btn is-active" aria-label="Home">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                </svg>
              </button>
              <button
                type="button"
                className="mova-sct-dock-btn"
                aria-label="Cards"
                onClick={() => setOpenState(true, `Expanded ${activeCard.name} card`)}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <rect width="20" height="14" x="2" y="5" rx="2" />
                  <line x1="2" x2="22" y1="10" y2="10" />
                </svg>
              </button>
            </div>
          </div>

          <div className="mova-sct-home-scrim" ref={homeScrimRef} aria-hidden="true" />

          {/* SCREEN 2: CARD PICKER */}
          <div className="mova-sct-picker-shell" ref={pickerShellRef}>
            <div
              className="mova-sct-picker"
              ref={pickerRef}
              onPointerDown={(e) => {
                const target = e.target as HTMLElement;
                if (target.closest("button")) return;
                const s = springsRef.current;
                if (s.openP.x < 0.8 || s.modalP.x > 0.08) return;
                const rect = e.currentTarget.getBoundingClientRect();
                if (e.clientX - rect.left < 110) {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  gestureRef.current.dragSwipe = true;
                  gestureRef.current.swipeStartX = e.clientX;
                  gestureRef.current.swipeLastX = e.clientX;
                  gestureRef.current.swipeVelX = 0;
                }
              }}
              onPointerMove={(e) => {
                const g = gestureRef.current;
                if (!g.dragSwipe) return;
                const dx = Math.max(0, e.clientX - g.swipeStartX);
                g.swipeVelX = e.clientX - g.swipeLastX;
                g.swipeLastX = e.clientX;
                const p = clamp(dx / BASE_W, 0, 1);
                springsRef.current.swipeP.x = p;
                springsRef.current.swipeP.target = p;
                springsRef.current.swipeP.v = 0;
              }}
              onPointerUp={() => {
                const g = gestureRef.current;
                if (!g.dragSwipe) return;
                g.dragSwipe = false;
                const sp = springsRef.current.swipeP;
                if (sp.x > 0.34 || g.swipeVelX > 7) {
                  sp.target = 1;
                  sp.v = Math.max(2.2, g.swipeVelX * 0.25);
                } else {
                  sp.target = 0;
                  sp.v = -1.2;
                }
              }}
            >
              <div className="mova-sct-edge-shadow" ref={edgeShadowRef} aria-hidden="true" />

              <div className="mova-sct-picker-top" ref={pickerTopRef}>
                <div className="mova-sct-picker-nav">
                  <button
                    type="button"
                    className="mova-sct-back-btn"
                    onClick={() => setOpenState(false, "Returned to wallet home")}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                    <span>Back</span>
                  </button>
                  <span className="mova-sct-swipe-hint">Swipe edge to go back</span>
                </div>
                <div className={`mova-sct-tier-title${swappingText ? " is-swapping" : ""}`}>{activeCard.name}</div>
                <div className={`mova-sct-tier-price${swappingText ? " is-swapping" : ""}`}>{activeCard.priceLabel}</div>
              </div>

              <div className="mova-sct-carousel">
                {safeCards.length > 1 && (
                  <>
                    <button
                      type="button"
                      ref={peekLeftRef}
                      className={`mova-sct-peek mova-sct-peek-left ${finishClass(prevCard.finish)}`}
                      aria-label={`Previous card: ${prevCard.name}`}
                      onClick={() => switchCardBy(-1)}
                    />
                    <button
                      type="button"
                      ref={peekRightRef}
                      className={`mova-sct-peek mova-sct-peek-right ${finishClass(nextCard.finish)}`}
                      aria-label={`Next card: ${nextCard.name}`}
                      onClick={() => switchCardBy(1)}
                    />
                  </>
                )}
                <div className="mova-sct-ground-shadow" ref={shadowRef} aria-hidden="true" />
              </div>

              <div className="mova-sct-picker-bottom" ref={pickerBotRef}>
                <div className="mova-sct-dots" role="tablist" aria-label="Select card tier">
                  {safeCards.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === currentIndex}
                      aria-label={c.name}
                      className={`mova-sct-dot${idx === currentIndex ? " is-active" : ""}`}
                      onClick={() => {
                        if (idx !== currentIndex) switchCardBy(idx > currentIndex ? 1 : -1);
                      }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="mova-sct-cta"
                  onClick={() => {
                    setConfirmed(false);
                    setModalState(true, `Opened confirmation sheet for ${activeCard.name}`);
                  }}
                >
                  Choose {activeCard.name}
                </button>
              </div>

              <div className="mova-sct-edge-zone" aria-hidden="true">
                <div className="mova-sct-edge-pill" />
              </div>
              <div className="mova-sct-picker-dim" ref={pickerDimRef} aria-hidden="true" />
            </div>
          </div>

          {/* SHARED HERO CARD (Persistent across Home <-> Picker) */}
          <div
            className="mova-sct-card-anchor"
            ref={cardAnchorRef}
            role="button"
            tabIndex={0}
            aria-label={
              isOpen
                ? `${activeCard.name} card. Press Enter or arrow keys to flip to next tier.`
                : `${activeCard.name} card. Press Enter to expand card picker.`
            }
            onPointerDown={(e) => {
              if (springsRef.current.modalP.target > 0.5) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              gestureRef.current.dragCard = true;
              gestureRef.current.cardStartX = e.clientX;
              gestureRef.current.cardDeltaX = 0;
              gestureRef.current.cardMoved = false;
            }}
            onPointerMove={(e) => {
              const g = gestureRef.current;
              if (!g.dragCard) return;
              const dx = e.clientX - g.cardStartX;
              if (Math.abs(dx) > 6) g.cardMoved = true;
              const s = springsRef.current;
              if (s.openP.x > 0.65 && s.modalP.x < 0.1) {
                g.cardDeltaX = dx;
                s.slideX.x = dx * 0.42;
                s.slideX.target = 0;
                if (!configRef.current.isInstant) {
                  s.flipDeg.x = s.flipDeg.target + dx * 0.25;
                }
              }
            }}
            onPointerUp={() => {
              const g = gestureRef.current;
              if (!g.dragCard) return;
              g.dragCard = false;
              if (!g.cardMoved) {
                if (!isOpen) setOpenState(true, `Expanded ${activeCard.name} card`);
                else switchCardBy(1);
              } else if (springsRef.current.openP.x > 0.65) {
                if (g.cardDeltaX < -36) switchCardBy(1);
                else if (g.cardDeltaX > 36) switchCardBy(-1);
                else springsRef.current.slideX.target = 0;
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (!isOpen) setOpenState(true, `Expanded ${activeCard.name} card`);
                else switchCardBy(1);
              } else if (isOpen && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
                e.preventDefault();
                switchCardBy(e.key === "ArrowRight" ? 1 : -1);
              }
            }}
          >
            <div className="mova-sct-card-3d" ref={card3dRef}>
              <div
                className={`mova-sct-face mova-sct-front ${finishClass(activeCard.finish)}`}
                style={cardSurfaceStyle}
              >
                <div className="mova-sct-card-dim" ref={cardDimRef} aria-hidden="true" />
                <div className="mova-sct-sheen" ref={cardSheenRef} aria-hidden="true" />
                <div className="mova-sct-tap-pill" ref={tapPillRef}>Tap to inspect</div>
                <div className="mova-sct-card-top">
                  <div className="mova-sct-chip" />
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ opacity: 0.75 }} aria-hidden="true">
                    <path d="M8.5 16.5a5 5 0 0 1 0-9" />
                    <path d="M12 19a9 9 0 0 1 0-14" />
                    <path d="M5 14a2 2 0 0 1 0-4" />
                  </svg>
                </div>
                <div className="mova-sct-card-num">{activeCard.number ?? "4514 •••• 9385"}</div>
                <div className="mova-sct-card-bot">
                  <div className="mova-sct-holder">{activeCard.holder ?? "ALEX MORGAN"}</div>
                  <div className="mova-sct-brand">{activeCard.brand ?? "VISA"}</div>
                </div>
              </div>
              <div
                className={`mova-sct-face mova-sct-back ${finishClass(activeCard.finish)}`}
                style={cardSurfaceStyle}
                aria-hidden="true"
              >
                <div className="mova-sct-magstripe" />
                <div className="mova-sct-sig">CVV {activeCard.cvv ?? "842"}</div>
                <div className="mova-sct-back-foot">
                  <span>METAL EDITION</span>
                  <span>24/7 CONCIERGE</span>
                </div>
              </div>
            </div>
          </div>

          {/* SCREEN 3: SPATIAL DEPTH MODAL SHEET */}
          <div
            className="mova-sct-modal-backdrop"
            ref={modalBackdropRef}
            aria-hidden={!isModalOpen}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setModalState(false, "Confirmation sheet dismissed");
              }
            }}
          >
            <div
              className="mova-sct-sheet"
              ref={modalSheetRef}
              role="dialog"
              aria-modal="true"
              aria-label={`Confirm ${activeCard.name}`}
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                gestureRef.current.dragModal = true;
                gestureRef.current.modalStartY = e.clientY;
                gestureRef.current.modalLastY = e.clientY;
                gestureRef.current.modalStartP = springsRef.current.modalP.x;
                gestureRef.current.modalVelY = 0;
              }}
              onPointerMove={(e) => {
                const g = gestureRef.current;
                if (!g.dragModal) return;
                const dy = e.clientY - g.modalStartY;
                g.modalVelY = e.clientY - g.modalLastY;
                g.modalLastY = e.clientY;
                const rawP = g.modalStartP - dy / 350;
                const nextP = rawP > 1 ? 1 + (rawP - 1) * 0.16 : Math.max(0, rawP);
                springsRef.current.modalP.x = nextP;
                springsRef.current.modalP.target = nextP;
                springsRef.current.modalP.v = 0;
              }}
              onPointerUp={() => {
                const g = gestureRef.current;
                if (!g.dragModal) return;
                g.dragModal = false;
                const mp = springsRef.current.modalP;
                if (mp.x < 0.68 || g.modalVelY > 8) {
                  mp.target = 0;
                  mp.v = -Math.max(1.5, g.modalVelY * 0.28);
                  setModalState(false, "Confirmation sheet dismissed");
                } else {
                  mp.target = 1;
                  mp.v = 0;
                }
              }}
            >
              <div className="mova-sct-grabber" aria-hidden="true" />
              <div className="mova-sct-sheet-head">
                <div>
                  <h3 className="mova-sct-sheet-title">Confirm {activeCard.name}</h3>
                  <p className="mova-sct-sheet-sub">Review your membership summary</p>
                </div>
                <button
                  type="button"
                  className="mova-sct-sheet-close"
                  aria-label="Close confirmation sheet"
                  onClick={() => setModalState(false, "Confirmation sheet dismissed")}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="mova-sct-summary">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    className={`mova-sct-mini-card ${finishClass(activeCard.finish)}`}
                    style={cardSurfaceStyle}
                  />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 650 }}>
                      {activeCard.brand ?? "VISA"} {activeCard.name}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--sct-muted)" }}>
                      {activeCard.subtitle ?? "Brushed metal · Instant virtual"}
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: 14.5, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                  {activeCard.shortPrice}
                </div>
              </div>

              <div className="mova-sct-sheet-rows">
                <div className="mova-sct-sheet-row">
                  <span style={{ color: "var(--sct-muted)" }}>Pay with</span>
                  <strong>Available balance ({balance})</strong>
                </div>
                <div className="mova-sct-sheet-row">
                  <span style={{ color: "var(--sct-muted)" }}>Card delivery</span>
                  <strong style={{ color: "var(--sct-positive)" }}>Express · Free</strong>
                </div>
                <div className="mova-sct-sheet-row">
                  <span style={{ color: "var(--sct-muted)" }}>Total due today</span>
                  <strong>{activeCard.feeAmount}</strong>
                </div>
              </div>

              <button
                type="button"
                className={`mova-sct-pay-btn${confirmed ? " is-done" : ""}`}
                onClick={() => {
                  setConfirmed(true);
                  onConfirm?.(activeCard, currentIndex);
                  setAnnouncement(`Confirmed ${activeCard.name} plan`);
                  window.setTimeout(() => {
                    setModalState(false);
                    setConfirmed(false);
                  }, Math.round(700 / clampedTimeScale));
                }}
              >
                {confirmed ? "Confirmed" : `Pay ${activeCard.feeAmount}`}
              </button>
              <div className="mova-sct-drag-tip">Drag sheet downward to test 1:1 depth scale</div>
            </div>
          </div>

          {renderTelemetry && (
            <div className="mova-sct-telemetry" aria-label="Live spring physics telemetry">
              <div className="mova-sct-tel-cell">
                <span className="mova-sct-tel-k">Morph</span>
                <span className="mova-sct-tel-v" ref={telRotateRef}>0.0°</span>
              </div>
              <div className="mova-sct-tel-cell">
                <span className="mova-sct-tel-k">Flip Y</span>
                <span className="mova-sct-tel-v" ref={telFlipRef}>0°</span>
              </div>
              <div className="mova-sct-tel-cell">
                <span className="mova-sct-tel-k">Depth</span>
                <span className="mova-sct-tel-v" ref={telScaleRef}>1.00×</span>
              </div>
              <div className="mova-sct-tel-cell">
                <span className="mova-sct-tel-k">Parallax</span>
                <span className="mova-sct-tel-v" ref={telParallaxRef}>0%</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mova-sct-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>
    </div>
  );
}

export default SpatialCardTransition;
