import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  SPATIAL_CARD_DEFAULTS,
  DEFAULT_SPATIAL_CARDS,
  DEFAULT_SPATIAL_TRANSACTIONS,
  SpatialCardTransition,
} from '../dist/index.js';

const root = resolve('.');

test('spatial-card-transition exposes public root exports, manifest metadata, and zero fake phone chrome', () => {
  assert.equal(typeof SpatialCardTransition, 'function');
  assert.equal(SPATIAL_CARD_DEFAULTS.stiffness, 230);
  assert.equal(SPATIAL_CARD_DEFAULTS.damping, 25);
  assert.equal(SPATIAL_CARD_DEFAULTS.depthScale, 0.92);
  assert.equal(SPATIAL_CARD_DEFAULTS.depthDim, 0.34);
  assert.equal(SPATIAL_CARD_DEFAULTS.parallaxRatio, 0.3);
  assert.equal(SPATIAL_CARD_DEFAULTS.timeScale, 1);
  assert.equal(DEFAULT_SPATIAL_CARDS.length, 3);
  assert.equal(DEFAULT_SPATIAL_TRANSACTIONS.length, 3);

  const manifest = JSON.parse(readFileSync(`${root}/registry/manifest.json`, 'utf8'));
  const entry = manifest.components.find((item) => item.id === 'spatial-card-transition');
  assert.ok(entry, 'spatial-card-transition exists in manifest');
  assert.equal(entry.tier, 'free');
  assert.equal(entry.previewMode, 'client');
  assert.equal(entry.file, 'spatial-card-transition.tsx');
  assert.equal(entry.sourcePath, 'ui/transitions/spatial-card-transition.tsx');
  assert.deepEqual(entry.dependencies, []);
  for (const name of [
    'SPATIAL_CARD_DEFAULTS',
    'DEFAULT_SPATIAL_CARDS',
    'DEFAULT_SPATIAL_TRANSACTIONS',
    'SpatialCardTransition',
  ]) {
    assert.ok(entry.exports.includes(name), `manifest exports includes ${name}`);
  }
  assert.doesNotMatch(entry.content, /OpenBot|Zeeland|Foundria|rudder|undertone/i);
  assert.doesNotMatch(entry.content, /transition:\s*all|transition-all/i);
  assert.doesNotMatch(entry.content, /mova-sct-island|mova-sct-status|9:41|5G · 100%/);
});

test('SpatialCardTransition renders frameless mobile canvas, theme surfaces, optional telemetry, and reduced-motion styles', () => {
  const defaultHtml = renderToStaticMarkup(createElement(SpatialCardTransition));
  assert.match(defaultHtml, /data-frameless="true"/);
  assert.match(defaultHtml, /data-theme="light"/);
  assert.match(defaultHtml, /data-motion-mode="spring"/);
  assert.match(defaultHtml, /Hello Alex/);
  assert.match(defaultHtml, /Titanium/);
  assert.match(defaultHtml, /Choose Titanium/);
  assert.match(defaultHtml, /Confirm Titanium/);
  assert.match(defaultHtml, /CVV 842/);
  assert.match(defaultHtml, /role="status" aria-live="polite"/);
  assert.match(defaultHtml, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(defaultHtml, /class="mova-sct-telemetry"/);
  assert.doesNotMatch(defaultHtml, /9:41/);

  const telemetryHtml = renderToStaticMarkup(
    createElement(SpatialCardTransition, { theme: 'dark', showTelemetry: true }),
  );
  assert.match(telemetryHtml, /data-theme="dark"/);
  assert.match(telemetryHtml, /class="mova-sct-telemetry"/);

  const compactHtml = renderToStaticMarkup(
    createElement(SpatialCardTransition, { compact: true, theme: 'dark', motionMode: 'instant', showTelemetry: true }),
  );
  assert.match(compactHtml, /is-compact/);
  assert.match(compactHtml, /data-theme="dark"/);
  assert.match(compactHtml, /data-motion-mode="instant"/);
  assert.doesNotMatch(compactHtml, /class="mova-sct-telemetry"/);

  const customHtml = renderToStaticMarkup(
    createElement(SpatialCardTransition, {
      greeting: 'Hello Studio',
      balance: '$12,500',
      cards: [
        {
          id: 'cobalt',
          name: 'Cobalt',
          priceLabel: '$79 / year',
          shortPrice: '$79',
          feeAmount: '$79.00',
          finish: 'obsidian',
          cvv: '991',
        },
      ],
    }),
  );
  assert.match(customHtml, /Hello Studio/);
  assert.match(customHtml, /\$12,500/);
  assert.match(customHtml, /Choose Cobalt/);
  assert.match(customHtml, /CVV 991/);
});
