import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  THEME_WAVE_DEFAULTS,
  ThemeWaveTransition,
  ThemeWaveToggle,
  useThemeWaveTransition,
  triggerThemeWaveTransition,
  cancelThemeWaveTransition,
} from '../dist/index.js';

const root = resolve('.');

test('theme-wave-transition exposes public root exports, manifest metadata, and zero third-party deps', () => {
  assert.equal(typeof ThemeWaveTransition, 'function');
  assert.equal(typeof ThemeWaveToggle, 'function');
  assert.equal(typeof useThemeWaveTransition, 'function');
  assert.equal(typeof triggerThemeWaveTransition, 'function');
  assert.equal(typeof cancelThemeWaveTransition, 'function');
  assert.equal(THEME_WAVE_DEFAULTS.duration, 950);
  assert.equal(THEME_WAVE_DEFAULTS.easing, 'cubic-bezier(0.5, 0, 0.35, 1)');
  assert.equal(THEME_WAVE_DEFAULTS.blur, 16);
  assert.equal(THEME_WAVE_DEFAULTS.intensity, 1);

  const manifest = JSON.parse(readFileSync(`${root}/registry/manifest.json`, 'utf8'));
  const entry = manifest.components.find((item) => item.id === 'theme-wave-transition');
  assert.ok(entry, 'theme-wave-transition exists in manifest');
  assert.equal(entry.tier, 'free');
  assert.equal(entry.previewMode, 'client');
  assert.equal(entry.file, 'theme-wave-transition.tsx');
  assert.equal(entry.sourcePath, 'ui/transitions/theme-wave-transition.tsx');
  assert.deepEqual(entry.dependencies, []);
  for (const name of [
    'THEME_WAVE_DEFAULTS',
    'ThemeWaveTransition',
    'ThemeWaveToggle',
    'useThemeWaveTransition',
    'triggerThemeWaveTransition',
    'cancelThemeWaveTransition',
  ]) {
    assert.ok(entry.exports.includes(name), `manifest exports includes ${name}`);
  }
  assert.doesNotMatch(entry.content, /OpenBot|Zeeland|rudder|undertone/i);
});

test('ThemeWaveToggle renders an accessible SSR button with exact light/dark labels', () => {
  const darkHtml = renderToStaticMarkup(createElement(ThemeWaveToggle, { theme: 'dark', className: 'w-9 h-9' }));
  assert.match(darkHtml, /<button[^>]*type="button"/);
  assert.match(darkHtml, /aria-label="Switch to light theme"/);
  assert.match(darkHtml, /aria-pressed="true"/);
  assert.match(darkHtml, /data-theme="dark"/);
  assert.match(darkHtml, /class="mova-tw-toggle w-9 h-9"/);

  const lightHtml = renderToStaticMarkup(createElement(ThemeWaveToggle, { theme: 'light' }));
  assert.match(lightHtml, /aria-label="Switch to dark theme"/);
  assert.match(lightHtml, /aria-pressed="false"/);
  assert.match(lightHtml, /data-theme="light"/);

  const customHtml = renderToStaticMarkup(
    createElement(ThemeWaveToggle, { theme: 'dark', 'aria-label': 'Custom toggle' }, 'Toggle'),
  );
  assert.match(customHtml, /aria-label="Custom toggle"/);
  assert.match(customHtml, />Toggle<\/button>/);
});

test('ThemeWaveTransition renders scoped default stage, compact mode, and custom renderSurface cleanly in SSR', () => {
  const defaultHtml = renderToStaticMarkup(createElement(ThemeWaveTransition));
  assert.match(defaultHtml, /data-mode="scoped"/);
  assert.match(defaultHtml, /data-theme="light"/);
  assert.match(defaultHtml, /--mova-tw-dur:950ms/);
  assert.match(defaultHtml, /--mova-tw-ease:cubic-bezier\(0\.5, 0, 0\.35, 1\)/);
  assert.match(defaultHtml, /Appearance/);
  assert.match(defaultHtml, /Accent palette/);
  assert.match(defaultHtml, /role="status" aria-live="polite"/);
  assert.match(defaultHtml, /prefers-reduced-motion: reduce/);
  assert.match(defaultHtml, /clip-path: inset\(0 round var\(--mova-tw-radius, 16px\)\)/);
  assert.match(defaultHtml, /mova-tw-layer-aurora-wrap/);
  assert.match(defaultHtml, /linear-gradient\(to bottom, transparent 0%/);

  const compactHtml = renderToStaticMarkup(
    createElement(ThemeWaveTransition, { defaultTheme: 'dark', compact: true, duration: 750 }),
  );
  assert.match(compactHtml, /is-compact/);
  assert.match(compactHtml, /data-theme="dark"/);
  assert.match(compactHtml, /--mova-tw-dur:750ms/);
  assert.match(compactHtml, /--mova-tw-blur:12px/);

  const customHtml = renderToStaticMarkup(
    createElement(ThemeWaveTransition, {
      theme: 'dark',
      renderSurface: ({ theme }) => createElement('div', { 'data-custom': theme }, `Custom ${theme}`),
    }),
  );
  assert.match(customHtml, /data-custom="dark"/);
  assert.match(customHtml, /Custom dark/);
});

test('triggerThemeWaveTransition executes cleanly in SSR (no document) and respects callbacks', async () => {
  const events = [];
  await triggerThemeWaveTransition({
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
  cancelThemeWaveTransition();
});

test('triggerThemeWaveTransition runs View Transition path, descendant suppression, reduced-motion, and rapid re-trigger cleanup', async () => {
  const appended = new Map();
  const rootAttrs = new Map();
  const rootProps = new Map();
  const headStyles = [];
  let skipCount = 0;
  let resolveFinished = null;

  const makeEl = (tag) => {
    const attrs = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      textContent: '',
      children: [],
      setAttribute: (k, v) => attrs.set(k, v),
      getAttribute: (k) => attrs.get(k) ?? null,
      appendChild: (child) => {
        el.children.push(child);
        if (child.id) appended.set(child.id, child);
        return child;
      },
      remove: () => {
        if (el.id) appended.delete(el.id);
      },
    };
    return el;
  };

  const mockDocument = {
    head: {
      querySelector: (selector) =>
        selector.includes('data-mova-theme-wave') && headStyles.length ? headStyles[0] : null,
      appendChild: (node) => {
        headStyles.push(node);
        return node;
      },
    },
    body: {
      appendChild: (node) => {
        if (node.id) appended.set(node.id, node);
        return node;
      },
    },
    documentElement: {
      setAttribute: (k, v) => rootAttrs.set(k, v),
      getAttribute: (k) => rootAttrs.get(k) ?? null,
      removeAttribute: (k) => rootAttrs.delete(k),
      style: {
        setProperty: (k, v) => rootProps.set(k, v),
        removeProperty: (k) => rootProps.delete(k),
      },
    },
    createElement: makeEl,
    getElementById: (id) => appended.get(id) ?? null,
    startViewTransition: (cb) => {
      cb();
      const finished = new Promise((resolve) => {
        resolveFinished = resolve;
      });
      return {
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        finished,
        skipTransition: () => {
          skipCount += 1;
          resolveFinished?.();
        },
      };
    },
  };

  const prevDocument = globalThis.document;
  const prevWindow = globalThis.window;
  globalThis.document = mockDocument;
  globalThis.window = { matchMedia: () => ({ matches: false }) };

  try {
    const applied = [];
    const run1 = triggerThemeWaveTransition({
      nextTheme: 'dark',
      useFlushSync: false,
      applyTheme: (next) => {
        applied.push(next);
      },
    });

    assert.equal(headStyles.length, 1, 'injects singleton runtime style');
    assert.match(headStyles[0].textContent, /transition-duration: 0s !important/);
    assert.match(headStyles[0].textContent, /backdrop-filter: blur\(var\(--mova-tw-blur/);
    assert.match(headStyles[0].textContent, /mask-size: 100% 265%/);
    assert.match(headStyles[0].textContent, /linear-gradient\(to bottom, transparent 0%/);
    assert.equal(rootAttrs.get('data-mova-theme-wave-active'), 'bottom-to-top');
    assert.equal(rootProps.get('--mova-tw-dur'), '950ms');
    assert.ok(appended.has('mova-theme-wave-blur-portal'), 'mounts top-layer blur portal');
    assert.ok(appended.has('mova-theme-wave-aurora-portal'), 'mounts top-layer aurora portal');
    assert.equal(appended.get('mova-theme-wave-aurora-portal').getAttribute('data-dir'), 'bottom-to-top');

    // Rapid re-trigger mid-flight cancels run1 cleanly and switches direction to top-to-bottom.
    const run2 = triggerThemeWaveTransition({
      nextTheme: 'light',
      useFlushSync: false,
      applyTheme: (next) => {
        applied.push(next);
      },
    });
    assert.equal(skipCount, 1, 'rapid re-trigger skips prior View Transition');
    assert.equal(rootAttrs.get('data-mova-theme-wave-active'), 'top-to-bottom');
    assert.equal(appended.get('mova-theme-wave-aurora-portal').getAttribute('data-dir'), 'top-to-bottom');

    resolveFinished?.();
    await Promise.all([run1, run2]);

    assert.deepEqual(applied, ['dark', 'light']);
    assert.equal(rootAttrs.has('data-mova-theme-wave-active'), false, 'cleans up root active attr');
    assert.equal(appended.size, 0, 'removes transient portals after finish');

    // Reduced motion swaps atomically without invoking startViewTransition or mounting portals.
    let vtCalledUnderReducedMotion = false;
    mockDocument.startViewTransition = () => {
      vtCalledUnderReducedMotion = true;
      throw new Error('should not call startViewTransition under reduced motion');
    };
    await triggerThemeWaveTransition({
      nextTheme: 'dark',
      reducedMotion: true,
      useFlushSync: false,
      applyTheme: (next) => {
        applied.push(next);
      },
    });
    assert.equal(vtCalledUnderReducedMotion, false);
    assert.deepEqual(applied, ['dark', 'light', 'dark']);
    assert.equal(rootAttrs.has('data-mova-theme-wave-active'), false);
    assert.equal(appended.size, 0);
  } finally {
    globalThis.document = prevDocument;
    globalThis.window = prevWindow;
  }
});
