"use client";

import * as React from "react";
import { flushSync } from "react-dom";

export type ThemeRevealTheme = "light" | "dark";
export type ThemeRevealMode = "scoped" | "viewport";
export type ThemeRevealVariant =
  | "circle"
  | "square"
  | "triangle"
  | "diamond"
  | "hexagon"
  | "rectangle"
  | "star";

export interface ThemeRevealOrigin {
  x: number;
  y: number;
}

export interface ThemeRevealOptions {
  /** Reveal duration in milliseconds (default: 400, clamped 150–2000). */
  duration?: number;
  /** Geometric clip-path shape (default: "circle"). */
  variant?: ThemeRevealVariant;
  /** Expand from the viewport or stage center instead of the trigger button (default: false). */
  fromCenter?: boolean;
  /** CSS easing function (default: "linear" for "star", "ease-in-out" otherwise). */
  easing?: string;
  /** Explicit pixel origin relative to viewport (viewport mode) or stage (scoped mode). */
  origin?: ThemeRevealOrigin;
  /** Optional trigger element whose center supplies the reveal origin when fromCenter is false. */
  triggerElement?: HTMLElement | null;
  /** Override prefers-reduced-motion detection. */
  reducedMotion?: boolean;
  /** Called when a transition starts. */
  onStart?: (nextTheme: ThemeRevealTheme) => void;
  /** Called when a transition completes or settles. */
  onComplete?: (nextTheme: ThemeRevealTheme) => void;
}

export interface TriggerThemeRevealParams extends ThemeRevealOptions {
  /** Target theme for the transition. */
  nextTheme: ThemeRevealTheme;
  /** Synchronous or async callback that commits the new theme to React state and/or DOM. */
  applyTheme: (nextTheme: ThemeRevealTheme) => void | Promise<void>;
  /** Wrap applyTheme in react-dom flushSync for atomic View Transition snapshots (default: true). */
  useFlushSync?: boolean;
}

export interface ThemeRevealController {
  trigger: (
    nextTheme: ThemeRevealTheme,
    applyTheme: (nextTheme: ThemeRevealTheme) => void | Promise<void>,
    overrides?: ThemeRevealOptions,
  ) => Promise<void>;
  isTransitioning: boolean;
  cancel: () => void;
}

export interface ThemeRevealSurfaceRenderProps {
  theme: ThemeRevealTheme;
  toggle: (originOrEvent?: ThemeRevealOrigin | React.MouseEvent<HTMLElement>) => void;
  setTheme: (
    nextTheme: ThemeRevealTheme,
    originOrEvent?: ThemeRevealOrigin | React.MouseEvent<HTMLElement>,
  ) => void;
  isTransitioning: boolean;
  variant: ThemeRevealVariant;
}

export interface ThemeRevealToggleProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "children" | "onChange" | "onTransitionStart"
  > {
  /** Controlled theme value. Omit to manage state internally via defaultTheme. */
  theme?: ThemeRevealTheme;
  /** Initial theme when uncontrolled (default: "light"). */
  defaultTheme?: ThemeRevealTheme;
  /** Optional fixed target theme instead of toggling between light and dark. */
  targetTheme?: ThemeRevealTheme;
  /** Called with the next theme; in viewport mode, invoked synchronously inside the transition snapshot. */
  onThemeChange?: (nextTheme: ThemeRevealTheme) => void;
  /** Optional DOM mutation callback invoked alongside onThemeChange inside the transition snapshot. */
  applyTheme?: (nextTheme: ThemeRevealTheme) => void | Promise<void>;
  /** "viewport" triggers the full-viewport View Transition (default); "scoped" switches without mutating documentElement. */
  mode?: ThemeRevealMode;
  duration?: number;
  variant?: ThemeRevealVariant;
  fromCenter?: boolean;
  easing?: string;
  reducedMotion?: boolean;
  onTransitionStart?: (nextTheme: ThemeRevealTheme) => void;
  onTransitionComplete?: (nextTheme: ThemeRevealTheme) => void;
  /** Optional custom button content or render function. */
  children?:
    | React.ReactNode
    | ((state: { theme: ThemeRevealTheme; isTransitioning: boolean }) => React.ReactNode);
}

export interface ThemeRevealTransitionProps extends Omit<ThemeRevealOptions, "triggerElement"> {
  /** Controlled theme value. Changing this prop after mount automatically animates in scoped mode. */
  theme?: ThemeRevealTheme;
  /** Initial theme when uncontrolled (default: "light"). */
  defaultTheme?: ThemeRevealTheme;
  /** Called when the theme changes via user interaction inside the stage. */
  onThemeChange?: (nextTheme: ThemeRevealTheme) => void;
  /** "scoped" animates inside this container (default); "viewport" triggers full-viewport switching. */
  mode?: ThemeRevealMode;
  /** Compact layout suitable for component catalog cards. */
  compact?: boolean;
  /** Custom render function receiving { theme, toggle, setTheme, isTransitioning, variant }. */
  renderSurface?: (props: ThemeRevealSurfaceRenderProps) => React.ReactNode;
  /** Optional children or render function. */
  children?: React.ReactNode | ((props: ThemeRevealSurfaceRenderProps) => React.ReactNode);
  /** Accessible region label for the stage. */
  label?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const THEME_REVEAL_VARIANTS: readonly ThemeRevealVariant[] = [
  "circle",
  "square",
  "triangle",
  "diamond",
  "hexagon",
  "rectangle",
  "star",
] as const;

export const THEME_REVEAL_DEFAULTS = {
  duration: 400,
  variant: "circle" as ThemeRevealVariant,
  fromCenter: false,
  easing: "ease-in-out",
} as const;

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  updateCallbackDone?: Promise<void>;
  skipTransition?: () => void;
}

interface DocumentWithViewTransition {
  startViewTransition?: (updateCallback: () => void | Promise<void>) => ViewTransitionLike;
}

const RUNTIME_STYLE_ATTR = "data-mova-theme-reveal";
const ROOT_ACTIVE_ATTR = "data-mova-theme-reveal-active";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

function clamp(value: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function resolveVariant(variant: ThemeRevealVariant | undefined): ThemeRevealVariant {
  if (variant && THEME_REVEAL_VARIANTS.includes(variant)) return variant;
  return THEME_REVEAL_DEFAULTS.variant;
}

function resolveEasing(variant: ThemeRevealVariant, easing: string | undefined): string {
  if (easing && typeof easing === "string") {
    const trimmed = easing.trim();
    if (trimmed && !/[;{}<>]/.test(trimmed)) return trimmed;
  }
  // Linear avoids easing overshoot that fights 10-vertex star polygon interpolation near t -> 1.
  return variant === "star" ? "linear" : THEME_REVEAL_DEFAULTS.easing;
}

function prefersReducedMotion(override?: boolean): boolean {
  if (typeof override === "boolean") return override;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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

function polygonCollapsed(cx: number, cy: number, vertexCount: number): string {
  const pairs = Array.from({ length: vertexCount }, () => `${cx}px ${cy}px`).join(", ");
  return `polygon(${pairs})`;
}

/**
 * Compute start and end CSS clip-path strings for a geometric theme reveal.
 * Start and end shapes always share identical polygon vertex counts for smooth WAAPI interpolation.
 */
export function getThemeRevealClipPaths(
  variant: ThemeRevealVariant,
  cx: number,
  cy: number,
  maxRadius: number,
  viewportWidth: number,
  viewportHeight: number,
): [string, string] {
  const safeRadius = Math.max(1, maxRadius);
  switch (variant) {
    case "circle":
      return [
        `circle(0px at ${cx}px ${cy}px)`,
        `circle(${safeRadius}px at ${cx}px ${cy}px)`,
      ];
    case "square": {
      const halfW = Math.max(cx, viewportWidth - cx);
      const halfH = Math.max(cy, viewportHeight - cy);
      const halfSide = Math.max(halfW, halfH) * 1.05;
      const end = [
        `${cx - halfSide}px ${cy - halfSide}px`,
        `${cx + halfSide}px ${cy - halfSide}px`,
        `${cx + halfSide}px ${cy + halfSide}px`,
        `${cx - halfSide}px ${cy + halfSide}px`,
      ].join(", ");
      return [polygonCollapsed(cx, cy, 4), `polygon(${end})`];
    }
    case "triangle": {
      const scale = safeRadius * 2.2;
      const dx = (Math.sqrt(3) / 2) * scale;
      const verts = [
        `${cx}px ${cy - scale}px`,
        `${cx + dx}px ${cy + 0.5 * scale}px`,
        `${cx - dx}px ${cy + 0.5 * scale}px`,
      ].join(", ");
      return [polygonCollapsed(cx, cy, 3), `polygon(${verts})`];
    }
    case "diamond": {
      const radius = safeRadius * Math.SQRT2;
      const end = [
        `${cx}px ${cy - radius}px`,
        `${cx + radius}px ${cy}px`,
        `${cx}px ${cy + radius}px`,
        `${cx - radius}px ${cy}px`,
      ].join(", ");
      return [polygonCollapsed(cx, cy, 4), `polygon(${end})`];
    }
    case "hexagon": {
      const radius = safeRadius * Math.SQRT2;
      const verts: string[] = [];
      for (let i = 0; i < 6; i += 1) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 3;
        verts.push(`${cx + radius * Math.cos(angle)}px ${cy + radius * Math.sin(angle)}px`);
      }
      return [polygonCollapsed(cx, cy, 6), `polygon(${verts.join(", ")})`];
    }
    case "rectangle": {
      const halfW = Math.max(cx, viewportWidth - cx) + 2;
      const halfH = Math.max(cy, viewportHeight - cy) + 2;
      const end = [
        `${cx - halfW}px ${cy - halfH}px`,
        `${cx + halfW}px ${cy - halfH}px`,
        `${cx + halfW}px ${cy + halfH}px`,
        `${cx - halfW}px ${cy + halfH}px`,
      ].join(", ");
      return [polygonCollapsed(cx, cy, 4), `polygon(${end})`];
    }
    case "star": {
      const radius = safeRadius * Math.SQRT2 * 1.03;
      const innerRatio = 0.42;
      const starPolygon = (r: number) => {
        const verts: string[] = [];
        for (let i = 0; i < 5; i += 1) {
          const outerAngle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
          verts.push(`${cx + r * Math.cos(outerAngle)}px ${cy + r * Math.sin(outerAngle)}px`);
          const innerAngle = outerAngle + Math.PI / 5;
          verts.push(
            `${cx + r * innerRatio * Math.cos(innerAngle)}px ${cy + r * innerRatio * Math.sin(innerAngle)}px`,
          );
        }
        return `polygon(${verts.join(", ")})`;
      };
      const startRadius = Math.max(2, radius * 0.025);
      return [starPolygon(startRadius), starPolygon(radius)];
    }
    default:
      return [
        `circle(0px at ${cx}px ${cy}px)`,
        `circle(${safeRadius}px at ${cx}px ${cy}px)`,
      ];
  }
}

const VIEWPORT_RUNTIME_CSS = `
html[${ROOT_ACTIVE_ATTR}="true"]::view-transition-group(root) {
  animation-duration: var(--mova-tr-dur, 400ms);
}
html[${ROOT_ACTIVE_ATTR}="true"]::view-transition-old(root),
html[${ROOT_ACTIVE_ATTR}="true"]::view-transition-new(root) {
  animation: none;
  mix-blend-mode: normal;
}
html[${ROOT_ACTIVE_ATTR}="true"]::view-transition-new(root) {
  clip-path: var(--mova-tr-clip-from);
}
`;

interface ActiveViewportRun {
  id: number;
  transition: ViewTransitionLike | null;
  animation: Animation | null;
  cleanup: () => void;
}

let runCounter = 0;
let activeViewportRun: ActiveViewportRun | null = null;

function ensureViewportStyle(): void {
  if (typeof document === "undefined") return;
  const existing = document.head?.querySelector(`style[${RUNTIME_STYLE_ATTR}="true"]`);
  if (existing) return;
  const style = document.createElement("style");
  style.setAttribute(RUNTIME_STYLE_ATTR, "true");
  style.textContent = VIEWPORT_RUNTIME_CSS;
  document.head?.appendChild(style);
}

function clearRootTransitionVars(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.removeAttribute(ROOT_ACTIVE_ATTR);
  root.style.removeProperty("--mova-tr-dur");
  root.style.removeProperty("--mova-tr-clip-from");
}

export function cancelThemeRevealTransition(): void {
  if (!activeViewportRun) {
    clearRootTransitionVars();
    return;
  }
  const current = activeViewportRun;
  activeViewportRun = null;
  try {
    current.animation?.cancel?.();
  } catch {
    // Ignore cancelled WAAPI handles.
  }
  try {
    current.transition?.skipTransition?.();
  } catch {
    // Ignore completed View Transitions.
  }
  current.cleanup();
}

function resolveViewportOrigin(
  fromCenter: boolean,
  origin: ThemeRevealOrigin | undefined,
  triggerElement: HTMLElement | null | undefined,
  viewportWidth: number,
  viewportHeight: number,
): ThemeRevealOrigin {
  if (fromCenter) {
    return { x: viewportWidth / 2, y: viewportHeight / 2 };
  }
  if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y)) {
    return origin;
  }
  if (triggerElement && typeof triggerElement.getBoundingClientRect === "function") {
    const rect = triggerElement.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }
  return { x: viewportWidth / 2, y: viewportHeight / 2 };
}

/**
 * Trigger a full-viewport geometric clip-path theme reveal using the View Transitions API.
 * Gracefully commits immediately under prefers-reduced-motion or unsupported browsers.
 */
export function triggerThemeRevealTransition(
  params: TriggerThemeRevealParams,
): Promise<void> {
  return runThemeRevealTransition(params);
}

async function runThemeRevealTransition(
  params: TriggerThemeRevealParams,
): Promise<void> {
  const {
    nextTheme,
    applyTheme,
    useFlushSync = true,
    duration: rawDuration,
    variant: rawVariant,
    fromCenter = THEME_REVEAL_DEFAULTS.fromCenter,
    easing: rawEasing,
    origin,
    triggerElement,
    reducedMotion: reducedMotionOverride,
    onStart,
    onComplete,
  } = params;

  const duration = clamp(rawDuration, 150, 2000, THEME_REVEAL_DEFAULTS.duration);
  const variant = resolveVariant(rawVariant);
  const easing = resolveEasing(variant, rawEasing);

  cancelThemeRevealTransition();
  onStart?.(nextTheme);

  if (typeof document === "undefined" || typeof window === "undefined") {
    await applyTheme(nextTheme);
    onComplete?.(nextTheme);
    return;
  }

  const doc = document as Document & DocumentWithViewTransition;
  const reduced = prefersReducedMotion(reducedMotionOverride);
  if (reduced || typeof doc.startViewTransition !== "function") {
    await commitWithOptionalFlushSync(() => applyTheme(nextTheme), useFlushSync);
    onComplete?.(nextTheme);
    return;
  }

  ensureViewportStyle();

  const viewportWidth = window.visualViewport?.width ?? window.innerWidth ?? 1280;
  const viewportHeight = window.visualViewport?.height ?? window.innerHeight ?? 720;
  const { x, y } = resolveViewportOrigin(
    fromCenter,
    origin,
    triggerElement,
    viewportWidth,
    viewportHeight,
  );
  const maxRadius = Math.hypot(
    Math.max(x, viewportWidth - x),
    Math.max(y, viewportHeight - y),
  ) + 2;
  const clipPath = getThemeRevealClipPaths(
    variant,
    x,
    y,
    maxRadius,
    viewportWidth,
    viewportHeight,
  );

  const root = document.documentElement;
  root.setAttribute(ROOT_ACTIVE_ATTR, "true");
  root.style.setProperty("--mova-tr-dur", `${duration}ms`);
  // Pin the collapsed clip-path via CSS so Firefox does not paint the new theme unclipped
  // between the View Transition snapshot and the ready.then() WAAPI animation.
  root.style.setProperty("--mova-tr-clip-from", clipPath[0]);

  const runId = ++runCounter;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearRootTransitionVars();
    if (activeViewportRun?.id === runId) {
      activeViewportRun = null;
    }
  };

  let transition: ViewTransitionLike | null = null;
  try {
    transition = doc.startViewTransition(() =>
      commitWithOptionalFlushSync(() => applyTheme(nextTheme), useFlushSync),
    );
  } catch {
    cleanup();
    await commitWithOptionalFlushSync(() => applyTheme(nextTheme), useFlushSync);
    onComplete?.(nextTheme);
    return;
  }

  const record: ActiveViewportRun = {
    id: runId,
    transition,
    animation: null,
    cleanup,
  };
  activeViewportRun = record;

  try {
    if (transition?.ready && typeof transition.ready.then === "function") {
      await transition.ready;
      if (activeViewportRun?.id === runId && typeof root.animate === "function") {
        record.animation = root.animate(
          { clipPath },
          {
            duration,
            easing,
            fill: "forwards",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      }
    }
    if (transition?.finished && typeof transition.finished.then === "function") {
      await transition.finished;
    }
  } catch {
    // Ignore aborted or skipped transitions.
  } finally {
    cleanup();
    onComplete?.(nextTheme);
  }
}

export function useThemeRevealTransition(
  defaultOptions?: ThemeRevealOptions,
): ThemeRevealController {
  const [isTransitioning, setIsTransitioning] = React.useState(false);
  const optionsRef = React.useRef(defaultOptions);
  optionsRef.current = defaultOptions;
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const trigger = React.useCallback(
    async (
      nextTheme: ThemeRevealTheme,
      applyTheme: (nextTheme: ThemeRevealTheme) => void | Promise<void>,
      overrides?: ThemeRevealOptions,
    ) => {
      const merged = { ...optionsRef.current, ...overrides };
      if (mountedRef.current) setIsTransitioning(true);
      try {
        await triggerThemeRevealTransition({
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

  const cancel = React.useCallback(() => {
    cancelThemeRevealTransition();
    if (mountedRef.current) setIsTransitioning(false);
  }, []);

  return { trigger, isTransitioning, cancel };
}

function SunGlyph() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="mova-tr-glyph-sun"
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
  );
}

function MoonGlyph() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="mova-tr-glyph-moon"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

export const ThemeRevealToggle = React.forwardRef<HTMLButtonElement, ThemeRevealToggleProps>(
  function ThemeRevealToggle(
    {
      theme: controlledTheme,
      defaultTheme = "light",
      targetTheme,
      onThemeChange,
      applyTheme,
      mode = "viewport",
      duration,
      variant,
      fromCenter,
      easing,
      reducedMotion,
      onTransitionStart,
      onTransitionComplete,
      onClick,
      className = "",
      children,
      "aria-label": ariaLabel,
      ...rest
    },
    forwardedRef,
  ) {
    const [uncontrolledTheme, setUncontrolledTheme] = React.useState<ThemeRevealTheme>(defaultTheme);
    const activeTheme = controlledTheme ?? uncontrolledTheme;
    const isDark = activeTheme === "dark";
    const buttonRef = React.useRef<HTMLButtonElement | null>(null);

    const setRefs = React.useCallback(
      (node: HTMLButtonElement | null) => {
        buttonRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );

    const controller = useThemeRevealTransition({
      duration,
      variant,
      fromCenter,
      easing,
      reducedMotion,
      onStart: onTransitionStart,
      onComplete: onTransitionComplete,
    });

    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;

      const nextTheme: ThemeRevealTheme = targetTheme ?? (isDark ? "light" : "dark");
      if (nextTheme === activeTheme) return;

      const commit = async () => {
        if (controlledTheme === undefined) {
          setUncontrolledTheme(nextTheme);
          if (mode === "viewport" && !applyTheme && !onThemeChange && typeof document !== "undefined") {
            document.documentElement.classList.toggle("dark", nextTheme === "dark");
            document.documentElement.style.colorScheme = nextTheme;
          }
        }
        await applyTheme?.(nextTheme);
        onThemeChange?.(nextTheme);
      };

      if (mode === "viewport") {
        void controller.trigger(nextTheme, commit, {
          triggerElement: buttonRef.current,
        });
        return;
      }

      onTransitionStart?.(nextTheme);
      void Promise.resolve(commit()).finally(() => {
        onTransitionComplete?.(nextTheme);
      });
    };

    const label = ariaLabel ?? (isDark ? "Switch to light theme" : "Switch to dark theme");
    const content =
      typeof children === "function"
        ? children({ theme: activeTheme, isTransitioning: controller.isTransitioning })
        : children ?? (
            <span className="mova-tr-glyph" aria-hidden="true">
              <span
                style={{
                  opacity: isDark ? 1 : 0,
                  transform: isDark ? "scale(1) rotate(0deg)" : "scale(0.65) rotate(-60deg)",
                  display: "inline-flex",
                }}
              >
                <SunGlyph />
              </span>
              <span
                style={{
                  opacity: isDark ? 0 : 1,
                  transform: isDark ? "scale(0.65) rotate(60deg)" : "scale(1) rotate(0deg)",
                  display: "inline-flex",
                }}
              >
                <MoonGlyph />
              </span>
            </span>
          );

    return (
      <button
        {...rest}
        ref={setRefs}
        type="button"
        aria-label={label}
        aria-pressed={isDark}
        data-theme={activeTheme}
        data-variant={resolveVariant(variant)}
        data-transitioning={controller.isTransitioning ? "true" : "false"}
        onClick={handleClick}
        className={`mova-tr-toggle ${className}`.trim()}
      >
        <style>{TOGGLE_CSS}</style>
        {content}
      </button>
    );
  },
);

const VARIANT_LABELS: Record<ThemeRevealVariant, string> = {
  circle: "Circle",
  square: "Square",
  triangle: "Triangle",
  diamond: "Diamond",
  hexagon: "Hexagon",
  rectangle: "Rectangle",
  star: "Star",
};

function ScopedDefaultSurface({
  theme,
  variant,
  compact,
  interactive,
  isTransitioning,
  toggleRef,
  onToggle,
  onSelect,
}: {
  theme: ThemeRevealTheme;
  variant: ThemeRevealVariant;
  compact: boolean;
  interactive: boolean;
  isTransitioning: boolean;
  toggleRef?: React.Ref<HTMLButtonElement>;
  onToggle: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onSelect: (next: ThemeRevealTheme, event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const isDark = theme === "dark";

  return (
    <div
      className={`mova-tr-demo${compact ? " is-compact" : ""}`}
      data-theme={theme}
    >
      <div className="mova-tr-demo-topbar">
        <div className="mova-tr-demo-brand">
          <span className="mova-tr-demo-mark" aria-hidden="true" />
          <span className="mova-tr-demo-brand-name">Studio Canvas</span>
          {!compact && (
            <span className="mova-tr-demo-badge">{VARIANT_LABELS[variant]}</span>
          )}
        </div>

        <button
          ref={toggleRef}
          type="button"
          className="mova-tr-toggle mova-tr-demo-trigger"
          data-theme={theme}
          data-transitioning={isTransitioning ? "true" : "false"}
          tabIndex={interactive ? 0 : -1}
          disabled={!interactive}
          aria-label={isDark ? "Switch preview to light theme" : "Switch preview to dark theme"}
          aria-pressed={isDark}
          onClick={interactive ? onToggle : undefined}
        >
          <span className="mova-tr-glyph" aria-hidden="true">
            <span
              className="mova-tr-glyph-sun"
              style={{
                opacity: isDark ? 1 : 0,
                transform: isDark ? "scale(1) rotate(0deg)" : "scale(0.65) rotate(-60deg)",
                display: "inline-flex",
              }}
            >
              <SunGlyph />
            </span>
            <span
              className="mova-tr-glyph-moon"
              style={{
                opacity: isDark ? 0 : 1,
                transform: isDark ? "scale(0.65) rotate(60deg)" : "scale(1) rotate(0deg)",
                display: "inline-flex",
              }}
            >
              <MoonGlyph />
            </span>
          </span>
        </button>
      </div>

      <div className="mova-tr-demo-header">
        <div className="mova-tr-demo-heading">
          <h3 className="mova-tr-demo-title">Infinite Canvas</h3>
          {!compact && (
            <p className="mova-tr-demo-sub">
              Click the theme button to expand a {variant} reveal from the trigger.
            </p>
          )}
        </div>
        {!compact && (
          <div className="mova-tr-demo-segment" role="group" aria-label="Preview theme mode">
            {(["light", "dark"] as const).map((option) => {
              const active = theme === option;
              return (
                <button
                  key={option}
                  type="button"
                  className="mova-tr-demo-pill"
                  data-active={active ? "true" : "false"}
                  aria-pressed={active}
                  tabIndex={interactive ? 0 : -1}
                  disabled={!interactive}
                  onClick={interactive ? (event) => onSelect(option, event) : undefined}
                >
                  {option === "light" ? "Light" : "Dark"}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mova-tr-demo-grid">
        <div className="mova-tr-demo-card">
          <div className="mova-tr-demo-card-top">
            <span className="mova-tr-demo-check" aria-hidden="true" />
            <span className="mova-tr-demo-card-title">Storyboard</span>
          </div>
          <span className="mova-tr-demo-card-meta">
            {compact ? "24 nodes" : "24 nodes · 18 connections"}
          </span>
        </div>

        <div className="mova-tr-demo-card">
          <div className="mova-tr-demo-card-top">
            <span className="mova-tr-demo-check" aria-hidden="true" />
            <span className="mova-tr-demo-card-title">Motion Lab</span>
          </div>
          <span className="mova-tr-demo-card-meta">
            {compact ? "9 nodes" : "9 nodes · 6 connections"}
          </span>
        </div>
      </div>
    </div>
  );
}

interface ScopedRevealState {
  key: number;
  outgoingTheme: ThemeRevealTheme;
  origin: ThemeRevealOrigin | null;
}

function isOrigin(value: unknown): value is ThemeRevealOrigin {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    "x" in (value as Record<string, unknown>) &&
    "y" in (value as Record<string, unknown>) &&
    typeof (value as ThemeRevealOrigin).x === "number" &&
    typeof (value as ThemeRevealOrigin).y === "number"
  );
}

export function ThemeRevealTransition({
  theme: controlledTheme,
  defaultTheme = "light",
  onThemeChange,
  mode = "scoped",
  duration: rawDuration,
  variant: rawVariant,
  fromCenter = THEME_REVEAL_DEFAULTS.fromCenter,
  easing: rawEasing,
  origin: explicitOrigin,
  reducedMotion: reducedMotionOverride,
  compact = false,
  renderSurface,
  children,
  onStart,
  onComplete,
  label = "Theme reveal transition",
  className = "",
  style,
}: ThemeRevealTransitionProps) {
  const duration = clamp(rawDuration, 150, 2000, THEME_REVEAL_DEFAULTS.duration);
  const variant = resolveVariant(rawVariant);
  const easing = resolveEasing(variant, rawEasing);

  const [uncontrolledTheme, setUncontrolledTheme] = React.useState<ThemeRevealTheme>(defaultTheme);
  const activeTheme = controlledTheme ?? uncontrolledTheme;

  const [scopedReveal, setScopedReveal] = React.useState<ScopedRevealState | null>(null);
  const [announcement, setAnnouncement] = React.useState("");

  const stageRef = React.useRef<HTMLElement | null>(null);
  const incomingLayerRef = React.useRef<HTMLDivElement | null>(null);
  const defaultToggleRef = React.useRef<HTMLButtonElement | null>(null);
  const scopedAnimationRef = React.useRef<Animation | null>(null);
  const scopedTimerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scopedRunIdRef = React.useRef(0);
  const previousThemeRef = React.useRef<ThemeRevealTheme>(activeTheme);
  const pendingOriginRef = React.useRef<ThemeRevealOrigin | null>(null);

  const onStartRef = React.useRef(onStart);
  onStartRef.current = onStart;
  const onCompleteRef = React.useRef(onComplete);
  onCompleteRef.current = onComplete;

  const viewport = useThemeRevealTransition({
    duration,
    variant,
    fromCenter,
    easing,
    origin: explicitOrigin,
    reducedMotion: reducedMotionOverride,
    onStart,
    onComplete,
  });

  const clearScopedAnimation = React.useCallback(() => {
    if (scopedTimerRef.current !== undefined) {
      clearTimeout(scopedTimerRef.current);
      scopedTimerRef.current = undefined;
    }
    try {
      scopedAnimationRef.current?.cancel?.();
    } catch {
      // Ignore already finished animation.
    }
    scopedAnimationRef.current = null;
  }, []);

  React.useEffect(() => clearScopedAnimation, [clearScopedAnimation]);

  const measureRelativeOrigin = React.useCallback(
    (source?: ThemeRevealOrigin | React.MouseEvent<HTMLElement> | HTMLElement | null): ThemeRevealOrigin | null => {
      if (isOrigin(source)) return source;
      const stage = stageRef.current;
      if (!stage) return null;
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.width <= 0 || stageRect.height <= 0) return null;

      let targetEl: HTMLElement | null = null;
      if (source && typeof source === "object" && "currentTarget" in source) {
        targetEl = source.currentTarget;
      } else if (source && typeof (source as HTMLElement).getBoundingClientRect === "function") {
        targetEl = source as HTMLElement;
      } else {
        targetEl = defaultToggleRef.current;
      }

      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          return {
            x: rect.left - stageRect.left + rect.width / 2,
            y: rect.top - stageRect.top + rect.height / 2,
          };
        }
      }
      return { x: stageRect.width - 32, y: 28 };
    },
    [],
  );

  const startScopedReveal = React.useCallback(
    (fromTheme: ThemeRevealTheme, toTheme: ThemeRevealTheme, origin: ThemeRevealOrigin | null) => {
      clearScopedAnimation();
      const runId = ++scopedRunIdRef.current;
      setAnnouncement(toTheme === "dark" ? "Dark theme active" : "Light theme active");

      if (prefersReducedMotion(reducedMotionOverride)) {
        setScopedReveal(null);
        onStartRef.current?.(toTheme);
        onCompleteRef.current?.(toTheme);
        return;
      }

      onStartRef.current?.(toTheme);
      setScopedReveal({
        key: runId,
        outgoingTheme: fromTheme,
        origin,
      });
    },
    [clearScopedAnimation, reducedMotionOverride],
  );

  // Trigger scoped reveal automatically whenever controlled `theme` prop changes after mount.
  React.useEffect(() => {
    const prev = previousThemeRef.current;
    if (prev === activeTheme) return;
    previousThemeRef.current = activeTheme;
    const origin = pendingOriginRef.current ?? (fromCenter ? null : measureRelativeOrigin(defaultToggleRef.current));
    pendingOriginRef.current = null;
    if (mode === "scoped") {
      startScopedReveal(prev, activeTheme, origin);
    }
  }, [activeTheme, fromCenter, measureRelativeOrigin, mode, startScopedReveal]);

  // Run the geometric clip-path animation on the incoming scoped layer immediately after mount.
  useIsomorphicLayoutEffect(() => {
    if (!scopedReveal || mode !== "scoped") return;
    const runId = scopedReveal.key;
    const stage = stageRef.current;
    const layer = incomingLayerRef.current;

    const finish = () => {
      if (scopedRunIdRef.current !== runId) return;
      scopedTimerRef.current = undefined;
      scopedAnimationRef.current = null;
      if (layer) layer.style.clipPath = "";
      setScopedReveal(null);
      onCompleteRef.current?.(activeTheme);
    };

    if (!stage || !layer) {
      scopedTimerRef.current = setTimeout(finish, duration + 24);
      return;
    }

    const rect = stage.getBoundingClientRect();
    const width = Math.max(1, rect.width || stage.offsetWidth || 480);
    const height = Math.max(1, rect.height || stage.offsetHeight || 240);
    const resolvedOrigin = fromCenter
      ? { x: width / 2, y: height / 2 }
      : explicitOrigin ?? scopedReveal.origin ?? { x: width - 32, y: 28 };
    const cx = Math.min(width, Math.max(0, resolvedOrigin.x));
    const cy = Math.min(height, Math.max(0, resolvedOrigin.y));
    const maxRadius = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy)) + 2;
    const clipPath = getThemeRevealClipPaths(variant, cx, cy, maxRadius, width, height);

    if (typeof layer.animate === "function") {
      layer.style.clipPath = clipPath[0];
      const anim = layer.animate(
        { clipPath },
        {
          duration,
          easing,
          fill: "forwards",
        },
      );
      scopedAnimationRef.current = anim;
      anim.onfinish = finish;
      anim.oncancel = () => {
        if (scopedAnimationRef.current === anim) {
          scopedAnimationRef.current = null;
        }
      };
      // Safety net in case the browser suspends WAAPI callbacks in background tabs.
      scopedTimerRef.current = setTimeout(finish, duration + 120);
    } else {
      scopedTimerRef.current = setTimeout(finish, duration + 24);
    }

    return () => {
      clearScopedAnimation();
    };
  }, [activeTheme, clearScopedAnimation, duration, easing, explicitOrigin, fromCenter, mode, scopedReveal, variant]);

  const setTheme = React.useCallback(
    (
      nextTheme: ThemeRevealTheme,
      originOrEvent?: ThemeRevealOrigin | React.MouseEvent<HTMLElement>,
    ) => {
      if (nextTheme === activeTheme) return;

      if (mode === "viewport") {
        const triggerEl =
          originOrEvent && typeof originOrEvent === "object" && "currentTarget" in originOrEvent
            ? originOrEvent.currentTarget
            : defaultToggleRef.current;
        void viewport.trigger(
          nextTheme,
          () => {
            previousThemeRef.current = nextTheme;
            if (controlledTheme === undefined) {
              setUncontrolledTheme(nextTheme);
            }
            onThemeChange?.(nextTheme);
          },
          {
            origin: isOrigin(originOrEvent) ? originOrEvent : explicitOrigin,
            triggerElement: triggerEl,
          },
        );
        setAnnouncement(nextTheme === "dark" ? "Dark theme active" : "Light theme active");
        return;
      }

      const relOrigin = fromCenter ? null : measureRelativeOrigin(originOrEvent);
      if (controlledTheme === undefined) {
        const prev = activeTheme;
        previousThemeRef.current = nextTheme;
        setUncontrolledTheme(nextTheme);
        startScopedReveal(prev, nextTheme, relOrigin);
      } else {
        pendingOriginRef.current = relOrigin;
      }
      onThemeChange?.(nextTheme);
    },
    [
      activeTheme,
      controlledTheme,
      explicitOrigin,
      fromCenter,
      measureRelativeOrigin,
      mode,
      onThemeChange,
      startScopedReveal,
      viewport,
    ],
  );

  const toggle = React.useCallback(
    (originOrEvent?: ThemeRevealOrigin | React.MouseEvent<HTMLElement>) => {
      setTheme(activeTheme === "dark" ? "light" : "dark", originOrEvent);
    },
    [activeTheme, setTheme],
  );

  const isTransitioning = mode === "viewport" ? viewport.isTransitioning : scopedReveal !== null;
  const stageId = React.useId().replace(/:/g, "");

  const renderContent = (surfaceTheme: ThemeRevealTheme, interactive: boolean) => {
    const renderProps: ThemeRevealSurfaceRenderProps = {
      theme: surfaceTheme,
      toggle: interactive ? toggle : () => {},
      setTheme: interactive ? setTheme : () => {},
      isTransitioning,
      variant,
    };
    if (renderSurface) return renderSurface(renderProps);
    if (typeof children === "function") return children(renderProps);
    if (children !== undefined) return children;
    return (
      <ScopedDefaultSurface
        theme={surfaceTheme}
        variant={variant}
        compact={compact}
        interactive={interactive}
        isTransitioning={isTransitioning}
        toggleRef={interactive ? defaultToggleRef : undefined}
        onToggle={(event) => toggle(event)}
        onSelect={(next, event) => setTheme(next, event)}
      />
    );
  };

  const stageStyle = {
    "--mova-tr-dur": `${duration}ms`,
    "--mova-tr-ease": easing,
    ...style,
  } as React.CSSProperties;

  return (
    <section
      ref={stageRef}
      id={`mova-tr-${stageId}`}
      className={`mova-tr-stage${compact ? " is-compact" : ""} ${className}`.trim()}
      data-theme={activeTheme}
      data-mode={mode}
      data-variant={variant}
      data-from-center={fromCenter ? "true" : "false"}
      data-transitioning={isTransitioning ? "true" : "false"}
      aria-label={label}
      style={stageStyle}
    >
      <style>{TOGGLE_CSS + STAGE_CSS}</style>

      {mode === "scoped" && scopedReveal !== null ? (
        <>
          <div className="mova-tr-layer mova-tr-layer-old" aria-hidden="true">
            {renderContent(scopedReveal.outgoingTheme, false)}
          </div>
          <div
            key={`in-${scopedReveal.key}`}
            ref={incomingLayerRef}
            className="mova-tr-layer mova-tr-layer-new"
          >
            {renderContent(activeTheme, true)}
          </div>
        </>
      ) : (
        <div className="mova-tr-layer mova-tr-layer-idle">
          {renderContent(activeTheme, true)}
        </div>
      )}

      <span className="mova-tr-sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </section>
  );
}

const TOGGLE_CSS = `
:where(.mova-tr-toggle) {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border-radius: 9999px;
  border: 1px solid rgba(20, 20, 22, 0.12);
  background: rgba(255, 255, 255, 0.9);
  color: #161618;
  cursor: pointer;
  flex-shrink: 0;
  box-sizing: border-box;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease, transform 140ms ease;
}
:where(.mova-tr-toggle[data-theme="dark"]) {
  background: rgba(28, 28, 32, 0.92);
  border-color: rgba(255, 255, 255, 0.14);
  color: #f4f4f6;
}
:where(.mova-tr-toggle:hover) {
  border-color: rgba(128, 128, 138, 0.45);
}
:where(.mova-tr-toggle:active) {
  transform: scale(0.94);
}
:where(.mova-tr-toggle:focus-visible) {
  outline: 2px solid #5c90f7;
  outline-offset: 2px;
}
.mova-tr-glyph {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
}
.mova-tr-glyph > span {
  position: absolute;
  inset: 0;
  align-items: center;
  justify-content: center;
  transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
@media (prefers-reduced-motion: reduce) {
  :where(.mova-tr-toggle),
  .mova-tr-glyph > span {
    transition: none !important;
  }
}
`;

const STAGE_CSS = `
.mova-tr-stage {
  --mova-tr-radius: 16px;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  overflow: clip;
  clip-path: inset(0 round var(--mova-tr-radius, 16px));
  width: 100%;
  border-radius: var(--mova-tr-radius, 16px);
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
}
.mova-tr-stage * {
  box-sizing: border-box;
}
.mova-tr-layer-idle {
  position: relative;
  z-index: 1;
  border-radius: inherit;
}
.mova-tr-layer-old {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
  pointer-events: none;
  user-select: none;
}
.mova-tr-layer-new {
  position: relative;
  z-index: 2;
  border-radius: inherit;
  will-change: clip-path;
}

/* Studio Canvas preview surface inspired by crisp light/dark workspace contrast */
.mova-tr-demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 18px 20px 20px;
  min-height: 256px;
  background: #ffffff;
  color: #141416;
  border: 1px solid rgba(20, 20, 22, 0.08);
  border-radius: inherit;
}
.mova-tr-demo[data-theme="dark"] {
  background: #0b0b0d;
  color: #f4f4f6;
  border-color: rgba(255, 255, 255, 0.09);
}
.mova-tr-demo.is-compact {
  gap: 12px;
  padding: 14px;
  min-height: 176px;
}
.mova-tr-demo-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(20, 20, 22, 0.07);
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-topbar {
  border-bottom-color: rgba(255, 255, 255, 0.08);
}
.mova-tr-demo.is-compact .mova-tr-demo-topbar {
  padding-bottom: 10px;
}
.mova-tr-demo-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.mova-tr-demo-mark {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: #141416;
  flex-shrink: 0;
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-mark {
  background: #f4f4f6;
}
.mova-tr-demo-brand-name {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.mova-tr-demo-badge {
  font-size: 11px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 9999px;
  background: rgba(20, 20, 22, 0.06);
  color: rgba(20, 20, 22, 0.65);
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-badge {
  background: rgba(255, 255, 255, 0.08);
  color: rgba(244, 244, 246, 0.65);
}
.mova-tr-demo-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.mova-tr-demo-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.mova-tr-demo-title {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -0.02em;
}
.mova-tr-demo.is-compact .mova-tr-demo-title {
  font-size: 14px;
}
.mova-tr-demo-sub {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: rgba(20, 20, 22, 0.56);
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-sub {
  color: rgba(244, 244, 246, 0.56);
}
.mova-tr-demo-segment {
  display: inline-flex;
  padding: 2px;
  gap: 2px;
  border-radius: 8px;
  background: rgba(20, 20, 22, 0.06);
  flex-shrink: 0;
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-segment {
  background: rgba(255, 255, 255, 0.08);
}
.mova-tr-demo-pill {
  border: 0;
  margin: 0;
  padding: 4px 10px;
  border-radius: 6px;
  font: 500 12px/1.3 inherit;
  color: rgba(20, 20, 22, 0.62);
  background: transparent;
  cursor: pointer;
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-pill {
  color: rgba(244, 244, 246, 0.62);
}
.mova-tr-demo-pill[data-active="true"] {
  background: #ffffff;
  color: #141416;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-pill[data-active="true"] {
  background: #27272c;
  color: #f4f4f6;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
}
.mova-tr-demo-pill:focus-visible {
  outline: 2px solid #5c90f7;
  outline-offset: 1px;
}
.mova-tr-demo-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.mova-tr-demo-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px;
  border-radius: 12px;
  background: #efede7;
  border: 1px solid rgba(20, 20, 22, 0.06);
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-card {
  background: #17171a;
  border-color: rgba(255, 255, 255, 0.07);
}
.mova-tr-demo.is-compact .mova-tr-demo-card {
  padding: 10px 12px;
  gap: 4px;
}
.mova-tr-demo-card-top {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.mova-tr-demo-check {
  width: 11px;
  height: 11px;
  border-radius: 3px;
  border: 1.5px solid rgba(20, 20, 22, 0.32);
  flex-shrink: 0;
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-check {
  border-color: rgba(244, 244, 246, 0.32);
}
.mova-tr-demo-card-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mova-tr-demo.is-compact .mova-tr-demo-card-title {
  font-size: 12px;
}
.mova-tr-demo-card-meta {
  font-size: 11px;
  line-height: 1.35;
  color: rgba(20, 20, 22, 0.54);
}
.mova-tr-demo[data-theme="dark"] .mova-tr-demo-card-meta {
  color: rgba(244, 244, 246, 0.54);
}

.mova-tr-sr-only {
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
`;

export default ThemeRevealTransition;
