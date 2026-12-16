import Foundation

// The runtime directory and launchd job are shared by every copy of this app.
// Keep the lock outside Runtime. macOS releases it even if the launcher exits abruptly.
final class LauncherLease {
    private let descriptor: Int32

    init?(in directory: URL) throws {
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let path = directory.appendingPathComponent("Launcher.lock").path
        let fd = open(path, O_WRONLY | O_CREAT | O_EXLOCK | O_NONBLOCK | O_CLOEXEC | O_NOFOLLOW, 0o600)
        guard fd >= 0 else {
            let code = errno
            if code == EWOULDBLOCK { return nil }
            throw NSError(domain: NSPOSIXErrorDomain, code: Int(code))
        }
        descriptor = fd
    }

    deinit {
        close(descriptor)
    }
}
