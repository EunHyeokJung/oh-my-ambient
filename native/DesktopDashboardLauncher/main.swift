import AppKit
import CoreGraphics
import Foundation
import WebKit

private let dashboardPort = 49_231
private let dashboardURL = URL(string: "http://127.0.0.1:\(dashboardPort)/")!
private let healthURL = URL(string: "http://127.0.0.1:\(dashboardPort)/health")!
private let agentLabel = "com.austinjung.desktop-dashboard.agent"

private func isDashboardURL(_ url: URL?) -> Bool {
    guard let url else { return false }
    return url.scheme == "http" && url.host == "127.0.0.1" && url.port == dashboardPort
}

private var resourceDirectory: URL {
    Bundle.main.resourceURL ?? URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
}

private var bundledAgentPath: String {
    resourceDirectory.appendingPathComponent("DesktopDashboardAgent").path
}

private var bundledStaticPath: String {
    resourceDirectory.appendingPathComponent("Dashboard", isDirectory: true).path
}

private var bundledNowPlayingPath: String {
    resourceDirectory.appendingPathComponent("NowPlaying.js").path
}

private func builtInScreen() -> NSScreen? {
    NSScreen.screens.first { screen in
        guard let number = screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber else {
            return false
        }
        return CGDisplayIsBuiltin(number.uint32Value) != 0
    }
}

private func dashboardIsHealthy() -> Bool {
    let semaphore = DispatchSemaphore(value: 0)
    let resultLock = NSLock()
    var healthy = false
    var request = URLRequest(url: healthURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 0.7)
    request.httpMethod = "GET"
    URLSession.shared.dataTask(with: request) { data, response, _ in
        resultLock.lock()
        healthy = (response as? HTTPURLResponse)?.statusCode == 200 && data == Data("ok".utf8)
        resultLock.unlock()
        semaphore.signal()
    }.resume()
    _ = semaphore.wait(timeout: .now() + 1)
    resultLock.lock()
    let result = healthy
    resultLock.unlock()
    return result
}

@discardableResult
private func runLaunchctl(_ arguments: [String]) throws -> Int32 {
    let task = Process()
    task.executableURL = URL(fileURLWithPath: "/bin/launchctl")
    task.arguments = arguments
    task.standardOutput = FileHandle.nullDevice
    task.standardError = FileHandle.nullDevice
    try task.run()
    task.waitUntilExit()
    return task.terminationStatus
}

private func copyRuntimeResource(from source: String, to destination: String) throws {
    let task = Process()
    task.executableURL = URL(fileURLWithPath: "/bin/cp")
    task.arguments = ["-R", source, destination]
    task.standardOutput = FileHandle.nullDevice
    task.standardError = FileHandle.nullDevice
    try task.run()
    task.waitUntilExit()
    guard task.terminationStatus == 0 else {
        throw NSError(domain: "DesktopDashboardLauncher", code: 4)
    }
}

private let stateDirectory = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Library/Application Support/DesktopDashboard", isDirectory: true)

private func startAgent() throws {
    let fileManager = FileManager.default
    guard fileManager.isExecutableFile(atPath: bundledAgentPath),
          fileManager.fileExists(atPath: bundledStaticPath + "/index.html"),
          fileManager.fileExists(atPath: bundledNowPlayingPath) else {
        throw NSError(domain: "DesktopDashboardLauncher", code: 2)
    }

    let logDirectory = fileManager.homeDirectoryForCurrentUser
        .appendingPathComponent("Library/Logs", isDirectory: true)
    try fileManager.createDirectory(at: logDirectory, withIntermediateDirectories: true)

    let runtimeDirectory = stateDirectory.appendingPathComponent("Runtime", isDirectory: true)
    if fileManager.fileExists(atPath: runtimeDirectory.path) {
        try fileManager.removeItem(at: runtimeDirectory)
    }
    try fileManager.createDirectory(at: runtimeDirectory, withIntermediateDirectories: true)
    let runtimeAgent = runtimeDirectory.appendingPathComponent("DesktopDashboardAgent")
    let runtimeDashboard = runtimeDirectory.appendingPathComponent("Dashboard", isDirectory: true)
    let runtimeNowPlaying = runtimeDirectory.appendingPathComponent("NowPlaying.js")
    try copyRuntimeResource(from: bundledAgentPath, to: runtimeAgent.path)
    try copyRuntimeResource(from: bundledStaticPath, to: runtimeDashboard.path)
    try copyRuntimeResource(from: bundledNowPlayingPath, to: runtimeNowPlaying.path)

    let plistURL = stateDirectory.appendingPathComponent("agent.plist")
    let configuration: [String: Any] = [
        "Label": agentLabel,
        "ProgramArguments": [runtimeAgent.path, runtimeDashboard.path, runtimeNowPlaying.path],
        "RunAtLoad": true,
        "KeepAlive": ["SuccessfulExit": false],
        "ProcessType": "Background",
        "StandardOutPath": logDirectory.appendingPathComponent("DesktopDashboard.log").path,
        "StandardErrorPath": logDirectory.appendingPathComponent("DesktopDashboard.error.log").path,
    ]
    let plist = try PropertyListSerialization.data(
        fromPropertyList: configuration,
        format: .xml,
        options: 0
    )
    try plist.write(to: plistURL, options: .atomic)

    let domain = "gui/\(getuid())"
    _ = try runLaunchctl(["bootout", "\(domain)/\(agentLabel)"])
    let bootstrapStatus = try runLaunchctl(["bootstrap", domain, plistURL.path])
    guard bootstrapStatus == 0 else {
        throw NSError(domain: "DesktopDashboardLauncher", code: 3)
    }
}

final class DashboardLauncherDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var window: NSWindow?
    private var webView: WKWebView?
    private var requestedInitialFullScreen = false

    private let agentQueue = DispatchQueue(label: "DesktopDashboard.launcher", qos: .userInitiated)
    private var lease: LauncherLease?
    private var ownsAgent = false
    private var navigationRetries = 0

    // Older builds have no lease. Hand off to a running copy before touching its files.
    private func existingLauncher() -> NSRunningApplication? {
        let current = NSRunningApplication.current
        guard let identifier = Bundle.main.bundleIdentifier else { return nil }
        return NSRunningApplication.runningApplications(withBundleIdentifier: identifier).first {
            $0.processIdentifier != current.processIdentifier && !$0.isTerminated && $0.isFinishedLaunching
        }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        if let existing = existingLauncher() {
            existing.activate(options: [])
            NSApp.terminate(nil)
            return
        }
        installMainMenu()
        agentQueue.async { [self] in
            do {
                guard let lock = try LauncherLease(in: stateDirectory) else {
                    DispatchQueue.main.async {
                        self.existingLauncher()?.activate(options: [])
                        NSApp.terminate(nil)
                    }
                    return
                }
                lease = lock
                try startAgent()
                ownsAgent = true
                // Quitting during startup waits for registration, never for the HTTP retry loop.
                DispatchQueue.global(qos: .userInitiated).async { [self] in
                    for _ in 0..<40 {
                        if dashboardIsHealthy() {
                            DispatchQueue.main.async { self.showDashboard() }
                            return
                        }
                        Thread.sleep(forTimeInterval: 0.1)
                    }
                    DispatchQueue.main.async { self.showLaunchError() }
                }
            } catch {
                DispatchQueue.main.async { self.showLaunchError() }
            }
        }
    }

    func applicationWillTerminate(_ notification: Notification) {
        agentQueue.sync {
            defer { lease = nil }
            guard ownsAgent else { return }
            let domain = "gui/\(getuid())"
            _ = try? runLaunchctl(["bootout", "\(domain)/\(agentLabel)"])
            ownsAgent = false
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if let window {
            window.makeKeyAndOrderFront(nil)
            sender.activate(ignoringOtherApps: true)
        }
        return true
    }

    func windowWillEnterFullScreen(_ notification: Notification) {
        setWindowButtons(hidden: true)
    }

    func windowDidEnterFullScreen(_ notification: Notification) {
        publishFullScreenState(true)
    }

    func windowDidExitFullScreen(_ notification: Notification) {
        setWindowButtons(hidden: false)
        publishFullScreenState(false)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        navigationRetries = 0
        publishFullScreenState()
        requestInitialFullScreen(after: 0.25)
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        decisionHandler(isDashboardURL(navigationAction.request.url) ? .allow : .cancel)
    }

    func webView(
        _ webView: WKWebView,
        didFailProvisionalNavigation navigation: WKNavigation!,
        withError error: Error
    ) {
        let failure = error as NSError
        if failure.domain == NSURLErrorDomain && failure.code == NSURLErrorCancelled { return }
        guard navigationRetries < 6 else {
            showLaunchError()
            return
        }
        navigationRetries += 1
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self, weak webView] in
            guard let webView, self?.navigationRetries != 0, !webView.isLoading else { return }
            webView.load(URLRequest(url: dashboardURL, cachePolicy: .reloadIgnoringLocalCacheData))
        }
    }

    @objc private func toggleFullScreen(_ sender: Any?) {
        window?.toggleFullScreen(sender)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "dashboardWindow",
              isDashboardURL(message.frameInfo.request.url),
              let body = message.body as? [String: Any],
              let action = body["action"] as? String else { return }
        switch action {
        case "toggleFullScreen":
            toggleFullScreen(nil)
        case "getFullScreenState":
            publishFullScreenState()
        default:
            break
        }
    }

    private func showDashboard() {
        if let window {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
            return
        }

        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.preferences.isElementFullscreenEnabled = true
        configuration.userContentController.add(self, name: "dashboardWindow")

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.allowsMagnification = false
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "dev"
        webView.customUserAgent = "OhMyAmbient/\(version) macOS WKWebView"

        let screenFrame = (builtInScreen() ?? NSScreen.main ?? NSScreen.screens.first)?.visibleFrame
            ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        let style: NSWindow.StyleMask = [.titled, .closable, .miniaturizable, .resizable]
        let window = NSWindow(contentRect: screenFrame, styleMask: style, backing: .buffered, defer: false)
        window.delegate = self
        window.title = "Oh My Ambient"
        window.titleVisibility = .visible
        window.titlebarAppearsTransparent = false
        window.backgroundColor = .black
        window.collectionBehavior = [.fullScreenPrimary, .managed]
        window.tabbingMode = .disallowed
        window.contentView = webView
        window.setFrame(screenFrame, display: false)

        self.window = window
        self.webView = webView
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        webView.load(URLRequest(url: dashboardURL, cachePolicy: .reloadIgnoringLocalCacheData))
        requestInitialFullScreen(after: 0.8)
    }

    private func setWindowButtons(hidden: Bool) {
        window?.standardWindowButton(.closeButton)?.isHidden = hidden
        window?.standardWindowButton(.miniaturizeButton)?.isHidden = hidden
        window?.standardWindowButton(.zoomButton)?.isHidden = hidden
    }

    private func publishFullScreenState(_ confirmedState: Bool? = nil) {
        let isFullScreen = confirmedState ?? (window?.styleMask.contains(.fullScreen) == true)
        let javascriptValue = isFullScreen ? "true" : "false"
        let script = "window.dispatchEvent(new CustomEvent('dashboard-fullscreen-change',{detail:{isFullScreen:\(javascriptValue)}}))"
        webView?.evaluateJavaScript(script)
    }

    private func requestInitialFullScreen(after delay: TimeInterval) {
        guard !requestedInitialFullScreen else { return }
        requestedInitialFullScreen = true
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
            guard let self, let window = self.window,
                  !window.styleMask.contains(.fullScreen) else { return }
            NSApp.activate(ignoringOtherApps: true)
            window.makeKeyAndOrderFront(nil)
            window.toggleFullScreen(nil)
        }
    }

    private func localized(_ english: String, _ korean: String) -> String {
        Locale.preferredLanguages.first?.hasPrefix("ko") == true ? korean : english
    }

    private func showLaunchError() {
        let alert = NSAlert()
        alert.messageText = localized("Unable to open Oh My Ambient", "Oh My Ambient를 열 수 없습니다")
        alert.informativeText = localized("Rebuild the app or check ~/Library/Logs/DesktopDashboard.error.log.", "앱을 다시 빌드하거나 ~/Library/Logs/DesktopDashboard.error.log를 확인하세요.")
        alert.alertStyle = .warning
        alert.runModal()
        NSApplication.shared.terminate(nil)
    }

    private func installMainMenu() {
        let mainMenu = NSMenu()
        let appMenuItem = NSMenuItem()
        mainMenu.addItem(appMenuItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: localized("Quit Oh My Ambient", "Oh My Ambient 종료"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu

        let viewMenuItem = NSMenuItem()
        mainMenu.addItem(viewMenuItem)
        let viewMenu = NSMenu(title: localized("View", "보기"))
        let fullScreenItem = NSMenuItem(title: localized("Toggle Full Screen", "전체 화면 전환"), action: #selector(toggleFullScreen(_:)), keyEquivalent: "f")
        fullScreenItem.target = self
        fullScreenItem.keyEquivalentModifierMask = [.command, .control]
        viewMenu.addItem(fullScreenItem)
        viewMenuItem.submenu = viewMenu
        NSApp.mainMenu = mainMenu
    }
}

let application = NSApplication.shared
let delegate = DashboardLauncherDelegate()
application.delegate = delegate
application.setActivationPolicy(.regular)
application.run()
