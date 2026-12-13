import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditPath, auditSource, scanOpportunities } from '../skills/mova-ui/scripts/audit.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const skillDir = join(root, 'skills/mova-ui');

test('sdk skill entrypoint stays concise and valid', () => {
  const skill = readFileSync(join(skillDir, 'SKILL.md'), 'utf8');
  assert.match(skill, /^---\nname: mova-ui\ndescription: .+\n/);
  const description = skill.match(/^description: (.+)$/m)?.[1] ?? '';
  assert.ok(description.length > 0 && description.length <= 1024);
  assert.ok(skill.split(/\s+/).length < 650);
  assert.match(skill, /references\/shortlist\.json/);
  assert.match(skill, /scripts\/audit\.mjs/);
});

test('shortlist IDs exist in sdk registry manifest when present', () => {
  const shortlist = JSON.parse(readFileSync(join(skillDir, 'references/shortlist.json'), 'utf8'));
  const manifest = JSON.parse(readFileSync(join(root, 'registry/manifest.json'), 'utf8'));
  const manifestIds = new Set(manifest.components.map(c => c.id));
  assert.equal(shortlist.schemaVersion, 1);
  for (const slot of shortlist.slots) {
    if (slot.defaultId) {
      assert.ok(manifestIds.has(slot.defaultId), `Unknown defaultId in shortlist: ${slot.defaultId}`);
    }
    for (const alt of slot.alternatives ?? []) {
      assert.ok(manifestIds.has(alt.id), `Unknown alternative id in shortlist: ${alt.id}`);
    }
  }
});

test('audit script scans both motion findings and component opportunities', async () => {
  const findings = auditSource('a { transition: all 250ms; }', 'Card.css');
  assert.ok(findings.some(f => f.rule === 'transition-all'));
  const ops = scanOpportunities('<select><option>A</option></select>\n<div role="tablist"><button aria-selected="true">T1</button></div>', 'src/FilterBar.tsx');
  assert.ok(ops.some(o => o.pattern === 'native-select'));
  assert.ok(ops.some(o => o.pattern === 'static-tabs'));
  const selfReport = await auditPath(join(root, 'skills/mova-ui'));
  assert.equal(selfReport.coverage.filesRead, 0, 'Audit refuses to scan its own skill directory');
});
