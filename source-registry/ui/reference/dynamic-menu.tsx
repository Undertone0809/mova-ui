"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export interface DynamicMenuItem {
  id: string;
  label: string;
  badge?: string;
  href?: string;
}

export interface DynamicMenuProps {
  title?: string;
  items?: readonly DynamicMenuItem[];
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (item: DynamicMenuItem) => void;
  closeOnSelect?: boolean;
  theme?: "light" | "dark";
  className?: string;
}

const DEFAULT_ITEMS: readonly DynamicMenuItem[] = [
  { id: "work", label: "Work", badge: "12" },
  { id: "about", label: "About" },
  { id: "journal", label: "Journal", badge: "New" },
  { id: "contact", label: "Contact" },
];

const PALETTES = {
  dark: {
    surface: "#1c1c1f",
    border: "rgba(255, 255, 255, 0.09)",
    shadow: "0 18px 42px -16px rgba(0, 0, 0, 0.72)",
    title: "#e4e4e7",
    toggleInk: "#d4d4d8",
    toggleHoverBg: "rgba(255, 255, 255, 0.09)",
    itemInk: "#f4f4f5",
    itemHoverBg: "rgba(255, 255, 255, 0.065)",
    itemActiveBg: "rgba(255, 255, 255, 0.1)",
    badgeBg: "rgba(255, 255, 255, 0.09)",
    badgeInk: "#a1a1aa",
  },
  light: {
    surface: "#ffffff",
    border: "rgba(15, 23, 42, 0.09)",
    shadow: "0 18px 40px -18px rgba(15, 23, 42, 0.16)",
    title: "#18181b",
    toggleInk: "#27272a",
    toggleHoverBg: "rgba(15, 23, 42, 0.06)",
    itemInk: "#111827",
    itemHoverBg: "rgba(15, 23, 42, 0.05)",
    itemActiveBg: "rgba(15, 23, 42, 0.085)",
    badgeBg: "#f4f4f5",
    badgeInk: "#52525b",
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

export function DynamicMenu({
  title = "Studio",
  items = DEFAULT_ITEMS,
  defaultOpen = true,
  open,
  onOpenChange,
  onSelect,
  closeOnSelect = false,
  theme = "dark",
  className,
}: DynamicMenuProps) {
  const reduced = useStableReducedMotion();
  const menuId = useId();
  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toggleHover, setToggleHover] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);

  const isOpen = isControlled ? open : internalOpen;
  const palette = PALETTES[theme];

  const setOpenState = (next: boolean) => {
    if (!isControlled) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  const handleNavKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape" && isOpen) {
      event.stopPropagation();
      setOpenState(false);
      toggleBtnRef.current?.focus();
    }
  };

  const spring = reduced
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.85 };

  return (
    <motion.nav
      aria-label={`${title} navigation`}
      className={className}
      onKeyDown={handleNavKeyDown}
      initial={false}
      animate={{
        width: isOpen ? 276 : 156,
        borderRadius: isOpen ? 20 : 26,
      }}
      transition={spring}
      style={{
        maxWidth: "100%",
        background: palette.surface,
        border: `1px solid ${palette.border}`,
        boxShadow: palette.shadow,
        overflow: "hidden",
        fontFamily:
          'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: 50,
          padding: isOpen ? "0 12px 0 18px" : "0 10px 0 18px",
          transition: reduced ? "none" : "padding 200ms ease",
        }}
      >
        <button
          type="button"
          onClick={() => setOpenState(!isOpen)}
          style={{
            border: "none",
            background: "transparent",
            padding: 0,
            margin: 0,
            fontSize: 14.5,
            fontWeight: 600,
            letterSpacing: "-0.015em",
            color: palette.title,
            cursor: "pointer",
            textAlign: "left",
          }}
        >
          {title}
        </button>

        <motion.button
          ref={toggleBtnRef}
          type="button"
          aria-expanded={isOpen}
          aria-controls={menuId}
          aria-label={isOpen ? `Close ${title} menu` : `Open ${title} menu`}
          onClick={() => setOpenState(!isOpen)}
          onMouseEnter={() => setToggleHover(true)}
          onMouseLeave={() => setToggleHover(false)}
          whileTap={reduced ? undefined : { scale: 0.9 }}
          style={{
            width: 32,
            height: 32,
            borderRadius: 999,
            border: "none",
            background: toggleHover ? palette.toggleHoverBg : "transparent",
            color: palette.toggleInk,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            transition: reduced ? "none" : "background-color 140ms ease",
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <motion.line
              x1="3"
              x2="13"
              initial={false}
              animate={
                isOpen
                  ? { y1: 8, y2: 8, rotate: 45 }
                  : { y1: 5.5, y2: 5.5, rotate: 0 }
              }
              transition={spring}
              style={{ transformOrigin: "8px 8px" }}
            />
            <motion.line
              x1="3"
              x2="13"
              initial={false}
              animate={
                isOpen
                  ? { y1: 8, y2: 8, rotate: -45 }
                  : { y1: 10.5, y2: 10.5, rotate: 0 }
              }
              transition={spring}
              style={{ transformOrigin: "8px 8px" }}
            />
          </svg>
        </motion.button>
      </div>

      <AnimatePresence initial={false}>
        {isOpen ? (
          <motion.ul
            id={menuId}
            key="menu-list"
            initial={reduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={spring}
            onMouseLeave={() => setHoveredId(null)}
            style={{
              listStyle: "none",
              margin: 0,
              padding: "2px 10px 12px",
              display: "flex",
              flexDirection: "column",
              gap: 2,
              overflow: "hidden",
            }}
          >
            {items.map((item, idx) => {
              const isHighlighted = hoveredId === item.id;
              const isSelected = selectedId === item.id;

              const rowStyle: React.CSSProperties = {
                position: "relative",
                zIndex: 1,
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                padding: "10px 10px",
                borderRadius: 11,
                border: "none",
                background:
                  isSelected && !isHighlighted
                    ? palette.itemActiveBg
                    : "transparent",
                color: palette.itemInk,
                fontSize: 19,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                lineHeight: 1.2,
                cursor: "pointer",
                textAlign: "left",
                textDecoration: "none",
                boxSizing: "border-box",
              };

              const handleSelect = () => {
                setSelectedId(item.id);
                onSelect?.(item);
                if (closeOnSelect) {
                  setOpenState(false);
                  if (!item.href) {
                    window.requestAnimationFrame(() => {
                      toggleBtnRef.current?.focus();
                    });
                  }
                }
              };

              const innerContent = (
                <>
                  <motion.span
                    animate={{ x: isHighlighted && !reduced ? 3 : 0 }}
                    transition={spring}
                  >
                    {item.label}
                  </motion.span>
                  {item.badge ? (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        height: 22,
                        minWidth: 24,
                        padding: "0 8px",
                        borderRadius: 999,
                        background: palette.badgeBg,
                        color: palette.badgeInk,
                        fontSize: 11.5,
                        fontWeight: 550,
                        letterSpacing: "0",
                      }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </>
              );

              return (
                <motion.li
                  key={item.id}
                  initial={
                    reduced
                      ? { opacity: 1 }
                      : { opacity: 0, y: 8, filter: "blur(3px)" }
                  }
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  transition={
                    reduced
                      ? { duration: 0.01 }
                      : {
                          duration: 0.2,
                          delay: 0.04 + idx * 0.035,
                          ease: [0.22, 1, 0.36, 1],
                        }
                  }
                  style={{ position: "relative", margin: 0, padding: 0 }}
                >
                  {isHighlighted ? (
                    <motion.span
                      layoutId={`${menuId}-hover-pill`}
                      aria-hidden="true"
                      transition={spring}
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: 11,
                        background: palette.itemHoverBg,
                        pointerEvents: "none",
                      }}
                    />
                  ) : null}

                  {item.href ? (
                    <a
                      href={item.href}
                      aria-current={isSelected ? "page" : undefined}
                      onMouseEnter={() => setHoveredId(item.id)}
                      onFocus={() => setHoveredId(item.id)}
                      onBlur={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                      onClick={handleSelect}
                      style={rowStyle}
                    >
                      {innerContent}
                    </a>
                  ) : (
                    <button
                      type="button"
                      aria-current={isSelected ? "page" : undefined}
                      onMouseEnter={() => setHoveredId(item.id)}
                      onFocus={() => setHoveredId(item.id)}
                      onBlur={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                      onClick={handleSelect}
                      style={rowStyle}
                    >
                      {innerContent}
                    </button>
                  )}
                </motion.li>
              );
            })}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </motion.nav>
  );
}
