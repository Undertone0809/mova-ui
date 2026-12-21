"use client";

/**
 * Adapted for Mova UI from Hairline UI (https://hairlineui.com/ui/json-inspector).
 * Original work Copyright (c) 2026 Hairline UI, licensed under the MIT License.
 * Bundled as a self-contained single-file module for Mova CLI portability.
 */
import * as React from "react";

/* --- Internal helper: json-tree --- */
/* ─────────────────────────────────────────────────────────
 * JSON TREE: the model under the JSON inspector
 *
 *   build    any value into nodes with stable ids (their paths)
 *   diff     two values into one tree: each node same, added,
 *            removed or changed, with counts on the way up;
 *            arrays of records can be matched by a key ("id")
 *   paths    data.items[2].id, or .data.items[2].id for jq
 *   search   keys and values that contain the query
 *   errors   where JSON.parse gave up, as a line and column
 * ───────────────────────────────────────────────────────── */

type JsonKind = "object" | "array" | "string" | "number" | "boolean" | "null";
type JsonChange = "same" | "added" | "removed" | "changed";
type JsonKey = string | number;

interface JsonNode {
  /** The path as a string, stable across renders. */
  id: string;
  key: JsonKey | null;
  path: JsonKey[];
  depth: number;
  kind: JsonKind;
  /** Primitives only. */
  value?: string | number | boolean | null;
  children?: JsonNode[];
  /** Keys or items in a container. */
  size?: number;
  /** Diff only. */
  change?: JsonChange;
  /** The old value of a changed primitive (or a summary of an old container). */
  before?: string | number | boolean | null;
  beforeKind?: JsonKind;
  /** Changes at or below this node. */
  counts?: { added: number; removed: number; changed: number };
}

const kindOf = (v: unknown): JsonKind =>
  v === null || v === undefined ? "null" : Array.isArray(v) ? "array" : typeof v === "object" ? "object" : typeof v === "number" || typeof v === "bigint" ? "number" : typeof v === "boolean" ? "boolean" : "string";

const prim = (v: unknown): string | number | boolean | null => {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "boolean" || typeof v === "string") return v;
  if (typeof v === "bigint") return Number(v);
  return String(v);
};

const idOf = (path: JsonKey[]) => (path.length ? path.map((k) => (typeof k === "number" ? `[${k}]` : `.${k.replace(/[.[\]\\]/g, "\\$&")}`)).join("") : "$");

const entries = (v: unknown): [JsonKey, unknown][] => (Array.isArray(v) ? v.map((x, i) => [i, x] as [JsonKey, unknown]) : Object.entries(v as Record<string, unknown>));

/** Any value as a tree. Circular references become the string "[circular]". */
function buildTree(value: unknown, path: JsonKey[] = [], seen = new WeakSet<object>()): JsonNode {
  const kind = kindOf(value);
  const node: JsonNode = { id: idOf(path), key: path.length ? path[path.length - 1] : null, path, depth: path.length, kind };
  if (kind === "object" || kind === "array") {
    if (seen.has(value as object)) return { ...node, kind: "string", value: "[circular]" };
    seen.add(value as object);
    node.children = entries(value).map(([k, v]) => buildTree(v, [...path, k], seen));
    node.size = node.children.length;
    seen.delete(value as object);
  } else node.value = prim(value);
  return node;
}

const mark = (node: JsonNode, change: JsonChange): JsonNode => {
  const children = node.children?.map((c) => mark(c, change));
  const one = { added: change === "added" ? 1 : 0, removed: change === "removed" ? 1 : 0, changed: 0 };
  return { ...node, children, change, counts: one };
};

const same = (a: unknown, b: unknown) => a === b || (Number.isNaN(a) && Number.isNaN(b));

/** One tree that shows how `before` became `after`. */
function diffTree(before: unknown, after: unknown, { arrayKey, path = [] }: { arrayKey?: string; path?: JsonKey[] } = {}): JsonNode {
  const ka = kindOf(before);
  const kb = kindOf(after);
  const base: JsonNode = { id: idOf(path), key: path.length ? path[path.length - 1] : null, path, depth: path.length, kind: kb };
  const containers = (k: JsonKind) => k === "object" || k === "array";
  if (ka !== kb || !containers(kb)) {
    if (!containers(ka) && !containers(kb) && same(before, after)) return { ...base, value: prim(after), change: "same", counts: { added: 0, removed: 0, changed: 0 } };
    // A changed primitive (or a container that became something else): old value shown before the new.
    const fresh = buildTree(after, path);
    return {
      ...fresh,
      change: "changed",
      before: containers(ka) ? (ka === "array" ? `[${(before as unknown[]).length} items]` : `{${Object.keys(before as object).length} keys}`) : prim(before),
      beforeKind: ka,
      counts: { added: 0, removed: 0, changed: 1 },
    };
  }
  const children: JsonNode[] = [];
  if (kb === "array" && arrayKey && [...(before as unknown[]), ...(after as unknown[])].every((x) => x && typeof x === "object" && arrayKey in (x as object))) {
    // Records matched by their key, so an item inserted at the top doesn't make every row "changed".
    const keyOf = (x: unknown) => String((x as Record<string, unknown>)[arrayKey]);
    const old = new Map((before as unknown[]).map((x) => [keyOf(x), x]));
    const kept = new Set<string>();
    (after as unknown[]).forEach((x, i) => {
      const k = keyOf(x);
      kept.add(k);
      children.push(old.has(k) ? diffTree(old.get(k), x, { arrayKey, path: [...path, i] }) : mark(buildTree(x, [...path, i]), "added"));
    });
    (before as unknown[]).forEach((x, i) => {
      if (!kept.has(keyOf(x))) children.push(mark(buildTree(x, [...path, `${i} (removed)`]), "removed"));
    });
  } else {
    const a = new Map(entries(before));
    const b = entries(after);
    for (const [k, v] of b) children.push(a.has(k) ? diffTree(a.get(k), v, { arrayKey, path: [...path, k] }) : mark(buildTree(v, [...path, k]), "added"));
    const inAfter = new Set(b.map(([k]) => k));
    for (const [k, v] of a) if (!inAfter.has(k)) children.push(mark(buildTree(v, [...path, k]), "removed"));
  }
  const counts = { added: 0, removed: 0, changed: 0 };
  for (const c of children) {
    // A whole added or removed subtree counts once.
    if (c.change === "added") counts.added++;
    else if (c.change === "removed") counts.removed++;
    else if (c.counts) {
      counts.added += c.counts.added;
      counts.removed += c.counts.removed;
      counts.changed += c.counts.changed;
    }
  }
  const changed = counts.added + counts.removed + counts.changed > 0;
  return { ...base, children, size: children.length, change: changed ? "changed" : "same", counts };
}

/** Every node, depth first, with a map from each id to its parent's. */
function flatten(root: JsonNode) {
  const all: JsonNode[] = [];
  const parent = new Map<string, string>();
  const walk = (n: JsonNode) => {
    all.push(n);
    n.children?.forEach((c) => {
      parent.set(c.id, n.id);
      walk(c);
    });
  };
  walk(root);
  return { all, parent };
}

const IDENT = /^[A-Za-z_$][\w$]*$/;
/** The path to copy: data.items[2].id, or .data.items[2].id for jq. */
function formatPath(path: JsonKey[], style: "js" | "jq" = "js") {
  let out = "";
  for (const k of path) {
    if (typeof k === "number") out += `[${k}]`;
    else if (/^\d+ \(removed\)$/.test(k)) out += `[${parseInt(k)}]`;
    else if (IDENT.test(k)) out += style === "jq" || out ? `.${k}` : k;
    else out += style === "jq" ? `.${JSON.stringify(k)}` : `[${JSON.stringify(k)}]`;
  }
  return style === "jq" ? out || "." : out || "(root)";
}

/** Ids of nodes whose key or value contains the query, in document order. */
function searchTree(all: JsonNode[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return all
    .filter((n) => (n.key !== null && typeof n.key === "string" && n.key.toLowerCase().includes(q)) || (n.children === undefined && String(n.value).toLowerCase().includes(q)))
    .map((n) => n.id);
}

/** The offset where text stops being JSON, or -1. Browsers word (and place) their errors differently, so we find it ourselves. */
function locateError(text: string): number {
  let i = 0;
  const fail = (): never => {
    throw i;
  };
  const ws = () => {
    while (i < text.length && (text[i] === " " || text[i] === "\n" || text[i] === "\r" || text[i] === "\t")) i++;
  };
  const string = () => {
    i++;
    while (i < text.length) {
      const c = text[i];
      if (c === '"') return void i++;
      if (c === "\\") i += 2;
      else if (c < " ") fail();
      else i++;
    }
    fail();
  };
  const value = (): void => {
    ws();
    const c = text[i];
    if (c === "{") {
      i++;
      ws();
      if (text[i] === "}") return void i++;
      for (;;) {
        ws();
        if (text[i] !== '"') fail();
        string();
        ws();
        if (text[i] !== ":") fail();
        i++;
        value();
        ws();
        if (text[i] === ",") i++;
        else if (text[i] === "}") return void i++;
        else fail();
      }
    }
    if (c === "[") {
      i++;
      ws();
      if (text[i] === "]") return void i++;
      for (;;) {
        value();
        ws();
        if (text[i] === ",") i++;
        else if (text[i] === "]") return void i++;
        else fail();
      }
    }
    if (c === '"') return string();
    const num = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    num.lastIndex = i;
    if (num.test(text)) return void (i = num.lastIndex);
    for (const w of ["true", "false", "null"]) if (text.startsWith(w, i)) return void (i += w.length);
    fail();
  };
  try {
    value();
    ws();
    if (i < text.length) fail();
    return -1;
  } catch (at) {
    return typeof at === "number" ? at : -1;
  }
}

/** Why and where JSON.parse gave up, as a 1-based line and column. */
function parseError(text: string, error: unknown): { message: string; line: number; column: number } {
  const raw = error instanceof Error ? error.message : String(error);
  let pos = locateError(text);
  if (pos < 0) {
    const lc = raw.match(/line (\d+) column (\d+)/);
    if (lc) return { message: tidyMessage(raw), line: Number(lc[1]), column: Number(lc[2]) };
    const at = raw.match(/position (\d+)/);
    pos = at ? Number(at[1]) : 0;
  }
  const before = text.slice(0, pos).split("\n");
  return { message: tidyMessage(raw), line: before.length, column: before[before.length - 1].length + 1 };
}

const tidyMessage = (raw: string) =>
  raw
    .replace(/^JSON\.parse: /, "")
    .replace(/^JSON Parse error: /, "")
    .replace(/ in JSON at position \d+[\s\S]*$/, "")
    .replace(/, "[\s\S]*" is not valid JSON$/, "")
    .replace(/ at line \d+ column \d+ of the JSON data$/, "")
    .replace(/^SyntaxError: /, "");

/* --- Internal helper: number-roll --- */
/* ─────────────────────────────────────────────────────────
 * NUMBER ROLL: numbers that change like an odometer
 *
 *   rolling   each digit is a column that rolls to its new
 *             value, in the direction the number moved: going
 *             up, a 9 rolls on to 0 instead of spinning back
 *   places    new places slide open from nothing; lost ones
 *             fold away
 *   format    anything Intl.NumberFormat does: currency,
 *             percent, compact ("1.2K"), decimals
 *
 * The real number is always there as text for screen readers
 * and copy and paste; the columns are only what you see.
 * ───────────────────────────────────────────────────────── */

interface NumberRollProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  value: number;
  /** Intl.NumberFormat options, e.g. { style: "currency", currency: "USD" }. */
  format?: Intl.NumberFormatOptions;
  /** Format in this locale everywhere. Without it, a server render and hydration use en-US and the visitor's locale takes over after mount. */
  locales?: string | string[];
  prefix?: string;
  suffix?: string;
  /** Start from this value and roll to `value` once mounted, e.g. 0 for stats. */
  from?: number;
  /** Roll duration in ms. */
  duration?: number;
  /** Always roll this way, e.g. "down" for a countdown's seconds, which wrap from 00 to 59. Defaults to the way the number moved. */
  direction?: "up" | "down";
}

type Column = { key: string; char: string; digit: number | null };

const __number_roll_EASE = "cubic-bezier(0.16,1,0.3,1)";
const SETS = 5; // the strip repeats 0–9 five times so a roll never runs out of digits
const MIDDLE = 20;
/** The strip as one text node, a digit a line: fifty lines, but one element to lay out instead of fifty. */
const STRIP = Array.from({ length: SETS * 10 }, (_, i) => i % 10).join("\n");

const __number_roll_reducedQuery = "(prefers-reduced-motion: reduce)";
const __number_roll_subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(__number_roll_reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const __number_roll_useReducedMotion = () =>
  React.useSyncExternalStore(__number_roll_subscribeReduced, () => window.matchMedia(__number_roll_reducedQuery).matches, () => false);

// Without `locales`, the server and the visitor's browser can format the same number differently ("$29" in Node,
// "US$29" in an en-GB browser) and hydration would fail. So the server render and the hydrating render share one
// fixed locale, and the visitor's own takes over straight after; a client-only mount uses the visitor's from the start.
const HYDRATION_LOCALE = "en-US";
const subscribeNothing = () => () => {};
const useHydrated = () =>
  React.useSyncExternalStore(subscribeNothing, () => true, () => false);

/** Digits are keyed by their place counted from the right, so the units column stays the units column. */
function columns(text: string): Column[] {
  const chars = [...text];
  const seen = new Map<string, number>();
  let place = 0;
  const out: Column[] = [];
  for (let i = chars.length - 1; i >= 0; i--) {
    const char = chars[i];
    if (/\d/.test(char)) out.push({ key: `d${place++}`, char, digit: Number(char) });
    else {
      // Symbols are keyed by how many of the same symbol sit to their right, so a comma that shifts is the same comma.
      const n = seen.get(char) ?? 0;
      seen.set(char, n + 1);
      out.push({ key: `s${char}${n}`, char, digit: null });
    }
  }
  return out.reverse();
}

// Memoised: a parent that re-renders with the same number doesn't rebuild the strips.
const Digit = React.memo(function Digit({ digit, trend, duration, reduced, rollIn }: { digit: number; trend: number; duration: number; reduced: boolean; rollIn: boolean }) {
  // Where the strip starts: a digit that arrives after the first paint rolls in from 0. The strip's position from then on
  // lives in a ref and goes straight to the element, so a roll never re-renders and React never undoes the rebase below.
  const [start] = React.useState(() => MIDDLE + (rollIn ? 0 : digit));
  const posRef = React.useRef(start);
  const stripRef = React.useRef<HTMLSpanElement>(null);

  const place = React.useCallback(
    (pos: number, animate: boolean) => {
      const strip = stripRef.current;
      if (!strip) return;
      strip.style.transition = animate ? `transform ${duration}ms ${__number_roll_EASE}` : "none";
      strip.style.transform = `translateY(${(-pos * 100) / (SETS * 10)}%)`;
    },
    [duration],
  );

  React.useLayoutEffect(() => {
    const current = posRef.current;
    const showing = ((current % 10) + 10) % 10;
    if (showing === digit) return;
    if (reduced) {
      posRef.current = MIDDLE + digit;
      place(posRef.current, false);
      return;
    }
    const up = trend > 0 || (trend === 0 && digit > showing);
    let target = up ? current + ((digit - showing + 10) % 10) : current - ((showing - digit + 10) % 10);
    // Values arriving faster than a roll (a progress percent) never let it re-centre, so before it runs off the strip,
    // jump the strip back by whole sets mid-roll (it looks identical) and roll on from there.
    if (target < 10 || target > SETS * 10 - 11) {
      const shift = Math.round((target - MIDDLE) / 10) * 10;
      const strip = stripRef.current;
      if (strip?.offsetHeight) {
        let visual = current;
        try {
          visual = -new DOMMatrixReadOnly(getComputedStyle(strip).transform).m42 / (strip.offsetHeight / (SETS * 10));
        } catch {}
        strip.style.transition = "none";
        strip.style.transform = `translateY(${(-(visual - shift) * 100) / (SETS * 10)}%)`;
        void strip.offsetHeight;
      }
      target -= shift;
    }
    posRef.current = target;
    place(target, true);
  }, [digit, trend, reduced, place]);

  // After a roll, quietly re-centre on the middle set so the next roll always has room.
  const settle = () => {
    posRef.current = MIDDLE + (((posRef.current % 10) + 10) % 10);
    place(posRef.current, false);
  };

  return (
    <span className="relative inline-block [clip-path:inset(0)]">
      <span className="invisible">{digit}</span>
      <span
        ref={stripRef}
        aria-hidden="true"
        onTransitionEnd={settle}
        className="absolute inset-x-0 top-0 block whitespace-pre text-center"
        style={{ transform: `translateY(${(-start * 100) / (SETS * 10)}%)` }}
      >
        {STRIP}
      </span>
    </span>
  );
});

/** A place that appeared after the first paint slides open; places that were there from the start just sit. */
function Place({ enter, children }: { enter: boolean; children: React.ReactNode }) {
  const [entering] = React.useState(enter);
  return (
    <span className={`inline-block ${entering ? "[clip-path:inset(0)] animate-[ui-col-in_500ms_cubic-bezier(0.16,1,0.3,1)_both]" : ""}`}>
      {children}
    </span>
  );
}

const NOTHING_NEW: ReadonlySet<string> = new Set();

function NumberRoll({ value, format, locales, prefix = "", suffix = "", from, duration = 900, direction, className = "", ...props }: NumberRollProps) {
  const reduced = __number_roll_useReducedMotion();
  const [shown, setShown] = React.useState(from ?? value);

  // Roll from `from` to the real value once on screen (a frame later, so the start is painted).
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const hydrated = useHydrated();
  const locale = locales ?? (hydrated ? undefined : HYDRATION_LOCALE);
  const localeKey = String(locale);
  const formatter = React.useMemo(() => new Intl.NumberFormat(locale, format), [localeKey, format && JSON.stringify(format)]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = `${prefix}${formatter.format(shown)}${suffix}`;
  const cols = React.useMemo(() => columns(text), [text]);

  // What changed since the last number: places that are new (they slide open and roll in from 0), places that are gone
  // (they fold away) and which way it moved. Worked out while rendering, from the last columns kept in state.
  // A change of locale (the visitor's taking over after hydration) isn't a change of number, so it swaps in place.
  const [last, setLast] = React.useState({ text, cols, shown, localeKey, snap: false, moved: 0, entering: NOTHING_NEW, leaving: [] as Column[] });
  let view = last;
  if (last.text !== text || last.shown !== shown || last.localeKey !== localeKey) {
    const before = new Set(last.cols.map((c) => c.key));
    const after = new Set(cols.map((c) => c.key));
    const snap = last.localeKey !== localeKey && last.shown === shown;
    view = {
      text,
      cols,
      shown,
      localeKey,
      snap,
      moved: Math.sign(shown - last.shown),
      entering: snap ? NOTHING_NEW : new Set(cols.filter((c) => !before.has(c.key)).map((c) => c.key)),
      leaving: reduced || snap ? [] : last.cols.filter((c) => !after.has(c.key)),
    };
    setLast(view);
  }
  const still = reduced || view.snap;
  const trend = direction === "up" ? 1 : direction === "down" ? -1 : view.moved;

  // Lost places are drawn folding away for as long as the fold takes.
  React.useEffect(() => {
    if (!last.leaving.length) return;
    const timer = window.setTimeout(() => setLast((l) => ({ ...l, leaving: [] })), 420);
    return () => window.clearTimeout(timer);
  }, [last.leaving]);

  return (
    <span className={`inline-flex tabular-nums ${className}`} {...props}>
      <span className="sr-only">{`${prefix}${formatter.format(value)}${suffix}`}</span>
      <span aria-hidden="true" className="inline-flex items-baseline whitespace-pre">
        {view.leaving.map((c) => (
          <span key={`out-${c.key}`} className="inline-block [clip-path:inset(0)] animate-[ui-col-out_400ms_cubic-bezier(0.16,1,0.3,1)_forwards]">
            {c.char}
          </span>
        ))}
        {cols.map((c) => {
          const isNew = view.entering.has(c.key);
          return (
            <Place key={c.key} enter={isNew && !still}>
              {c.digit === null ? c.char : <Digit digit={c.digit} trend={trend} duration={duration} reduced={still} rollIn={isNew} />}
            </Place>
          );
        })}
      </span>
    </span>
  );
}

/* --- Internal helper: text-morph --- */
/* ─────────────────────────────────────────────────────────
 * TEXT MORPH: text that changes the way it should
 *
 *   shared   letters both texts share stay alive and slide to
 *            their new place ("Save" → "Saving" keeps "Sav")
 *   new      letters that weren't there rise in out of a blur,
 *            one after another
 *   gone     letters that leave lift away and blur out where
 *            they stood
 *   width    the box eases to its new width, so a button or
 *            pill holding it resizes with it
 *
 * Texts with little in common crossfade as a whole instead of
 * flinging single letters across. The real text is always
 * there for screen readers.
 * ───────────────────────────────────────────────────────── */

interface TextMorphProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  children: string;
  /** Morph time in ms. */
  duration?: number;
  /** Where new letters come from: below ("up") or above ("down"). */
  direction?: "up" | "down";
  /** Ease the box's width too; turn off for text that wraps. */
  animateWidth?: boolean;
}

type Glyph = { key: number; char: string };
type Leaving = Glyph & { x: number; y: number };

const __text_morph_EASE = "cubic-bezier(0.16,1,0.3,1)";

const __text_morph_reducedQuery = "(prefers-reduced-motion: reduce)";
const __text_morph_subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(__text_morph_reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const __text_morph_useReducedMotion = () =>
  React.useSyncExternalStore(
    __text_morph_subscribeReduced,
    () => window.matchMedia(__text_morph_reducedQuery).matches,
    () => false,
  );

/** Keep the letters two texts share (longest common subsequence); everything else is new. */
function morph(previous: Glyph[], text: string, nextKey: () => number): Glyph[] {
  const a = previous.map((g) => g.char);
  const b = Array.from(text);
  const fresh = () => b.map((char) => ({ key: nextKey(), char }));
  if (!a.length || !b.length) return fresh();

  const dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);

  // Too little in common reads as two different words: crossfade them instead.
  if (dp[0][0] < Math.min(a.length, b.length) * 0.5) return fresh();

  const out: Glyph[] = [];
  let i = 0;
  let j = 0;
  while (j < b.length) {
    if (i < a.length && a[i] === b[j]) {
      out.push(previous[i++]);
      j++;
    } else if (i < a.length && dp[i + 1][j] >= dp[i][j + 1]) i++;
    else out.push({ key: nextKey(), char: b[j++] });
  }
  return out;
}

function LeavingGlyph({ glyph, lift, duration, onDone }: { glyph: Leaving; lift: number; duration: number; onDone: (key: number) => void }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const animation = el.animate(
      [
        { opacity: 1, filter: "blur(0px)", transform: "none" },
        { opacity: 0, filter: "blur(4px)", transform: `translateY(${lift}em)` },
      ],
      { duration: duration * 0.6, easing: __text_morph_EASE, fill: "forwards" },
    );
    animation.onfinish = () => onDone(glyph.key);
    return () => animation.cancel();
  }, [glyph.key, lift, duration, onDone]);
  return (
    <span ref={ref} aria-hidden="true" className="pointer-events-none absolute whitespace-pre" style={{ left: glyph.x, top: glyph.y }}>
      {glyph.char}
    </span>
  );
}

function TextMorph({ children: text, duration = 460, direction = "up", animateWidth = true, className = "", ...props }: TextMorphProps) {
  const reduced = __text_morph_useReducedMotion();
  const counter = React.useRef(text.length);
  const nextKey = React.useCallback(() => ++counter.current, []);
  const [glyphs, setGlyphs] = React.useState<Glyph[]>(() => Array.from(text).map((char, i) => ({ key: i + 1, char })));
  const [leaving, setLeaving] = React.useState<Leaving[]>([]);
  const rootRef = React.useRef<HTMLSpanElement>(null);
  const els = React.useRef(new Map<number, HTMLSpanElement>());
  const before = React.useRef<{ at: Map<number, { x: number; y: number }>; width: number } | null>(null);
  const rise = direction === "up" ? 0.35 : -0.35;

  // 1. The text changed: note where every letter stands, then work out which letters stay.
  React.useLayoutEffect(() => {
    if (text === glyphs.map((g) => g.char).join("")) return;
    const root = rootRef.current;
    if (!root || reduced) {
      setLeaving([]);
      setGlyphs(Array.from(text).map((char) => ({ key: nextKey(), char })));
      return;
    }
    const box = root.getBoundingClientRect();
    const at = new Map<number, { x: number; y: number }>();
    els.current.forEach((el, key) => {
      const r = el.getBoundingClientRect();
      at.set(key, { x: r.left - box.left, y: r.top - box.top });
    });
    before.current = { at, width: box.width };
    const next = morph(glyphs, text, nextKey);
    const kept = new Set(next.map((g) => g.key));
    setLeaving((l) => [...l, ...glyphs.filter((g) => !kept.has(g.key)).map((g) => ({ ...g, ...(at.get(g.key) ?? { x: 0, y: 0 }) }))]);
    setGlyphs(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, reduced]);

  // 2. The new letters are in place: glide the ones that stayed, raise the new ones, ease the width.
  React.useLayoutEffect(() => {
    const prev = before.current;
    const root = rootRef.current;
    if (!prev || !root) return;
    before.current = null;
    const box = root.getBoundingClientRect();
    let order = 0;
    for (const g of glyphs) {
      const el = els.current.get(g.key);
      if (!el) continue;
      const from = prev.at.get(g.key);
      if (from) {
        const r = el.getBoundingClientRect();
        const dx = from.x - (r.left - box.left);
        const dy = from.y - (r.top - box.top);
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)
          el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration, easing: __text_morph_EASE });
      } else {
        el.animate(
          [
            { opacity: 0, filter: "blur(4px)", transform: `translateY(${rise}em)` },
            { opacity: 1, filter: "blur(0px)", transform: "none" },
          ],
          { duration, easing: __text_morph_EASE, delay: Math.min(order++ * 16, 160), fill: "backwards" },
        );
      }
    }
    if (animateWidth && Math.abs(prev.width - box.width) > 0.5) {
      // Hold the words on one line while the box is narrower than them, or "No credits left" would wrap mid-morph.
      root.style.whiteSpace = "nowrap";
      const resize = root.animate([{ width: `${prev.width}px` }, { width: `${box.width}px` }], { duration, easing: __text_morph_EASE });
      resize.onfinish = resize.oncancel = () => {
        root.style.whiteSpace = "";
      };
    }
  }, [glyphs, duration, rise, animateWidth]);

  const done = React.useCallback((key: number) => setLeaving((l) => l.filter((g) => g.key !== key)), []);

  // Words stay unbroken; lines may only wrap at spaces.
  const words: Glyph[][] = [];
  for (const g of glyphs) {
    if (g.char === " " || !words.length || words[words.length - 1][0]?.char === " ") words.push([g]);
    else words[words.length - 1].push(g);
  }

  return (
    <span ref={rootRef} className={`relative inline-block ${className}`} {...props}>
      <span className="sr-only">{text}</span>
      {words.map((word, w) => (
        <span key={w} aria-hidden="true" className="inline-block whitespace-pre">
          {word.map((g) => (
            <span
              key={g.key}
              ref={(el) => {
                if (el) els.current.set(g.key, el);
                else els.current.delete(g.key);
              }}
              className="inline-block"
            >
              {g.char}
            </span>
          ))}
        </span>
      ))}
      {leaving.map((g) => (
        <LeavingGlyph key={`out-${g.key}`} glyph={g} lift={-rise} duration={duration} onDone={done} />
      ))}
    </span>
  );
}

/* --- Internal helper: status-button --- */
/* ─────────────────────────────────────────────────────────
 * STATUS BUTTON: a button that tells you what happened
 *
 *   idle     "Save", with an optional icon
 *   pending  a spinner opens in; the label morphs to "Saving"
 *   success  a check draws itself; "Saved"
 *   error    the button gives a small shake; "Try again"
 *
 * Every change is one motion: the icon slot opens and closes,
 * icons swap through a blur, letters the labels share stay put
 * and the button's width eases to fit.
 * ───────────────────────────────────────────────────────── */

type ActionStatus = "idle" | "pending" | "success" | "error";

interface StatusButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  status?: ActionStatus;
  /** Labels per state; defaults to Save, Saving, Saved, Try again. */
  labels?: Partial<Record<ActionStatus, string>>;
  /** Shown before the label while idle. */
  icon?: React.ReactNode;
  variant?: "primary" | "outline" | "ghost";
  /** "sm" is 28px tall, for toolbars and headers. */
  size?: "default" | "sm";
  /** Called this long after success (ms), e.g. to go back to idle. */
  onReset?: () => void;
  resetAfter?: number;
}

const LABELS: Record<ActionStatus, string> = { idle: "Save", pending: "Saving", success: "Saved", error: "Try again" };
const __status_button_EASE = "cubic-bezier(0.16,1,0.3,1)";
const __status_button_FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const __status_button_reducedQuery = "(prefers-reduced-motion: reduce)";
const __status_button_subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(__status_button_reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const __status_button_useReducedMotion = () =>
  React.useSyncExternalStore(
    __status_button_subscribeReduced,
    () => window.matchMedia(__status_button_reducedQuery).matches,
    () => false,
  );

function Check({ drawn, reduced }: { drawn: boolean; reduced: boolean }) {
  return (
    <svg viewBox="0 0 16 16" fill="none">
      <path
        d="M3.5 8.5 6.5 11.5 12.5 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        style={{ strokeDashoffset: drawn ? 0 : 1, transition: drawn && !reduced ? `stroke-dashoffset 420ms ${__status_button_EASE} 120ms` : "none" }}
      />
    </svg>
  );
}

function Alert() {
  return (
    <svg viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 4.75v3.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="8" cy="11" r="1" fill="currentColor" />
    </svg>
  );
}

function StatusButton({
  status = "idle",
  labels,
  icon,
  variant = "primary",
  size = "default",
  onReset,
  resetAfter = 1800,
  className = "",
  onClick,
  ...props
}: StatusButtonProps) {
  const reduced = __status_button_useReducedMotion();
  const ref = React.useRef<HTMLButtonElement>(null);
  const label = { ...LABELS, ...labels }[status];
  const showIcon = status !== "idle" || Boolean(icon);
  const busy = status === "pending";
  const sm = size === "sm";
  const iconSize = sm ? 14 : 16;

  // A short shake when it fails: the eye catches it even if you looked away.
  React.useEffect(() => {
    if (status !== "error" || reduced) return;
    ref.current?.animate(
      [{ transform: "none" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(-2px)" }, { transform: "none" }],
      { duration: 380, easing: "ease-out" },
    );
  }, [status, reduced]);

  React.useEffect(() => {
    if (status !== "success" || !onReset) return;
    const timer = window.setTimeout(onReset, resetAfter);
    return () => window.clearTimeout(timer);
  }, [status, onReset, resetAfter]);

  const tone =
    status === "error"
      ? "bg-red-500/10 text-red-600 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-red-500)_30%,transparent)] dark:text-red-400"
      : variant === "primary"
        ? "bg-primary text-primary-foreground hover:bg-primary/90"
        : variant === "ghost"
          ? `hover:bg-accent hover:text-foreground ${status === "idle" ? "text-muted-foreground" : "text-foreground"}`
          : "text-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:bg-accent";

  const icons: Record<ActionStatus, React.ReactNode> = {
    idle: icon,
    // Spins only while pending, so a hidden spinner never keeps the page busy.
    pending: (
      <span
        className={`${sm ? "size-3" : "size-3.5"} rounded-full border-[1.5px] border-current border-t-transparent opacity-80 motion-reduce:animate-none ${status === "pending" ? "animate-spin" : ""}`}
      />
    ),
    success: <Check drawn={status === "success"} reduced={reduced} />,
    error: <Alert />,
  };

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        onClick={(e) => {
          if (busy) return e.preventDefault();
          onClick?.(e);
        }}
        className={`cursor-pointer disabled:cursor-default aria-disabled:cursor-default inline-flex items-center justify-center whitespace-nowrap rounded-full font-medium transition-[background-color,color,box-shadow,scale,padding] duration-300 active:scale-[0.97] motion-reduce:active:scale-100 ${
          sm ? `h-7 text-[12px] ${variant === "ghost" ? "px-2.5" : "px-3"}` : "h-9 px-4 text-[13px]"
        } ${__status_button_FOCUS} ${tone} ${className}`}
        {...props}
      >
        <span
          aria-hidden="true"
          className={`relative flex shrink-0 items-center justify-center ${sm ? "h-3.5 [&_svg]:size-3.5" : "h-4 [&_svg]:size-4"}`}
          style={{
            width: showIcon ? iconSize : 0,
            marginRight: showIcon ? (sm ? 5 : 6) : 0,
            transition: reduced ? "none" : `width 380ms ${__status_button_EASE}, margin 380ms ${__status_button_EASE}`,
          }}
        >
          {(Object.keys(icons) as ActionStatus[]).map((s) => (
            <span
              key={s}
              className="absolute inset-0 flex items-center justify-center"
              style={{
                opacity: s === status ? 1 : 0,
                transform: s === status ? "none" : "scale(0.6)",
                filter: s === status ? "none" : "blur(3px)",
                transition: reduced ? "none" : `opacity 260ms ${__status_button_EASE}, transform 380ms ${__status_button_EASE}, filter 260ms ${__status_button_EASE}`,
              }}
            >
              {icons[s]}
            </span>
          ))}
        </span>
        <TextMorph>{label}</TextMorph>
      </button>
      {/* Outside the button, so the announcement isn't read as part of its name. */}
      <span className="sr-only" role="status">
        {status === "idle" ? "" : label}
      </span>
    </>
  );
}

/* ─────────────────────────────────────────────────────────
 * JSON INSPECTOR: a payload you can read, search and quote
 *
 *   fold      objects and arrays open and close by height, the
 *             chevron turns; closed ones show what's inside
 *             ({ id, amount, … } or 12 items)
 *   search    every key and value that matches; the branches
 *             above them unfold, the count rolls, Enter steps
 *             from match to match and scrolls to it
 *   path      the row you're on is written out below, morphing
 *             letter by letter as you move (data.lines[0].id),
 *             ready to copy along with its value
 *   read      the row you're on shows its whole string, and
 *             timestamps say when they are
 *   diff      give it the value before: added, removed and
 *             changed keys are marked, old values sit struck
 *             through beside the new, and what didn't change
 *             folds into "12 unchanged"
 *   broken    text that isn't JSON points at the line and column
 *
 * It's a tree for the keyboard: arrows move and open, Home and
 * End jump, / searches, ⌘C copies the value you're on.
 * ───────────────────────────────────────────────────────── */

export interface JsonInspectorProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** A value to show. */
  data?: unknown;
  /** Or JSON text; if it doesn't parse, the error is shown where it is. */
  text?: string;
  /** The value before: shows how it became `data`. */
  compare?: unknown;
  /** In a diff, match array items by this key ("id") instead of by position. */
  arrayKey?: string;
  /** Levels open at first. */
  expandDepth?: number;
  /** Shown at the top left, e.g. the event name. */
  title?: React.ReactNode;
  /** Height of the scrolling body in px. */
  maxHeight?: number;
  /** How paths are written when copied. */
  pathStyle?: "js" | "jq";
  /** Accessible name of the tree. */
  label?: string;
  /** Start with this search, e.g. from a "find in payload" link. */
  defaultQuery?: string;
}

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const CHUNK = 100;
const INDENT = 14;
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
// GitHub's palette for light and dark, as in Code block.
const TONE = {
  string: "text-[#0a3069] dark:text-[#a5d6ff]",
  number: "text-[#0550ae] dark:text-[#79c0ff]",
  boolean: "text-[#cf222e] dark:text-[#ff7b72]",
  null: "italic text-muted-foreground",
};

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  React.useSyncExternalStore(subscribeReduced, () => window.matchMedia(reducedQuery).matches, () => false);

const isContainer = (n: JsonNode) => n.children !== undefined;
const removedIndex = (k: JsonKey) => (typeof k === "string" && /^\d+ \(removed\)$/.test(k) ? parseInt(k) : k);

function valueAt(value: unknown, path: JsonKey[]) {
  let v = value;
  for (const k of path) {
    if (v === null || typeof v !== "object") return undefined;
    v = (v as Record<string | number, unknown>)[removedIndex(k)];
  }
  return v;
}

const TIME_KEY = /(^|_)(at|created|updated|date|time|timestamp|period_start|period_end|expires|due)($|_)/i;
/** When a value is a moment: an ISO string, or Unix seconds under a key that sounds like a time. */
function when(node: JsonNode): string | null {
  const v = node.value;
  let date: Date | null = null;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) date = new Date(v);
  else if (typeof v === "number" && typeof node.key === "string" && TIME_KEY.test(node.key) && v > 9e8 && v < 4e9) date = new Date(v * 1000);
  else if (typeof v === "number" && typeof node.key === "string" && TIME_KEY.test(node.key) && v > 9e11 && v < 4e12) date = new Date(v);
  if (!date || isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function Marked({ text, query, current }: { text: string; query: string; current: boolean }) {
  const q = query.trim().toLowerCase();
  if (!q) return <>{text}</>;
  const lower = text.toLowerCase();
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (let i = lower.indexOf(q); i !== -1; i = lower.indexOf(q, i + q.length)) {
    if (i > at) parts.push(text.slice(at, i));
    parts.push(
      <mark key={i} className={`rounded-[3px] text-inherit ${current ? "bg-primary/30 shadow-[0_0_0_1px_color-mix(in_oklab,var(--primary)_55%,transparent)]" : "bg-primary/15"}`}>
        {text.slice(i, i + q.length)}
      </mark>,
    );
    at = i + q.length;
  }
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

function Value({ node, query, current, before }: { node: JsonNode; query: string; current: boolean; before?: boolean }) {
  const v = before ? node.before : node.value;
  const kind = before ? (node.beforeKind ?? node.kind) : node.kind;
  if (kind === "object" || kind === "array") return <span className="text-muted-foreground">{String(v)}</span>;
  if (kind === "string" && !before) return <span className={TONE.string}>“<Marked text={String(v)} query={query} current={current} />”</span>;
  if (kind === "string") return <span className={TONE.string}>“{String(v)}”</span>;
  const tone = kind === "null" ? TONE.null : kind === "boolean" ? TONE.boolean : TONE.number;
  return <span className={tone}>{before ? String(v) : <Marked text={String(v)} query={query} current={current} />}</span>;
}

function preview(node: JsonNode) {
  if (node.kind === "array") return `${node.size} ${node.size === 1 ? "item" : "items"}`;
  const keys = (node.children ?? []).slice(0, 3).map((c) => String(c.key));
  return `{ ${keys.join(", ")}${(node.size ?? 0) > 3 ? ", …" : ""} }`;
}

function Chevron({ open, reduced }: { open: boolean; reduced: boolean }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-3 text-muted-foreground" style={{ transform: open ? "rotate(90deg)" : "none", transition: reduced ? "none" : `transform 260ms ${EASE}` }}>
      <path d="M6.25 4.5 9.75 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A block that opens and closes by height; its children stay mounted once shown, so closing animates too. */
function Fold({ open, reduced, children, id }: { open: boolean; reduced: boolean; children: React.ReactNode; id?: string }) {
  const [kept, setKept] = React.useState(children);
  if (open && kept !== children) {
    setKept(children);
  }
  return (
    <div
      id={id}
      role="group"
      className="grid"
      style={{ gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0, transition: reduced ? "none" : `grid-template-rows 280ms ${EASE}, opacity ${open ? 240 : 140}ms ${EASE}` }}
      inert={!open || undefined}
    >
      <div className="min-h-0 overflow-hidden">{open ? children : kept}</div>
    </div>
  );
}

export function JsonInspector({
  data,
  text,
  compare,
  arrayKey,
  expandDepth = 2,
  title,
  maxHeight = 360,
  pathStyle = "js",
  label = "JSON",
  defaultQuery = "",
  className = "",
  ...props
}: JsonInspectorProps) {
  const uid = React.useId();
  const reduced = useReducedMotion();
  const diff = compare !== undefined;

  // The value: given, or parsed from text.
  const parsed = React.useMemo(() => {
    if (text === undefined) return { ok: true as const, value: data };
    try {
      return { ok: true as const, value: JSON.parse(text) as unknown };
    } catch (err) {
      return { ok: false as const, error: parseError(text, err) };
    }
  }, [text, data]);
  const value = parsed.ok ? parsed.value : undefined;
  const root = React.useMemo(() => (diff ? diffTree(compare, value, { arrayKey }) : buildTree(value)), [diff, compare, value, arrayKey]);
  const { all, parent } = React.useMemo(() => flatten(root), [root]);
  const byId = React.useMemo(() => new Map(all.map((n) => [n.id, n])), [all]);

  const initialOpen = React.useCallback(() => {
    const open = new Set<string>();
    for (const n of all) if (isContainer(n) && (diff ? n.change === "changed" && n.children?.length : n.depth < expandDepth)) open.add(n.id);
    open.add(root.id);
    return open;
  }, [all, diff, expandDepth, root.id]);

  const [expanded, setExpanded] = React.useState(initialOpen);
  const [seenRoot, setSeenRoot] = React.useState(root);
  const [focusId, setFocusId] = React.useState(root.id);
  const [query, setQuery] = React.useState(defaultQuery);
  const [typed, setTyped] = React.useState(defaultQuery);
  const [matchIndex, setMatchIndex] = React.useState(0);
  const [onlyChanges, setOnlyChanges] = React.useState(true);
  const [showSame, setShowSame] = React.useState<Set<string>>(() => new Set());
  const [chunks, setChunks] = React.useState<Map<string, number>>(() => new Map());
  const [copied, setCopied] = React.useState<{ path: ActionStatus; value: ActionStatus }>({ path: "idle", value: "idle" });
  const [announce, setAnnounce] = React.useState("");
  const [keyed, setKeyed] = React.useState(false);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const rowRefs = React.useRef(new Map<string, HTMLDivElement>());

  // New data: start again from its own first view.
  if (root !== seenRoot) {
    setSeenRoot(root);
    setExpanded(initialOpen());
    setFocusId(root.id);
    setShowSame(new Set());
    setChunks(new Map());
  }

  // Typing settles before it searches.
  React.useEffect(() => {
    const t = window.setTimeout(() => setQuery(typed), 120);
    return () => window.clearTimeout(t);
  }, [typed]);

  const matches = React.useMemo(() => searchTree(all, query), [all, query]);
  const current = matches.length ? matches[Math.min(matchIndex, matches.length - 1)] : null;
  const [seenCurrent, setSeenCurrent] = React.useState<string | null>(null);
  if (current !== seenCurrent) {
    setSeenCurrent(current);
    if (current) setFocusId(current);
  }
  // The branches above every match open while you search.
  const forced = React.useMemo(() => {
    const out = new Set<string>();
    for (const id of matches) for (let p = parent.get(id); p; p = parent.get(p)) out.add(p);
    return out;
  }, [matches, parent]);
  const isOpen = (id: string) => expanded.has(id) || forced.has(id);

  // A match that sits past a "show more" or among hidden unchanged keys is shown too.
  const matchSet = React.useMemo(() => new Set(matches), [matches]);
  const hiddenSame = (n: JsonNode, p: JsonNode) => diff && onlyChanges && n.change === "same" && !showSame.has(p.id) && !forced.has(n.id) && !matchSet.has(n.id);
  const shownChildren = (n: JsonNode) => {
    const kids = (n.children ?? []).filter((c) => !hiddenSame(c, n));
    const limit = chunks.get(n.id) ?? CHUNK;
    const needed = kids.findIndex((c, i) => i >= limit && (c.id === current || forced.has(c.id)));
    return kids.slice(0, Math.max(limit, needed + 1));
  };

  /** Where a row's key starts, so brackets and "show more" line up with it. */
  const keyStart = (depth: number) => 6 + depth * INDENT + (diff ? 12 : 0) + 18;

  // Rows in the order the keyboard walks them.
  const order = React.useMemo(() => {
    const out: string[] = [];
    const walk = (n: JsonNode) => {
      out.push(n.id);
      if (isContainer(n) && isOpen(n.id)) shownChildren(n).forEach(walk);
    };
    walk(root);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, expanded, forced, onlyChanges, showSame, chunks, current]);

  const toggle = (id: string, open?: boolean) => {
    setExpanded((s) => {
      const next = new Set(s);
      if (open ?? !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const move = (id: string, scroll = true) => {
    setFocusId(id);
    const row = rowRefs.current.get(id);
    row?.focus({ preventScroll: !scroll });
  };

  // Stepping through matches brings each one into view.
  React.useEffect(() => {
    if (!current) return;
    const frame = requestAnimationFrame(() => {
      const row = rowRefs.current.get(current);
      const scroller = scrollerRef.current;
      if (!row || !scroller) return;
      const top = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      if (top < scroller.scrollTop + 8 || top + row.offsetHeight > scroller.scrollTop + scroller.clientHeight - 8)
        scroller.scrollTo({ top: Math.max(0, top - scroller.clientHeight / 3), behavior: reduced ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [current, reduced]);

  React.useEffect(() => {
    if (!query) return;
    const t = window.setTimeout(() => setAnnounce(matches.length ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}` : "No matches"), 300);
    return () => window.clearTimeout(t);
  }, [matches.length, query]);

  const step = (dir: 1 | -1) => {
    if (!matches.length) return;
    setMatchIndex((i) => (Math.min(i, matches.length - 1) + dir + matches.length) % matches.length);
  };

  const focused = byId.get(focusId) ?? root;
  const focusPath = formatPath(focused.path, pathStyle);
  const focusValue = () => {
    const from = focused.change === "removed" ? compare : value;
    const v = focused.path.length ? valueAt(from, focused.path) : from;
    return typeof v === "string" ? v : JSON.stringify(v, null, 2);
  };

  const copy = async (what: "path" | "value") => {
    try {
      await navigator.clipboard.writeText(what === "path" ? focusPath : (focusValue() ?? ""));
      setCopied((c) => ({ ...c, [what]: "success" }));
      setAnnounce(what === "path" ? `Copied ${focusPath}` : "Copied the value");
    } catch {
      setCopied((c) => ({ ...c, [what]: "error" }));
    }
  };

  const onTreeKey = (e: React.KeyboardEvent) => {
    setKeyed(true);
    const at = order.indexOf(focusId);
    const n = focused;
    if (e.key === "ArrowDown" && at < order.length - 1) move(order[at + 1]);
    else if (e.key === "ArrowUp" && at > 0) move(order[at - 1]);
    else if (e.key === "Home") move(order[0]);
    else if (e.key === "End") move(order[order.length - 1]);
    else if (e.key === "ArrowRight" && isContainer(n)) {
      if (!isOpen(n.id)) toggle(n.id, true);
      else if (order[at + 1] && parent.get(order[at + 1]) === n.id) move(order[at + 1]);
    } else if (e.key === "ArrowLeft") {
      if (isContainer(n) && isOpen(n.id) && !forced.has(n.id)) toggle(n.id, false);
      else if (parent.get(n.id)) move(parent.get(n.id)!);
    } else if ((e.key === "Enter" || e.key === " ") && isContainer(n)) toggle(n.id);
    else if (e.key === "/" ) {
      searchRef.current?.focus();
      searchRef.current?.select();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c" && !window.getSelection()?.toString()) {
      void copy("value");
    } else return;
    e.preventDefault();
  };

  const allOpen = all.every((n) => !isContainer(n) || expanded.has(n.id));
  const counts = root.counts ?? { added: 0, removed: 0, changed: 0 };

  /* ── Rows ── */

  const renderNode = (n: JsonNode, p: JsonNode | null, index: number, siblings: number): React.ReactNode => {
    const container = isContainer(n);
    const open = container && isOpen(n.id);
    const isFocus = n.id === focusId;
    const isMatch = n.id === current;
    const keyText = n.key === null ? null : String(removedIndex(n.key));
    const kids = container && open ? shownChildren(n) : [];
    const sameHidden = container && diff && onlyChanges && !showSame.has(n.id) ? (n.children ?? []).filter((c) => hiddenSame(c, n)).length : 0;
    const total = container ? (n.children ?? []).length - sameHidden : 0;
    const limit = chunks.get(n.id) ?? CHUNK;
    const moment = isFocus && !container ? when(n) : null;
    const removed = n.change === "removed";
    const sign = !diff ? null : n.change === "added" ? "+" : removed ? "−" : n.change === "changed" && !container ? "~" : "";
    const tint = n.change === "added" ? "bg-emerald-500/[0.07]" : removed ? "bg-red-500/[0.07]" : "";
    return (
      <React.Fragment key={n.id}>
        <div
          ref={(el) => {
            if (el) rowRefs.current.set(n.id, el);
            else rowRefs.current.delete(n.id);
          }}
          role="treeitem"
          data-id={n.id}
          aria-level={n.depth + 1}
          aria-setsize={siblings}
          aria-posinset={index + 1}
          aria-expanded={container ? open : undefined}
          aria-selected={isFocus}
          aria-owns={container && open ? `${uid}-g${n.id}` : undefined}
          aria-label={`${keyText ?? label}${container ? `, ${n.kind === "array" ? `${n.size} items` : `${n.size} keys`}` : `: ${String(n.value)}`}${removed ? ", removed" : n.change === "added" ? ", added" : !container && n.change === "changed" ? `, was ${String(n.before)}` : ""}`}
          tabIndex={isFocus ? 0 : -1}
          onClick={() => {
            setKeyed(false);
            setFocusId(n.id);
            if (container) toggle(n.id);
          }}
          onFocus={() => setFocusId(n.id)}
          className={`relative flex min-h-[24px] cursor-pointer items-start rounded-[7px] pr-2 font-mono text-[12px] leading-[24px] outline-none transition-colors duration-150 ${tint} ${
            isFocus ? (keyed ? "bg-accent shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--ring)_45%,transparent)]" : "bg-accent") : "hover:bg-accent/60"
          }`}
          style={{ paddingLeft: 6 + n.depth * INDENT }}
        >
          {/* Hairline guides for each level above this row. */}
          {Array.from({ length: n.depth }, (_, d) => (
            <span key={d} aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-border" style={{ left: 6 + d * INDENT + (diff ? 12 : 0) + 7 }} />
          ))}
          {diff && (
            <span aria-hidden="true" className={`w-3 shrink-0 text-center ${n.change === "added" ? "text-emerald-600 dark:text-emerald-400" : removed ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
              {sign}
            </span>
          )}
          <span aria-hidden="true" className="flex h-6 w-3.5 shrink-0 items-center justify-center">
            {container && <Chevron open={open} reduced={reduced} />}
          </span>
          <span className={`flex min-w-0 flex-1 gap-x-1.5 pl-1 ${isFocus && !container ? "flex-wrap" : ""}`}>
            {keyText !== null && (
              <span className={`shrink-0 ${typeof removedIndex(n.key!) === "number" ? "text-muted-foreground" : "text-foreground"} ${removed ? "line-through decoration-red-500/50" : ""}`}>
                {typeof n.key === "string" && !/^\d+ \(removed\)$/.test(n.key) ? <Marked text={keyText} query={query} current={isMatch} /> : keyText}
                <span className="text-muted-foreground">:</span>
              </span>
            )}
            {container ? (
              <span className="min-w-0 truncate text-muted-foreground">
                {open ? (n.kind === "array" ? "[" : "{") : preview(n)}
                {diff && !open && n.change === "changed" && (
                  <span className="ml-1.5 text-[11px]">
                    {n.counts && [n.counts.added ? `+${n.counts.added}` : "", n.counts.removed ? `−${n.counts.removed}` : "", n.counts.changed ? `~${n.counts.changed}` : ""].filter(Boolean).join(" ")}
                  </span>
                )}
              </span>
            ) : (
              <span className={`min-w-0 ${isFocus ? "whitespace-pre-wrap break-all" : "truncate"} ${removed ? "line-through decoration-red-500/50" : ""}`}>
                {n.change === "changed" && (
                  <>
                    <span className="line-through decoration-red-500/60 opacity-70">
                      <Value node={n} query={query} current={isMatch} before />
                    </span>
                    <span className="px-1.5 text-muted-foreground">→</span>
                  </>
                )}
                <Value node={n} query={query} current={isMatch} />
              </span>
            )}
            {moment && <span className="shrink-0 font-sans text-[11px] text-muted-foreground animate-[ui-fade-in_300ms_ease-out_both]">{moment}</span>}
          </span>
        </div>
        {container && (
          <Fold open={open} reduced={reduced} id={`${uid}-g${n.id}`}>
            {kids.map((c, i) => renderNode(c, n, i, kids.length))}
            {kids.length < total && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setChunks((m) => new Map(m).set(n.id, limit + CHUNK))}
                className="flex h-6 w-full cursor-pointer items-center rounded-[7px] text-left font-sans text-[11.5px] text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
                style={{ paddingLeft: keyStart(n.depth + 1) }}
              >
                Show {Math.min(CHUNK, total - kids.length)} more · {(total - kids.length).toLocaleString()} left
              </button>
            )}
            {sameHidden > 0 && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowSame((s) => new Set(s).add(n.id))}
                className="flex h-6 w-full cursor-pointer items-center rounded-[7px] text-left font-sans text-[11.5px] text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
                style={{ paddingLeft: keyStart(n.depth + 1) }}
              >
                {sameHidden} unchanged
              </button>
            )}
            <div aria-hidden="true" className="font-mono text-[12px] leading-[22px] text-muted-foreground" style={{ paddingLeft: keyStart(n.depth) }}>
              {n.kind === "array" ? "]" : "}"}
            </div>
          </Fold>
        )}
      </React.Fragment>
    );
  };

  /* ── Parse error ── */

  if (!parsed.ok) {
    const { message, line, column } = parsed.error;
    const lines = (text ?? "").split("\n");
    const from = Math.max(1, line - 2);
    const to = Math.min(lines.length, line + 2);
    return (
      <div className={`overflow-hidden rounded-[18px] border border-border bg-background text-foreground ${className}`} {...props}>
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5 text-[12.5px] text-red-600 dark:text-red-400" role="alert">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-3.5 shrink-0">
            <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
            <path d="M8 4.75v3.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            <circle cx="8" cy="11" r="1" fill="currentColor" />
          </svg>
          <span className="min-w-0">
            Not valid JSON: {message}. Line {line}, column {column}.
          </span>
        </div>
        <pre className="overflow-x-auto py-2 font-mono text-[12px] leading-[22px]">
          {lines.slice(from - 1, to).map((l, i) => {
            const n = from + i;
            const bad = n === line;
            return (
              <React.Fragment key={n}>
                <div className={`flex ${bad ? "bg-red-500/[0.07]" : ""}`}>
                  <span className="w-10 shrink-0 select-none pr-3 text-right text-muted-foreground">{n}</span>
                  <span className="whitespace-pre pr-4">{l || " "}</span>
                </div>
                {bad && (
                  <div className="flex text-red-600 dark:text-red-400" aria-hidden="true">
                    <span className="w-10 shrink-0" />
                    <span className="whitespace-pre">{" ".repeat(Math.max(0, column - 1))}^</span>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </pre>
      </div>
    );
  }

  /* ── The inspector ── */

  return (
    <div className={`@container overflow-hidden rounded-[18px] border border-border bg-background text-foreground ${className}`} {...props}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-border px-3 py-2">
        {/* The title keeps room to be read; the search wraps onto its own line before it truncates. */}
        {title && <div className="min-w-[min(100%,13rem)] flex-1 truncate text-[12.5px] font-medium">{title}</div>}
        {diff && (
          <div className="flex shrink-0 items-center gap-2 text-[11.5px] tabular-nums">
            {counts.changed > 0 && <span className="text-amber-700 dark:text-amber-400">{counts.changed} changed</span>}
            {counts.added > 0 && <span className="text-emerald-700 dark:text-emerald-400">{counts.added} added</span>}
            {counts.removed > 0 && <span className="text-red-600 dark:text-red-400">{counts.removed} removed</span>}
            {!counts.changed && !counts.added && !counts.removed && <span className="text-muted-foreground">No changes</span>}
          </div>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-1 @max-[460px]:w-full">
          <label className="relative flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-full px-2.5 shadow-[inset_0_0_0_1px_var(--border)] transition-shadow focus-within:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--ring)_55%,var(--border))] @min-[460px]:w-[190px] @min-[460px]:flex-none">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground">
              <circle cx="7" cy="7" r="4.25" stroke="currentColor" strokeWidth="1.5" />
              <path d="m10.25 10.25 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              ref={searchRef}
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                setMatchIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  step(e.shiftKey ? -1 : 1);
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  step(1);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  step(-1);
                } else if (e.key === "Escape" && typed) {
                  e.preventDefault();
                  e.stopPropagation();
                  setTyped("");
                }
              }}
              placeholder="Search keys and values"
              aria-label={`Search ${label}`}
              aria-controls={`${uid}-tree`}
              className="h-full min-w-0 flex-1 bg-transparent text-[12.5px] outline-none placeholder:text-muted-foreground [@media(pointer:coarse)]:text-[16px]"
            />
            {/* The count and the arrows open in once there's something to step through. */}
            <span
              className="grid shrink-0"
              style={{ gridTemplateColumns: query ? "1fr" : "0fr", opacity: query ? 1 : 0, transition: reduced ? "none" : `grid-template-columns 300ms ${EASE}, opacity 200ms ${EASE}` }}
            >
              <span className="flex min-w-0 items-center overflow-hidden [clip-path:inset(-4px)]">
                <span className={`whitespace-nowrap pl-1 text-[11.5px] tabular-nums ${matches.length ? "text-muted-foreground" : "text-red-600 dark:text-red-400"}`}>
                  {matches.length ? (
                    <>
                      <NumberRoll value={Math.min(matchIndex, matches.length - 1) + 1} duration={500} />/<NumberRoll value={matches.length} duration={500} />
                    </>
                  ) : (
                    "0"
                  )}
                </span>
                <button type="button" tabIndex={query ? 0 : -1} aria-label="Previous match" onClick={() => step(-1)} className={`ml-1 flex size-5 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground ${FOCUS}`}>
                  <svg viewBox="0 0 16 16" fill="none" className="size-3" aria-hidden="true">
                    <path d="M4.5 9.75 8 6.25l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <button type="button" tabIndex={query ? 0 : -1} aria-label="Next match" onClick={() => step(1)} className={`flex size-5 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground ${FOCUS}`}>
                  <svg viewBox="0 0 16 16" fill="none" className="size-3" aria-hidden="true">
                    <path d="M4.5 6.25 8 9.75l3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </span>
            </span>
          </label>
          {diff ? (
            <button
              type="button"
              aria-pressed={!onlyChanges}
              onClick={() => setOnlyChanges((v) => !v)}
              className={`h-7 shrink-0 cursor-pointer rounded-full px-2.5 text-[12px] font-medium text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)] transition-colors hover:bg-accent hover:text-foreground ${FOCUS}`}
            >
              <TextMorph>{onlyChanges ? "Show all" : "Only changes"}</TextMorph>
            </button>
          ) : (
            <button
              type="button"
              aria-label={allOpen ? "Collapse all" : "Expand all"}
              onClick={() => {
                if (allOpen) setExpanded(new Set([root.id]));
                else setExpanded(new Set(all.filter((n) => isContainer(n)).slice(0, 3000).map((n) => n.id)));
                setFocusId(root.id);
              }}
              className={`flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)] transition-colors hover:bg-accent hover:text-foreground ${FOCUS}`}
            >
              <svg viewBox="0 0 16 16" fill="none" className="size-3.5" aria-hidden="true">
                <path
                  d="M5 6.5 8 3.5l3 3"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ transform: allOpen ? "translateY(2.5px) rotate(180deg)" : "none", transformOrigin: "8px 5px", transition: reduced ? "none" : `transform 320ms ${EASE}` }}
                />
                <path
                  d="M5 9.5 8 12.5l3-3"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ transform: allOpen ? "translateY(-2.5px) rotate(180deg)" : "none", transformOrigin: "8px 11px", transition: reduced ? "none" : `transform 320ms ${EASE}` }}
                />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div ref={scrollerRef} className="overflow-auto overscroll-contain p-1.5" style={{ maxHeight }}>
        <div id={`${uid}-tree`} role="tree" aria-label={label} onKeyDown={onTreeKey} className="min-w-0">
          {renderNode(root, null, 0, 1)}
        </div>
      </div>

      <div className="flex h-10 items-center gap-1 border-t border-border pl-3.5 pr-1.5">
        <code className="flex min-w-0 flex-1 justify-end overflow-hidden whitespace-nowrap font-mono text-[11.5px] text-muted-foreground [mask-image:linear-gradient(to_right,transparent,black_16px)]">
          <span className="ml-auto shrink-0">
            <TextMorph duration={360}>{focusPath}</TextMorph>
          </span>
        </code>
        <StatusButton variant="ghost" size="sm" status={copied.path} labels={{ idle: "Copy path", success: "Copied", error: "Couldn’t copy" }} onClick={() => void copy("path")} onReset={() => setCopied((c) => ({ ...c, path: "idle" }))} resetAfter={1400} />
        <StatusButton variant="ghost" size="sm" status={copied.value} labels={{ idle: "Copy value", success: "Copied", error: "Couldn’t copy" }} onClick={() => void copy("value")} onReset={() => setCopied((c) => ({ ...c, value: "idle" }))} resetAfter={1400} />
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
