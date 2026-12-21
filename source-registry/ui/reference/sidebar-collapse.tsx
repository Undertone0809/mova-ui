"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export type SidebarCollapseIconName =
  | "home"
  | "inbox"
  | "projects"
  | "calendar"
  | "settings";

export interface SidebarCollapseItem {
  id: string;
  label: string;
  icon?: SidebarCollapseIconName | ReactNode;
}

export interface SidebarCollapseProps {
  brandName?: string;
  items?: readonly SidebarCollapseItem[];
  defaultActiveId?: string;
  activeId?: string;
  onActiveChange?: (id: string) => void;
  defaultCollapsed?: boolean;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  theme?: "light" | "dark";
  className?: string;
}

const DEFAULT_ITEMS: readonly SidebarCollapseItem[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "inbox", label: "Inbox", icon: "inbox" },
  { id: "projects", label: "Projects", icon: "projects" },
  { id: "calendar", label: "Calendar", icon: "calendar" },
  { id: "settings", label: "Settings", icon: "settings" },
];

const PALETTES = {
  dark: {
    surface: "#1a1a1d",
    border: "rgba(255, 255, 255, 0.08)",
    shadow: "0 16px 38px -16px rgba(0, 0, 0, 0.72)",
    brandInk: "#f4f4f5",
    toggleBg: "rgba(255, 255, 255, 0.08)",
    toggleHoverBg: "rgba(255, 255, 255, 0.15)",
    toggleInk: "#d4d4d8",
    itemInk: "#a1a1aa",
    itemHoverInk: "#f4f4f5",
    itemActiveInk: "#ffffff",
    activePill: "rgba(255, 255, 255, 0.11)",
    tooltipBg: "#27272a",
    tooltipBorder: "rgba(255, 255, 255, 0.12)",
    tooltipInk: "#f4f4f5",
  },
  light: {
    surface: "#ffffff",
    border: "rgba(15, 23, 42, 0.09)",
    shadow: "0 16px 36px -18px rgba(15, 23, 42, 0.14)",
    brandInk: "#111827",
    toggleBg: "#f4f4f5",
    toggleHoverBg: "#e4e4e7",
    toggleInk: "#3f3f46",
    itemInk: "#52525b",
    itemHoverInk: "#18181b",
    itemActiveInk: "#111827",
    activePill: "#f1f5f9",
    tooltipBg: "#18181b",
    tooltipBorder: "rgba(255, 255, 255, 0.08)",
    tooltipInk: "#ffffff",
  },
} as const;

function useStableReducedMotion(): boolean {
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted ? (prefersReduced ?? false) : false;
}

function renderIcon(icon: SidebarCollapseItem["icon"], label: string): ReactNode {
  if (icon === undefined || icon === null) {
    const initial = label.trim().charAt(0).toUpperCase() || "•";
    return (
      <span
        aria-hidden="true"
        style={{
          fontSize: 12,
          fontWeight: 650,
          lineHeight: 1,
        }}
      >
        {initial}
      </span>
    );
  }
  if (typeof icon !== "string") return icon;
  const props = {
    width: 17,
    height: 17,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (icon) {
    case "home":
      return (
        <svg {...props}>
          <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
          <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      );
    case "inbox":
      return (
        <svg {...props}>
          <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
          <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
        </svg>
      );
    case "projects":
      return (
        <svg {...props}>
          <rect width="7" height="7" x="3" y="3" rx="1.5" />
          <rect width="7" height="7" x="14" y="3" rx="1.5" />
          <rect width="7" height="7" x="14" y="14" rx="1.5" />
          <rect width="7" height="7" x="3" y="14" rx="1.5" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...props}>
          <path d="M8 2v4M16 2v4" />
          <rect width="18" height="18" x="3" y="4" rx="2.5" />
          <path d="M3 10h18" />
        </svg>
      );
    case "settings":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.56 1.56M17.51 17.51l1.56 1.56M2 12h2.2M19.8 12H22M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56" />
        </svg>
      );
    default: {
      const initial = label.trim().charAt(0).toUpperCase() || "•";
      return (
        <span aria-hidden="true" style={{ fontSize: 12, fontWeight: 650, lineHeight: 1 }}>
          {initial}
        </span>
      );
    }
  }
}

export function SidebarCollapse({
  brandName = "Northwind",
  items = DEFAULT_ITEMS,
  defaultActiveId = "inbox",
  activeId,
  onActiveChange,
  defaultCollapsed = false,
  collapsed,
  onCollapsedChange,
  theme = "dark",
  className,
}: SidebarCollapseProps) {
  const reduced = useStableReducedMotion();
  const navId = useId();
  const isActiveControlled = activeId !== undefined;
  const isCollapsedControlled = collapsed !== undefined;

  const [internalActive, setInternalActive] = useState(defaultActiveId);
  const [internalCollapsed, setInternalCollapsed] = useState(defaultCollapsed);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [toggleHovered, setToggleHovered] = useState(false);

  const currentActive = isActiveControlled ? activeId : internalActive;
  const isCollapsed = isCollapsedControlled ? collapsed : internalCollapsed;
  const palette = PALETTES[theme];

  const selectItem = (id: string) => {
    if (!isActiveControlled) setInternalActive(id);
    onActiveChange?.(id);
  };

  const toggleCollapse = () => {
    const next = !isCollapsed;
    if (!isCollapsedControlled) setInternalCollapsed(next);
    onCollapsedChange?.(next);
  };

  const spring = reduced
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 420, damping: 34, mass: 0.85 };

  return (
    <motion.aside
      aria-label={`${brandName} sidebar`}
      className={className}
      initial={false}
      animate={{ width: isCollapsed ? 62 : 216 }}
      transition={spring}
      style={{
        position: "relative",
        borderRadius: 20,
        padding: 10,
        background: palette.surface,
        border: `1px solid ${palette.border}`,
        boxShadow: palette.shadow,
        fontFamily:
          'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          height: 36,
          marginBottom: 12,
          padding: "0 5px",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 40,
            top: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            overflow: "hidden",
            pointerEvents: isCollapsed ? "none" : "auto",
          }}
        >
          <motion.div
            aria-hidden={isCollapsed || undefined}
            initial={false}
            animate={{
              opacity: isCollapsed ? 0 : 1,
              x: isCollapsed && !reduced ? -4 : 0,
            }}
            transition={
              reduced
                ? { duration: 0.01 }
                : {
                    duration: isCollapsed ? 0.12 : 0.2,
                    delay: isCollapsed ? 0 : 0.05,
                  }
            }
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              paddingLeft: 4,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 26,
                height: 26,
                borderRadius: 9,
                flexShrink: 0,
                background:
                  "radial-gradient(circle at 30% 28%, #93c5fd 0%, #3b82f6 52%, #4f46e5 100%)",
                boxShadow: "inset 0 1px 1px rgba(255,255,255,0.45)",
              }}
            />
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "-0.015em",
                color: palette.brandInk,
              }}
            >
              {brandName}
            </span>
          </motion.div>
        </div>

        <motion.button
          type="button"
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={toggleCollapse}
          onMouseEnter={() => setToggleHovered(true)}
          onMouseLeave={() => setToggleHovered(false)}
          whileTap={reduced ? undefined : { scale: 0.9 }}
          transition={spring}
          style={{
            position: "relative",
            zIndex: 1,
            width: 30,
            height: 30,
            borderRadius: 999,
            border: "none",
            background: toggleHovered ? palette.toggleHoverBg : palette.toggleBg,
            color: palette.toggleInk,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0,
            transition: reduced ? "none" : "background-color 140ms ease",
          }}
        >
          <motion.svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={{ rotate: isCollapsed ? 180 : 0 }}
            transition={spring}
            aria-hidden="true"
          >
            <path d="M10 3.5L5.5 8L10 12.5" />
          </motion.svg>
        </motion.button>
      </div>

      <nav aria-label="Workspace sections">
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
            const isActive = currentActive === item.id;
            const isHovered = hoveredId === item.id;

            return (
              <li key={item.id} style={{ position: "relative", margin: 0, padding: 0 }}>
                {isActive ? (
                  <motion.span
                    layoutId={`${navId}-active-pill`}
                    aria-hidden="true"
                    transition={spring}
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: 11,
                      background: palette.activePill,
                      pointerEvents: "none",
                    }}
                  />
                ) : null}

                <button
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  aria-label={isCollapsed ? item.label : undefined}
                  onClick={() => selectItem(item.id)}
                  onMouseEnter={() => setHoveredId(item.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                  onFocus={() => setHoveredId(item.id)}
                  onBlur={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                  style={{
                    position: "relative",
                    zIndex: 1,
                    width: "100%",
                    height: 38,
                    padding: "0 11px",
                    borderRadius: 11,
                    border: "none",
                    background: "transparent",
                    color: isActive
                      ? palette.itemActiveInk
                      : isHovered
                        ? palette.itemHoverInk
                        : palette.itemInk,
                    display: "flex",
                    alignItems: "center",
                    gap: 11,
                    cursor: "pointer",
                    textAlign: "left",
                    overflow: "hidden",
                    transition: reduced ? "none" : "color 150ms ease",
                    boxSizing: "border-box",
                  }}
                >
                  <span
                    style={{
                      width: 18,
                      height: 18,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {renderIcon(item.icon, item.label)}
                  </span>

                  <motion.span
                    initial={false}
                    animate={{
                      opacity: isCollapsed ? 0 : 1,
                      x: isCollapsed && !reduced ? -6 : 0,
                    }}
                    transition={
                      reduced
                        ? { duration: 0.01 }
                        : { duration: isCollapsed ? 0.12 : 0.2, delay: isCollapsed ? 0 : 0.05 }
                    }
                    aria-hidden={isCollapsed || undefined}
                    style={{
                      fontSize: 13.5,
                      fontWeight: isActive ? 550 : 450,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.label}
                  </motion.span>
                </button>

                <AnimatePresence>
                  {isCollapsed && isHovered ? (
                    <motion.span
                      role="tooltip"
                      initial={reduced ? { opacity: 1 } : { opacity: 0, x: -4, scale: 0.96 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, x: -4, scale: 0.96 }}
                      transition={{ duration: reduced ? 0.01 : 0.14 }}
                      style={{
                        position: "absolute",
                        left: "calc(100% + 10px)",
                        top: "50%",
                        transform: "translateY(-50%)",
                        padding: "5px 9px",
                        borderRadius: 8,
                        background: palette.tooltipBg,
                        border: `1px solid ${palette.tooltipBorder}`,
                        color: palette.tooltipInk,
                        fontSize: 12,
                        fontWeight: 500,
                        whiteSpace: "nowrap",
                        pointerEvents: "none",
                        zIndex: 20,
                        boxShadow: "0 8px 20px -8px rgba(0,0,0,0.45)",
                      }}
                    >
                      {item.label}
                    </motion.span>
                  ) : null}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </nav>
    </motion.aside>
  );
}
