# Mova UI

**220+ open-source animated React components with zero Tailwind config, an offline source CLI, and a coding-agent motion skill.**

<p>
  <a href="https://mova-ui.com">
    <img src="https://raw.githubusercontent.com/Undertone0809/mova-ui/main/docs/social-preview.png" alt="Mova UI — 220+ Animated React Components preview" width="100%" />
  </a>
</p>

**[Live Previews (`mova-ui.com`)](https://mova-ui.com)** · **[Browse All Components](https://mova-ui.com/components)** · **[AI Agent Skill](https://mova-ui.com/skills)** · **[npm (`@mova-ui/react`)](https://www.npmjs.com/package/@mova-ui/react)** · **[MIT License](LICENSE)**

---

## Why Mova UI

- **220+ animated React components + 4 interactive Blocks** — View Transitions theme toggles, liquid glass surfaces, 3D spatial galleries, gesture cards, text animations, mono charts, and AI agent UI primitives.
- **Zero Tailwind config required** — ships compiled component styles (`@mova-ui/react/styles.css`) without a global reset, so components work in Tailwind v3/v4 and non-Tailwind React apps alike.
- **Offline source-copy CLI** — copy editable component source straight into your codebase with `npx @mova-ui/react add <component>` (bundles component sources with the package; works offline with `--skip-install`).
- **Built for AI coding agents** — includes a dedicated motion skill ([`skills/mova-ui/SKILL.md`](skills/mova-ui/SKILL.md)) for Claude Code, Cursor, and Codex so agents pick real motion primitives and timing tokens instead of inventing brittle CSS.

## Featured Components

| Component | Category | Live Preview | Copy Source CLI |
| --- | --- | --- | --- |
| **Theme Reveal Transition** | View Transitions | [Live Demo](https://mova-ui.com/components/animations/theme-reveal-transition) | `npx @mova-ui/react add theme-reveal-transition` |
| **Theme Wave Transition** | View Transitions | [Live Demo](https://mova-ui.com/components/animations/theme-wave-transition) | `npx @mova-ui/react add theme-wave-transition` |
| **Liquid Glass Sheet** | Buttons & Surfaces | [Live Demo](https://mova-ui.com/components/buttons/liquid-glass-sheet) | `npx @mova-ui/react add liquid-glass-sheet` |
| **Spatial Music Gallery** | 3D & Interactive | [Live Demo](https://mova-ui.com/components/3d/spatial-music-gallery) | `npx @mova-ui/react add spatial-music-gallery` |
| **Calendar Day Card** | Cards | [Live Demo](https://mova-ui.com/components/cards/calendar-day-card) | `npx @mova-ui/react add calendar-day-card` |
| **Gesture Range Slider** | Micro-interactions | [Live Demo](https://mova-ui.com/components/buttons/gesture-range-slider) | `npx @mova-ui/react add gesture-range-slider` |
| **AI Prompt Bar** | AI Agents UI | [Live Demo](https://mova-ui.com/components/ai-agents/ai-prompt-bar) | `npx @mova-ui/react add ai-prompt-bar` |

Explore the full interactive catalog at **[mova-ui.com/components](https://mova-ui.com/components)**.

## Quick Start

Requires Node.js 20+ and React / React DOM 18.2+ or 19.

### 1. Copy Editable Source with the Offline CLI

Run from a project directory containing `package.json`:

```bash
npx @mova-ui/react add glow-button
npx @mova-ui/react add theme-reveal-transition
npx @mova-ui/react list
```

The CLI writes the component source and `styles.css` into `src/components/mova` by default (customize with `--dir <path>`) and installs missing dependencies using your project's npm, pnpm, yarn, or bun. Import the copied stylesheet once. Pass `--skip-install` for offline copying, or `--overwrite` to replace an existing file. When redistributing copied component source, retain the MIT copyright and permission notice from [`LICENSE`](LICENSE) (and any per-file notices noted in [`docs/provenance/`](docs/provenance/)).

### 2. Or Install as an npm Package

```bash
npm install @mova-ui/react
```

Import `@mova-ui/react/styles.css` once at your app entry point — no Tailwind configuration needed:

```tsx
import { FadeIn, GlowButton } from '@mova-ui/react';
import '@mova-ui/react/styles.css';

export function Welcome() {
  return (
    <FadeIn>
      <GlowButton onClick={() => console.log('Hello!')}>
        Try Mova
      </GlowButton>
    </FadeIn>
  );
}
```

In frameworks with React Server Components (such as Next.js App Router), render interactive components inside a `'use client'` boundary.

### 3. Add the Motion Skill for Claude Code, Cursor & Codex

Install the bundled [`skills/mova-ui/SKILL.md`](skills/mova-ui/SKILL.md) directly from this repository:

```bash
npx skills add Undertone0809/mova-ui
```

More setup details and motion checklists are available at **[mova-ui.com/skills](https://mova-ui.com/skills)**.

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

## Documentation & Guides

- [Interactive Playground & Docs](https://mova-ui.com)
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
