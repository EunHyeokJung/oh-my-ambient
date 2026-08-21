<p align="center">
  <img src="public/app-icon.png" width="144" height="144" alt="Oh My Ambient app icon" />
</p>

# Oh My Ambient

[![CI](https://github.com/EunHyeokJung/oh-my-ambient/actions/workflows/ci.yml/badge.svg)](https://github.com/EunHyeokJung/oh-my-ambient/actions/workflows/ci.yml)

Oh My Ambient is a customizable, local-first ambient dashboard for macOS. It combines a React interface with a native Swift collector and an AppKit + WKWebView desktop shell—without requiring Chrome, Plash, or an embedded music website.

> The project is source-first and currently does not provide a notarized binary release. Build the app locally after reviewing the code and installation script.

## Features

- Analog and digital clocks, date, weather, stocks, world clocks, photo, and timer widgets
- CPU, RAM, GPU, battery, temperature, network, storage, and Bluetooth device metrics
- macOS Now Playing metadata and media controls, optimized for YouTube Music
- Drag, resize, pin, automatic arrangement, responsive layouts, and per-widget settings
- English and Korean interfaces with first-run onboarding
- Gradient, solid-color, and custom backgrounds
- Local persistence for layouts and settings; photos stay in IndexedDB on the Mac
- Automatic sampling slowdown when the dashboard is not active

## Requirements

- macOS 13 or later
- Node.js 22.13 or later and npm
- Xcode Command Line Tools (`xcode-select --install`)

The native metrics collector is macOS-only. The web build can render elsewhere, but hardware metrics and macOS app integration will be unavailable.

## Build and install

```sh
npm ci
npm run check
npm run install:app
```

`npm run install:app` builds the React UI and Swift collector, installs `Oh My Ambient.app` in `/Applications`, and recreates a Finder Alias named `Oh My Ambient` on the Desktop. It replaces an existing app at that path, so review [`scripts/build-shortcut.sh`](scripts/build-shortcut.sh) before running it.

The local build is ad-hoc signed for personal use. It is not notarized for redistribution.

To build individual parts without installing the app:

```sh
npm run build:local   # React SPA → local-dist/
npm run build:agent   # Swift collector → build/
npm test              # web build, rendered HTML checks, and logic tests
```

## Usage

Open `/Applications/Oh My Ambient.app` or its Desktop Alias. The app starts a loopback-only collector and displays the dashboard in its own macOS window. Control+Command+F toggles full screen, and Command+Q closes the app and collector.

Move the pointer to reveal the top controls. Choose **Edit Widgets**, hold a widget for one second, or drag it to enter edit mode. Right-click a widget to edit its content, independent style, theme, or removal options. Double-clicking a widget opens its corresponding macOS app or System Settings pane when available.

## Architecture

| Area | Responsibility |
|---|---|
| `components/`, `app/`, `local/` | React dashboard, widget behavior, local and web entry points |
| `native/DesktopDashboardAgent/` | System metrics, Now Playing, local HTTP API, and static SPA serving |
| `native/DesktopDashboardLauncher/` | AppKit window, WKWebView, and collector lifecycle |
| `scripts/` | Swift build, app bundle creation, and local installation |
| `tests/` | Layout, persistence, interaction, and rendered HTML regression checks |

The local server binds only to `127.0.0.1:49231`. It validates the loopback authority and browser origin before routing requests, and React reaches native functionality through allow-listed local API routes rather than executing system commands directly.

## Privacy and network access

System metrics, connected-device information, photos, music state, and dashboard settings remain on the Mac. The app makes these external requests only for features that need them:

- Open-Meteo for Seoul weather
- Yahoo Finance chart API for allow-listed stock symbols, cached for five minutes
- Apple iTunes Search for fallback album artwork, using the current track title, artist, and album

No account tokens or secrets are stored in the repository or browser storage. See [SECURITY.md](SECURITY.md) for vulnerability reporting.

## Development

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build:local
npm run build:agent
npm run build:launcher
```

Generated directories such as `build/`, `local-dist/`, `dist/`, `.next/`, and `.vinext/` must not be committed. Changes that affect saved widget settings should preserve existing local data or include a migration.

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, [DESIGN.md](DESIGN.md) for interface guidelines, and [ROADMAP.md](ROADMAP.md) for deferred work.

## License

Oh My Ambient is available under the [MIT License](LICENSE). Parts of the native metric collection are derived from the MIT-licensed [Stats](https://github.com/exelban/stats) project; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
