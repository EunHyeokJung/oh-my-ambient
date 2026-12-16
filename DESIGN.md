# Design guidelines

Oh My Ambient should feel native to a dark macOS desktop: calm, legible, compact, and useful from a distance.

## Principles

- Keep the dashboard visually quiet. Information hierarchy should come from size, spacing, and contrast rather than decorative labels.
- Use macOS-like graphite, glass, and restrained accent treatments. Background themes may change color, but text contrast must remain readable.
- Do not add uppercase eyebrow, overline, or kicker labels that repeat a nearby heading.
- Show status dots and labels only for real, changing states that users need to understand.
- Use the existing Phosphor icon family or purpose-built SVG for specialized device glyphs. Do not use emoji as interface icons.
- Preserve visible keyboard focus, accessible names, reduced-motion behavior, and non-color status cues.

## Widgets

- Treat every supported size as a complete product state.
- Keep circular gauges at a 1:1 aspect ratio.
- Do not add internal page scrolling to a widget.
- Keep primary readings and playback actions visible in crowded layouts. Use the temporary expand control to expose details without changing a saved size.
- Verify `wide`, `compact`, and `mobile` canvas layouts after changing widget dimensions or density.

## Motion

Motion should explain a state change or direct manipulation. Prefer short opacity and transform transitions, disable decorative motion under `prefers-reduced-motion`, and avoid layout-shifting hover effects.

## Source of truth

Shared visual rules live in `app/globals.css`. Widget-specific container queries live in `app/widget-sizes.css`. Use `npm run test:ui` to check all 17 widget types, clock and timer styles, both interface languages and 27 frame sizes. Inspect the small, tall and wide cases with real text as well. Component structure and accessibility semantics live in `components/`. Update both the implementation and relevant regression tests when changing established behavior.
