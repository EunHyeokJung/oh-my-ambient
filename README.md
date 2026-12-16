<h1 align="center">
  <img src="media/cover.webp" width="100%" alt="Oh My Ambient — A customizable dashboard for macOS">
</h1>

<p align="center">
  <a href="#get-started"><strong>Setup</strong></a> &nbsp;·&nbsp;
  <a href="#widgets">Widgets</a> &nbsp;·&nbsp;
  <a href="#controls">Controls</a> &nbsp;·&nbsp;
  <a href="#privacy">Privacy</a>
</p>

**Oh My Ambient** puts a focus timer, music controls and Mac activity on one screen. Arrange any of 17 widgets in a window or full screen. The toolbar fades away after two seconds of inactivity.

![A ten-widget dashboard with an analog clock, Seoul forecast, Bluetooth batteries, date, stock chart, music controls, CPU, GPU, memory and Pomodoro timer](media/dashboard.webp)

<p align="center"><sub>Default layout with sample data</sub></p>

## Get started

Build on **macOS 13 or later** with Xcode Command Line Tools, Node.js 22.13 or later, and npm. Quit any running copy of Oh My Ambient before opening a different build.

```sh
git clone https://github.com/EunHyeokJung/oh-my-ambient.git
cd oh-my-ambient
npm ci
npm run build:app
open "build/Oh My Ambient.app"
```

On first launch, choose **English** or **Korean**, then pick a background. Keep the ten default widgets for the layout above or choose your own set. Select **Open dashboard** to finish.

<details>
<summary><strong>Install in Applications or replace an existing copy</strong></summary>

Quit the app, then run this command from the repository root.

```sh
npm run install:app
```

The [installer](scripts/copy-app.sh) rebuilds the app, verifies its signature and bundle identity, and replaces the matching copy in `/Applications`. It leaves Desktop items untouched. All copies share local settings and a single port. Opening a second copy brings the running one forward.

The build uses ad hoc signing and targets the current Mac’s architecture. No notarized download is available.

</details>

## Widgets

[![Six styles shown side by side — California, Flip Board, Bauhaus, Terminal, Orbit and a Chronograph timer](media/styles.webp)](media/all-styles.webp)

[Browse all 20 clock faces and 8 timer styles](media/all-styles.webp) · Right-click a clock or timer to preview a different style.

| Collection | Widgets |
| --- | --- |
| Time & focus | Analog clock, digital clock, world clock, date, timer with stopwatch and Pomodoro modes |
| At the desk | Music, photo, Seoul weather, stocks |
| Mac | CPU, GPU, memory, battery, temperature, network, storage, Bluetooth devices |

Wide, compact and narrow windows each remember their own layout. Pin a widget to keep it in place. To see more detail without resizing a small widget, hover over it and select **Expand**. Press <kbd>Esc</kbd> to return to the saved layout.

## Controls

Choose **Edit widgets**, drag a widget, or hold it for one second to start editing. Press <kbd>Esc</kbd> during a drag to cancel it.

| Action | Pointer | Keyboard |
| --- | --- | --- |
| Move a widget | Drag the widget | Arrow keys |
| Resize a widget | Drag the bottom-right handle | <kbd>Shift</kbd> + arrow keys |
| Open the widget menu | Right-click | <kbd>Shift</kbd> + <kbd>F10</kbd> |
| Undo a layout edit | Select **Undo** | <kbd>⌘</kbd> + <kbd>Z</kbd> |

Focus a widget in edit mode to move or resize it with the keyboard. Each layout keeps up to 20 undo steps.

- **Open a Mac app** by double-clicking a supported widget. For example, double-click CPU to open Activity Monitor.
- **Toggle full screen** with <kbd>⌃</kbd> + <kbd>⌘</kbd> + <kbd>F</kbd>. Quit with <kbd>⌘</kbd> + <kbd>Q</kbd>.

## Privacy

Layouts, settings, timers, photos and hardware readings stay on the Mac. Three features can make external requests.

| Feature | What leaves the Mac |
| --- | --- |
| Weather | Fixed Seoul coordinates go to [Open-Meteo](https://open-meteo.com/). Forecasts are cached for 15 minutes. |
| Stocks | The selected symbol goes to [Yahoo Finance](https://finance.yahoo.com/). Quotes are cached for five minutes. |
| Album art | **Off by default.** If enabled and artwork is missing, the app sends the title, artist and album to Apple’s iTunes Search service and downloads the matching image. |

<details>
<summary>Enable or disable album art search</summary>

Embedded artwork works locally. To enable online lookup, quit the app, run the following command and reopen it. Replace `true` with `false` to disable lookup.

```sh
defaults write com.austinjung.desktop-dashboard AllowArtworkLookup -bool true
```

</details>

## Development

The [AppKit launcher](native/DesktopDashboardLauncher) displays a local React build in WKWebView. A [Swift agent](native/DesktopDashboardAgent) serves the UI and API on `127.0.0.1:49231`. The built app runs without Node.js.

<details>
<summary><strong>Layout, sampling and storage</strong></summary>

- The [layout engine](components/widgetLayout.ts) holds the grid steady during a drag. The [gesture handler](components/useWidgetGesture.ts) moves the active card with the pointer and updates neighbors when the drop target changes.
- Widgets share a [status request](components/statusStore.ts) and subscribe to the values they display. The agent reads only requested sensors. Minimum sample intervals are one second for Now Playing, two seconds for system metrics and eight seconds for Bluetooth. Hardware support varies by Mac.
- Hidden dashboards stop polling. Timers still schedule alarms and phase changes. Daily totals reset at local midnight.
- The music widget uses the private macOS MediaRemote framework. Support varies by player and macOS version. The [playback helper](native/DesktopDashboardAgent/PlaybackSampler.swift) handles up to 30 reads per process and exits after three idle seconds or a reading above 48 MiB of resident memory.
- WebKit stores layouts, settings and timer state in local storage. Photos use IndexedDB.

</details>

<details>
<summary><strong>Run checks and compare builds</strong></summary>

```sh
npm run check
npx playwright install webkit
npm run test:ui
npm run build:app
npm run test:package
```

The UI suite uses sample responses and intercepts network requests. Package tests use a temporary directory.

With Chrome installed, run `npm run benchmark:ui` after `npm run build:local`. To compare two builds, run `npm run benchmark:ui -- ../previous/local-dist local-dist`.

The benchmark alternates builds over three rounds with 17 widgets, a 12-second visible period and a 120-refresh stress test. It reports Chrome main-thread, script and layout time, plus JavaScript heap after garbage collection. Native memory use and WKWebView performance require separate measurements.

</details>

[Contributing](CONTRIBUTING.md) · [Design guidelines](DESIGN.md) · [Security](SECURITY.md) · [Roadmap](ROADMAP.md)

## License

[MIT](LICENSE). Parts of the collector are derived from [Stats](https://github.com/exelban/stats). See [third-party notices](THIRD_PARTY_NOTICES.md) for credits and licenses.
