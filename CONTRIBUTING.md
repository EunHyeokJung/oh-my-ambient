# Contributing

Thanks for helping improve Oh My Ambient. Bug reports, focused feature proposals, documentation fixes, and pull requests are welcome.

## Before you start

- Search existing issues before opening a duplicate.
- Discuss large features or changes to data collection before implementing them.
- Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).
- Follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Local setup

Requirements are macOS 13+, Node.js 22.13+, npm, and Xcode Command Line Tools.

```sh
npm ci
npx playwright install webkit
npm run check
npm run test:ui
npm run build:app
npm run test:package
```

The bundle in `build/` can be opened directly. Quit any existing copy first. Local builds use the same data and loopback port as an installed app. Only run `npm run install:app` to replace a copy in `/Applications`. There is no Desktop shortcut step.

## Project boundaries

- Keep the local server bound to loopback interfaces only.
- Keep system metrics and user data on the Mac unless a feature explicitly requires an external provider.
- Validate local API methods, values, ranges, and allow lists. Prevent path traversal for static files.
- Do not store credentials in source, logs, `localStorage`, or IndexedDB. Native secrets belong in macOS Keychain.
- Preserve existing widget layouts and settings when changing persistence formats.
- Avoid unnecessary polling, rendering, or external requests.
- Keep hardware and macOS access in `native/DesktopDashboardAgent`; React should use the local API boundary.

## UI changes

Follow [DESIGN.md](DESIGN.md). Check every supported widget size and the `wide`, `compact`, and `mobile` layouts. Widgets must not introduce internal page scrolling, circular gauges must remain circular, and controls need keyboard and VoiceOver names. Do not add decorative uppercase eyebrow labels or fake status indicators.

When adding a widget, review at least:

- `components/widgetLayout.ts`
- `components/Dashboard.tsx`
- `components/Onboarding.tsx` and `components/creatorPreset.ts`
- `components/localization.ts`
- `components/WidgetPicker.tsx` and `app/widget-sizes.css`
- `app/globals.css`
- relevant tests in `tests/`

## Pull requests

Keep changes focused and explain user-visible behavior, privacy/network implications, and migration requirements. Run the checks above before submitting. For a second rendering engine, run `UI_ENGINE=chromium UI_CHANNEL=chrome npm run test:ui` on a Mac with Chrome installed.

Do not commit generated build products, local settings, screenshots containing private data, tokens, signing identities, or certificates.
