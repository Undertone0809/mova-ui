# Install or adapt the component that matches the slot

## Read the page, shortlist, and project

For a supplied component URL, inspect its actual preview, setup, source, usage, and dependencies. Match its behavior to the target UI before changing code. A screenshot communicates appearance, not props, keyboard semantics, or installability.

For whole-app polish or open-ended component discovery, read `references/shortlist.json` first. It maps 12 high-leverage UI slots (sidebar, menu/popover, tabs, select, switch/checkbox, submit button, dialog/sheet, loader, accordion, tooltip, search input, theme) to vetted default Mova IDs, integration modes, and Track A/B restraint rules—avoiding blind searches across 500+ entries.

Read the project's package version, available components, styles, and state ownership. Reuse existing infrastructure where appropriate.

## Direct install vs. motion adaptation onto existing primitives

Mova's motion snippets do not by themselves provide complete dialog, menu, listbox, combobox, or tooltip ARIA/keyboard/Portal semantics. Choose the right integration mode:

- **Direct install (`direct-install`)**: Best for self-contained visual/feedback widgets (`fluid-skeleton`, `ios-spinner`, `theme-wave-transition`, `theme-toggle`) or greenfield components without an existing primitive wrapper.
- **Adapt onto existing primitive (`adapted-onto-primitive` / `motion-adaptation-only`)**: Default for ~80% of Track A console controls when the project already uses Base UI, Radix, shadcn, Headless UI, or native form elements. Keep the existing component's keyboard navigation, focus trap/return, Portal mounting, and form state, and graft Mova's motion physics, shared `layoutId` indicator, or timing curve onto it.

## Choose the source path

**CLI component:** The installed `@mova-ui/react/registry/manifest.json` identifies the release and its installable `components` IDs. The skill's `catalog.json` provides offline search hints, exports, dependencies, and license metadata when supplied by the pinned release; it contains no implementation source. Omitted license metadata stays absent and does not establish usage terms. Compare versions before using it with another release. Tags are inferred search hints, not verified behavior.

Use an available local CLI for read-only discovery. For an authorized installation, resolve a published version from the installed artifact or the reference's setup information, then use that exact version:

```sh
npx @mova-ui/react@<verified-version> list
npx @mova-ui/react@<verified-version> add <verified-id>
```

Replace placeholders with verified values. Inspect CLI output and installed files for the resulting imports, styles, and dependencies. Do not assume a CLI component is also a root package export. If the version or ID is unavailable, report the mismatch; do not silently substitute `latest`, another component, or an upgrade.

**Public source component:** Some gallery previews use Library catalog modules or site-only demos and have no matching CLI entry. Follow the page's documented import/setup path or integrate its displayed public source and required dependencies. In an installed Library artifact, `catalogModules` contains explicit module paths and source; these records are not CLI IDs. Preserve relative imports and CSS. Never manufacture an `add` command from a page slug.

**Pro component:** Use only source obtained through the user's authorized account access. Public catalog metadata does not grant source access. If access is unavailable, explain the limitation without attempting to bypass it.

## Offline and incomplete references

Use `references/shortlist.json`, the installed Library manifest/source, and bundled `catalog.json` when the website is unavailable. If only a screenshot or metadata is available, implement the requested behavior in the current stack and describe it as an adaptation rather than claiming it is the original component. Do not claim a page, installation, or interaction was verified without observing it.

For discovery, give a short recommendation and relevant alternatives; do not require a comparison report for a direct integration request.
