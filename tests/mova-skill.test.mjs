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
  const tooltipSlot = shortlist.slots.find(s => s.slot === 'tooltip');
  assert.equal(tooltipSlot?.trackFit, 'A+B');
  assert.equal(tooltipSlot?.defaultId, null);
  assert.ok(tooltipSlot?.alternatives?.some(a => a.id === 'tooltip-card' && a.trackFit === 'B-only'));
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
  const findings = auditSource('a { transition: all 250ms; }\n<span className="animate-ping animate-bounce" />', 'Card.css');
  assert.ok(findings.some(f => f.rule === 'transition-all'));
  assert.ok(findings.some(f => f.rule === 'infinite-motion'));
  const ops = scanOpportunities('<select><option>A</option></select>\n<div role="tablist"><button aria-selected="true">T1</button></div>', 'src/FilterBar.tsx');
  assert.ok(ops.some(o => o.pattern === 'native-select'));
  assert.ok(ops.some(o => o.pattern === 'static-tabs'));

  // Regression guards from Designer review on real Base UI / Tailwind apps:
  // 1) DrawerPrimitive.Portal / SheetPrimitive.Portal must count as portaled
  const portaledDrawer = scanOpportunities(
    'function Drawer() { return <DrawerPrimitive.Portal><DrawerPrimitive.Backdrop className="fixed inset-0 data-starting-style:opacity-0" /></DrawerPrimitive.Portal>; }',
    'src/components/ui/drawer.tsx',
  );
  assert.ok(!portaledDrawer.some(o => o.pattern === 'unportaled-fixed-overlay'));

  // 2) Multi-line fixed + inset-0 without Portal IS caught
  const multilineFixed = scanOpportunities(
    'export function RawOverlay() {\n  return (\n    <div className={cn(\n      "fixed z-50",\n      "inset-0 bg-black/40"\n    )}>Modal</div>\n  );\n}',
    'src/RawOverlay.tsx',
  );
  assert.ok(multilineFixed.some(o => o.pattern === 'unportaled-fixed-overlay'));

  // 3) Side-orientation rotate-180 and Collapsible.Panel height transitions must not false-positive
  const sidebarSideRotate = scanOpportunities(
    'export function Sidebar({ open }: { open: boolean }) { return <div className="group-data-[side=right]:rotate-180" />; }',
    'src/components/ui/sidebar.tsx',
  );
  assert.ok(!sidebarSideRotate.some(o => o.pattern === 'chevron-only-disclosure'));
  const baseUiCollapsible = scanOpportunities(
    'export function Panel({ open }: { open: boolean }) { return <Collapsible.Panel className="h-[var(--collapsible-panel-height)]"><Chevron className="rotate-180" /></Collapsible.Panel>; }',
    'src/components/ui/disclosure.tsx',
  );
  assert.ok(!baseUiCollapsible.some(o => o.pattern === 'chevron-only-disclosure'));

  // 4) Consumers of shared ui overlays or Recharts Tooltip do not repeat overlay findings
  const sharedOverlayConsumer = scanOpportunities(
    'import { Dialog, DialogContent } from "@/components/ui/dialog";\nimport { Tooltip } from "recharts";\nexport function Page() { return <><Dialog><DialogContent>Hi</DialogContent></Dialog><Tooltip /></>; }',
    'src/Page.tsx',
  );
  assert.ok(!sharedOverlayConsumer.some(o => o.bucket === 'menus-overlays'));

  // 5) Shared primitive supports .vue/.svelte and skips static/composite wrappers
  const vuePrimitive = scanOpportunities('<template><button @click="toggle">Tab</button></template>', 'src/components/ui/TabButton.vue');
  assert.ok(vuePrimitive.some(o => o.pattern === 'unpolished-shared-primitive'));
  const compositeWrapper = scanOpportunities(
    'import { Button } from "@/components/ui/button";\nimport { Popover } from "@/components/ui/popover";\nexport function DatePicker() { return <Popover><Button>Pick</Button></Popover>; }',
    'src/components/ui/date-picker.tsx',
  );
  assert.ok(!compositeWrapper.some(o => o.pattern === 'unpolished-shared-primitive'));

  const selfReport = await auditPath(join(root, 'skills/mova-ui'));
  assert.equal(selfReport.coverage.filesRead, 0, 'Audit refuses to scan its own skill directory');
});
