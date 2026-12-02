// Approved transparent originals -> 360px album cells; retain the full frame.
// swift scripts/make-album-fill.swift assets/astro/album-fill assets/art/fill
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 3 else { fatalError("Pass source and destination folders, optionally asset names") }
let source = URL(fileURLWithPath: args[1]), destination = URL(fileURLWithPath: args[2])
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)
let names = args.count > 3 ? Array(args.dropFirst(3)) : ["odung-onigiri", "odung-bread", "odung-strawberry", "perpeng-noodle", "perpeng-egg", "perpeng-icecream"]
for name in names {
    let input = source.appendingPathComponent("fill-\(name).png")
    guard let data = CGImageSourceCreateWithURL(input as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(data, 0, nil),
          let space = CGColorSpace(name: CGColorSpace.sRGB),
          let context = CGContext(data: nil, width: 360, height: 360, bitsPerComponent: 8, bytesPerRow: 360 * 4, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    else { fatalError("Cannot read \(input.lastPathComponent)") }
    context.interpolationQuality = .high
    context.draw(image, in: CGRect(x: 0, y: 0, width: 360, height: 360))
    let output = destination.appendingPathComponent("\(name)-v1.png")
    guard let rendered = context.makeImage(), let target = CGImageDestinationCreateWithURL(output as CFURL, UTType.png.identifier as CFString, 1, nil) else { fatalError("Cannot render \(name)") }
    CGImageDestinationAddImage(target, rendered, nil)
    guard CGImageDestinationFinalize(target) else { fatalError("Cannot save \(name)") }
    print(output.lastPathComponent)
}
