import AppKit

guard CommandLine.arguments.count > 2 else { exit(1) }
let input = CommandLine.arguments[1]
let output = CommandLine.arguments[2]
let pixelSize = 1024
let size = NSSize(width: pixelSize, height: pixelSize)
guard let source = NSImage(contentsOfFile: input) else { exit(2) }
guard let representation = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: pixelSize,
    pixelsHigh: pixelSize,
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
) else { exit(3) }
representation.size = size

NSGraphicsContext.saveGraphicsState()
guard let context = NSGraphicsContext(bitmapImageRep: representation) else { exit(4) }
NSGraphicsContext.current = context
context.imageInterpolation = .high
source.draw(in: NSRect(origin: .zero, size: size), from: .zero, operation: .copy, fraction: 1)
context.flushGraphics()
NSGraphicsContext.restoreGraphicsState()

guard let png = representation.representation(using: .png, properties: [:]) else { exit(5) }
try png.write(to: URL(fileURLWithPath: output))
