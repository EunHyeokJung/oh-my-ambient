import Foundation

enum SystemMetric: String, CaseIterable {
    case cpu, gpu, memory, battery, temperature, network, storage
}

// Older clients use /api/status without filters and expect all three sources.
struct StatusSources: Equatable {
    let metrics: Set<SystemMetric>
    var system: Bool { !metrics.isEmpty }
    let music: Bool
    let devices: Bool

    init?(_ query: [String: String]) {
        for (name, value) in query where name != "metrics" {
            guard ["system", "music", "devices"].contains(name), value == "0" || value == "1" else { return nil }
        }
        if let names = query["metrics"] {
            guard query["system"] != "0" else { return nil }
            var selected = Set<SystemMetric>()
            for name in names.split(separator: ",", omittingEmptySubsequences: false) {
                guard let metric = SystemMetric(rawValue: String(name)), selected.insert(metric).inserted else { return nil }
            }
            guard !selected.isEmpty else { return nil }
            metrics = selected
        } else {
            metrics = query["system"] == "0" ? [] : Set(SystemMetric.allCases)
        }
        music = query["music"] != "0"
        devices = query["devices"] != "0"
    }
}

// MetricStore holds its lock while starting or finishing a sample. Slow reads
// happen on separate queues, with at most one outstanding read per source.
struct SampleGate {
    let interval: TimeInterval
    private var due: TimeInterval = 0
    private var pending = false

    init(interval: TimeInterval) { self.interval = interval }

    mutating func begin(at now: TimeInterval) -> Bool {
        guard !pending && now >= due else { return false }
        pending = true
        due = now + interval
        return true
    }

    mutating func finish() { pending = false }
}

// Every call to mach_host_self acquires one send right, even if the subsequent
// statistics call fails. Return it before the next sample.
func withHostPort<T>(_ read: (mach_port_t) -> T) -> T {
    let host = mach_host_self()
    defer { mach_port_deallocate(mach_task_self_, host) }
    return read(host)
}
