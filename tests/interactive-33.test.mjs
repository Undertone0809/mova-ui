import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as ui from '../dist/index.js';

const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'registry/manifest.json'), 'utf8'));
const stylesCss = readFileSync(resolve(root, 'dist/styles.css'), 'utf8');

const INTERACTIVE_33 = [
  ['folder', 'Folder', []],
  ['spend-flow', 'SpendFlow', []],
  ['dither-veil', 'DitherVeil', ['lucide-react']],
  ['threshold-line', 'ThresholdLine', []],
  ['compare-bars', 'CompareBars', []],
  ['share-bar', 'ShareBar', []],
  ['tick-tape', 'TickTape', []],
  ['pace', 'Pace', []],
  ['dot-meter', 'DotMeter', []],
  ['tour-line', 'TourLine', ['lucide-react']],
  ['streak-chain', 'StreakChain', ['lucide-react']],
  ['time-overlap', 'TimeOverlap', []],
  ['lasso', 'Lasso', ['lucide-react']],
  ['merge-button', 'MergeButton', []],
  ['afterglow', 'Afterglow', []],
  ['pillar-chart', 'PillarChart', ['lucide-react']],
  ['sand-away', 'sandAway', []],
  ['input', 'Input', []],
  ['date-picker', 'DatePicker', []],
  ['time-picker', 'TimePicker', []],
  ['badge', 'Badge', []],
  ['progress', 'Progress', []],
  ['empty-state', 'EmptyState', []],
  ['workflow-canvas', 'WorkflowCanvas', ['lucide-react']],
  ['week-calendar', 'WeekCalendar', ['lucide-react']],
  ['json-inspector', 'JsonInspector', []],
  ['split-pane', 'SplitPane', ['lucide-react']],
  ['doc-comments', 'DocComments', ['lucide-react']],
  ['auth-card', 'AuthCard', ['lucide-react']],
  ['job-queue', 'JobQueue', ['lucide-react']],
  ['live-cursors', 'LiveCursors', []],
  ['quorum-track', 'QuorumTrack', ['lucide-react']],
  ['agent-composer', 'AgentComposer', ['lucide-react']],
];

test('all 33 interactive components exist in manifest with free tier, clean headers, and overflow-clipped digits', () => {
  for (const [id, exportName, expectedDeps] of INTERACTIVE_33) {
    const entry = manifest.components.find((item) => item.id === id);
    assert.ok(entry, `${id} exists in manifest`);
    assert.equal(entry.tier, 'free', id);
    assert.equal(entry.previewMode, 'client', id);
    assert.equal(entry.file, `${id}.tsx`, id);
    assert.equal(entry.sourcePath, `ui/interactions/${id}.tsx`, id);
    assert.ok(entry.exports.includes(exportName), `${id} exports ${exportName}`);
    assert.deepEqual(entry.dependencies, expectedDeps, `${id} deps`);
    assert.match(entry.content, /^"use client";/, `${id} starts with use client`);
    assert.doesNotMatch(entry.content, /docs\/provenance|Adapted from/i, `${id} keeps clean Mova source comments`);
    if (entry.content.includes('[clip-path:inset(0)]')) {
      assert.doesNotMatch(entry.content, /(?<!overflow-clip )\[clip-path:inset\(0\)\]/, `${id} clips NumberRoll layout overflow`);
    }
    assert.doesNotMatch(entry.content, /<table\b[^>]*\bsr-only\b/, `${id} wraps accessible tables in <div className="sr-only">`);
    assert.equal(typeof ui[exportName], 'function', `${exportName} exported from dist/index.js`);
  }
});

test('Afterglow resolveOrigin handles Element origins and validates finite numeric coordinates', () => {
  const src = readFileSync(resolve(root, 'source-registry/ui/interactions/afterglow.tsx'), 'utf8');
  assert.match(src, /export type AfterglowOrigin =[\s\S]*\|\s*Element\b/, 'AfterglowOrigin allows Element');
  assert.match(src, /kind instanceof Element/, 'resolveOrigin resolves Element origins via bounding box');
  assert.match(src, /Number\.isFinite\(kind\.x\)\s*&&\s*Number\.isFinite\(kind\.y\)/, 'resolveOrigin validates finite x/y coordinates to prevent NaN shader uniforms');
  assert.match(src, /cs\.backgroundColor\s*!==\s*"rgba\(0, 0, 0, 0\)"/, 'glintText skips filled elements so buttons never lose their background');
});

test('TourLine declares all hooks before its mounted/open early return', () => {
  const src = readFileSync(resolve(root, 'source-registry/ui/interactions/tour-line.tsx'), 'utf8');
  const earlyReturnIdx = src.indexOf('if (!mounted || (!open && !shown)) return null;');
  assert.ok(earlyReturnIdx > 0, 'TourLine early return present');
  const afterReturn = src.slice(earlyReturnIdx);
  assert.doesNotMatch(afterReturn, /React\.use(?:Memo|Effect|LayoutEffect|State|Ref|Callback)\s*[<(]/, 'No hooks after early return');
});

test('shared surface tokens CSS is allowlisted, hashed, scoped, vivid, and includes all 11 keyframes', () => {
  const styleEntry = manifest.sharedStyles.find((item) => item.path === 'ui/interactions/surface-tokens.css');
  assert.ok(styleEntry, 'surface-tokens.css in manifest.sharedStyles');
  const css = readFileSync(resolve(root, 'source-registry', styleEntry.path), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(styleEntry.sourceHash, createHash('sha256').update(css).digest('hex'));
  assert.doesNotMatch(css, /(^|[}\s])(?:html|body|:root)\s*[{,]/m);
  assert.match(css, /\.mova-ui-surface\s*\{/);
  assert.match(css, /\.mova-ui-surface\[data-theme="dark"\]\s*\{/);
  assert.match(css, /--primary:\s*#305dde;/);
  assert.match(css, /--chart-5:\s*#e0a21b;/);
  assert.match(css, /--color-surface:\s*var\(--surface\);/);
  for (const kf of [
    'ui-breathe', 'ui-ping', 'ui-blink', 'ui-sheen', 'ui-progress',
    'ui-empty-in', 'ui-empty-out', 'ui-fade-in', 'ui-col-in', 'ui-col-out', 'ui-indeterminate',
  ]) {
    assert.ok(stylesCss.includes(`@keyframes ${kf}`), `dist/styles.css includes @keyframes ${kf}`);
  }
});

test('all 33 interactive components SSR cleanly without DOM globals', () => {
  assert.equal(typeof ui.sandAway, 'function');
  assert.equal(typeof ui.undoAway, 'function');
  assert.equal(typeof ui.isAway, 'function');

  const monday = new Date(2026, 11, 21, 10, 0);
  const mondayEnd = new Date(2026, 11, 21, 11, 0);

  const sampleCases = [
    ['Folder', React.createElement(ui.Folder, { name: 'Launch', files: [{ id: '1', name: 'spec.md' }] })],
    ['SpendFlow', React.createElement(ui.SpendFlow, { links: [{ source: 'Research', target: 'Sonnet', amount: 245 }, { source: 'Support', target: 'Haiku', amount: 32 }] })],
    ['DitherVeil', React.createElement(ui.DitherVeil, { label: 'Balance' }, '$48,290.14')],
    ['ThresholdLine', React.createElement(ui.ThresholdLine, { data: [{ key: 'd1', label: 'Mon', value: 120 }, { key: 'd2', label: 'Tue', value: 260 }, { key: 'd3', label: 'Wed', value: 190 }], defaultValue: 200 })],
    ['CompareBars', React.createElement(ui.CompareBars, { data: [{ key: 'jan', label: 'Jan', current: 42, previous: 35 }, { key: 'feb', label: 'Feb', current: 58, previous: 49 }] })],
    ['ShareBar', React.createElement(ui.ShareBar, { items: [{ key: 'a', label: 'Compute', value: 64 }, { key: 'b', label: 'Storage', value: 36 }] })],
    ['TickTape', React.createElement(ui.TickTape, { title: 'API requests' })],
    ['Pace', React.createElement(ui.Pace, { target: 100, days: [{ key: '1', label: 'Day 1', value: 10 }, { key: '2', label: 'Day 2', value: 24 }, { key: '3', label: 'Day 3' }] })],
    ['DotMeter', React.createElement(ui.DotMeter, { items: [{ key: 'seats', label: 'Seats', value: 14, goal: 20 }] })],
    ['TourLine', React.createElement(ui.TourLine, { steps: [{ target: '#a', title: 'Step 1', body: 'Start here.' }], open: false })],
    ['StreakChain', React.createElement(ui.StreakChain, { history: ['done', 'done', 'frozen', 'done'], date: '2026-12-21' })],
    ['TimeOverlap', React.createElement(ui.TimeOverlap, { people: [{ id: 'a', name: 'Alex', timeZone: 'UTC' }, { id: 'b', name: 'Mina', timeZone: 'Asia/Shanghai' }], day: monday })],
    ['Lasso', React.createElement(ui.Lasso, null, React.createElement('div', { 'data-lasso-id': 'a' }, 'A'))],
    ['MergeButton', React.createElement(ui.MergeButton, { strategy: 'squash', onMerge: async () => {} })],
    ['Afterglow', React.createElement(ui.Afterglow, null, React.createElement('div', null, 'Done'))],
    ['PillarChart', React.createElement(ui.PillarChart, { ranges: [{ id: '7d', label: 'W', total: 52, bars: [{ label: 'Mon', value: 18 }, { label: 'Tue', value: 34 }] }] })],
    ['SandAway', React.createElement(ui.SandAway, null, React.createElement('div', null, 'Card'))],
    ['Input', React.createElement(ui.Input, { label: 'Workspace', defaultValue: 'mova' })],
    ['DatePicker', React.createElement(ui.DatePicker, { label: 'Ship date', defaultValue: '2026-12-21' })],
    ['TimePicker', React.createElement(ui.TimePicker, { label: 'Standup', defaultValue: '09:30' })],
    ['Badge', React.createElement(ui.Badge, { tone: 'success' }, 'Ready')],
    ['Progress', React.createElement(ui.Progress, { value: 68, label: 'Indexing' })],
    ['EmptyState', React.createElement(ui.EmptyState, { title: 'No runs yet', description: 'Kick off a run to see live traces.' })],
    ['WorkflowCanvas', React.createElement(ui.WorkflowCanvas, { nodes: [{ id: '1', title: 'Fetch', x: 20, y: 20, status: 'complete' }], edges: [] })],
    ['WeekCalendar', React.createElement(ui.WeekCalendar, { defaultEvents: [{ id: '1', title: 'Review', start: monday, end: mondayEnd }] })],
    ['JsonInspector', React.createElement(ui.JsonInspector, { data: { ok: true, count: 33 } })],
    ['SplitPane', React.createElement(ui.SplitPane, { first: React.createElement('div', null, 'Left'), second: React.createElement('div', null, 'Right') })],
    ['DocComments', React.createElement(ui.DocComments, { user: { id: 'u1', name: 'Alex' }, threads: [] }, React.createElement('p', null, 'First paragraph for review.'))],
    ['AuthCard', React.createElement(ui.AuthCard, { onEmail: async () => 'password' })],
    ['JobQueue', React.createElement(ui.JobQueue, { jobs: [{ id: 'j1', title: 'Build preview', status: 'running', progress: 42 }] })],
    ['LiveCursors', React.createElement(ui.LiveCursors, { cursors: [{ id: 'u1', name: 'Sam', color: '#3b82f6', x: 0.4, y: 0.4 }] })],
    ['QuorumTrack', React.createElement(ui.QuorumTrack, { subject: 'Deploy v4.18', required: 2, reviewers: [{ id: 'r1', name: 'Lin', role: 'Infra', initials: 'LN', status: 'approved' }, { id: 'r2', name: 'Kai', role: 'Security', initials: 'KA', status: 'pending' }] })],
    ['AgentComposer', React.createElement(ui.AgentComposer, { models: [{ id: 'sonnet', name: 'Claude Sonnet' }], onSubmit: () => {} })],
  ];

  for (const [name, element] of sampleCases) {
    const html = renderToStaticMarkup(element);
    assert.equal(typeof html, 'string', `${name} renders string markup`);
    if (name !== 'TourLine') {
      assert.ok(html.length > 0, `${name} renders non-empty SSR markup`);
    }
  }
});
