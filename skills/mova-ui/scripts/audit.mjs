#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { lstat, readdir, readFile } from 'node:fs/promises';
import { extname, basename, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const EXTENSIONS = new Set(['.css', '.scss', '.sass', '.less', '.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.vue', '.svelte']);
const IGNORED = new Set(['node_modules', 'dist', 'build', 'coverage', 'vendor', 'test-results', 'playwright-report']);
const OWN_DIRECTORY = fileURLToPath(new URL('../', import.meta.url));
const RULES = [
  { id: 'transition-all', pattern: /\btransition\s*:\s*all\b|\btransition-all\b/, confidence: 'high', severity: 'review', message: 'Broad transition target; name only the properties this interaction needs.' },
  { id: 'layout-transition', pattern: /\btransition(?:-property)?\s*:[^;\n]*(?:\bwidth\b|\bheight\b|\btop\b|\bleft\b)/, confidence: 'medium', severity: 'review', message: 'Layout property transition; verify that changing size or position is intentional and profile it.' },
  { id: 'infinite-motion', pattern: /\banimation[^;\n]*\binfinite\b|\brepeat\s*:\s*Infinity\b/, confidence: 'medium', severity: 'review', message: 'Repeating motion; check purpose, cancellation, pause behavior, and reduced-motion coverage.' },
  { id: 'persistent-will-change', pattern: /\bwill-change\s*:\s*(?!auto\b)[a-z]/, confidence: 'low', severity: 'info', message: 'Inspect will-change lifetime; do not keep speculative compositing hints without evidence.' },
];

/** Lexical candidates only. Context, shared guards and browser behavior need review. */
export function auditSource(source, file = '<source>') {
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' '));
  const lines = clean.split(/\r?\n/).map(line => /^\s*\/\//.test(line) ? '' : line);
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
  const guard = /prefers-reduced-motion|useReducedMotion|use-reduced-motion|motion-reduce:|motion-safe:|reducedMotion/.test(lines.join('\n'));
  if (firstMotion && !guard) findings.push({ rule: 'reduced-motion-not-seen', file, line: firstMotion, severity: 'info', confidence: 'low', message: 'No recognized guard in this file; inspect shared providers, hooks and styles before calling coverage missing.' });
  return findings;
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
      findings.push(...auditSource(await readFile(path, 'utf8'), display));
      filesRead += 1;
    } catch (error) { skipped.push({ file: display, reason: error.code || 'unreadable' }); complete = false; }
  }
  return { kind: 'heuristic-static-review', complete, coverage: { filesRead, skipped, maxFiles, maxBytes }, findings };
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
    console.log('Usage: node audit.mjs <project-or-source-path>\nRead-only lexical candidates; not a browser, accessibility or performance test.');
    process.exitCode = process.argv[2] === '--help' ? 0 : 1;
  } else {
    try { console.log(JSON.stringify(await auditPath(process.argv[2]), null, 2)); }
    catch (error) { console.error(`Motion audit failed: ${error.code || error.message}`); process.exitCode = 1; }
  }
}
