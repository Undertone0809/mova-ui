'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export type GooeyInputProps = {
  label?: string;
  placeholder?: string;
  actionLabel?: string;
  defaultOpen?: boolean;
  disabled?: boolean;
  onSubmit?: (value: string) => void;
  onValueChange?: (value: string) => void;
  leading?: ReactNode;
  className?: string;
  theme?: 'light' | 'dark';
};

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const HEIGHT = 44;
const CIRCLE_SIZE = 44;
const DEFAULT_GAP = 12;
const MIN_CLOSED_WIDTH = 120;
const MAX_CLOSED_WIDTH = 220;
const MIN_OPEN_INPUT_WIDTH = 244;
const MIN_SPLIT_HOST_WIDTH = 148;
const ICON_SIZE = 16;
const ICON_GAP = 8;
const OPEN_ICON_X = (CIRCLE_SIZE - ICON_SIZE) / 2;

const OPEN_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 28,
  mass: 0.9,
};

const CLOSE_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 36,
  mass: 0.85,
};

const PALETTES = {
  dark: {
    surface: '#dcebe0',
    ink: '#142620',
    placeholder: '#445d54',
    clearInk: '#2d483f',
    clearHoverBg: 'rgba(20, 38, 32, 0.11)',
    clearActiveBg: 'rgba(20, 38, 32, 0.17)',
    ring: '#84c7a4',
  },
  light: {
    surface: '#1f3f35',
    ink: '#f3f7f2',
    placeholder: '#a9c4b8',
    clearInk: '#d3e4dc',
    clearHoverBg: 'rgba(243, 247, 242, 0.14)',
    clearActiveBg: 'rgba(243, 247, 242, 0.22)',
    ring: '#2d6a56',
  },
} as const;

function encodeScopeToken(raw: string): string {
  let out = '';
  for (const ch of raw) {
    if (/^[a-zA-Z0-9]$/.test(ch)) {
      out += ch;
    } else {
      out += `_${ch.codePointAt(0)!.toString(16)}_`;
    }
  }
  return out || 'default';
}

function estimateLabelWidth(text: string): number {
  if (text === 'Search') return 46;
  let width = 0;
  for (const ch of text) {
    width += ch.charCodeAt(0) > 0x2e80 ? 14 : 7.8;
  }
  return Math.max(24, Math.ceil(width));
}

function isKeyboardNavigationKey(key: string): boolean {
  return (
    key === 'Tab' ||
    key === 'Enter' ||
    key === ' ' ||
    key === 'Escape' ||
    key.startsWith('Arrow')
  );
}

/** A search capsule pulls away from its icon through a liquid bridge. */
export function GooeyInput({
  label = 'Search',
  placeholder = 'Search Mova…',
  actionLabel = 'Search',
  defaultOpen = false,
  disabled = false,
  onSubmit,
  onValueChange,
  leading,
  className = '',
  theme = 'dark',
}: GooeyInputProps = {}) {
  const [open, setOpen] = useState(defaultOpen);
  const [value, setValue] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [labelWidth, setLabelWidth] = useState(() => estimateLabelWidth(label));
  const [availableWidth, setAvailableWidth] = useState<number | null>(null);
  const [triggerFocusVisible, setTriggerFocusVisible] = useState(false);
  const [capsuleFocusVisible, setCapsuleFocusVisible] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const composingRef = useRef(false);
  const modalityRef = useRef<'pointer' | 'keyboard'>('pointer');
  const pendingFocusInputRef = useRef(false);
  const pendingFocusTriggerRef = useRef(false);

  const rawId = useId();
  const scopeId = `mova-gooey-${encodeScopeToken(rawId)}`;
  const filterId = `${scopeId}-filter`;
  const inputId = `${scopeId}-field`;
  const prefersReduced = Boolean(useReducedMotion());
  // Gate JS-side reduced-motion style diffs behind hydration so SSR and first client render match byte-for-byte.
  const reduced = hydrated && prefersReduced;
  const palette = PALETTES[theme === 'light' ? 'light' : 'dark'];

  useEffect(() => {
    setHydrated(true);
    const active = document.activeElement;
    if (active === inputRef.current && inputRef.current) {
      let visible = true;
      try {
        visible = inputRef.current.matches(':focus-visible');
      } catch {
        visible = true;
      }
      if (visible) {
        modalityRef.current = 'keyboard';
        setCapsuleFocusVisible(true);
      }
    } else if (active === triggerRef.current && triggerRef.current) {
      let visible = true;
      try {
        visible = triggerRef.current.matches(':focus-visible');
      } catch {
        visible = true;
      }
      if (visible) {
        modalityRef.current = 'keyboard';
        setTriggerFocusVisible(true);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePointerDown = () => {
      modalityRef.current = 'pointer';
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      if (event.key === 'Tab' || event.key === 'Escape') {
        modalityRef.current = 'keyboard';
        return;
      }
      if (
        event.target !== inputRef.current &&
        isKeyboardNavigationKey(event.key)
      ) {
        modalityRef.current = 'keyboard';
      }
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    const span = measureRef.current;
    const syncLabel = () => {
      // offsetWidth reports layout pixels unaffected by ancestor transform scaling.
      const measured = span?.offsetWidth ?? 0;
      if (measured > 0) {
        setLabelWidth(Math.ceil(measured));
      } else {
        setLabelWidth(estimateLabelWidth(label));
      }
    };
    syncLabel();
    if (!span || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncLabel);
    observer.observe(span);
    return () => observer.disconnect();
  }, [label]);

  useIsomorphicLayoutEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const syncWidth = () => {
      const next = Math.floor(form.clientWidth);
      if (next > 0) setAvailableWidth(next);
    };
    syncWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncWidth);
    observer.observe(form);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (open && pendingFocusInputRef.current) {
      pendingFocusInputRef.current = false;
      inputRef.current?.focus({ preventScroll: true });
    } else if (!open && pendingFocusTriggerRef.current) {
      pendingFocusTriggerRef.current = false;
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  const rawClosedWidth = Math.max(
    MIN_CLOSED_WIDTH,
    Math.min(MAX_CLOSED_WIDTH, Math.ceil(labelWidth + 56)),
  );
  const closedWidth =
    availableWidth !== null && availableWidth < rawClosedWidth
      ? Math.max(CIRCLE_SIZE, availableWidth)
      : rawClosedWidth;

  const compactHost =
    availableWidth !== null && availableWidth < MIN_SPLIT_HOST_WIDTH;
  const desiredInputWidth = Math.max(MIN_OPEN_INPUT_WIDTH, closedWidth);
  const effectiveGap =
    availableWidth !== null && availableWidth < CIRCLE_SIZE + DEFAULT_GAP + 120
      ? Math.max(4, Math.min(DEFAULT_GAP, availableWidth - CIRCLE_SIZE - 88))
      : DEFAULT_GAP;
  const openOffset = compactHost ? 0 : CIRCLE_SIZE + effectiveGap;
  const maxFitInputWidth =
    availableWidth !== null
      ? Math.max(0, availableWidth - openOffset)
      : desiredInputWidth;
  const inputWidth =
    availableWidth !== null
      ? Math.min(desiredInputWidth, maxFitInputWidth)
      : desiredInputWidth;
  const totalOpenWidth =
    availableWidth !== null
      ? Math.min(availableWidth, openOffset + inputWidth)
      : openOffset + inputWidth;

  const visibleLabelWidth = Math.min(
    labelWidth,
    Math.max(24, closedWidth - ICON_SIZE - ICON_GAP - 28),
  );
  const closedIconX = Math.max(
    OPEN_ICON_X,
    Math.round((closedWidth - (ICON_SIZE + ICON_GAP + visibleLabelWidth)) / 2) -
      1,
  );
  const labelLeft = closedIconX + ICON_SIZE + ICON_GAP;
  const labelMaxWidth = Math.max(0, closedWidth - labelLeft - 14);

  const geometryTransition = reduced
    ? { duration: 0 }
    : open
      ? OPEN_SPRING
      : CLOSE_SPRING;

  const labelTransition = reduced
    ? { duration: 0 }
    : open
      ? { duration: 0.1, delay: 0, ease: [0.4, 0, 1, 1] as const }
      : { duration: 0.18, delay: 0.15, ease: [0.22, 1, 0.36, 1] as const };

  const inputContentTransition = reduced
    ? { duration: 0 }
    : open
      ? { duration: 0.18, delay: 0.13, ease: [0.22, 1, 0.36, 1] as const }
      : { duration: 0.09, delay: 0, ease: [0.4, 0, 1, 1] as const };

  const showClear = open && value.length > 0 && !disabled;

  const clearTransition = reduced
    ? { duration: 0 }
    : showClear
      ? { duration: 0.14, ease: [0.22, 1, 0.36, 1] as const }
      : { duration: 0.09, ease: [0.4, 0, 1, 1] as const };

  const inputPaddingLeft = compactHost ? 12 : 18;
  const inputPaddingRight = showClear
    ? compactHost
      ? 36
      : 40
    : compactHost
      ? 12
      : 16;

  const icon = leading ?? (
    <svg
      width={ICON_SIZE}
      height={ICON_SIZE}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <circle cx="10.5" cy="10.5" r="7.5" />
      <path d="m16 16 5 5" />
    </svg>
  );

  function openCapsule(viaKeyboard: boolean) {
    if (disabled) return;
    modalityRef.current = viaKeyboard ? 'keyboard' : 'pointer';
    setTriggerFocusVisible(false);
    pendingFocusTriggerRef.current = false;
    pendingFocusInputRef.current = true;
    setOpen(true);
  }

  function closeCapsule(viaKeyboard: boolean) {
    modalityRef.current = viaKeyboard ? 'keyboard' : 'pointer';
    setCapsuleFocusVisible(false);
    pendingFocusInputRef.current = false;
    pendingFocusTriggerRef.current = true;
    setOpen(false);
  }

  function clearValue() {
    if (disabled) return;
    setValue('');
    onValueChange?.('');
    inputRef.current?.focus({ preventScroll: true });
  }

  const scopedCss = `
[data-mova-gooey="${scopeId}"] [data-gooey-layer="filter"] {
  filter: url(#${filterId});
}
@media (prefers-reduced-motion: reduce) {
  [data-mova-gooey="${scopeId}"] [data-gooey-layer="filter"] {
    filter: none;
  }
}
[data-mova-gooey="${scopeId}"] [data-gooey-input] {
  outline: none;
  -webkit-appearance: none;
  appearance: none;
}
[data-mova-gooey="${scopeId}"] [data-gooey-input]::placeholder {
  color: ${palette.placeholder};
  opacity: 1;
}
[data-mova-gooey="${scopeId}"] [data-gooey-input]::-webkit-search-decoration,
[data-mova-gooey="${scopeId}"] [data-gooey-input]::-webkit-search-cancel-button,
[data-mova-gooey="${scopeId}"] [data-gooey-input]::-webkit-search-results-button,
[data-mova-gooey="${scopeId}"] [data-gooey-input]::-webkit-search-results-decoration {
  -webkit-appearance: none;
  appearance: none;
  display: none;
}
[data-mova-gooey="${scopeId}"] [data-gooey-trigger]:focus,
[data-mova-gooey="${scopeId}"] [data-gooey-clear]:focus {
  outline: none;
}
[data-mova-gooey="${scopeId}"][data-hydrated="false"] [data-gooey-trigger]:focus-visible,
[data-mova-gooey="${scopeId}"] [data-gooey-trigger][data-focus-visible="true"] {
  outline: 2px solid ${palette.ring};
  outline-offset: 3px;
}
[data-mova-gooey="${scopeId}"][data-hydrated="false"] [data-gooey-capsule]:has([data-gooey-input]:focus-visible),
[data-mova-gooey="${scopeId}"] [data-gooey-capsule][data-focus-visible="true"] {
  outline: 2px solid ${palette.ring};
  outline-offset: 3px;
}
[data-mova-gooey="${scopeId}"] [data-gooey-clear] {
  color: ${palette.clearInk};
  background-color: transparent;
  transition: background-color 140ms ease, color 140ms ease;
}
[data-mova-gooey="${scopeId}"] [data-gooey-clear]:hover {
  background-color: ${palette.clearHoverBg};
}
[data-mova-gooey="${scopeId}"] [data-gooey-clear]:active {
  background-color: ${palette.clearActiveBg};
}
[data-mova-gooey="${scopeId}"] [data-gooey-clear]:focus-visible {
  outline: 2px solid ${palette.ink};
  outline-offset: 1px;
}
`;

  return (
    <form
      ref={formRef}
      data-mova-gooey={scopeId}
      data-theme={theme}
      data-open={open ? 'true' : 'false'}
      data-hydrated={hydrated ? 'true' : 'false'}
      className={className}
      aria-label={label}
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim() && !disabled && !composingRef.current) {
          onSubmit?.(value.trim());
        }
      }}
      onKeyDown={(event) => {
        if (
          open &&
          event.key === 'Escape' &&
          !event.nativeEvent.isComposing &&
          !composingRef.current
        ) {
          event.preventDefault();
          closeCapsule(true);
        }
      }}
      style={{
        position: 'relative',
        display: 'flex',
        justifyContent: 'center',
        width: '100%',
        minHeight: 76,
        color: palette.ink,
        font: '500 14px/1.4 system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <style>{scopedCss}</style>
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 0,
          height: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <span
          ref={measureRef}
          style={{
            display: 'inline-block',
            visibility: 'hidden',
            whiteSpace: 'nowrap',
            font: 'inherit',
            letterSpacing: 'inherit',
          }}
        >
          {label}
        </span>
      </span>
      <svg
        aria-hidden="true"
        width="0"
        height="0"
        style={{ position: 'absolute', pointerEvents: 'none' }}
      >
        <defs>
          <filter
            id={filterId}
            colorInterpolationFilters="sRGB"
            x="-30%"
            y="-60%"
            width="160%"
            height="220%"
          >
            <feGaussianBlur
              in="SourceGraphic"
              stdDeviation="4.5"
              result="blur"
            />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -11"
              result="goo"
            />
          </filter>
        </defs>
      </svg>

      <motion.div
        initial={false}
        animate={{ width: open ? totalOpenWidth : closedWidth }}
        transition={geometryTransition}
        style={{
          position: 'relative',
          height: HEIGHT,
          margin: '16px 0',
          flexShrink: 0,
        }}
      >
        {/* SVG gooey metaball background layer (pure solid fills; reduced-motion handled via CSS media query) */}
        <div
          aria-hidden="true"
          data-gooey-layer="filter"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
          }}
        >
          {!compactHost && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: CIRCLE_SIZE,
                height: HEIGHT,
                borderRadius: 9999,
                background: palette.surface,
              }}
            />
          )}
          <motion.div
            initial={false}
            animate={{
              width: open ? inputWidth : closedWidth,
              x: open ? openOffset : 0,
            }}
            transition={geometryTransition}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              height: HEIGHT,
              borderRadius: 9999,
              background: palette.surface,
              willChange: 'transform, width',
            }}
          />
        </div>

        {/* Left trigger / close button stays above capsule during overlap for rapid-toggle clicks */}
        <motion.button
          ref={triggerRef}
          type="button"
          data-gooey-trigger=""
          data-focus-visible={triggerFocusVisible ? 'true' : 'false'}
          disabled={disabled || (compactHost && open)}
          aria-hidden={compactHost && open ? true : undefined}
          tabIndex={compactHost && open ? -1 : 0}
          aria-label={open ? `Close ${label.toLowerCase()}` : label}
          aria-expanded={open}
          aria-controls={inputId}
          onPointerDown={() => {
            modalityRef.current = 'pointer';
            setTriggerFocusVisible(false);
          }}
          onMouseDown={(event) => {
            // Prevent Safari/WebKit blur race closing and immediately reopening on click.
            if (open) event.preventDefault();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              modalityRef.current = 'keyboard';
            }
          }}
          onFocus={() => {
            setTriggerFocusVisible(modalityRef.current === 'keyboard');
          }}
          onBlur={(event) => {
            setTriggerFocusVisible(false);
            if (
              open &&
              !value &&
              !formRef.current?.contains(event.relatedTarget as Node | null)
            ) {
              setOpen(false);
            }
          }}
          onClick={(event) => {
            const viaKeyboard =
              event.detail === 0 || modalityRef.current === 'keyboard';
            if (open) {
              closeCapsule(viaKeyboard);
            } else {
              openCapsule(viaKeyboard);
            }
          }}
          initial={false}
          animate={{
            width: open ? CIRCLE_SIZE : closedWidth,
            opacity: compactHost && open ? 0 : 1,
          }}
          transition={geometryTransition}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            zIndex: 3,
            height: HEIGHT,
            border: 0,
            borderRadius: 9999,
            padding: 0,
            margin: 0,
            color: 'inherit',
            background: 'transparent',
            cursor: disabled ? 'not-allowed' : 'pointer',
            overflow: 'visible',
            pointerEvents: compactHost && open ? 'none' : 'auto',
          }}
        >
          <span
            style={{
              position: 'relative',
              display: 'block',
              width: '100%',
              height: '100%',
              overflow: 'hidden',
              borderRadius: 9999,
              pointerEvents: 'none',
            }}
          >
            <motion.span
              aria-hidden="true"
              data-gooey-icon=""
              initial={false}
              animate={{ x: open ? OPEN_ICON_X : closedIconX }}
              transition={geometryTransition}
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: ICON_SIZE,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                pointerEvents: 'none',
              }}
            >
              {icon}
            </motion.span>
            <motion.span
              aria-hidden={open}
              data-gooey-label=""
              initial={false}
              animate={{
                opacity: open ? 0 : 1,
                x: open ? -6 : 0,
              }}
              transition={labelTransition}
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: labelLeft,
                maxWidth: labelMaxWidth,
                display: 'flex',
                alignItems: 'center',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                pointerEvents: 'none',
              }}
            >
              {label}
            </motion.span>
          </span>
        </motion.button>

        {/* Right input capsule outer frame (unclipped keyboard focus ring, aligned with right blob) */}
        <motion.div
          data-gooey-capsule=""
          data-focus-visible={capsuleFocusVisible ? 'true' : 'false'}
          aria-hidden={!open}
          initial={false}
          animate={{
            width: open ? inputWidth : closedWidth,
            x: open ? openOffset : 0,
          }}
          transition={geometryTransition}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            zIndex: 2,
            height: HEIGHT,
            borderRadius: 9999,
            overflow: 'visible',
            pointerEvents: open ? 'auto' : 'none',
          }}
        >
          <motion.div
            initial={false}
            animate={{
              opacity: open ? 1 : 0,
              x: open ? 0 : 6,
            }}
            transition={inputContentTransition}
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              overflow: 'hidden',
              borderRadius: 9999,
            }}
          >
            <input
              ref={inputRef}
              id={inputId}
              data-gooey-input=""
              type="text"
              role="searchbox"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              aria-label={label}
              placeholder={placeholder}
              value={value}
              disabled={disabled || !open}
              tabIndex={open && !disabled ? 0 : -1}
              onPointerDown={() => {
                modalityRef.current = 'pointer';
                setCapsuleFocusVisible(false);
              }}
              onFocus={() => {
                setCapsuleFocusVisible(modalityRef.current === 'keyboard');
              }}
              onBlur={(event) => {
                setCapsuleFocusVisible(false);
                if (
                  !value &&
                  !formRef.current?.contains(event.relatedTarget as Node | null)
                ) {
                  setOpen(false);
                }
              }}
              onCompositionStart={() => {
                composingRef.current = true;
              }}
              onCompositionEnd={() => {
                composingRef.current = false;
              }}
              onChange={(event) => {
                const next = event.target.value;
                setValue(next);
                onValueChange?.(next);
              }}
              style={{
                boxSizing: 'border-box',
                width: '100%',
                height: HEIGHT,
                border: 0,
                borderRadius: 9999,
                padding: `0 ${inputPaddingRight}px 0 ${inputPaddingLeft}px`,
                background: 'transparent',
                color: 'inherit',
                caretColor: palette.ink,
                font: 'inherit',
              }}
            />

            <motion.button
              type="button"
              data-gooey-clear=""
              aria-label={`Clear ${label.toLowerCase()}`}
              aria-hidden={!showClear}
              disabled={!showClear}
              tabIndex={showClear ? 0 : -1}
              initial={false}
              animate={{
                opacity: showClear ? 1 : 0,
                scale: showClear ? 1 : reduced ? 1 : 0.85,
              }}
              transition={clearTransition}
              onPointerDown={() => {
                modalityRef.current = 'pointer';
              }}
              onMouseDown={(event) => {
                event.preventDefault();
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  modalityRef.current = 'keyboard';
                }
              }}
              onClick={clearValue}
              onBlur={(event) => {
                if (
                  !value &&
                  !formRef.current?.contains(event.relatedTarget as Node | null)
                ) {
                  setOpen(false);
                }
              }}
              style={{
                position: 'absolute',
                top: (HEIGHT - 28) / 2,
                right: compactHost ? 6 : 8,
                width: 28,
                height: 28,
                border: 0,
                borderRadius: 9999,
                padding: 0,
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: showClear ? 'pointer' : 'default',
                pointerEvents: showClear ? 'auto' : 'none',
              }}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ display: 'block', flexShrink: 0 }}
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </motion.button>

            <button
              type="submit"
              aria-label={actionLabel}
              tabIndex={-1}
              style={{ display: 'none' }}
            />
          </motion.div>
        </motion.div>
      </motion.div>
    </form>
  );
}

export default GooeyInput;
