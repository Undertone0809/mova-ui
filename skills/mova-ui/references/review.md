# Review and polish motion

Review the requested interaction and nearby state logic. A review or discovery request does not authorize edits, package installation, or dependency resolution. A polish request authorizes fixes within that scope.

Prioritize broken input, focus, reduced motion, stale state, and layout stability. Check rapid reopen/close, cancellation, and unmount cleanup before cosmetic timing consistency. Preserve the existing design system; map timing by purpose rather than replacing similar numbers mechanically.

For each actionable finding, give the file/line, user impact, evidence, and smallest useful fix. Distinguish code inference from browser observations. Do not claim accessibility compliance or performance improvements from static text alone.

## Optional static helper

```sh
node <installed-skill>/scripts/audit.mjs <project-or-source-path>
```

Requires Node.js 20 or newer. Use actual paths. The helper reads local source and prints candidate findings and coverage as JSON. It does not edit, upload, install, or calculate a quality score. It skips hidden/vendor/build paths, symlinks, large files, and non-source files; inspect reported coverage limits.

Its lexical rules need context: a local reduced-motion marker may live in shared styles or providers, hardcoded timing can be intentional, and height animation may convey intrinsic size. A clean report does not prove correct behavior.

After polish, run relevant project checks and repeat the affected interaction checks. Keep the final report proportional to the change.
