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

    static func main() {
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
