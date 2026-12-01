import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  IMAGE_LIGHTBOX_DEFAULTS,
  IMAGE_LIGHTBOX_SWITCH_TRANSITIONS,
  ImageLightboxTransition,
  computeImageLightboxDestRect,
  computeImageLightboxFlip,
} from '../dist/index.js';

const root = resolve('.');

test('image-lightbox-transition exposes public root exports, manifest metadata, and zero third-party deps', () => {
  assert.equal(typeof ImageLightboxTransition, 'function');
  assert.equal(typeof computeImageLightboxDestRect, 'function');
  assert.equal(typeof computeImageLightboxFlip, 'function');
  assert.equal(IMAGE_LIGHTBOX_DEFAULTS.mode, 'viewport');
  assert.equal(IMAGE_LIGHTBOX_DEFAULTS.switchTransition, 'slide-blur');
  assert.equal(IMAGE_LIGHTBOX_DEFAULTS.openDuration, 380);
  assert.equal(IMAGE_LIGHTBOX_DEFAULTS.closeDuration, 240);
  assert.equal(IMAGE_LIGHTBOX_DEFAULTS.backdropBlur, 22);
  assert.equal(IMAGE_LIGHTBOX_DEFAULTS.siblingBlur, 8);
  assert.deepEqual(IMAGE_LIGHTBOX_SWITCH_TRANSITIONS, ['slide-blur', 'cross-scale', 'glide']);

  const manifest = JSON.parse(readFileSync(`${root}/registry/manifest.json`, 'utf8'));
  const entry = manifest.components.find((item) => item.id === 'image-lightbox-transition');
  assert.ok(entry, 'image-lightbox-transition exists in manifest');
  assert.equal(entry.tier, 'free');
  assert.equal(entry.previewMode, 'client');
  assert.equal(entry.file, 'image-lightbox-transition.tsx');
  assert.equal(entry.sourcePath, 'ui/transitions/image-lightbox-transition.tsx');
  assert.deepEqual(entry.dependencies, []);
  for (const name of [
    'IMAGE_LIGHTBOX_DEFAULTS',
    'IMAGE_LIGHTBOX_SWITCH_TRANSITIONS',
    'ImageLightboxTransition',
    'computeImageLightboxDestRect',
    'computeImageLightboxFlip',
  ]) {
    assert.ok(entry.exports.includes(name), `manifest exports includes ${name}`);
  }
  assert.doesNotMatch(entry.content, /OpenBot|Zeeland|rudder|undertone|magicui/i);
});

test('computeImageLightboxDestRect fits large media and preserves 100% crispness for compact media', () => {
  // Large 1600x2400 portrait fits within viewport safe area without colliding with top bar or filmstrip.
  const tallDest = computeImageLightboxDestRect(1440, 900, 1600, 2400, {
    hasMultiple: true,
    showFilmstrip: true,
    compact: false,
  });
  assert.equal(tallDest.height, 900 - 62 - 86);
  assert.equal(tallDest.width, Math.round(tallDest.height * (1600 / 2400)));
  assert.ok(tallDest.top >= 62);
  assert.ok(tallDest.left >= 84);

  // Small 320x180 icon sprite stays crisp at natural 100% size centered in viewport.
  const smallDest = computeImageLightboxDestRect(1440, 900, 320, 180, {
    hasMultiple: true,
    showFilmstrip: true,
    compact: false,
  });
  assert.equal(smallDest.width, 320);
  assert.equal(smallDest.height, 180);
  assert.equal(smallDest.left, Math.round(84 + (1440 - 168 - 320) / 2));
});

test('computeImageLightboxFlip preserves exact cover-crop geometry and corner radius', () => {
  // Tall portrait (450x800 destination) originating from a 180x140 landscape-cropped thumbnail with 12px radius.
  const source = { left: 200, top: 120, width: 180, height: 140, radius: 12 };
  const dest = { left: 495, top: 50, width: 450, height: 800 };
  const flip = computeImageLightboxFlip(source, dest);

  assert.ok(Math.abs(flip.scale - 0.4) < 1e-6);
  // Visual dimensions after scale + clip-path must match the thumbnail rect exactly.
  const visualW = (dest.width - flip.insetX * 2) * flip.scale;
  const visualH = (dest.height - flip.insetY * 2) * flip.scale;
  const visualRadius = flip.radius * flip.scale;
  assert.ok(Math.abs(visualW - source.width) < 1e-4, `visualW ${visualW} !== ${source.width}`);
  assert.ok(Math.abs(visualH - source.height) < 1e-4, `visualH ${visualH} !== ${source.height}`);
  assert.ok(Math.abs(visualRadius - source.radius) < 1e-4, `visualRadius ${visualRadius} !== ${source.radius}`);
  assert.equal(flip.deltaX, (source.left + source.width / 2) - (dest.left + dest.width / 2));
  assert.equal(flip.deltaY, (source.top + source.height / 2) - (dest.top + dest.height / 2));
});

test('ImageLightboxTransition renders closed gallery, open dialog chrome, sibling blur, and custom renderGallery cleanly in SSR', () => {
  const closedHtml = renderToStaticMarkup(createElement(ImageLightboxTransition, { mode: 'scoped', theme: 'light' }));
  assert.match(closedHtml, /data-mova-image-lightbox="true"/);
  assert.match(closedHtml, /data-mova-lightbox-mode="scoped"/);
  assert.match(closedHtml, /data-mova-lightbox-trigger="studio-monolith"/);
  assert.match(closedHtml, /aria-label="Open studio-monolith\.svg"/);
  assert.doesNotMatch(closedHtml, /role="dialog"/);

  const openHtml = renderToStaticMarkup(
    createElement(ImageLightboxTransition, {
      mode: 'scoped',
      theme: 'dark',
      defaultActiveIndex: 1,
      switchTransition: 'cross-scale',
    }),
  );
  assert.match(openHtml, /role="dialog"/);
  assert.match(openHtml, /data-mova-lightbox-phase="open"/);
  assert.match(openHtml, /editorial-column\.svg/);
  assert.match(openHtml, /2 of 3/);
  assert.match(openHtml, /aria-label="Zoom out"/);
  assert.match(openHtml, /aria-label="Reset zoom to 100%"/);
  assert.match(openHtml, /aria-label="Zoom in"/);
  assert.match(openHtml, /aria-label="Previous image"/);
  assert.match(openHtml, /aria-label="Next image"/);
  assert.match(openHtml, /aria-label="Close image viewer"/);
  assert.match(openHtml, /role="tablist"/);
  assert.match(openHtml, /data-mova-lightbox-state="active"/);
  assert.match(openHtml, /data-mova-lightbox-state="blurred"/);
  assert.match(openHtml, /blur\(8px\)/);
  // Active trigger must hide via visibility while keeping opacity:1 and transition:none to prevent close handoff flash.
  assert.match(openHtml, /data-mova-lightbox-state="active"[^>]*style="[^"]*visibility:hidden[^"]*opacity:1[^"]*transition:none/);

  const customHtml = renderToStaticMarkup(
    createElement(ImageLightboxTransition, {
      mode: 'scoped',
      items: [
        { id: 'one', src: '/one.webp', alt: 'First artwork', title: 'first.webp' },
        { id: 'two', src: '/two.webp', alt: 'Second artwork', title: 'second.webp' },
      ],
      renderGallery: ({ items, getTriggerProps }) =>
        createElement(
          'div',
          { 'data-custom-gallery': 'true' },
          items.map((item, idx) =>
            createElement('button', { key: item.id, ...getTriggerProps(item, idx) }, item.title),
          ),
        ),
    }),
  );
  assert.match(customHtml, /data-custom-gallery="true"/);
  assert.match(customHtml, /first\.webp/);
  assert.match(customHtml, /second\.webp/);
});
