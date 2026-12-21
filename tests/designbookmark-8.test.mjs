import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CheckboxList,
  PasswordStrength,
  evaluatePasswordStrength,
  TagInput,
  OtpCode,
  DynamicMenu,
  SidebarCollapse,
  ProfileCard,
  PullToRefresh,
} from '../dist/index.js';

const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'registry/manifest.json'), 'utf8'));

const EXPECTED_IDS = [
  ['checkbox-list', 'CheckboxList'],
  ['password-strength', 'PasswordStrength'],
  ['tag-input', 'TagInput'],
  ['otp-code', 'OtpCode'],
  ['dynamic-menu', 'DynamicMenu'],
  ['sidebar-collapse', 'SidebarCollapse'],
  ['profile-card', 'ProfileCard'],
  ['pull-to-refresh', 'PullToRefresh'],
];

test('all 8 interaction components exist in manifest with free tier and clean framer-motion deps', () => {
  for (const [id, exportName] of EXPECTED_IDS) {
    const entry = manifest.components.find((item) => item.id === id);
    assert.ok(entry, `${id} exists in manifest`);
    assert.equal(entry.tier, 'free');
    assert.equal(entry.previewMode, 'client');
    assert.equal(entry.file, `${id}.tsx`);
    assert.equal(entry.sourcePath, `ui/reference/${id}.tsx`);
    assert.ok(entry.exports.includes(exportName), `${id} exports ${exportName}`);
    assert.deepEqual(entry.dependencies, ['framer-motion']);
    assert.match(entry.content, /^"use client";/);
  }
});

test('evaluatePasswordStrength scores empty, weak, fair, good, and strong accurately', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('abc').score, 1);
  assert.equal(evaluatePasswordStrength('abcdefgh').score, 2);
  assert.equal(evaluatePasswordStrength('abcdefgh1').score, 3);
  const strong = evaluatePasswordStrength('Mova#2026!Ui');
  assert.equal(strong.score, 4);
  assert.equal(strong.label, 'Strong');
  assert.equal(strong.hasMinLength, true);
  assert.equal(strong.hasNumber, true);
  assert.equal(strong.hasSymbol, true);
});

test('all 8 components SSR cleanly in both dark and light themes without DOM globals', () => {
  for (const theme of ['dark', 'light']) {
    const cb = renderToStaticMarkup(React.createElement(CheckboxList, { theme }));
    assert.match(cb, /Today/);
    assert.match(cb, /Pick the colour palette/);

    const pw = renderToStaticMarkup(React.createElement(PasswordStrength, { theme }));
    assert.match(pw, /Create a password/);
    assert.match(pw, /Strong/);

    const tags = renderToStaticMarkup(React.createElement(TagInput, { theme }));
    assert.match(tags, /Skills/);
    assert.match(tags, /Springs/);

    const otp = renderToStaticMarkup(React.createElement(OtpCode, { theme, defaultValue: '482916' }));
    assert.match(otp, /Verified/);

    const menu = renderToStaticMarkup(React.createElement(DynamicMenu, { theme }));
    assert.match(menu, /Studio/);
    assert.match(menu, /Journal/);

    const sidebar = renderToStaticMarkup(React.createElement(SidebarCollapse, { theme }));
    assert.match(sidebar, /Northwind/);
    assert.match(sidebar, /Inbox/);

    const profile = renderToStaticMarkup(React.createElement(ProfileCard, { theme }));
    assert.match(profile, /Maya Kerr/);
    assert.match(profile, /12,489/);

    const ptr = renderToStaticMarkup(React.createElement(PullToRefresh, { theme }));
    assert.match(ptr, /Inbox/);
    assert.match(ptr, /New template order/);
  }
});

test('Codex review regressions stay guarded across OTP, DynamicMenu, TagInput, SidebarCollapse, ProfileCard, and PullToRefresh', () => {
  // 1. OtpCode never leaks expectedCode into SSR hint and respects controlled/callback separation
  const otpSecret = renderToStaticMarkup(React.createElement(OtpCode, { expectedCode: '739104' }));
  assert.doesNotMatch(otpSecret, /739104/);
  const otpUnverifiedWithCb = renderToStaticMarkup(
    React.createElement(OtpCode, { defaultValue: '482916', onComplete: () => {} }),
  );
  assert.doesNotMatch(otpUnverifiedWithCb, /Verified/);

  // 2. DynamicMenu renders real anchor links when href is provided
  const linkedMenu = renderToStaticMarkup(
    React.createElement(DynamicMenu, {
      defaultOpen: true,
      items: [{ id: 'work', label: 'Work', href: '/work' }],
    }),
  );
  assert.match(linkedMenu, /<a href="\/work"/);

  // 3. TagInput deduplicates and caps defaultTags while keeping input focusable (not disabled) at maxTags
  const cappedTags = renderToStaticMarkup(
    React.createElement(TagInput, {
      defaultTags: ['Alpha', 'alpha', 'Beta', 'Gamma'],
      maxTags: 2,
    }),
  );
  assert.match(cappedTags, /Alpha/);
  assert.match(cappedTags, /Beta/);
  assert.doesNotMatch(cappedTags, /Gamma/);
  assert.doesNotMatch(cappedTags, /disabled=""/);

  // 4. SidebarCollapse renders monogram fallback when icon is omitted and avoids flex width:auto brand clipping
  const noIconSidebar = renderToStaticMarkup(
    React.createElement(SidebarCollapse, {
      defaultCollapsed: true,
      items: [{ id: 'billing', label: 'Billing' }],
    }),
  );
  assert.match(noIconSidebar, />B<\/span>/);
  assert.match(noIconSidebar, /aria-expanded="false"/);
  assert.match(noIconSidebar, /width:26px;height:26px/);
  const sidebarSource = readFileSync(resolve(root, 'source-registry/ui/reference/sidebar-collapse.tsx'), 'utf8');
  assert.doesNotMatch(sidebarSource, /width:\s*["']auto["']/);
  assert.doesNotMatch(sidebarSource, /layout=\{!reduced\}/);

  // 5. ProfileCard treats followersCount as authoritative in controlled mode
  const controlledProfile = renderToStaticMarkup(
    React.createElement(ProfileCard, {
      followersCount: 100,
      following: true,
    }),
  );
  assert.match(controlledProfile, />100<\/span>/);
  assert.doesNotMatch(controlledProfile, />101<\/span>/);

  // 6. PullToRefresh rows use keyboard-focusable buttons and exposes standard forwardRef handle
  const ptrMarkup = renderToStaticMarkup(React.createElement(PullToRefresh));
  assert.match(ptrMarkup, /Mark as read/);
  const ptrEntry = manifest.components.find((item) => item.id === 'pull-to-refresh');
  assert.ok(ptrEntry.exports.includes('PullToRefreshHandle'));
  assert.match(readFileSync(resolve(root, 'dist/ui/reference/pull-to-refresh.d.ts'), 'utf8'), /interface PullToRefreshHandle/);

  // 7. OtpCode supports standard optional controlled value / onValueChange without auto-demo leakage
  const otpControlledPartial = renderToStaticMarkup(React.createElement(OtpCode, { value: '4829' }));
  assert.match(otpControlledPartial, /value="4"/);
  assert.match(otpControlledPartial, /value="9"/);
  assert.doesNotMatch(otpControlledPartial, /Verified/);
  const otpControlledFull = renderToStaticMarkup(React.createElement(OtpCode, { value: '482916' }));
  assert.match(otpControlledFull, /Verified/);
  const otpControlledMismatch = renderToStaticMarkup(
    React.createElement(OtpCode, { value: '482916', expectedCode: '111111' }),
  );
  assert.doesNotMatch(otpControlledMismatch, /Verified/);
  assert.match(readFileSync(resolve(root, 'dist/ui/reference/otp-code.d.ts'), 'utf8'), /onValueChange\?:/);
});
