"use client";

import * as React from "react";

export type MetricCardTheme = "light" | "dark";

export interface MetricCardSubMetric {
  id: string;
  label: string;
  value: string;
}

export interface MetricCardTeamRow {
  id: string;
  initials: string;
  name: string;
  subtitle: string;
  completed: number;
  pending: number;
  /** Six normalized bar heights between 0.15 and 1.0 for the trailing spark bars. */
  bars: readonly number[];
}

export interface MetricCardPeriod {
  id: string;
  label: string;
  value: string;
  delta: string;
  caption: string;
  compactCaption?: string;
  listSubtitle?: string;
  subMetrics: readonly MetricCardSubMetric[];
  /** Chart Y coordinates in SVG viewBox space (0 = top, 108 = bottom). */
  points: readonly number[];
  highlightIndex?: number;
  teams: readonly MetricCardTeamRow[];
}

export interface MetricCardSecondaryMetric {
  id: string;
  label: string;
  value: string;
  delta: string;
  footLeft: string;
  footRight: string;
  sparkType: "line" | "bars";
  /** Values in 0..100 scale rendered as a compact line or bar sparkline. */
  series: readonly number[];
}

export interface MetricCardActivityItem {
  id: string;
  initials: string;
  title: string;
  subtitle: string;
  primaryStat: string;
  primaryLabel: string;
  secondaryStat: string;
  secondaryLabel: string;
}

export interface MetricCardChartPaths {
  line: string;
  area: string;
  dotX: number;
  dotY: number;
  dotXPct: number;
  dotYPct: number;
  bandX: number;
}

export interface MetricCardTransitionProps {
  /** Primary metric card title shown in both overview and detail views. */
  title?: string;
  /** Detail screen heading shown next to the back button. */
  detailTitle?: string;
  /** Subtle title extension revealed during expansion on wide layouts. */
  detailSubtitle?: string;
  /** Caption under the main metric inside the expanded detail view. */
  primaryMetricLabel?: string;
  /** Overview header title. */
  overviewHeading?: string;
  /** Overview header subtitle. */
  overviewSubtitle?: string;
  /** Left label in the overview hero card footer. */
  footerLeft?: string;
  /** Right label in the overview hero card footer. */
  footerRight?: string;
  /** Activity section heading on the overview screen. */
  activityHeading?: string;
  /** Activity section right-aligned subtitle. */
  activitySubtitle?: string;
  /** Team breakdown heading on the detail screen. */
  teamHeading?: string;
  /** Time periods with headline metrics, sub-metrics, chart curves, and team rows. */
  periods?: readonly MetricCardPeriod[];
  /** Controlled active period ID. */
  period?: string;
  /** Initial period ID when uncontrolled (default: first period). */
  defaultPeriod?: string;
  /** Called whenever the user switches the period tab. */
  onPeriodChange?: (periodId: string) => void;
  /** Secondary KPI cards displayed alongside the hero card in overview mode. */
  secondaryMetrics?: readonly MetricCardSecondaryMetric[];
  /** Activity rows displayed beneath the KPI grid in overview mode. */
  activityItems?: readonly MetricCardActivityItem[];
  /** Controlled expanded state (`true` = detail view, `false` = overview). */
  expanded?: boolean;
  /** Initial expanded state when uncontrolled (default: `false`). */
  defaultExpanded?: boolean;
  /** Called when the card expands into detail or returns to overview. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Light or dark surface palette (default: `"light"`). */
  theme?: MetricCardTheme;
  /** Forward card expansion duration in milliseconds (default: `360`, clamped 180–800). */
  openDuration?: number;
  /** Reverse return-to-slot duration in milliseconds (default: `320`, clamped 180–700). */
  closeDuration?: number;
  /** Normalized morph progress (0.15–0.65) where detail chrome and list cross-fade in (default: `0.30`). */
  overlapStart?: number;
  /** Vertical digit-drum roll duration in milliseconds on genuine period changes (default: `400`, clamped 150–900). */
  numberRollDuration?: number;
  /** Slow down transitions to 0.25x speed so every morph frame can be inspected (default: `false`). */
  slowMotion?: boolean;
  /** Compact stage density suitable for catalog cards (default: `false`). */
  compact?: boolean;
  /** Override `prefers-reduced-motion: reduce` detection. */
  reducedMotion?: boolean;
  /** Accessible region label for the workspace container. */
  label?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const METRIC_CARD_DEFAULTS = {
  theme: "light" as MetricCardTheme,
  openDuration: 360,
  closeDuration: 320,
  overlapStart: 0.3,
  numberRollDuration: 400,
  slowMotion: false,
  compact: false,
} as const;

export const METRIC_CARD_SAMPLE_PERIODS: readonly MetricCardPeriod[] = [
  {
    id: "7d",
    label: "7d",
    value: "61.7%",
    delta: "+4.2%",
    caption: "7-day average · +4.2% vs prior",
    compactCaption: "7d · +4.2%",
    listSubtitle: "Last 7 days by completed runs",
    subMetrics: [
      { id: "auto", label: "Auto-run", value: "71%" },
      { id: "rule", label: "Rule hit", value: "78%" },
      { id: "manual", label: "Manual", value: "29%" },
      { id: "fallback", label: "Fallback", value: "15%" },
    ],
    points: [82, 74, 77, 64, 58, 62, 44, 34, 38, 28, 24],
    highlightIndex: 7,
    teams: [
      { id: "core", initials: "CE", name: "Core Engine", subtitle: "engine@acme.dev", completed: 410, pending: 12, bars: [0.42, 0.56, 0.48, 0.72, 0.62, 0.88] },
      { id: "growth", initials: "GL", name: "Growth Lab", subtitle: "growth@acme.dev", completed: 284, pending: 4, bars: [0.34, 0.48, 0.38, 0.58, 0.68, 0.76] },
      { id: "infra", initials: "IO", name: "Infra Ops", subtitle: "infra@acme.dev", completed: 196, pending: 2, bars: [0.36, 0.42, 0.52, 0.48, 0.62, 0.7] },
      { id: "editorial", initials: "EF", name: "Editorial Flow", subtitle: "studio@acme.dev", completed: 120, pending: 10, bars: [0.28, 0.36, 0.42, 0.52, 0.46, 0.6] },
    ],
  },
  {
    id: "30d",
    label: "30d",
    value: "74.2%",
    delta: "+8.6%",
    caption: "30-day average · +8.6% vs prior",
    compactCaption: "30d · +8.6%",
    listSubtitle: "Last 30 days by completed runs",
    subMetrics: [
      { id: "auto", label: "Auto-run", value: "83%" },
      { id: "rule", label: "Rule hit", value: "85%" },
      { id: "manual", label: "Manual", value: "17%" },
      { id: "fallback", label: "Fallback", value: "9%" },
    ],
    points: [68, 62, 59, 52, 45, 42, 34, 24, 22, 18, 15],
    highlightIndex: 7,
    teams: [
      { id: "core", initials: "CE", name: "Core Engine", subtitle: "engine@acme.dev", completed: 1680, pending: 18, bars: [0.48, 0.6, 0.55, 0.78, 0.74, 0.94] },
      { id: "growth", initials: "GL", name: "Growth Lab", subtitle: "growth@acme.dev", completed: 1140, pending: 9, bars: [0.4, 0.52, 0.48, 0.64, 0.72, 0.84] },
      { id: "infra", initials: "IO", name: "Infra Ops", subtitle: "infra@acme.dev", completed: 820, pending: 5, bars: [0.38, 0.48, 0.56, 0.6, 0.7, 0.78] },
      { id: "editorial", initials: "EF", name: "Editorial Flow", subtitle: "studio@acme.dev", completed: 540, pending: 14, bars: [0.32, 0.44, 0.5, 0.58, 0.54, 0.68] },
    ],
  },
  {
    id: "90d",
    label: "90d",
    value: "81.5%",
    delta: "+13.4%",
    caption: "90-day average · +13.4% vs prior",
    compactCaption: "90d · +13.4%",
    listSubtitle: "Last 90 days by completed runs",
    subMetrics: [
      { id: "auto", label: "Auto-run", value: "89%" },
      { id: "rule", label: "Rule hit", value: "91%" },
      { id: "manual", label: "Manual", value: "11%" },
      { id: "fallback", label: "Fallback", value: "5%" },
    ],
    points: [62, 54, 48, 42, 36, 31, 24, 17, 15, 13, 10],
    highlightIndex: 7,
    teams: [
      { id: "core", initials: "CE", name: "Core Engine", subtitle: "engine@acme.dev", completed: 4920, pending: 24, bars: [0.54, 0.66, 0.64, 0.84, 0.82, 0.98] },
      { id: "growth", initials: "GL", name: "Growth Lab", subtitle: "growth@acme.dev", completed: 3410, pending: 15, bars: [0.46, 0.58, 0.56, 0.72, 0.8, 0.9] },
      { id: "infra", initials: "IO", name: "Infra Ops", subtitle: "infra@acme.dev", completed: 2580, pending: 8, bars: [0.44, 0.54, 0.62, 0.66, 0.76, 0.84] },
      { id: "editorial", initials: "EF", name: "Editorial Flow", subtitle: "studio@acme.dev", completed: 1790, pending: 19, bars: [0.38, 0.5, 0.58, 0.64, 0.66, 0.74] },
    ],
  },
];

export const METRIC_CARD_SAMPLE_SECONDARY: readonly MetricCardSecondaryMetric[] = [
  {
    id: "activation",
    label: "First-run activation",
    value: "42.8%",
    delta: "+1.9%",
    footLeft: "48h window",
    footRight: "14m med",
    sparkType: "line",
    series: [24, 30, 26, 42, 39, 55, 61],
  },
  {
    id: "teams",
    label: "Active teams",
    value: "1,284",
    delta: "+86",
    footLeft: "Retention",
    footRight: "79.4%",
    sparkType: "bars",
    series: [36, 48, 42, 58, 53, 72, 82],
  },
];

export const METRIC_CARD_SAMPLE_ACTIVITY: readonly MetricCardActivityItem[] = [
  {
    id: "core",
    initials: "CE",
    title: "Core Engine · Auto-merge",
    subtitle: "180ms trigger · 0 rollbacks",
    primaryStat: "410",
    primaryLabel: "done",
    secondaryStat: "12",
    secondaryLabel: "open",
  },
  {
    id: "editorial",
    initials: "EF",
    title: "Editorial Flow · Queue",
    subtitle: "Baseline sync · +3.4% hit",
    primaryStat: "120",
    primaryLabel: "done",
    secondaryStat: "10",
    secondaryLabel: "open",
  },
  {
    id: "growth",
    initials: "GL",
    title: "Growth Lab · Attribution",
    subtitle: "48h pipeline · 11 sites",
    primaryStat: "284",
    primaryLabel: "done",
    secondaryStat: "4",
    secondaryLabel: "open",
  },
];

const RUNTIME_STYLE_ATTR = "data-mova-metric-card-style";
const CRAFT_BEZIER_CSS = "cubic-bezier(0.22, 0.92, 0.32, 1)";
const NARROW_BREAKPOINT = 540;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

function clamp(value: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function rangeProgress(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp01((t - start) / (end - start));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

/** Exact solver for cubic-bezier(0.22, 0.92, 0.32, 1) so rAF geometry matches CSS motion. */
export function solveMetricCardBezier(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const p1x = 0.22;
  const p1y = 0.92;
  const p2x = 0.32;
  const p2y = 1.0;
  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;
  let t = x;
  for (let i = 0; i < 6; i += 1) {
    const sampleX = ((ax * t + bx) * t + cx) * t;
    const dx = sampleX - x;
    const derivX = (3 * ax * t + 2 * bx) * t + cx;
    if (Math.abs(dx) < 1e-5 || Math.abs(derivX) < 1e-6) break;
    t -= dx / derivX;
  }
  t = clamp01(t);
  return ((ay * t + by) * t + cy) * t;
}

/** Build shared SVG paths and endpoint dot coordinates in a unified 680x112 viewBox. */
export function buildMetricCardChartPaths(
  points: readonly number[],
  highlightIndex?: number,
): MetricCardChartPaths {
  const safePoints = points.length >= 2 ? points : [70, 50, 35];
  const width = 680;
  const step = width / (safePoints.length - 1);
  const line = safePoints
    .map((y, index) => `${index === 0 ? "M " : "L "}${(index * step).toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L 680 108 L 0 108 Z`;
  const rawIdx = typeof highlightIndex === "number" ? highlightIndex : Math.floor(safePoints.length * 0.7);
  const idx = Math.max(0, Math.min(safePoints.length - 1, rawIdx));
  const dotX = idx * step;
  const dotY = safePoints[idx] ?? 40;
  return {
    line,
    area,
    dotX,
    dotY,
    dotXPct: (dotX / 680) * 100,
    dotYPct: (dotY / 112) * 100,
    bandX: Math.max(0, Math.min(680 - 96, dotX - 48)),
  };
}

interface RelativeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface MorphGeometry {
  narrow: boolean;
  compact: boolean;
  ovCard: RelativeRect;
  dtCard: RelativeRect;
  ovTop: RelativeRect;
  dtTop: RelativeRect;
  dtStrip: RelativeRect;
  ovChart: RelativeRect;
  dtChart: RelativeRect;
  ovFoot: RelativeRect | null;
}

interface MorphShellParts {
  el: HTMLDivElement;
  titleExt: HTMLElement | null;
  ovCue: HTMLElement | null;
  dtCap: HTMLElement | null;
  ovDelta: HTMLElement | null;
  dtMainSub: HTMLElement | null;
  subs: (HTMLElement | null)[];
  dtDivider: HTMLElement | null;
  chartBox: HTMLElement | null;
  chartGrid: SVGElement | null;
  ovFoot: HTMLElement | null;
}

function measureRelativeRect(el: HTMLElement, parent: HTMLElement): RelativeRect {
  const r = el.getBoundingClientRect();
  const p = parent.getBoundingClientRect();
  return {
    left: r.left - p.left,
    top: r.top - p.top,
    width: r.width,
    height: r.height,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function usePrefersReducedMotion(override?: boolean): boolean {
  const [prefers, setPrefers] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefers(media.matches);
    sync();
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", sync);
      return () => media.removeEventListener("change", sync);
    }
    media.addListener(sync);
    return () => media.removeListener(sync);
  }, []);

  return typeof override === "boolean" ? override : prefers;
}

/** Honest vertical drum digit roller: stays steady on mount and expand, rolls only on real value changes. */
function NumberRollText({
  value,
  duration,
  reducedMotion,
  className,
}: {
  value: string;
  duration: number;
  reducedMotion: boolean;
  className?: string;
}) {
  const prevValueRef = React.useRef<string>(value);
  const [rollState, setRollState] = React.useState<{
    from: string;
    to: string;
    rolling: boolean;
    key: number;
  }>({ from: value, to: value, rolling: false, key: 0 });
  const [settled, setSettled] = React.useState(true);

  React.useEffect(() => {
    const prev = prevValueRef.current;
    prevValueRef.current = value;
    if (prev === value || reducedMotion || duration <= 0) {
      setRollState((s) => ({ from: value, to: value, rolling: false, key: s.key }));
      setSettled(true);
      return;
    }
    setRollState((s) => ({ from: prev, to: value, rolling: true, key: s.key + 1 }));
    setSettled(false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setSettled(true);
      });
    });
    const timer = window.setTimeout(() => {
      setRollState((s) => ({ ...s, from: value, to: value, rolling: false }));
    }, duration + 180);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [value, duration, reducedMotion]);

  if (!rollState.rolling || reducedMotion) {
    return <span className={className}>{value}</span>;
  }

  const nextChars = rollState.to.split("");
  const prevChars = rollState.from.padStart(nextChars.length, "0").split("");

  return (
    <span className={className} aria-label={value}>
      <span className="mova-mct-nr-wrap" aria-hidden="true">
        {nextChars.map((ch, idx) => {
          if (/\d/.test(ch)) {
            const fromDigit = /\d/.test(prevChars[idx] ?? "") ? Number(prevChars[idx]) : 0;
            const toDigit = Number(ch);
            const activeDigit = settled ? toDigit : fromDigit;
            const delay = Math.round(idx * Math.min(28, duration * 0.065));
            return (
              <span key={`${rollState.key}-${idx}`} className="mova-mct-nr-slot">
                <span
                  className="mova-mct-nr-rail"
                  style={{
                    transform: `translateY(${(-activeDigit * 1.08).toFixed(3)}em)`,
                    transition: settled
                      ? `transform ${duration}ms ${CRAFT_BEZIER_CSS} ${delay}ms`
                      : "none",
                  }}
                >
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                    <span key={digit} className="mova-mct-nr-cell">
                      {digit}
                    </span>
                  ))}
                </span>
              </span>
            );
          }
          return <span key={`${rollState.key}-sep-${idx}`}>{ch}</span>;
        })}
      </span>
    </span>
  );
}

const RUNTIME_STYLES = `
.mova-mct-root {
  --sct-stage: transparent;
  --sct-card: #ffffff;
  --sct-subtle: #f2f1ec;
  --sct-hover: #f7f6f1;
  --sct-seg-bg: #ebe9e2;
  --sct-border: rgba(24, 24, 22, 0.09);
  --sct-border-strong: rgba(24, 24, 22, 0.16);
  --sct-border-lift: #9fb096;
  --sct-divider: rgba(24, 24, 22, 0.065);
  --sct-ink-1: #181715;
  --sct-ink-2: #57544c;
  --sct-ink-3: #706c62;
  --sct-accent: #3d4d34;
  --sct-accent-soft: #ebf1e7;
  --sct-accent-soft-hover: #dfe9d8;
  --sct-positive: #28663a;
  --sct-chart-band: #edf2e9;
  --sct-chart-grid: rgba(24, 24, 22, 0.065);
  --sct-bar-muted: #d8d6cc;
  --sct-bar-mid: #8fa383;
  --sct-bar-high: #657f57;
  --sct-shadow-card: 0 1px 2px rgba(24, 24, 22, 0.04);
  --sct-shadow-hover: 0 6px 18px rgba(24, 24, 22, 0.08);
  --sct-dot-ring: rgba(255, 255, 255, 0.85);
  --sct-focus: #3d4d34;
  color-scheme: light;
  color: var(--sct-ink-1);
  font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
  font-feature-settings: "cv02", "cv03", "cv04", "cv11";
  width: 100%;
  box-sizing: border-box;
}

.mova-mct-root[data-theme="dark"] {
  --sct-stage: transparent;
  --sct-card: #19191c;
  --sct-subtle: #242429;
  --sct-hover: #25252b;
  --sct-seg-bg: #222227;
  --sct-border: rgba(255, 255, 255, 0.085);
  --sct-border-strong: rgba(255, 255, 255, 0.16);
  --sct-border-lift: rgba(114, 184, 137, 0.48);
  --sct-divider: rgba(255, 255, 255, 0.065);
  --sct-ink-1: #f2f2f0;
  --sct-ink-2: #b4b4ba;
  --sct-ink-3: #8c8c95;
  --sct-accent: #72b889;
  --sct-accent-soft: rgba(114, 184, 137, 0.14);
  --sct-accent-soft-hover: rgba(114, 184, 137, 0.22);
  --sct-positive: #74c48e;
  --sct-chart-band: rgba(114, 184, 137, 0.11);
  --sct-chart-grid: rgba(255, 255, 255, 0.065);
  --sct-bar-muted: rgba(255, 255, 255, 0.15);
  --sct-bar-mid: rgba(114, 184, 137, 0.48);
  --sct-bar-high: rgba(114, 184, 137, 0.74);
  --sct-shadow-card: 0 1px 2px rgba(0, 0, 0, 0.24);
  --sct-shadow-hover: 0 8px 22px rgba(0, 0, 0, 0.36);
  --sct-dot-ring: rgba(25, 25, 28, 0.92);
  --sct-focus: #86cfa0;
  color-scheme: dark;
}

.mova-mct-root *,
.mova-mct-root *::before,
.mova-mct-root *::after {
  box-sizing: border-box;
}

.mova-mct-tabular {
  font-variant-numeric: tabular-nums;
}

.mova-mct-frame {
  position: relative;
  background: var(--sct-stage);
  border: none;
  border-radius: 0;
  box-shadow: none;
  overflow: visible;
  display: flex;
  flex-direction: column;
  width: 100%;
}

.mova-mct-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--sct-positive);
  display: inline-block;
  flex-shrink: 0;
}

.mova-mct-viewport {
  position: relative;
  width: 100%;
  overflow: hidden;
  transition: height 320ms ${CRAFT_BEZIER_CSS};
}

.mova-mct-root[data-reduced-motion="true"] .mova-mct-viewport {
  transition: none;
}

.mova-mct-screen {
  position: absolute;
  inset: 0;
  padding: 10px 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}

.mova-mct-screen.is-hidden {
  visibility: hidden;
  pointer-events: none;
}

.mova-mct-screen-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 32px;
}

.mova-mct-screen-title {
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--sct-ink-1);
  line-height: 1.25;
}

.mova-mct-screen-meta {
  font-size: 12px;
  color: var(--sct-ink-3);
  margin-top: 2px;
  line-height: 1.35;
}

.mova-mct-pill-note {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--sct-ink-2);
  white-space: nowrap;
  flex-shrink: 0;
}

.mova-mct-kpi-grid {
  display: grid;
  grid-template-columns: 1.48fr 1fr 1fr;
  gap: 12px;
}

.mova-mct-card {
  background: var(--sct-card);
  border: 1px solid var(--sct-border);
  border-radius: 12px;
  box-shadow: var(--sct-shadow-card);
  padding: 15px 16px 13px;
  position: relative;
  min-width: 0;
  text-align: left;
  color: inherit;
  font: inherit;
}

.mova-mct-hero-btn {
  appearance: none;
  width: 100%;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  min-height: 214px;
  transition: border-color 180ms ease, box-shadow 180ms ease, transform 180ms ${CRAFT_BEZIER_CSS};
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

.mova-mct-hero-btn:hover {
  border-color: var(--sct-border-lift);
  box-shadow: var(--sct-shadow-hover);
  transform: translateY(-1px);
}

.mova-mct-hero-btn:active {
  transform: translateY(0);
}

.mova-mct-hero-btn:focus-visible,
.mova-mct-back-btn:focus-visible,
.mova-mct-seg-btn:focus-visible {
  outline: 2px solid var(--sct-focus);
  outline-offset: 2px;
}

.mova-mct-root[data-reduced-motion="true"] .mova-mct-hero-btn:hover {
  transform: none;
}

.mova-mct-side-kpi {
  display: flex;
  flex-direction: column;
  min-height: 214px;
}

.mova-mct-card-top {
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
  width: 100%;
}

.mova-mct-card-label {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--sct-ink-2);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  line-height: 1;
  white-space: nowrap;
  min-width: 0;
}

.mova-mct-card-label-ext {
  color: var(--sct-ink-3);
  font-weight: 400;
  margin-left: 3px;
}

.mova-mct-cue {
  font-size: 11px;
  font-weight: 500;
  color: var(--sct-accent);
  background: var(--sct-accent-soft);
  padding: 3px 7px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 150ms ease;
}

.mova-mct-hero-btn:hover .mova-mct-cue {
  background: var(--sct-accent-soft-hover);
}

.mova-mct-metric-row {
  display: flex;
  align-items: baseline;
  gap: 9px;
  margin-top: 9px;
  min-height: 33px;
}

.mova-mct-metric-xl {
  font-size: 30px;
  font-weight: 650;
  letter-spacing: -0.035em;
  color: var(--sct-ink-1);
  line-height: 1.05;
}

.mova-mct-metric-lg {
  font-size: 24px;
  font-weight: 650;
  letter-spacing: -0.03em;
  color: var(--sct-ink-1);
  line-height: 1.1;
}

.mova-mct-delta {
  font-size: 12px;
  font-weight: 500;
  color: var(--sct-positive);
  white-space: nowrap;
}

.mova-mct-spark-wrap {
  margin-top: 10px;
  height: 76px;
  width: 100%;
  position: relative;
  flex-shrink: 0;
}

.mova-mct-spark-wrap.is-sm {
  height: 62px;
  margin-top: 20px;
}

.mova-mct-chart-dot {
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--sct-card);
  border: 2px solid var(--sct-accent);
  transform: translate(-50%, -50%);
  pointer-events: none;
  box-shadow: 0 0 0 2px var(--sct-dot-ring);
}

.mova-mct-card-foot {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--sct-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: var(--sct-ink-3);
  white-space: nowrap;
  width: 100%;
  overflow: hidden;
}

.mova-mct-card-foot > span:first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mova-mct-card-foot > span:last-child {
  flex-shrink: 0;
}

.mova-mct-list-panel {
  background: var(--sct-card);
  border: 1px solid var(--sct-border);
  border-radius: 12px;
  box-shadow: var(--sct-shadow-card);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.mova-mct-list-head {
  padding: 10px 16px;
  border-bottom: 1px solid var(--sct-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--sct-ink-1);
  flex-shrink: 0;
}

.mova-mct-list-sub {
  font-weight: 400;
  color: var(--sct-ink-3);
  font-size: 11.5px;
  white-space: nowrap;
}

.mova-mct-list-rows {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.mova-mct-list-row {
  padding: 10px 16px;
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) auto auto;
  align-items: center;
  gap: 12px;
  border-bottom: 1px solid var(--sct-divider);
}

.mova-mct-list-row:last-child {
  border-bottom: none;
}

.mova-mct-row-main {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.mova-mct-row-text {
  min-width: 0;
}

.mova-mct-avatar {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: var(--sct-subtle);
  color: var(--sct-ink-2);
  font-size: 10.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.mova-mct-row-name {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--sct-ink-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mova-mct-row-sub {
  font-size: 11px;
  color: var(--sct-ink-3);
  margin-top: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mova-mct-row-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 11.5px;
  color: var(--sct-ink-2);
  white-space: nowrap;
}

.mova-mct-row-val {
  font-weight: 600;
  color: var(--sct-ink-1);
  margin-right: 3px;
}

.mova-mct-row-spark {
  flex-shrink: 0;
  display: block;
}

/* Detail Screen */
.mova-mct-detail-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.mova-mct-back-btn {
  appearance: none;
  border: 1px solid var(--sct-border-strong);
  background: var(--sct-card);
  color: var(--sct-ink-1);
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: inherit;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 140ms ease, border-color 140ms ease;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

.mova-mct-back-btn:hover {
  background: var(--sct-hover);
  border-color: var(--sct-border-lift);
}

/* Measured Sliding Segmented Control */
.mova-mct-segmented {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 8px;
  background: var(--sct-seg-bg);
  border: 1px solid var(--sct-border);
  width: fit-content;
  flex-shrink: 0;
}

.mova-mct-seg-slider {
  position: absolute;
  top: 2px;
  left: 0;
  height: calc(100% - 4px);
  border-radius: 6px;
  background: var(--sct-card);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
  z-index: 0;
  transition: transform 280ms ${CRAFT_BEZIER_CSS}, width 280ms ${CRAFT_BEZIER_CSS};
  will-change: transform, width;
}

.mova-mct-root[data-reduced-motion="true"] .mova-mct-seg-slider {
  transition: none;
}

.mova-mct-seg-btn {
  position: relative;
  z-index: 1;
  appearance: none;
  border: none;
  background: transparent;
  padding: 4px 11px;
  font-size: 12px;
  font-weight: 500;
  color: var(--sct-ink-2);
  cursor: pointer;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  font-family: inherit;
  transition: color 160ms ease;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

.mova-mct-seg-btn:hover {
  color: var(--sct-ink-1);
}

.mova-mct-seg-btn[aria-selected="true"] {
  color: var(--sct-ink-1);
  font-weight: 600;
}

.mova-mct-detail-hero {
  display: flex;
  flex-direction: column;
}

.mova-mct-metrics-strip {
  margin-top: 9px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--sct-divider);
  display: grid;
  grid-template-columns: 1.35fr repeat(4, minmax(0, 1fr));
  gap: 10px;
  align-items: end;
}

.mova-mct-primary-col {
  display: flex;
  flex-direction: column;
}

.mova-mct-primary-sub {
  margin-top: 5px;
}

.mova-mct-sub-metric {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.mova-mct-sub-val {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--sct-ink-1);
  line-height: 1.15;
}

.mova-mct-sub-label {
  font-size: 11px;
  color: var(--sct-ink-3);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mova-mct-detail-chart {
  margin-top: 10px;
  height: 88px;
  width: 100%;
  position: relative;
  flex-shrink: 0;
}

.mova-mct-detail-list .mova-mct-list-row {
  padding: 8px 16px;
}

/* NumberRoll Vertical Drum */
.mova-mct-nr-wrap {
  display: inline-flex;
  align-items: baseline;
  vertical-align: baseline;
}

.mova-mct-nr-slot {
  display: inline-block;
  height: 1.08em;
  overflow: hidden;
  vertical-align: -0.06em;
  line-height: 1.08em;
}

.mova-mct-nr-rail {
  display: flex;
  flex-direction: column;
  will-change: transform;
}

.mova-mct-nr-cell {
  height: 1.08em;
  line-height: 1.08em;
  text-align: center;
}

/* Live Container Morph Shell */
.mova-mct-morph-shell {
  position: absolute;
  z-index: 30;
  background: var(--sct-card);
  border: 1px solid var(--sct-border);
  border-radius: 12px;
  overflow: hidden;
  pointer-events: none;
  will-change: left, top, width, height, box-shadow, border-color;
}

.mova-mct-morph-top {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.mova-mct-morph-top-left {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
  min-width: 0;
}

.mova-mct-morph-right-slot {
  position: relative;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
}

.mova-mct-morph-right-slot > span {
  position: absolute;
  right: 0;
  white-space: nowrap;
}

.mova-mct-morph-metrics {
  position: absolute;
  display: grid;
  grid-template-columns: 1.35fr repeat(4, minmax(0, 1fr));
  gap: 10px;
  align-items: end;
  padding-bottom: 10px;
}

.mova-mct-morph-divider {
  position: absolute;
  height: 1px;
  background: var(--sct-divider);
}

.mova-mct-morph-primary {
  display: flex;
  flex-direction: column;
}

.mova-mct-morph-primary-line {
  display: flex;
  align-items: baseline;
  gap: 9px;
  position: relative;
}

.mova-mct-morph-chart {
  position: absolute;
  pointer-events: none;
  z-index: 2;
}

.mova-mct-morph-foot {
  position: absolute;
  padding-top: 8px;
  border-top: 1px solid var(--sct-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--sct-ink-3);
  white-space: nowrap;
}

/* Narrow / Mobile Container Adaptation */
.mova-mct-root[data-layout="narrow"] .mova-mct-screen {
  padding: 6px 12px 10px;
  gap: 10px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-screen-title {
  font-size: 16px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-screen-meta {
  font-size: 11.5px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-kpi-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-card {
  padding: 13px 13px 11px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-hero-btn {
  grid-column: 1 / -1;
  min-height: 184px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-hero-btn:hover {
  transform: none;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-side-kpi {
  min-height: 124px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-side-kpi .mova-mct-card-foot {
  font-size: 10.5px;
  padding-top: 7px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-card-label-ext {
  display: none;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-metric-row {
  margin-top: 7px;
  min-height: 29px;
  gap: 7px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-metric-xl {
  font-size: 26px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-metric-lg {
  font-size: 20px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-spark-wrap {
  margin-top: 8px;
  height: 64px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-spark-wrap.is-sm {
  height: 34px;
  margin-top: 8px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-detail-head {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-segmented {
  width: 100%;
  display: flex;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-seg-btn {
  flex: 1 1 0;
  min-height: 28px;
  padding: 4px 8px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-metrics-strip {
  margin-top: 7px;
  padding-bottom: 8px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px 5px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-primary-col {
  grid-column: 1 / -1;
  flex-direction: row;
  align-items: baseline;
  gap: 8px;
  min-height: 29px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-primary-sub {
  margin-top: 0;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-sub-metric {
  padding-top: 6px;
  border-top: 1px solid var(--sct-divider);
  gap: 2px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-sub-val {
  font-size: 15px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-sub-label {
  font-size: 10.5px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-detail-chart {
  margin-top: 8px;
  height: 76px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-list-panel {
  flex: 0 0 auto;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-list-head {
  padding: 9px 12px;
  white-space: nowrap;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-list-head > span:first-child {
  flex-shrink: 0;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-list-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 11px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-list-row {
  padding: 9px 12px;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-ov-row-dot {
  display: none;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-ov-list .mova-mct-row-stats {
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  font-size: 11px;
  line-height: 1.25;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-detail-list .mova-mct-list-row {
  grid-template-columns: minmax(0, 1fr) auto;
  padding: 8px 12px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-detail-list .mova-mct-row-sub {
  display: none;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-row-stats {
  gap: 8px;
  font-size: 11px;
}

.mova-mct-root[data-layout="narrow"] .mova-mct-row-spark {
  display: none;
}

.mova-mct-morph-shell.is-narrow .mova-mct-morph-metrics {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px 5px;
  padding-bottom: 8px;
}

.mova-mct-morph-shell.is-narrow .mova-mct-morph-primary {
  grid-column: 1 / -1;
  flex-direction: row;
  align-items: baseline;
  gap: 8px;
}

.mova-mct-morph-shell.is-narrow .mova-mct-morph-tag-slot {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  min-width: 96px;
  height: 16px;
}

.mova-mct-morph-shell.is-narrow .mova-mct-morph-tag-slot > span {
  position: absolute;
  left: 0;
  bottom: 0;
  white-space: nowrap;
}

.mova-mct-morph-shell.is-narrow .mova-mct-sub-metric {
  padding-top: 6px;
  border-top: 1px solid var(--sct-divider);
  gap: 2px;
}

.mova-mct-morph-shell.is-narrow .mova-mct-sub-val {
  font-size: 15px;
}

.mova-mct-morph-shell.is-narrow .mova-mct-sub-label {
  font-size: 10.5px;
}

.mova-mct-morph-shell.is-narrow .mova-mct-card-label-ext {
  display: none;
}

/* Compact Catalog Preview Mode */
.mova-mct-root[data-compact="true"] .mova-mct-screen {
  padding: 6px;
  gap: 8px;
}

.mova-mct-root[data-compact="true"] .mova-mct-hero-btn {
  min-height: 146px;
  padding: 11px 12px 10px;
}

.mova-mct-root[data-compact="true"] .mova-mct-side-kpi {
  min-height: 76px;
  padding: 10px 11px 9px;
}

.mova-mct-root[data-compact="true"] .mova-mct-metric-xl {
  font-size: 24px;
}

.mova-mct-root[data-compact="true"] .mova-mct-metric-lg {
  font-size: 17px;
}

.mova-mct-root[data-compact="true"] .mova-mct-spark-wrap {
  height: 48px;
  margin-top: 6px;
}

.mova-mct-root[data-compact="true"] .mova-mct-detail-hero {
  padding: 11px 12px 10px;
}

.mova-mct-root[data-compact="true"] .mova-mct-detail-chart {
  height: 54px;
  margin-top: 6px;
}

.mova-mct-root[data-compact="true"] .mova-mct-detail-list .mova-mct-list-row {
  padding: 6px 10px;
}

.mova-mct-sr-only {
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
`;

function ensureRuntimeStyles() {
  if (typeof document === "undefined") return;
  if (document.querySelector(`style[${RUNTIME_STYLE_ATTR}="1"]`)) return;
  const style = document.createElement("style");
  style.setAttribute(RUNTIME_STYLE_ATTR, "1");
  style.textContent = RUNTIME_STYLES;
  document.head.appendChild(style);
}

function buildMiniLinePath(series: readonly number[]): string {
  const safe = series.length >= 2 ? series : [30, 50, 65];
  const step = 180 / (safe.length - 1);
  return safe
    .map((v, i) => {
      const y = 60 - (Math.max(0, Math.min(100, v)) / 100) * 52;
      return `${i === 0 ? "M " : "L "}${(i * step).toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

export function MetricCardTransition({
  title = "Workflow efficiency",
  detailTitle = "Workflow efficiency",
  detailSubtitle = "Metric breakdown",
  primaryMetricLabel = "Completion rate",
  overviewHeading = "Workspace overview",
  overviewSubtitle = "Select Workflow efficiency for live breakdown",
  footerLeft = "Jan – Jul trend",
  footerRight = "4 execution teams",
  activityHeading = "Recent execution",
  activitySubtitle = "Updated live",
  teamHeading = "Team breakdown",
  periods = METRIC_CARD_SAMPLE_PERIODS,
  period: controlledPeriod,
  defaultPeriod,
  onPeriodChange,
  secondaryMetrics = METRIC_CARD_SAMPLE_SECONDARY,
  activityItems = METRIC_CARD_SAMPLE_ACTIVITY,
  expanded: controlledExpanded,
  defaultExpanded = false,
  onExpandedChange,
  theme = METRIC_CARD_DEFAULTS.theme,
  openDuration: openDurationProp = METRIC_CARD_DEFAULTS.openDuration,
  closeDuration: closeDurationProp = METRIC_CARD_DEFAULTS.closeDuration,
  overlapStart: overlapStartProp = METRIC_CARD_DEFAULTS.overlapStart,
  numberRollDuration: numberRollDurationProp = METRIC_CARD_DEFAULTS.numberRollDuration,
  slowMotion = METRIC_CARD_DEFAULTS.slowMotion,
  compact = METRIC_CARD_DEFAULTS.compact,
  reducedMotion: reducedMotionProp,
  label = "Metric card transition workspace",
  className,
  style,
}: MetricCardTransitionProps) {
  const safePeriods = periods.length > 0 ? periods : METRIC_CARD_SAMPLE_PERIODS;
  const openDuration = clamp(openDurationProp, 180, 800, METRIC_CARD_DEFAULTS.openDuration);
  const closeDuration = clamp(closeDurationProp, 180, 700, METRIC_CARD_DEFAULTS.closeDuration);
  const overlapStart = clamp(overlapStartProp, 0.15, 0.65, METRIC_CARD_DEFAULTS.overlapStart);
  const numberRollDuration = clamp(
    numberRollDurationProp,
    150,
    900,
    METRIC_CARD_DEFAULTS.numberRollDuration,
  );
  const speedScale = slowMotion ? 4 : 1;
  const isReducedMotion = usePrefersReducedMotion(reducedMotionProp);

  const [uncontrolledExpanded, setUncontrolledExpanded] = React.useState(defaultExpanded);
  const isExpanded = controlledExpanded ?? uncontrolledExpanded;

  const initialPeriodId = defaultPeriod ?? safePeriods[0]?.id ?? "7d";
  const [uncontrolledPeriod, setUncontrolledPeriod] = React.useState(initialPeriodId);
  const activePeriodId = controlledPeriod ?? uncontrolledPeriod;
  const activePeriod =
    safePeriods.find((item) => item.id === activePeriodId) ?? safePeriods[0]!;

  const [containerWidth, setContainerWidth] = React.useState<number>(compact ? 360 : 720);
  const isNarrow = compact || containerWidth < NARROW_BREAKPOINT;

  const [liveStatus, setLiveStatus] = React.useState("");
  const [renderedPoints, setRenderedPoints] = React.useState<readonly number[]>(
    () => activePeriod.points,
  );
  const currentPointsRef = React.useRef<readonly number[]>(activePeriod.points);
  const chartRafRef = React.useRef<number | null>(null);
  const morphRafsRef = React.useRef<number[]>([]);
  const morphShellRef = React.useRef<HTMLDivElement | null>(null);
  const isAnimatingRef = React.useRef(false);
  const prevExpandedRef = React.useRef(isExpanded);
  const isMountedRef = React.useRef(false);

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const viewportRef = React.useRef<HTMLDivElement | null>(null);
  const overviewScreenRef = React.useRef<HTMLDivElement | null>(null);
  const detailScreenRef = React.useRef<HTMLDivElement | null>(null);
  const ovHeroRef = React.useRef<HTMLButtonElement | null>(null);
  const ovTopRef = React.useRef<HTMLDivElement | null>(null);
  const ovSparkRef = React.useRef<HTMLDivElement | null>(null);
  const ovFootRef = React.useRef<HTMLDivElement | null>(null);
  const dtHeroRef = React.useRef<HTMLElement | null>(null);
  const dtTopRef = React.useRef<HTMLDivElement | null>(null);
  const dtStripRef = React.useRef<HTMLDivElement | null>(null);
  const dtChartRef = React.useRef<HTMLDivElement | null>(null);
  const dtHeaderRef = React.useRef<HTMLDivElement | null>(null);
  const dtListRef = React.useRef<HTMLElement | null>(null);
  const backBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const segRef = React.useRef<HTMLDivElement | null>(null);
  const segSliderRef = React.useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  const rawUid = React.useId();
  const gradientPrefix = React.useMemo(
    () => `sct-${rawUid.replace(/[^a-zA-Z0-9_-]/g, "")}`,
    [rawUid],
  );

  useIsomorphicLayoutEffect(() => {
    ensureRuntimeStyles();
  }, []);

  // Measure container width cleanly for true container-responsive behavior
  React.useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const updateWidth = () => {
      const width = node.getBoundingClientRect().width;
      if (width > 0) setContainerWidth(width);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const syncSegmentedSlider = React.useCallback(() => {
    const container = segRef.current;
    const slider = segSliderRef.current;
    if (!container || !slider) return;
    const activeBtn = tabBtnRefs.current[activePeriod.id];
    if (!activeBtn) return;
    slider.style.width = `${activeBtn.offsetWidth}px`;
    slider.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
  }, [activePeriod.id]);

  const syncViewportHeight = React.useCallback(
    (targetExpanded: boolean) => {
      const vp = viewportRef.current;
      const ov = overviewScreenRef.current;
      const dt = detailScreenRef.current;
      if (!vp || !ov || !dt) return;

      if (!isNarrow && !compact) {
        vp.style.height = "544px";
        return;
      }

      const targetEl = targetExpanded ? dt : ov;
      const wasHidden = targetEl.classList.contains("is-hidden");
      const prevCss = targetEl.style.cssText;
      targetEl.style.position = "relative";
      targetEl.style.inset = "auto";
      targetEl.style.height = "auto";
      targetEl.style.overflow = "visible";
      targetEl.classList.remove("is-hidden");
      const measured = Math.ceil(targetEl.getBoundingClientRect().height);
      targetEl.style.cssText = prevCss;
      if (wasHidden) targetEl.classList.add("is-hidden");
      const floor = compact ? 256 : 420;
      vp.style.height = `${Math.max(measured, floor)}px`;
    },
    [isNarrow, compact],
  );

  useIsomorphicLayoutEffect(() => {
    syncViewportHeight(isExpanded);
    syncSegmentedSlider();
  }, [isExpanded, isNarrow, compact, containerWidth, syncViewportHeight, syncSegmentedSlider]);

  // Smooth chart polyline morph whenever the active period genuinely changes
  React.useEffect(() => {
    const targetPoints = activePeriod.points;
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      currentPointsRef.current = targetPoints;
      setRenderedPoints(targetPoints);
      return;
    }

    if (chartRafRef.current !== null) {
      cancelAnimationFrame(chartRafRef.current);
      chartRafRef.current = null;
    }

    const from = currentPointsRef.current;
    if (isReducedMotion || from.length !== targetPoints.length) {
      currentPointsRef.current = targetPoints;
      setRenderedPoints(targetPoints);
      return;
    }

    const dur = Math.round(numberRollDuration * speedScale);
    const start = performance.now();

    const step = (now: number) => {
      const t = clamp01((now - start) / dur);
      const eased = solveMetricCardBezier(t);
      const next = from.map((y0, idx) => lerp(y0, targetPoints[idx] ?? y0, eased));
      currentPointsRef.current = next;
      setRenderedPoints(next);
      if (t < 1) {
        chartRafRef.current = requestAnimationFrame(step);
      } else {
        currentPointsRef.current = targetPoints;
        setRenderedPoints(targetPoints);
        chartRafRef.current = null;
      }
    };

    chartRafRef.current = requestAnimationFrame(step);
    return () => {
      if (chartRafRef.current !== null) {
        cancelAnimationFrame(chartRafRef.current);
        chartRafRef.current = null;
      }
    };
  }, [activePeriod, isReducedMotion, numberRollDuration, speedScale]);

  const cleanupMorph = React.useCallback(() => {
    morphRafsRef.current.forEach((id) => cancelAnimationFrame(id));
    morphRafsRef.current = [];
    if (morphShellRef.current) {
      morphShellRef.current.remove();
      morphShellRef.current = null;
    }
    const ov = overviewScreenRef.current;
    const dt = detailScreenRef.current;
    if (ov) {
      ov.style.opacity = "";
      ov.style.transition = "";
      ov.querySelectorAll<HTMLElement>("[data-sct-ov-fade]").forEach((el) => {
        el.style.opacity = "";
        el.style.transform = "";
      });
    }
    if (dt) {
      dt.style.opacity = "";
      dt.style.transition = "";
    }
    if (ovHeroRef.current) ovHeroRef.current.style.opacity = "";
    if (dtHeroRef.current) dtHeroRef.current.style.opacity = "";
    if (dtHeaderRef.current) {
      dtHeaderRef.current.style.opacity = "";
      dtHeaderRef.current.style.transform = "";
    }
    if (dtListRef.current) {
      dtListRef.current.style.opacity = "";
      dtListRef.current.style.transform = "";
    }
    isAnimatingRef.current = false;
  }, []);

  React.useEffect(() => cleanupMorph, [cleanupMorph]);

  const measureGeometry = React.useCallback((): MorphGeometry | null => {
    const vp = viewportRef.current;
    const ovCard = ovHeroRef.current;
    const dtCard = dtHeroRef.current;
    const ovTop = ovTopRef.current;
    const dtTop = dtTopRef.current;
    const dtStrip = dtStripRef.current;
    const ovChart = ovSparkRef.current;
    const dtChart = dtChartRef.current;
    if (!vp || !ovCard || !dtCard || !ovTop || !dtTop || !dtStrip || !ovChart || !dtChart) {
      return null;
    }
    return {
      narrow: isNarrow,
      compact,
      ovCard: measureRelativeRect(ovCard, vp),
      dtCard: measureRelativeRect(dtCard, vp),
      ovTop: measureRelativeRect(ovTop, ovCard),
      dtTop: measureRelativeRect(dtTop, dtCard),
      dtStrip: measureRelativeRect(dtStrip, dtCard),
      ovChart: measureRelativeRect(ovChart, ovCard),
      dtChart: measureRelativeRect(dtChart, dtCard),
      ovFoot: ovFootRef.current ? measureRelativeRect(ovFootRef.current, ovCard) : null,
    };
  }, [isNarrow, compact]);

  const buildMorphShell = React.useCallback(
    (geo: MorphGeometry): MorphShellParts | null => {
      const vp = viewportRef.current;
      if (!vp) return null;
      const chart = buildMetricCardChartPaths(currentPointsRef.current, activePeriod.highlightIndex);
      const borderOffset = 1;
      const shell = document.createElement("div");
      shell.className = `mova-mct-morph-shell${geo.narrow ? " is-narrow" : ""}`;
      shell.setAttribute("aria-hidden", "true");

      const topRowStyle =
        `top:${(geo.dtTop.top - borderOffset).toFixed(2)}px;` +
        `left:${(geo.dtTop.left - borderOffset).toFixed(2)}px;` +
        `right:${(geo.dtCard.width - geo.dtTop.left - geo.dtTop.width - borderOffset).toFixed(2)}px;` +
        `height:${geo.dtTop.height.toFixed(2)}px;`;

      const metricsStyle =
        `top:${(geo.dtStrip.top - borderOffset).toFixed(2)}px;` +
        `left:${(geo.dtStrip.left - borderOffset).toFixed(2)}px;` +
        `width:${geo.dtStrip.width.toFixed(2)}px;`;

      const dividerStyle =
        `top:${(geo.dtStrip.top + geo.dtStrip.height - borderOffset - 1).toFixed(2)}px;` +
        `left:${(geo.dtStrip.left - borderOffset).toFixed(2)}px;` +
        `right:${(geo.dtCard.width - geo.dtStrip.left - geo.dtStrip.width - borderOffset).toFixed(2)}px;`;

      const footStyle = geo.ovFoot
        ? `top:${(geo.ovFoot.top - borderOffset).toFixed(2)}px;` +
          `left:${(geo.ovFoot.left - borderOffset).toFixed(2)}px;` +
          `width:${geo.ovFoot.width.toFixed(2)}px;`
        : "";

      const captionText = geo.narrow
        ? activePeriod.compactCaption ?? `${activePeriod.label} · ${activePeriod.delta}`
        : activePeriod.caption;

      const primaryHtml = geo.narrow
        ? `<div class="mova-mct-morph-primary">` +
            `<div class="mova-mct-morph-primary-line">` +
              `<span class="mova-mct-metric-xl mova-mct-tabular">${escapeHtml(activePeriod.value)}</span>` +
              `<span class="mova-mct-morph-tag-slot">` +
                `<span class="mova-mct-delta mova-mct-tabular" data-m="ov-delta">${escapeHtml(activePeriod.delta)}</span>` +
                `<span class="mova-mct-sub-label" data-m="dt-main-sub">${escapeHtml(primaryMetricLabel)}</span>` +
              `</span>` +
            `</div>` +
          `</div>`
        : `<div class="mova-mct-morph-primary">` +
            `<div class="mova-mct-morph-primary-line">` +
              `<span class="mova-mct-metric-xl mova-mct-tabular">${escapeHtml(activePeriod.value)}</span>` +
              `<span class="mova-mct-delta mova-mct-tabular" data-m="ov-delta">${escapeHtml(activePeriod.delta)}</span>` +
            `</div>` +
            `<div class="mova-mct-sub-label mova-mct-primary-sub" data-m="dt-main-sub">${escapeHtml(primaryMetricLabel)}</div>` +
          `</div>`;

      const subsHtml = activePeriod.subMetrics
        .slice(0, 4)
        .map(
          (item, index) =>
            `<div class="mova-mct-sub-metric" data-m="sub-${index}">` +
              `<span class="mova-mct-sub-val mova-mct-tabular">${escapeHtml(item.value)}</span>` +
              `<span class="mova-mct-sub-label">${escapeHtml(item.label)}</span>` +
            `</div>`,
        )
        .join("");

      const gradId = `${gradientPrefix}-morph-${Math.floor(Math.random() * 1e6)}`;

      shell.innerHTML =
        `<div class="mova-mct-morph-top" style="${topRowStyle}">` +
          `<div class="mova-mct-morph-top-left">` +
            `<span class="mova-mct-card-label"><span class="mova-mct-dot"></span>${escapeHtml(title)}</span>` +
            `<span class="mova-mct-card-label mova-mct-card-label-ext" data-m="title-ext">· ${escapeHtml(detailSubtitle)}</span>` +
          `</div>` +
          `<div class="mova-mct-morph-right-slot">` +
            `<span class="mova-mct-cue" data-m="ov-cue">Inspect ↗</span>` +
            `<span class="mova-mct-pill-note mova-mct-tabular" data-m="dt-cap">${escapeHtml(captionText)}</span>` +
          `</div>` +
        `</div>` +
        `<div class="mova-mct-morph-metrics" style="${metricsStyle}">` +
          primaryHtml +
          subsHtml +
        `</div>` +
        `<div class="mova-mct-morph-divider" data-m="dt-divider" style="${dividerStyle}"></div>` +
        `<div class="mova-mct-morph-chart" data-m="chart-box">` +
          `<svg viewBox="0 0 680 112" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">` +
            `<defs>` +
              `<linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">` +
                `<stop offset="0%" stop-color="var(--sct-accent)" stop-opacity="0.18" />` +
                `<stop offset="100%" stop-color="var(--sct-accent)" stop-opacity="0.01" />` +
              `</linearGradient>` +
            `</defs>` +
            `<g data-m="chart-grid">` +
              `<line x1="0" y1="22" x2="680" y2="22" stroke="var(--sct-chart-grid)" stroke-width="1" vector-effect="non-scaling-stroke" />` +
              `<line x1="0" y1="58" x2="680" y2="58" stroke="var(--sct-chart-grid)" stroke-width="1" vector-effect="non-scaling-stroke" />` +
              `<line x1="0" y1="94" x2="680" y2="94" stroke="var(--sct-chart-grid)" stroke-width="1" vector-effect="non-scaling-stroke" />` +
            `</g>` +
            `<rect x="${chart.bandX.toFixed(1)}" y="8" width="96" height="96" rx="6" fill="var(--sct-chart-band)" />` +
            `<path d="${chart.area}" fill="url(#${gradId})" />` +
            `<path d="${chart.line}" fill="none" stroke="var(--sct-accent)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" />` +
          `</svg>` +
          `<div class="mova-mct-chart-dot" style="left:${chart.dotXPct.toFixed(3)}%;top:${chart.dotYPct.toFixed(3)}%;"></div>` +
        `</div>` +
        (geo.ovFoot
          ? `<div class="mova-mct-morph-foot" data-m="ov-foot" style="${footStyle}">` +
              `<span>${escapeHtml(footerLeft)}</span>` +
              `<span class="mova-mct-tabular">${escapeHtml(footerRight)}</span>` +
            `</div>`
          : "");

      vp.appendChild(shell);
      morphShellRef.current = shell;

      return {
        el: shell,
        titleExt: shell.querySelector('[data-m="title-ext"]'),
        ovCue: shell.querySelector('[data-m="ov-cue"]'),
        dtCap: shell.querySelector('[data-m="dt-cap"]'),
        ovDelta: shell.querySelector('[data-m="ov-delta"]'),
        dtMainSub: shell.querySelector('[data-m="dt-main-sub"]'),
        subs: [0, 1, 2, 3].map((idx) => shell.querySelector(`[data-m="sub-${idx}"]`)),
        dtDivider: shell.querySelector('[data-m="dt-divider"]'),
        chartBox: shell.querySelector('[data-m="chart-box"]'),
        chartGrid: shell.querySelector('[data-m="chart-grid"]'),
        ovFoot: shell.querySelector('[data-m="ov-foot"]'),
      };
    },
    [activePeriod, detailSubtitle, footerLeft, footerRight, gradientPrefix, primaryMetricLabel, title],
  );

  const applyMorphFrame = React.useCallback(
    (
      parts: MorphShellParts,
      geo: MorphGeometry,
      rawT: number,
      easedT: number,
      direction: "enter" | "exit",
    ) => {
      const p = direction === "enter" ? easedT : 1 - easedT;
      const linP = direction === "enter" ? rawT : 1 - rawT;

      parts.el.style.left = `${lerp(geo.ovCard.left, geo.dtCard.left, p).toFixed(2)}px`;
      parts.el.style.top = `${lerp(geo.ovCard.top, geo.dtCard.top, p).toFixed(2)}px`;
      parts.el.style.width = `${lerp(geo.ovCard.width, geo.dtCard.width, p).toFixed(2)}px`;
      parts.el.style.height = `${lerp(geo.ovCard.height, geo.dtCard.height, p).toFixed(2)}px`;

      const lift = Math.sin(rawT * Math.PI);
      const shadowAlpha = ((theme === "dark" ? 0.24 : 0.03) + lift * (theme === "dark" ? 0.24 : 0.085)).toFixed(3);
      const shadowBlur = (2 + lift * 22).toFixed(1);
      const shadowY = (1 + lift * 8).toFixed(1);
      parts.el.style.boxShadow = `0 ${shadowY}px ${shadowBlur}px rgba(0, 0, 0, ${shadowAlpha})`;
      parts.el.style.borderColor = lift > 0.14 ? "var(--sct-border-lift)" : "var(--sct-border)";

      if (parts.chartBox) {
        parts.chartBox.style.left = `${(lerp(geo.ovChart.left, geo.dtChart.left, p) - 1).toFixed(2)}px`;
        parts.chartBox.style.top = `${(lerp(geo.ovChart.top, geo.dtChart.top, p) - 1).toFixed(2)}px`;
        parts.chartBox.style.width = `${lerp(geo.ovChart.width, geo.dtChart.width, p).toFixed(2)}px`;
        parts.chartBox.style.height = `${lerp(geo.ovChart.height, geo.dtChart.height, p).toFixed(2)}px`;
      }

      const ovOut = 1 - easeOutCubic(rangeProgress(linP, 0, 0.28));
      if (parts.ovCue) parts.ovCue.style.opacity = ovOut.toFixed(3);
      if (parts.ovDelta) parts.ovDelta.style.opacity = ovOut.toFixed(3);
      if (parts.ovFoot) {
        parts.ovFoot.style.opacity = (1 - easeOutCubic(rangeProgress(linP, 0, 0.22))).toFixed(3);
        parts.ovFoot.style.transform = `translateY(${((1 - ovOut) * 5).toFixed(2)}px)`;
      }

      const dtCommon = easeOutCubic(rangeProgress(linP, 0.24, 0.78));
      if (parts.titleExt) parts.titleExt.style.opacity = dtCommon.toFixed(3);
      if (parts.dtCap) parts.dtCap.style.opacity = easeOutCubic(rangeProgress(linP, 0.3, 0.84)).toFixed(3);
      if (parts.dtMainSub) parts.dtMainSub.style.opacity = easeOutCubic(rangeProgress(linP, 0.26, 0.74)).toFixed(3);
      if (parts.dtDivider) {
        parts.dtDivider.style.opacity = easeOutCubic(
          rangeProgress(linP, geo.narrow ? 0.36 : 0.24, 0.82),
        ).toFixed(3);
      }
      if (parts.chartGrid) {
        parts.chartGrid.style.opacity = easeOutCubic(rangeProgress(linP, 0.26, 0.8)).toFixed(3);
      }

      parts.subs.forEach((subEl, idx) => {
        if (!subEl) return;
        const start = geo.narrow ? 0.34 + idx * 0.04 : 0.16 + idx * 0.055;
        const end = Math.min(0.94, start + 0.38);
        const sp = easeOutCubic(rangeProgress(linP, start, end));
        const dy = geo.narrow ? (1 - sp) * -5 : (1 - sp) * 5;
        subEl.style.opacity = sp.toFixed(3);
        subEl.style.transform = `translateY(${dy.toFixed(2)}px)`;
      });
    },
    [theme],
  );

  const runTransition = React.useCallback(
    (direction: "enter" | "exit") => {
      const ov = overviewScreenRef.current;
      const dt = detailScreenRef.current;
      const ovHero = ovHeroRef.current;
      const dtHero = dtHeroRef.current;
      const dtHeader = dtHeaderRef.current;
      const dtList = dtListRef.current;
      if (!ov || !dt || !ovHero || !dtHero || !dtHeader) return;

      cleanupMorph();

      if (isReducedMotion) {
        if (direction === "enter") {
          ov.classList.add("is-hidden");
          dt.classList.remove("is-hidden");
          syncViewportHeight(true);
          syncSegmentedSlider();
          dt.style.opacity = "0";
          dt.getBoundingClientRect();
          dt.style.transition = "opacity 140ms ease";
          dt.style.opacity = "1";
        } else {
          dt.classList.add("is-hidden");
          ov.classList.remove("is-hidden");
          syncViewportHeight(false);
          ov.style.opacity = "0";
          ov.getBoundingClientRect();
          ov.style.transition = "opacity 140ms ease";
          ov.style.opacity = "1";
        }
        return;
      }

      isAnimatingRef.current = true;

      if (direction === "enter") {
        dt.classList.remove("is-hidden");
        dt.style.opacity = "0";
        ov.classList.remove("is-hidden");
        syncSegmentedSlider();

        const geo = measureGeometry();
        if (!geo) {
          ov.classList.add("is-hidden");
          dt.style.opacity = "1";
          isAnimatingRef.current = false;
          return;
        }

        syncViewportHeight(true);
        const parts = buildMorphShell(geo);
        if (!parts) {
          ov.classList.add("is-hidden");
          dt.style.opacity = "1";
          isAnimatingRef.current = false;
          return;
        }

        applyMorphFrame(parts, geo, 0, 0, "enter");

        const ovSiblings = Array.from(ov.querySelectorAll<HTMLElement>("[data-sct-ov-fade]"));
        ovHero.style.opacity = "0";
        dtHero.style.opacity = "0";
        dt.style.opacity = "1";
        dtHeader.style.opacity = "0";
        dtHeader.style.transform = "translateY(-6px)";
        if (dtList) {
          dtList.style.opacity = "0";
          dtList.style.transform = "translateY(10px)";
        }

        const durationMs = Math.round(openDuration * speedScale);
        const siblingFadeEnd = Math.min(0.46, Math.max(0.24, overlapStart + 0.04));
        const startTime = performance.now();

        const tick = (now: number) => {
          const rawT = clamp01((now - startTime) / durationMs);
          const easedT = solveMetricCardBezier(rawT);

          applyMorphFrame(parts, geo, rawT, easedT, "enter");

          const sibFade = 1 - easeOutCubic(rangeProgress(rawT, 0, siblingFadeEnd));
          const sibScale = lerp(0.988, 1, sibFade);
          const sibY = lerp(5, 0, sibFade);
          ovSiblings.forEach((el) => {
            el.style.opacity = sibFade.toFixed(3);
            el.style.transform = `translateY(${sibY.toFixed(2)}px) scale(${sibScale.toFixed(4)})`;
          });

          const hdP = easeOutCubic(rangeProgress(rawT, overlapStart, Math.min(0.98, overlapStart + 0.62)));
          dtHeader.style.opacity = hdP.toFixed(3);
          dtHeader.style.transform = `translateY(${((1 - hdP) * -5).toFixed(2)}px)`;

          if (dtList) {
            const lsP = easeOutCubic(rangeProgress(rawT, Math.min(0.7, overlapStart + 0.02), 1));
            dtList.style.opacity = lsP.toFixed(3);
            dtList.style.transform = `translateY(${((1 - lsP) * 10).toFixed(2)}px)`;
          }

          if (rawT < 1) {
            morphRafsRef.current.push(requestAnimationFrame(tick));
          } else {
            dtHero.style.opacity = "1";
            ov.classList.add("is-hidden");
            morphRafsRef.current.push(
              requestAnimationFrame(() => {
                if (morphShellRef.current === parts.el) {
                  parts.el.remove();
                  morphShellRef.current = null;
                }
                ovSiblings.forEach((el) => {
                  el.style.opacity = "";
                  el.style.transform = "";
                });
                ovHero.style.opacity = "";
                dtHeader.style.opacity = "";
                dtHeader.style.transform = "";
                if (dtList) {
                  dtList.style.opacity = "";
                  dtList.style.transform = "";
                }
                isAnimatingRef.current = false;
              }),
            );
          }
        };

        morphRafsRef.current.push(requestAnimationFrame(tick));
        return;
      }

      // Reverse exit morph back into the overview grid slot
      ov.classList.remove("is-hidden");
      ov.style.opacity = "0";
      dt.classList.remove("is-hidden");

      const geo = measureGeometry();
      if (!geo) {
        dt.classList.add("is-hidden");
        ov.style.opacity = "1";
        isAnimatingRef.current = false;
        return;
      }

      syncViewportHeight(false);
      const parts = buildMorphShell(geo);
      if (!parts) {
        dt.classList.add("is-hidden");
        ov.style.opacity = "1";
        isAnimatingRef.current = false;
        return;
      }

      applyMorphFrame(parts, geo, 0, 0, "exit");

      const ovSiblings = Array.from(ov.querySelectorAll<HTMLElement>("[data-sct-ov-fade]"));
      dtHero.style.opacity = "0";
      ovHero.style.opacity = "0";
      ov.style.opacity = "1";
      ovSiblings.forEach((el) => {
        el.style.opacity = "0";
        el.style.transform = "scale(0.986)";
      });

      const durationMs = Math.round(closeDuration * speedScale);
      const detailExitEnd = Math.min(0.42, Math.max(0.22, overlapStart));
      const startTime = performance.now();

      const tick = (now: number) => {
        const rawT = clamp01((now - startTime) / durationMs);
        const easedT = solveMetricCardBezier(rawT);

        applyMorphFrame(parts, geo, rawT, easedT, "exit");

        const dtOut = 1 - easeOutCubic(rangeProgress(rawT, 0, detailExitEnd));
        dtHeader.style.opacity = dtOut.toFixed(3);
        dtHeader.style.transform = `translateY(${((1 - dtOut) * -5).toFixed(2)}px)`;
        if (dtList) {
          dtList.style.opacity = dtOut.toFixed(3);
          dtList.style.transform = `translateY(${((1 - dtOut) * 8).toFixed(2)}px)`;
        }

        const ovIn = easeOutCubic(rangeProgress(rawT, overlapStart, 0.96));
        const ovScale = lerp(0.988, 1, ovIn);
        ovSiblings.forEach((el) => {
          el.style.opacity = ovIn.toFixed(3);
          el.style.transform = `scale(${ovScale.toFixed(4)})`;
        });

        if (rawT < 1) {
          morphRafsRef.current.push(requestAnimationFrame(tick));
        } else {
          ovHero.style.opacity = "1";
          dt.classList.add("is-hidden");
          morphRafsRef.current.push(
            requestAnimationFrame(() => {
              if (morphShellRef.current === parts.el) {
                parts.el.remove();
                morphShellRef.current = null;
              }
              ovSiblings.forEach((el) => {
                el.style.opacity = "";
                el.style.transform = "";
              });
              dtHero.style.opacity = "";
              dtHeader.style.opacity = "";
              dtHeader.style.transform = "";
              if (dtList) {
                dtList.style.opacity = "";
                dtList.style.transform = "";
              }
              isAnimatingRef.current = false;
            }),
          );
        }
      };

      morphRafsRef.current.push(requestAnimationFrame(tick));
    },
    [
      applyMorphFrame,
      buildMorphShell,
      cleanupMorph,
      closeDuration,
      isReducedMotion,
      measureGeometry,
      openDuration,
      overlapStart,
      speedScale,
      syncSegmentedSlider,
      syncViewportHeight,
    ],
  );

  // Drive morph whenever expanded state transitions
  useIsomorphicLayoutEffect(() => {
    const prev = prevExpandedRef.current;
    prevExpandedRef.current = isExpanded;
    if (prev === isExpanded) return;
    runTransition(isExpanded ? "enter" : "exit");
  }, [isExpanded, runTransition]);

  const setExpandedState = React.useCallback(
    (next: boolean) => {
      if (next === isExpanded) return;
      if (controlledExpanded === undefined) {
        setUncontrolledExpanded(next);
      }
      onExpandedChange?.(next);
      setLiveStatus(next ? `Expanded ${title} detail view` : `Returned to ${overviewHeading}`);
    },
    [controlledExpanded, isExpanded, onExpandedChange, overviewHeading, title],
  );

  const selectPeriod = React.useCallback(
    (nextId: string) => {
      if (nextId === activePeriod.id) return;
      if (controlledPeriod === undefined) {
        setUncontrolledPeriod(nextId);
      }
      onPeriodChange?.(nextId);
      const nextPeriod = safePeriods.find((item) => item.id === nextId);
      if (nextPeriod) {
        setLiveStatus(`Switched period to ${nextPeriod.label}: ${nextPeriod.value}`);
      }
    },
    [activePeriod.id, controlledPeriod, onPeriodChange, safePeriods],
  );

  const handleClose = React.useCallback(() => {
    setExpandedState(false);
    window.setTimeout(() => {
      ovHeroRef.current?.focus({ preventScroll: true });
    }, isReducedMotion ? 20 : Math.min(closeDuration * speedScale, 420));
  }, [closeDuration, isReducedMotion, setExpandedState, speedScale]);

  React.useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleClose, isExpanded]);

  const handlePeriodKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = safePeriods.findIndex((item) => item.id === activePeriod.id);
    if (idx < 0) return;
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (idx + 1) % safePeriods.length;
    else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + safePeriods.length) % safePeriods.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = safePeriods.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    const target = safePeriods[nextIdx];
    if (!target) return;
    selectPeriod(target.id);
    tabBtnRefs.current[target.id]?.focus();
  };

  const chart = buildMetricCardChartPaths(renderedPoints, activePeriod.highlightIndex);
  const effectiveRollMs = Math.round(numberRollDuration * speedScale);
  const captionText = isNarrow
    ? activePeriod.compactCaption ?? `${activePeriod.label} · ${activePeriod.delta}`
    : activePeriod.caption;
  const resolvedActivityItems = React.useMemo(() => {
    if (activityItems !== METRIC_CARD_SAMPLE_ACTIVITY) return activityItems;
    const teamById = new Map(activePeriod.teams.map((team) => [team.id, team]));
    return activityItems.map((item) => {
      const matched = teamById.get(item.id);
      if (!matched) return item;
      return {
        ...item,
        primaryStat: matched.completed.toLocaleString("en-US"),
        secondaryStat: matched.pending.toLocaleString("en-US"),
      };
    });
  }, [activityItems, activePeriod.teams]);

  return (
    <div
      ref={rootRef}
      className={className ? `mova-mct-root ${className}` : "mova-mct-root"}
      data-mova-metric-card="true"
      data-theme={theme}
      data-layout={isNarrow ? "narrow" : "wide"}
      data-compact={compact ? "true" : "false"}
      data-expanded={isExpanded ? "true" : "false"}
      data-reduced-motion={isReducedMotion ? "true" : "false"}
      role="region"
      aria-label={label}
      style={style}
    >
      <div className="mova-mct-frame">
        <div
          ref={viewportRef}
          className="mova-mct-viewport"
          style={!isNarrow && !compact ? { height: 544 } : undefined}
        >
          {/* SCREEN 1: OVERVIEW */}
          <div
            ref={overviewScreenRef}
            className={`mova-mct-screen${isExpanded ? " is-hidden" : ""}`}
            data-sct-screen="overview"
          >
            {!compact && (
              <div className="mova-mct-screen-head" data-sct-ov-fade="true">
                <div>
                  <div className="mova-mct-screen-title">{overviewHeading}</div>
                  <div className="mova-mct-screen-meta">{overviewSubtitle}</div>
                </div>
                <div className="mova-mct-pill-note">
                  <span className="mova-mct-dot" />
                  <span>{activePeriod.label}</span>
                </div>
              </div>
            )}

            <div className="mova-mct-kpi-grid">
              <button
                ref={ovHeroRef}
                type="button"
                className="mova-mct-card mova-mct-hero-btn"
                data-sct-hero="overview"
                aria-expanded={isExpanded}
                aria-label={`Inspect ${title} (${activePeriod.value})`}
                onClick={() => setExpandedState(true)}
              >
                <div ref={ovTopRef} className="mova-mct-card-top">
                  <span className="mova-mct-card-label">
                    <span className="mova-mct-dot" />
                    {title}
                  </span>
                  <span className="mova-mct-cue">
                    Inspect
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M7 17L17 7" />
                      <path d="M8 7h9v9" />
                    </svg>
                  </span>
                </div>

                <div className="mova-mct-metric-row">
                  <span className="mova-mct-metric-xl mova-mct-tabular">{activePeriod.value}</span>
                  <span className="mova-mct-delta mova-mct-tabular">{activePeriod.delta}</span>
                </div>

                <div ref={ovSparkRef} className="mova-mct-spark-wrap">
                  <svg viewBox="0 0 680 112" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                      <linearGradient id={`${gradientPrefix}-ov`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--sct-accent)" stopOpacity="0.18" />
                        <stop offset="100%" stopColor="var(--sct-accent)" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    <rect x={chart.bandX} y="8" width="96" height="96" rx="6" fill="var(--sct-chart-band)" />
                    <path d={chart.area} fill={`url(#${gradientPrefix}-ov)`} />
                    <path
                      d={chart.line}
                      fill="none"
                      stroke="var(--sct-accent)"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div
                    className="mova-mct-chart-dot"
                    style={{ left: `${chart.dotXPct.toFixed(3)}%`, top: `${chart.dotYPct.toFixed(3)}%` }}
                  />
                </div>

                {!compact && (
                  <div ref={ovFootRef} className="mova-mct-card-foot">
                    <span>{footerLeft}</span>
                    <span className="mova-mct-tabular">{footerRight}</span>
                  </div>
                )}
              </button>

              {secondaryMetrics.slice(0, 2).map((metric) => (
                <div key={metric.id} className="mova-mct-card mova-mct-side-kpi" data-sct-ov-fade="true">
                  <div className="mova-mct-card-top">
                    <span className="mova-mct-card-label">{metric.label}</span>
                  </div>
                  <div className="mova-mct-metric-row">
                    <span className="mova-mct-metric-lg mova-mct-tabular">{metric.value}</span>
                    <span className="mova-mct-delta mova-mct-tabular">{metric.delta}</span>
                  </div>
                  {!compact && (
                    <div className="mova-mct-spark-wrap is-sm">
                      {metric.sparkType === "line" ? (
                        <svg viewBox="0 0 180 66" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
                          <path
                            d={buildMiniLinePath(metric.series)}
                            fill="none"
                            stroke="var(--sct-ink-3)"
                            strokeWidth="1.75"
                            vectorEffect="non-scaling-stroke"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 180 66" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
                          {metric.series.slice(0, 7).map((val, idx, arr) => {
                            const h = Math.max(8, (Math.min(100, Math.max(0, val)) / 100) * 56);
                            const x = 4 + idx * 24;
                            const isLast = idx === arr.length - 1;
                            return (
                              <rect
                                key={idx}
                                x={x}
                                y={64 - h}
                                width="16"
                                height={h}
                                rx="3"
                                fill={isLast ? "var(--sct-accent)" : "var(--sct-bar-muted)"}
                              />
                            );
                          })}
                        </svg>
                      )}
                    </div>
                  )}
                  {!compact && (
                    <div className="mova-mct-card-foot">
                      <span>{metric.footLeft}</span>
                      <span className="mova-mct-tabular">{metric.footRight}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {!compact && resolvedActivityItems.length > 0 && (
              <div className="mova-mct-list-panel mova-mct-ov-list" data-sct-ov-fade="true">
                <div className="mova-mct-list-head">
                  <span>{activityHeading}</span>
                  <span className="mova-mct-list-sub">{activitySubtitle}</span>
                </div>
                <div className="mova-mct-list-rows">
                  {resolvedActivityItems.slice(0, 3).map((item) => (
                    <div key={item.id} className="mova-mct-list-row">
                      <div className="mova-mct-row-main">
                        <span className="mova-mct-avatar">{item.initials}</span>
                        <div className="mova-mct-row-text">
                          <div className="mova-mct-row-name">{item.title}</div>
                          <div className="mova-mct-row-sub">{item.subtitle}</div>
                        </div>
                      </div>
                      <div className="mova-mct-row-stats mova-mct-tabular">
                        <span>
                          <span className="mova-mct-row-val">{item.primaryStat}</span>
                          {item.primaryLabel}
                        </span>
                        <span>
                          <span className="mova-mct-row-val">{item.secondaryStat}</span>
                          {item.secondaryLabel}
                        </span>
                      </div>
                      <span className="mova-mct-dot mova-mct-ov-row-dot" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* SCREEN 2: DETAIL */}
          <div
            ref={detailScreenRef}
            className={`mova-mct-screen${isExpanded ? "" : " is-hidden"}`}
            data-sct-screen="detail"
          >
            <div ref={dtHeaderRef} className="mova-mct-screen-head mova-mct-detail-head">
              <div className="mova-mct-detail-head-left">
                <button
                  ref={backBtnRef}
                  type="button"
                  className="mova-mct-back-btn"
                  onClick={handleClose}
                  aria-label="Back to overview"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M19 12H5" />
                    <path d="M12 19l-7-7 7-7" />
                  </svg>
                  Back
                </button>
                {!compact && <div className="mova-mct-screen-title">{detailTitle}</div>}
              </div>

              <div
                ref={segRef}
                className="mova-mct-segmented"
                role="tablist"
                aria-label="Reporting period"
                onKeyDown={handlePeriodKeyDown}
              >
                <div ref={segSliderRef} className="mova-mct-seg-slider" aria-hidden="true" />
                {safePeriods.map((item) => {
                  const selected = item.id === activePeriod.id;
                  return (
                    <button
                      key={item.id}
                      ref={(node) => {
                        tabBtnRefs.current[item.id] = node;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      className="mova-mct-seg-btn"
                      onClick={() => selectPeriod(item.id)}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <section ref={dtHeroRef} className="mova-mct-card mova-mct-detail-hero" data-sct-hero="detail">
              <div ref={dtTopRef} className="mova-mct-card-top">
                <span className="mova-mct-card-label">
                  <span className="mova-mct-dot" />
                  {title}
                  <span className="mova-mct-card-label-ext">· {detailSubtitle}</span>
                </span>
                <span className="mova-mct-pill-note mova-mct-tabular">{captionText}</span>
              </div>

              <div ref={dtStripRef} className="mova-mct-metrics-strip">
                <div className="mova-mct-primary-col">
                  <NumberRollText
                    value={activePeriod.value}
                    duration={effectiveRollMs}
                    reducedMotion={isReducedMotion}
                    className="mova-mct-metric-xl mova-mct-tabular"
                  />
                  <div className="mova-mct-sub-label mova-mct-primary-sub">{primaryMetricLabel}</div>
                </div>
                {activePeriod.subMetrics.slice(0, 4).map((sub) => (
                  <div key={sub.id} className="mova-mct-sub-metric">
                    <NumberRollText
                      value={sub.value}
                      duration={effectiveRollMs}
                      reducedMotion={isReducedMotion}
                      className="mova-mct-sub-val mova-mct-tabular"
                    />
                    <span className="mova-mct-sub-label">{sub.label}</span>
                  </div>
                ))}
              </div>

              <div ref={dtChartRef} className="mova-mct-detail-chart">
                <svg viewBox="0 0 680 112" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <linearGradient id={`${gradientPrefix}-dt`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--sct-accent)" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="var(--sct-accent)" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="22" x2="680" y2="22" stroke="var(--sct-chart-grid)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="58" x2="680" y2="58" stroke="var(--sct-chart-grid)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="94" x2="680" y2="94" stroke="var(--sct-chart-grid)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <rect x={chart.bandX} y="8" width="96" height="96" rx="6" fill="var(--sct-chart-band)" />
                  <path d={chart.area} fill={`url(#${gradientPrefix}-dt)`} />
                  <path
                    d={chart.line}
                    fill="none"
                    stroke="var(--sct-accent)"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div
                  className="mova-mct-chart-dot"
                  style={{ left: `${chart.dotXPct.toFixed(3)}%`, top: `${chart.dotYPct.toFixed(3)}%` }}
                />
              </div>
            </section>

            {activePeriod.teams.length > 0 && (
              <section ref={dtListRef} className="mova-mct-list-panel mova-mct-detail-list">
                {!compact && (
                  <div className="mova-mct-list-head">
                    <span>{teamHeading}</span>
                    <span className="mova-mct-list-sub">
                      {activePeriod.listSubtitle ?? `${activePeriod.label} summary`}
                    </span>
                  </div>
                )}
                <div className="mova-mct-list-rows">
                  {activePeriod.teams.slice(0, compact ? 2 : 4).map((team) => (
                    <div key={team.id} className="mova-mct-list-row">
                      <div className="mova-mct-row-main">
                        <span className="mova-mct-avatar">{team.initials}</span>
                        <div className="mova-mct-row-text">
                          <div className="mova-mct-row-name">{team.name}</div>
                          <div className="mova-mct-row-sub">{team.subtitle}</div>
                        </div>
                      </div>
                      <div className="mova-mct-row-stats mova-mct-tabular">
                        <span>
                          <NumberRollText
                            value={team.completed.toLocaleString("en-US")}
                            duration={effectiveRollMs}
                            reducedMotion={isReducedMotion}
                            className="mova-mct-row-val"
                          />
                          done
                        </span>
                        <span>
                          <NumberRollText
                            value={team.pending.toLocaleString("en-US")}
                            duration={effectiveRollMs}
                            reducedMotion={isReducedMotion}
                            className="mova-mct-row-val"
                          />
                          open
                        </span>
                      </div>
                      <svg className="mova-mct-row-spark" width="52" height="18" viewBox="0 0 56 20" aria-hidden="true">
                        {team.bars.slice(0, 6).map((ratio, barIdx) => {
                          const h = Math.max(4, Math.round(Math.min(1, Math.max(0.15, ratio)) * 16));
                          const fill =
                            barIdx === 5
                              ? "var(--sct-accent)"
                              : barIdx === 4
                                ? "var(--sct-bar-high)"
                                : barIdx === 3
                                  ? "var(--sct-bar-mid)"
                                  : "var(--sct-bar-muted)";
                          return (
                            <rect
                              key={barIdx}
                              x={2 + barIdx * 9}
                              y={18 - h}
                              width="5"
                              height={h}
                              rx="1.5"
                              fill={fill}
                            />
                          );
                        })}
                      </svg>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>

      <span className="mova-mct-sr-only" role="status" aria-live="polite">
        {liveStatus}
      </span>
    </div>
  );
}

export default MetricCardTransition;
