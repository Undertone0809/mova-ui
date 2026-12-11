"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export interface CheckboxListItem {
  id: string;
  label: string;
}

export interface CheckboxListProps {
  title?: string;
  items?: readonly CheckboxListItem[];
  defaultCheckedIds?: readonly string[];
  checkedIds?: readonly string[];
  onCheckedChange?: (checkedIds: string[]) => void;
  theme?: "light" | "dark";
  className?: string;
}

const DEFAULT_ITEMS: readonly CheckboxListItem[] = [
  { id: "palette", label: "Pick the colour palette" },
  { id: "onboarding", label: "Draft the onboarding flow" },
  { id: "springs", label: "Review spring timings" },
  { id: "build", label: "Send the build to Sara" },
];

const PALETTES = {
  dark: {
    cardBg: "#1b1b1e",
    cardBorder: "rgba(255, 255, 255, 0.08)",
    cardShadow: "0 14px 36px -14px rgba(0, 0, 0, 0.65)",
    title: "#f4f4f5",
    countStrong: "#f4f4f5",
    countMuted: "#9898a3",
    countDone: "#4ade80",
    rowHover: "rgba(255, 255, 255, 0.045)",
    rowText: "#e4e4e7",
    rowDoneText: "#94949f",
    strike: "#7c7c87",
    boxBg: "rgba(255, 255, 255, 0.09)",
    boxBorder: "rgba(255, 255, 255, 0.14)",
    boxCheckedBg: "#22c55e",
    boxCheckedBorder: "#22c55e",
    checkInk: "#071a0e",
    ring: "#4ade80",
  },
  light: {
    cardBg: "#ffffff",
    cardBorder: "rgba(15, 23, 42, 0.09)",
    cardShadow: "0 14px 34px -16px rgba(15, 23, 42, 0.14)",
    title: "#111827",
    countStrong: "#111827",
    countMuted: "#52525b",
    countDone: "#15803d",
    rowHover: "rgba(15, 23, 42, 0.04)",
    rowText: "#18181b",
    rowDoneText: "#52525b",
    strike: "#71717a",
    boxBg: "#f4f4f5",
    boxBorder: "rgba(15, 23, 42, 0.16)",
    boxCheckedBg: "#16a34a",
    boxCheckedBorder: "#16a34a",
    checkInk: "#ffffff",
    ring: "#16a34a",
  },
} as const;

const SR_ONLY: React.CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

function useStableReducedMotion(): boolean {
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted ? (prefersReduced ?? false) : false;
}

function AnimatedCount({
  value,
  direction,
  color,
  reduced,
}: {
  value: number;
  direction: number;
  color: string;
  reduced: boolean;
}) {
  return (
    <span
      style={{
        display: "inline-grid",
        overflow: "hidden",
        verticalAlign: "bottom",
        minWidth: "0.75em",
        textAlign: "right",
        fontVariantNumeric: "tabular-nums",
        fontWeight: 600,
        color,
      }}
    >
      <span style={SR_ONLY}>{value}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          aria-hidden="true"
          initial={reduced ? { opacity: 1 } : { y: direction >= 0 ? 10 : -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: direction >= 0 ? -10 : 10, opacity: 0 }}
          transition={
            reduced
              ? { duration: 0.01 }
              : { type: "spring", stiffness: 520, damping: 32, mass: 0.6 }
          }
          style={{ gridArea: "1 / 1" }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function CheckboxList({
  title = "Today",
  items = DEFAULT_ITEMS,
  defaultCheckedIds = [],
  checkedIds,
  onCheckedChange,
  theme = "dark",
  className,
}: CheckboxListProps) {
  const reduced = useStableReducedMotion();
  const headingId = useId();
  const isControlled = checkedIds !== undefined;
  const [internalChecked, setInternalChecked] = useState<string[]>(() => [...defaultCheckedIds]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const activeIds = isControlled ? [...checkedIds] : internalChecked;
  const activeSet = new Set(activeIds);
  const validCount = items.filter((item) => activeSet.has(item.id)).length;
  const allDone = items.length > 0 && validCount === items.length;

  const prevCountRef = useRef(validCount);
  const [countDirection, setCountDirection] = useState(1);

  useEffect(() => {
    if (prevCountRef.current !== validCount) {
      setCountDirection(validCount >= prevCountRef.current ? 1 : -1);
      prevCountRef.current = validCount;
    }
  }, [validCount]);

  const palette = PALETTES[theme];

  const toggleItem = (id: string) => {
    const next = activeSet.has(id)
      ? activeIds.filter((itemId) => itemId !== id)
      : [...activeIds, id];
    if (!isControlled) {
      setInternalChecked(next);
    }
    onCheckedChange?.(next);
  };

  return (
    <section
      aria-labelledby={headingId}
      className={className}
      style={{
        width: "100%",
        maxWidth: 328,
        borderRadius: 18,
        padding: "18px 16px 14px",
        background: palette.cardBg,
        border: `1px solid ${palette.cardBorder}`,
        boxShadow: palette.cardShadow,
        fontFamily:
          'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 12,
          padding: "0 6px 12px",
        }}
      >
        <h3
          id={headingId}
          style={{
            margin: 0,
            fontSize: 15,
            fontWeight: 600,
            letterSpacing: "-0.015em",
            color: palette.title,
          }}
        >
          {title}
        </h3>
        <span
          aria-live="polite"
          style={{
            fontSize: 12.5,
            color: allDone ? palette.countDone : palette.countMuted,
            transition: reduced ? "none" : "color 200ms ease",
            whiteSpace: "nowrap",
          }}
        >
          <AnimatedCount
            value={validCount}
            direction={countDirection}
            color={allDone ? palette.countDone : palette.countStrong}
            reduced={reduced}
          />{" "}
          of {items.length} done
        </span>
      </div>

      <ul
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        {items.map((item) => {
          const checked = activeSet.has(item.id);
          const isHovered = hoveredId === item.id;
          const isFocused = focusedId === item.id;

          return (
            <li key={item.id} style={{ margin: 0, padding: 0 }}>
              <motion.button
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggleItem(item.id)}
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                onFocus={() => setFocusedId(item.id)}
                onBlur={() => setFocusedId((prev) => (prev === item.id ? null : prev))}
                whileTap={reduced ? undefined : { scale: 0.985 }}
                transition={
                  reduced
                    ? { duration: 0.01 }
                    : { type: "spring", stiffness: 520, damping: 32 }
                }
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "9px 8px",
                  borderRadius: 11,
                  border: "none",
                  background: isHovered ? palette.rowHover : "transparent",
                  outline: isFocused ? `2px solid ${palette.ring}` : "none",
                  outlineOffset: -1,
                  cursor: "pointer",
                  textAlign: "left",
                  transition: reduced ? "none" : "background-color 150ms ease",
                }}
              >
                <motion.span
                  aria-hidden="true"
                  animate={
                    checked
                      ? {
                          scale: reduced ? 1 : [1, 0.88, 1.08, 1],
                          backgroundColor: palette.boxCheckedBg,
                          borderColor: palette.boxCheckedBorder,
                        }
                      : {
                          scale: 1,
                          backgroundColor: palette.boxBg,
                          borderColor: palette.boxBorder,
                        }
                  }
                  transition={
                    reduced
                      ? { duration: 0.01 }
                      : {
                          scale: { duration: 0.28, times: [0, 0.25, 0.65, 1] },
                          backgroundColor: { duration: 0.18 },
                          borderColor: { duration: 0.18 },
                        }
                  }
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderStyle: "solid",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    boxSizing: "border-box",
                  }}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                    style={{ display: "block", overflow: "visible" }}
                  >
                    <motion.path
                      d="M2.25 6.35L4.8 8.9L9.75 3.4"
                      stroke={palette.checkInk}
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={false}
                      animate={{
                        pathLength: checked ? 1 : 0,
                        opacity: checked ? 1 : 0,
                      }}
                      transition={
                        reduced
                          ? { duration: 0.01 }
                          : checked
                            ? {
                                pathLength: { duration: 0.22, delay: 0.04, ease: [0.22, 1, 0.36, 1] },
                                opacity: { duration: 0.1 },
                              }
                            : {
                                pathLength: { duration: 0.12 },
                                opacity: { duration: 0.1 },
                              }
                      }
                    />
                  </svg>
                </motion.span>

                <motion.span
                  animate={{
                    x: checked && !reduced ? 2 : 0,
                    color: checked ? palette.rowDoneText : palette.rowText,
                  }}
                  transition={
                    reduced
                      ? { duration: 0.01 }
                      : { type: "spring", stiffness: 460, damping: 34 }
                  }
                  style={{
                    position: "relative",
                    display: "inline-block",
                    fontSize: 14,
                    lineHeight: "20px",
                    fontWeight: 450,
                  }}
                >
                  {item.label}
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={{
                      scaleX: checked ? 1 : 0,
                      opacity: checked ? 0.9 : 0,
                    }}
                    transition={
                      reduced
                        ? { duration: 0.01 }
                        : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                    }
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: "52%",
                      height: 1.5,
                      borderRadius: 999,
                      background: palette.strike,
                      transformOrigin: "left center",
                      pointerEvents: "none",
                    }}
                  />
                </motion.span>
              </motion.button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
