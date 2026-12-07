# Motion defaults, not a universal style

First read the project's motion vocabulary. Map by interaction purpose, not numerical proximity. A well-chosen existing token wins over Mova's optional defaults. Import `assets/motion.css` once only when introducing these tokens is authorized; never rewrite the whole application to satisfy a new scale.

## Semantic starting points

| Purpose | CSS token | Default | Typical adjustment |
| --- | --- | --- | --- |
| Direct press/hover feedback | `--mova-duration-feedback` | 140ms | Keep frequent actions quick; remove unnecessary travel. |
| Small disclosure entering | `--mova-duration-reveal` | 220ms | Adjust for size/distance, not for visual drama. |
| Small disclosure leaving | `--mova-duration-dismiss` | 160ms | Quieter dismissal; no added exit delay. |
| Moving between spatial states | `--mova-duration-spatial` | 320ms | Coordinate related surfaces; do not block navigation. |
| Per-item offset | `--mova-stagger-step` | 30ms | Bound the total wait; do not stagger an entire long list. |
| Maximum added stagger wait | `--mova-stagger-budget` | 180ms | `(visibleItems - 1) * step`, capped; unrelated to motion duration. |
| Responsive arrival | `--mova-ease-arrive` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Good default for short reveals. |
| Reversible state change | `--mova-ease-state` | `cubic-bezier(0.4, 0, 0.2, 1)` | Tabs or a switch can be symmetric. |
| Small/spatial travel | `--mova-distance-near`, `--mova-distance-spatial` | 4px, 12px | Travel should explain a relationship. |
| Small surface pre-scale | `--mova-scale-surface` | 0.985 | Settle to 1; do not shrink text unnecessarily. |
| Optional softening | `--mova-blur-soft` | 1px | Default to no blur on routine controls. Profile before adding it. |

These defaults are independently authored from Mova's existing timing ranges. They are not copies of another transition library's recipes.

## CSS and runtime adapters

CSS example, only for a project that has opted into the token sheet:

```css
.control {
  transition: opacity var(--mova-duration-feedback) var(--mova-ease-arrive);
}
@media (prefers-reduced-motion: reduce) {
  .control { transition: none; }
}
```

The token sheet alone does not implement reduced motion. Every integration needs its own reduced-motion behavior. Do not install global `* { animation-duration: 0.01ms }` overrides: state machines may rely on events, and loops may remain.

For Motion/Framer Motion, numeric `duration` and `delay` use seconds: 220ms is 0.22s. Use the project's existing numeric token adapter, or define an equivalent local named constant. Do not put `var(--mova-duration-reveal)` into a numeric duration field or read computed styles during server rendering. CSS bezier values become a four-number easing tuple when the runtime requires one. Keep the existing Motion import family; do not install a second package merely to change its name.

For Tailwind, reuse the project's existing theme mapping, or reference CSS variables only through syntax supported by that installed version. For CSS Modules, import the token sheet in the app entry, not repeatedly in each component.

## Polish rules

Small surfaces can leave faster than they arrive. A reversible selection or accordion does not automatically need asymmetric timing. Never infer open/close semantics just from component size.

Keep state changes interruptible. A new action must cancel or supersede a previous exit; cleanup must also work when reduced motion bypasses the animation. Prefer completion/cancellation signals over unsynchronized fixed timers. Always clean up on unmount.

Springs are optional, not mandatory defaults. Use the existing project's spring settings, keep routine controls from repeatedly bouncing, preserve velocity when interruption is supported, and inspect overshoot on real content. Do not mechanically convert CSS bezier timings into stiffness/damping.

Favor transform/opacity for ordinary movement. Height/width animation can be appropriate for an intrinsic disclosure but needs actual layout/performance checks. Avoid broad `transition: all`, persistent speculative `will-change`, large blur regions, and pointer-driven rerenders without evidence they are needed.

Reduced-motion mode removes nonessential travel, scale, blur and loops, preserves feedback and state, and never depends on a transition-end event that will not fire. A deliberate no-motion result is valid.
