// Minimal read-only AppleSMC client. The structure layout and selector values
// follow Stats' MIT-licensed SMC implementation (github.com/exelban/stats).

import Foundation
import IOKit

private struct DashboardSMCKeyData {
    typealias Bytes = (UInt8, UInt8, UInt8, UInt8, UInt8, UInt8, UInt8, UInt8,
                       UInt8, UInt8, UInt8, UInt8, UInt8, UInt8, UInt8, UInt8,
                       UInt8, UInt8, UInt8, UInt8, UInt8, UInt8, UInt8, UInt8,
                       UInt8, UInt8, UInt8, UInt8, UInt8, UInt8, UInt8, UInt8)

    struct Version {
        var major: UInt8 = 0
        var minor: UInt8 = 0
        var build: UInt8 = 0
        var reserved: UInt8 = 0
        var release: UInt16 = 0
    }

    struct LimitData {
        var version: UInt16 = 0
        var length: UInt16 = 0
        var cpuPLimit: UInt32 = 0
        var gpuPLimit: UInt32 = 0
        var memPLimit: UInt32 = 0
    }

    struct KeyInfo {
        var dataSize: IOByteCount32 = 0
        var dataType: UInt32 = 0
        var dataAttributes: UInt8 = 0
    }

    var key: UInt32 = 0
    var vers = Version()
    var pLimitData = LimitData()
    var keyInfo = KeyInfo()
    var padding: UInt16 = 0
    var result: UInt8 = 0
    var status: UInt8 = 0
    var data8: UInt8 = 0
    var data32: UInt32 = 0
    var bytes: Bytes = (0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
}

final class DashboardSMCReader {
    private var connection: io_connect_t = 0
    private var missingKeys = Set<String>()
    // The fixed sensor list bounds this cache. Cache only the format, never a reading.
    private var formats: [String: (id: UInt32, size: IOByteCount32, type: String)] = [:]

    init() {
        var iterator: io_iterator_t = 0
        guard IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching("AppleSMC"), &iterator) == KERN_SUCCESS else { return }
        defer { IOObjectRelease(iterator) }
        let service = IOIteratorNext(iterator)
        guard service != 0 else { return }
        defer { IOObjectRelease(service) }
        guard IOServiceOpen(service, mach_task_self_, 0, &connection) == KERN_SUCCESS else { connection = 0; return }
    }

    deinit {
        if connection != 0 { IOServiceClose(connection) }
    }

    func value(for key: String) -> Double? {
        guard connection != 0, key.utf8.count == 4, !missingKeys.contains(key) else { return nil }
        var input = DashboardSMCKeyData()
        var output = DashboardSMCKeyData()
        if formats[key] == nil {
            input.key = key.utf8.reduce(0) { ($0 << 8) | UInt32($1) }
            input.data8 = 9
            guard call(input: &input, output: &output) == KERN_SUCCESS, output.keyInfo.dataSize > 0 else {
                missingKeys.insert(key)
                return nil
            }
            formats[key] = (input.key, output.keyInfo.dataSize, fourCharacterString(output.keyInfo.dataType))
        }
        guard let format = formats[key] else { return nil }
        let size = Int(min(format.size, 32))
        input.key = format.id
        input.keyInfo.dataSize = format.size
        input.data8 = 5
        output = DashboardSMCKeyData()
        guard call(input: &input, output: &output) == KERN_SUCCESS, output.result == 0 else {
            formats.removeValue(forKey: key)
            return nil
        }
        var bytes = [UInt8](repeating: 0, count: 32)
        withUnsafeBytes(of: output.bytes) { source in
            bytes.withUnsafeMutableBytes { destination in destination.copyBytes(from: source.prefix(size)) }
        }
        guard bytes.prefix(size).contains(where: { $0 != 0 }) else { return nil }
        return decode(bytes: bytes, type: format.type)
    }

    private func call(input: inout DashboardSMCKeyData, output: inout DashboardSMCKeyData) -> kern_return_t {
        let inputSize = MemoryLayout<DashboardSMCKeyData>.stride
        var outputSize = inputSize
        return IOConnectCallStructMethod(connection, 2, &input, inputSize, &output, &outputSize)
    }

    private func fourCharacterString(_ value: UInt32) -> String {
        String(bytes: [UInt8(value >> 24), UInt8((value >> 16) & 0xff), UInt8((value >> 8) & 0xff), UInt8(value & 0xff)], encoding: .ascii) ?? ""
    }

    private func decode(bytes: [UInt8], type: String) -> Double? {
        let unsigned16 = Double((UInt16(bytes[0]) << 8) | UInt16(bytes[1]))
        switch type {
        case "ui8 ": return Double(bytes[0])
        case "ui16": return unsigned16
        case "ui32": return Double((UInt32(bytes[0]) << 24) | (UInt32(bytes[1]) << 16) | (UInt32(bytes[2]) << 8) | UInt32(bytes[3]))
        case "sp1e": return unsigned16 / 16_384
        case "sp3c": return unsigned16 / 4_096
        case "sp4b": return unsigned16 / 2_048
        case "sp5a": return unsigned16 / 1_024
        case "sp69": return unsigned16 / 512
        case "sp78": return unsigned16 / 256
        case "sp87": return unsigned16 / 128
        case "sp96": return unsigned16 / 64
        case "spa5": return unsigned16 / 32
        case "spb4": return unsigned16 / 16
        case "spf0": return unsigned16
        case "fpe2": return Double((Int(bytes[0]) << 6) + (Int(bytes[1]) >> 2))
        case "flt ":
            var floatValue: Float = 0
            withUnsafeMutableBytes(of: &floatValue) { destination in destination.copyBytes(from: bytes.prefix(4)) }
            return floatValue.isFinite ? Double(floatValue) : nil
        default: return nil
        }
    }
}
