import Foundation

@main
struct NativeHTTPPolicyTests {
    private static func request(
        method: String = "GET",
        target: String = "/health",
        headers: [String] = ["Host: 127.0.0.1:49231"]
    ) -> String {
        (["\(method) \(target) HTTP/1.1"] + headers + ["", ""]).joined(separator: "\r\n")
    }

    private static func expect(_ condition: @autoclosure () -> Bool, _ message: String) {
        guard condition() else {
            fputs("HTTP policy test failed: \(message)\n", stderr)
            exit(1)
        }
    }

    private static func checkLauncherLease() throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        do {
            guard let lease = try LauncherLease(in: directory) else { fatalError("First launcher blocked") }
            try withExtendedLifetime(lease) {
                let duplicate = try LauncherLease(in: directory)
                expect(duplicate == nil, "a second launcher must not replace the active runtime")
            }
        }
        let reopened = try LauncherLease(in: directory)
        expect(reopened != nil, "the next launch can reuse the directory")
    }

    private static func checkSampler() throws {
        // Exercise the actual pipe without querying or controlling a real player.
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".js")
        defer { try? FileManager.default.removeItem(at: file) }
        let script = #"""
        ObjC.import("Foundation");
        function run(args) {
          if (args[0] !== "sample") return;
          const input = $.NSFileHandle.fileHandleWithStandardInput;
          const output = $.NSFileHandle.fileHandleWithStandardOutput;
          let count = 0;
          while (Number(input.readDataOfLength(1).length) === 1) {
            const payload = ++count === 1 ? "a".repeat(90000) : String(count);
            output.writeData($(payload + "\n").dataUsingEncoding($.NSUTF8StringEncoding));
          }
        }
        """#
        try script.write(to: file, atomically: true, encoding: .utf8)
        let reader = try PlaybackSampler(scriptPath: file.path, idleTimeout: 0.5)
        let large = try reader.read()
        expect(large.count == 90001, "large responses span multiple pipe reads")
        for count in 2...30 {
            let line = try reader.read()
            expect(String(decoding: line, as: UTF8.self) == "\(count)\n", "one reply per request, same child")
        }
        expect(!reader.reusable, "recycle the script after 30 samples")
        let idle = try PlaybackSampler(scriptPath: file.path, idleTimeout: 0.5)
        _ = try idle.read()
        expect(idle.isRunning, "a short response must not wait for EOF")
        for _ in 0..<60 where idle.isRunning { Thread.sleep(forTimeInterval: 0.05) }
        expect(!idle.isRunning, "hidden or removed widgets release the idle child")
    }

    static func main() throws {
        try checkLauncherLease()
        try checkSampler()
        let legacy = StatusSources([:])!
        expect(legacy.system && legacy.music && legacy.devices, "unfiltered status includes every source")
        let cpu = StatusSources(["music": "0", "devices": "0", "system": "1"])!
        expect(cpu.system && !cpu.music && !cpu.devices, "system-only dashboard skips companion readers")
        expect(StatusSources(["music": "2"]) == nil && StatusSources(["unknown": "1"]) == nil, "invalid sources")
        expect(legacy.metrics == Set(SystemMetric.allCases), "older clients sample the full set")
        let partial = StatusSources(["metrics": "cpu,memory", "music": "0", "devices": "0"])!
        expect(partial.metrics == [.cpu, .memory], "skip sensors without a visible widget")
        for names in ["", "cpu,cpu", "foo", "cpu,", "cpu,,gpu", ",storage"] {
            expect(StatusSources(["metrics": names]) == nil, "invalid metric filter")
        }
        expect(StatusSources(["system": "0", "metrics": "cpu"]) == nil, "conflicting filter")
        withHostPort { port in
            func references() -> UInt32 {
                var count: mach_port_urefs_t = 0
                let result = mach_port_get_refs(mach_task_self_, port, mach_port_right_t(MACH_PORT_RIGHT_SEND), &count)
                expect(result == KERN_SUCCESS, "can inspect current host references")
                return count
            }
            let before = references()
            for _ in 0..<240 { withHostPort { expect($0 == port, "uses host port") } }
            expect(references() == before, "sampling releases its Mach send rights")
        }
        var gate = SampleGate(interval: 8)
        expect(gate.begin(at: 0), "first request starts a read")
        expect(!gate.begin(at: 12), "slow reads never overlap")
        gate.finish()
        expect(gate.begin(at: 13), "a stale source can refresh on return")
        gate.finish()
        expect(!gate.begin(at: 20.99) && gate.begin(at: 21), "throttle uses the sample start time")

        let health = DashboardHTTPPolicy.parseHead(request())
        expect(health != nil && DashboardHTTPPolicy.allows(health!), "allow loopback health request")

        let dashboardPost = DashboardHTTPPolicy.parseHead(request(
            method: "POST",
            target: "/api/media/toggle",
            headers: [
                "Host: 127.0.0.1:49231",
                "Origin: http://127.0.0.1:49231",
                "Sec-Fetch-Site: same-origin",
            ]
        ))
        expect(dashboardPost != nil && DashboardHTTPPolicy.allows(dashboardPost!), "allow dashboard POST")

        let nativePost = DashboardHTTPPolicy.parseHead(request(method: "POST"))
        expect(nativePost != nil && DashboardHTTPPolicy.allows(nativePost!), "allow originless native POST")

        let rebound = DashboardHTTPPolicy.parseHead(request(headers: ["Host: attacker.example"]))
        expect(rebound != nil && !DashboardHTTPPolicy.allows(rebound!), "reject DNS rebinding host")

        let hostileOrigin = DashboardHTTPPolicy.parseHead(request(
            method: "POST",
            headers: ["Host: 127.0.0.1:49231", "Origin: https://attacker.example"]
        ))
        expect(hostileOrigin != nil && !DashboardHTTPPolicy.allows(hostileOrigin!), "reject hostile origin")

        let opaqueOrigin = DashboardHTTPPolicy.parseHead(request(
            method: "POST",
            headers: ["Host: 127.0.0.1:49231", "Origin: null"]
        ))
        expect(opaqueOrigin != nil && !DashboardHTTPPolicy.allows(opaqueOrigin!), "reject opaque origin")

        let crossSite = DashboardHTTPPolicy.parseHead(request(
            headers: ["Host: 127.0.0.1:49231", "Sec-Fetch-Site: cross-site"]
        ))
        expect(crossSite != nil && !DashboardHTTPPolicy.allows(crossSite!), "reject cross-site fetch")

        expect(DashboardHTTPPolicy.parseHead("GET / HTTP/1.1\r\nHost: 127.0.0.1:49231") == nil, "reject incomplete head")
        expect(DashboardHTTPPolicy.parseHead(request(headers: [
            "Host: 127.0.0.1:49231",
            "Host: attacker.example",
        ])) == nil, "reject duplicate headers")

        print("Native HTTP policy tests passed")
    }
}
