"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export type PasswordStrengthLevel = 0 | 1 | 2 | 3 | 4;

export interface PasswordStrengthResult {
  score: PasswordStrengthLevel;
  label: string;
  hasMinLength: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
  hasMixedCase: boolean;
}

export interface PasswordStrengthProps {
  label?: string;
  placeholder?: string;
  hint?: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string, result: PasswordStrengthResult) => void;
  defaultVisible?: boolean;
  theme?: "light" | "dark";
  className?: string;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const hasMinLength = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);
  const hasMixedCase = /[a-z]/.test(password) && /[A-Z]/.test(password);

  if (password.length === 0) {
    return { score: 0, label: "", hasMinLength, hasNumber, hasSymbol, hasMixedCase };
  }

  let points = 0;
  if (password.length >= 6) points += 1;
  if (hasMinLength) points += 1;
  if (hasNumber) points += 1;
  if (hasSymbol) points += 1;
  if (hasMixedCase && password.length >= 10) points += 1;

  let score: PasswordStrengthLevel = 1;
  if (points >= 4 && hasMinLength && hasNumber && hasSymbol) score = 4;
  else if (points >= 3 && hasMinLength) score = 3;
  else if (points >= 2) score = 2;
  else score = 1;

  const labels: Record<PasswordStrengthLevel, string> = {
    0: "",
    1: "Weak",
    2: "Fair",
    3: "Good",
    4: "Strong",
  };

  return {
    score,
    label: labels[score],
    hasMinLength,
    hasNumber,
    hasSymbol,
    hasMixedCase,
  };
}

const PALETTES = {
  dark: {
    label: "#a1a1aa",
    fieldBg: "#212124",
    fieldBorder: "rgba(255, 255, 255, 0.1)",
    fieldFocusBorder: "rgba(255, 255, 255, 0.28)",
    fieldRing: "rgba(255, 255, 255, 0.14)",
    ink: "#f4f4f5",
    eyeInk: "#a1a1aa",
    eyeHoverBg: "rgba(255, 255, 255, 0.08)",
    eyeHoverInk: "#f4f4f5",
    track: "rgba(255, 255, 255, 0.12)",
    hint: "#8e8e98",
    hintMet: "#c4c4cc",
    levels: {
      0: "transparent",
      1: "#f87171",
      2: "#fbbf24",
      3: "#38bdf8",
      4: "#22c55e",
    },
    levelText: {
      0: "#8e8e98",
      1: "#f87171",
      2: "#fbbf24",
      3: "#38bdf8",
      4: "#4ade80",
    },
  },
  light: {
    label: "#52525b",
    fieldBg: "#ffffff",
    fieldBorder: "rgba(15, 23, 42, 0.12)",
    fieldFocusBorder: "rgba(15, 23, 42, 0.36)",
    fieldRing: "rgba(15, 23, 42, 0.09)",
    ink: "#111827",
    eyeInk: "#71717a",
    eyeHoverBg: "rgba(15, 23, 42, 0.06)",
    eyeHoverInk: "#111827",
    track: "rgba(15, 23, 42, 0.1)",
    hint: "#52525b",
    hintMet: "#27272a",
    levels: {
      0: "transparent",
      1: "#ef4444",
      2: "#f59e0b",
      3: "#0284c7",
      4: "#16a34a",
    },
    levelText: {
      0: "#52525b",
      1: "#dc2626",
      2: "#b45309",
      3: "#0369a1",
      4: "#15803d",
    },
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

export function PasswordStrength({
  label = "Create a password",
  placeholder = "Enter password",
  hint = "8+ chars, a number, a symbol",
  defaultValue = "Mova#2026!Ui",
  value,
  onValueChange,
  defaultVisible = false,
  theme = "dark",
  className,
}: PasswordStrengthProps) {
  const reduced = useStableReducedMotion();
  const inputId = useId();
  const statusId = useId();
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [visible, setVisible] = useState(defaultVisible);
  const [focused, setFocused] = useState(false);
  const [eyeHovered, setEyeHovered] = useState(false);

  const currentValue = isControlled ? value : internalValue;
  const result = evaluatePasswordStrength(currentValue);
  const palette = PALETTES[theme];
  const barColor = palette.levels[result.score];
  const labelColor = palette.levelText[result.score];
  const allCriteriaMet = result.hasMinLength && result.hasNumber && result.hasSymbol;

  const handleChange = (next: string) => {
    if (!isControlled) {
      setInternalValue(next);
    }
    onValueChange?.(next, evaluatePasswordStrength(next));
  };

  return (
    <div
      className={className}
      style={{
        width: "100%",
        maxWidth: 320,
        display: "flex",
        flexDirection: "column",
        gap: 10,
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
          letterSpacing: "-0.005em",
        }}
      >
        {label}
      </label>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          height: 46,
          padding: "0 8px 0 14px",
          borderRadius: 12,
          background: palette.fieldBg,
          border: `1px solid ${focused ? palette.fieldFocusBorder : palette.fieldBorder}`,
          boxShadow: focused ? `0 0 0 3px ${palette.fieldRing}` : "none",
          outline: focused ? "2px solid transparent" : "none",
          outlineOffset: 2,
          transition: reduced
            ? "none"
            : "border-color 160ms ease, box-shadow 160ms ease",
          boxSizing: "border-box",
        }}
      >
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          value={currentValue}
          placeholder={placeholder}
          aria-describedby={statusId}
          autoComplete="new-password"
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: 1,
            minWidth: 0,
            border: "none",
            outline: "none",
            background: "transparent",
            color: palette.ink,
            fontSize: 15,
            letterSpacing: visible ? "0.01em" : "0.14em",
            fontFamily: "inherit",
          }}
        />
        <motion.button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
          onMouseEnter={() => setEyeHovered(true)}
          onMouseLeave={() => setEyeHovered(false)}
          whileTap={reduced ? undefined : { scale: 0.9 }}
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            border: "none",
            background: eyeHovered ? palette.eyeHoverBg : "transparent",
            color: eyeHovered ? palette.eyeHoverInk : palette.eyeInk,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0,
            transition: reduced ? "none" : "background-color 150ms ease, color 150ms ease",
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {visible ? (
              <motion.svg
                key="eye-open"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                transition={{ duration: reduced ? 0.01 : 0.14 }}
                aria-hidden="true"
              >
                <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                <circle cx="12" cy="12" r="3" />
              </motion.svg>
            ) : (
              <motion.svg
                key="eye-closed"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                transition={{ duration: reduced ? 0.01 : 0.14 }}
                aria-hidden="true"
              >
                <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                <path d="m2 2 20 20" />
              </motion.svg>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      <div
        role="progressbar"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={result.score}
        aria-valuetext={result.label || "Empty"}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 6,
          paddingTop: 2,
        }}
      >
        {[1, 2, 3, 4].map((segment) => {
          const filled = result.score >= segment;
          return (
            <div
              key={segment}
              style={{
                height: 4,
                borderRadius: 999,
                background: palette.track,
                overflow: "hidden",
              }}
            >
              <motion.div
                initial={false}
                animate={{
                  scaleX: filled ? 1 : 0,
                  backgroundColor: filled ? barColor : palette.track,
                }}
                transition={
                  reduced
                    ? { duration: 0.01 }
                    : {
                        scaleX: {
                          type: "spring",
                          stiffness: 420,
                          damping: 32,
                          delay: filled ? (segment - 1) * 0.03 : 0,
                        },
                        backgroundColor: { duration: 0.22 },
                      }
                }
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: 999,
                  transformOrigin: "left center",
                }}
              />
            </div>
          );
        })}
      </div>

      <div
        id={statusId}
        aria-live="polite"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          minHeight: 18,
          fontSize: 12,
        }}
      >
        <div style={{ minWidth: 52, overflow: "hidden" }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={result.label || "empty"}
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -5 }}
              transition={{ duration: reduced ? 0.01 : 0.16 }}
              style={{
                display: "inline-block",
                fontWeight: 600,
                color: labelColor,
              }}
            >
              {result.label || "—"}
            </motion.span>
          </AnimatePresence>
        </div>

        <span
          style={{
            color: allCriteriaMet ? palette.hintMet : palette.hint,
            textAlign: "right",
            transition: reduced ? "none" : "color 180ms ease",
          }}
        >
          {hint}
        </span>
      </div>
    </div>
  );
}
