# Mova UI

**Motion craft for React, built for humans and coding agents.**

220+ interactive React motion components, AI-native UI primitives, and a motion skill for Claude Code, Cursor, and Codex. Preview live, tune by hand, or hand a component link to your coding agent so AI-built UI stops feeling stiff.

<p>
  <a href="https://mova-ui.com">
    <img src="https://raw.githubusercontent.com/Undertone0809/mova-ui/main/docs/readme-hero.gif" alt="Mova UI live interactive React motion components preview" width="100%" />
  </a>
</p>

**[Live Playground (`mova-ui.com`)](https://mova-ui.com)** · **[Browse 220+ Components](https://mova-ui.com/components/all)** · **[Agent Motion Skill](https://mova-ui.com/skills)** · **[Free Browser Tools](https://mova-ui.com/tools)** · **[Discover 106 References](https://mova-ui.com/discover)** · **[npm (`@mova-ui/react`)](https://www.npmjs.com/package/@mova-ui/react)**

---

## Quick Start

Requires Node.js 20+ and React / React DOM 18.2+ or 19.

### 1. Give Your Coding Agent the Mova Motion Skill (Claude Code, Cursor & Codex)

```bash
npx skills add Undertone0809/mova-ui
```

Then ask your agent in plain language with any component link or interaction goal:

```text
Use the Mova skill to integrate https://mova-ui.com/components/animations/theme-reveal-transition and match our app's styling.
```

The bundled [`skills/mova-ui/SKILL.md`](skills/mova-ui/SKILL.md) equips coding agents with component discovery, spring and timing guidance, reduced-motion checks, and source-level integration instead of improvising brittle keyframes. See **[mova-ui.com/skills](https://mova-ui.com/skills)** for offline bundles and review prompts.

### 2. Copy Editable Component Source with the CLI

Run from a project directory containing `package.json`:

```bash
npx @mova-ui/react add theme-reveal-transition
npx @mova-ui/react add liquid-glass-sheet
npx @mova-ui/react list
```

The CLI writes editable TSX source and `styles.css` into `src/components/mova` by default (customize with `--dir <path>`) and installs missing dependencies with npm, pnpm, yarn, or bun. Import the copied stylesheet once. Pass `--skip-install` for offline copying from a local cache, or `--overwrite` to replace an existing file.

### 3. Or Install as an npm Package

```bash
npm install @mova-ui/react
```

Import `@mova-ui/react/styles.css` once at your app entry point:

```tsx
import { ThemeRevealTransition } from '@mova-ui/react';
import '@mova-ui/react/styles.css';

export function ThemeRevealDemo() {
  return <ThemeRevealTransition />;
}
```

In frameworks with React Server Components (such as Next.js App Router), render interactive components inside a `'use client'` boundary.

---

## What's Inside

- **Tactile motion & optical surfaces**: Native View Transitions dark-mode reveals, SVG RGB chromatic dispersion Liquid Glass (with an interactive online generator), spring-driven gesture cards, micro-interaction controls, and 3D spatial galleries.
- **Built for AI coding workflows**: Install `skills/mova-ui/SKILL.md` once so Claude Code, Cursor, or Codex can read live Mova references, select real motion primitives, adapt them to your design tokens, and check keyboard and reduced-motion behavior.
- **AI-native interface primitives**: Ready-to-adapt components for agent products, including Prompt Bar, Tool Call lifecycle rows, Context Meter, Approval Card, Sources stack, and Kanban Issue Board.
- **Curated Discover references**: Browse 106 real interface interactions with videos and creator credits at **[mova-ui.com/discover](https://mova-ui.com/discover)** to study timing and detail before implementing.

## Free Browser Tools (Zero Sign-In)

| Tool | What It Generates | Live Tool |
| --- | --- | --- |
| **Liquid Glass Generator** | Real SVG RGB edge refraction and Tailwind/React export | [Open Tool](https://mova-ui.com/tools/liquid-glass) |
| **Dark Mode View Transition Generator** | Native `document.startViewTransition()` geometric reveals and frosted wave sweeps | [Open Tool](https://mova-ui.com/tools/view-transitions) |
| **Image & Canvas Dither Generator** | Local Bayer 4×4 / 8×8 and Floyd-Steinberg Canvas dithering (PNG + React export) | [Open Tool](https://mova-ui.com/tools/dither-generator) |

Explore all free local browser tools at **[mova-ui.com/tools](https://mova-ui.com/tools)**.

## Flagship Components

| Component | Category | Live Preview | Add Source CLI |
| --- | --- | --- | --- |
| **Theme Reveal Transition** | View Transitions | [Live Demo](https://mova-ui.com/components/animations/theme-reveal-transition) | `npx @mova-ui/react add theme-reveal-transition` |
| **Liquid Glass Sheet** | Optical Surfaces | [Live Demo](https://mova-ui.com/components/buttons/liquid-glass-sheet) | `npx @mova-ui/react add liquid-glass-sheet` |
| **Mono Charts** | Data Visualization | [Live Demo](https://mova-ui.com/components/mono-charts) | `npx @mova-ui/react add compare-bars` |
| **Dynamic Menu** | Micro-interactions | [Live Demo](https://mova-ui.com/components/buttons/dynamic-menu) | `npx @mova-ui/react add dynamic-menu` |
| **Dither Veil** | Optical & Canvas | [Live Demo](https://mova-ui.com/components/animations/dither-veil) | `npx @mova-ui/react add dither-veil` |
| **Workflow Canvas** | AI Agents UI | [Live Demo](https://mova-ui.com/components/ai-agents/workflow-canvas) | `npx @mova-ui/react add workflow-canvas` |
| **AI Prompt Bar** | AI Agents UI | [Live Demo](https://mova-ui.com/components/ai-agents/ai-prompt-bar) | `npx @mova-ui/react add ai-prompt-bar` |
| **Spatial Music Gallery** | 3D & Interactive | [Live Demo](https://mova-ui.com/components/3d/spatial-music-gallery) | `npx @mova-ui/react add spatial-music-gallery` |

Explore the full interactive catalog at **[mova-ui.com/components/all](https://mova-ui.com/components/all)**.

## Interactive Blocks

Four self-contained interactive demos (`CalendarBlock`, `CanvasBlock`, `CameraBlock`, and `WrappedBlock`) are exported from `@mova-ui/react/blocks` with local data and bundled assets:

```tsx
import { CalendarBlock, CanvasBlock, CameraBlock, WrappedBlock } from '@mova-ui/react/blocks';
import '@mova-ui/react/blocks/styles.css';

export function CalendarDemo() {
  return <CalendarBlock />;
}
```

For full source copying of Blocks (files and bundled assets), import `@mova-ui/react/blocks/sources.json`.

## Compatibility & Ownership

- **Works in any React styling setup**: Compiled component styles (`@mova-ui/react/styles.css`) ship without a global reset (Tailwind Preflight omitted), so components work cleanly in Tailwind v3/v4, CSS Modules, or plain CSS projects.
- **Local editable source**: Copied components live inside your repo and bundle source inside the npm package (supports `--skip-install` for offline copying). When redistributing copied component source, retain the MIT notice from [`LICENSE`](LICENSE) and any per-file notices in [`docs/provenance/`](docs/provenance/).

## Documentation & Guides

- [Interactive Playground & Docs](https://mova-ui.com)
- [Mova UI vs React Bits, Magic UI, Aceternity & Motion Primitives](https://mova-ui.com/compare/react-animation-libraries)
- [Infinite Collections API (`InfiniteMenu`, `InfiniteCardGrid`)](docs/infinite-collections.md)
- [Spatial Music Gallery API](docs/spatial-music-gallery.md)
- [Component Design Contract](docs/design.md)
- [Contributing Guide](CONTRIBUTING.md)

## Contributing

Contributions, bug fixes, and new motion primitives are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, build commands (`npm run verify`), and source provenance notes (`docs/provenance/`).

## References

- [Magic UI](https://magicui.design/components/blur-fade)
- [Amicro](https://github.com/Subhan-code/Amicro--Micro-transitions-)

## License

[MIT](LICENSE) © 2026 Zeeland (Mova UI). External packages and third-party references retain their own licenses and attributions; see [`docs/provenance/`](docs/provenance/).
