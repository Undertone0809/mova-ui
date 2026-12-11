import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assertSingleUseClientDirective,
  countUseClientDirectives,
  normalizeUseClientDirective,
} from '../scripts/use-client-directive.mjs';

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}

test('every editable component has a generated offline entry', () => {
  const source = files('source-registry').filter(path => /\.(?:tsx?|json)$/.test(path));
  const bindings = Object.keys(JSON.parse(readFileSync('catalog/registry-bindings.json', 'utf8')));
  const expected = [...new Set([...source.map(path => path.split('/').at(-1).replace(/\.(?:tsx?|json)$/, '')), ...readdirSync('install-catalog').filter(p => p.endsWith('.json')).map(p => p.replace(/\.json$/, '')), ...bindings])].sort();
  const generated = readdirSync('registry')
    .filter(p => p.endsWith('.json') && p !== 'manifest.json')
    .map(path => path.replace(/\.json$/, ''))
    .sort();
  assert.deepEqual(generated, expected);
  for (const id of generated) {
    const entry = JSON.parse(readFileSync(`registry/${id}.json`, 'utf8'));
    assert.equal(entry.id, id);
    assert.match(entry.content, /^(?:\/\/ @ts-nocheck[^\n]*\n)?"use client";/);
    assertSingleUseClientDirective(`registry/${id}.json`, entry.content, entry.file ?? `${id}.tsx`);
    assert.ok(Array.isArray(entry.dependencies));
  }
});

test('build pipeline emits exactly one leading "use client" directive across all public artifacts and rejects duplicates', () => {
  // Prove the guard catches historical failure modes (source-registry, install-catalog, bindings, and comment-preceded files).
  assert.throws(
    () => assertSingleUseClientDirective('historical-dup', '"use client";\n"use client";\n\nimport React from "react";\n'),
    /found 2/,
  );
  assert.throws(
    () => assertSingleUseClientDirective('historical-binding-dup', '// @ts-nocheck\n"use client";\n"use client";\nexport default function A() {}\n'),
    /found 2/,
  );
  assert.throws(
    () => assertSingleUseClientDirective('historical-comment-dup', '"use client";\n/*! Attribution */\n"use client";\nexport const x = 1;\n'),
    /found 2/,
  );

  // Prove normalizeUseClientDirective preserves attribution comments while eliminating duplicates.
  const normalizedCommented = normalizeUseClientDirective('/*!\n * Attribution\n */\n\n"use client";\n\nimport React from "react";\n');
  assertSingleUseClientDirective('normalized-commented', normalizedCommented);
  assert.match(normalizedCommented, /^"use client";\n\n\/\*!\n \* Attribution\n \*\/\n\nimport React from "react";\n$/);

  const normalizedBinding = normalizeUseClientDirective('// @ts-nocheck -- Generated\n"use client";\n"use client";\nexport default function X() {}\n');
  assertSingleUseClientDirective('normalized-binding', normalizedBinding);
  assert.equal(normalizedBinding, '// @ts-nocheck -- Generated\n"use client";\nexport default function X() {}\n');

  // Same-line adjacent directives must not overlap or corrupt adjacent code.
  const normalizedSameLine = normalizeUseClientDirective('"use client"; "use client"; export const x = 1;\n');
  assertSingleUseClientDirective('normalized-same-line', normalizedSameLine);
  assert.equal(normalizedSameLine, '"use client";\n\nexport const x = 1;\n');

  // Semicolon-less preceding directive before `"use client";` followed by `[` must stay terminated.
  const normalizedAsiSafe = normalizeUseClientDirective('"use strict"\n"use client";\n[1].forEach(() => {});\n');
  assertSingleUseClientDirective('normalized-asi-safe', normalizedAsiSafe);
  assert.equal(normalizedAsiSafe, '"use client";\n\n"use strict";\n[1].forEach(() => {});\n');

  const manifest = JSON.parse(readFileSync('registry/manifest.json', 'utf8'));
  for (const entry of manifest.components) {
    assertSingleUseClientDirective(`manifest.components/${entry.id}`, entry.content, entry.file);
  }
  for (const mod of manifest.catalogModules) {
    assertSingleUseClientDirective(`manifest.catalogModules/${mod.path}`, mod.content, mod.file);
  }
  assertSingleUseClientDirective('dist/index.js', readFileSync('dist/index.js', 'utf8'), 'index.js');
  assertSingleUseClientDirective('dist/blocks/index.js', readFileSync('dist/blocks/index.js', 'utf8'), 'index.js');
  for (const distJs of files('dist').filter((filePath) => filePath.endsWith('.js'))) {
    assert.ok(countUseClientDirectives(readFileSync(distJs, 'utf8'), distJs) <= 1, `duplicate directive in ${distJs}`);
  }
});

test('standalone package keeps the release version and explicit publish boundary', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  assert.equal(pkg.version, '0.11.1');
  assert.equal(pkg.license, 'MIT');
  assert.equal(lock.packages[''].license, 'MIT');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].name, pkg.name);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.deepEqual(pkg.files, ['dist/**/*.js', 'dist/**/*.d.ts', 'dist/styles.css', 'bin/mova.mjs', 'registry/manifest.json', 'registry/*.json', 'README.md', 'LICENSE', 'dist/blocks/**']);
  assert.equal(pkg.scripts.build, 'node scripts/build.mjs');
  assert.ok(!pkg.workspaces);
  assert.ok(!pkg.dependencies.next);
  assert.doesNotMatch(readFileSync('scripts/build.mjs', 'utf8'), /\.\.\/\.\.|packages\/ui/);
});

test('manifest preserves explicit per-entry metadata without SDK license declarations', () => {
  const config = JSON.parse(readFileSync('public-registry.json', 'utf8'));
  const manifest = JSON.parse(readFileSync('registry/manifest.json', 'utf8'));
  assert.equal(Object.keys(config.entryMetadata).length, manifest.components.length);
  assert.equal(new Set(manifest.components.map(entry => entry.id)).size, manifest.components.length);
  for (const entry of manifest.components) {
    assert.deepEqual(config.entryMetadata[entry.id], {
      tier: entry.tier,
      previewMode: entry.previewMode,
    });
  }
  for (const entry of [...manifest.components, ...manifest.catalogModules, ...manifest.blocks]) {
    assert.equal(Object.hasOwn(entry, 'license'), false, entry.id ?? entry.path);
    assert.equal(Object.hasOwn(entry, 'licenses'), false, entry.id ?? entry.path);
  }
});

test('public artifacts use one animation dependency boundary', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const manifest = JSON.parse(readFileSync('registry/manifest.json', 'utf8'));
  assert.equal(pkg.dependencies['framer-motion'], '^12.23.24');
  assert.equal(pkg.dependencies.motion, undefined);
  for (const entry of manifest.components) {
    assert.doesNotMatch(entry.content, /from ['"]motion\/react['"]/, entry.id);
    assert.ok(!entry.dependencies.includes('motion'), entry.id);
  }
});
