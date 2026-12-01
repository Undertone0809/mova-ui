"use client";

import * as React from "react";
import { createPortal } from "react-dom";

export type ImageLightboxTheme = "light" | "dark";
export type ImageLightboxMode = "viewport" | "scoped";
export type ImageLightboxSwitchTransition = "slide-blur" | "cross-scale" | "glide";
export type ImageLightboxLayout = "bento" | "grid";

export interface ImageLightboxItem {
  /** Stable unique identifier for the image item. */
  id: string;
  /** Full-resolution image source URL. */
  src: string;
  /** Accessible description of the image. */
  alt: string;
  /** Optional display title or filename shown in the lightbox top bar. */
  title?: string;
  /** Optional secondary caption shown in accessible status or custom chrome. */
  caption?: string;
  /** Optional separate thumbnail source URL; falls back to `src`. */
  thumbnailSrc?: string;
  /** Optional natural width in pixels to prevent layout shift and preserve 100% sizing. */
  width?: number;
  /** Optional natural height in pixels to prevent layout shift and preserve 100% sizing. */
  height?: number;
  /** Optional filename used when downloading the image. */
  filename?: string;
  /** Optional explicit download URL; defaults to `src`. */
  downloadUrl?: string;
  /** Optional bento layout emphasis in the built-in gallery. */
  span?: "wide" | "square" | "tall" | "default";
}

export interface ImageLightboxTriggerProps {
  ref: (node: HTMLElement | null) => void;
  type: "button";
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
  "aria-label": string;
  "aria-haspopup": "dialog";
  "aria-expanded": boolean;
  "data-mova-lightbox-trigger": string;
  "data-mova-lightbox-state": "idle" | "active" | "blurred";
  style: React.CSSProperties;
}

export interface ImageLightboxGalleryRenderProps {
  items: readonly ImageLightboxItem[];
  activeIndex: number | null;
  isOpen: boolean;
  open: (index: number, triggerEl?: HTMLElement | null) => void;
  close: () => void;
  getTriggerProps: (item: ImageLightboxItem, index: number) => ImageLightboxTriggerProps;
}

export interface ImageLightboxTransitionProps {
  /** Gallery items displayed in the trigger grid and lightbox viewer. Omit for built-in studio samples. */
  items?: readonly ImageLightboxItem[];
  /** Controlled active image index (`null` when closed). */
  activeIndex?: number | null;
  /** Initial active image index when uncontrolled (default: `null`). */
  defaultActiveIndex?: number | null;
  /** Called whenever the lightbox opens, switches images, or closes (`null`). */
  onActiveIndexChange?: (index: number | null) => void;
  /** `"viewport"` renders a full-window frosted overlay (default); `"scoped"` stays contained inside this component. */
  mode?: ImageLightboxMode;
  /** Light or dark frosted glass palette (default: `"light"`). */
  theme?: ImageLightboxTheme;
  /** Thumbnail layout preset when using the built-in gallery (default: `"bento"`). */
  layout?: ImageLightboxLayout;
  /** Motion style used when switching between images inside the lightbox (default: `"slide-blur"`). */
  switchTransition?: ImageLightboxSwitchTransition;
  /** Opening morph duration in milliseconds (default: `380`, clamped 160–900). */
  openDuration?: number;
  /** Closing return-flight duration in milliseconds (default: `240`, clamped 120–700). */
  closeDuration?: number;
  /** Image-to-image switch duration in milliseconds (default: `260`, clamped 120–700). */
  switchDuration?: number;
  /** Frosted backdrop blur radius in pixels (default: `22`, clamped 0–40). */
  backdropBlur?: number;
  /** Depth-of-field blur applied to non-active sibling thumbnails during open/close (default: `8`, clamped 0–20). */
  siblingBlur?: number;
  /** Show the bottom thumbnail filmstrip dock when multiple images exist (default: `true`). */
  showFilmstrip?: boolean;
  /** Show zoom controls in the top toolbar (default: `true`). */
  showZoomControls?: boolean;
  /** Show a download action button in the top toolbar (default: `true`). */
  showDownload?: boolean;
  /** Wrap around from the last image back to the first and vice versa (default: `true`). */
  loop?: boolean;
  /** Compact stage sizing suitable for catalog cards (default: `false`). */
  compact?: boolean;
  /** Override `prefers-reduced-motion` detection. */
  reducedMotion?: boolean;
  /** Optional custom download handler; defaults to triggering a standard file download. */
  onDownload?: (item: ImageLightboxItem, index: number) => void;
  /** Custom gallery renderer that connects any existing layout to the shared-element lightbox. */
  renderGallery?: (props: ImageLightboxGalleryRenderProps) => React.ReactNode;
  /** Accessible label for the gallery container. */
  label?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const IMAGE_LIGHTBOX_SWITCH_TRANSITIONS: readonly ImageLightboxSwitchTransition[] = [
  "slide-blur",
  "cross-scale",
  "glide",
] as const;

export const IMAGE_LIGHTBOX_DEFAULTS = {
  mode: "viewport" as ImageLightboxMode,
  theme: "light" as ImageLightboxTheme,
  layout: "bento" as ImageLightboxLayout,
  switchTransition: "slide-blur" as ImageLightboxSwitchTransition,
  openDuration: 380,
  closeDuration: 240,
  switchDuration: 260,
  backdropBlur: 22,
  siblingBlur: 8,
  showFilmstrip: true,
  showZoomControls: true,
  showDownload: true,
  loop: true,
} as const;

export interface ImageLightboxBoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
}

export interface ImageLightboxDestRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ImageLightboxFlipState {
  deltaX: number;
  deltaY: number;
  scale: number;
  insetX: number;
  insetY: number;
  radius: number;
}

type BoxRect = ImageLightboxBoxRect;
type DestRect = ImageLightboxDestRect;
type FlipState = ImageLightboxFlipState;

interface ExitingSlide {
  seq: number;
  item: ImageLightboxItem;
  rect: DestRect;
  direction: 1 | -1;
  active: boolean;
}

type OverlayPhase = "closed" | "opening-init" | "open" | "closing" | "closing-handoff";

const RUNTIME_STYLE_ATTR = "data-mova-image-lightbox-style";
const OPEN_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const CLOSE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const BACKDROP_OPEN_EASE = "cubic-bezier(0.32, 0.08, 0.24, 1)";
const BACKDROP_CLOSE_EASE = "cubic-bezier(0.4, 0, 0.2, 1)";
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

function clamp(value: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function encodeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}`;
}

const BUILTIN_SAMPLE_ITEMS: readonly ImageLightboxItem[] = [
  {
    id: "studio-monolith",
    title: "studio-monolith.svg",
    alt: "Minimal layered geometric monolith on a warm neutral backdrop",
    width: 1200,
    height: 820,
    span: "wide",
    src: encodeSvgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 820">
        <defs>
          <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f4f3ef"/>
            <stop offset="100%" stop-color="#e3e1da"/>
          </linearGradient>
          <linearGradient id="sl1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#29292d"/>
            <stop offset="100%" stop-color="#111113"/>
          </linearGradient>
        </defs>
        <rect width="1200" height="820" fill="url(#bg1)"/>
        <rect x="96" y="88" width="1008" height="644" rx="28" fill="#ffffff" stroke="#d8d6ce" stroke-width="2"/>
        <circle cx="144" cy="136" r="9" fill="#d9d7d0"/>
        <circle cx="174" cy="136" r="9" fill="#d9d7d0"/>
        <circle cx="204" cy="136" r="9" fill="#d9d7d0"/>
        <rect x="148" y="210" width="904" height="390" rx="20" fill="url(#sl1)"/>
        <polygon points="600,275 730,342 600,409 470,342" fill="#e5e5e7" opacity="0.92"/>
        <polygon points="600,322 730,389 600,456 470,389" fill="#a1a1aa" opacity="0.65"/>
        <polygon points="600,369 730,436 600,503 470,436" fill="#52525b" opacity="0.6"/>
        <rect x="148" y="636" width="220" height="18" rx="9" fill="#18181b" opacity="0.8"/>
        <rect x="148" y="668" width="380" height="12" rx="6" fill="#71717a" opacity="0.45"/>
      </svg>`,
    ),
  },
  {
    id: "editorial-column",
    title: "editorial-column.svg",
    alt: "Tall vertical architectural study with light and shadow arches",
    width: 780,
    height: 1120,
    span: "square",
    src: encodeSvgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 780 1120">
        <defs>
          <linearGradient id="bg2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1c1d22"/>
            <stop offset="100%" stop-color="#0f1013"/>
          </linearGradient>
          <linearGradient id="arc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f5f3ee"/>
            <stop offset="100%" stop-color="#c9c4ba"/>
          </linearGradient>
        </defs>
        <rect width="780" height="1120" fill="url(#bg2)"/>
        <path d="M190 960 V460 A200 200 0 0 1 590 460 V960 Z" fill="url(#arc)" opacity="0.92"/>
        <circle cx="390" cy="430" r="88" fill="#18181b"/>
        <rect x="260" y="630" width="260" height="220" rx="14" fill="#18181b" opacity="0.14"/>
        <rect x="120" y="120" width="180" height="14" rx="7" fill="#ffffff" opacity="0.5"/>
        <rect x="120" y="150" width="110" height="10" rx="5" fill="#ffffff" opacity="0.25"/>
      </svg>`,
    ),
  },
  {
    id: "motion-grid",
    title: "motion-grid-spec.svg",
    alt: "Structured metric and rhythm sheet showing modular UI bars",
    width: 1160,
    height: 760,
    span: "wide",
    src: encodeSvgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1160 760">
        <rect width="1160" height="760" fill="#fafafa"/>
        <rect x="64" y="64" width="1032" height="632" rx="22" fill="#ffffff" stroke="#e4e4e7" stroke-width="2"/>
        <rect x="112" y="116" width="210" height="20" rx="10" fill="#18181b"/>
        <rect x="112" y="150" width="320" height="12" rx="6" fill="#a1a1aa"/>
        <rect x="112" y="218" width="286" height="416" rx="16" fill="#f4f4f5"/>
        <rect x="430" y="218" width="618" height="196" rx="16" fill="#18181b"/>
        <rect x="470" y="264" width="120" height="104" rx="12" fill="#3f3f46"/>
        <rect x="614" y="264" width="180" height="104" rx="12" fill="#52525b"/>
        <rect x="818" y="264" width="190" height="104" rx="12" fill="#27272a"/>
        <rect x="430" y="442" width="296" height="192" rx="16" fill="#f4f4f5"/>
        <rect x="752" y="442" width="296" height="192" rx="16" fill="#e4e4e7"/>
      </svg>`,
    ),
  },
];

function ensureRuntimeStyles(): void {
  if (typeof document === "undefined") return;
  if (document.querySelector(`style[${RUNTIME_STYLE_ATTR}]`)) return;
  const style = document.createElement("style");
  style.setAttribute(RUNTIME_STYLE_ATTR, "true");
  style.textContent = `
    .mova-lightbox-btn {
      transition: transform 160ms ${OPEN_EASE}, background-color 150ms ease, color 150ms ease, opacity 150ms ease, border-color 150ms ease;
    }
    .mova-lightbox-btn:hover:not(:disabled) {
      background-color: var(--mova-lb-hover, rgba(24, 24, 27, 0.07));
    }
    .mova-lightbox-btn:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 2px;
    }
    .mova-lightbox-btn:active:not(:disabled) {
      transform: scale(0.94);
    }
    .mova-lightbox-thumb {
      transition: transform 240ms ${OPEN_EASE}, filter 220ms ${OPEN_EASE}, opacity 200ms ease, box-shadow 220ms ease;
    }
    .mova-lightbox-thumb[data-mova-lightbox-state="active"] {
      transition: none;
    }
    .mova-lightbox-thumb:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 3px;
    }
    .mova-lightbox-thumb:hover[data-mova-lightbox-state="idle"] {
      transform: translateY(-1px) scale(1.012);
    }
    .mova-lightbox-nav:hover:not(:disabled) {
      transform: translateY(-50%) scale(1.06);
    }
    .mova-lightbox-nav:active:not(:disabled) {
      transform: translateY(-50%) scale(0.95);
    }
    .mova-lightbox-filmstrip::-webkit-scrollbar {
      display: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .mova-lightbox-btn,
      .mova-lightbox-thumb,
      .mova-lightbox-nav {
        transition-duration: 0.01ms !important;
      }
    }
  `;
  document.head.appendChild(style);
}

function usePrefersReducedMotion(override?: boolean): boolean {
  const [prefers, setPrefers] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefers(mq.matches);
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  return override ?? prefers;
}

function measureThumbRelative(
  triggerEl: HTMLElement | null,
  mode: ImageLightboxMode,
  stageEl: HTMLElement | null,
): BoxRect | null {
  if (!triggerEl || typeof window === "undefined") return null;
  const triggerRect = triggerEl.getBoundingClientRect();
  if (triggerRect.width <= 0 || triggerRect.height <= 0) return null;

  const computed = window.getComputedStyle(triggerEl);
  const parsedRadius = Number.parseFloat(computed.borderTopLeftRadius);
  const outerRadius = Number.isFinite(parsedRadius) ? parsedRadius : 10;
  const borderLeft = Number.parseFloat(computed.borderLeftWidth) || 0;
  const borderRight = Number.parseFloat(computed.borderRightWidth) || 0;
  const borderTop = Number.parseFloat(computed.borderTopWidth) || 0;
  const borderBottom = Number.parseFloat(computed.borderBottomWidth) || 0;

  // Align to the inner rendered image box (clipped inside trigger borders) so landing matches pixel-for-pixel.
  const innerLeft = triggerRect.left + borderLeft;
  const innerTop = triggerRect.top + borderTop;
  const innerRight = triggerRect.right - borderRight;
  const innerBottom = triggerRect.bottom - borderBottom;
  let left = innerLeft;
  let top = innerTop;
  let right = innerRight;
  let bottom = innerBottom;
  let radius = Math.max(0, outerRadius - Math.max(borderLeft, borderTop));

  const imgEl = triggerEl.tagName === "IMG" ? triggerEl : triggerEl.querySelector("img");
  if (imgEl && imgEl !== triggerEl) {
    const imgRect = imgEl.getBoundingClientRect();
    if (imgRect.width > 0 && imgRect.height > 0) {
      const clippedLeft = Math.max(innerLeft, imgRect.left);
      const clippedTop = Math.max(innerTop, imgRect.top);
      const clippedRight = Math.min(innerRight, imgRect.right);
      const clippedBottom = Math.min(innerBottom, imgRect.bottom);
      if (clippedRight > clippedLeft && clippedBottom > clippedTop) {
        left = clippedLeft;
        top = clippedTop;
        right = clippedRight;
        bottom = clippedBottom;
        const imgRadius = Number.parseFloat(window.getComputedStyle(imgEl).borderTopLeftRadius);
        if (Number.isFinite(imgRadius) && imgRadius > 0) {
          radius = imgRadius;
        }
      }
    }
  }

  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);

  if (mode === "scoped" && stageEl) {
    const stageRect = stageEl.getBoundingClientRect();
    const stageStyle = window.getComputedStyle(stageEl);
    const stageBorderLeft = Number.parseFloat(stageStyle.borderLeftWidth) || 0;
    const stageBorderTop = Number.parseFloat(stageStyle.borderTopWidth) || 0;
    return {
      left: left - (stageRect.left + stageBorderLeft),
      top: top - (stageRect.top + stageBorderTop),
      width,
      height,
      radius,
    };
  }

  return {
    left,
    top,
    width,
    height,
    radius,
  };
}

export function computeImageLightboxDestRect(
  stageW: number,
  stageH: number,
  natW: number,
  natH: number,
  options: {
    hasMultiple: boolean;
    showFilmstrip: boolean;
    compact: boolean;
  },
): DestRect {
  const safeNatW = Math.max(1, natW);
  const safeNatH = Math.max(1, natH);
  const isNarrow = stageW < 520;
  const padTop = options.compact ? 42 : 62;
  const padBottom = options.showFilmstrip && options.hasMultiple
    ? options.compact
      ? 56
      : 86
    : options.compact
      ? 22
      : 42;
  const padX = options.hasMultiple
    ? options.compact
      ? 46
      : isNarrow
        ? 52
        : 84
    : options.compact
      ? 18
      : isNarrow
        ? 20
        : 48;

  const availW = Math.max(80, stageW - padX * 2);
  const availH = Math.max(80, stageH - padTop - padBottom);
  const fitScale = Math.min(availW / safeNatW, availH / safeNatH);
  // Keep smaller pixel-art / icon images crisp at 100% natural scale while allowing larger images to fit cleanly.
  const effectiveScale = safeNatW < availW && safeNatH < availH ? Math.min(1, fitScale) : fitScale;
  const width = Math.max(48, Math.round(safeNatW * effectiveScale));
  const height = Math.max(48, Math.round(safeNatH * effectiveScale));

  return {
    left: Math.round(padX + (availW - width) / 2),
    top: Math.round(padTop + (availH - height) / 2),
    width,
    height,
  };
}

export function computeImageLightboxFlip(source: BoxRect, dest: DestRect): FlipState {
  const scale = Math.max(source.width / dest.width, source.height / dest.height);
  const safeScale = Number.isFinite(scale) && scale > 0.01 ? scale : 1;
  const deltaX = source.left + source.width / 2 - (dest.left + dest.width / 2);
  const deltaY = source.top + source.height / 2 - (dest.top + dest.height / 2);
  const insetX = Math.max(0, (dest.width - source.width / safeScale) / 2);
  const insetY = Math.max(0, (dest.height - source.height / safeScale) / 2);
  const radius = Math.min(Math.min(dest.width, dest.height) / 2, source.radius / safeScale);

  return { deltaX, deltaY, scale: safeScale, insetX, insetY, radius };
}

const computeDestRect = computeImageLightboxDestRect;
const computeFlipState = computeImageLightboxFlip;

function formatClipInset(insetY: number, insetX: number, radius: number): string {
  return `inset(${insetY.toFixed(2)}px ${insetX.toFixed(2)}px ${insetY.toFixed(2)}px ${insetX.toFixed(2)}px round ${radius.toFixed(2)}px)`;
}

function resolveDisplayName(item: ImageLightboxItem, index: number): string {
  return item.title || item.filename || item.alt || `Image ${index + 1}`;
}

function MinusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export function ImageLightboxTransition({
  items: itemsProp,
  activeIndex: controlledIndex,
  defaultActiveIndex = null,
  onActiveIndexChange,
  mode = IMAGE_LIGHTBOX_DEFAULTS.mode,
  theme = IMAGE_LIGHTBOX_DEFAULTS.theme,
  layout = IMAGE_LIGHTBOX_DEFAULTS.layout,
  switchTransition = IMAGE_LIGHTBOX_DEFAULTS.switchTransition,
  openDuration: openDurationProp = IMAGE_LIGHTBOX_DEFAULTS.openDuration,
  closeDuration: closeDurationProp = IMAGE_LIGHTBOX_DEFAULTS.closeDuration,
  switchDuration: switchDurationProp = IMAGE_LIGHTBOX_DEFAULTS.switchDuration,
  backdropBlur: backdropBlurProp = IMAGE_LIGHTBOX_DEFAULTS.backdropBlur,
  siblingBlur: siblingBlurProp = IMAGE_LIGHTBOX_DEFAULTS.siblingBlur,
  showFilmstrip = IMAGE_LIGHTBOX_DEFAULTS.showFilmstrip,
  showZoomControls = IMAGE_LIGHTBOX_DEFAULTS.showZoomControls,
  showDownload = IMAGE_LIGHTBOX_DEFAULTS.showDownload,
  loop = IMAGE_LIGHTBOX_DEFAULTS.loop,
  compact = false,
  reducedMotion: reducedMotionProp,
  onDownload,
  renderGallery,
  label = "Interactive image gallery",
  className,
  style,
}: ImageLightboxTransitionProps) {
  const items = itemsProp && itemsProp.length > 0 ? itemsProp : BUILTIN_SAMPLE_ITEMS;
  const openDuration = clamp(openDurationProp, 160, 900, IMAGE_LIGHTBOX_DEFAULTS.openDuration);
  const closeDuration = clamp(closeDurationProp, 120, 700, IMAGE_LIGHTBOX_DEFAULTS.closeDuration);
  const switchDuration = clamp(switchDurationProp, 120, 700, IMAGE_LIGHTBOX_DEFAULTS.switchDuration);
  const backdropBlur = clamp(backdropBlurProp, 0, 40, IMAGE_LIGHTBOX_DEFAULTS.backdropBlur);
  const siblingBlur = clamp(siblingBlurProp, 0, 20, IMAGE_LIGHTBOX_DEFAULTS.siblingBlur);
  const reducedMotion = usePrefersReducedMotion(reducedMotionProp);

  const isControlled = controlledIndex !== undefined;
  const [uncontrolledIndex, setUncontrolledIndex] = React.useState<number | null>(() => {
    if (typeof defaultActiveIndex === "number" && defaultActiveIndex >= 0 && defaultActiveIndex < items.length) {
      return defaultActiveIndex;
    }
    return null;
  });

  const targetIndex = isControlled
    ? controlledIndex !== null && controlledIndex >= 0 && controlledIndex < items.length
      ? controlledIndex
      : null
    : uncontrolledIndex;

  const [renderedIndex, setRenderedIndex] = React.useState<number | null>(targetIndex);
  const [phase, setPhase] = React.useState<OverlayPhase>(targetIndex !== null ? "open" : "closed");
  const [flipState, setFlipState] = React.useState<FlipState | null>(null);
  const [stageSize, setStageSize] = React.useState<{ width: number; height: number }>({
    width: compact ? 420 : 960,
    height: compact ? 280 : 640,
  });
  const [naturalSizes, setNaturalSizes] = React.useState<Record<string, { width: number; height: number }>>({});
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragDismissY, setDragDismissY] = React.useState(0);
  const [isDragging, setIsDragging] = React.useState(false);
  const [exitingSlide, setExitingSlide] = React.useState<ExitingSlide | null>(null);
  const [enteringState, setEnteringState] = React.useState<{ direction: 1 | -1; ready: boolean } | null>(null);
  const [statusMessage, setStatusMessage] = React.useState("");

  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const dialogRef = React.useRef<HTMLDivElement | null>(null);
  const triggerMapRef = React.useRef<Map<string, HTMLElement>>(new Map());
  const filmstripRefs = React.useRef<Map<string, HTMLButtonElement>>(new Map());
  const closeTimerRef = React.useRef<number | null>(null);
  const switchTimerRef = React.useRef<number | null>(null);
  const frameTimersRef = React.useRef<number[]>([]);
  const rafIdsRef = React.useRef<number[]>([]);
  const switchSeqRef = React.useRef(0);
  const closingTargetIdRef = React.useRef<string | null>(null);
  const handoffTriggeredRef = React.useRef(false);
  const pointerStateRef = React.useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
    mode: "pan" | "gesture" | null;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originPanX: 0,
    originPanY: 0,
    mode: null,
  });

  React.useEffect(() => {
    ensureRuntimeStyles();
  }, []);

  const clearScheduled = React.useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (switchTimerRef.current !== null) {
      window.clearTimeout(switchTimerRef.current);
      switchTimerRef.current = null;
    }
    for (const id of rafIdsRef.current) {
      window.cancelAnimationFrame(id);
    }
    rafIdsRef.current = [];
    for (const id of frameTimersRef.current) {
      window.clearTimeout(id);
    }
    frameTimersRef.current = [];
  }, []);

  /** Schedule a next-frame commit that stays snappy in foreground tabs and never stalls when rAF is throttled. */
  const scheduleNextFrame = React.useCallback((callback: () => void) => {
    if (typeof window === "undefined") {
      callback();
      return;
    }
    let fired = false;
    let rafId = 0;
    let timeoutId = 0;
    const run = () => {
      if (fired) return;
      fired = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      callback();
    };
    rafId = window.requestAnimationFrame(run);
    timeoutId = window.setTimeout(run, 20);
    rafIdsRef.current.push(rafId);
    frameTimersRef.current.push(timeoutId);
  }, []);

  React.useEffect(() => () => clearScheduled(), [clearScheduled]);

  const measureStage = React.useCallback((): { width: number; height: number } => {
    if (typeof window === "undefined") {
      return { width: compact ? 420 : 960, height: compact ? 280 : 640 };
    }
    if (mode === "scoped" && stageRef.current) {
      if (stageRef.current.clientWidth > 0 && stageRef.current.clientHeight > 0) {
        return { width: stageRef.current.clientWidth, height: stageRef.current.clientHeight };
      }
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return { width: rect.width, height: rect.height };
      }
    }
    return { width: window.innerWidth, height: window.innerHeight };
  }, [compact, mode]);

  const getItemDimensions = React.useCallback(
    (item: ImageLightboxItem): { width: number; height: number } => {
      const measured = naturalSizes[item.id];
      if (measured && measured.width > 0 && measured.height > 0) return measured;
      const triggerEl = triggerMapRef.current.get(item.id);
      const img = triggerEl?.querySelector("img");
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        return { width: img.naturalWidth, height: img.naturalHeight };
      }
      if (item.width && item.height) {
        return { width: item.width, height: item.height };
      }
      return { width: 1000, height: 750 };
    },
    [naturalSizes],
  );

  // Sync stage dimensions while open or closing (stable across phase transitions)
  const isStageActive = phase !== "closed";
  useIsomorphicLayoutEffect(() => {
    if (!isStageActive) return;
    const sync = () => setStageSize(measureStage());
    sync();

    if (typeof window === "undefined") return;
    if (mode === "viewport") {
      window.addEventListener("resize", sync);
      return () => window.removeEventListener("resize", sync);
    }
    if (stageRef.current && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(sync);
      observer.observe(stageRef.current);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [isStageActive, measureStage, mode]);

  // Lock body scroll once for the entire viewport overlay lifecycle without scrollbar layout shift
  const isScrollLocked = mode === "viewport" && phase !== "closed";
  React.useEffect(() => {
    if (!isScrollLocked || typeof document === "undefined") return;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      typeof window !== "undefined"
        ? Math.max(0, window.innerWidth - document.documentElement.clientWidth)
        : 0;
    if (scrollbarWidth > 0 && typeof window !== "undefined") {
      const currentPadding = Number.parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
    };
  }, [isScrollLocked]);

  const commitIndex = React.useCallback(
    (next: number | null) => {
      if (!isControlled) {
        setUncontrolledIndex(next);
      }
      onActiveIndexChange?.(next);
    },
    [isControlled, onActiveIndexChange],
  );

  const openAt = React.useCallback(
    (index: number, explicitTriggerEl?: HTMLElement | null) => {
      if (index < 0 || index >= items.length) return;
      clearScheduled();
      handoffTriggeredRef.current = false;
      closingTargetIdRef.current = null;
      const item = items[index];
      const nextStage = measureStage();
      setStageSize(nextStage);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setDragDismissY(0);
      setExitingSlide(null);
      setEnteringState(null);

      const dims = getItemDimensions(item);
      const dest = computeDestRect(nextStage.width, nextStage.height, dims.width, dims.height, {
        hasMultiple: items.length > 1,
        showFilmstrip,
        compact: mode === "scoped" && compact,
      });

      const triggerEl = explicitTriggerEl ?? triggerMapRef.current.get(item.id) ?? null;
      const sourceBox = measureThumbRelative(triggerEl, mode, stageRef.current);
      const computedFlip = sourceBox ? computeFlipState(sourceBox, dest) : null;

      setRenderedIndex(index);
      commitIndex(index);
      setStatusMessage(`Viewing ${resolveDisplayName(item, index)}, ${index + 1} of ${items.length}`);

      if (reducedMotion || !computedFlip) {
        setFlipState(null);
        setPhase("open");
        return;
      }

      setFlipState(computedFlip);
      setPhase("opening-init");
    },
    [clearScheduled, commitIndex, compact, getItemDimensions, items, measureStage, mode, reducedMotion, showFilmstrip],
  );

  // Commit opening-init frame geometry synchronously, then advance to open on the next frame (never stalls if rAF throttles).
  useIsomorphicLayoutEffect(() => {
    if (phase !== "opening-init") return;
    dialogRef.current?.getBoundingClientRect();
    scheduleNextFrame(() => {
      setPhase((curr) => (curr === "opening-init" ? "open" : curr));
    });
  }, [phase, scheduleNextFrame]);

  const finishClose = React.useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    const targetId = closingTargetIdRef.current;
    closingTargetIdRef.current = null;
    handoffTriggeredRef.current = false;
    setPhase("closed");
    setRenderedIndex(null);
    setFlipState(null);
    setStatusMessage("Closed image viewer");
    const targetTrigger = targetId ? triggerMapRef.current.get(targetId) : null;
    if (targetTrigger && typeof targetTrigger.focus === "function") {
      targetTrigger.focus({ preventScroll: true });
    }
  }, []);

  const beginCloseHandoff = React.useCallback(() => {
    if (handoffTriggeredRef.current) return;
    handoffTriggeredRef.current = true;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setPhase((curr) => (curr === "closing" ? "closing-handoff" : curr));
  }, []);

  // Reveal the underlying thumbnail for two animation frames beneath the landed hero
  // before unmounting the overlay so the compositor hands off with zero blank frame.
  useIsomorphicLayoutEffect(() => {
    if (phase !== "closing-handoff") return;
    scheduleNextFrame(() => {
      scheduleNextFrame(() => {
        finishClose();
      });
    });
  }, [finishClose, phase, scheduleNextFrame]);

  const closeLightbox = React.useCallback(() => {
    if (renderedIndex === null || phase === "closed" || phase === "closing" || phase === "closing-handoff") return;
    clearScheduled();
    handoffTriggeredRef.current = false;
    const currentItem = items[renderedIndex];
    closingTargetIdRef.current = currentItem?.id ?? null;
    const currentStage = measureStage();
    setStageSize(currentStage);
    setExitingSlide(null);
    setEnteringState(null);
    setDragDismissY(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });

    if (reducedMotion || !currentItem) {
      commitIndex(null);
      finishClose();
      return;
    }

    const dims = getItemDimensions(currentItem);
    const dest = computeDestRect(currentStage.width, currentStage.height, dims.width, dims.height, {
      hasMultiple: items.length > 1,
      showFilmstrip,
      compact: mode === "scoped" && compact,
    });
    const triggerEl = triggerMapRef.current.get(currentItem.id) ?? null;
    const sourceBox = measureThumbRelative(triggerEl, mode, stageRef.current);
    const computedFlip = sourceBox ? computeFlipState(sourceBox, dest) : null;

    setFlipState(computedFlip);
    setPhase("closing");
    commitIndex(null);

    if (computedFlip) {
      // Fallback timer in case transitionend does not fire (e.g. backgrounded tab or identical rect).
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        beginCloseHandoff();
      }, closeDuration + 40);
    } else {
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        finishClose();
      }, closeDuration + 24);
    }
  }, [beginCloseHandoff, clearScheduled, closeDuration, commitIndex, compact, finishClose, getItemDimensions, items, measureStage, mode, phase, reducedMotion, renderedIndex, showFilmstrip]);

  const switchTo = React.useCallback(
    (nextIndex: number, explicitDirection?: 1 | -1) => {
      if (items.length <= 1) return;
      let resolved = nextIndex;
      if (loop) {
        resolved = ((nextIndex % items.length) + items.length) % items.length;
      } else {
        resolved = Math.max(0, Math.min(items.length - 1, nextIndex));
      }
      if (renderedIndex === null || resolved === renderedIndex) return;

      const prevItem = items[renderedIndex];
      const nextItem = items[resolved];
      const direction: 1 | -1 = explicitDirection ?? (resolved > renderedIndex ? 1 : -1);

      if (switchTimerRef.current !== null) {
        window.clearTimeout(switchTimerRef.current);
        switchTimerRef.current = null;
      }

      const prevDims = getItemDimensions(prevItem);
      const prevRect = computeDestRect(stageSize.width, stageSize.height, prevDims.width, prevDims.height, {
        hasMultiple: items.length > 1,
        showFilmstrip,
        compact: mode === "scoped" && compact,
      });

      setZoom(1);
      setPan({ x: 0, y: 0 });
      setDragDismissY(0);
      setFlipState(null);
      setRenderedIndex(resolved);
      commitIndex(resolved);
      setStatusMessage(`Viewing ${resolveDisplayName(nextItem, resolved)}, ${resolved + 1} of ${items.length}`);

      if (reducedMotion) {
        setExitingSlide(null);
        setEnteringState(null);
        return;
      }

      const seq = ++switchSeqRef.current;
      setExitingSlide({ seq, item: prevItem, rect: prevRect, direction, active: false });
      setEnteringState({ direction, ready: false });

      switchTimerRef.current = window.setTimeout(() => {
        switchTimerRef.current = null;
        setExitingSlide((curr) => (curr && curr.seq === seq ? null : curr));
        setEnteringState(null);
      }, switchDuration + 60);
    },
    [commitIndex, compact, getItemDimensions, items, loop, mode, reducedMotion, renderedIndex, showFilmstrip, stageSize.height, stageSize.width, switchDuration],
  );

  // Commit initial slide-in / slide-out switch state synchronously, then start transition on next frame.
  useIsomorphicLayoutEffect(() => {
    if (!enteringState || enteringState.ready) return;
    const seq = switchSeqRef.current;
    dialogRef.current?.getBoundingClientRect();
    scheduleNextFrame(() => {
      setExitingSlide((curr) => (curr && curr.seq === seq ? { ...curr, active: true } : curr));
      setEnteringState((curr) => (curr ? { ...curr, ready: true } : curr));
    });
  }, [enteringState, scheduleNextFrame]);

  // Sync external controlled prop changes
  React.useEffect(() => {
    if (!isControlled) return;
    if (targetIndex === null) {
      if (phase === "open" || phase === "opening-init") {
        closeLightbox();
      }
      return;
    }
    if (phase === "closed") {
      openAt(targetIndex);
    } else if (renderedIndex !== null && targetIndex !== renderedIndex && phase === "open") {
      switchTo(targetIndex);
    }
  }, [closeLightbox, isControlled, openAt, phase, renderedIndex, switchTo, targetIndex]);

  // Focus dialog on open (viewport mode or when keyboard triggered)
  React.useEffect(() => {
    if (phase === "open" && dialogRef.current) {
      dialogRef.current.focus({ preventScroll: true });
    }
  }, [phase]);

  // Preload adjacent full-resolution images while open so switching has zero decode flash
  React.useEffect(() => {
    if (phase === "closed" || renderedIndex === null || typeof window === "undefined") return;
    const neighborIndices = [
      (renderedIndex + 1) % items.length,
      (renderedIndex - 1 + items.length) % items.length,
    ];
    for (const idx of neighborIndices) {
      const neighbor = items[idx];
      if (!neighbor || naturalSizes[neighbor.id]) continue;
      const img = new window.Image();
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          setNaturalSizes((prev) =>
            prev[neighbor.id]
              ? prev
              : { ...prev, [neighbor.id]: { width: img.naturalWidth, height: img.naturalHeight } },
          );
        }
      };
      img.src = neighbor.src;
    }
  }, [items, naturalSizes, phase, renderedIndex]);

  // Keep active filmstrip thumbnail scrolled into view
  React.useEffect(() => {
    if (renderedIndex === null || phase === "closed") return;
    const item = items[renderedIndex];
    const btn = item ? filmstripRefs.current.get(item.id) : null;
    if (btn && typeof btn.scrollIntoView === "function") {
      btn.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest", inline: "center" });
    }
  }, [items, phase, reducedMotion, renderedIndex]);

  const adjustZoom = React.useCallback((nextZoom: number) => {
    const clamped = Math.round(clamp(nextZoom, MIN_ZOOM, MAX_ZOOM, 1) * 100) / 100;
    setZoom(clamped);
    if (clamped <= 1) {
      setPan({ x: 0, y: 0 });
    }
    setStatusMessage(`Zoom ${Math.round(clamped * 100)}%`);
  }, []);

  // Keyboard navigation when lightbox is active
  React.useEffect(() => {
    if (phase === "closed" || phase === "closing" || phase === "closing-handoff" || typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (mode === "scoped" && stageRef.current && !stageRef.current.contains(document.activeElement)) {
        if (event.key !== "Escape") return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (renderedIndex !== null) switchTo(renderedIndex + 1, 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (renderedIndex !== null) switchTo(renderedIndex - 1, -1);
      } else if (event.key === "Home") {
        event.preventDefault();
        switchTo(0, -1);
      } else if (event.key === "End") {
        event.preventDefault();
        switchTo(items.length - 1, 1);
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        adjustZoom(zoom + ZOOM_STEP);
      } else if (event.key === "-") {
        event.preventDefault();
        adjustZoom(zoom - ZOOM_STEP);
      } else if (event.key === "0") {
        event.preventDefault();
        adjustZoom(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [adjustZoom, closeLightbox, items.length, mode, phase, renderedIndex, switchTo, zoom]);

  const handleImageLoad = React.useCallback((id: string, img: HTMLImageElement) => {
    if (img.naturalWidth <= 0 || img.naturalHeight <= 0) return;
    setNaturalSizes((prev) => {
      const existing = prev[id];
      if (existing && existing.width === img.naturalWidth && existing.height === img.naturalHeight) {
        return prev;
      }
      return { ...prev, [id]: { width: img.naturalWidth, height: img.naturalHeight } };
    });
  }, []);

  const handleDownload = React.useCallback(() => {
    if (renderedIndex === null) return;
    const item = items[renderedIndex];
    if (!item) return;
    if (onDownload) {
      onDownload(item, renderedIndex);
      return;
    }
    if (typeof document === "undefined") return;
    const anchor = document.createElement("a");
    anchor.href = item.downloadUrl || item.src;
    anchor.download = item.filename || item.title || `${item.id}.png`;
    anchor.rel = "noopener noreferrer";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }, [items, onDownload, renderedIndex]);

  const activeItem = renderedIndex !== null ? items[renderedIndex] ?? null : null;
  const activeDest = React.useMemo(() => {
    if (!activeItem) return null;
    const dims = getItemDimensions(activeItem);
    return computeDestRect(stageSize.width, stageSize.height, dims.width, dims.height, {
      hasMultiple: items.length > 1,
      showFilmstrip,
      compact: mode === "scoped" && compact,
    });
  }, [activeItem, compact, getItemDimensions, items.length, mode, showFilmstrip, stageSize.height, stageSize.width]);

  const isOverlayMounted = phase !== "closed" && activeItem !== null && activeDest !== null;
  const isSiblingBlurred = phase === "opening-init" || phase === "open";
  const isDark = theme === "dark";

  const getTriggerProps = React.useCallback(
    (item: ImageLightboxItem, index: number): ImageLightboxTriggerProps => {
      const isActiveItem = isOverlayMounted && renderedIndex === index;
      const isTriggerHidden = isActiveItem && phase !== "closing-handoff";
      const state: "idle" | "active" | "blurred" = isActiveItem
        ? "active"
        : isSiblingBlurred
          ? "blurred"
          : "idle";

      const triggerStyle: React.CSSProperties = {
        visibility: isTriggerHidden ? "hidden" : "visible",
        opacity: isActiveItem ? 1 : isSiblingBlurred ? 0.56 : 1,
        filter: !isActiveItem && isSiblingBlurred && !reducedMotion && siblingBlur > 0
          ? `blur(${siblingBlur}px)`
          : "blur(0px)",
        transform: isActiveItem
          ? "none"
          : !isActiveItem && isSiblingBlurred && !reducedMotion
            ? "scale(0.985)"
            : undefined,
        transition: isActiveItem ? "none" : undefined,
        pointerEvents: isActiveItem ? "none" : undefined,
      };

      return {
        ref: (node) => {
          if (node) {
            triggerMapRef.current.set(item.id, node);
          } else {
            triggerMapRef.current.delete(item.id);
          }
        },
        type: "button",
        onClick: (event) => {
          event.stopPropagation();
          openAt(index, event.currentTarget);
        },
        "aria-label": `Open ${resolveDisplayName(item, index)}`,
        "aria-haspopup": "dialog",
        "aria-expanded": isActiveItem,
        "data-mova-lightbox-trigger": item.id,
        "data-mova-lightbox-state": state,
        style: triggerStyle,
      };
    },
    [isOverlayMounted, isSiblingBlurred, openAt, phase, reducedMotion, renderedIndex, siblingBlur],
  );

  // Pointer pan (when zoomed) + horizontal swipe / vertical drag-dismiss (when zoom === 1)
  const handleStagePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || phase !== "open") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerStateRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originPanX: pan.x,
      originPanY: pan.y,
      mode: zoom > 1 ? "pan" : "gesture",
    };
    setIsDragging(true);
  };

  const handleStagePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerStateRef.current;
    if (!state.active || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (state.mode === "pan" && activeDest) {
      const maxX = Math.max(0, (activeDest.width * zoom - stageSize.width * 0.6) / 2 + 120);
      const maxY = Math.max(0, (activeDest.height * zoom - stageSize.height * 0.6) / 2 + 120);
      setPan({
        x: clamp(state.originPanX + dx, -maxX, maxX, 0),
        y: clamp(state.originPanY + dy, -maxY, maxY, 0),
      });
    } else if (state.mode === "gesture") {
      if (Math.abs(dy) > Math.abs(dx) * 1.15 && dy > 0) {
        setDragDismissY(Math.min(220, dy));
      } else {
        setDragDismissY(0);
      }
    }
  };

  const handleStagePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerStateRef.current;
    if (!state.active || state.pointerId !== event.pointerId) return;
    pointerStateRef.current.active = false;
    setIsDragging(false);

    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (state.mode === "gesture") {
      if (dy > 76 && Math.abs(dy) > Math.abs(dx)) {
        closeLightbox();
        return;
      }
      if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.2 && renderedIndex !== null && items.length > 1) {
        setDragDismissY(0);
        switchTo(dx < 0 ? renderedIndex + 1 : renderedIndex - 1, dx < 0 ? 1 : -1);
        return;
      }
      setDragDismissY(0);
    }
  };

  const handleImageDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (zoom > 1) {
      adjustZoom(1);
    } else {
      adjustZoom(2);
    }
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!showZoomControls || phase !== "open") return;
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const delta = event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
    adjustZoom(zoom + delta);
  };

  // Palette tokens matching Mova Light & Dark surfaces
  const palette = isDark
    ? {
        backdropBg: "rgba(14, 14, 16, 0.88)",
        ink: "#f4f4f5",
        muted: "rgba(244, 244, 245, 0.54)",
        chromeHover: "rgba(255, 255, 255, 0.10)",
        navBg: "rgba(28, 28, 32, 0.84)",
        navBorder: "rgba(255, 255, 255, 0.12)",
        navShadow: "0 4px 16px rgba(0, 0, 0, 0.36)",
        ring: "#f4f4f5",
        ringOffset: "#141416",
        cardSurface: "#17171a",
        cardBorder: "rgba(255, 255, 255, 0.10)",
        dropShadowSettled: "drop-shadow(0 22px 52px rgba(0, 0, 0, 0.54))",
        dropShadowRest: "drop-shadow(0 0px 0px rgba(0, 0, 0, 0))",
      }
    : {
        backdropBg: "rgba(248, 248, 250, 0.90)",
        ink: "#18181b",
        muted: "rgba(24, 24, 27, 0.52)",
        chromeHover: "rgba(24, 24, 27, 0.07)",
        navBg: "rgba(255, 255, 255, 0.90)",
        navBorder: "rgba(24, 24, 27, 0.08)",
        navShadow: "0 3px 12px rgba(15, 23, 42, 0.08)",
        ring: "#18181b",
        ringOffset: "#f8f8fa",
        cardSurface: "#ffffff",
        cardBorder: "rgba(24, 24, 27, 0.09)",
        dropShadowSettled: "drop-shadow(0 18px 42px rgba(15, 23, 42, 0.16))",
        dropShadowRest: "drop-shadow(0 0px 0px rgba(15, 23, 42, 0))",
      };

  // Compute hero transform + clip-path + transition for the active image
  const targetRadius = mode === "scoped" && compact ? 8 : 10;
  const dismissProgress = Math.min(1, dragDismissY / 200);
  const backdropOpacity = phase === "open" ? Math.max(0.22, 1 - dismissProgress * 0.72) : 0;
  const chromeOpacity = phase === "open" ? Math.max(0, 1 - dismissProgress * 1.8) : 0;

  const heroMotionStyle = React.useMemo((): React.CSSProperties => {
    if (!activeDest) return {};
    const settledClip = formatClipInset(0, 0, targetRadius);

    // Phase 1: Opening initial frame (exact thumbnail rect & crop)
    if (phase === "opening-init" && flipState) {
      return {
        transform: `translate3d(${flipState.deltaX.toFixed(2)}px, ${flipState.deltaY.toFixed(2)}px, 0) scale(${flipState.scale.toFixed(4)})`,
        clipPath: formatClipInset(flipState.insetY, flipState.insetX, flipState.radius),
        opacity: 1,
        transition: "none",
      };
    }

    // Phase 2: Closing flight back to current thumbnail rect & crop
    if (phase === "closing") {
      if (flipState) {
        return {
          transform: `translate3d(${flipState.deltaX.toFixed(2)}px, ${flipState.deltaY.toFixed(2)}px, 0) scale(${flipState.scale.toFixed(4)})`,
          clipPath: formatClipInset(flipState.insetY, flipState.insetX, flipState.radius),
          opacity: 1,
          transition: reducedMotion
            ? "none"
            : `transform ${closeDuration}ms ${CLOSE_EASE}, clip-path ${closeDuration}ms ${CLOSE_EASE}`,
        };
      }
      return {
        transform: "translate3d(0, 12px, 0) scale(0.94)",
        clipPath: settledClip,
        opacity: 0,
        transition: reducedMotion
          ? "none"
          : `transform ${closeDuration}ms ${CLOSE_EASE}, opacity ${closeDuration}ms ease`,
      };
    }

    // Phase 2b: Settled landing frame while the underlying thumbnail paints beneath the hero
    if (phase === "closing-handoff" && flipState) {
      return {
        transform: `translate3d(${flipState.deltaX.toFixed(2)}px, ${flipState.deltaY.toFixed(2)}px, 0) scale(${flipState.scale.toFixed(4)})`,
        clipPath: formatClipInset(flipState.insetY, flipState.insetX, flipState.radius),
        opacity: 1,
        transition: "none",
      };
    }

    // Phase 3: Incoming image switch frame 0 (before paint)
    if (enteringState && !enteringState.ready) {
      const dir = enteringState.direction;
      if (switchTransition === "cross-scale") {
        return {
          transform: "translate3d(0, 0, 0) scale(1.045)",
          clipPath: settledClip,
          filter: "blur(5px)",
          opacity: 0,
          transition: "none",
        };
      }
      if (switchTransition === "glide") {
        return {
          transform: `translate3d(${dir * 52}px, 0, 0) scale(1)`,
          clipPath: settledClip,
          opacity: 0,
          transition: "none",
        };
      }
      return {
        transform: `translate3d(${dir * 34}px, 0, 0) scale(0.965)`,
        clipPath: settledClip,
        filter: "blur(5px)",
        opacity: 0,
        transition: "none",
      };
    }

    // Phase 4: Settled open state (including zoom, pan, drag-dismiss, or post-switch arrival)
    const dragScale = 1 - dismissProgress * 0.1;
    const totalScale = zoom * dragScale;
    const isSwitchingIn = Boolean(enteringState?.ready);
    const activeDuration = isSwitchingIn ? switchDuration : openDuration;

    return {
      transform: `translate3d(${pan.x.toFixed(1)}px, ${(pan.y + dragDismissY).toFixed(1)}px, 0) scale(${totalScale.toFixed(4)})`,
      clipPath: settledClip,
      filter: "blur(0px)",
      opacity: 1,
      transition: isDragging || reducedMotion
        ? "none"
        : `transform ${activeDuration}ms ${OPEN_EASE}, clip-path ${openDuration}ms ${OPEN_EASE}, filter ${switchDuration}ms ${OPEN_EASE}, opacity ${Math.round(activeDuration * 0.72)}ms ease`,
    };
  }, [
    activeDest,
    closeDuration,
    dismissProgress,
    dragDismissY,
    enteringState,
    flipState,
    isDragging,
    openDuration,
    pan.x,
    pan.y,
    phase,
    reducedMotion,
    switchDuration,
    switchTransition,
    targetRadius,
    zoom,
  ]);

  const exitingMotionStyle = React.useMemo((): React.CSSProperties => {
    if (!exitingSlide) return {};
    const settledClip = formatClipInset(0, 0, targetRadius);
    if (!exitingSlide.active) {
      return {
        transform: "translate3d(0, 0, 0) scale(1)",
        clipPath: settledClip,
        filter: "blur(0px)",
        opacity: 1,
        transition: "none",
      };
    }
    const dir = exitingSlide.direction;
    if (switchTransition === "cross-scale") {
      return {
        transform: "translate3d(0, 0, 0) scale(0.94)",
        clipPath: settledClip,
        filter: "blur(5px)",
        opacity: 0,
        transition: `transform ${switchDuration}ms ${OPEN_EASE}, filter ${switchDuration}ms ${OPEN_EASE}, opacity ${Math.round(switchDuration * 0.85)}ms ease`,
      };
    }
    if (switchTransition === "glide") {
      return {
        transform: `translate3d(${-dir * 52}px, 0, 0) scale(1)`,
        clipPath: settledClip,
        opacity: 0,
        transition: `transform ${switchDuration}ms ${OPEN_EASE}, opacity ${Math.round(switchDuration * 0.8)}ms ease`,
      };
    }
    return {
      transform: `translate3d(${-dir * 34}px, 0, 0) scale(0.965)`,
      clipPath: settledClip,
      filter: "blur(5px)",
      opacity: 0,
      transition: `transform ${switchDuration}ms ${OPEN_EASE}, filter ${switchDuration}ms ${OPEN_EASE}, opacity ${Math.round(switchDuration * 0.85)}ms ease`,
    };
  }, [exitingSlide, switchDuration, switchTransition, targetRadius]);

  const isCompactOverlay = mode === "scoped" && compact;
  const isNarrowOverlay = !isCompactOverlay && stageSize.width < 520;
  const canGoPrev = items.length > 1 && (loop || (renderedIndex ?? 0) > 0);
  const canGoNext = items.length > 1 && (loop || (renderedIndex ?? 0) < items.length - 1);

  const overlayNode = isOverlayMounted && activeItem && activeDest ? (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal={mode === "viewport" ? "true" : undefined}
      aria-label={`Image viewer: ${resolveDisplayName(activeItem, renderedIndex ?? 0)}`}
      tabIndex={-1}
      data-mova-lightbox-overlay={mode}
      data-mova-lightbox-phase={phase}
      onWheel={handleWheel}
      style={{
        position: mode === "viewport" ? "fixed" : "absolute",
        inset: 0,
        zIndex: mode === "viewport" ? 2147483647 : 30,
        overflow: "hidden",
        outline: "none",
        color: palette.ink,
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        userSelect: "none",
        WebkitUserSelect: "none",
        borderRadius: mode === "scoped" ? "inherit" : undefined,
        pointerEvents: phase === "closing" || phase === "closing-handoff" ? "none" : "auto",
        ["--mova-lb-hover" as string]: palette.chromeHover,
      }}
    >
      {/* Progressive frosted-glass backdrop */}
      <div
        data-mova-lightbox-backdrop="true"
        onClick={() => closeLightbox()}
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: palette.backdropBg,
          backdropFilter: backdropBlur > 0 ? `blur(${backdropBlur}px) saturate(1.15)` : undefined,
          WebkitBackdropFilter: backdropBlur > 0 ? `blur(${backdropBlur}px) saturate(1.15)` : undefined,
          opacity: backdropOpacity,
          transition: isDragging || reducedMotion || phase === "closing-handoff"
            ? "none"
            : phase === "closing"
              ? `opacity ${Math.round(closeDuration * 0.82)}ms ${BACKDROP_CLOSE_EASE}`
              : `opacity ${openDuration}ms ${BACKDROP_OPEN_EASE}`,
        }}
      />

      {/* Outgoing image layer during image-to-image switching */}
      {exitingSlide && (
        <div
          key={`exit-${exitingSlide.seq}`}
          aria-hidden="true"
          style={{
            position: "absolute",
            left: exitingSlide.rect.left,
            top: exitingSlide.rect.top,
            width: exitingSlide.rect.width,
            height: exitingSlide.rect.height,
            pointerEvents: "none",
            filter: palette.dropShadowSettled,
            zIndex: 1,
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              overflow: "hidden",
              willChange: "transform, opacity, filter",
              ...exitingMotionStyle,
            }}
          >
            <img
              src={exitingSlide.item.src}
              alt=""
              draggable={false}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />
          </div>
        </div>
      )}

      {/* Active shared-element hero image */}
      <div
        style={{
          position: "absolute",
          left: activeDest.left,
          top: activeDest.top,
          width: activeDest.width,
          height: activeDest.height,
          zIndex: 2,
          pointerEvents: phase === "closing" || phase === "closing-handoff" ? "none" : "auto",
          filter: phase === "open" ? palette.dropShadowSettled : palette.dropShadowRest,
          transition: reducedMotion || phase === "closing-handoff"
            ? "none"
            : phase === "closing"
              ? `filter ${Math.round(closeDuration * 0.85)}ms ${CLOSE_EASE}`
              : `filter ${openDuration}ms ${OPEN_EASE}`,
        }}
      >
        <div
          key={activeItem.id}
          data-mova-lightbox-hero="true"
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          onDoubleClick={handleImageDoubleClick}
          onClick={(event) => event.stopPropagation()}
          onTransitionEnd={(event) => {
            if (
              phase === "closing" &&
              flipState &&
              event.target === event.currentTarget &&
              event.propertyName === "transform"
            ) {
              beginCloseHandoff();
            }
          }}
          style={{
            width: "100%",
            height: "100%",
            overflow: "hidden",
            cursor: zoom > 1 ? (isDragging ? "grabbing" : "grab") : "zoom-in",
            touchAction: "none",
            willChange: "transform, clip-path, opacity",
            ...heroMotionStyle,
          }}
        >
          <img
            src={activeItem.src}
            alt={activeItem.alt}
            draggable={false}
            onLoad={(event) => handleImageLoad(activeItem.id, event.currentTarget)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
        </div>
      </div>

      {/* Top minimal floating chrome */}
      <div
        onClick={(event) => event.stopPropagation()}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: isCompactOverlay ? 38 : 52,
          padding: isCompactOverlay ? "0 10px" : "0 18px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          zIndex: 4,
          background: zoom > 1 ? (isDark ? "rgba(14, 14, 16, 0.72)" : "rgba(248, 248, 250, 0.78)") : "transparent",
          backdropFilter: zoom > 1 ? "blur(14px)" : undefined,
          WebkitBackdropFilter: zoom > 1 ? "blur(14px)" : undefined,
          opacity: chromeOpacity,
          transform: phase === "open" ? "translate3d(0, 0, 0)" : "translate3d(0, -6px, 0)",
          transition: reducedMotion
            ? "none"
            : phase === "closing"
              ? "opacity 120ms ease, transform 120ms ease"
              : `opacity 220ms ease, transform 240ms ${OPEN_EASE}, background-color 180ms ease`,
          pointerEvents: phase === "open" ? "auto" : "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 }}>
          <span
            style={{
              fontSize: isCompactOverlay ? 11.5 : 13,
              fontWeight: 500,
              letterSpacing: "-0.01em",
              color: palette.ink,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {resolveDisplayName(activeItem, renderedIndex ?? 0)}
          </span>
          {items.length > 1 && (
            <span
              style={{
                fontSize: isCompactOverlay ? 11 : 12,
                color: palette.muted,
                fontVariantNumeric: "tabular-nums",
                flexShrink: 0,
              }}
            >
              {(renderedIndex ?? 0) + 1} of {items.length}
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: isCompactOverlay ? 2 : 4, flexShrink: 0 }}>
          {showZoomControls && !isCompactOverlay && (
            <>
              <button
                type="button"
                className="mova-lightbox-btn"
                aria-label="Zoom out"
                disabled={zoom <= MIN_ZOOM}
                onClick={() => adjustZoom(zoom - ZOOM_STEP)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: "none",
                  background: "transparent",
                  color: palette.ink,
                  opacity: zoom <= MIN_ZOOM ? 0.35 : 0.85,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: zoom <= MIN_ZOOM ? "default" : "pointer",
                }}
              >
                <MinusIcon />
              </button>
              <button
                type="button"
                className="mova-lightbox-btn"
                aria-label="Reset zoom to 100%"
                onClick={() => adjustZoom(1)}
                style={{
                  minWidth: 46,
                  height: 28,
                  padding: "0 6px",
                  borderRadius: 7,
                  border: "none",
                  background: zoom !== 1 ? palette.chromeHover : "transparent",
                  color: palette.ink,
                  fontSize: 12,
                  fontWeight: 500,
                  fontVariantNumeric: "tabular-nums",
                  cursor: "pointer",
                }}
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                className="mova-lightbox-btn"
                aria-label="Zoom in"
                disabled={zoom >= MAX_ZOOM}
                onClick={() => adjustZoom(zoom + ZOOM_STEP)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: "none",
                  background: "transparent",
                  color: palette.ink,
                  opacity: zoom >= MAX_ZOOM ? 0.35 : 0.85,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: zoom >= MAX_ZOOM ? "default" : "pointer",
                }}
              >
                <PlusIcon />
              </button>
            </>
          )}

          {showDownload && !isCompactOverlay && (
            <button
              type="button"
              className="mova-lightbox-btn"
              aria-label={`Download ${resolveDisplayName(activeItem, renderedIndex ?? 0)}`}
              onClick={handleDownload}
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                border: "none",
                background: "transparent",
                color: palette.ink,
                opacity: 0.85,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <DownloadIcon />
            </button>
          )}

          <button
            type="button"
            className="mova-lightbox-btn"
            aria-label="Close image viewer"
            onClick={() => closeLightbox()}
            style={{
              width: isCompactOverlay ? 26 : 30,
              height: isCompactOverlay ? 26 : 30,
              borderRadius: 8,
              border: "none",
              background: "transparent",
              color: palette.ink,
              opacity: 0.85,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      {/* Left / Right circular edge chevrons */}
      {items.length > 1 && (
        <>
          <button
            type="button"
            className="mova-lightbox-btn mova-lightbox-nav"
            aria-label="Previous image"
            disabled={!canGoPrev}
            onClick={(event) => {
              event.stopPropagation();
              if (renderedIndex !== null) switchTo(renderedIndex - 1, -1);
            }}
            style={{
              position: "absolute",
              left: isCompactOverlay ? 8 : isNarrowOverlay ? 10 : 18,
              top: "50%",
              transform: "translateY(-50%)",
              width: isCompactOverlay ? 28 : isNarrowOverlay ? 32 : 36,
              height: isCompactOverlay ? 28 : isNarrowOverlay ? 32 : 36,
              borderRadius: "9999px",
              border: `1px solid ${palette.navBorder}`,
              background: palette.navBg,
              boxShadow: palette.navShadow,
              color: palette.ink,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: canGoPrev ? "pointer" : "default",
              zIndex: 4,
              opacity: canGoPrev ? chromeOpacity : chromeOpacity * 0.35,
              transition: reducedMotion
                ? "none"
                : phase === "closing"
                  ? "opacity 120ms ease"
                  : `opacity 220ms ease, transform 180ms ${OPEN_EASE}`,
              pointerEvents: phase === "open" ? "auto" : "none",
            }}
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            className="mova-lightbox-btn mova-lightbox-nav"
            aria-label="Next image"
            disabled={!canGoNext}
            onClick={(event) => {
              event.stopPropagation();
              if (renderedIndex !== null) switchTo(renderedIndex + 1, 1);
            }}
            style={{
              position: "absolute",
              right: isCompactOverlay ? 8 : isNarrowOverlay ? 10 : 18,
              top: "50%",
              transform: "translateY(-50%)",
              width: isCompactOverlay ? 28 : isNarrowOverlay ? 32 : 36,
              height: isCompactOverlay ? 28 : isNarrowOverlay ? 32 : 36,
              borderRadius: "9999px",
              border: `1px solid ${palette.navBorder}`,
              background: palette.navBg,
              boxShadow: palette.navShadow,
              color: palette.ink,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: canGoNext ? "pointer" : "default",
              zIndex: 4,
              opacity: canGoNext ? chromeOpacity : chromeOpacity * 0.35,
              transition: reducedMotion
                ? "none"
                : phase === "closing"
                  ? "opacity 120ms ease"
                  : `opacity 220ms ease, transform 180ms ${OPEN_EASE}`,
              pointerEvents: phase === "open" ? "auto" : "none",
            }}
          >
            <ChevronRightIcon />
          </button>
        </>
      )}

      {/* Bottom centered thumbnail filmstrip dock */}
      {showFilmstrip && items.length > 1 && (
        <div
          onClick={(event) => event.stopPropagation()}
          className="mova-lightbox-filmstrip"
          role="tablist"
          aria-label="Gallery thumbnails"
          style={{
            position: "absolute",
            left: "50%",
            bottom: isCompactOverlay ? 8 : 18,
            transform: phase === "open" ? "translate3d(-50%, 0, 0)" : "translate3d(-50%, 10px, 0)",
            display: "flex",
            alignItems: "center",
            gap: isCompactOverlay ? 6 : 8,
            padding: zoom > 1 ? "6px 10px" : "4px 8px",
            borderRadius: zoom > 1 ? 12 : 0,
            background: zoom > 1 ? (isDark ? "rgba(14, 14, 16, 0.72)" : "rgba(248, 248, 250, 0.80)") : "transparent",
            backdropFilter: zoom > 1 ? "blur(14px)" : undefined,
            WebkitBackdropFilter: zoom > 1 ? "blur(14px)" : undefined,
            maxWidth: "calc(100% - 32px)",
            overflowX: "auto",
            zIndex: 4,
            opacity: chromeOpacity,
            transition: reducedMotion
              ? "none"
              : phase === "closing"
                ? "opacity 120ms ease, transform 120ms ease"
                : `opacity 240ms ease, transform 280ms ${OPEN_EASE}`,
            pointerEvents: phase === "open" ? "auto" : "none",
          }}
        >
          {items.map((item, idx) => {
            const isSelected = idx === renderedIndex;
            const thumbSize = isCompactOverlay ? 28 : 40;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  if (node) {
                    filmstripRefs.current.set(item.id, node);
                  } else {
                    filmstripRefs.current.delete(item.id);
                  }
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-label={`View ${resolveDisplayName(item, idx)}`}
                onClick={() => switchTo(idx)}
                className="mova-lightbox-btn"
                style={{
                  position: "relative",
                  width: thumbSize,
                  height: thumbSize,
                  padding: 0,
                  borderRadius: isCompactOverlay ? 6 : 7,
                  border: "none",
                  overflow: "hidden",
                  flexShrink: 0,
                  cursor: "pointer",
                  background: palette.cardSurface,
                  opacity: isSelected ? 1 : 0.56,
                  transform: isSelected ? "scale(1.08)" : "scale(0.95)",
                  boxShadow: isSelected
                    ? `0 0 0 1.5px ${palette.ringOffset}, 0 0 0 3px ${palette.ring}`
                    : `0 0 0 1px ${palette.cardBorder}`,
                }}
              >
                <img
                  src={item.thumbnailSrc || item.src}
                  alt=""
                  draggable={false}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Accessible status announcements */}
      <div
        role="status"
        aria-live="polite"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          clipPath: "inset(50%)",
          whiteSpace: "nowrap",
        }}
      >
        {statusMessage}
      </div>
    </div>
  ) : null;

  const canPortal = mode === "viewport" && typeof document !== "undefined" && Boolean(document.body);

  const renderDefaultGallery = () => {
    const isBento = layout === "bento" && items.length >= 3;
    const tileRadius = compact ? 8 : 10;

    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isBento ? "repeat(12, minmax(0, 1fr))" : `repeat(${Math.min(items.length, compact ? 2 : 3)}, minmax(0, 1fr))`,
          gap: compact ? 8 : 10,
          width: "100%",
        }}
      >
        {items.map((item, idx) => {
          const triggerProps = getTriggerProps(item, idx);
          let colSpan = "span 1";
          let heightPx = compact ? 92 : 148;

          if (isBento) {
            if (items.length === 3) {
              if (idx === 0) {
                colSpan = "span 7";
                heightPx = compact ? 88 : 146;
              } else if (idx === 1) {
                colSpan = "span 5";
                heightPx = compact ? 88 : 146;
              } else {
                colSpan = "span 12";
                heightPx = compact ? 104 : 168;
              }
            } else {
              // 4+ asymmetric masonry-like rows (7/5 then 5/7) so every thumbnail flies from a distinct corner & crop!
              const row = Math.floor(idx / 2);
              const isFirstInRow = idx % 2 === 0;
              const wideFirst = row % 2 === 0;
              const isWide = item.span === "wide" || (item.span !== "square" && (wideFirst ? isFirstInRow : !isFirstInRow));
              colSpan = isWide ? "span 7" : "span 5";
              heightPx = compact ? 92 : 146;
            }
          }

          return (
            <button
              key={item.id}
              {...triggerProps}
              className="mova-lightbox-thumb"
              style={{
                gridColumn: colSpan,
                position: "relative",
                width: "100%",
                height: heightPx,
                padding: 0,
                borderRadius: tileRadius,
                border: `1px solid ${palette.cardBorder}`,
                overflow: "hidden",
                background: palette.cardSurface,
                cursor: "zoom-in",
                display: "block",
                textAlign: "left",
                ...triggerProps.style,
              }}
            >
              <img
                src={item.thumbnailSrc || item.src}
                alt={item.alt}
                draggable={false}
                onLoad={(event) => handleImageLoad(item.id, event.currentTarget)}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div
      ref={stageRef}
      role="region"
      aria-label={label}
      data-mova-image-lightbox="true"
      data-mova-lightbox-mode={mode}
      data-mova-lightbox-theme={theme}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        borderRadius: compact ? 12 : 14,
        overflow: mode === "scoped" ? "hidden" : "visible",
        ...style,
      }}
    >
      {renderGallery
        ? renderGallery({
            items,
            activeIndex: renderedIndex,
            isOpen: isOverlayMounted,
            open: openAt,
            close: closeLightbox,
            getTriggerProps,
          })
        : renderDefaultGallery()}

      {overlayNode ? (canPortal ? createPortal(overlayNode, document.body) : overlayNode) : null}
    </div>
  );
}

export default ImageLightboxTransition;
