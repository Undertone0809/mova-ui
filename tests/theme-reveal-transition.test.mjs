import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  THEME_REVEAL_DEFAULTS,
  THEME_REVEAL_VARIANTS,
  ThemeRevealTransition,
  ThemeRevealToggle,
  useThemeRevealTransition,
  triggerThemeRevealTransition,
  cancelThemeRevealTransition,
  getThemeRevealClipPaths,
} from '../dist/index.js';

const root = resolve('.');

test('theme-reveal-transition exposes public root exports, manifest metadata, and zero third-party deps', () => {
  assert.equal(typeof ThemeRevealTransition, 'function');
  assert.ok(typeof ThemeRevealToggle === 'function' || (typeof ThemeRevealToggle === 'object' && ThemeRevealToggle !== null));
  assert.equal(typeof useThemeRevealTransition, 'function');
  assert.equal(typeof triggerThemeRevealTransition, 'function');
  assert.equal(typeof cancelThemeRevealTransition, 'function');
  assert.equal(typeof getThemeRevealClipPaths, 'function');
  assert.equal(THEME_REVEAL_DEFAULTS.duration, 400);
  assert.equal(THEME_REVEAL_DEFAULTS.variant, 'circle');
  assert.equal(THEME_REVEAL_DEFAULTS.fromCenter, false);
  assert.equal(THEME_REVEAL_DEFAULTS.easing, 'ease-in-out');
  assert.deepEqual(THEME_REVEAL_VARIANTS, [
    'circle',
    'square',
    'triangle',
    'diamond',
    'hexagon',
    'rectangle',
    'star',
  ]);

  const manifest = JSON.parse(readFileSync(`${root}/registry/manifest.json`, 'utf8'));
  const entry = manifest.components.find((item) => item.id === 'theme-reveal-transition');
  assert.ok(entry, 'theme-reveal-transition exists in manifest');
  assert.equal(entry.tier, 'free');
  assert.equal(entry.previewMode, 'client');
  assert.equal(entry.file, 'theme-reveal-transition.tsx');
  assert.equal(entry.sourcePath, 'ui/transitions/theme-reveal-transition.tsx');
  assert.deepEqual(entry.dependencies, []);
  for (const name of [
    'THEME_REVEAL_DEFAULTS',
    'THEME_REVEAL_VARIANTS',
    'ThemeRevealTransition',
    'ThemeRevealToggle',
    'useThemeRevealTransition',
    'triggerThemeRevealTransition',
    'cancelThemeRevealTransition',
    'getThemeRevealClipPaths',
  ]) {
    assert.ok(entry.exports.includes(name), `manifest exports includes ${name}`);
  }
  assert.doesNotMatch(entry.content, /OpenBot|Zeeland|rudder|undertone|magicui/i);
});

test('getThemeRevealClipPaths emits matched start/end shapes for all 7 geometric variants', () => {
  const [cStart, cEnd] = getThemeRevealClipPaths('circle', 900, 32, 1200, 1280, 720);
  assert.equal(cStart, 'circle(0px at 900px 32px)');
  assert.equal(cEnd, 'circle(1200px at 900px 32px)');

  const expectedVertexCounts = {
    square: 4,
    triangle: 3,
    diamond: 4,
    hexagon: 6,
    rectangle: 4,
    star: 10,
  };

  for (const [variant, count] of Object.entries(expectedVertexCounts)) {
    const [start, end] = getThemeRevealClipPaths(variant, 640, 360, 800, 1280, 720);
    assert.match(start, /^polygon\(.+\)$/, `${variant} start is a polygon`);
    assert.match(end, /^polygon\(.+\)$/, `${variant} end is a polygon`);
    const startVerts = start.slice('polygon('.length, -1).split(',').map((s) => s.trim());
    const endVerts = end.slice('polygon('.length, -1).split(',').map((s) => s.trim());
    assert.equal(startVerts.length, count, `${variant} start vertex count`);
    assert.equal(endVerts.length, count, `${variant} end vertex count`);
    assert.notEqual(start, end, `${variant} expands from start to end`);
  }
});

test('ThemeRevealToggle renders an accessible SSR button with exact light/dark labels', () => {
  const darkHtml = renderToStaticMarkup(createElement(ThemeRevealToggle, { theme: 'dark', variant: 'diamond', className: 'w-9 h-9' }));
  assert.match(darkHtml, /<button[^>]*type="button"/);
  assert.match(darkHtml, /aria-label="Switch to light theme"/);
  assert.match(darkHtml, /aria-pressed="true"/);
  assert.match(darkHtml, /data-theme="dark"/);
  assert.match(darkHtml, /data-variant="diamond"/);
  assert.match(darkHtml, /class="mova-tr-toggle w-9 h-9"/);

  const lightHtml = renderToStaticMarkup(createElement(ThemeRevealToggle, { theme: 'light' }));
  assert.match(lightHtml, /aria-label="Switch to dark theme"/);
  assert.match(lightHtml, /aria-pressed="false"/);
  assert.match(lightHtml, /data-theme="light"/);
  assert.match(lightHtml, /data-variant="circle"/);

  const customHtml = renderToStaticMarkup(
    createElement(ThemeRevealToggle, { theme: 'dark', 'aria-label': 'Custom reveal toggle' }, 'Toggle'),
  );
  assert.match(customHtml, /aria-label="Custom reveal toggle"/);
  assert.match(customHtml, />Toggle<\/button>/);
});

test('ThemeRevealTransition renders scoped default stage, compact mode, variants, and custom renderSurface cleanly in SSR', () => {
  const defaultHtml = renderToStaticMarkup(createElement(ThemeRevealTransition));
  assert.match(defaultHtml, /data-mode="scoped"/);
  assert.match(defaultHtml, /data-theme="light"/);
  assert.match(defaultHtml, /data-variant="circle"/);
  assert.match(defaultHtml, /data-from-center="false"/);
  assert.match(defaultHtml, /--mova-tr-dur:400ms/);
  assert.match(defaultHtml, /Studio Canvas/);
  assert.match(defaultHtml, /Infinite Canvas/);
  assert.match(defaultHtml, /role="status" aria-live="polite"/);
  assert.match(defaultHtml, /clip-path: inset\(0 round var\(--mova-tr-radius, 16px\)\)/);

  const starHtml = renderToStaticMarkup(
    createElement(ThemeRevealTransition, { defaultTheme: 'dark', variant: 'star', fromCenter: true, compact: true, duration: 650 }),
  );
  assert.match(starHtml, /is-compact/);
  assert.match(starHtml, /data-theme="dark"/);
  assert.match(starHtml, /data-variant="star"/);
  assert.match(starHtml, /data-from-center="true"/);
  assert.match(starHtml, /--mova-tr-dur:650ms/);
  assert.match(starHtml, /--mova-tr-ease:linear/);

  const customHtml = renderToStaticMarkup(
    createElement(ThemeRevealTransition, {
      theme: 'dark',
      variant: 'hexagon',
      renderSurface: ({ theme, variant }) => createElement('div', { 'data-custom': `${theme}:${variant}` }, `Custom ${theme}`),
    }),
  );
  assert.match(customHtml, /data-custom="dark:hexagon"/);
  assert.match(customHtml, /Custom dark/);
});

test('triggerThemeRevealTransition executes cleanly in SSR (no document) and respects callbacks', async () => {
  const events = [];
  await triggerThemeRevealTransition({
    nextTheme: 'dark',
    applyTheme: (next) => {
      events.push(`apply:${next}`);
    },
    onStart: (next) => {
      events.push(`start:${next}`);
    },
    onComplete: (next) => {
      events.push(`complete:${next}`);
    },
  });
  assert.deepEqual(events, ['start:dark', 'apply:dark', 'complete:dark']);
  cancelThemeRevealTransition();
});

test('triggerThemeRevealTransition drives View Transition WAAPI clipPath, Firefox pin, star linear easing, reduced-motion, and cleanup', async () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;

  const styleMap = new Map();
  const attrs = new Map();
  const animateCalls = [];
  const headChildren = [];
  let skipped = 0;

  const fakeRoot = {
    style: {
      setProperty: (key, value) => styleMap.set(key, value),
      removeProperty: (key) => styleMap.delete(key),
    },
    setAttribute: (key, value) => attrs.set(key, value),
    removeAttribute: (key) => attrs.delete(key),
    animate: (keyframes, options) => {
      animateCalls.push({ keyframes, options });
      return { cancel: () => {} };
    },
  };

  let nextReady = null;
  let nextFinished = null;

  const fakeDocument = {
    documentElement: fakeRoot,
    head: {
      querySelector: (selector) =>
        selector.includes('data-mova-theme-reveal') ? headChildren[0] ?? null : null,
      appendChild: (node) => headChildren.push(node),
    },
    createElement: (tag) => ({
      tagName: tag.toUpperCase(),
      attrs: {},
      textContent: '',
      setAttribute(k, v) {
        this.attrs[k] = v;
      },
    }),
    startViewTransition: (cb) => {
      cb();
      let resolveReady;
      let resolveFinished;
      const ready = new Promise((r) => {
        resolveReady = r;
      });
      const finished = new Promise((r) => {
        resolveFinished = r;
      });
      nextReady = resolveReady;
      nextFinished = resolveFinished;
      return {
        ready,
        finished,
        skipTransition: () => {
          skipped += 1;
          resolveFinished();
        },
      };
    },
  };

  const fakeWindow = {
    innerWidth: 1200,
    innerHeight: 800,
    matchMedia: () => ({ matches: false }),
  };

  globalThis.window = fakeWindow;
  globalThis.document = fakeDocument;

  try {
    let applied = null;
    const triggerButton = {
      getBoundingClientRect: () => ({ left: 1080, top: 20, width: 40, height: 40 }),
    };

    const runPromise = triggerThemeRevealTransition({
      nextTheme: 'dark',
      variant: 'circle',
      duration: 500,
      triggerElement: triggerButton,
      useFlushSync: false,
      applyTheme: (next) => {
        applied = next;
      },
    });

    assert.equal(applied, 'dark');
    assert.equal(attrs.get('data-mova-theme-reveal-active'), 'true');
    assert.equal(styleMap.get('--mova-tr-dur'), '500ms');
    assert.equal(styleMap.get('--mova-tr-clip-from'), 'circle(0px at 1100px 40px)');
    assert.equal(headChildren.length, 1);
    assert.match(headChildren[0].textContent, /::view-transition-new\(root\)/);

    nextReady();
    await new Promise((r) => setTimeout(r, 0));

    assert.equal(animateCalls.length, 1);
    assert.equal(animateCalls[0].options.duration, 500);
    assert.equal(animateCalls[0].options.easing, 'ease-in-out');
    assert.equal(animateCalls[0].options.pseudoElement, '::view-transition-new(root)');
    assert.equal(animateCalls[0].keyframes.clipPath[0], 'circle(0px at 1100px 40px)');

    nextFinished();
    await runPromise;

    assert.equal(attrs.has('data-mova-theme-reveal-active'), false);
    assert.equal(styleMap.has('--mova-tr-dur'), false);
    assert.equal(styleMap.has('--mova-tr-clip-from'), false);

    // Star variant uses linear easing by default and fromCenter computes viewport center.
    const starRun = triggerThemeRevealTransition({
      nextTheme: 'light',
      variant: 'star',
      fromCenter: true,
      useFlushSync: false,
      applyTheme: () => {},
    });
    nextReady();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(animateCalls.length, 2);
    assert.equal(animateCalls[1].options.easing, 'linear');
    assert.match(animateCalls[1].keyframes.clipPath[0], /^polygon\(/);

    // Rapid cancellation skips previous transition and cleans up.
    cancelThemeRevealTransition();
    await starRun;
    assert.equal(skipped, 1);
    assert.equal(attrs.has('data-mova-theme-reveal-active'), false);

    // Reduced motion commits immediately without calling startViewTransition / animate.
    let reducedApplied = null;
    await triggerThemeRevealTransition({
      nextTheme: 'dark',
      reducedMotion: true,
      useFlushSync: false,
      applyTheme: (next) => {
        reducedApplied = next;
      },
    });
    assert.equal(reducedApplied, 'dark');
    assert.equal(animateCalls.length, 2);
  } finally {
    cancelThemeRevealTransition();
    globalThis.window = originalWindow;
    globalThis.document = originalDocument;
  }
});
