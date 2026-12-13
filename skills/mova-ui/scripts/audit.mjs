#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { lstat, readdir, readFile } from 'node:fs/promises';
import { extname, basename, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const EXTENSIONS = new Set(['.css', '.scss', '.sass', '.less', '.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.vue', '.svelte']);
const MARKUP_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.vue', '.svelte']);
const IGNORED = new Set(['node_modules', 'dist', 'build', 'coverage', 'vendor', 'test-results', 'playwright-report', '.next', '.nuxt', '.svelte-kit']);
const TEST_FILE_RE = /(?:^|\/)(?:__tests__\/.*|[^/]+\.(?:test|spec)\.[jt]sx?)$/i;
const SHARED_PRIMITIVE_RE = /(?:^|\/)(?:components\/)?(?:ui|primitives)\/[^/]+\.(?:[jt]sx?|vue|svelte)$/i;
const OWN_DIRECTORY = fileURLToPath(new URL('../', import.meta.url));

const RULES = [
  { id: 'transition-all', pattern: /\btransition\s*:\s*all\b|\btransition-all\b/, confidence: 'high', severity: 'review', message: 'Broad transition target; name only the properties this interaction needs.' },
  { id: 'layout-transition', pattern: /\btransition(?:-property)?\s*:[^;\n]*(?:\bwidth\b|\bheight\b|\btop\b|\bleft\b)/, confidence: 'medium', severity: 'review', message: 'Layout property transition; verify that changing size or position is intentional and profile it.' },
  { id: 'infinite-motion', pattern: /\banimation[^;\n]*\binfinite\b|\brepeat\s*:\s*Infinity\b|\banimate-ping\b|\banimate-bounce\b/, confidence: 'medium', severity: 'review', message: 'Repeating motion; check purpose, cancellation, pause behavior, and reduced-motion coverage.' },
  { id: 'persistent-will-change', pattern: /\bwill-change\s*:\s*(?!auto\b)[a-z]/, confidence: 'low', severity: 'info', message: 'Inspect will-change lifetime; do not keep speculative compositing hints without evidence.' },
];

const REDUCED_MOTION_RE = /prefers-reduced-motion|useReducedMotion|use-reduced-motion|motion-reduce:|motion-safe:|reducedMotion/;
const MOTION_LIB_RE = /framer-motion|motion\/react|@mova-ui\/react|AnimatePresence|layoutId|startViewTransition|theme-wave-transition/;
const CSS_OVERLAY_MOTION_RE = /data-starting-style|data-ending-style|data-(?:open|closed):animate-|data-\[state=(?:open|closed)\]:animate-|--mova-duration-|\banimate-in\b|\banimate-out\b/;
const COMPANION_CSS_IMPORT_RE = /^\s*import\s+['"]\.\/[^'"]+\.(?:css|scss|sass|less)['"]/m;
const PORTAL_RE = /createPortal|<[A-Z]?\w*Portal\b|\b\w+\.Portal\b|<Teleport\b/;
const INTERACTIVE_CONTROL_RE = /<(?:button|input|select|textarea|details|summary|dialog)\b|\b(?:onClick|onKeyDown|onChange|onCheckedChange|onValueChange|onOpenChange|role|aria-expanded|aria-selected|aria-checked|aria-pressed)\s*=|@(?:radix-ui|base-ui|headlessui)\//;
const RAW_PRIMITIVE_IMPL_RE = /<(?:select|details|dialog|button)\b|\bonContextMenu\s*=|@(?:radix-ui|base-ui|headlessui)\//;

function stripCommentsPreserveLines(source) {
  const withoutBlocks = source.replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' '));
  return withoutBlocks.split(/\r?\n/).map(line => (/^\s*\/\//.test(line) ? '' : line));
}

function normalizePosixPath(filePath) {
  return String(filePath).replace(/\\/g, '/');
}

function collectDelegatedOverlayImports(source, isInsideSharedUi) {
  const sharedUiImports = new Set();
  const chartTooltipImports = new Set();
  const importRe = /^\s*import\s+(?!type\b)(?:([A-Z]\w*)(?:\s*,\s*)?)?(?:\{([^}]+)\})?\s+from\s+['"]([^'"]+)['"]/gm;
  for (const match of source.matchAll(importRe)) {
    const [, defaultName, namedList, specifier] = match;
    const isSharedPath = /(?:^|\/)(?:components\/)?(?:ui|primitives)\//i.test(specifier)
      || (isInsideSharedUi && /^\.\/[^/]+$/.test(specifier) && !/\.(?:css|scss|sass|less)$/.test(specifier));
    const isChartLib = /^(?:recharts|victory|echarts|@visx\/|@nivo\/)/.test(specifier);
    if (!isSharedPath && !isChartLib) continue;
    const names = [];
    if (defaultName) names.push(defaultName);
    if (namedList) {
      for (const part of namedList.split(',')) {
        const trimmed = part.trim().replace(/^type\s+/, '');
        if (!trimmed) continue;
        const alias = trimmed.includes(' as ') ? trimmed.split(/\s+as\s+/)[1].trim() : trimmed;
        if (/^[A-Z]/.test(alias)) names.push(alias);
      }
    }
    for (const name of names) {
      if (isSharedPath) sharedUiImports.add(name);
      if (isChartLib) chartTooltipImports.add(name);
    }
  }
  return { sharedUiImports, chartTooltipImports };
}

function hasFixedInsetInWindow(lines, startIndex) {
  if (!/\b(?:fixed|inset-0)\b/.test(lines[startIndex])) return false;
  const snippet = lines.slice(startIndex, startIndex + 4).join(' ');
  const fixedIdx = snippet.search(/\bfixed\b/);
  const insetIdx = snippet.search(/\binset-0\b/);
  if (fixedIdx === -1 || insetIdx === -1) return false;
  const between = snippet.slice(Math.min(fixedIdx, insetIdx), Math.max(fixedIdx, insetIdx));
  return !/<\/?[A-Za-z]/.test(between);
}

function hasUnsharedTag(line, regex, sharedUiImports) {
  const match = line.match(regex);
  if (!match) return false;
  return !sharedUiImports.has(match[1]);
}

/** Lexical candidates only. Context, shared guards and browser behavior need review. */
export function auditSource(source, file = '<source>') {
  const lines = stripCommentsPreserveLines(source);
  const findings = [];
  let firstMotion = 0;
  for (const [index, line] of lines.entries()) {
    const motion = /\btransition|\banimation|\banimate\b|\bduration|\bwhileHover|\bwhileTap|\bstagger/.test(line);
    if (motion && !firstMotion) firstMotion = index + 1;
    for (const rule of RULES) {
      if (!rule.pattern.test(line)) continue;
      findings.push({ rule: rule.id, file, line: index + 1, severity: rule.severity, confidence: rule.confidence, message: rule.message });
    }
    const literal = /\b\d+(?:\.\d+)?(?:ms|s)\b|\b(?:duration|delay|staggerChildren)\s*:\s*\d|\b(?:duration|delay)-\d|\b(?:duration|delay)-\[/.test(line);
    if (motion && literal) findings.push({ rule: 'ad-hoc-timing', file, line: index + 1, severity: 'info', confidence: 'medium', message: 'Timing literal; infer its purpose and compare existing tokens. Do not replace by nearest number.' });
  }
  const guard = REDUCED_MOTION_RE.test(lines.join('\n'));
  if (firstMotion && !guard) findings.push({ rule: 'reduced-motion-not-seen', file, line: firstMotion, severity: 'info', confidence: 'low', message: 'No recognized guard in this file; inspect shared providers, hooks and styles before calling coverage missing.' });
  return findings;
}

/**
 * High-recall static inventory of small interactive component upgrade opportunities.
 * Deduplicated per (file, pattern) so large files do not drown out other slots.
 */
export function scanOpportunities(source, file = '<source>') {
  const normalizedFile = normalizePosixPath(file);
  if (file !== '<source>' && (!MARKUP_EXTENSIONS.has(extname(normalizedFile)) || TEST_FILE_RE.test(normalizedFile))) {
    return [];
  }
  const lines = stripCommentsPreserveLines(source);
  const full = lines.join('\n');

  // Compute all whole-file flags once to keep scanning linear O(N).
  const isSharedPrimitiveFile = SHARED_PRIMITIVE_RE.test(normalizedFile);
  const { sharedUiImports, chartTooltipImports } = collectDelegatedOverlayImports(full, isSharedPrimitiveFile);
  const delegatedTooltipImports = new Set([...sharedUiImports, ...chartTooltipImports]);
  const hasMotionLib = MOTION_LIB_RE.test(full);
  const hasCssOverlayMotion = CSS_OVERLAY_MOTION_RE.test(full);
  const hasCompanionCss = COMPANION_CSS_IMPORT_RE.test(full);
  const hasOverlayMotion = hasMotionLib || hasCssOverlayMotion;
  const hasLayoutIndicator = /\blayoutId\b|from\s+['"][^'"]*(?:pill-tabs|ab-segmented-tabs|ai-sidebar-nav|animated-sidebar)['"]/.test(full);
  const hasHeightDisclosure = /grid-rows-\[|grid-template-rows|AnimatePresence|from\s+['"][^'"]*square-accordion['"]|max-h-\[|CollapsibleContent|Collapsible\.Panel|--collapsible-panel-height|transition-\[[^\]]*\b(?:height|grid-template-rows)\b/.test(full);
  const hasReducedMotion = REDUCED_MOTION_RE.test(full);
  const hasPortal = PORTAL_RE.test(full);
  const hasSubmitBusy = /\b(?:isSubmitting|submitting|isPending|pending|isSaving|saving|isLoading)\b/.test(full);
  const hasSubmitMotion = /from\s+['"][^'"]*form-submit-button['"]/.test(full);
  const hasThemeTransition = /\bstartViewTransition\b|from\s+['"][^'"]*theme-(?:wave-transition|toggle)['"]/.test(full);
  const hasSearchExpand = /from\s+['"][^'"]*search-expand['"]/.test(full);
  const hasActiveNav = /\b(?:aria-current|isActive|activeTab|activeItem|activeNav|activeRoute|pathname\s*===)\b/.test(full);
  const hasDisclosureState = /\b(?:open|isOpen|expanded|isExpanded|collapsed|isCollapsed)\b/.test(full);
  const hasTabRoleContext = /role\s*=\s*["'](?:tablist|tab)["']/.test(full);

  const byPattern = new Map();
  function record(pattern, entry) {
    const existing = byPattern.get(pattern);
    if (existing) {
      existing.occurrences += 1;
      return;
    }
    byPattern.set(pattern, { ...entry, pattern, file, occurrences: 1 });
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineNo = i + 1;
    const window4 = lines.slice(i, i + 4).join(' ');

    // 1. Native controls & unportaled fixed overlays
    if (/<select(?:\s|>|$)/.test(line)) {
      record('native-select', {
        bucket: 'native-controls',
        slot: 'select',
        line: lineNo,
        confidence: 'high',
        suggestedMode: 'motion-adaptation-only',
        message: 'Native <select> detected; upgrade to an accessible custom select primitive with Mova dropdown motion unless intentionally kept.',
      });
    }
    if (/<input\b/.test(line) && /\btype\s*=\s*(?:["'](?:checkbox|radio)["']|\{\s*["'](?:checkbox|radio)["']\s*\})/.test(window4)) {
      record('native-checkbox-radio', {
        bucket: 'native-controls',
        slot: 'toggle-checkbox',
        line: lineNo,
        confidence: 'medium',
        suggestedMode: 'adapted-onto-primitive',
        message: 'Native checkbox/radio detected; consider solid-switch, checkbox-draw, or radio-scale while keeping input/radiogroup semantics.',
      });
    }
    if (/<details(?:\s|>|$)/.test(line)) {
      record('native-details', {
        bucket: 'native-controls',
        slot: 'accordion',
        line: lineNo,
        confidence: 'medium',
        suggestedMode: 'adapted-onto-primitive',
        message: 'Native <details> disclosure snaps open without height transition; consider smooth disclosure motion.',
      });
    }
    if (!hasPortal && hasFixedInsetInWindow(lines, i)) {
      record('unportaled-fixed-overlay', {
        bucket: 'native-controls',
        slot: 'dialog-sheet',
        line: lineNo,
        confidence: 'medium',
        suggestedMode: 'motion-adaptation-only',
        message: 'Fixed fullscreen overlay without visible Portal in this file; verify document.body mounting so ancestor transforms never clip backdrops.',
      });
    }

    // 2. Tabs & disclosure / accordion
    if (!hasLayoutIndicator && (/role\s*=\s*["'](?:tablist|tab)["']/.test(line) || (hasTabRoleContext && /\baria-selected\s*=/.test(line)))) {
      record('static-tabs', {
        bucket: 'tabs-disclosure',
        slot: 'tabs',
        line: lineNo,
        confidence: 'high',
        suggestedMode: 'adapted-onto-primitive',
        message: 'Tablist or tab controls without a shared active indicator; consider pill-tabs or ab-segmented-tabs.',
      });
    }
    const lineWithoutSideRotate = line.replace(/[^\s"'`]*data-\[side=[^\]]+\]:rotate-(?:90|180)\b/g, '');
    if (!hasHeightDisclosure && hasDisclosureState && /\brotate-(?:90|180)\b/.test(lineWithoutSideRotate)) {
      record('chevron-only-disclosure', {
        bucket: 'tabs-disclosure',
        slot: 'accordion',
        line: lineNo,
        confidence: 'medium',
        suggestedMode: 'adapted-onto-primitive',
        message: 'Chevron rotation without visible panel height transition; animate disclosure height or grid-rows, not only the icon.',
      });
    }
    if (!hasMotionLib && !hasHeightDisclosure && (/\baria-expanded\s*=/.test(line) || /\{\s*(?:(?:is|has|show)(?:Open|Expanded|Accordion|Collapse|Panel)\w*|(?:open|expanded|accordionOpen|panelOpen))\s*&&/.test(line))) {
      record('instant-conditional-panel', {
        bucket: 'tabs-disclosure',
        slot: 'accordion',
        line: lineNo,
        confidence: 'low',
        suggestedMode: 'adapted-onto-primitive',
        message: 'Conditional disclosure panel appears without visible enter/exit transition; check whether height or fade/scale motion fits.',
      });
    }

    // 3. Menus, popovers, dialogs, tooltips
    if (!hasOverlayMotion && (/role\s*=\s*["'](?:menu|menubar|listbox)["']/.test(line) || /\bonContextMenu\s*=/.test(line) || hasUnsharedTag(line, /<((?:DropdownMenu|ContextMenu|Popover)(?:Content)?)\b/, sharedUiImports))) {
      record('menu-or-popover', {
        bucket: 'menus-overlays',
        slot: 'menu-popover',
        line: lineNo,
        confidence: 'high',
        suggestedMode: 'motion-adaptation-only',
        message: 'Menu/context-menu/popover surface without visible motion; keep Portal & keyboard semantics and graft submenu-flyout or context-menu motion.',
      });
    }
    if (!hasOverlayMotion && (/role\s*=\s*["'](?:dialog|alertdialog)["']/.test(line) || /\baria-modal\s*=/.test(line) || hasUnsharedTag(line, /<((?:Dialog|Sheet|Drawer|Modal)(?:Content)?)\b/, sharedUiImports))) {
      record('dialog-or-drawer', {
        bucket: 'menus-overlays',
        slot: 'dialog-sheet',
        line: lineNo,
        confidence: 'high',
        suggestedMode: 'motion-adaptation-only',
        message: 'Dialog/drawer surface without visible motion; apply Portal + backdrop/surface timing and verify Escape/focus-return/scroll-lock cleanup.',
      });
    }
    if (!hasOverlayMotion && (/role\s*=\s*["']tooltip["']/.test(line) || hasUnsharedTag(line, /<(Tooltip(?:Content)?)\b/, delegatedTooltipImports))) {
      record('tooltip-surface', {
        bucket: 'menus-overlays',
        slot: 'tooltip',
        line: lineNo,
        confidence: 'medium',
        suggestedMode: 'motion-adaptation-only',
        message: 'Tooltip surface without visible motion; add hover delay and subtle fade/settle (or tooltip-card for rich previews).',
      });
    }

    // 4. Sidebar & navigation active indicator
    const definesSidebar = /<aside(?:\s|>|$)/.test(line) || (/^\s*(?:export\s+)?(?:default\s+)?(?:function|const)\s+\w*(?:Sidebar|SideNav|NavRail)\w*\b/.test(line));
    if (!hasLayoutIndicator && hasActiveNav && definesSidebar) {
      record('sidebar-nav', {
        bucket: 'navigation-sidebar',
        slot: 'sidebar',
        line: lineNo,
        confidence: 'medium',
        suggestedMode: 'adapted-onto-primitive',
        message: 'Sidebar/navigation rail with active state but no shared indicator motion; consider ai-sidebar-nav (Track A) or animated-sidebar (Track B).',
      });
    }

    // 5. Loaders, submit feedback, search, theme
    if (/\banimate-spin\b|\banimate-pulse\b/.test(line) || />\s*(?:Loading(?:\.{3}|…)?|加载中(?:\.{3}|…)?)\s*</.test(line)) {
      record('spinner-or-bare-loading', {
        bucket: 'feedback-loaders-theme',
        slot: 'loader',
        line: lineNo,
        confidence: 'medium',
        suggestedMode: 'direct-install',
        message: 'Generic spinner/pulse or bare Loading text; prefer equal-height fluid-skeleton or compact ios-spinner with reduced-motion stop.',
      });
    }
    if (hasSubmitBusy && !hasSubmitMotion && /\btype\s*=\s*["']submit["']/.test(line)) {
      record('submit-busy-button', {
        bucket: 'feedback-loaders-theme',
        slot: 'button-submit',
        line: lineNo,
        confidence: 'medium',
        suggestedMode: 'adapted-onto-primitive',
        message: 'Async submit button detected; consider tactile busy/success state feedback (form-submit-button) without faking optimistic billing/delete success.',
      });
    }
    if (!hasThemeTransition && (/classList\.toggle\(\s*['"]dark['"]/.test(line) || /\bsetTheme\s*\(/.test(line) || /dataset\.theme\s*=/.test(line))) {
      record('theme-switch', {
        bucket: 'feedback-loaders-theme',
        slot: 'theme',
        line: lineNo,
        confidence: 'medium',
        suggestedMode: 'direct-install',
        message: 'Instant theme switch detected; consider theme-wave-transition or theme-toggle with reduced-motion fallback.',
      });
    }
    if (!hasSearchExpand && (/\btype\s*=\s*["']search["']/.test(line) || /\bplaceholder\s*=\s*["'][^"']*(?:Search|搜索)[^"']*["']/.test(line))) {
      record('search-input', {
        bucket: 'feedback-loaders-theme',
        slot: 'input-search',
        line: lineNo,
        confidence: 'low',
        suggestedMode: 'adapted-onto-primitive',
        message: 'Search input detected; check whether compact expandable search-expand fits this toolbar.',
      });
    }
  }

  // 6. Shared UI primitives directory (upgrade once -> benefits every consumer)
  if (isSharedPrimitiveFile && /<[A-Za-z]/.test(full) && INTERACTIVE_CONTROL_RE.test(full)) {
    const isSfc = /\.(?:vue|svelte)$/i.test(normalizedFile);
    const entryIdx = isSfc
      ? Math.max(0, lines.findIndex(line => /<(?:template|script)\b/.test(line)))
      : lines.findIndex(line => /^\s*export\s+(?:default\s+)?(?:function|const|class)\s+[A-Z]/.test(line));
    const isCompositeUiWrapper = sharedUiImports.size > 0 && !RAW_PRIMITIVE_IMPL_RE.test(full);
    const hasCssTransitionWithGuard = /\btransition(?:-[a-z[\]]+)?\b/.test(full) && hasReducedMotion;
    const hasPrimitiveMotionCoverage = (hasMotionLib && hasReducedMotion) || hasCssOverlayMotion || hasCompanionCss || hasCssTransitionWithGuard;
    if (entryIdx !== -1 && !isCompositeUiWrapper && !hasPrimitiveMotionCoverage) {
      record('unpolished-shared-primitive', {
        bucket: 'shared-primitives',
        slot: 'shared-primitive',
        line: entryIdx + 1,
        confidence: 'medium',
        suggestedMode: 'adapted-onto-primitive',
        message: 'Shared UI primitive without visible motion or reduced-motion guard; upgrading shared primitives once improves every screen that reuses them.',
      });
    }
  }

  return [...byPattern.values()];
}

function summarizeOpportunities(opportunities) {
  const byBucket = {};
  const bySlot = {};
  for (const item of opportunities) {
    byBucket[item.bucket] = (byBucket[item.bucket] || 0) + 1;
    bySlot[item.slot] = (bySlot[item.slot] || 0) + 1;
  }
  return { total: opportunities.length, byBucket, bySlot };
}

/** Read only the named tree; no package resolution, network access or source writes. */
export async function auditPath(input, { maxFiles = 2000, maxBytes = 256 * 1024 } = {}) {
  if (!Number.isSafeInteger(maxFiles) || maxFiles < 1 || !Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new Error('Audit limits must be positive integers');
  }
  const root = resolve(input);
  const rootStat = await lstat(root);
  if (rootStat.isSymbolicLink()) throw new Error('Refusing a symlink audit root');
  const queue = [root];
  const findings = [];
  const opportunities = [];
  const skipped = [];
  let filesRead = 0;
  let complete = true;
  while (queue.length) {
    const path = queue.shift();
    const name = basename(path);
    const display = relative(root, path) || name;
    let stat;
    try { stat = await lstat(path); }
    catch (error) { skipped.push({ file: display, reason: error.code || 'unreadable' }); complete = false; continue; }
    if (stat.isSymbolicLink()) { skipped.push({ file: display, reason: 'symlink' }); continue; }
    if (stat.isDirectory()) {
      if (name.startsWith('.') || IGNORED.has(name) || path === resolve(OWN_DIRECTORY)) continue;
      try { queue.push(...(await readdir(path)).sort().map(child => resolve(path, child))); }
      catch (error) { skipped.push({ file: display, reason: error.code || 'unreadable' }); complete = false; }
      continue;
    }
    if (!stat.isFile() || name.startsWith('.') || !EXTENSIONS.has(extname(path)) || /\.min\./.test(name)) continue;
    if (stat.size > maxBytes) { skipped.push({ file: display, reason: 'size-limit' }); complete = false; continue; }
    if (filesRead >= maxFiles) { skipped.push({ file: display, reason: 'file-limit' }); complete = false; break; }
    try {
      const content = await readFile(path, 'utf8');
      findings.push(...auditSource(content, display));
      opportunities.push(...scanOpportunities(content, display));
      filesRead += 1;
    } catch (error) { skipped.push({ file: display, reason: error.code || 'unreadable' }); complete = false; }
  }
  return {
    kind: 'heuristic-static-review',
    complete,
    coverage: { filesRead, skipped, maxFiles, maxBytes, nonEmptyCoverage: filesRead > 0 },
    findings,
    opportunities,
    opportunitySummary: summarizeOpportunities(opportunities),
  };
}

function isEntryPoint() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
  }
}

if (isEntryPoint()) {
  if (process.argv.length !== 3 || process.argv[2] === '--help') {
    console.log('Usage: node audit.mjs <project-or-source-path>\nRead-only lexical motion & component-opportunity inventory; not a browser, accessibility or performance test.');
    process.exitCode = process.argv[2] === '--help' ? 0 : 1;
  } else {
    try { console.log(JSON.stringify(await auditPath(process.argv[2]), null, 2)); }
    catch (error) { console.error(`Motion audit failed: ${error.code || error.message}`); process.exitCode = 1; }
  }
}
