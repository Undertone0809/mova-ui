# Install the component that matches the reference

## Read the page and project

For a supplied component URL, inspect its actual preview, setup, source, usage, and dependencies. Match its behavior to the target UI before changing code. A screenshot communicates appearance, not props, keyboard semantics, or installability.

Read the project's package version, available components, styles, and state ownership. Reuse existing infrastructure where appropriate. Mova's motion snippets do not by themselves provide complete dialog, menu, or tooltip semantics.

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

Use the installed Library manifest/source and bundled catalog when the website is unavailable. If only a screenshot or metadata is available, you may implement the requested behavior in the current stack, but describe it as an adaptation rather than claiming it is the original component. Do not claim a page, installation, or interaction was verified without observing it.

For discovery, give a short recommendation and relevant alternatives; do not require a comparison report for a direct integration request.
