"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export interface PullToRefreshItem {
  id: string;
  title: string;
  preview: string;
  time: string;
  unread?: boolean;
  gradient?: string;
}

export interface PullToRefreshHandle {
  refresh: () => void;
  cancel: () => void;
}

export interface PullToRefreshProps {
  title?: string;
  initialItems?: readonly PullToRefreshItem[];
  onRefresh?: () => Promise<PullToRefreshItem | null | void> | PullToRefreshItem | null | void;
  refreshDuration?: number;
  threshold?: number;
  theme?: "light" | "dark";
  className?: string;
}

const DEFAULT_ITEMS: readonly PullToRefreshItem[] = [
  {
    id: "order",
    title: "New template order",
    preview: "Someone just bought the full kit",
    time: "2m",
    unread: true,
    gradient: "radial-gradient(circle at 30% 25%, #f9a8d4 0%, #ec4899 52%, #9333ea 100%)",
  },
  {
    id: "feedback",
    title: "Feedback on v2",
    preview: "The dock feels so good, can we ship?",
    time: "18m",
    unread: true,
    gradient: "radial-gradient(circle at 30% 25%, #93c5fd 0%, #3b82f6 52%, #4f46e5 100%)",
  },
  {
    id: "invoice",
    title: "Invoice paid",
    preview: "Payment received, thank you",
    time: "1h",
    unread: false,
    gradient: "radial-gradient(circle at 30% 25%, #bbf7d0 0%, #22c55e 52%, #0d9488 100%)",
  },
  {
    id: "digest",
    title: "Weekly digest",
    preview: "Your numbers for the week",
    time: "3h",
    unread: false,
    gradient: "radial-gradient(circle at 30% 25%, #fed7aa 0%, #fb7185 52%, #db2777 100%)",
  },
  {
    id: "payout",
    title: "Payout sent",
    preview: "Your monthly payout is on its way",
    time: "1d",
    unread: false,
    gradient: "radial-gradient(circle at 30% 25%, #fef08a 0%, #f59e0b 52%, #ea580c 100%)",
  },
];

const INCOMING_POOL: readonly Omit<PullToRefreshItem, "id">[] = [
  {
    title: "Shotreel render done",
    preview: "Your 4K export is ready to review",
    time: "now",
    unread: true,
    gradient: "radial-gradient(circle at 30% 25%, #fdba74 0%, #f43f5e 54%, #a855f7 100%)",
  },
  {
    title: "New review on Kalypso",
    preview: "Cleanest motion kit I bought this year",
    time: "now",
    unread: true,
    gradient: "radial-gradient(circle at 30% 25%, #a7f3d0 0%, #10b981 52%, #0284c7 100%)",
  },
  {
    title: "Cobalt in the top 10",
    preview: "Trending in templates this week",
    time: "now",
    unread: true,
    gradient: "radial-gradient(circle at 30% 25%, #c4b5fd 0%, #6366f1 52%, #2563eb 100%)",
  },
  {
    title: "Nova sold again",
    preview: "Two new orders since lunch",
    time: "now",
    unread: true,
    gradient: "radial-gradient(circle at 30% 25%, #fde68a 0%, #f97316 52%, #e11d48 100%)",
  },
];

const PALETTES = {
  dark: {
    cardBg: "#1b1b1e",
    cardBorder: "rgba(255, 255, 255, 0.08)",
    cardShadow: "0 18px 42px -18px rgba(0, 0, 0, 0.72)",
    headerBorder: "rgba(255, 255, 255, 0.06)",
    title: "#f4f4f5",
    status: "#8e8e98",
    statusError: "#fca5a5",
    rowTitle: "#f4f4f5",
    rowPreview: "#8e8e98",
    rowTime: "#7c7c87",
    rowHover: "rgba(255, 255, 255, 0.045)",
    unreadDot: "#f97316",
    spinnerTrack: "rgba(255, 255, 255, 0.14)",
    spinnerArc: "#f4f4f5",
    refreshBtnBg: "rgba(255, 255, 255, 0.07)",
    refreshBtnInk: "#a1a1aa",
    refreshBtnHoverInk: "#f4f4f5",
  },
  light: {
    cardBg: "#ffffff",
    cardBorder: "rgba(15, 23, 42, 0.09)",
    cardShadow: "0 18px 40px -20px rgba(15, 23, 42, 0.14)",
    headerBorder: "rgba(15, 23, 42, 0.07)",
    title: "#111827",
    status: "#52525b",
    statusError: "#dc2626",
    rowTitle: "#111827",
    rowPreview: "#52525b",
    rowTime: "#71717a",
    rowHover: "rgba(15, 23, 42, 0.04)",
    unreadDot: "#f97316",
    spinnerTrack: "rgba(15, 23, 42, 0.12)",
    spinnerArc: "#18181b",
    refreshBtnBg: "#f4f4f5",
    refreshBtnInk: "#52525b",
    refreshBtnHoverInk: "#111827",
  },
} as const;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function useStableReducedMotion(): boolean {
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted ? (prefersReduced ?? false) : false;
}

function reconcileIncoming(
  prev: readonly PullToRefreshItem[],
  incoming: PullToRefreshItem,
): PullToRefreshItem[] {
  const withoutDuplicate = prev.filter((item) => item.id !== incoming.id);
  return [incoming, ...withoutDuplicate.slice(0, 7)];
}

export const PullToRefresh = forwardRef<PullToRefreshHandle, PullToRefreshProps>(
  function PullToRefresh(
    {
      title = "Inbox",
      initialItems = DEFAULT_ITEMS,
      onRefresh,
      refreshDuration = 720,
      threshold = 56,
      theme = "dark",
      className,
    },
    ref,
  ) {
  const reduced = useStableReducedMotion();
  const safeThreshold = Math.max(24, threshold);
  const maxPull = Math.max(96, safeThreshold + 38);

  const [items, setItems] = useState<PullToRefreshItem[]>(() => [...initialItems]);
  const [pullY, setPullY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusLabel, setStatusLabel] = useState("Pull to refresh");
  const [statusError, setStatusError] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [btnHover, setBtnHover] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const capturedRef = useRef(false);
  const draggingRef = useRef(false);
  const refreshingRef = useRef(false);
  const activePullRef = useRef(0);
  const poolIndexRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const refreshSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useIsomorphicLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      refreshingRef.current = false;
      draggingRef.current = false;
      pointerIdRef.current = null;
      refreshSeqRef.current += 1;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // Prevent browser pull-to-refresh / overscroll takeover only when dragging down at top
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    let touchStartY = 0;
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 1) {
        touchStartY = event.touches[0].clientY;
      }
    };
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const dy = event.touches[0].clientY - touchStartY;
      if (el.scrollTop <= 0 && dy > 6) {
        event.preventDefault();
      }
    };
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  const palette = PALETTES[theme];
  const progress = Math.min(1, pullY / safeThreshold);
  const readyToRelease = pullY >= safeThreshold;

  const runRefresh = async () => {
    if (!mountedRef.current || refreshingRef.current) return;
    refreshingRef.current = true;
    const seq = ++refreshSeqRef.current;
    setRefreshing(true);
    setStatusError(false);
    setPullY(52);
    activePullRef.current = 52;
    setStatusLabel("Refreshing…");

    const startedAt = Date.now();
    let customItem: PullToRefreshItem | null | void = null;
    let failed = false;

    if (onRefresh) {
      try {
        customItem = await onRefresh();
      } catch {
        failed = true;
      }
    }

    if (!mountedRef.current || refreshSeqRef.current !== seq) return;

    const elapsed = Date.now() - startedAt;
    const wait = Math.max(0, (reduced ? 160 : refreshDuration) - elapsed);

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (!mountedRef.current || refreshSeqRef.current !== seq) return;

      if (failed) {
        refreshingRef.current = false;
        setRefreshing(false);
        setPullY(0);
        activePullRef.current = 0;
        setStatusError(true);
        setStatusLabel("Refresh failed");
        return;
      }

      if (onRefresh) {
        if (customItem) {
          setItems((prev) => reconcileIncoming(prev, customItem));
        }
      } else {
        const demoItem: PullToRefreshItem = {
          ...INCOMING_POOL[poolIndexRef.current % INCOMING_POOL.length],
          id: `incoming-${Date.now()}-${poolIndexRef.current}`,
        };
        poolIndexRef.current += 1;
        setItems((prev) => reconcileIncoming(prev, demoItem));
      }

      refreshingRef.current = false;
      setRefreshing(false);
      setPullY(0);
      activePullRef.current = 0;
      setStatusError(false);
      setStatusLabel("Updated just now");
    }, wait);
  };

  const cancelRefresh = () => {
    if (!refreshingRef.current && timerRef.current === null) return;
    refreshSeqRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    refreshingRef.current = false;
    setRefreshing(false);
    setPullY(0);
    activePullRef.current = 0;
    setStatusError(false);
    setStatusLabel("Pull to refresh");
  };

  const runRefreshRef = useRef(runRefresh);
  const cancelRefreshRef = useRef(cancelRefresh);
  useIsomorphicLayoutEffect(() => {
    runRefreshRef.current = runRefresh;
    cancelRefreshRef.current = cancelRefresh;
  });

  useImperativeHandle(
    ref,
    () => ({
      refresh: () => {
        if (
          !mountedRef.current ||
          refreshingRef.current ||
          draggingRef.current ||
          pointerIdRef.current !== null
        ) {
          return;
        }
        void runRefreshRef.current();
      },
      cancel: () => {
        cancelRefreshRef.current();
      },
    }),
    [],
  );

  const resetGesture = () => {
    draggingRef.current = false;
    setDragging(false);
    dragStartRef.current = null;
    pointerIdRef.current = null;
    capturedRef.current = false;
    activePullRef.current = 0;
    setPullY(0);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (refreshingRef.current || pointerIdRef.current !== null) return;
    if (!event.isPrimary) return;
    if (listRef.current && listRef.current.scrollTop > 0) return;

    dragStartRef.current = { x: event.clientX, y: event.clientY };
    pointerIdRef.current = event.pointerId;
    capturedRef.current = false;
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (
      refreshingRef.current ||
      dragStartRef.current === null ||
      event.pointerId !== pointerIdRef.current
    ) {
      return;
    }

    const dx = event.clientX - dragStartRef.current.x;
    const dy = event.clientY - dragStartRef.current.y;

    if (!capturedRef.current) {
      if (dy <= 6 || Math.abs(dy) < Math.abs(dx)) return;
      if (listRef.current && listRef.current.scrollTop > 0) {
        resetGesture();
        return;
      }
      capturedRef.current = true;
      draggingRef.current = true;
      setDragging(true);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic or detached pointer events may not support capture.
      }
    }

    if (dy <= 0) {
      activePullRef.current = 0;
      setPullY(0);
      return;
    }

    const damped = maxPull * (1 - Math.exp(-dy / (safeThreshold * 2.1)));
    activePullRef.current = damped;
    setPullY(damped);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerIdRef.current) return;
    const wasDragging = capturedRef.current;
    const finalPull = activePullRef.current;
    resetGesture();
    if (wasDragging && finalPull >= safeThreshold) {
      void runRefresh();
    }
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerIdRef.current) return;
    resetGesture();
  };

  const markRead = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item)),
    );
  };

  const headerStatus = refreshing
    ? "Refreshing…"
    : dragging && pullY > 6
      ? readyToRelease
        ? "Release to refresh"
        : "Pull to refresh"
      : statusLabel;

  const radius = 8.5;
  const circumference = 2 * Math.PI * radius;

  return (
    <section
      aria-label={`${title}, drag down to refresh`}
      className={className}
      style={{
        width: "100%",
        maxWidth: 320,
        height: 356,
        borderRadius: 20,
        background: palette.cardBg,
        border: `1px solid ${palette.cardBorder}`,
        boxShadow: palette.cardShadow,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        fontFamily:
          'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        boxSizing: "border-box",
        userSelect: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          padding: "14px 16px 11px",
          borderBottom: `1px solid ${palette.headerBorder}`,
          flexShrink: 0,
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: 15,
            fontWeight: 650,
            letterSpacing: "-0.015em",
            color: palette.title,
          }}
        >
          {title}
        </h3>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            aria-live="polite"
            style={{
              fontSize: 12,
              color: statusError && !refreshing && !dragging ? palette.statusError : palette.status,
              whiteSpace: "nowrap",
            }}
          >
            {headerStatus}
          </span>
          <button
            type="button"
            aria-label="Refresh inbox"
            disabled={refreshing}
            onClick={() => void runRefresh()}
            onMouseEnter={() => setBtnHover(true)}
            onMouseLeave={() => setBtnHover(false)}
            style={{
              width: 24,
              height: 24,
              borderRadius: 999,
              border: "none",
              background: palette.refreshBtnBg,
              color: btnHover ? palette.refreshBtnHoverInk : palette.refreshBtnInk,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: refreshing ? "default" : "pointer",
              transition: reduced ? "none" : "color 140ms ease",
            }}
          >
            <motion.svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={refreshing && !reduced ? { rotate: 360 } : { rotate: 0 }}
              transition={
                refreshing && !reduced
                  ? { repeat: Infinity, duration: 0.75, ease: "linear" }
                  : { duration: 0.2 }
              }
              aria-hidden="true"
            >
              <path d="M13.5 8a5.5 5.5 0 1 1-1.35-3.6" />
              <path d="M13.5 3v2.8h-2.8" />
            </motion.svg>
          </button>
        </div>
      </div>

      <div
        ref={listRef}
        role="region"
        aria-label="Messages, drag down to refresh"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handlePointerCancel}
        style={{
          position: "relative",
          flex: 1,
          overflowY: "auto",
          overflowX: "hidden",
          overscrollBehavior: "contain",
          scrollbarWidth: "none",
          cursor: dragging ? "grabbing" : "grab",
          touchAction: "pan-y",
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
            opacity: refreshing ? 1 : Math.min(1, progress * 1.15),
          }}
        >
          <motion.div
            animate={
              refreshing && !reduced
                ? { rotate: 360, scale: 1 }
                : { rotate: progress * 220, scale: readyToRelease ? 1.08 : 0.88 + progress * 0.14 }
            }
            transition={
              refreshing && !reduced
                ? { repeat: Infinity, duration: 0.75, ease: "linear" }
                : { duration: 0.08 }
            }
            style={{ width: 22, height: 22 }}
          >
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <circle
                cx="11"
                cy="11"
                r={radius}
                stroke={palette.spinnerTrack}
                strokeWidth="2"
              />
              <circle
                cx="11"
                cy="11"
                r={radius}
                stroke={palette.spinnerArc}
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={
                  refreshing
                    ? circumference * 0.28
                    : circumference * (1 - Math.max(0.08, progress * 0.78))
                }
                transform="rotate(-90 11 11)"
              />
            </svg>
          </motion.div>
        </div>

        <motion.ul
          animate={{ y: pullY }}
          transition={
            dragging
              ? { duration: 0 }
              : reduced
                ? { duration: 0.01 }
                : { type: "spring", stiffness: 420, damping: 32 }
          }
          style={{
            listStyle: "none",
            margin: 0,
            padding: "6px 8px 12px",
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const isHovered = hoveredId === item.id;
              return (
                <motion.li
                  key={item.id}
                  layout={!reduced}
                  initial={
                    reduced
                      ? { opacity: 1 }
                      : { opacity: 0, y: -14, scale: 0.96 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={
                    reduced
                      ? { duration: 0.01 }
                      : { type: "spring", stiffness: 440, damping: 32 }
                  }
                  style={{ margin: 0, padding: 0 }}
                >
                  <button
                    type="button"
                    aria-label={
                      item.unread
                        ? `${item.title}, unread. Mark as read`
                        : item.title
                    }
                    onMouseEnter={() => setHoveredId(item.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                    onClick={() => markRead(item.id)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 11,
                      padding: "9px 8px",
                      borderRadius: 12,
                      border: "none",
                      background: isHovered ? palette.rowHover : "transparent",
                      textAlign: "left",
                      cursor: "pointer",
                      transition: reduced ? "none" : "background-color 140ms ease",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 999,
                        flexShrink: 0,
                        background:
                          item.gradient ??
                          "radial-gradient(circle at 30% 25%, #93c5fd 0%, #3b82f6 52%, #4f46e5 100%)",
                        boxShadow: "inset 0 1px 1px rgba(255,255,255,0.4)",
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: palette.rowTitle,
                          lineHeight: 1.25,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: palette.rowPreview,
                          lineHeight: 1.3,
                          marginTop: 1,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {item.preview}
                      </div>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 11.5,
                          color: palette.rowTime,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {item.time}
                      </span>
                      <motion.span
                        aria-hidden="true"
                        animate={{
                          scale: item.unread ? 1 : 0,
                          opacity: item.unread ? 1 : 0,
                        }}
                        transition={{ duration: reduced ? 0.01 : 0.18 }}
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 999,
                          background: palette.unreadDot,
                        }}
                      />
                    </div>
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </motion.ul>
      </div>
    </section>
  );
  },
);

PullToRefresh.displayName = "PullToRefresh";
