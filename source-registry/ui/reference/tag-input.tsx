"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export interface TagInputProps {
  label?: string;
  placeholder?: string;
  helperText?: string;
  defaultTags?: readonly string[];
  tags?: readonly string[];
  onTagsChange?: (tags: string[]) => void;
  maxTags?: number;
  theme?: "light" | "dark";
  className?: string;
}

const DEFAULT_TAGS = ["Type", "Color", "Springs", "Prototyping"] as const;

const PALETTES = {
  dark: {
    label: "#9c9ca7",
    boxBg: "#1e1e21",
    boxBorder: "rgba(255, 255, 255, 0.1)",
    boxFocusBorder: "rgba(255, 255, 255, 0.26)",
    boxRing: "rgba(255, 255, 255, 0.12)",
    chipBg: "#2c2c31",
    chipBorder: "rgba(255, 255, 255, 0.08)",
    chipInk: "#f4f4f5",
    chipDuplicateBorder: "rgba(248, 113, 113, 0.55)",
    closeInk: "#9c9ca7",
    closeHoverBg: "rgba(255, 255, 255, 0.12)",
    closeHoverInk: "#ffffff",
    inputInk: "#f4f4f5",
    helper: "#8e8e98",
    helperAlert: "#fca5a5",
  },
  light: {
    label: "#52525b",
    boxBg: "#ffffff",
    boxBorder: "rgba(15, 23, 42, 0.12)",
    boxFocusBorder: "rgba(15, 23, 42, 0.34)",
    boxRing: "rgba(15, 23, 42, 0.09)",
    chipBg: "#f3f4f6",
    chipBorder: "rgba(15, 23, 42, 0.08)",
    chipInk: "#111827",
    chipDuplicateBorder: "rgba(220, 38, 38, 0.5)",
    closeInk: "#71717a",
    closeHoverBg: "rgba(15, 23, 42, 0.08)",
    closeHoverInk: "#111827",
    inputInk: "#111827",
    helper: "#52525b",
    helperAlert: "#dc2626",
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

function normalizeInitialTags(seed: readonly string[], maxTags: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const cap = Math.max(0, maxTags);
  for (const raw of seed) {
    const cleaned = raw.trim().replace(/\s+/g, " ");
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= cap) break;
  }
  return out;
}

export function TagInput({
  label = "Skills",
  placeholder = "Add a skill",
  helperText = "Press Enter to add",
  defaultTags = DEFAULT_TAGS,
  tags,
  onTagsChange,
  maxTags = 12,
  theme = "dark",
  className,
}: TagInputProps) {
  const reduced = useStableReducedMotion();
  const inputId = useId();
  const helperId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const dupTimerRef = useRef<number | null>(null);
  const isControlled = tags !== undefined;

  const [internalTags, setInternalTags] = useState<string[]>(() =>
    normalizeInitialTags(defaultTags, maxTags),
  );
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [duplicateTag, setDuplicateTag] = useState<string | null>(null);
  const [hoveredClose, setHoveredClose] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (dupTimerRef.current !== null) {
        window.clearTimeout(dupTimerRef.current);
      }
    };
  }, []);

  const activeTags = isControlled ? [...tags] : internalTags;
  const palette = PALETTES[theme];

  const commitTags = (next: string[]) => {
    if (!isControlled) {
      setInternalTags(next);
    }
    onTagsChange?.(next);
  };

  const triggerDuplicateNotice = (existing: string, message: string) => {
    if (dupTimerRef.current !== null) {
      window.clearTimeout(dupTimerRef.current);
    }
    setDuplicateTag(existing);
    setFeedback(message);
    dupTimerRef.current = window.setTimeout(() => {
      dupTimerRef.current = null;
      setDuplicateTag((prev) => (prev === existing ? null : prev));
    }, 420);
  };

  const addTag = (raw: string) => {
    const cleaned = raw.trim().replace(/\s+/g, " ");
    if (!cleaned) return;

    const existing = activeTags.find(
      (tag) => tag.toLowerCase() === cleaned.toLowerCase(),
    );
    if (existing) {
      triggerDuplicateNotice(existing, `“${existing}” is already added`);
      return;
    }

    if (activeTags.length >= maxTags) {
      setFeedback(`Up to ${maxTags} tags allowed — press Backspace to remove one`);
      return;
    }

    commitTags([...activeTags, cleaned]);
    setDraft("");
    setFeedback(null);
  };

  const removeTag = (target: string) => {
    commitTags(activeTags.filter((tag) => tag !== target));
    setFeedback(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.key === "Process" || event.keyCode === 229) {
      return;
    }

    if (event.key === "Enter" || event.key === ",") {
      if (draft.trim()) {
        event.preventDefault();
        addTag(draft);
      } else if (event.key === ",") {
        event.preventDefault();
      }
      return;
    }

    if (event.key === "Backspace" && draft.length === 0 && activeTags.length > 0) {
      event.preventDefault();
      removeTag(activeTags[activeTags.length - 1]);
    }
  };

  const atLimit = activeTags.length >= maxTags;

  return (
    <div
      className={className}
      style={{
        width: "100%",
        maxWidth: 328,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        fontFamily:
          'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <label
        htmlFor={inputId}
        style={{
          fontSize: 13,
          fontWeight: 500,
          color: palette.label,
        }}
      >
        {label}
      </label>

      <div
        onClick={() => inputRef.current?.focus()}
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 7,
          minHeight: 48,
          padding: "8px 10px",
          borderRadius: 14,
          background: palette.boxBg,
          border: `1px solid ${focused ? palette.boxFocusBorder : palette.boxBorder}`,
          boxShadow: focused ? `0 0 0 3px ${palette.boxRing}` : "none",
          outline: focused ? "2px solid transparent" : "none",
          outlineOffset: 2,
          cursor: "text",
          transition: reduced
            ? "none"
            : "border-color 160ms ease, box-shadow 160ms ease",
          boxSizing: "border-box",
        }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {activeTags.map((tag) => {
            const isDup = duplicateTag === tag;
            return (
              <motion.span
                key={tag}
                layout={!reduced}
                initial={
                  reduced
                    ? { opacity: 1 }
                    : { opacity: 0, scale: 0.78, filter: "blur(3px)" }
                }
                animate={
                  isDup && !reduced
                    ? {
                        opacity: 1,
                        scale: 1,
                        filter: "blur(0px)",
                        x: [0, -4, 4, -2, 2, 0],
                      }
                    : { opacity: 1, scale: 1, filter: "blur(0px)", x: 0 }
                }
                exit={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.78, filter: "blur(3px)" }
                }
                transition={
                  reduced
                    ? { duration: 0.01 }
                    : {
                        layout: { type: "spring", stiffness: 520, damping: 34 },
                        opacity: { duration: 0.16 },
                        scale: { type: "spring", stiffness: 520, damping: 28 },
                        x: { duration: 0.32 },
                      }
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  height: 29,
                  padding: "0 6px 0 10px",
                  borderRadius: 8,
                  background: palette.chipBg,
                  border: `1px solid ${isDup ? palette.chipDuplicateBorder : palette.chipBorder}`,
                  color: palette.chipInk,
                  fontSize: 13,
                  fontWeight: 500,
                  lineHeight: 1,
                  userSelect: "none",
                  boxSizing: "border-box",
                }}
              >
                <span>{tag}</span>
                <button
                  type="button"
                  aria-label={`Remove ${tag}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    removeTag(tag);
                  }}
                  onMouseEnter={() => setHoveredClose(tag)}
                  onMouseLeave={() => setHoveredClose((prev) => (prev === tag ? null : prev))}
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 5,
                    border: "none",
                    padding: 0,
                    background:
                      hoveredClose === tag ? palette.closeHoverBg : "transparent",
                    color:
                      hoveredClose === tag ? palette.closeHoverInk : palette.closeInk,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    transition: reduced
                      ? "none"
                      : "background-color 140ms ease, color 140ms ease",
                  }}
                >
                  <svg
                    width="11"
                    height="11"
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M3 3l6 6M9 3l-6 6" />
                  </svg>
                </button>
              </motion.span>
            );
          })}
        </AnimatePresence>

        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={draft}
          aria-describedby={helperId}
          placeholder={atLimit ? "Limit reached" : placeholder}
          onChange={(event) => {
            setDraft(event.target.value);
            if (feedback) setFeedback(null);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: "1 1 92px",
            minWidth: 84,
            height: 29,
            border: "none",
            outline: "none",
            background: "transparent",
            color: palette.inputInk,
            fontSize: 13.5,
            padding: "0 4px",
            fontFamily: "inherit",
          }}
        />
      </div>

      <p
        id={helperId}
        aria-live="polite"
        style={{
          margin: 0,
          fontSize: 12,
          color: feedback ? palette.helperAlert : palette.helper,
          transition: reduced ? "none" : "color 150ms ease",
        }}
      >
        {feedback ?? helperText}
      </p>
    </div>
  );
}
