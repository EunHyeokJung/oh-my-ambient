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
- Keep essential values visible at smaller sizes; reduce typography and spacing before hiding requested detail.
- Verify `wide`, `compact`, and `mobile` canvas layouts after changing widget dimensions or density.

## Motion

Motion should explain a state change or direct manipulation. Prefer short opacity and transform transitions, disable decorative motion under `prefers-reduced-motion`, and avoid layout-shifting hover effects.

## Source of truth

Reusable visual rules live in `app/globals.css`. Component structure and accessibility semantics live in `components/`. Update both the implementation and relevant regression tests when changing established behavior.
