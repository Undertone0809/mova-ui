---
name: mova-ui
description: Build, integrate, and audit Mova UI components and micro-interactions. Use for single component URLs or visual references, whole-app UI polish across visual hierarchy and small interactive controls (sidebar, menus, tabs, selects, toggles, accordions, dialogs, loaders, tooltips, theme), React integration, Mova contributions, and read-only reviews.
license: MIT; see LICENSE
metadata:
  version: "3.0.0"
---

# Mova UI

Elevate components or full apps with cohesive visual craft and restrained, physics-accurate motion. Strict priority order:

**Do no harm > Preserve and elevate overall visual craft > Add restrained motion.**

Motion never justifies visual regressions, broken contrast, clipped layouts, or replacing the project's styling system. Keep audits strictly read-only.

## Modes

- **Single component**: Upgrade only the named target; touch zero unrelated files. Keep pill-tabs compact (`inline-flex w-fit`, never full-width empty tracks), keep `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard nav, and when host cards are out of scope (light-only), avoid `dark:text-*` that hurts contrast on untouched light surfaces.
- **Whole-app polish**: Run the loop below across visual craft and interactive controls together.
- **Read-only audit**: Run `scripts/audit.mjs` and report findings with zero edits or installs.
- **Library contribution**: Follow repo rules with reusable source, registration, and preview.

## Whole-app polish loop

1. **Extend the native stack first**: Read `package.json` and existing components (Tailwind version, `lucide-react`, `framer-motion`/`motion/react`, dark-mode hook).
   - Style Tailwind apps with utilities (`dark:*`) and `lucide-react` icons; use `layoutId` for shared indicators and `AnimatePresence` for disclosures/menus/modals.
   - **Never build a parallel custom CSS class system** (if custom CSS exceeds ~20 lines in a Tailwind app, refactor into Tailwind + the motion runtime).
2. **Inventory controls**: Run `node <installed-skill>/scripts/audit.mjs <project-path>` (`coverage.filesRead > 0`) and read [references/shortlist.json](references/shortlist.json).
3. **Elevate craft & raw controls together**:
   - **Cohesive visual craft**: Crisp spacing, clear hierarchy, hairline borders, `lucide-react` icons, and **one consistent accent color** across active nav/tabs, switches, and primary CTAs. Toggle theme labels accurately (`Dark mode` in light, `Light mode` in dark) and add concise inline confirmation copy after form submits.
   - **Upgrade raw browser chrome**: Replace unstyled `<select>`, `<input type="checkbox">`, `<details>`, bare `Loading...`, unportaled `fixed` overlays, static active swaps, and instant `classList.toggle('dark')`.
   - **Track A (console / workspace)**: Calm, high-clarity SaaS craft. Preserve keyboard, form, and Portal semantics. Never add full-page stagger, table-row bounce, glow/magnetic/gooey gimmicks, or optimistic UI on destructive, billing, or publish actions.
   - **Track B (landing / marketing)**: Expressive Hero CTA (explicit `150–250ms` durations), tabs, disclosures, and theme transitions; keep email/form inputs clean.
   - **Non-React (Vue / Svelte / vanilla)**: Zero React or `framer-motion`. Upgrade incrementally, keep tab buttons `position: relative; z-index: 1` above `z-index: 0` sliding indicators, add `html.dark` tokens (`:global(html.dark)` in scoped Vue CSS), and ensure disclosures start closed (`aria-expanded="false"`, height `0`), expand visibly (`opacity: 1`), and collapse cleanly. See [references/motion.md](references/motion.md).
4. **Six engineering redlines (zero exceptions)**:
   1. **Tailwind v4 cascade**: Never write unlayered bare element selectors (`button`, `a`, `input`, `select`)—they override `@layer utilities` (`text-white`, `bg-red-600`). Wrap base styles in `@layer base`.
   2. **Measured indicators**: Drive sliding indicators with `layoutId` or live DOM measurement (`ResizeObserver`/`offsetLeft`/`offsetWidth`, anchored `left: 0`)—never hand-calculate `index * fixedHeight`.
   3. **Layer & hover safety**: Keep indicators behind text (`z-0` vs `z-10`), apply hover washes only to inactive items, and ensure `:hover` on primary/busy/submitted buttons never drops contrast.
   4. **Zero idle ghost placeholders**: Render spinners/checkmarks only while busy/saved so idle button labels stay optically centered.
   5. **Responsive shell**: Never collapse nav into iconless letter rails (`O/D/U/S`). With responsive `Sidebar` (`w-full md:w-60`), set parent `App.tsx` to `flex-col md:flex-row`; use `flex-wrap` on toolbars and `overflow-x-auto` on tables.
   6. **Contrast, copy & clean transitions**: Keep `>=4.5:1` WCAG AA contrast in light/dark/post-submit hover (including solid-red danger CTAs), never write raw HTML entities (`&amp;`, `&lt;`, `&gt;`) inside JSX/JS strings, remove `transition: all` / `transition-all`, and keep trap/untouched components intact.
5. **Cover hidden states & summarize**: Upgrade shared `components/ui/*` primitives, menus, modals, tooltips, and busy states, then summarize upgraded and kept controls.

## Verify

Run available type/build/test checks. Check `1280px`/`390px`, light/dark/post-submit hover contrast, indicator alignment, 5x rapid click convergence, Tab `ArrowLeft`/`ArrowRight`, Escape + focus return, opened dialog/menu copy (zero `&amp;` entities), disclosure open/close round-trip, and `prefers-reduced-motion: reduce` (`motion-reduce:transition-none` + `useReducedMotion`/`MotionConfig`). **If no local dev server or browser runtime exists in the workspace, mark live browser verification `unverified` and finish promptly.**

## Supporting files (load on demand)

- [references/shortlist.json](references/shortlist.json), [references/selection.md](references/selection.md), [references/motion.md](references/motion.md), [references/review.md](references/review.md), [references/verification.md](references/verification.md), [scripts/audit.mjs](scripts/audit.mjs).
