import Foundation

struct DashboardHTTPRequestHead {
    let method: String
    let target: String
    let headers: [String: String]
}

enum DashboardHTTPPolicy {
    static let expectedHost = "127.0.0.1:49231"
    static let expectedOrigin = "http://127.0.0.1:49231"

    static func parseHead(_ request: String) -> DashboardHTTPRequestHead? {
        let separator: String
        if request.contains("\r\n\r\n") {
            separator = "\r\n\r\n"
        } else if request.contains("\n\n") {
            separator = "\n\n"
        } else {
            return nil
        }

        guard let headerEnd = request.range(of: separator) else { return nil }
        let head = request[..<headerEnd.lowerBound].replacingOccurrences(of: "\r\n", with: "\n")
        let lines = head.split(separator: "\n", omittingEmptySubsequences: false)
        guard let requestLine = lines.first else { return nil }
        let requestParts = requestLine.split(separator: " ", omittingEmptySubsequences: true)
        guard requestParts.count == 3,
              requestParts[2] == "HTTP/1.1" || requestParts[2] == "HTTP/1.0" else { return nil }

        var headers: [String: String] = [:]
        for rawLine in lines.dropFirst() {
            guard let colon = rawLine.firstIndex(of: ":") else { return nil }
            let name = rawLine[..<colon].trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            let value = rawLine[rawLine.index(after: colon)...].trimmingCharacters(in: .whitespacesAndNewlines)
            guard !name.isEmpty, headers[name] == nil else { return nil }
            headers[name] = value
        }

        return DashboardHTTPRequestHead(
            method: String(requestParts[0]),
            target: String(requestParts[1]),
            headers: headers
        )
    }

    static func allows(_ request: DashboardHTTPRequestHead) -> Bool {
        guard request.headers["host"] == expectedHost else { return false }

        if request.headers["sec-fetch-site"]?.lowercased() == "cross-site" {
            return false
        }

        if request.method == "POST", let origin = request.headers["origin"] {
            return origin == expectedOrigin
        }

        return true
    }
}
