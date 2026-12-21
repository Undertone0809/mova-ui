# Hairline UI component collection provenance

All 33 components under `source-registry/ui/hairline/` and their shared token/keyframe stylesheet `source-registry/ui/hairline/hairline-tokens.css` are adapted from the free, open-source MIT component library of [Hairline UI](https://hairlineui.com/ui).

## License verification

Verified on 2026-12-21 from [Hairline UI License (Section 6: The free components (MIT))](https://hairlineui.com/license):

> The components in the component library and the free blocks, including everything served from our public shadcn registry at `hairlineui.com/r`, are open source under the MIT License. It covers them only: the templates stay under the license above, and premium blocks under section 7.

```text
MIT License

Copyright (c) 2026 Hairline UI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

No Hairline UI templates or All-Access Pro blocks are included in Mova Library.

## Adapted components (33)

`folder`, `spend-flow`, `dither-veil`, `threshold-line`, `compare-bars`, `share-bar`, `tick-tape`, `pace`, `dot-meter`, `tour-line`, `streak-chain`, `time-overlap`, `lasso`, `merge-button`, `afterglow`, `pillar-chart`, `sand-away`, `input`, `date-picker`, `time-picker`, `badge`, `progress`, `empty-state`, `workflow-canvas`, `week-calendar`, `json-inspector`, `split-pane`, `doc-comments`, `auth-card`, `job-queue`, `live-cursors`, `quorum-track`, `agent-composer`.

Internal MIT primitives bundled per file for single-file Mova CLI portability: `number-roll`, `text-morph`, `status-button`, `wheel-picker`, `code-input`, `model-picker`.

## Mova UI adaptations

- Bundled internal relative helper imports into self-contained single-file `.tsx` modules for offline `npx @mova-ui/react add <id>` delivery.
- Added scoped `.mova-hl-theme` light/dark token parity and `hairline-tokens.css` keyframes.
- Propagated theme tokens and `data-theme` attributes into portaled popovers (`date-picker`, `time-picker`, `tour-line`) so light/dark preview stages stay visually consistent.
