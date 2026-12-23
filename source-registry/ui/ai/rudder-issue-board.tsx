"use client";

// Adapted from Rudder's KanbanBoard, StatusIcon, and PriorityIcon.
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  closestCenter,
  defaultDropAnimationSideEffects,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragCancelEvent,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import {
  SortableContext,
  defaultAnimateLayoutChanges,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  type AnimateLayoutChanges,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Columns3,
  Filter,
  FolderKanban,
  List,
  Plus,
  SlidersHorizontal,
  UserCheck,
} from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

export type BoardStatus = "backlog" | "todo" | "in_progress" | "in_review" | "blocked" | "done" | "cancelled";

export interface BoardIssue {
  assignee: string;
  created: string;
  updated?: string;
  id: string;
  labels: string[];
  priority: "critical" | "high" | "medium" | "low";
  project: string;
  reviewer?: string;
  status: BoardStatus;
  title: string;
}

export interface RudderIssueBoardProps {
  theme?: "dark" | "light";
  className?: string;
  initialIssues?: readonly BoardIssue[];
  onIssuesChange?: (issues: BoardIssue[]) => void;
  /** Maximum lane height in pixels or a positive CSS length such as 30rem or 60vh (default: 460px). */
  laneMaxHeight?: number | string;
}

const DEFAULT_LANE_MAX_HEIGHT = "460px";

function resolveLaneMaxHeight(value?: number | string): string {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? `${Math.max(1, Math.round(value))}px` : DEFAULT_LANE_MAX_HEIGHT;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    const length = /^(\d*\.?\d+)(?:px|r?em|ch|ex|lh|rlh|[dls]?v(?:h|w|min|max|i|b)|cm|mm|in|pt|pc|q)$/i.exec(trimmed);
    if (length && Number(length[1]) > 0 && Number.isFinite(Number(length[1]))) return trimmed;
  }
  return DEFAULT_LANE_MAX_HEIGHT;
}

const BOARD_STATUSES: readonly BoardStatus[] = ["backlog", "todo", "in_progress", "in_review", "blocked", "done", "cancelled"];
const AI_THEME_STYLES = "__MOVA_AI_DESIGN_TOKENS__";
const SILKY_EASE = [0.22, 1, 0.36, 1] as const;
const SORTABLE_TRANSITION = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

const animateCardLayoutChanges: AnimateLayoutChanges = (args) =>
  defaultAnimateLayoutChanges({ ...args, wasDragging: true });

const createBoardKeyboardCoordinates = (
  getHorizontalTarget: () => BoardStatus | null,
  onHorizontalTarget: (status: BoardStatus | null) => void,
): KeyboardCoordinateGetter => (event, args) => {
  if (event.code !== "ArrowLeft" && event.code !== "ArrowRight") {
    onHorizontalTarget(null);
    return sortableKeyboardCoordinates(event, args);
  }

  event.preventDefault();
  const { context } = args;
  const currentStatus = String(getHorizontalTarget() ?? context.active?.data.current?.status ?? "") as BoardStatus;
  const lanes: Array<{ rect: NonNullable<ReturnType<typeof context.droppableRects.get>>; status: BoardStatus }> = [];

  context.droppableContainers.getEnabled().forEach((container) => {
    const data = container.data.current;
    if (data?.type !== "column" && data?.type !== "hidden-column") return;
    const rect = context.droppableRects.get(container.id);
    if (rect && BOARD_STATUSES.includes(data.status as BoardStatus)) {
      lanes.push({ rect, status: data.status as BoardStatus });
    }
  });

  lanes.sort((a, b) => a.rect.left - b.rect.left || a.rect.top - b.rect.top);
  const currentIndex = lanes.findIndex((lane) => lane.status === currentStatus);
  const targetIndex = currentIndex + (event.code === "ArrowRight" ? 1 : -1);
  const targetLane = lanes[targetIndex];
  if (!targetLane) {
    onHorizontalTarget(null);
    return;
  }
  onHorizontalTarget(targetLane.status);

  const currentCenterY = context.collisionRect
    ? context.collisionRect.top + context.collisionRect.height / 2
    : targetLane.rect.top;
  let targetRect = targetLane.rect;
  let nearestDistance = Number.POSITIVE_INFINITY;

  context.droppableContainers.getEnabled().forEach((container) => {
    const data = container.data.current;
    if (data?.type !== "issue" || data.status !== targetLane.status) return;
    const rect = context.droppableRects.get(container.id);
    if (!rect) return;
    const distance = Math.abs(rect.top + rect.height / 2 - currentCenterY);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      targetRect = rect;
    }
  });

  const activeRect = context.collisionRect;
  return {
    x: targetRect.left + (targetRect.width - (activeRect?.width ?? 0)) / 2,
    y: targetRect.top + (targetRect.height - (activeRect?.height ?? 0)) / 2,
  };
};

const STATUS_META: Record<BoardStatus, { color: string; glow: string; label: string }> = {
  backlog: {
    color: "var(--rb-status-backlog)",
    glow: "var(--rb-status-backlog-glow)",
    label: "Backlog",
  },
  todo: {
    color: "var(--rb-status-todo)",
    glow: "var(--rb-status-todo-glow)",
    label: "To do",
  },
  in_progress: {
    color: "var(--rb-status-in-progress)",
    glow: "var(--rb-status-in-progress-glow)",
    label: "In progress",
  },
  in_review: {
    color: "var(--rb-status-in-review)",
    glow: "var(--rb-status-in-review-glow)",
    label: "In review",
  },
  blocked: {
    color: "var(--rb-status-blocked)",
    glow: "var(--rb-status-blocked-glow)",
    label: "Blocked",
  },
  done: {
    color: "var(--rb-status-done)",
    glow: "var(--rb-status-done-glow)",
    label: "Done",
  },
  cancelled: {
    color: "var(--rb-status-cancelled)",
    glow: "var(--rb-status-cancelled-glow)",
    label: "Cancelled",
  },
};

const DEFAULT_ISSUES: readonly BoardIssue[] = [
  { id: "R6Z-141", title: "Retire legacy Node backend, CLI, and MCP authorities", status: "backlog", priority: "high", assignee: "Noah", project: "Rudder-dev", labels: ["Feature"], created: "Aug 20" },
  { id: "R6Z-140", title: "Cut over the public listener and Rust authorities", status: "backlog", priority: "high", assignee: "Avery", project: "Rudder-dev", labels: ["Feature"], created: "Aug 20" },
  { id: "R6Z-170", title: "Proposal: add history versions and Diff view", status: "todo", priority: "medium", assignee: "Luca", project: "Rudder-dev", labels: ["Feature"], created: "Aug 27" },
  { id: "R6Z-166", title: "Define the issue event contract for agent handoffs", status: "todo", priority: "medium", assignee: "Mira", project: "Rudder-dev", labels: ["Spec"], created: "Aug 26" },
  { id: "R6Z-181", title: "Share 500-index issue context through MCP and CLI", status: "in_progress", priority: "high", assignee: "Sana", project: "Rudder-dev", labels: ["Feature"], created: "Aug 30" },
  { id: "R6Z-210", title: "Re-run the Rust output spool after a capacity failure", status: "in_progress", priority: "high", assignee: "Noah", reviewer: "Mira", project: "Rudder-dev", labels: ["Bug"], created: "Sep 14" },
  { id: "R6Z-207", title: "Remove the loaded Issues hint from the shell", status: "done", priority: "medium", assignee: "Theo", project: "Rudder-dev", labels: ["Feature"], created: "Aug 19" },
];

function labelTone(label: string): string {
  const key = label.trim().toLowerCase();
  if (key === "bug" || key === "incident" || key === "blocked") return "var(--rb-label-bug)";
  if (key === "spec" || key === "docs" || key === "proposal") return "var(--rb-label-spec)";
  if (key === "feature" || key === "ui" || key === "motion") return "var(--rb-label-feature)";
  return "var(--rb-label-other)";
}

const AVATAR_TONES = [
  "var(--rb-avatar-sky)",
  "var(--rb-avatar-emerald)",
  "var(--rb-avatar-violet)",
  "var(--rb-avatar-rose)",
  "var(--rb-avatar-amber)",
  "var(--rb-avatar-teal)",
] as const;

function avatarTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function StatusIcon({ status }: { status: BoardStatus }) {
  const common = { stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const };
  return (
    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center" data-slot="issue-status-icon" data-status={status} style={{ color: STATUS_META[status].color }} aria-hidden="true">
      <svg viewBox="0 0 16 16" className="h-full w-full overflow-visible" fill="none">
        {status === "backlog" ? <circle cx="8" cy="8" r="5.5" {...common} strokeDasharray="1.2 3.1" /> : null}
        {status === "todo" ? <circle cx="8" cy="8" r="5.5" {...common} /> : null}
        {status === "in_progress" ? <><circle cx="8" cy="8" r="5.5" {...common} opacity="0.24" /><path d="M8 2.5a5.5 5.5 0 0 1 5.5 5.5" {...common} strokeWidth="2.35" /><path d="M13.5 8a5.5 5.5 0 0 1-5.5 5.5" {...common} strokeWidth="2.35" opacity="0.72" /></> : null}
        {status === "in_review" ? <><circle cx="8" cy="8" r="5.5" {...common} /><circle cx="8" cy="8" r="2.2" fill="currentColor" /></> : null}
        {status === "done" ? <><circle cx="8" cy="8" r="6.5" fill="currentColor" /><path d="M4.75 8.25 7 10.5l4.25-5" stroke="var(--rb-status-check-ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></> : null}
        {status === "cancelled" ? <><circle cx="8" cy="8" r="6" fill="currentColor" opacity="0.16" /><circle cx="8" cy="8" r="5.5" {...common} /><path d="m5.25 5.25 5.5 5.5m0-5.5-5.5 5.5" {...common} /></> : null}
        {status === "blocked" ? <><path d="M5.1 2.25h5.8l3.05 3.05v5.4l-3.05 3.05H5.1L2.05 10.7V5.3Z" {...common} strokeLinejoin="round" /><path d="m5.25 5.25 5.5 5.5" {...common} /></> : null}
      </svg>
    </span>
  );
}

function PriorityIcon({ priority }: { priority: BoardIssue["priority"] }) {
  const active = priority === "critical" ? 4 : priority === "high" ? 3 : priority === "medium" ? 2 : 1;
  const tone = priority === "critical"
    ? "var(--rb-priority-critical)"
    : priority === "high"
      ? "var(--rb-priority-high)"
      : priority === "medium"
        ? "var(--rb-priority-medium)"
        : "var(--rb-priority-low)";
  const heights = [4, 6, 10, 14];
  return (
    <span className="inline-flex h-3.5 w-4 items-end gap-[2px]" style={{ color: tone }} aria-hidden="true">
      {heights.map((height, index) => <span className="w-[3px] rounded-[1px] bg-current" key={height} style={{ height: `${height}px`, opacity: index < active ? 1 : 0.24 }} />)}
    </span>
  );
}

const DISPLAY_FIELDS = ["Identifier", "Priority", "Assignee", "Reviewer", "Labels", "Project", "Updated", "Created"] as const;
type DisplayField = typeof DISPLAY_FIELDS[number];
const DisplayContext = createContext<readonly DisplayField[]>(DISPLAY_FIELDS.filter((field) => field !== "Updated"));

function MemberAvatar({ name }: { name: string }) {
  const tone = avatarTone(name);
  return (
    <span
      aria-hidden="true"
      className="rudder-avatar inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
      style={{ "--rb-av": tone } as CSSProperties}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function LabelPill({ label, compact = false }: { label: string; compact?: boolean }) {
  const tone = labelTone(label);
  return (
    <span
      className={`rudder-label-pill inline-flex max-w-full items-center gap-1.5 rounded-md ${compact ? "px-1.5 py-0.5 text-[10.5px] font-medium" : "px-2 py-0.5 text-[11px] font-medium"}`}
      style={{ "--rb-lb": tone } as CSSProperties}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: tone }} />
      <span className="truncate">{label}</span>
    </span>
  );
}

function IssueListRow({ issue, showReviewerTrack }: { issue: BoardIssue; showReviewerTrack: boolean }) {
  const display = useContext(DisplayContext);
  return (
    <article className="rudder-list-row border-b border-[var(--rb-divider)] px-4 py-2.5 transition-colors hover:bg-[var(--rb-control-hover)]" data-testid={`issue-row-${issue.id}`}>
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-0.5 shrink-0" title={STATUS_META[issue.status].label}><span className="sr-only">{STATUS_META[issue.status].label}</span><StatusIcon status={issue.status} /></span>
        {display.includes("Identifier") ? <span title={issue.id} className="min-w-[58px] max-w-[120px] shrink-0 truncate pt-0.5 font-mono text-xs tabular-nums text-[color:var(--rb-ink-muted)]">{issue.id}</span> : null}
        <h3 className="min-w-0 flex-1 break-words text-[13.5px] font-medium leading-[1.45] text-[color:var(--rb-ink)]">{issue.title}</h3>
      </div>
      <div className="rudder-list-meta text-xs text-[color:var(--rb-ink-secondary)]">
        {display.includes("Priority") ? (
          <span className="rudder-list-col rudder-list-col-priority" title={`${issue.priority} priority`}>
            <span className="sr-only">{issue.priority} priority</span>
            <PriorityIcon priority={issue.priority} />
          </span>
        ) : null}
        {display.includes("Labels") ? (
          <span className="rudder-list-col rudder-list-col-label flex-wrap gap-1">
            {issue.labels.length > 0
              ? issue.labels.map((label, index) => <LabelPill key={`${label}-${index}`} label={label} />)
              : <span className="text-[color:var(--rb-ink-muted)]">—</span>}
          </span>
        ) : null}
        {display.includes("Assignee") ? (
          <span className="rudder-list-col rudder-list-col-assignee">
            <MemberAvatar name={issue.assignee} />
            <span className="truncate">{issue.assignee}</span>
          </span>
        ) : null}
        {display.includes("Reviewer") && showReviewerTrack ? (
          issue.reviewer ? (
            <span className="rudder-list-col rudder-list-col-reviewer text-[color:var(--rb-ink-muted)]" title={`Reviewer: ${issue.reviewer}`}>
              <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{issue.reviewer}</span>
            </span>
          ) : (
            <span className="rudder-list-col rudder-list-col-reviewer rudder-list-spacer" aria-hidden="true" />
          )
        ) : null}
        {display.includes("Project") ? (
          <span className="rudder-list-col rudder-list-col-project truncate text-[color:var(--rb-ink-muted)]">{issue.project}</span>
        ) : null}
        {display.includes("Created") ? (
          <span className="rudder-list-col rudder-list-col-date whitespace-nowrap tabular-nums text-[color:var(--rb-ink-muted)]">{issue.created}</span>
        ) : null}
        {display.includes("Updated") ? (
          <span className="rudder-list-col rudder-list-col-updated whitespace-nowrap tabular-nums text-[color:var(--rb-ink-muted)]">Upd {issue.updated ?? issue.created}</span>
        ) : null}
      </div>
    </article>
  );
}

function IssueCardBody({ issue }: { issue: BoardIssue }) {
  const display = useContext(DisplayContext);
  const showSignalRow = display.includes("Priority") || (display.includes("Labels") && issue.labels.length > 0);
  const showFooterLeft = display.includes("Project") || (display.includes("Reviewer") && Boolean(issue.reviewer));
  const showFooterRight = display.includes("Created") || display.includes("Updated");
  const showFooterRow = showFooterLeft || showFooterRight;

  return (
    <div className="min-w-0">
      {(display.includes("Identifier") || display.includes("Assignee")) ? (
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 truncate font-mono text-[11px] font-medium tracking-[-0.01em] text-[color:var(--rb-ink-muted)]">
            {display.includes("Identifier") ? issue.id : ""}
          </span>
          {display.includes("Assignee") ? (
            <span className="inline-flex min-w-0 max-w-[7.5rem] shrink items-center gap-1.5 overflow-hidden text-[11.5px] text-[color:var(--rb-ink-secondary)]">
              <MemberAvatar name={issue.assignee} />
              <span className="truncate">{issue.assignee}</span>
            </span>
          ) : null}
        </div>
      ) : null}

      <p className="mt-1.5 break-words text-[13px] font-medium leading-[1.38] text-[color:var(--rb-ink)]">{issue.title}</p>

      {showSignalRow ? (
        <div className="mt-2.5 flex min-w-0 flex-wrap items-center justify-between gap-1.5">
          {display.includes("Priority") ? (
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[color:var(--rb-ink-secondary)]">
              <PriorityIcon priority={issue.priority} />
              <span className="capitalize">{issue.priority}</span>
            </span>
          ) : <span />}
          {display.includes("Labels") && issue.labels[0] ? <LabelPill label={issue.labels[0]} compact /> : null}
        </div>
      ) : null}

      {showFooterRow ? (
        <div className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-[color:var(--rb-ink-muted)]">
          <div className="flex min-w-0 items-center gap-2">
            {display.includes("Project") ? (
              <span className="inline-flex min-w-0 items-center gap-1 truncate">
                <FolderKanban className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
                <span className="truncate">{issue.project}</span>
              </span>
            ) : null}
            {display.includes("Reviewer") && issue.reviewer ? (
              <span className="inline-flex min-w-0 items-center gap-1 truncate" title={`Reviewer: ${issue.reviewer}`}>
                <UserCheck className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
                <span className="truncate">{issue.reviewer}</span>
              </span>
            ) : null}
          </div>
          {showFooterRight ? (
            <span className="ml-auto inline-flex shrink-0 items-center gap-2 tabular-nums">
              {display.includes("Created") ? <span>{issue.created}</span> : null}
              {display.includes("Updated") ? <span>Upd {issue.updated ?? issue.created}</span> : null}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SortableIssueCard({ issue, justDropped }: { issue: BoardIssue; justDropped: boolean }) {
  const { attributes, isDragging, listeners, setNodeRef, transform, transition } = useSortable({
    id: issue.id,
    data: { status: issue.status, type: "issue" },
    transition: SORTABLE_TRANSITION,
    animateLayoutChanges: animateCardLayoutChanges,
  });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
  };
  return (
    <article
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`motion-kanban-card relative cursor-grab touch-pan-x overflow-hidden rounded-[10px] border p-2.5 outline-none motion-reduce:transition-none active:cursor-grabbing ${isDragging ? "rudder-card-slot" : "rudder-card"}`}
      data-dragging={isDragging ? "true" : "false"}
      data-just-dropped={justDropped ? "true" : "false"}
      data-issue-id={issue.id}
      data-testid={`kanban-card-${issue.id}`}
    >
      <div className={isDragging ? "pointer-events-none opacity-0" : ""}>
        <IssueCardBody issue={issue} />
      </div>
      {isDragging ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-medium tracking-[0.02em] text-[color:var(--rb-s-color)] opacity-85"
        >
          Drop here
        </span>
      ) : null}
    </article>
  );
}

function BoardColumn({
  issues,
  status,
  justDroppedId,
  reduceMotion,
  isTargetLane,
  laneMaxHeight,
  onCreate,
}: {
  issues: BoardIssue[];
  status: BoardStatus;
  justDroppedId: string | null;
  reduceMotion: boolean;
  isTargetLane: boolean;
  laneMaxHeight: string;
  onCreate: (status: BoardStatus, trigger: HTMLElement) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: status, data: { status, type: "column" } });
  const [laneEl, setLaneEl] = useState<HTMLDivElement | null>(null);
  const [verticalEdges, setVerticalEdges] = useState<{ top: boolean; bottom: boolean }>({ top: false, bottom: false });
  const setLaneRef = useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node);
      setLaneEl(node);
    },
    [setNodeRef],
  );

  useEffect(() => {
    if (!laneEl) return;
    const syncEdges = () => {
      const top = laneEl.scrollTop > 4;
      const bottom = laneEl.scrollTop + laneEl.clientHeight < laneEl.scrollHeight - 4;
      setVerticalEdges((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
    };
    syncEdges();
    laneEl.addEventListener("scroll", syncEdges, { passive: true });
    const observer = new ResizeObserver(syncEdges);
    observer.observe(laneEl);
    Array.from(laneEl.children).forEach((child) => observer.observe(child));
    return () => {
      laneEl.removeEventListener("scroll", syncEdges);
      observer.disconnect();
    };
  }, [laneEl, issues.length, laneMaxHeight]);

  const meta = STATUS_META[status];
  const highlighted = isOver || isTargetLane;
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, x: 8, scale: 0.99 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.24, ease: SILKY_EASE }}
      className="rudder-col flex min-h-0 flex-col"
      style={{ "--rb-s-color": meta.color, "--rb-s-glow": meta.glow } as CSSProperties}
    >
      <div className="mb-1.5 flex h-8 shrink-0 items-center gap-1.5 px-1.5">
        <StatusIcon status={status} />
        <span className="truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-[color:var(--rb-ink-secondary)]">{meta.label}</span>
        <span className="rudder-count-pill ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums">{issues.length}</span>
        <button
          type="button"
          onClick={(event) => onCreate(status, event.currentTarget)}
          aria-label={`Create issue in ${meta.label}`}
          className="shrink-0 rounded-md p-1 text-[color:var(--rb-ink-muted)] transition-colors hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={setLaneRef}
          className="motion-kanban-lane rudder-scroll-y flex-1 space-y-2 overflow-y-auto overflow-x-hidden overscroll-y-contain rounded-[12px] border border-transparent p-2 pb-2.5 transition-[background-color,border-color,box-shadow] duration-200 motion-reduce:transition-none"
          data-over={highlighted ? "true" : "false"}
          data-scrollable={verticalEdges.top || verticalEdges.bottom ? "true" : "false"}
          data-status={status}
          style={{ "--rb-s-color": meta.color, "--rb-s-glow": meta.glow } as CSSProperties}
          data-testid={`kanban-column-${status}`}
        >
          <SortableContext items={issues.map((issue) => issue.id)} strategy={verticalListSortingStrategy}>
            {issues.map((issue) => (
              <Fragment key={issue.id}>
                <SortableIssueCard issue={issue} justDropped={justDroppedId === issue.id} />
              </Fragment>
            ))}
          </SortableContext>
          {issues.length === 0 ? (
            <div className="flex h-20 items-center justify-center rounded-[10px] border border-dashed border-[var(--rb-divider)] text-xs text-[color:var(--rb-ink-muted)]">
              Drop issue here
            </div>
          ) : null}
        </div>
        {verticalEdges.top ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[1px] top-[1px] h-5 rounded-t-[11px]"
            style={{ background: "linear-gradient(to bottom, var(--rb-lane-base), transparent)" }}
          />
        ) : null}
        {verticalEdges.bottom ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[1px] bottom-[1px] h-8 rounded-b-[11px]"
            style={{ background: "linear-gradient(to top, var(--rb-lane-base), transparent)" }}
          />
        ) : null}
      </div>
    </motion.div>
  );
}

function HiddenStatus({ status, onCreate }: { status: BoardStatus; onCreate: (status: BoardStatus, trigger: HTMLElement) => void }) {
  const { isOver, setNodeRef } = useDroppable({ id: status, data: { status, type: "hidden-column" } });
  const meta = STATUS_META[status];
  return (
    <div
      ref={setNodeRef}
      className="motion-kanban-lane rudder-hidden-row flex items-center gap-2 rounded-[10px] border px-2.5 py-2 transition-[background-color,border-color,box-shadow,transform] duration-200 motion-reduce:transition-none"
      data-over={isOver ? "true" : "false"}
      data-status={status}
      style={{ "--rb-s-color": meta.color, "--rb-s-glow": meta.glow } as CSSProperties}
      data-testid={`kanban-hidden-column-${status}`}
    >
      <StatusIcon status={status} />
      <span className="min-w-0 flex-1 truncate text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[color:var(--rb-ink-secondary)]">{meta.label}</span>
      <span className="shrink-0 text-[10.5px] font-medium tabular-nums text-[color:var(--rb-ink-muted)]">{isOver ? "Drop" : "0"}</span>
      <button
        type="button"
        onClick={(event) => onCreate(status, event.currentTarget)}
        aria-label={`Create issue in ${meta.label}`}
        className="shrink-0 rounded-md p-1 text-[color:var(--rb-ink-muted)] transition-colors hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)]"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function CreateStatusPicker({ value, onChange }: { value: BoardStatus; onChange: (status: BoardStatus) => void }) {
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(() => Math.max(0, BOARD_STATUSES.indexOf(value)));
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listId = useId();
  useLayoutEffect(() => {
    if (!open) return;
    const container = root.current;
    const popup = panel.current;
    const board = container?.closest<HTMLElement>('section[aria-label="Rudder issue board"]');
    if (!container || !popup || !board) return;
    const position = () => {
      const anchor = container.getBoundingClientRect();
      const bounds = board.getBoundingClientRect();
      const scale = container.offsetWidth ? anchor.width / container.offsetWidth : 1;
      if (!scale) return;
      const inset = 8 * scale;
      popup.style.maxWidth = `${Math.max(0, (bounds.width - inset * 2) / scale)}px`;
      const width = popup.getBoundingClientRect().width;
      const left = Math.max(bounds.left + inset, Math.min(anchor.right - width, bounds.right - inset - width));
      popup.style.left = `${(left - anchor.left) / scale}px`;
      popup.style.right = "auto";
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(board);
    observer.observe(container);
    window.addEventListener("resize", position);
    return () => { observer.disconnect(); window.removeEventListener("resize", position); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const selectedIdx = Math.max(0, BOARD_STATUSES.indexOf(value));
    setFocusedIndex(selectedIdx);
    const frame = requestAnimationFrame(() => {
      optionRefs.current[selectedIdx]?.focus();
    });
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => {
      window.cancelAnimationFrame?.(frame);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [open, value]);

  const moveFocus = (nextIndex: number) => {
    const wrapped = (nextIndex + BOARD_STATUSES.length) % BOARD_STATUSES.length;
    setFocusedIndex(wrapped);
    optionRefs.current[wrapped]?.focus();
  };

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) {
          setOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (!open) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        } else if (event.key === "Tab") {
          setOpen(false);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          moveFocus(focusedIndex + 1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          moveFocus(focusedIndex - 1);
        } else if (event.key === "Home") {
          event.preventDefault();
          moveFocus(0);
        } else if (event.key === "End") {
          event.preventDefault();
          moveFocus(BOARD_STATUSES.length - 1);
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label="New issue status"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="flex items-center gap-1.5 rounded-lg border border-[var(--rb-card-border)] bg-[var(--rb-control)] px-2.5 py-1.5 text-xs text-[color:var(--rb-ink)] transition-colors hover:bg-[var(--rb-control-hover)]"
      >
        <StatusIcon status={value} />
        <span>{STATUS_META[value].label}</span>
        <ChevronDown className={`h-3 w-3 text-[color:var(--rb-ink-muted)] transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            ref={panel}
            id={listId}
            role="listbox"
            aria-label="Issue status options"
            initial={{ opacity: 0, y: reducedMotion ? 0 : -4, scale: reducedMotion ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -3, scale: reducedMotion ? 1 : 0.97 }}
            transition={{ duration: reducedMotion ? 0 : 0.14, ease: SILKY_EASE }}
            style={{ transformOrigin: "top right" }}
            className="rudder-popover absolute right-0 top-full z-50 mt-1.5 min-w-[172px] rounded-xl border p-1.5 text-xs"
          >
            {BOARD_STATUSES.map((status, index) => {
              const selected = status === value;
              return (
                <button
                  key={status}
                  ref={(node) => { optionRefs.current[index] = node; }}
                  type="button"
                  role="option"
                  tabIndex={index === focusedIndex ? 0 : -1}
                  aria-selected={selected}
                  onFocus={() => setFocusedIndex(index)}
                  onClick={() => {
                    onChange(status);
                    setOpen(false);
                    trigger.current?.focus();
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${selected ? "bg-[var(--rb-control-active)] text-[color:var(--rb-ink)]" : "text-[color:var(--rb-ink-secondary)] hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)]"}`}
                >
                  <StatusIcon status={status} />
                  <span className="flex-1">{STATUS_META[status].label}</span>
                  {selected ? <Check className="h-3 w-3 text-[color:var(--rb-ink)]" /> : null}
                </button>
              );
            })}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ToolbarPopover({ label, icon, children, triggerRef }: { label: string; icon: ReactNode; children: ReactNode; triggerRef?: RefObject<HTMLButtonElement | null> }) {
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    if (!open) return;
    const container = root.current;
    const popup = panel.current;
    const board = container?.closest<HTMLElement>('section[aria-label="Rudder issue board"]');
    if (!container || !popup || !board) return;
    const position = () => {
      const anchor = container.getBoundingClientRect();
      const bounds = board.getBoundingClientRect();
      // Convert viewport measurements back to local CSS pixels for scaled previews.
      const scale = container.offsetWidth ? anchor.width / container.offsetWidth : 1;
      if (!scale) return;
      const inset = 8 * scale;
      popup.style.maxWidth = `${Math.max(0, (bounds.width - inset * 2) / scale)}px`;
      const width = popup.getBoundingClientRect().width;
      const left = Math.max(bounds.left + inset, Math.min(anchor.right - width, bounds.right - inset - width));
      popup.style.left = `${(left - anchor.left) / scale}px`;
      popup.style.right = "auto";
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(board);
    observer.observe(container);
    window.addEventListener("resize", position);
    return () => { observer.disconnect(); window.removeEventListener("resize", position); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("input:checked, button, input")?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  return (
    <div ref={root} className="relative" onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); } }}>
      <button
        ref={(node) => { trigger.current = node; if (triggerRef) triggerRef.current = node; }}
        type="button"
        aria-label={label === "Sort" ? "Sort issues" : label === "Filter" ? "Filter issues by status" : "Display fields"}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)] ${open ? "bg-[var(--rb-control-active)] text-[color:var(--rb-ink)]" : ""}`}
      >
        {icon}
        <span>{label}</span>
        <ChevronDown className={`h-3 w-3 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="panel"
            ref={panel}
            id={id}
            role="group"
            aria-label={`${label} options`}
            initial={{ opacity: 0, y: reducedMotion ? 0 : -5, scale: reducedMotion ? 1 : 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -4, scale: reducedMotion ? 1 : 0.97 }}
            transition={{ duration: reducedMotion ? 0 : 0.14, ease: SILKY_EASE }}
            style={{ transformOrigin: "top right" }}
            className="rudder-popover absolute right-0 top-full z-50 mt-2 min-w-[196px] max-w-[calc(100vw-2rem)] rounded-xl border p-1.5 text-xs"
          >
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function resolveTargetStatus(overId: string, issues: BoardIssue[]): BoardStatus | null {
  if (BOARD_STATUSES.includes(overId as BoardStatus)) return overId as BoardStatus;
  return issues.find((issue) => issue.id === overId)?.status ?? null;
}

function issuesSignature(list: readonly BoardIssue[]): string {
  return BOARD_STATUSES
    .flatMap((status) => list.filter((issue) => issue.status === status))
    .map((issue) => `${issue.id}:${issue.status}`)
    .join("|");
}

function DragOverlayCard({
  issue,
  tilt,
  width,
  reduceMotion,
}: {
  issue: BoardIssue;
  tilt: ReturnType<typeof useSpring>;
  width: number;
  reduceMotion: boolean;
}) {
  const meta = STATUS_META[issue.status];
  return (
    <motion.article
      initial={reduceMotion ? false : { scale: 1, y: 0 }}
      animate={reduceMotion ? { scale: 1, y: 0 } : { scale: 1.024, y: -2 }}
      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 28, mass: 0.55 }}
      style={{
        width: `${width}px`,
        ...(reduceMotion ? {} : { rotate: tilt }),
        "--rb-s-color": meta.color,
        "--rb-s-glow": meta.glow,
      } as CSSProperties}
      className="rudder-card-overlay overflow-hidden rounded-[10px] border p-2.5"
      data-status={issue.status}
    >
      <IssueCardBody issue={issue} />
    </motion.article>
  );
}

export function RudderIssueBoard({ theme = "dark", className = "", initialIssues = DEFAULT_ISSUES, onIssuesChange, laneMaxHeight }: RudderIssueBoardProps) {
  const resolvedLaneMaxHeight = resolveLaneMaxHeight(laneMaxHeight);
  const rootRef = useRef<HTMLElement>(null);
  const [boardScrollEl, setBoardScrollEl] = useState<HTMLDivElement | null>(null);
  const sortGroupId = useId();
  const viewPillId = useId();
  const keyboardTargetRef = useRef<BoardStatus | null>(null);
  const dragOriginRef = useRef<{ rawIssues: BoardIssue[]; orderedIssues: BoardIssue[]; sort: string; visibleStatuses: BoardStatus[] } | null>(null);
  const lastCrossMoveRef = useRef<{ key: string; time: number }>({ key: "", time: 0 });
  const lastPointerRef = useRef<{ x: number; time: number }>({ x: 0, time: 0 });
  const tiltResetTimerRef = useRef<number | null>(null);
  const dropSettleTimerRef = useRef<number | null>(null);

  const [issues, setIssues] = useState<BoardIssue[]>(() => [...initialIssues]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState("Manual");
  const [descending, setDescending] = useState(false);
  const [view, setView] = useState<"board" | "list">("board");
  const [display, setDisplay] = useState<DisplayField[]>(DISPLAY_FIELDS.filter((field) => field !== "Updated"));
  const [creating, setCreating] = useState<BoardStatus | null>(null);
  const [createAnimating, setCreateAnimating] = useState(false);
  const [draft, setDraft] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeCardWidth, setActiveCardWidth] = useState<number>(216);
  const [overStatus, setOverStatus] = useState<BoardStatus | null>(null);
  const [justDroppedId, setJustDroppedId] = useState<string | null>(null);
  const [scrollEdges, setScrollEdges] = useState<{ left: boolean; right: boolean }>({ left: false, right: false });
  const [announcement, setAnnouncement] = useState("Issue board ready. Pick up a card to move it between status columns.");
  const [reduceMotion, setReduceMotion] = useState(false);

  const createInputRef = useRef<HTMLInputElement>(null);
  const createTriggerRef = useRef<HTMLElement | null>(null);
  const listCreateRef = useRef<HTMLButtonElement>(null);
  const statusFilterRef = useRef<HTMLButtonElement>(null);

  const rawTilt = useMotionValue(0);
  const springTilt = useSpring(rawTilt, { stiffness: 320, damping: 24, mass: 0.45 });

  const createOpen = creating !== null;
  const restoreCreateFocus = () => requestAnimationFrame(() => {
    const original = createTriggerRef.current;
    (original?.isConnected ? original : listCreateRef.current ?? statusFilterRef.current)?.focus();
  });
  const openCreate = (status: BoardStatus, trigger: HTMLElement) => { createTriggerRef.current = trigger; setCreating(status); setDraft(""); };
  const closeCreate = () => { setCreating(null); restoreCreateFocus(); };
  useEffect(() => { if (createOpen) createInputRef.current?.focus(); }, [createOpen]);

  useEffect(() => {
    return () => {
      if (tiltResetTimerRef.current !== null) window.clearTimeout(tiltResetTimerRef.current);
      if (dropSettleTimerRef.current !== null) window.clearTimeout(dropSettleTimerRef.current);
    };
  }, []);

  const orderedIssues = useMemo(() => {
    const matches = issues;
    if (sort === "Manual") return matches;
    const dateValue = (value: string): string | number => { const timestamp = Date.parse(value); return Number.isNaN(timestamp) ? value : timestamp; };
    return [...matches].sort((a, b) => {
      const value = (issue: BoardIssue): string | number => sort === "Status" ? BOARD_STATUSES.indexOf(issue.status) : sort === "Priority" ? ["critical", "high", "medium", "low"].indexOf(issue.priority) : sort === "Title" ? issue.title : dateValue(sort === "Updated" ? issue.updated ?? issue.created : issue.created);
      const av = value(a), bv = value(b);
      const delta = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), undefined, { numeric: true });
      return descending ? -delta : delta;
    });
  }, [issues, sort, descending]);

  const filtered = useMemo(() => orderedIssues.filter((issue) => statusFilter === "all" || issue.status === statusFilter), [orderedIssues, statusFilter]);
  const hasAnyReviewer = useMemo(() => filtered.some((issue) => Boolean(issue.reviewer)), [filtered]);

  const keyboardCoordinates = useMemo(
    () => createBoardKeyboardCoordinates(
      () => keyboardTargetRef.current,
      (status) => { keyboardTargetRef.current = status; },
    ),
    [],
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates }),
  );
  const grouped = useMemo(() => Object.fromEntries(BOARD_STATUSES.map((status) => [status, filtered.filter((issue) => issue.status === status)])) as Record<BoardStatus, BoardIssue[]>, [filtered]);

  // Freeze visible columns while a drag is in progress so emptying a lane mid-drag
  // never shifts the entire board sideways beneath the pointer.
  const lockedVisible = activeId ? dragOriginRef.current?.visibleStatuses ?? null : null;
  const visibleStatuses = lockedVisible
    ? BOARD_STATUSES.filter((status) => lockedVisible.includes(status) || grouped[status].length > 0)
    : BOARD_STATUSES.filter((status) => grouped[status].length > 0);
  const hiddenStatuses = BOARD_STATUSES.filter((status) => !visibleStatuses.includes(status));
  const activeIssue = activeId ? issues.find((issue) => issue.id === activeId) ?? null : null;
  const workingCount = issues.filter((issue) => issue.status === "in_progress").length;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (view !== "board" || !boardScrollEl) {
      setScrollEdges((prev) => (!prev.left && !prev.right ? prev : { left: false, right: false }));
      return;
    }
    const scroller = boardScrollEl;
    const syncEdges = () => {
      const left = scroller.scrollLeft > 4;
      const right = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 4;
      setScrollEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    syncEdges();
    scroller.addEventListener("scroll", syncEdges, { passive: true });
    const observer = new ResizeObserver(syncEdges);
    observer.observe(scroller);
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);
    return () => {
      scroller.removeEventListener("scroll", syncEdges);
      observer.disconnect();
    };
  }, [view, boardScrollEl, visibleStatuses.length, hiddenStatuses.length]);

  const collisionDetection: CollisionDetection = (args) => {
    if (!args.pointerCoordinates && keyboardTargetRef.current) {
      const target = args.droppableContainers.find((container) => container.id === keyboardTargetRef.current);
      if (target) return [{ id: target.id, data: { droppableContainer: target, value: 0 } }];
    }
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) {
      const issueCollision = pointerCollisions.find(({ id }) =>
        args.droppableContainers.find((container) => container.id === id)?.data.current?.type === "issue"
      );
      if (issueCollision) return [issueCollision];

      const laneCollision = pointerCollisions.find(({ id }) => {
        const type = args.droppableContainers.find((container) => container.id === id)?.data.current?.type;
        return type === "column" || type === "hidden-column";
      });
      const lane = laneCollision
        ? args.droppableContainers.find((container) => container.id === laneCollision.id)
        : null;
      const targetStatus = lane?.data.current?.status as BoardStatus | undefined;
      const laneIssues = targetStatus
        ? args.droppableContainers.filter((container) =>
            container.id !== args.active.id
            && container.data.current?.type === "issue"
            && container.data.current?.status === targetStatus
          )
        : [];
      const laneIssueBottom = Math.max(
        ...laneIssues.map((container) => args.droppableRects.get(container.id)?.bottom ?? Number.NEGATIVE_INFINITY),
      );
      if (args.pointerCoordinates && args.pointerCoordinates.y <= laneIssueBottom) {
        const nearestIssue = closestCenter({ ...args, droppableContainers: laneIssues })[0];
        if (nearestIssue) return [nearestIssue];
      }

      return pointerCollisions;
    }
    return closestCenter(args);
  };

  const clearDrag = (event?: DragCancelEvent) => {
    if (event && dragOriginRef.current) {
      setIssues(dragOriginRef.current.rawIssues);
      setSort(dragOriginRef.current.sort);
      setAnnouncement("Move cancelled.");
    }
    if (tiltResetTimerRef.current !== null) {
      window.clearTimeout(tiltResetTimerRef.current);
      tiltResetTimerRef.current = null;
    }
    rawTilt.set(0);
    setActiveId(null);
    setOverStatus(null);
    keyboardTargetRef.current = null;
    dragOriginRef.current = null;
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    const issueId = String(active.id);
    const issue = orderedIssues.find((item) => item.id === issueId);
    const currentVisible = BOARD_STATUSES.filter((status) => grouped[status].length > 0);
    const domWidth = Array.from(rootRef.current?.querySelectorAll<HTMLElement>("[data-issue-id]") ?? [])
      .find((card) => card.dataset.issueId === issueId)
      ?.getBoundingClientRect().width;
    const initialWidth = domWidth || active.rect.current.initial?.width;
    if (initialWidth && initialWidth > 120) {
      setActiveCardWidth(Math.round(initialWidth));
    }
    dragOriginRef.current = { rawIssues: issues, orderedIssues, sort, visibleStatuses: currentVisible };
    lastCrossMoveRef.current = { key: "", time: 0 };
    lastPointerRef.current = { x: 0, time: performance.now() };
    rawTilt.set(0);
    setActiveId(issueId);
    if (issue) {
      setOverStatus(issue.status);
      setAnnouncement(`Picked up ${issue.id}. Current status: ${STATUS_META[issue.status].label}.`);
    }
  };

  const handleDragMove = ({ delta }: DragMoveEvent) => {
    if (reduceMotion) return;
    const now = performance.now();
    const dt = Math.max(8, now - lastPointerRef.current.time);
    const vx = (delta.x - lastPointerRef.current.x) / dt;
    lastPointerRef.current = { x: delta.x, time: now };
    const clampedTilt = Math.max(-2.4, Math.min(2.4, vx * 1.9));
    rawTilt.set(clampedTilt);
    if (tiltResetTimerRef.current !== null) window.clearTimeout(tiltResetTimerRef.current);
    tiltResetTimerRef.current = window.setTimeout(() => {
      rawTilt.set(0);
      tiltResetTimerRef.current = null;
    }, 90);
  };

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) {
      setOverStatus(null);
      return;
    }
    const activeIssueId = String(active.id);
    const overId = String(over.id);
    const overType = over.data.current?.type;
    const targetStatus = resolveTargetStatus(overId, issues);
    setOverStatus(targetStatus);

    // Keep hidden columns collapsed until drop so the board width stays stable under the pointer.
    if (!targetStatus || overType === "hidden-column") return;

    const movingIssue = issues.find((issue) => issue.id === activeIssueId);
    if (!movingIssue || movingIssue.status === targetStatus) return;

    const moveKey = `${activeIssueId}->${targetStatus}:${overId}`;
    const now = performance.now();
    if (lastCrossMoveRef.current.key === moveKey && now - lastCrossMoveRef.current.time < 90) return;
    lastCrossMoveRef.current = { key: moveKey, time: now };

    const allGrouped = Object.fromEntries(
      BOARD_STATUSES.map((status) => [status, orderedIssues.filter((issue) => issue.status === status)]),
    ) as Record<BoardStatus, BoardIssue[]>;
    const targetLaneSnapshot = allGrouped[targetStatus];
    const nextByStatus = Object.fromEntries(
      BOARD_STATUSES.map((status) => [status, allGrouped[status].filter((issue) => issue.id !== activeIssueId)]),
    ) as Record<BoardStatus, BoardIssue[]>;
    const targetLane = nextByStatus[targetStatus];

    let insertAt = targetLane.length;
    if (overType === "issue") {
      const overIndex = targetLaneSnapshot.findIndex((issue) => issue.id === overId);
      if (overIndex >= 0) {
        const activeTranslated = active.rect.current.translated;
        const isBelowOverMidpoint = Boolean(
          activeTranslated && (activeTranslated.top + activeTranslated.height / 2) > (over.rect.top + over.rect.height / 2),
        );
        insertAt = Math.min(overIndex + (isBelowOverMidpoint ? 1 : 0), targetLane.length);
      }
    }

    targetLane.splice(insertAt, 0, { ...movingIssue, status: targetStatus });
    const nextIssues = BOARD_STATUSES.flatMap((status) => nextByStatus[status]);
    setSort("Manual");
    setIssues(nextIssues);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    const origin = dragOriginRef.current;
    clearDrag();
    if (!over) {
      if (origin) {
        setIssues(origin.rawIssues);
        setSort(origin.sort);
      }
      setAnnouncement("Move cancelled.");
      return;
    }
    const activeIssueId = String(active.id);
    const overId = String(over.id);
    const targetStatus = resolveTargetStatus(overId, issues);
    const movingIssue = issues.find((issue) => issue.id === activeIssueId);
    if (!targetStatus || !movingIssue) return;

    const allGrouped = Object.fromEntries(BOARD_STATUSES.map((status) => [status, orderedIssues.filter((issue) => issue.status === status)])) as Record<BoardStatus, BoardIssue[]>;
    const targetLaneBeforeMove = allGrouped[targetStatus];
    const nextByStatus = Object.fromEntries(BOARD_STATUSES.map((status) => [status, allGrouped[status].filter((issue) => issue.id !== activeIssueId)])) as Record<BoardStatus, BoardIssue[]>;
    const targetLane = nextByStatus[targetStatus];
    const overIndex = targetLaneBeforeMove.findIndex((issue) => issue.id === overId);
    const insertAt = overIndex >= 0 ? Math.min(overIndex, targetLane.length) : targetLane.length;
    targetLane.splice(insertAt, 0, { ...movingIssue, status: targetStatus });
    const nextIssues = BOARD_STATUSES.flatMap((status) => nextByStatus[status]);

    const baselineIssues = origin?.orderedIssues ?? issues;
    const changed = issuesSignature(nextIssues) !== issuesSignature(baselineIssues);

    if (changed) {
      setSort("Manual");
      setIssues(nextIssues);
      onIssuesChange?.(nextIssues);
      setJustDroppedId(activeIssueId);
      if (dropSettleTimerRef.current !== null) window.clearTimeout(dropSettleTimerRef.current);
      dropSettleTimerRef.current = window.setTimeout(() => {
        setJustDroppedId(null);
        dropSettleTimerRef.current = null;
      }, 440);
      setAnnouncement(`${movingIssue.id} moved to ${STATUS_META[targetStatus].label}.`);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const movedCard = Array.from(rootRef.current?.querySelectorAll<HTMLElement>("[data-issue-id]") ?? [])
          .find((card) => card.dataset.issueId === activeIssueId);
        (movedCard ?? statusFilterRef.current)?.focus({ preventScroll: true });
      }));
    } else {
      if (origin) {
        setIssues(origin.rawIssues);
        setSort(origin.sort);
      }
      setAnnouncement(`${movingIssue.id} stayed in ${STATUS_META[targetStatus].label}.`);
    }
  };

  return (
    <section
      ref={rootRef}
      data-theme={theme}
      data-dragging-board={activeId ? "true" : "false"}
      style={{ "--rb-lane-max-height": resolvedLaneMaxHeight } as CSSProperties}
      className={`mova-ai-theme rudder-board flex w-full min-w-0 flex-col rounded-xl border border-[var(--rb-divider)] bg-[var(--rb-shell)] text-[color:var(--rb-ink)] ${className}`}
      aria-label="Rudder issue board"
    >
      <style>{AI_THEME_STYLES}{`
        .rudder-board {
          container-type: inline-size;
          --rb-shell: #131317;
          --rb-toolbar: #17171c;
          --rb-lane-base: #1a1a21;
          --rb-lane-border: rgba(255, 255, 255, 0.08);
          --rb-card: #22222b;
          --rb-card-hover: #282833;
          --rb-card-border: rgba(255, 255, 255, 0.095);
          --rb-card-border-hover: rgba(255, 255, 255, 0.2);
          --rb-card-highlight: inset 0 1px 0 rgba(255, 255, 255, 0.06);
          --rb-card-shadow: 0 1px 2px rgba(0, 0, 0, 0.36);
          --rb-card-shadow-hover: 0 10px 24px -14px rgba(0, 0, 0, 0.72);
          --rb-ink: #f3f4f8;
          --rb-ink-secondary: #bcc0ce;
          --rb-ink-muted: #959aad;
          --rb-divider: rgba(255, 255, 255, 0.085);
          --rb-control: #1f1f27;
          --rb-control-hover: #2a2a36;
          --rb-control-active: #343444;
          --rb-control-border-strong: rgba(255, 255, 255, 0.36);
          --rb-popover: #262633;
          --rb-popover-border: rgba(255, 255, 255, 0.16);
          --rb-popover-shadow: 0 20px 44px -10px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.05);
          --rb-hidden-row: #1d1d25;
          --rb-status-check-ink: #0f172a;
          --rb-status-backlog: #fb923c;
          --rb-status-backlog-glow: #f97316;
          --rb-status-todo: #38bdf8;
          --rb-status-todo-glow: #0ea5e9;
          --rb-status-in-progress: #fbbf24;
          --rb-status-in-progress-glow: #f59e0b;
          --rb-status-in-review: #a78bfa;
          --rb-status-in-review-glow: #8b5cf6;
          --rb-status-blocked: #fb7185;
          --rb-status-blocked-glow: #f43f5e;
          --rb-status-done: #34d399;
          --rb-status-done-glow: #10b981;
          --rb-status-cancelled: #9499ab;
          --rb-status-cancelled-glow: #71717a;
          --rb-priority-critical: #fb7185;
          --rb-priority-high: #fb923c;
          --rb-priority-medium: #38bdf8;
          --rb-priority-low: #8b90a3;
          --rb-label-feature: #a78bfa;
          --rb-label-bug: #fb7185;
          --rb-label-spec: #38bdf8;
          --rb-label-other: #34d399;
          --rb-avatar-sky: #38bdf8;
          --rb-avatar-emerald: #34d399;
          --rb-avatar-violet: #a78bfa;
          --rb-avatar-rose: #fb7185;
          --rb-avatar-amber: #fbbf24;
          --rb-avatar-teal: #2dd4bf;
          --rb-scroll-thumb: rgba(255, 255, 255, 0.22);
          --rb-scroll-thumb-hover: rgba(255, 255, 255, 0.38);
        }
        .rudder-board[data-theme="light"] {
          --rb-shell: #f6f8fb;
          --rb-toolbar: #ffffff;
          --rb-lane-base: #eceff5;
          --rb-lane-border: rgba(15, 23, 42, 0.1);
          --rb-card: #ffffff;
          --rb-card-hover: #ffffff;
          --rb-card-border: rgba(15, 23, 42, 0.11);
          --rb-card-border-hover: rgba(15, 23, 42, 0.22);
          --rb-card-highlight: inset 0 1px 0 rgba(255, 255, 255, 0.96);
          --rb-card-shadow: 0 1px 2px rgba(15, 23, 42, 0.06), 0 1px 1px rgba(15, 23, 42, 0.03);
          --rb-card-shadow-hover: 0 10px 24px -14px rgba(15, 23, 42, 0.2), 0 2px 6px -2px rgba(15, 23, 42, 0.07);
          --rb-ink: #0f172a;
          --rb-ink-secondary: #3b4254;
          --rb-ink-muted: #525b6e;
          --rb-divider: rgba(15, 23, 42, 0.1);
          --rb-control: #ffffff;
          --rb-control-hover: #edf1f7;
          --rb-control-active: #e2e8f2;
          --rb-control-border-strong: rgba(15, 23, 42, 0.36);
          --rb-popover: #ffffff;
          --rb-popover-border: rgba(15, 23, 42, 0.15);
          --rb-popover-shadow: 0 18px 38px -10px rgba(15, 23, 42, 0.22), 0 4px 12px -4px rgba(15, 23, 42, 0.08);
          --rb-hidden-row: #ffffff;
          --rb-status-check-ink: #ffffff;
          --rb-status-backlog: #ea580c;
          --rb-status-backlog-glow: #f97316;
          --rb-status-todo: #0284c7;
          --rb-status-todo-glow: #0ea5e9;
          --rb-status-in-progress: #d97706;
          --rb-status-in-progress-glow: #f59e0b;
          --rb-status-in-review: #7c3aed;
          --rb-status-in-review-glow: #8b5cf6;
          --rb-status-blocked: #e11d48;
          --rb-status-blocked-glow: #f43f5e;
          --rb-status-done: #059669;
          --rb-status-done-glow: #10b981;
          --rb-status-cancelled: #525b6e;
          --rb-status-cancelled-glow: #64748b;
          --rb-priority-critical: #e11d48;
          --rb-priority-high: #ea580c;
          --rb-priority-medium: #0284c7;
          --rb-priority-low: #525b6e;
          --rb-label-feature: #6d28d9;
          --rb-label-bug: #be123c;
          --rb-label-spec: #0369a1;
          --rb-label-other: #047857;
          --rb-avatar-sky: #0284c7;
          --rb-avatar-emerald: #059669;
          --rb-avatar-violet: #7c3aed;
          --rb-avatar-rose: #e11d48;
          --rb-avatar-amber: #d97706;
          --rb-avatar-teal: #0d9488;
          --rb-scroll-thumb: rgba(15, 23, 42, 0.22);
          --rb-scroll-thumb-hover: rgba(15, 23, 42, 0.38);
        }
        .rudder-board :is(button,input,select,summary):focus-visible { outline: 2px solid color-mix(in srgb, var(--rb-status-todo) 75%, var(--rb-ink)); outline-offset: 2px; }
        .rudder-board .rudder-popover {
          background: var(--rb-popover);
          border-color: var(--rb-popover-border);
          box-shadow: var(--rb-popover-shadow);
        }
        .rudder-board .rudder-count-pill {
          background: color-mix(in srgb, var(--rb-s-color) 14%, var(--rb-control));
          color: color-mix(in srgb, var(--rb-s-color) 64%, var(--rb-ink));
        }
        .rudder-board .rudder-col {
          flex: 1 1 196px;
          min-width: 196px;
          max-width: 300px;
        }
        .rudder-board .rudder-hidden-rail {
          flex: 0 0 184px;
          width: 184px;
          min-width: 184px;
        }
        .rudder-board .rudder-board-lanes {
          min-height: min(380px, calc(var(--rb-lane-max-height, 460px) + 38px));
        }
        .rudder-board .rudder-hidden-list {
          max-height: var(--rb-lane-max-height, 460px);
        }
        .rudder-board .motion-kanban-lane[data-status]:not(.rudder-hidden-row) {
          position: relative;
          min-height: min(152px, var(--rb-lane-max-height, 460px));
          max-height: var(--rb-lane-max-height, 460px);
          background:
            radial-gradient(120% 38% at 50% 0%, color-mix(in srgb, var(--rb-s-glow) 13%, transparent) 0%, transparent 100%),
            color-mix(in srgb, var(--rb-s-glow) 4%, var(--rb-lane-base));
          border-color: transparent;
        }
        .rudder-board .motion-kanban-lane[data-status="backlog"]:not(.rudder-hidden-row),
        .rudder-board .motion-kanban-lane[data-status="cancelled"]:not(.rudder-hidden-row) {
          background:
            radial-gradient(115% 34% at 50% 0%, color-mix(in srgb, var(--rb-s-glow) 7%, transparent) 0%, transparent 100%),
            var(--rb-lane-base);
        }
        .rudder-board[data-theme="light"] .motion-kanban-lane[data-status]:not(.rudder-hidden-row) {
          background:
            radial-gradient(125% 42% at 50% 0%, color-mix(in srgb, var(--rb-s-glow) 11%, transparent) 0%, transparent 100%),
            color-mix(in srgb, var(--rb-s-glow) 5.5%, var(--rb-lane-base));
        }
        .rudder-board .motion-kanban-lane[data-status]:not(.rudder-hidden-row)[data-over="true"] {
          background:
            radial-gradient(125% 48% at 50% 0%, color-mix(in srgb, var(--rb-s-glow) 18%, transparent) 0%, transparent 100%),
            color-mix(in srgb, var(--rb-s-glow) 7%, var(--rb-lane-base));
          border-color: color-mix(in srgb, var(--rb-s-color) 62%, transparent);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--rb-s-color) 20%, transparent);
        }
        .rudder-board .rudder-hidden-row[data-status] {
          background:
            radial-gradient(62% 150% at 0% 50%, color-mix(in srgb, var(--rb-s-glow) 10%, transparent) 0%, transparent 74%),
            var(--rb-hidden-row);
          border-color: color-mix(in srgb, var(--rb-s-color) 16%, var(--rb-card-border));
          box-shadow: var(--rb-card-shadow);
        }
        .rudder-board .rudder-hidden-row[data-status="cancelled"] {
          background: var(--rb-hidden-row);
          border-color: var(--rb-card-border);
        }
        .rudder-board .rudder-hidden-row[data-status]:hover {
          border-color: color-mix(in srgb, var(--rb-s-color) 40%, var(--rb-card-border-hover));
          transform: translateY(-1px);
        }
        .rudder-board .rudder-hidden-row[data-status][data-over="true"] {
          background:
            radial-gradient(85% 160% at 0% 50%, color-mix(in srgb, var(--rb-s-glow) 20%, transparent) 0%, transparent 80%),
            color-mix(in srgb, var(--rb-s-glow) 9%, var(--rb-hidden-row));
          border-color: color-mix(in srgb, var(--rb-s-color) 68%, transparent);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--rb-s-color) 24%, transparent);
          transform: scale(1.015);
        }
        .rudder-board .rudder-card {
          background: var(--rb-card);
          border-color: var(--rb-card-border);
          box-shadow: var(--rb-card-highlight), var(--rb-card-shadow);
          transition:
            background-color 180ms cubic-bezier(0.22, 1, 0.36, 1),
            border-color 180ms cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 220ms cubic-bezier(0.22, 1, 0.36, 1),
            transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .rudder-board:not([data-dragging-board="true"]) .rudder-card:hover {
          background: var(--rb-card-hover);
          border-color: color-mix(in srgb, var(--rb-s-color, #94a3b8) 32%, var(--rb-card-border-hover));
          box-shadow: var(--rb-card-highlight), var(--rb-card-shadow-hover);
          transform: translateY(-1.5px);
        }
        .rudder-board:not([data-dragging-board="true"]) .rudder-card:active {
          transform: scale(0.992);
        }
        .rudder-board .rudder-card:focus-visible {
          border-color: color-mix(in srgb, var(--rb-s-color, #38bdf8) 70%, var(--rb-card-border-hover));
          box-shadow: 0 0 0 2px color-mix(in srgb, var(--rb-s-color, #38bdf8) 28%, transparent);
        }
        .rudder-board .rudder-card-slot {
          background: color-mix(in srgb, var(--rb-s-glow, #38bdf8) 11%, transparent);
          border-style: dashed;
          border-width: 1.5px;
          border-color: color-mix(in srgb, var(--rb-s-color, #38bdf8) 68%, transparent);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--rb-s-color, #38bdf8) 14%, transparent);
        }
        .rudder-board .rudder-card-overlay {
          background: var(--rb-card-hover);
          border-color: color-mix(in srgb, var(--rb-s-color, #94a3b8) 54%, var(--rb-card-border-hover));
          box-shadow:
            var(--rb-card-highlight),
            0 0 0 1px color-mix(in srgb, var(--rb-s-color, #94a3b8) 20%, transparent),
            0 22px 44px -12px rgba(0, 0, 0, 0.58),
            0 8px 18px -6px rgba(0, 0, 0, 0.34);
        }
        .rudder-board[data-theme="light"] .rudder-card-overlay {
          box-shadow:
            var(--rb-card-highlight),
            0 0 0 1px color-mix(in srgb, var(--rb-s-color, #94a3b8) 24%, transparent),
            0 22px 42px -14px rgba(15, 23, 42, 0.24),
            0 6px 16px -4px rgba(15, 23, 42, 0.12);
        }
        @keyframes rudder-card-settle {
          0% {
            transform: scale(1.016);
            box-shadow:
              0 0 0 1.5px color-mix(in srgb, var(--rb-s-color, #38bdf8) 65%, transparent),
              0 8px 20px -12px color-mix(in srgb, var(--rb-s-glow, #38bdf8) 42%, transparent);
          }
          55% {
            transform: scale(0.996);
          }
          100% {
            transform: scale(1);
            box-shadow: var(--rb-card-highlight), var(--rb-card-shadow);
          }
        }
        .rudder-board .motion-kanban-card[data-just-dropped="true"] {
          animation: rudder-card-settle 400ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .rudder-board .rudder-avatar {
          background: color-mix(in srgb, var(--rb-av) 18%, var(--rb-control));
          color: color-mix(in srgb, var(--rb-av) 74%, var(--rb-ink));
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--rb-av) 30%, transparent);
        }
        .rudder-board .rudder-label-pill {
          background: color-mix(in srgb, var(--rb-lb) 11%, var(--rb-control));
          border: 1px solid color-mix(in srgb, var(--rb-lb) 26%, var(--rb-card-border));
          color: color-mix(in srgb, var(--rb-lb) 52%, var(--rb-ink));
        }
        .rudder-board .rudder-scroll-x,
        .rudder-board .rudder-scroll-y {
          scrollbar-width: thin;
          scrollbar-color: var(--rb-scroll-thumb) transparent;
        }
        .rudder-board .rudder-scroll-x::-webkit-scrollbar {
          height: 5px;
        }
        .rudder-board .rudder-scroll-y::-webkit-scrollbar {
          width: 9px;
        }
        .rudder-board .rudder-scroll-x::-webkit-scrollbar-track,
        .rudder-board .rudder-scroll-y::-webkit-scrollbar-track {
          background: transparent;
        }
        .rudder-board .rudder-scroll-x::-webkit-scrollbar-thumb {
          background: var(--rb-scroll-thumb);
          border-radius: 999px;
        }
        .rudder-board .rudder-scroll-y::-webkit-scrollbar-thumb {
          background: var(--rb-scroll-thumb);
          border-radius: 999px;
          border: 2px solid transparent;
          background-clip: content-box;
        }
        .rudder-board .rudder-scroll-x::-webkit-scrollbar-thumb:hover,
        .rudder-board .rudder-scroll-y::-webkit-scrollbar-thumb:hover {
          background: var(--rb-scroll-thumb-hover);
        }
        .rudder-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }
        .rudder-toolbar-primary {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .rudder-toolbar-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
          margin-left: auto;
        }
        .rudder-list-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: center;
          gap: 16px;
        }
        .rudder-list-meta {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }
        .rudder-list-col {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          min-width: 0;
          flex-shrink: 0;
        }
        .rudder-list-col-priority { width: 20px; justify-content: center; }
        .rudder-list-col-label { width: 78px; }
        .rudder-list-col-assignee { width: 82px; }
        .rudder-list-col-reviewer { width: 74px; }
        .rudder-list-col-project { width: 76px; }
        .rudder-list-col-date { min-width: 56px; justify-content: flex-end; }
        .rudder-list-col-updated { min-width: 84px; justify-content: flex-end; }
        @container (max-width: 899px) {
          .rudder-list-row {
            grid-template-columns: minmax(0, 1fr);
            gap: 8px;
          }
          .rudder-list-meta {
            flex-wrap: wrap;
            gap: 8px 12px;
            padding-left: 26px;
          }
          .rudder-list-col {
            width: auto !important;
            justify-content: flex-start;
          }
          .rudder-list-spacer {
            display: none;
          }
        }
        @container (max-width: 639px) {
          .rudder-board .rudder-col {
            flex: 0 0 264px;
            width: 264px;
            min-width: 264px;
            max-width: 264px;
          }
          .rudder-board .rudder-hidden-rail {
            flex: 0 0 212px;
            width: 212px;
            min-width: 212px;
          }
          .rudder-toolbar {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
          }
          .rudder-toolbar-primary {
            justify-content: space-between;
            width: 100%;
          }
          .rudder-toolbar-actions {
            width: 100%;
            margin-left: 0;
            justify-content: flex-start;
            gap: 4px;
          }
          .rudder-toolbar-new-btn {
            margin-left: auto;
          }
          .rudder-board .rudder-scroll-x {
            scrollbar-width: none;
          }
          .rudder-board .rudder-scroll-x::-webkit-scrollbar {
            display: none;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .motion-kanban-card,
          .motion-kanban-lane,
          .rudder-card,
          .rudder-hidden-row {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
      <p className="sr-only" aria-live="assertive">{announcement}</p>

      <div className="rudder-toolbar relative z-30 rounded-t-xl border-b border-[var(--rb-divider)] bg-[var(--rb-toolbar)] px-3.5 py-2.5 text-xs text-[color:var(--rb-ink-secondary)]">
        <div className="rudder-toolbar-primary">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--rb-ink-secondary)]">Issues</h2>
            <span className="rounded-md bg-[var(--rb-control)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[color:var(--rb-ink-muted)]">{filtered.length}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Show working issues"
              aria-pressed={statusFilter === "in_progress"}
              onClick={() => setStatusFilter((value) => value === "in_progress" ? "all" : "in_progress")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-medium tabular-nums transition-colors ${statusFilter === "in_progress" ? "border-[color:color-mix(in_srgb,var(--rb-status-in-progress)_50%,transparent)] bg-[color:color-mix(in_srgb,var(--rb-status-in-progress)_14%,var(--rb-control))] text-[color:var(--rb-ink)]" : "border-[var(--rb-card-border)] bg-[var(--rb-control)] hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)]"}`}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: workingCount > 0 ? "var(--rb-status-in-progress)" : "var(--rb-ink-muted)" }}
              />
              {workingCount} working
            </button>

            <div className="flex items-center rounded-lg border border-[var(--rb-card-border)] bg-[var(--rb-control)] p-0.5">
              {(["list", "board"] as const).map((mode) => {
                const active = view === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-label={mode === "list" ? "List view" : "Board view"}
                    aria-pressed={active}
                    onClick={() => setView(mode)}
                    className={`relative z-10 rounded-md p-1 transition-colors ${active ? "text-[color:var(--rb-ink)]" : "text-[color:var(--rb-ink-muted)] hover:text-[color:var(--rb-ink)]"}`}
                  >
                    {active ? (
                      <motion.span
                        layoutId={`${viewPillId}-active`}
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 480, damping: 34 }}
                        className="absolute inset-0 -z-10 rounded-md bg-[var(--rb-control-active)] shadow-xs"
                      />
                    ) : null}
                    {mode === "list" ? <List className="h-3.5 w-3.5" /> : <Columns3 className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="rudder-toolbar-actions">
          <ToolbarPopover label="Filter" triggerRef={statusFilterRef} icon={<Filter className="h-3 w-3" />}>
            <div role="radiogroup" aria-label="Issue status" className="space-y-0.5">
              {["all", ...BOARD_STATUSES].map((status) => {
                const selected = statusFilter === status;
                return (
                  <label
                    key={status}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors ${selected ? "bg-[var(--rb-control-active)] text-[color:var(--rb-ink)]" : "text-[color:var(--rb-ink-secondary)] hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)]"}`}
                  >
                    <input
                      type="radio"
                      className="sr-only peer"
                      name={`${sortGroupId}-status`}
                      checked={selected}
                      onChange={() => setStatusFilter(status)}
                    />
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--rb-status-todo)] ${selected ? "border-[var(--rb-status-todo)] bg-[color:color-mix(in_srgb,var(--rb-status-todo)_18%,transparent)]" : "border-[var(--rb-control-border-strong)]"}`}
                    >
                      {selected ? <span className="h-1.5 w-1.5 rounded-full bg-[var(--rb-status-todo)]" /> : null}
                    </span>
                    {status !== "all" ? <StatusIcon status={status as BoardStatus} /> : null}
                    <span className="flex-1">{status === "all" ? "All statuses" : STATUS_META[status as BoardStatus].label}</span>
                  </label>
                );
              })}
            </div>
          </ToolbarPopover>

          <ToolbarPopover label="Sort" icon={<ArrowUpDown className="h-3 w-3" />}>
            <div role="radiogroup" aria-label="Sort field" className="space-y-0.5">
              {["Manual", "Status", "Priority", "Title", "Created", "Updated"].map((value) => {
                const selected = sort === value;
                return (
                  <label
                    key={value}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors ${selected ? "bg-[var(--rb-control-active)] text-[color:var(--rb-ink)]" : "text-[color:var(--rb-ink-secondary)] hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)]"}`}
                  >
                    <input
                      className="sr-only peer"
                      type="radio"
                      name={sortGroupId}
                      checked={selected}
                      onChange={() => setSort(value)}
                    />
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--rb-status-todo)] ${selected ? "border-[var(--rb-status-todo)] bg-[color:color-mix(in_srgb,var(--rb-status-todo)_18%,transparent)]" : "border-[var(--rb-control-border-strong)]"}`}
                    >
                      {selected ? <span className="h-1.5 w-1.5 rounded-full bg-[var(--rb-status-todo)]" /> : null}
                    </span>
                    <span className="flex-1">{value}</span>
                    {selected ? <Check className="ml-auto h-3 w-3 text-[var(--rb-status-todo)]" /> : null}
                  </label>
                );
              })}
            </div>
            <button
              type="button"
              disabled={sort === "Manual"}
              onClick={() => setDescending((value) => !value)}
              aria-label="Toggle sort direction"
              className="mt-1 flex w-full items-center gap-2 border-t border-[var(--rb-divider)] px-2 pt-2 pb-1 text-left text-[color:var(--rb-ink-secondary)] transition-colors hover:text-[color:var(--rb-ink)] disabled:opacity-40"
            >
              <ArrowUpDown className="h-3 w-3" />
              {descending ? "Descending" : "Ascending"}
            </button>
          </ToolbarPopover>

          <ToolbarPopover label="Display" icon={<SlidersHorizontal className="h-3 w-3" />}>
            <div className="space-y-0.5">
              {DISPLAY_FIELDS.map((field) => {
                const checked = display.includes(field);
                return (
                  <label
                    key={field}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors ${checked ? "text-[color:var(--rb-ink)]" : "text-[color:var(--rb-ink-secondary)]"} hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)]`}
                  >
                    <input
                      className="sr-only peer"
                      type="checkbox"
                      checked={checked}
                      onChange={() => setDisplay((fields) => fields.includes(field) ? fields.filter((value) => value !== field) : [...fields, field])}
                    />
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--rb-status-todo)] ${checked ? "border-[var(--rb-status-todo)] bg-[var(--rb-status-todo)] text-[color:var(--rb-status-check-ink)]" : "border-[var(--rb-control-border-strong)] bg-transparent"}`}
                    >
                      {checked ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : null}
                    </span>
                    <span>{field}</span>
                  </label>
                );
              })}
            </div>
          </ToolbarPopover>

          <button
            type="button"
            aria-label="New issue"
            onClick={(event) => openCreate(statusFilter === "all" ? "backlog" : statusFilter as BoardStatus, event.currentTarget)}
            className="rudder-toolbar-new-btn inline-flex items-center gap-1 rounded-lg border border-[var(--rb-card-border)] bg-[var(--rb-control)] px-2.5 py-1.5 font-medium text-[color:var(--rb-ink)] transition-colors hover:border-[var(--rb-card-border-hover)] hover:bg-[var(--rb-control-hover)]"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>New</span>
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {creating ? (
          <motion.form
            key="create-issue-form"
            initial={reduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: SILKY_EASE }}
            onAnimationStart={() => setCreateAnimating(true)}
            onAnimationComplete={() => setCreateAnimating(false)}
            style={{ overflow: createAnimating ? "hidden" : "visible" }}
            onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); closeCreate(); } }}
            className="relative z-20"
            onSubmit={(event) => {
              event.preventDefault();
              if (!draft.trim()) return;
              let sequence = issues.length + 1;
              while (issues.some((issue) => issue.id === `ISS-${sequence}`)) sequence++;
              const next: BoardIssue[] = [
                ...issues,
                {
                  id: `ISS-${sequence}`,
                  title: draft.trim(),
                  status: creating,
                  priority: "medium",
                  assignee: "Unassigned",
                  project: "No project",
                  labels: [],
                  created: new Date().toISOString().slice(0, 10),
                },
              ];
              setIssues(next);
              onIssuesChange?.(next);
              setStatusFilter("all");
              closeCreate();
              setAnnouncement("Issue created.");
            }}
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--rb-divider)] bg-[var(--rb-toolbar)] px-3.5 py-2.5">
              <input
                ref={createInputRef}
                required
                aria-label="New issue title"
                placeholder="Issue title..."
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                className="min-w-[180px] flex-1 rounded-lg border border-[var(--rb-card-border-hover)] bg-[var(--rb-card)] px-3 py-1.5 text-sm text-[color:var(--rb-ink)] placeholder:text-[color:var(--rb-ink-muted)]"
              />
              <CreateStatusPicker value={creating} onChange={setCreating} />
              <button
                type="submit"
                disabled={!draft.trim()}
                className="rounded-lg bg-[var(--rb-ink)] px-3 py-1.5 text-xs font-semibold text-[color:var(--rb-shell)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
              >
                Create
              </button>
              <button
                type="button"
                onClick={closeCreate}
                className="rounded-lg border border-[var(--rb-card-border)] bg-[var(--rb-control)] px-2.5 py-1.5 text-xs text-[color:var(--rb-ink-secondary)] transition-colors hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)]"
              >
                Cancel
              </button>
            </div>
          </motion.form>
        ) : null}
      </AnimatePresence>

      <DisplayContext.Provider value={display}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            initial={reduceMotion ? false : { opacity: 0, x: view === "list" ? -8 : 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: view === "list" ? 8 : -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: SILKY_EASE }}
            className="relative z-0 min-h-0 flex-1"
          >
            {view === "list" ? (
              <div className="rudder-scroll-y max-h-[520px] overflow-y-auto overscroll-y-contain">
                {filtered.map((issue) => (
                  <IssueListRow key={issue.id} issue={issue} showReviewerTrack={hasAnyReviewer} />
                ))}
                {filtered.length === 0 ? <p className="py-10 text-center text-sm text-[color:var(--rb-ink-secondary)]">No issues match this filter.</p> : null}
                <button
                  ref={listCreateRef}
                  type="button"
                  onClick={(event) => openCreate(statusFilter === "all" ? "backlog" : statusFilter as BoardStatus, event.currentTarget)}
                  className="flex w-full items-center gap-2 px-4 py-3 text-xs text-[color:var(--rb-ink-secondary)] transition-colors hover:bg-[var(--rb-control-hover)] hover:text-[color:var(--rb-ink)]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add issue
                </button>
              </div>
            ) : (
              <DndContext
                autoScroll={{ acceleration: 6, interval: 10, layoutShiftCompensation: false, threshold: { x: 0.12, y: 0.18 } }}
                collisionDetection={collisionDetection}
                measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
                onDragCancel={clearDrag}
                onDragEnd={handleDragEnd}
                onDragMove={handleDragMove}
                onDragOver={handleDragOver}
                onDragStart={handleDragStart}
                sensors={sensors}
              >
                <div className="relative">
                  <div
                    ref={setBoardScrollEl}
                    className="rudder-scroll-x overflow-x-auto overscroll-x-contain px-3 pt-3 pb-4"
                  >
                    <div className="rudder-board-lanes flex w-full items-stretch gap-2.5">
                      {visibleStatuses.map((status) => (
                        <Fragment key={status}>
                          <BoardColumn
                            issues={grouped[status]}
                            status={status}
                            justDroppedId={justDroppedId}
                            reduceMotion={reduceMotion}
                            isTargetLane={Boolean(activeId && overStatus === status)}
                            laneMaxHeight={resolvedLaneMaxHeight}
                            onCreate={openCreate}
                          />
                        </Fragment>
                      ))}
                      {hiddenStatuses.length > 0 ? (
                        <div
                          className="rudder-hidden-rail flex min-h-0 flex-col"
                          data-testid="kanban-hidden-columns"
                        >
                          <div className="mb-1.5 flex h-8 items-center gap-2 px-1.5">
                            <span className="truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-[color:var(--rb-ink-muted)]">Hidden columns</span>
                            <span className="ml-auto shrink-0 rounded-full bg-[var(--rb-control)] px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-[color:var(--rb-ink-muted)]">{hiddenStatuses.length}</span>
                          </div>
                          <div className="rudder-scroll-y rudder-hidden-list space-y-2 overflow-y-auto overflow-x-hidden overscroll-y-contain pr-0.5">
                            {hiddenStatuses.map((status) => (
                              <Fragment key={status}>
                                <HiddenStatus status={status} onCreate={openCreate} />
                              </Fragment>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {scrollEdges.left ? (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-7 rounded-bl-xl"
                      style={{ background: "linear-gradient(to right, var(--rb-shell), transparent)" }}
                    />
                  ) : null}
                  {scrollEdges.right ? (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-0 w-8 rounded-br-xl"
                      style={{ background: "linear-gradient(to left, var(--rb-shell), transparent)" }}
                    />
                  ) : null}
                </div>
                <DragOverlay
                  dropAnimation={reduceMotion ? null : {
                    duration: 240,
                    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                    sideEffects: defaultDropAnimationSideEffects({
                      styles: { active: { opacity: "0.35" } },
                    }),
                  }}
                >
                  {activeIssue ? (
                    <DragOverlayCard
                      issue={activeIssue}
                      tilt={springTilt}
                      width={activeCardWidth}
                      reduceMotion={reduceMotion}
                    />
                  ) : null}
                </DragOverlay>
              </DndContext>
            )}
          </motion.div>
        </AnimatePresence>
      </DisplayContext.Provider>
    </section>
  );
}

export default RudderIssueBoard;
