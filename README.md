<p align="center">
  <img src="public/app-icon.png" width="100" height="100" alt="" />
</p>

# Oh My Ambient

A macOS dashboard for the desk. Keep a clock, a focus timer, music controls and system gauges in view, then move the pointer away to hide the toolbar.

![Oh My Ambient in full screen with clocks, Seoul weather, Bluetooth batteries, a stock chart, music controls, system gauges and a Pomodoro timer](media/dashboard.webp)

*The screenshot uses sample data. The interface is available in English and Korean.*

## Build on a Mac

The source build requires macOS 13 or later, Xcode Command Line Tools, Node.js 22.13 or later and npm. Run these commands from the repository root.

```sh
npm ci
npm run build:app
open "build/Oh My Ambient.app"
```

The build creates an ad hoc signed app for the current Mac architecture. No notarized binary is provided. Copies share local data and a port. Opening a second copy brings the running app forward. Quit it first to switch builds.

**Optional installation** — `npm run install:app` rebuilds the app and copies it to `/Applications`. It can replace an existing Oh My Ambient bundle there. The [copy script](scripts/copy-app.sh) checks the bundle identity and stages a verified copy first. Your Desktop items are left untouched.

## Set up a dashboard

Choose a language, a background and a starting layout. The widget gallery includes 17 types.

| Group | Widgets |
| --- | --- |
| Time | Analog clock, digital clock, date, world clock, stopwatch or Pomodoro timer |
| Desk | Weather, stocks, music, photo |
| Mac | CPU, GPU, memory, battery, temperature, network, storage, Bluetooth devices |

Each window size has its own layout. Small tiles prioritize the main reading. Hover over a small tile and use the expand button to see its details and controls. Press Escape to return to the saved layout.

| Action | Control |
| --- | --- |
| Edit the layout | Choose **Edit widgets**, start dragging, or hold a widget for one second |
| Move or resize | Drag the card or its bottom-right handle. In edit mode, use arrow keys to move and Shift with arrow keys to resize |
| Pin or remove | Hover over a widget in edit mode or focus it with the keyboard |
| Change content, density or style | Right-click a widget or press Shift+F10 with the widget focused |
| Cancel a drag or close a panel | Escape |
| Undo a layout change | Command+Z in edit mode, up to 20 steps per layout |
| Open a companion app | Double-click a supported widget |
| Toggle full screen or quit | Control+Command+F or Command+Q |

## How it works

The [AppKit launcher](native/DesktopDashboardLauncher) hosts a local React build in WKWebView. A [Swift collector](native/DesktopDashboardAgent) serves the interface and a fixed set of API routes at `127.0.0.1:49231`. Node.js is only needed for development and builds.

- The dashboard shares a single status request across widgets. Only the selected sensors run. A change to one metric updates the widgets that display it. The collector limits system samples to once every two seconds, Now Playing to once a second and Bluetooth to once every eight seconds. Hidden documents stop polling.
- Timers update at one-second boundaries while visible. Hidden timers schedule only alarms and phase changes. Daily totals use the Mac’s local midnight.
- Layouts, settings and timer state use local storage. Photos use IndexedDB. Hardware readings depend on the Mac model. Playback relies on the private macOS MediaRemote framework and can vary by player and OS version.
- The music widget reuses a local script process for up to 30 readings. This trades some resident memory for fewer process launches and artwork conversions. The helper exits after three seconds without a request or after a reading with resident memory above 48 MiB. Playback controls still run as separate commands.
- The [layout engine](components/widgetLayout.ts) works in grid cells. A drag uses the same grid throughout the gesture. The active card follows the pointer, and neighboring cards update when the drop position changes.

## Network access

| Feature | Destination and data |
| --- | --- |
| Weather | [Open-Meteo](https://open-meteo.com/) receives fixed Seoul coordinates. Forecasts are cached for 15 minutes. |
| Stocks | [Yahoo Finance](https://finance.yahoo.com/) receives the selected symbol from a fixed list. Quotes are cached for five minutes. |
| Music | Embedded artwork is used locally. Optional artwork search sends the track title, artist and album to Apple’s iTunes Search service and downloads the matching image. |

Artwork search is **off by default**. To opt in, quit the app, run the command below and reopen it. Use `false` to turn it off again.

```sh
defaults write com.austinjung.desktop-dashboard AllowArtworkLookup -bool true
```

## Development

```sh
npm run check
npx playwright install webkit
npm run test:ui
npm run build:app
npm run test:package
```

With Google Chrome installed, run `npm run benchmark:ui` after `npm run build:local`. Pass two local build folders to compare them, for example `npm run benchmark:ui -- ../previous/local-dist local-dist`. The benchmark alternates builds over three rounds with 17 widgets, simulated status data, a 12-second visible period and a 120-refresh stress test. It reports Chrome main-thread time, script time, layout time and JavaScript heap after garbage collection. Native memory and WKWebView performance require separate measurements.

The UI suite uses synthetic responses and intercepts requests before they reach the network or a running collector. Package tests use a temporary destination. See the [contribution guide](CONTRIBUTING.md), [design guidelines](DESIGN.md), [security policy](SECURITY.md) and [roadmap](ROADMAP.md).

## License

[MIT](LICENSE). The collector includes work derived from [Stats](https://github.com/exelban/stats). See [third-party notices](THIRD_PARTY_NOTICES.md) for credits and licenses.
