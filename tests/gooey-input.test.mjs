import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GooeyInput } from '../dist/index.js';

const render = (props = {}, options = undefined) =>
  renderToStaticMarkup(createElement(GooeyInput, props), options);

test('GooeyInput renders hydration-safe sRGB metaball filter without feComposite atop and isolates multi-instance IDs', () => {
  const html = render();
  assert.match(html, /color-interpolation-filters="sRGB"/);
  assert.match(html, /stdDeviation="4\.5"/);
  assert.match(html, /values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -11"/);
  assert.doesNotMatch(html, /feComposite/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(html, /<div[^>]+data-gooey-layer="filter"[^>]*filter:/, 'filter must live in CSS so SSR matches reduced-motion clients');
  assert.match(html, /type="text"/);
  assert.match(html, /role="searchbox"/);
  assert.match(html, /inputmode="search"/i);
  assert.match(html, /enterkeyhint="search"/i);
  assert.doesNotMatch(html, /type="search"/);
  assert.match(html, /data-hydrated="false"/);
  assert.match(html, /\[data-hydrated="false"\] \[data-gooey-capsule\]:has\(\[data-gooey-input\]:focus-visible\)/);
  assert.match(html, /#dcebe0/);
  assert.match(html, /#445d54/);
  assert.match(html, /#84c7a4/);
  assert.match(html, /\[data-gooey-clear\]:focus-visible\s*\{\s*outline:\s*2px solid #142620;/);
  assert.match(html, /width:0;height:0;overflow:hidden;pointer-events:none"><span style="display:inline-block;visibility:hidden;white-space:nowrap/);

  const pair = renderToStaticMarkup(
    createElement(Fragment, null, createElement(GooeyInput), createElement(GooeyInput)),
  );
  const filterIds = [...pair.matchAll(/<filter id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(filterIds.length, 2);
  assert.equal(new Set(filterIds).size, 2, 'multiple GooeyInput instances must not share filter IDs');
  for (const id of filterIds) {
    assert.ok(pair.includes(`url(#${id})`), `filter url(#${id}) must be referenced`);
  }
});

test('GooeyInput preserves distinct React identifierPrefix values without scope collision', () => {
  const rootA = render({ theme: 'dark' }, { identifierPrefix: 'team-a' });
  const rootB = render({ theme: 'light' }, { identifierPrefix: 'teama' });
  const scopeA = rootA.match(/data-mova-gooey="([^"]+)"/)?.[1];
  const scopeB = rootB.match(/data-mova-gooey="([^"]+)"/)?.[1];
  const filterA = rootA.match(/<filter id="([^"]+)"/)?.[1];
  const filterB = rootB.match(/<filter id="([^"]+)"/)?.[1];
  assert.ok(scopeA && scopeB);
  assert.notEqual(scopeA, scopeB, 'team-a and teama prefixes must not collide');
  assert.notEqual(filterA, filterB, 'filter IDs across distinct roots must not collide');
});

test('GooeyInput supports light theme palette, defaultOpen state, custom long labels, clear button inertness, and disabled state', () => {
  const lightOpen = render({
    theme: 'light',
    defaultOpen: true,
    label: 'Capture an idea',
    placeholder: 'Find a Mova component…',
  });
  assert.match(lightOpen, /data-theme="light"/);
  assert.match(lightOpen, /data-open="true"/);
  assert.match(lightOpen, /aria-expanded="true"/);
  assert.match(lightOpen, /aria-label="Close capture an idea"/);
  assert.match(lightOpen, /#1f3f35/);
  assert.match(lightOpen, /#a9c4b8/);
  assert.match(lightOpen, /#2d6a56/);
  assert.match(lightOpen, /placeholder="Find a Mova component…"/);
  assert.match(lightOpen, /data-gooey-clear=""[^>]*aria-hidden="true"[^>]*disabled=""[^>]*tabindex="-1"/i);

  const disabledHtml = render({ disabled: true });
  assert.match(disabledHtml, /opacity:0\.55/);
  assert.match(disabledHtml, /disabled=""/);
});
