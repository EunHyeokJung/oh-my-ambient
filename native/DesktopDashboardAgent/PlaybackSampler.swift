import Foundation

// Used only on the serial playback queue. The script blocks on input between
// samples. The deadline stops the child when requests stop.
final class PlaybackSampler {
    private let process = Process()
    private let input = Pipe()
    private let output = Pipe()
    private let deadline = DispatchSource.makeTimerSource(queue: .global(qos: .utility))
    private let idleTimeout: TimeInterval
    private var remaining = 30

    init(scriptPath: String, idleTimeout: TimeInterval = 3) throws {
        self.idleTimeout = idleTimeout
        process.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
        process.arguments = ["-l", "JavaScript", scriptPath, "sample"]
        process.standardInput = input
        process.standardOutput = output
        process.standardError = FileHandle.nullDevice
        deadline.setEventHandler { [weak process] in
            if let process, process.isRunning { process.terminate() }
        }
        deadline.resume()
        // The child can exit between checking isRunning and writing the byte.
        guard fcntl(input.fileHandleForWriting.fileDescriptor, F_SETNOSIGPIPE, 1) != -1 else {
            throw POSIXError(.EPIPE)
        }
        try process.run()
        deadline.schedule(deadline: .now() + idleTimeout)
    }

    deinit {
        deadline.cancel()
        try? input.fileHandleForWriting.close()
        if process.isRunning { process.terminate() }
    }

    var isRunning: Bool { process.isRunning }

    // Periodic recycling bounds allocations retained by the automation bridge.
    var reusable: Bool { remaining > 0 && isRunning }

    func read() throws -> Data {
        guard reusable else { throw POSIXError(.EPIPE) }
        remaining -= 1
        deadline.schedule(deadline: .now() + 2)
        defer { deadline.schedule(deadline: .now() + idleTimeout) }
        try input.fileHandleForWriting.write(contentsOf: Data([1]))
        var line = Data()
        var buffer = [UInt8](repeating: 0, count: 16384)
        let fd = output.fileHandleForReading.fileDescriptor
        // A pipe stays open between responses. A buffered read that waits
        // for the whole block would stall on short metadata-only replies.
        while true {
            let count = Darwin.read(fd, &buffer, buffer.count)
            if count < 0 && errno == EINTR { continue }
            guard count > 0 else { break }
            guard line.count + count <= 7_100_000 else { throw POSIXError(.EFBIG) }
            line.append(contentsOf: buffer.prefix(count))
            if buffer[count - 1] == 10 {
                // Large album covers can make the automation bridge retain
                // memory. Recycle early rather than waiting for the count limit.
                var info = proc_taskinfo()
                let size = Int32(MemoryLayout<proc_taskinfo>.stride)
                if proc_pidinfo(process.processIdentifier, PROC_PIDTASKINFO, 0, &info, size) == size,
                   info.pti_resident_size > 48 * 1024 * 1024 {
                    remaining = 0
                }
                return line
            }
        }
        throw POSIXError(.EPIPE)
    }
}
