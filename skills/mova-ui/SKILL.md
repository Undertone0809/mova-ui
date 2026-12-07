---
name: mova-ui
description: Build and integrate Mova UI components from a component URL or visual reference. Use for React integration, contributions to Mova, component discovery, and interface motion review or polish.
license: MIT; see LICENSE
metadata:
  version: "2.1.0"
---

# Mova UI

Turn a component link or a short request into working UI. Inspect the reference and project yourself; the user should not need to paste source, list dependencies, or learn special commands. Keep review and discovery read-only; implement when requested.

## Start with the reference

For a Mova URL, open the component page and inspect its preview, code, and setup instructions. Use a browser when interaction or client-rendered code needs inspection. Follow the displayed source, styles, dependencies, and usage rather than guessing from the URL slug or screenshot.

For a screenshot or third-party reference, inspect the requested appearance and behavior. Preserve the user's chosen component or direction; search [Mova's catalog](https://mova-ui.com/components) when a Mova match is wanted. For open-ended work, start with the existing project and reuse suitable components. General motion guidance works without adding React to another stack.

If the request is to add a component to Mova itself, follow the owning repository's contribution rules. Implement reusable public source in the component library, with its required registration and Site preview. Installing an existing component into a consumer app does not satisfy a contribution request.

## Integrate

1. Read the target UI and the project's framework, package manager, styles, and state ownership. Infer a sensible insertion point from the request; ask only when a missing choice would materially change the result.
2. Read [references/selection.md](references/selection.md) for installation and source lookup. A gallery route is not necessarily a CLI ID. Use the actual published artifact or displayed public source; do not invent commands or exports.
3. Implement the requested behavior, adapting content, colors, typography, spacing, and sizing to the project. Include required styles and relative dependencies. Preserve working semantics, focus handling, and licenses.
4. Run relevant project checks and exercise the interaction on desktop and mobile. Check keyboard access, focus, overflow, rapid repeated input, and reduced motion. State which checks were observed and which remain unrun.

An integration request authorizes its necessary code and dependencies. Avoid unrelated upgrades and destructive overwrites, and never deploy or publish without a release request. If the reference is unavailable, use local evidence below and identify the gap instead of inventing what the page shows.

## Other requests

Natural language is enough. Existing `mova discover`, `mova design`, `mova add`, `mova review`, `mova polish`, and `mova verify` prompts still work as agent requests, not component CLI commands. Review reports findings; polish applies scoped fixes; verification reports observed behavior.

Load supporting material only when useful:

- [catalog.json](https://mova-ui.com/skills/mova-ui/catalog.json): online candidate metadata from the latest pinned public Library release (excludes source and gallery-only entries). GitHub installs (`npx skills add Undertone0809/mova-ui`) do not bundle `catalog.json`; for fully offline discovery without an installed `@mova-ui/react` package, download the complete archive at [mova-ui.com/skills/mova-ui.tar.gz](https://mova-ui.com/skills/mova-ui.tar.gz).
- [references/motion.md](references/motion.md) and optional [assets/motion.css](assets/motion.css): timing and motion defaults when the project needs them.
- [references/review.md](references/review.md) and [scripts/audit.mjs](scripts/audit.mjs): motion review and optional read-only static helper.
- [references/verification.md](references/verification.md): detailed interaction checks.

A complete installation includes these files and works offline with available local source. With only this file, fetch the needed reference from `https://mova-ui.com/skills/mova-ui/` when allowed; otherwise use the workflow above and report missing evidence. Finish with the integration location, checks run, and any remaining limitation.
