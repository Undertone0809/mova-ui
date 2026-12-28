import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  METRIC_CARD_DEFAULTS,
  METRIC_CARD_SAMPLE_PERIODS,
  MetricCardTransition,
  buildMetricCardChartPaths,
  solveMetricCardBezier,
} from '../dist/index.js';

const root = resolve('.');

test('metric-card-transition exposes public root exports, manifest metadata, and zero third-party deps', () => {
  assert.equal(typeof MetricCardTransition, 'function');
  assert.equal(typeof buildMetricCardChartPaths, 'function');
  assert.equal(typeof solveMetricCardBezier, 'function');
  assert.equal(METRIC_CARD_DEFAULTS.theme, 'light');
  assert.equal(METRIC_CARD_DEFAULTS.openDuration, 360);
  assert.equal(METRIC_CARD_DEFAULTS.closeDuration, 320);
  assert.equal(METRIC_CARD_DEFAULTS.overlapStart, 0.3);
  assert.equal(METRIC_CARD_DEFAULTS.numberRollDuration, 400);
  assert.equal(METRIC_CARD_SAMPLE_PERIODS.length, 3);

  const manifest = JSON.parse(readFileSync(`${root}/registry/manifest.json`, 'utf8'));
  const entry = manifest.components.find((item) => item.id === 'metric-card-transition');
  assert.ok(entry, 'metric-card-transition exists in manifest');
  assert.equal(entry.tier, 'free');
  assert.equal(entry.previewMode, 'client');
  assert.equal(entry.file, 'metric-card-transition.tsx');
  assert.equal(entry.sourcePath, 'ui/transitions/metric-card-transition.tsx');
  assert.deepEqual(entry.dependencies, []);
  for (const name of [
    'METRIC_CARD_DEFAULTS',
    'METRIC_CARD_SAMPLE_PERIODS',
    'MetricCardTransition',
    'buildMetricCardChartPaths',
    'solveMetricCardBezier',
  ]) {
    assert.ok(entry.exports.includes(name), `manifest exports includes ${name}`);
  }
  assert.doesNotMatch(entry.content, /OpenBot|Zeeland|rudder|undertone|magicui|Prism/i);
});

test('solveMetricCardBezier and buildMetricCardChartPaths produce monotonic easing and bounded geometry', () => {
  assert.equal(solveMetricCardBezier(0), 0);
  assert.equal(solveMetricCardBezier(1), 1);
  const q1 = solveMetricCardBezier(0.25);
  const q2 = solveMetricCardBezier(0.5);
  const q3 = solveMetricCardBezier(0.75);
  assert.ok(q1 > 0 && q1 < q2 && q2 < q3 && q3 < 1);

  const chart = buildMetricCardChartPaths([82, 74, 64, 44, 24], 3);
  assert.match(chart.line, /^M 0\.0 82\.0/);
  assert.match(chart.area, /L 680 108 L 0 108 Z$/);
  assert.equal(chart.dotY, 44);
  assert.ok(chart.dotXPct > 0 && chart.dotXPct < 100);
  assert.ok(chart.bandX >= 0 && chart.bandX <= 680 - 96);
});

test('MetricCardTransition renders overview, expanded detail, compact, and dark states cleanly in SSR', () => {
  const overviewHtml = renderToStaticMarkup(
    createElement(MetricCardTransition, { theme: 'light' }),
  );
  assert.match(overviewHtml, /data-mova-metric-card="true"/);
  assert.match(overviewHtml, /data-theme="light"/);
  assert.match(overviewHtml, /data-expanded="false"/);
  assert.match(overviewHtml, /Workflow efficiency/);
  assert.match(overviewHtml, /61\.7%/);
  assert.match(overviewHtml, /First-run activation/);
  assert.doesNotMatch(overviewHtml, /Telemetry Studio|mova-mct-chrome/);

  const detailHtml = renderToStaticMarkup(
    createElement(MetricCardTransition, {
      theme: 'dark',
      defaultExpanded: true,
      defaultPeriod: '30d',
      reducedMotion: true,
    }),
  );
  assert.match(detailHtml, /data-theme="dark"/);
  assert.match(detailHtml, /data-expanded="true"/);
  assert.match(detailHtml, /data-reduced-motion="true"/);
  assert.match(detailHtml, /74\.2%/);
  assert.match(detailHtml, /role="tablist"/);
  assert.match(detailHtml, /aria-label="Back to overview"/);

  const compactHtml = renderToStaticMarkup(
    createElement(MetricCardTransition, { compact: true, theme: 'light' }),
  );
  assert.match(compactHtml, /data-compact="true"/);
  assert.match(compactHtml, /data-layout="narrow"/);
});
