"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export interface ProfileCardProps {
  name?: string;
  handle?: string;
  bio?: string;
  avatarUrl?: string;
  followersCount?: number;
  followingCount?: number;
  defaultFollowing?: boolean;
  following?: boolean;
  onFollowingChange?: (following: boolean) => void;
  onMessage?: () => boolean | Promise<boolean | void> | void;
  theme?: "light" | "dark";
  className?: string;
}

const PALETTES = {
  dark: {
    cardBg: "#1b1b1e",
    cardBorder: "rgba(255, 255, 255, 0.08)",
    cardShadow: "0 18px 42px -18px rgba(0, 0, 0, 0.7)",
    name: "#f4f4f5",
    handle: "#8e8e98",
    bio: "#c4c4cc",
    statStrong: "#f4f4f5",
    statMuted: "#8e8e98",
    followBg: "#f4f4f5",
    followHoverBg: "#ffffff",
    followInk: "#111113",
    followingBg: "rgba(255, 255, 255, 0.09)",
    followingHoverBg: "rgba(255, 255, 255, 0.14)",
    followingBorder: "rgba(255, 255, 255, 0.12)",
    followingInk: "#f4f4f5",
    messageBg: "rgba(255, 255, 255, 0.06)",
    messageHoverBg: "rgba(255, 255, 255, 0.12)",
    messageBorder: "rgba(255, 255, 255, 0.11)",
    messageInk: "#e4e4e7",
  },
  light: {
    cardBg: "#ffffff",
    cardBorder: "rgba(15, 23, 42, 0.09)",
    cardShadow: "0 18px 40px -20px rgba(15, 23, 42, 0.15)",
    name: "#111827",
    handle: "#52525b",
    bio: "#3f3f46",
    statStrong: "#111827",
    statMuted: "#52525b",
    followBg: "#18181b",
    followHoverBg: "#27272a",
    followInk: "#ffffff",
    followingBg: "#f4f4f5",
    followingHoverBg: "#e4e4e7",
    followingBorder: "rgba(15, 23, 42, 0.1)",
    followingInk: "#18181b",
    messageBg: "#ffffff",
    messageHoverBg: "#f4f4f5",
    messageBorder: "rgba(15, 23, 42, 0.14)",
    messageInk: "#18181b",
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

function RollingNumber({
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
  const formatted = value.toLocaleString("en-US");
  const chars = formatted.split("");

  return (
    <span
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "baseline",
        fontVariantNumeric: "tabular-nums",
        fontWeight: 650,
        color,
      }}
    >
      <span style={SR_ONLY}>{formatted}</span>
      {chars.map((char, idx) => {
        const positionKey = chars.length - idx;
        if (!/\d/.test(char)) {
          return (
            <span key={`sep-${positionKey}`} aria-hidden="true">
              {char}
            </span>
          );
        }
        return (
          <span
            key={`col-${positionKey}`}
            aria-hidden="true"
            style={{
              display: "inline-grid",
              overflow: "hidden",
              height: "1.25em",
              lineHeight: "1.25em",
            }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${positionKey}-${char}`}
                initial={
                  reduced
                    ? { opacity: 1 }
                    : { y: direction >= 0 ? "75%" : "-75%", opacity: 0 }
                }
                animate={{ y: "0%", opacity: 1 }}
                exit={
                  reduced
                    ? { opacity: 0 }
                    : { y: direction >= 0 ? "-75%" : "75%", opacity: 0 }
                }
                transition={
                  reduced
                    ? { duration: 0.01 }
                    : { type: "spring", stiffness: 520, damping: 32, mass: 0.65 }
                }
                style={{ gridArea: "1 / 1" }}
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}

export function ProfileCard({
  name = "Maya Kerr",
  handle = "@maya.makes",
  bio = "Product designer. Drawing small tools for big teams.",
  avatarUrl,
  followersCount = 12489,
  followingCount = 312,
  defaultFollowing = false,
  following,
  onFollowingChange,
  onMessage,
  theme = "dark",
  className,
}: ProfileCardProps) {
  const reduced = useStableReducedMotion();
  const isControlled = following !== undefined;
  const [internalFollowing, setInternalFollowing] = useState(defaultFollowing);
  const [followHover, setFollowHover] = useState(false);
  const [msgHover, setMsgHover] = useState(false);
  const [pinged, setPinged] = useState(false);

  const isFollowing = isControlled ? following : internalFollowing;
  const displayedFollowers = isControlled
    ? followersCount
    : followersCount + (internalFollowing ? 1 : 0) - (defaultFollowing ? 1 : 0);

  const prevFollowersRef = useRef(displayedFollowers);
  const [direction, setDirection] = useState(1);
  const pingTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    if (prevFollowersRef.current !== displayedFollowers) {
      setDirection(displayedFollowers >= prevFollowersRef.current ? 1 : -1);
      prevFollowersRef.current = displayedFollowers;
    }
  }, [displayedFollowers]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
    };
  }, []);

  const palette = PALETTES[theme];
  const spring = reduced
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 440, damping: 32, mass: 0.85 };

  const toggleFollow = () => {
    const next = !isFollowing;
    if (!isControlled) setInternalFollowing(next);
    if (!next) setPinged(false);
    onFollowingChange?.(next);
  };

  const showSentConfirmation = () => {
    if (!mountedRef.current) return;
    setPinged(true);
    if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
    pingTimerRef.current = window.setTimeout(() => {
      pingTimerRef.current = null;
      if (mountedRef.current) setPinged(false);
    }, 1600);
  };

  const handleMessage = () => {
    if (!onMessage) {
      showSentConfirmation();
      return;
    }
    const result = onMessage();
    if (result === true) {
      showSentConfirmation();
    } else if (result && typeof (result as Promise<boolean | void>).then === "function") {
      (result as Promise<boolean | void>)
        .then((sent) => {
          if (sent === true) showSentConfirmation();
        })
        .catch(() => {
          // Consumer handles rejected delivery without a false Sent state.
        });
    }
  };

  return (
    <article
      className={className}
      style={{
        width: "100%",
        maxWidth: 316,
        borderRadius: 20,
        padding: 20,
        background: palette.cardBg,
        border: `1px solid ${palette.cardBorder}`,
        boxShadow: palette.cardShadow,
        display: "flex",
        flexDirection: "column",
        gap: 16,
        fontFamily:
          'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            width={48}
            height={48}
            style={{
              width: 48,
              height: 48,
              borderRadius: 999,
              objectFit: "cover",
              flexShrink: 0,
            }}
          />
        ) : (
          <div
            aria-hidden="true"
            style={{
              width: 48,
              height: 48,
              borderRadius: 999,
              flexShrink: 0,
              background:
                "radial-gradient(circle at 28% 26%, #d9f99d 0%, #34d399 48%, #0d9488 100%)",
              boxShadow: "inset 0 1px 2px rgba(255,255,255,0.45)",
            }}
          />
        )}
        <div style={{ minWidth: 0 }}>
          <h3
            style={{
              margin: 0,
              fontSize: 15.5,
              fontWeight: 650,
              letterSpacing: "-0.015em",
              color: palette.name,
              lineHeight: 1.25,
            }}
          >
            {name}
          </h3>
          <p
            style={{
              margin: "2px 0 0",
              fontSize: 13,
              color: palette.handle,
              lineHeight: 1.25,
            }}
          >
            {handle}
          </p>
        </div>
      </div>

      <p
        style={{
          margin: 0,
          fontSize: 14,
          lineHeight: 1.5,
          color: palette.bio,
        }}
      >
        {bio}
      </p>

      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 16,
          fontSize: 13.5,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "baseline", gap: 5 }}>
          <RollingNumber
            value={displayedFollowers}
            direction={direction}
            color={palette.statStrong}
            reduced={reduced}
          />
          <span style={{ color: palette.statMuted }}>Followers</span>
        </span>
        <span style={{ display: "inline-flex", alignItems: "baseline", gap: 5 }}>
          <strong
            style={{
              fontWeight: 650,
              color: palette.statStrong,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {followingCount.toLocaleString("en-US")}
          </strong>
          <span style={{ color: palette.statMuted }}>Following</span>
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <motion.button
          type="button"
          layout={!reduced}
          aria-pressed={isFollowing}
          onClick={toggleFollow}
          onMouseEnter={() => setFollowHover(true)}
          onMouseLeave={() => setFollowHover(false)}
          whileTap={reduced ? undefined : { scale: 0.97 }}
          transition={spring}
          style={{
            flex: 1,
            height: 40,
            borderRadius: 999,
            border: isFollowing
              ? `1px solid ${palette.followingBorder}`
              : "1px solid transparent",
            background: isFollowing
              ? followHover
                ? palette.followingHoverBg
                : palette.followingBg
              : followHover
                ? palette.followHoverBg
                : palette.followBg,
            color: isFollowing ? palette.followingInk : palette.followInk,
            fontSize: 13.5,
            fontWeight: 600,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            cursor: "pointer",
            overflow: "hidden",
            transition: reduced
              ? "none"
              : "background-color 160ms ease, color 160ms ease, border-color 160ms ease",
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isFollowing ? (
              <motion.span
                key="following"
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 7 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -7 }}
                transition={{ duration: reduced ? 0.01 : 0.16 }}
                style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 14 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M2.5 7.4L5.6 10.4L11.5 3.8" />
                </svg>
                Following
              </motion.span>
            ) : (
              <motion.span
                key="follow"
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 7 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -7 }}
                transition={{ duration: reduced ? 0.01 : 0.16 }}
              >
                Follow
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        <AnimatePresence initial={false}>
          {isFollowing ? (
            <motion.button
              key="message"
              type="button"
              layout={!reduced}
              initial={reduced ? { opacity: 1 } : { opacity: 0, width: 0, scale: 0.9 }}
              animate={{ opacity: 1, width: 108, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, width: 0, scale: 0.9 }}
              transition={spring}
              onClick={handleMessage}
              onMouseEnter={() => setMsgHover(true)}
              onMouseLeave={() => setMsgHover(false)}
              whileTap={reduced ? undefined : { scale: 0.96 }}
              style={{
                height: 40,
                borderRadius: 999,
                border: `1px solid ${palette.messageBorder}`,
                background: msgHover ? palette.messageHoverBg : palette.messageBg,
                color: palette.messageInk,
                fontSize: 13.5,
                fontWeight: 550,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                whiteSpace: "nowrap",
                overflow: "hidden",
                cursor: "pointer",
                flexShrink: 0,
                transition: reduced ? "none" : "background-color 150ms ease",
              }}
            >
              {pinged ? "Sent" : "Message"}
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>
    </article>
  );
}
