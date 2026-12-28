import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToString } from 'react-dom/server';

const pkg = await import('../dist/index.js');

test('BreathingMist exports all 10 curated Air Bloom presets and helper', () => {
  assert.equal(typeof pkg.BreathingMist, 'object');
  assert.equal(typeof pkg.getBreathingMistPreset, 'function');
  assert.equal(pkg.BREATHING_MIST_PRESETS.length, 10);

  const ids = pkg.BREATHING_MIST_PRESETS.map((p) => p.id);
  assert.deepEqual(ids, [
    'optimus-peach',
    'glacier-mist',
    'sakura-silk',
    'citrus-sun',
    'wisteria-air',
    'matcha-dew',
    'coral-dawn',
    'honey-champagne',
    'lagoon-breeze',
    'rose-quartz',
  ]);

  for (const preset of pkg.BREATHING_MIST_PRESETS) {
    assert.equal(preset.colors.length, 3);
    assert.equal(preset.darkColors.length, 3);
    assert.equal(pkg.getBreathingMistPreset(preset.id).name, preset.name);
  }
});

test('BreathingMist renders SSR cleanly across variants, themes, grain, and reduced motion', () => {
  const ambientLight = renderToString(
    React.createElement(
      pkg.BreathingMist,
      { preset: 'optimus-peach', variant: 'ambient', theme: 'light' },
      React.createElement('h1', null, 'Airy Surface'),
    ),
  );
  assert.match(ambientLight, /data-preset="optimus-peach"/);
  assert.match(ambientLight, /data-variant="ambient"/);
  assert.match(ambientLight, /data-theme="light"/);
  assert.match(ambientLight, /Airy Surface/);
  assert.match(ambientLight, /mova-bm-grain/);
  assert.match(ambientLight, /aria-hidden="true"/);

  const bloomDarkReduced = renderToString(
    React.createElement(pkg.BreathingMist, {
      preset: 'coral-dawn',
      variant: 'bloom',
      theme: 'dark',
      grain: false,
      paused: true,
      reducedMotion: true,
    }),
  );
  assert.match(bloomDarkReduced, /data-preset="coral-dawn"/);
  assert.match(bloomDarkReduced, /data-variant="bloom"/);
  assert.match(bloomDarkReduced, /data-theme="dark"/);
  assert.match(bloomDarkReduced, /data-paused="true"/);
  assert.match(bloomDarkReduced, /data-reduced-motion="true"/);
  assert.doesNotMatch(bloomDarkReduced, /mova-bm-grain/);
});

test('BreathingMist supports optional damped mist-coupled hover modes cleanly in SSR', () => {
  assert.equal(pkg.BREATHING_MIST_HOVER_EFFECTS.length, 5);
  assert.deepEqual(
    pkg.BREATHING_MIST_HOVER_EFFECTS.map((m) => m.id),
    ['none', 'attract', 'disperse', 'sheen', 'bloom'],
  );

  const defaultNone = renderToString(React.createElement(pkg.BreathingMist));
  assert.match(defaultNone, /data-hover-effect="none"/);
  assert.doesNotMatch(defaultNone, /mova-bm-optics/);
  assert.doesNotMatch(defaultNone, /mova-bm-rim/);

  const shorthandAttract = renderToString(
    React.createElement(pkg.BreathingMist, { hoverEffect: true, theme: 'dark' }),
  );
  assert.match(shorthandAttract, /data-hover-effect="attract"/);
  assert.match(shorthandAttract, /mova-bm-particle-field/);
  assert.match(shorthandAttract, /mova-bm-lobe-couple/);
  assert.match(shorthandAttract, /mova-bm-rim/);

  for (const mode of ['attract', 'disperse', 'sheen', 'bloom']) {
    const html = renderToString(
      React.createElement(pkg.BreathingMist, {
        hoverEffect: mode,
        hoverIntensity: 1.2,
        theme: 'light',
      }),
    );
    assert.match(html, new RegExp(`data-hover-effect="${mode}"`));
    assert.match(html, /mova-bm-optics/);
    assert.match(html, /mova-bm-rim/);
  }
});

test('BreathingMist registry entry is zero-dependency, free-tier, and standalone', () => {
  const entry = JSON.parse(readFileSync('registry/breathing-mist.json', 'utf8'));
  assert.equal(entry.id, 'breathing-mist');
  assert.equal(entry.tier, 'free');
  assert.equal(entry.previewMode, 'client');
  assert.deepEqual(entry.dependencies, []);
  assert.ok(entry.exports.includes('BreathingMist'));
  assert.ok(entry.exports.includes('BREATHING_MIST_PRESETS'));
  assert.ok(entry.exports.includes('BREATHING_MIST_HOVER_EFFECTS'));
  assert.match(entry.content, /^"use client";/);
  assert.doesNotMatch(entry.content, /transition-all/);
});
