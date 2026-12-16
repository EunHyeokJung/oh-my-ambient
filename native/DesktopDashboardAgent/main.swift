// Oh My Ambient native collector.
// CPU, memory, GPU, and Bluetooth sampling techniques are derived from Stats:
// https://github.com/exelban/stats (MIT, Copyright 2019 Serhiy Mytrovtsiy).

import AppKit
import Foundation
import IOKit
import IOKit.ps
import Metal
import Network
import Darwin
import SystemConfiguration

private let dashboardPort: UInt16 = 49_231
private let allowedAlertSounds: Set<String> = [
    "Basso", "Blow", "Bottle", "Frog", "Funk", "Glass", "Hero",
    "Morse", "Ping", "Pop", "Purr", "Sosumi", "Submarine", "Tink",
]

private enum AppLaunchTarget: String {
    case clock
    case calendar
    case weather
    case stocks
    case youtubeMusic
    case activityMonitor
    case bluetoothSettings
    case batterySettings
    case networkSettings
    case storageSettings
    case photos
}

private final class AppLauncher {
    private let applicationBundleIdentifiers: [AppLaunchTarget: String] = [
        .clock: "com.apple.clock",
        .calendar: "com.apple.iCal",
        .weather: "com.apple.weather",
        .stocks: "com.apple.stocks",
        .activityMonitor: "com.apple.ActivityMonitor",
        .photos: "com.apple.Photos",
    ]

    private let settingsPaneIdentifiers: [AppLaunchTarget: String] = [
        .bluetoothSettings: "com.apple.BluetoothSettings",
        .batterySettings: "com.apple.Battery-Settings.extension",
        .networkSettings: "com.apple.Network-Settings.extension",
        .storageSettings: "com.apple.settings.Storage",
    ]

    func requestOpen(_ rawTarget: String?) -> Bool {
        guard let rawTarget, let target = AppLaunchTarget(rawValue: rawTarget) else { return false }
        DispatchQueue.main.async { [weak self] in self?.open(target) }
        return true
    }

    private func open(_ target: AppLaunchTarget) {
        if target == .youtubeMusic {
            focusRunningYouTubeMusic()
            return
        }
        if let paneIdentifier = settingsPaneIdentifiers[target] {
            openSystemSettings(paneIdentifier)
            return
        }
        guard let bundleIdentifier = applicationBundleIdentifiers[target] else { return }
        activateOrOpenApplication(bundleIdentifier: bundleIdentifier)
    }

    private func activateOrOpenApplication(bundleIdentifier: String) {
        if let running = NSRunningApplication.runningApplications(withBundleIdentifier: bundleIdentifier).first {
            running.activate(options: [.activateAllWindows])
            return
        }
        guard let applicationURL = NSWorkspace.shared.urlForApplication(withBundleIdentifier: bundleIdentifier) else { return }
        let configuration = NSWorkspace.OpenConfiguration()
        configuration.activates = true
        NSWorkspace.shared.openApplication(at: applicationURL, configuration: configuration) { _, _ in }
    }

    private func focusRunningYouTubeMusic() {
        let application = NSWorkspace.shared.runningApplications.first { candidate in
            guard candidate.activationPolicy == .regular, let name = candidate.localizedName else { return false }
            return name.caseInsensitiveCompare("YouTube Music") == .orderedSame
        }
        application?.activate(options: [.activateAllWindows])
    }

    private func openSystemSettings(_ paneIdentifier: String) {
        guard let url = URL(string: "x-apple.systempreferences:\(paneIdentifier)") else { return }
        NSWorkspace.shared.open(url)
    }
}

private struct HostStatus: Codable {
    let name: String
    let model: String
}

private struct CPUStatus: Codable {
    let usage: Double
    let systemUsage: Double
    let userUsage: Double
    let cores: Int
    let loadAverage: Double
}

private struct MemoryStatus: Codable {
    let usedBytes: Double
    let totalBytes: Double
    let usage: Double
    let appBytes: Double
    let wiredBytes: Double
    let compressedBytes: Double
    let pressureLevel: Int
    let swapUsedBytes: Double
}

private struct GPUStatus: Codable {
    let usage: Double?
    let renderUsage: Double?
    let tilerUsage: Double?
    let model: String
}

private struct BatteryStatus: Codable {
    let percentage: Double?
    let charging: Bool
}

private struct TemperatureStatus: Codable {
    let cpuCelsius: Double?
    let gpuCelsius: Double?
    let thermalState: String
}

private struct NetworkStatus: Codable {
    let connected: Bool
    let interfaceName: String?
    let localAddress: String?
    let downloadBytesPerSecond: Double
    let uploadBytesPerSecond: Double
    let totalReceivedBytes: Double
    let totalSentBytes: Double
}

private struct StorageStatus: Codable {
    let usedBytes: Double
    let totalBytes: Double
    let freeBytes: Double
    let usage: Double
}

private struct BluetoothDeviceStatus: Codable {
    let id: String
    let name: String
    let connected: Bool
    let battery: Double?
    let batteryDetails: [String: Double]?
}

private struct NowPlayingStatus: Codable {
    let available: Bool
    let playing: Bool
    let title: String?
    let artist: String?
    let album: String?
    let app: String?
    let duration: Double?
    let elapsedTime: Double?
    let artworkURL: String?
    let updatedAt: Int64
}

private struct NowPlayingPayload: Decodable {
    let available: Bool
    let title: String?
    let artist: String?
    let album: String?
    let app: String?
    let duration: Double?
    let elapsedTime: Double?
    let playbackRate: Double?
    let artworkMimeType: String?
    let artworkBase64: String?
}

private struct MediaControlPayload: Decodable {
    let ok: Bool
}

private struct ArtworkResponse {
    let data: Data
    let mimeType: String
}

private final class ArtworkStore {
    private let lock = NSLock()
    private let sessionID = UUID().uuidString
    private var data: Data?
    private var mimeType = "image/jpeg"
    private var version = 0

    func update(data newData: Data, mimeType newMimeType: String?) -> String? {
        guard !newData.isEmpty, newData.count <= 5_000_000 else { return currentURL() }
        lock.lock()
        if data != newData {
            data = newData
            mimeType = newMimeType?.hasPrefix("image/") == true ? newMimeType! : "image/jpeg"
            version += 1
        }
        let url = "/api/artwork?session=\(sessionID)&v=\(version)"
        lock.unlock()
        return url
    }

    func clear() {
        lock.lock()
        if data != nil {
            data = nil
            version += 1
        }
        lock.unlock()
    }

    func currentURL() -> String? {
        lock.lock()
        let url = data == nil ? nil : "/api/artwork?session=\(sessionID)&v=\(version)"
        lock.unlock()
        return url
    }

    func response() -> ArtworkResponse? {
        lock.lock()
        let value = data.map { ArtworkResponse(data: $0, mimeType: mimeType) }
        lock.unlock()
        return value
    }
}

private struct ITunesSearchResponse: Decodable {
    let results: [ITunesTrack]
}

private struct ITunesTrack: Decodable {
    let trackName: String?
    let artistName: String?
    let collectionName: String?
    let artworkUrl100: String?
}

private final class ArtworkAssetBox: NSObject {
    let data: Data
    let mimeType: String

    init(data: Data, mimeType: String) {
        self.data = data
        self.mimeType = mimeType
    }
}

private final class ArtworkResolver {
    private let cache = NSCache<NSString, ArtworkAssetBox>()

    init() {
        cache.countLimit = 12
        cache.totalCostLimit = 8_000_000
    }

    func resolve(title: String, artist: String?, album: String?) -> ArtworkAssetBox? {
        let identity = [title, artist ?? "", album ?? ""].joined(separator: "\u{1F}") as NSString
        if let cached = cache.object(forKey: identity) { return cached }

        guard var components = URLComponents(string: "https://itunes.apple.com/search") else { return nil }
        components.queryItems = [
            URLQueryItem(name: "term", value: [title, artist, album].compactMap { $0 }.joined(separator: " ")),
            URLQueryItem(name: "entity", value: "song"),
            URLQueryItem(name: "limit", value: "8"),
        ]
        guard let searchURL = components.url,
              let searchData = download(searchURL, maximumBytes: 512_000)?.data,
              let response = try? JSONDecoder().decode(ITunesSearchResponse.self, from: searchData),
              let match = response.results.max(by: {
                  score($0, title: title, artist: artist, album: album) < score($1, title: title, artist: artist, album: album)
              }),
              score(match, title: title, artist: artist, album: album) >= 10,
              let source = match.artworkUrl100,
              let artworkURL = URL(string: source.replacingOccurrences(of: "/100x100bb.", with: "/600x600bb.")),
              let downloaded = download(artworkURL, maximumBytes: 5_000_000),
              downloaded.mimeType.hasPrefix("image/") else { return nil }

        let asset = ArtworkAssetBox(data: downloaded.data, mimeType: downloaded.mimeType)
        cache.setObject(asset, forKey: identity, cost: downloaded.data.count)
        return asset
    }

    private func normalized(_ value: String?) -> String {
        (value ?? "")
            .folding(options: [.caseInsensitive, .diacriticInsensitive], locale: Locale(identifier: "en_US"))
            .components(separatedBy: CharacterSet.alphanumerics.inverted)
            .filter { !$0.isEmpty }
            .joined(separator: " ")
    }

    private func score(_ candidate: ITunesTrack, title: String, artist: String?, album: String?) -> Int {
        let expectedTitle = normalized(title)
        let candidateTitle = normalized(candidate.trackName)
        let expectedArtist = normalized(artist)
        let candidateArtist = normalized(candidate.artistName)
        let expectedAlbum = normalized(album)
        let candidateAlbum = normalized(candidate.collectionName)
        var value = 0
        if candidateTitle == expectedTitle { value += 12 }
        else if candidateTitle.contains(expectedTitle) || expectedTitle.contains(candidateTitle) { value += 6 }
        if !expectedArtist.isEmpty {
            if candidateArtist == expectedArtist { value += 8 }
            else if candidateArtist.contains(expectedArtist) || expectedArtist.contains(candidateArtist) { value += 4 }
        }
        if !expectedAlbum.isEmpty {
            if candidateAlbum == expectedAlbum { value += 6 }
            else if candidateAlbum.contains(expectedAlbum) || expectedAlbum.contains(candidateAlbum) { value += 3 }
        }
        return value
    }

    private func download(_ url: URL, maximumBytes: Int) -> (data: Data, mimeType: String)? {
        let semaphore = DispatchSemaphore(value: 0)
        let resultLock = NSLock()
        var result: (Data, String)?
        var request = URLRequest(url: url, cachePolicy: .returnCacheDataElseLoad, timeoutInterval: 2.5)
        request.setValue("OhMyAmbient", forHTTPHeaderField: "User-Agent")
        URLSession.shared.dataTask(with: request) { data, response, _ in
            if let data, !data.isEmpty, data.count <= maximumBytes {
                let mimeType = response?.mimeType ?? "application/octet-stream"
                resultLock.lock()
                result = (data, mimeType)
                resultLock.unlock()
            }
            semaphore.signal()
        }.resume()
        guard semaphore.wait(timeout: .now() + 3) == .success else { return nil }
        resultLock.lock()
        let value = result
        resultLock.unlock()
        return value
    }
}

private struct SystemStatus: Codable {
    let timestamp: Int64
    let host: HostStatus
    let cpu: CPUStatus
    let memory: MemoryStatus
    let gpu: GPUStatus
    let battery: BatteryStatus
    let temperature: TemperatureStatus
    let network: NetworkStatus
    let storage: StorageStatus
    var bluetooth: [BluetoothDeviceStatus]
    var nowPlaying: NowPlayingStatus
}

private struct StockQuote: Codable {
    let symbol: String
    let name: String
    let price: Double?
    let change: Double?
    let changePercent: Double?
    let currency: String
    let history: [Double]
}

private struct CPUReading {
    let total: Double
    let system: Double
    let user: Double
}

private final class CPUReader {
    private var previous = host_cpu_load_info()
    private var initialized = false

    func read() -> CPUReading {
        var info = host_cpu_load_info()
        var count = mach_msg_type_number_t(MemoryLayout<host_cpu_load_info_data_t>.size / MemoryLayout<integer_t>.size)
        let result = withUnsafeMutablePointer(to: &info) {
            $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) { buffer in
                withHostPort { host_statistics($0, HOST_CPU_LOAD_INFO, buffer, &count) }
            }
        }
        guard result == KERN_SUCCESS else { return CPUReading(total: 0, system: 0, user: 0) }

        defer {
            previous = info
            initialized = true
        }
        guard initialized else { return CPUReading(total: 0, system: 0, user: 0) }

        let user = Double(info.cpu_ticks.0 &- previous.cpu_ticks.0)
        let system = Double(info.cpu_ticks.1 &- previous.cpu_ticks.1)
        let idle = Double(info.cpu_ticks.2 &- previous.cpu_ticks.2)
        let nice = Double(info.cpu_ticks.3 &- previous.cpu_ticks.3)
        let total = user + system + idle + nice
        guard total > 0 else { return CPUReading(total: 0, system: 0, user: 0) }
        let userPercent = min(100, max(0, ((user + nice) / total) * 100))
        let systemPercent = min(100, max(0, (system / total) * 100))
        return CPUReading(total: min(100, userPercent + systemPercent), system: systemPercent, user: userPercent)
    }
}

private final class MemoryReader {
    private let total = Double(ProcessInfo.processInfo.physicalMemory)

    func read() -> MemoryStatus {
        let pressureLevel = readPressureLevel()
        let swapUsedBytes = readSwapUsedBytes()
        var stats = vm_statistics64()
        var count = mach_msg_type_number_t(MemoryLayout<vm_statistics64_data_t>.size / MemoryLayout<integer_t>.size)
        let result = withUnsafeMutablePointer(to: &stats) {
            $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) { buffer in
                withHostPort { host_statistics64($0, HOST_VM_INFO64, buffer, &count) }
            }
        }
        guard result == KERN_SUCCESS, total > 0 else {
            return MemoryStatus(
                usedBytes: 0,
                totalBytes: total,
                usage: 0,
                appBytes: 0,
                wiredBytes: 0,
                compressedBytes: 0,
                pressureLevel: pressureLevel,
                swapUsedBytes: swapUsedBytes
            )
        }

        let page = Double(vm_page_size)
        let active = Double(stats.active_count) * page
        let inactive = Double(stats.inactive_count) * page
        let speculative = Double(stats.speculative_count) * page
        let wired = Double(stats.wire_count) * page
        let compressed = Double(stats.compressor_page_count) * page
        let purgeable = Double(stats.purgeable_count) * page
        let external = Double(stats.external_page_count) * page
        let used = max(0, min(total, active + inactive + speculative + wired + compressed - purgeable - external))
        let app = max(0, used - wired - compressed)
        return MemoryStatus(
            usedBytes: used,
            totalBytes: total,
            usage: (used / total) * 100,
            appBytes: app,
            wiredBytes: wired,
            compressedBytes: compressed,
            pressureLevel: pressureLevel,
            swapUsedBytes: swapUsedBytes
        )
    }

    private func readPressureLevel() -> Int {
        var value: Int32 = 0
        var size = MemoryLayout<Int32>.size
        guard sysctlbyname("kern.memorystatus_vm_pressure_level", &value, &size, nil, 0) == 0 else { return 0 }
        return Int(value)
    }

    private func readSwapUsedBytes() -> Double {
        var usage = xsw_usage()
        var size = MemoryLayout<xsw_usage>.size
        guard sysctlbyname("vm.swapusage", &usage, &size, nil, 0) == 0 else { return 0 }
        return Double(usage.xsu_used)
    }
}

private final class GPUReader {
    private let model = MTLCreateSystemDefaultDevice()?.name ?? "Apple GPU"

    func read() -> GPUStatus {
        var iterator: io_iterator_t = 0
        let result = IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching("IOAccelerator"), &iterator)
        guard result == KERN_SUCCESS else { return GPUStatus(usage: nil, renderUsage: nil, tilerUsage: nil, model: model) }
        defer { IOObjectRelease(iterator) }

        var values: [Double] = []
        var renderValues: [Double] = []
        var tilerValues: [Double] = []
        while true {
            let service = IOIteratorNext(iterator)
            guard service != 0 else { break }
            defer { IOObjectRelease(service) }

            guard let performance = IORegistryEntryCreateCFProperty(
                service, "PerformanceStatistics" as CFString, kCFAllocatorDefault, 0
            )?.takeRetainedValue() as? [String: Any] else { continue }

            for key in ["Device Utilization %", "GPU Activity(%)"] {
                if let value = performance[key] as? NSNumber {
                    values.append(value.doubleValue)
                    break
                }
            }
            if let value = performance["Renderer Utilization %"] as? NSNumber {
                renderValues.append(value.doubleValue)
            }
            if let value = performance["Tiler Utilization %"] as? NSNumber {
                tilerValues.append(value.doubleValue)
            }
        }

        guard !values.isEmpty else { return GPUStatus(usage: nil, renderUsage: nil, tilerUsage: nil, model: model) }
        return GPUStatus(
            usage: min(100, max(0, values.max() ?? 0)),
            renderUsage: renderValues.max().map { min(100, max(0, $0)) },
            tilerUsage: tilerValues.max().map { min(100, max(0, $0)) },
            model: model
        )
    }
}

private final class BatteryReader {
    func read() -> BatteryStatus {
        guard let snapshot = IOPSCopyPowerSourcesInfo()?.takeRetainedValue(),
              let sources = IOPSCopyPowerSourcesList(snapshot)?.takeRetainedValue() as? [CFTypeRef] else {
            return BatteryStatus(percentage: nil, charging: false)
        }

        for source in sources {
            guard let description = IOPSGetPowerSourceDescription(snapshot, source)?.takeUnretainedValue() as? [String: Any],
                  let percentage = description[kIOPSCurrentCapacityKey] as? NSNumber else {
                continue
            }
            let charging = (description[kIOPSIsChargingKey] as? NSNumber)?.boolValue ?? false
            return BatteryStatus(percentage: percentage.doubleValue, charging: charging)
        }
        return BatteryStatus(percentage: nil, charging: false)
    }
}

private final class TemperatureReader {
    private let smc = DashboardSMCReader()
    private let cpuKeys: [String]
    private let gpuKeys: [String]
    private var cached = TemperatureStatus(cpuCelsius: nil, gpuCelsius: nil, thermalState: "unknown")
    private var lastRead = Date.distantPast

    init() {
        let chip = sysctlString("machdep.cpu.brand_string")?.lowercased() ?? ""
        if chip.contains("m5") {
            cpuKeys = ["Tp00", "Tp04", "Tp08", "Tp0C", "Tp0G", "Tp0K", "Tp0O", "Tp0R", "Tp0U", "Tp0X", "Tp0a", "Tp0d", "Tp0g", "Tp0j", "Tp0m", "Tp0p", "Tp0u", "Tp0y"]
            gpuKeys = ["Tg0U", "Tg0X", "Tg0d", "Tg0g", "Tg0j", "Tg1Y", "Tg1c", "Tg1g"]
        } else if chip.contains("m4") {
            cpuKeys = ["Te05", "Te09", "Te0H", "Te0S", "Tp01", "Tp05", "Tp09", "Tp0D", "Tp0V", "Tp0Y", "Tp0b", "Tp0e"]
            gpuKeys = ["Tg0G", "Tg0H", "Tg1U", "Tg1k", "Tg0K", "Tg0L", "Tg0d", "Tg0e", "Tg0j", "Tg0k"]
        } else if chip.contains("m3") {
            cpuKeys = ["Te05", "Te0L", "Te0P", "Te0S", "Tf04", "Tf09", "Tf0A", "Tf0B", "Tf0D", "Tf0E", "Tf44", "Tf49", "Tf4A", "Tf4B", "Tf4D", "Tf4E"]
            gpuKeys = ["Tf14", "Tf18", "Tf19", "Tf1A", "Tf24", "Tf28", "Tf29", "Tf2A"]
        } else if chip.contains("m2") {
            cpuKeys = ["Tp1h", "Tp1t", "Tp1p", "Tp1l", "Tp01", "Tp05", "Tp09", "Tp0D", "Tp0X", "Tp0b", "Tp0f", "Tp0j"]
            gpuKeys = ["Tg0f", "Tg0j"]
        } else if chip.contains("m1") {
            cpuKeys = ["Tp09", "Tp0T", "Tp01", "Tp05", "Tp0D", "Tp0H", "Tp0L", "Tp0P", "Tp0X", "Tp0b"]
            gpuKeys = ["Tg05", "Tg0D", "Tg0L", "Tg0T"]
        } else {
            cpuKeys = ["TC0D", "TC0E", "TC0F", "TC0P", "TC0H"]
            gpuKeys = ["TCGC", "TG0D", "TGDD", "TG0H", "TG0P"]
        }
    }

    func read() -> TemperatureStatus {
        guard Date().timeIntervalSince(lastRead) >= 4 else { return cached }
        lastRead = Date()
        cached = TemperatureStatus(
            cpuCelsius: average(cpuKeys),
            gpuCelsius: average(gpuKeys),
            thermalState: thermalStateName(ProcessInfo.processInfo.thermalState)
        )
        return cached
    }

    private func average(_ keys: [String]) -> Double? {
        let values = keys.compactMap { smc.value(for: $0) }.filter { $0 >= 5 && $0 <= 125 }
        return values.isEmpty ? nil : values.reduce(0, +) / Double(values.count)
    }

    private func thermalStateName(_ value: ProcessInfo.ThermalState) -> String {
        switch value {
        case .nominal: return "nominal"
        case .fair: return "fair"
        case .serious: return "serious"
        case .critical: return "critical"
        @unknown default: return "unknown"
        }
    }
}

private final class NetworkReader {
    private var previousReceived: UInt64?
    private var previousSent: UInt64?
    private var previousDate = Date()
    private var previousInterface: String?

    func read() -> NetworkStatus {
        let primary = primaryInterface()
        var addresses: [String: String] = [:]
        var counters: [String: (received: UInt64, sent: UInt64, up: Bool)] = [:]
        var pointer: UnsafeMutablePointer<ifaddrs>?
        if getifaddrs(&pointer) == 0, let first = pointer {
            defer { freeifaddrs(first) }
            var cursor: UnsafeMutablePointer<ifaddrs>? = first
            while let current = cursor {
                let item = current.pointee
                let name = String(cString: item.ifa_name)
                let family = item.ifa_addr?.pointee.sa_family
                if family == UInt8(AF_INET), let address = numericAddress(item.ifa_addr) { addresses[name] = address }
                if let raw = item.ifa_data {
                    let data = raw.assumingMemoryBound(to: if_data.self).pointee
                    counters[name] = (UInt64(data.ifi_ibytes), UInt64(data.ifi_obytes), (item.ifa_flags & UInt32(IFF_UP)) != 0)
                }
                cursor = item.ifa_next
            }
        }

        let interface = primary ?? counters.keys.sorted().first(where: { name in
            name != "lo0" && counters[name]?.up == true && addresses[name] != nil
        })
        let sample = interface.flatMap { counters[$0] }
        let now = Date()
        let elapsed = max(0.1, now.timeIntervalSince(previousDate))
        var download = 0.0
        var upload = 0.0
        if interface == previousInterface, let sample, let oldReceived = previousReceived, let oldSent = previousSent {
            download = sample.received >= oldReceived ? Double(sample.received - oldReceived) / elapsed : 0
            upload = sample.sent >= oldSent ? Double(sample.sent - oldSent) / elapsed : 0
        }
        previousInterface = interface
        previousReceived = sample?.received
        previousSent = sample?.sent
        previousDate = now
        return NetworkStatus(
            connected: sample?.up == true && interface.flatMap { addresses[$0] } != nil,
            interfaceName: interface,
            localAddress: interface.flatMap { addresses[$0] },
            downloadBytesPerSecond: min(download, 100_000_000_000),
            uploadBytesPerSecond: min(upload, 100_000_000_000),
            totalReceivedBytes: Double(sample?.received ?? 0),
            totalSentBytes: Double(sample?.sent ?? 0)
        )
    }

    private func primaryInterface() -> String? {
        guard let value = SCDynamicStoreCopyValue(nil, "State:/Network/Global/IPv4" as CFString) as? [String: Any] else { return nil }
        return value["PrimaryInterface"] as? String
    }

    private func numericAddress(_ address: UnsafePointer<sockaddr>?) -> String? {
        guard let address else { return nil }
        var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
        let length = socklen_t(address.pointee.sa_len)
        guard getnameinfo(address, length, &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST) == 0 else { return nil }
        return String(cString: host)
    }
}

private final class StorageReader {
    private var cached = StorageStatus(usedBytes: 0, totalBytes: 0, freeBytes: 0, usage: 0)
    private var lastRead = Date.distantPast

    func read() -> StorageStatus {
        guard Date().timeIntervalSince(lastRead) >= 30 else { return cached }
        lastRead = Date()
        guard let attributes = try? FileManager.default.attributesOfFileSystem(forPath: NSHomeDirectory()),
              let totalNumber = attributes[.systemSize] as? NSNumber,
              let freeNumber = attributes[.systemFreeSize] as? NSNumber else { return cached }
        let total = totalNumber.doubleValue
        let free = min(total, freeNumber.doubleValue)
        let used = max(0, total - free)
        cached = StorageStatus(usedBytes: used, totalBytes: total, freeBytes: free, usage: total > 0 ? used / total * 100 : 0)
        return cached
    }
}

private final class BluetoothReader {
    private struct Candidate {
        var id: String
        var name: String
        var connected: Bool
        var battery: [String: Double]
    }

    private func normalized(_ value: String) -> String {
        value.lowercased().replacingOccurrences(of: ":", with: "-").trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func number(from value: Any?) -> Double? {
        if let number = value as? NSNumber { return number.doubleValue }
        if let text = value as? String {
            return Double(text.replacingOccurrences(of: "%", with: "").trimmingCharacters(in: .whitespacesAndNewlines))
        }
        return nil
    }

    private func fetchIOService(_ name: String) -> [[String: Any]] {
        var iterator: io_iterator_t = 0
        guard IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching(name), &iterator) == KERN_SUCCESS else { return [] }
        defer { IOObjectRelease(iterator) }

        var list: [[String: Any]] = []
        while true {
            let service = IOIteratorNext(iterator)
            guard service != 0 else { break }
            defer { IOObjectRelease(service) }
            var unmanagedProperties: Unmanaged<CFMutableDictionary>?
            if IORegistryEntryCreateCFProperties(service, &unmanagedProperties, kCFAllocatorDefault, 0) == KERN_SUCCESS,
               let properties = unmanagedProperties?.takeRetainedValue() as? [String: Any] {
                list.append(properties)
            }
        }
        return list
    }

    private func hidDevices() -> [Candidate] {
        fetchIOService("AppleDeviceManagementHIDEventService").compactMap { device in
            guard device["BluetoothDevice"] as? Bool == true,
                  let name = device["Product"] as? String,
                  let battery = number(from: device["BatteryPercent"]) else { return nil }
            let address = (device["DeviceAddress"] as? String)
                ?? (device["SerialNumber"] as? String)
                ?? name
            return Candidate(id: normalized(address), name: name, connected: true, battery: ["battery": battery])
        }
    }

    private func profilerDevices() -> [Candidate] {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/sbin/system_profiler")
        process.arguments = ["SPBluetoothDataType", "-json"]
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = FileHandle.nullDevice

        do {
            try process.run()
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            process.waitUntilExit()
            guard process.terminationStatus == 0,
                  let json = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let root = (json["SPBluetoothDataType"] as? [[String: Any]])?.first,
                  let groups = root["device_connected"] as? [[String: [String: Any]]] else { return [] }

            let keys = [
                "device_batteryLevelMain": "battery",
                "device_batteryLevelLeft": "left",
                "device_batteryLevelRight": "right",
                "device_batteryLevelCase": "case",
                "Left Battery Level": "left",
                "Right Battery Level": "right",
            ]
            return groups.flatMap { group in
                group.map { name, details in
                    var battery: [String: Double] = [:]
                    for (source, target) in keys {
                        if let value = number(from: details[source]) { battery[target] = value }
                    }
                    let address = (details["device_address"] as? String) ?? name
                    return Candidate(id: normalized(address), name: name, connected: true, battery: battery)
                }
            }
        } catch {
            return []
        }
    }

    private func pmsetDevices() -> [Candidate] {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/pmset")
        process.arguments = ["-g", "accps"]
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = FileHandle.nullDevice

        do {
            try process.run()
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            process.waitUntilExit()
            guard process.terminationStatus == 0,
                  let output = String(data: data, encoding: .utf8),
                  let pattern = try? NSRegularExpression(pattern: #"^\s*-(.+?) \(id=.*?\)\s+(\d+)%;"#, options: [.anchorsMatchLines]) else {
                return []
            }
            let range = NSRange(output.startIndex..<output.endIndex, in: output)
            return pattern.matches(in: output, range: range).compactMap { match in
                guard let nameRange = Range(match.range(at: 1), in: output),
                      let batteryRange = Range(match.range(at: 2), in: output),
                      let battery = Double(output[batteryRange]) else { return nil }
                let name = String(output[nameRange]).trimmingCharacters(in: .whitespacesAndNewlines)
                guard name != "InternalBattery-0" else { return nil }
                return Candidate(id: normalized(name), name: name, connected: true, battery: ["battery": battery])
            }
        } catch {
            return []
        }
    }

    func read() -> [BluetoothDeviceStatus] {
        var devices: [String: Candidate] = [:]

        for candidate in hidDevices() + profilerDevices() + pmsetDevices() {
            let matchingKey = devices.keys.first { key in
                key == candidate.id || normalized(devices[key]?.name ?? "") == normalized(candidate.name)
            } ?? candidate.id
            var merged = devices[matchingKey] ?? candidate
            merged.name = candidate.name
            merged.connected = true
            merged.battery.merge(candidate.battery) { _, new in new }
            devices[matchingKey] = merged
        }

        return devices.values
            .filter(\.connected)
            .map { device in
                let primary = device.battery["battery"] ?? device.battery.values.min()
                return BluetoothDeviceStatus(
                    id: device.id,
                    name: device.name,
                    connected: device.connected,
                    battery: primary,
                    batteryDetails: device.battery.isEmpty ? nil : device.battery
                )
            }
            .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
    }
}

private final class NowPlayingReader {
    private let scriptPath: String?
    private let artworkStore: ArtworkStore
    // Track metadata stays on the Mac unless the user explicitly enables
    // remote artwork matching in the launcher's preferences.
    private let artworkResolver = UserDefaults(suiteName: "com.austinjung.desktop-dashboard")?
        .bool(forKey: "AllowArtworkLookup") == true ? ArtworkResolver() : nil
    private let artworkQueue = DispatchQueue(label: "desktop-dashboard.artwork", qos: .background)
    private let artworkIdentityLock = NSLock()
    private var lastAvailable: NowPlayingStatus?
    private var lastArtworkIdentity: String?
    private var desiredArtworkIdentity: String?
    private var lastArtworkAttempt = Date.distantPast
    private var consecutiveMisses = 0
    private let maximumTransientMisses = 4
    private let transientGraceMilliseconds: Int64 = 25_000

    init(scriptPath: String?, artworkStore: ArtworkStore) {
        self.scriptPath = scriptPath
        self.artworkStore = artworkStore
    }

    private var sampler: PlaybackSampler?

    private func readPayload() -> NowPlayingPayload? {
        guard let scriptPath else { return nil }
        do {
            if sampler?.reusable != true { sampler = try PlaybackSampler(scriptPath: scriptPath) }
            guard let sampler else { return nil }
            let payload = try JSONDecoder().decode(NowPlayingPayload.self, from: sampler.read())
            if !sampler.reusable { self.sampler = nil }
            return payload
        } catch {
            sampler = nil
            // Preserve one-shot collection if this OS cannot host a pipe-based reader.
            guard let data = runScript(arguments: ["1"], timeout: 2) else { return nil }
            return try? JSONDecoder().decode(NowPlayingPayload.self, from: data)
        }
    }

    func read() -> NowPlayingStatus {
        let updatedAt = Int64(Date().timeIntervalSince1970 * 1000)
        guard let payload = autoreleasepool(invoking: readPayload) else {
            return stabilizedUnavailable(updatedAt: updatedAt)
        }
        guard let title = payload.title?.trimmingCharacters(in: .whitespacesAndNewlines), !title.isEmpty else {
            return stabilizedUnavailable(updatedAt: updatedAt)
        }
        let artworkIdentity = [title, payload.artist ?? "", payload.album ?? ""].joined(separator: "\u{1F}")
        let artworkChanged = artworkIdentity != lastArtworkIdentity
        if artworkChanged {
            lastArtworkIdentity = artworkIdentity
            setDesiredArtworkIdentity(artworkIdentity)
            artworkStore.clear()
        }
        let shouldResolveArtwork = artworkStore.currentURL() == nil &&
            (artworkChanged || Date().timeIntervalSince(lastArtworkAttempt) >= 60)
        if shouldResolveArtwork {
            lastArtworkAttempt = Date()
            if let encoded = payload.artworkBase64, encoded.utf8.count <= 7_000_000,
               let embedded = Data(base64Encoded: encoded), !embedded.isEmpty {
                _ = artworkStore.update(data: embedded, mimeType: payload.artworkMimeType)
            } else if let resolver = artworkResolver {
                let artist = payload.artist
                let album = payload.album
                artworkQueue.async { [weak self] in
                    guard let self,
                          let resolved = resolver.resolve(title: title, artist: artist, album: album),
                          self.isDesiredArtworkIdentity(artworkIdentity) else { return }
                    _ = self.artworkStore.update(data: resolved.data, mimeType: resolved.mimeType)
                }
            }
        }
        let previous = lastAvailable?.title == title ? lastAvailable : nil
        let playing = payload.playbackRate.map { $0 > 0 } ?? previous?.playing ?? false
        let elapsedFallback = previous.map { status in
            let advanced = playing ? Double(updatedAt - status.updatedAt) / 1000 : 0
            return max(0, (status.elapsedTime ?? 0) + advanced)
        }
        let value = NowPlayingStatus(
            available: payload.available || !title.isEmpty,
            playing: playing,
            title: payload.title,
            artist: payload.artist ?? previous?.artist,
            album: payload.album ?? previous?.album,
            app: payload.app ?? previous?.app,
            duration: payload.duration ?? previous?.duration,
            elapsedTime: payload.elapsedTime ?? elapsedFallback,
            artworkURL: artworkStore.currentURL(),
            updatedAt: updatedAt
        )
        lastAvailable = value
        consecutiveMisses = 0
        return value
    }

    func send(command: String) -> Bool {
        guard ["previous", "toggle", "next"].contains(command),
              let data = runScript(arguments: ["control", command], timeout: 1.5),
              let result = try? JSONDecoder().decode(MediaControlPayload.self, from: data) else { return false }
        return result.ok
    }

    func seek(to position: Double) -> Bool {
        guard position.isFinite, position >= 0,
              let data = runScript(arguments: ["control", "seek", String(position)], timeout: 1.5),
              let result = try? JSONDecoder().decode(MediaControlPayload.self, from: data) else { return false }
        return result.ok
    }

    private func runScript(arguments: [String], timeout: TimeInterval) -> Data? {
        guard let scriptPath, FileManager.default.fileExists(atPath: scriptPath) else { return nil }
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
        process.arguments = ["-l", "JavaScript", scriptPath] + arguments
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = FileHandle.nullDevice

        do {
            try process.run()
            let timeoutTask = DispatchWorkItem {
                if process.isRunning { process.terminate() }
            }
            DispatchQueue.global(qos: .utility).asyncAfter(deadline: .now() + timeout, execute: timeoutTask)
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            process.waitUntilExit()
            timeoutTask.cancel()
            return process.terminationStatus == 0 ? data : nil
        } catch {
            return nil
        }
    }

    private func setDesiredArtworkIdentity(_ identity: String?) {
        artworkIdentityLock.lock()
        desiredArtworkIdentity = identity
        artworkIdentityLock.unlock()
    }

    private func isDesiredArtworkIdentity(_ identity: String) -> Bool {
        artworkIdentityLock.lock()
        let matches = desiredArtworkIdentity == identity
        artworkIdentityLock.unlock()
        return matches
    }

    private func stabilizedUnavailable(updatedAt: Int64) -> NowPlayingStatus {
        consecutiveMisses += 1
        if let lastAvailable,
           consecutiveMisses <= maximumTransientMisses,
           updatedAt - lastAvailable.updatedAt <= transientGraceMilliseconds {
            return lastAvailable
        }
        lastAvailable = nil
        lastArtworkIdentity = nil
        setDesiredArtworkIdentity(nil)
        artworkStore.clear()
        return unavailable(updatedAt: updatedAt)
    }

    private func unavailable(updatedAt: Int64) -> NowPlayingStatus {
        NowPlayingStatus(
            available: false,
            playing: false,
            title: nil,
            artist: nil,
            album: nil,
            app: nil,
            duration: nil,
            elapsedTime: nil,
            artworkURL: nil,
            updatedAt: updatedAt
        )
    }
}

private func sysctlString(_ name: String) -> String? {
    var size = 0
    guard sysctlbyname(name, nil, &size, nil, 0) == 0, size > 0 else { return nil }
    var value = [CChar](repeating: 0, count: size)
    guard sysctlbyname(name, &value, &size, nil, 0) == 0 else { return nil }
    return String(cString: value)
}

private final class MetricStore {
    private let lock = NSLock()
    private let cpuReader = CPUReader()
    private let memoryReader = MemoryReader()
    private lazy var gpuReader = GPUReader()
    private let batteryReader = BatteryReader()
    private lazy var temperatureReader = TemperatureReader()
    private let networkReader = NetworkReader()
    private let storageReader = StorageReader()
    private let bluetoothReader = BluetoothReader()
    private let artworkStore: ArtworkStore
    private let nowPlayingReader: NowPlayingReader
    private let queue = DispatchQueue(label: "desktop-dashboard.metrics", qos: .utility)
    private let bluetoothQueue = DispatchQueue(label: "desktop-dashboard.bluetooth", qos: .background)
    private let nowPlayingQueue = DispatchQueue(label: "desktop-dashboard.now-playing", qos: .utility)
    private var systemGate = SampleGate(interval: 2)
    private var musicGate = SampleGate(interval: 1)
    private var bluetoothGate = SampleGate(interval: 8)
    private var snapshot: SystemStatus

    init(nowPlayingScriptPath: String?) {
        let artworkStore = ArtworkStore()
        self.artworkStore = artworkStore
        nowPlayingReader = NowPlayingReader(scriptPath: nowPlayingScriptPath, artworkStore: artworkStore)
        let host = HostStatus(
            name: Host.current().localizedName ?? "Mac",
            model: sysctlString("hw.model") ?? "Mac"
        )
        snapshot = SystemStatus(
            timestamp: Int64(Date().timeIntervalSince1970 * 1000),
            host: host,
            cpu: CPUStatus(usage: 0, systemUsage: 0, userUsage: 0, cores: ProcessInfo.processInfo.processorCount, loadAverage: 0),
            memory: MemoryStatus(usedBytes: 0, totalBytes: 0, usage: 0, appBytes: 0, wiredBytes: 0,
                                 compressedBytes: 0, pressureLevel: 0, swapUsedBytes: 0),
            gpu: GPUStatus(usage: nil, renderUsage: nil, tilerUsage: nil, model: "GPU"),
            battery: BatteryStatus(percentage: nil, charging: false),
            temperature: TemperatureStatus(cpuCelsius: nil, gpuCelsius: nil, thermalState: "unknown"),
            network: NetworkStatus(connected: false, interfaceName: nil, localAddress: nil, downloadBytesPerSecond: 0,
                                   uploadBytesPerSecond: 0, totalReceivedBytes: 0, totalSentBytes: 0),
            storage: StorageStatus(usedBytes: 0, totalBytes: 0, freeBytes: 0, usage: 0),
            bluetooth: [],
            nowPlaying: NowPlayingStatus(
                available: false,
                playing: false,
                title: nil,
                artist: nil,
                album: nil,
                app: nil,
                duration: nil,
                elapsedTime: nil,
                artworkURL: nil,
                updatedAt: Int64(Date().timeIntervalSince1970 * 1000)
            )
        )
    }

    func requestSamples(_ sources: StatusSources) {
        let now = ProcessInfo.processInfo.systemUptime
        lock.lock()
        let system = sources.system && systemGate.begin(at: now)
        let devices = sources.devices && bluetoothGate.begin(at: now)
        let music = sources.music && musicGate.begin(at: now)
        lock.unlock()
        if system { queue.async { [weak self] in self?.sampleSystem(sources.metrics) } }
        if devices { bluetoothQueue.async { [weak self] in self?.sampleBluetoothNow() } }
        if music {
            nowPlayingQueue.async { [weak self] in
                guard let self else { return }
                self.updateNowPlaying(self.nowPlayingReader.read())
                self.lock.lock()
                self.musicGate.finish()
                self.lock.unlock()
            }
        }
    }

    func encodedSnapshot() -> Data {
        lock.lock()
        let value = snapshot
        lock.unlock()
        return (try? JSONEncoder().encode(value)) ?? Data("{}".utf8)
    }

    func artworkResponse() -> ArtworkResponse? {
        artworkStore.response()
    }

    func sendMediaCommand(_ command: String) -> Bool {
        guard ["previous", "toggle", "next"].contains(command) else { return false }
        lock.lock()
        let before = snapshot.nowPlaying
        lock.unlock()
        nowPlayingQueue.async { [weak self] in
            guard let self, self.nowPlayingReader.send(command: command) else { return }
            for _ in 0..<10 {
                Thread.sleep(forTimeInterval: 0.14)
                let value = self.nowPlayingReader.read()
                self.updateNowPlaying(value)
                let titleChanged = value.title != before.title
                let playbackChanged = value.playing != before.playing
                let restarted = command == "previous" &&
                    (value.elapsedTime ?? .greatestFiniteMagnitude) + 2 < (before.elapsedTime ?? 0)
                if titleChanged || (command == "toggle" && playbackChanged) || restarted { break }
            }
        }
        return true
    }

    func sendMediaSeek(_ position: Double) -> Bool {
        guard position.isFinite, position >= 0 else { return false }
        nowPlayingQueue.async { [weak self] in
            guard let self, self.nowPlayingReader.seek(to: position) else { return }
            Thread.sleep(forTimeInterval: 0.08)
            self.updateNowPlaying(self.nowPlayingReader.read())
        }
        return true
    }

    func playAlertSound(_ name: String) -> Bool {
        guard allowedAlertSounds.contains(name) else { return false }
        DispatchQueue.main.async {
            NSSound(named: NSSound.Name(name))?.play()
        }
        return true
    }

    private func sampleSystem(_ metrics: Set<SystemMetric>) {
        // Only this serial queue updates system fields. Leave Bluetooth and
        // playback untouched if either finishes while a sensor is being read.
        lock.lock()
        let previous = snapshot
        lock.unlock()

        var cpu = previous.cpu
        if metrics.contains(.cpu) {
            let usage = cpuReader.read()
            var load: Double = 0
            getloadavg(&load, 1)
            cpu = CPUStatus(usage: usage.total, systemUsage: usage.system, userUsage: usage.user,
                            cores: previous.cpu.cores, loadAverage: load)
        }
        let memory = metrics.contains(.memory) ? memoryReader.read() : previous.memory
        let gpu = metrics.contains(.gpu) ? gpuReader.read() : previous.gpu
        let battery = metrics.contains(.battery) ? batteryReader.read() : previous.battery
        let temperature = metrics.contains(.temperature) ? temperatureReader.read() : previous.temperature
        let network = metrics.contains(.network) ? networkReader.read() : previous.network
        let storage = metrics.contains(.storage) ? storageReader.read() : previous.storage

        lock.lock()
        snapshot = SystemStatus(
            timestamp: Int64(Date().timeIntervalSince1970 * 1000), host: previous.host,
            cpu: cpu, memory: memory, gpu: gpu, battery: battery, temperature: temperature,
            network: network, storage: storage, bluetooth: snapshot.bluetooth, nowPlaying: snapshot.nowPlaying
        )
        systemGate.finish()
        lock.unlock()
    }

    private func sampleBluetoothNow() {
        let value = bluetoothReader.read()
        lock.lock()
        snapshot.bluetooth = value
        bluetoothGate.finish()
        lock.unlock()
    }

    private func updateNowPlaying(_ value: NowPlayingStatus) {
        lock.lock()
        snapshot.nowPlaying = value
        lock.unlock()
    }
}

private final class StockService {
    private struct CachedQuote {
        let value: StockQuote
        let date: Date
    }

    private let defaultSymbol = "^KS11"
    private let allowedSymbols: Set<String> = ["^KS11", "^KQ11", "^GSPC", "^IXIC", "AAPL", "MSFT", "NVDA", "TSLA", "005930.KS", "000660.KS"]
    private let displaySymbols = [
        "^KS11": "KOSPI.KS",
        "^KQ11": "KOSDAQ.KS",
        "^GSPC": "S&P 500",
        "^IXIC": "NASDAQ",
    ]
    private let names = [
        "^KS11": "KOSPI Composite",
        "^KQ11": "KOSDAQ Composite",
        "^GSPC": "S&P 500 Index",
        "^IXIC": "NASDAQ Composite",
        "AAPL": "Apple Inc.",
        "MSFT": "Microsoft Corporation",
        "NVDA": "NVIDIA Corporation",
        "TSLA": "Tesla, Inc.",
        "005930.KS": "Samsung Electronics",
        "000660.KS": "SK hynix",
    ]
    private let lock = NSLock()
    private var cached: [String: CachedQuote] = [:]
    private var inFlight: Set<String> = []
    private var waiters: [String: [(Data) -> Void]] = [:]

    func quotes(symbol requestedSymbol: String?, completion: @escaping (Data) -> Void) {
        let symbol = requestedSymbol.flatMap { allowedSymbols.contains($0) ? $0 : nil } ?? defaultSymbol
        lock.lock()
        if let cachedQuote = cached[symbol], Date().timeIntervalSince(cachedQuote.date) < 5 * 60 {
            let data = encode(cachedQuote.value)
            lock.unlock()
            completion(data)
            return
        }
        waiters[symbol, default: []].append(completion)
        if inFlight.contains(symbol) {
            lock.unlock()
            return
        }
        inFlight.insert(symbol)
        lock.unlock()

        let encodedSymbol = symbol.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? symbol
        guard let url = URL(string: "https://query2.finance.yahoo.com/v8/finance/chart/\(encodedSymbol)?interval=5m&range=1d") else {
            finish(symbol: symbol, quote: nil)
            return
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 6)
        request.setValue("Mozilla/5.0 (Macintosh; Apple Silicon Mac OS X) AppleWebKit/605.1.15", forHTTPHeaderField: "User-Agent")
        URLSession.shared.dataTask(with: request) { [weak self] data, _, _ in
            guard let self else { return }
            let quote = data.flatMap { self.parse(symbol: symbol, data: $0) }
            self.finish(symbol: symbol, quote: quote)
        }.resume()
    }

    private func finish(symbol: String, quote: StockQuote?) {
        lock.lock()
        if let quote {
            cached[symbol] = CachedQuote(value: quote, date: Date())
        }
        let value = cached[symbol]?.value ?? fallback(symbol: symbol)
        let data = encode(value)
        let completions = waiters.removeValue(forKey: symbol) ?? []
        inFlight.remove(symbol)
        lock.unlock()
        completions.forEach { $0(data) }
    }

    private func fallback(symbol: String) -> StockQuote {
        StockQuote(
            symbol: displaySymbols[symbol] ?? symbol,
            name: names[symbol] ?? symbol,
            price: nil,
            change: nil,
            changePercent: nil,
            currency: symbol.hasSuffix(".KS") || symbol == "^KS11" || symbol == "^KQ11" ? "KRW" : "USD",
            history: []
        )
    }

    private func parse(symbol: String, data: Data) -> StockQuote? {
        guard let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let chart = root["chart"] as? [String: Any],
              let first = (chart["result"] as? [[String: Any]])?.first,
              let meta = first["meta"] as? [String: Any] else { return nil }
        let price = (meta["regularMarketPrice"] as? NSNumber)?.doubleValue
        let previous = (meta["chartPreviousClose"] as? NSNumber)?.doubleValue
            ?? (meta["previousClose"] as? NSNumber)?.doubleValue
        let change = price.flatMap { current in previous.map { current - $0 } }
        let changePercent = price.flatMap { current in
            previous.flatMap { prior in prior == 0 ? nil : ((current - prior) / prior) * 100 }
        }
        let indicators = first["indicators"] as? [String: Any]
        let quote = (indicators?["quote"] as? [[String: Any]])?.first
        let history = (quote?["close"] as? [Any])?.compactMap { ($0 as? NSNumber)?.doubleValue }.suffix(48) ?? []
        return StockQuote(
            symbol: displaySymbols[symbol] ?? symbol,
            name: names[symbol] ?? symbol,
            price: price,
            change: change,
            changePercent: changePercent,
            currency: (meta["currency"] as? String) ?? "KRW",
            history: Array(history)
        )
    }

    private func encode(_ quote: StockQuote) -> Data {
        (try? JSONEncoder().encode([quote])) ?? Data("[]".utf8)
    }
}

// Fixed provider and city. No request parameter can change the destination
// or carry client coordinates. Coalesce duplicate widgets and keep one sample.
private final class WeatherService {
    private let endpoint = URL(string: "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&forecast_days=2&timezone=Asia%2FSeoul")!
    private var cached: Data?
    private var nextRefresh = Date.distantPast
    private let queue = DispatchQueue(label: "desktop-dashboard.weather", qos: .utility)
    private var waiters: [(Data?) -> Void] = []

    func forecast(completion: @escaping (Data?) -> Void) {
        queue.async {
            if Date() < self.nextRefresh {
                completion(self.cached)
                return
            }
            guard self.waiters.count < 32 else {
                completion(self.cached)
                return
            }
            self.waiters.append(completion)
            guard self.waiters.count == 1 else { return }
            let request = URLRequest(url: self.endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 6)
            URLSession.shared.dataTask(with: request) { data, response, _ in
                self.queue.async {
                    if let data, data.count < 512_000,
                       (response as? HTTPURLResponse)?.statusCode == 200,
                       let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                       json["current"] != nil, json["hourly"] != nil {
                        self.cached = data
                        self.nextRefresh = Date().addingTimeInterval(15 * 60)
                    } else {
                        self.nextRefresh = Date().addingTimeInterval(60)
                    }
                    let pending = self.waiters
                    self.waiters.removeAll()
                    pending.forEach { $0(self.cached) }
                }
            }.resume()
        }
    }
}

private final class HTTPServer {
    private let root: URL
    private let metrics: MetricStore
    private let stocks = StockService()
    private let weather = WeatherService()
    private let appLauncher = AppLauncher()
    private let queue = DispatchQueue(label: "desktop-dashboard.http", qos: .utility)
    private var listener: NWListener?

    init(root: URL, metrics: MetricStore) {
        self.root = root.standardizedFileURL
        self.metrics = metrics
    }

    func start() throws {
        let parameters = NWParameters.tcp
        parameters.allowLocalEndpointReuse = true
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: dashboardPort)!)
        let listener = try NWListener(using: parameters)
        listener.newConnectionHandler = { [weak self] connection in self?.handle(connection) }
        listener.stateUpdateHandler = { state in
            if case let .failed(error) = state {
                fputs("Oh My Ambient server failed: \(error)\n", stderr)
                exit(1)
            }
        }
        self.listener = listener
        listener.start(queue: queue)
        print("Oh My Ambient: http://127.0.0.1:\(dashboardPort)")
    }

    private func handle(_ connection: NWConnection) {
        connection.start(queue: queue)
        connection.receive(minimumIncompleteLength: 1, maximumLength: 32_768) { [weak self] data, _, _, _ in
            guard let self, let data, let rawRequest = String(data: data, encoding: .utf8),
                  let request = DashboardHTTPPolicy.parseHead(rawRequest) else {
                self?.send(connection, status: "400 Bad Request", type: "text/plain", body: Data("Bad request".utf8))
                return
            }
            guard DashboardHTTPPolicy.allows(request) else {
                self.send(connection, status: "403 Forbidden", type: "text/plain; charset=utf-8", body: Data("Forbidden".utf8))
                return
            }
            let method = request.method
            guard method == "GET" || method == "POST" else {
                self.send(connection, status: "405 Method Not Allowed", type: "text/plain", body: Data("Method not allowed".utf8))
                return
            }
            let target = request.target
            let components = URLComponents(string: "http://127.0.0.1\(target)")
            let path = components?.path ?? "/"
            var query: [String: String] = [:]
            for item in components?.queryItems ?? [] {
                if let value = item.value { query[item.name] = value }
            }
            self.route(method: method, path: path, query: query, connection: connection)
        }
    }

    private func route(method: String, path: String, query: [String: String], connection: NWConnection) {
        switch path {
        case "/health":
            send(connection, type: "text/plain; charset=utf-8", body: Data("ok".utf8))
        case "/api/status":
            guard method == "GET", let sources = StatusSources(query) else {
                send(connection, status: "400 Bad Request", type: "text/plain; charset=utf-8", body: Data("Invalid sample request".utf8))
                return
            }
            metrics.requestSamples(sources)
            send(connection, type: "application/json; charset=utf-8", body: metrics.encodedSnapshot(), cache: "no-store")
        case "/api/artwork":
            guard method == "GET", let artwork = metrics.artworkResponse() else {
                send(connection, status: "404 Not Found", type: "text/plain; charset=utf-8", body: Data("Artwork not found".utf8))
                return
            }
            send(connection, type: artwork.mimeType, body: artwork.data, cache: "public, max-age=31536000, immutable")
        case "/api/media/previous", "/api/media/toggle", "/api/media/next":
            guard method == "POST" else {
                send(connection, status: "405 Method Not Allowed", type: "text/plain; charset=utf-8", body: Data("Method not allowed".utf8))
                return
            }
            let command = String(path.split(separator: "/").last ?? "")
            guard metrics.sendMediaCommand(command) else {
                send(connection, status: "400 Bad Request", type: "application/json; charset=utf-8", body: Data("{\"ok\":false}".utf8))
                return
            }
            send(connection, status: "202 Accepted", type: "application/json; charset=utf-8", body: Data("{\"ok\":true}".utf8), cache: "no-store")
        case "/api/media/seek":
            guard method == "POST",
                  let rawPosition = query["position"],
                  let position = Double(rawPosition),
                  position.isFinite,
                  position >= 0,
                  metrics.sendMediaSeek(position) else {
                send(connection, status: "400 Bad Request", type: "application/json; charset=utf-8", body: Data("{\"ok\":false}".utf8))
                return
            }
            send(connection, status: "202 Accepted", type: "application/json; charset=utf-8", body: Data("{\"ok\":true}".utf8), cache: "no-store")
        case "/api/alert/sound":
            guard method == "POST",
                  let soundName = query["name"],
                  metrics.playAlertSound(soundName) else {
                send(connection, status: "400 Bad Request", type: "application/json; charset=utf-8", body: Data("{\"ok\":false}".utf8))
                return
            }
            send(connection, status: "202 Accepted", type: "application/json; charset=utf-8", body: Data("{\"ok\":true}".utf8), cache: "no-store")
        case "/api/apps/open":
            guard method == "POST", appLauncher.requestOpen(query["target"]) else {
                send(connection, status: "400 Bad Request", type: "application/json; charset=utf-8", body: Data("{\"ok\":false}".utf8))
                return
            }
            send(connection, status: "202 Accepted", type: "application/json; charset=utf-8", body: Data("{\"ok\":true}".utf8), cache: "no-store")
        case "/api/weather":
            guard method == "GET", query.isEmpty else {
                send(connection, status: "400 Bad Request", type: "application/json", body: Data("{}".utf8))
                return
            }
            weather.forecast { [weak self] data in
                self?.send(connection, status: data == nil ? "503 Service Unavailable" : "200 OK",
                           type: "application/json; charset=utf-8", body: data ?? Data("{}".utf8))
            }
        case "/api/stocks":
            stocks.quotes(symbol: query["symbol"]) { [weak self] data in
                self?.send(connection, type: "application/json; charset=utf-8", body: data, cache: "no-store")
            }
        default:
            serveStatic(path, connection: connection)
        }
    }

    private func serveStatic(_ requestPath: String, connection: NWConnection) {
        let relative = requestPath == "/" ? "index.html" : String(requestPath.dropFirst())
        guard !relative.contains("..") else {
            send(connection, status: "403 Forbidden", type: "text/plain", body: Data("Forbidden".utf8))
            return
        }
        let file = root.appendingPathComponent(relative).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            send(connection, status: "404 Not Found", type: "text/plain; charset=utf-8", body: Data("Not found".utf8))
            return
        }
        send(connection, type: contentType(for: file.pathExtension), body: data, cache: "no-cache")
    }

    private func contentType(for extensionName: String) -> String {
        switch extensionName.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        default: return "application/octet-stream"
        }
    }

    private func send(
        _ connection: NWConnection,
        status: String = "200 OK",
        type: String,
        body: Data,
        cache: String = "no-store"
    ) {
        let contentSecurityPolicy = "default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
        let header = "HTTP/1.1 \(status)\r\nContent-Type: \(type)\r\nContent-Length: \(body.count)\r\nCache-Control: \(cache)\r\nContent-Security-Policy: \(contentSecurityPolicy)\r\nCross-Origin-Resource-Policy: same-origin\r\nPermissions-Policy: camera=(), microphone=(), geolocation=()\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nConnection: close\r\n\r\n"
        var response = Data(header.utf8)
        response.append(body)
        connection.send(content: response, completion: .contentProcessed { _ in connection.cancel() })
    }
}

let commandArguments = Array(CommandLine.arguments.dropFirst())
let staticRoot = commandArguments.first
    .map { URL(fileURLWithPath: $0, isDirectory: true) }
    ?? URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent("local-dist", isDirectory: true)
let nowPlayingScriptPath = commandArguments.count > 1 ? commandArguments[1] : nil

guard FileManager.default.fileExists(atPath: staticRoot.appendingPathComponent("index.html").path) else {
    fputs("Oh My Ambient static build not found at \(staticRoot.path)\n", stderr)
    exit(2)
}

private let metrics = MetricStore(nowPlayingScriptPath: nowPlayingScriptPath)
private let server = HTTPServer(root: staticRoot, metrics: metrics)
do {
    try server.start()
    dispatchMain()
} catch {
    fputs("Oh My Ambient could not start: \(error)\n", stderr)
    exit(1)
}
