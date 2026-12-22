# Review and polish motion

Review the requested interaction and nearby state logic. A review or discovery request does not authorize edits, package installation, or dependency resolution. A polish request authorizes fixes within that scope.

Prioritize broken input, focus, reduced motion, stale state, and layout stability. Check rapid reopen/close, cancellation, and unmount cleanup before cosmetic timing consistency. Preserve the existing design system; map timing by purpose rather than replacing similar numbers mechanically.

For each actionable finding, give the file/line, user impact, evidence, and smallest useful fix. Distinguish code inference from browser observations. Do not claim accessibility compliance or performance improvements from static text alone.

## Static inventory helper

```sh
node <installed-skill>/scripts/audit.mjs <project-or-source-path>
```

Requires Node.js 20 or newer. Use actual paths. The helper reads local source and prints JSON with:

- `coverage`: files scanned, skipped paths/limits, and `nonEmptyCoverage` (`filesRead > 0`). Never treat zero scanned files as a clean pass.
- `findings`: lexical motion-smell candidates (`transition-all`, layout transitions, infinite loops, speculative `will-change`, ad-hoc timing, local reduced-motion markers).
- `opportunities` and `opportunitySummary`: high-recall inventory of small interactive control upgrade candidates across 6 buckets (`native-controls`, `tabs-disclosure`, `menus-overlays`, `navigation-sidebar`, `feedback-loaders-theme`, `shared-primitives`), deduplicated per file and pattern.

It does not edit, upload, install, or calculate a quality score. It skips hidden/vendor/build paths, symlinks, large files, test specs (for opportunities), and non-source files.

Its lexical rules need context: a local reduced-motion marker may live in shared styles or providers, hardcoded timing can be intentional, and a flagged control may be deliberately static. A clean report does not prove correct behavior, and static scans cannot open runtime-only menus or modals.

## Control inventory summary (reference checklist, never a score target)

After whole-app polish, briefly summarize which detected controls were upgraded (`upgraded` / `adapted-onto-primitive`), intentionally left calm (`intentionally-kept (<reason>)`), or skipped due to missing runtime (`unverified (<reason>)`). Use the inventory to avoid accidental oversights—never to justify ugly hand-rolled styles or visual regressions just to check a box.
