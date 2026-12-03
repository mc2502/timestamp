// 승인한 1024px 원본을 앱 크기로 내보낸다. 원본의 색·구도·투명도를 유지한다.
// swiftc -O scripts/make-samgun-art.swift -o /tmp/make-samgun-art && /tmp/make-samgun-art
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let source = root.appendingPathComponent("assets/astro/samgun/review-v3/refined")
var items: [(String, String, Int)] = [
    ("hero", "art/samgun-hero.png", 480),
    ("empty", "art/samgun-empty.png", 320),
    ("album", "art/album/samgun.png", 192),
    ("face", "mascots/samgun-calendar-face-v1.png", 192),
    ("birthday-cake", "art/birthday/samgun-cake-v1.png", 288),
    ("stamp-calendar-miss", "art/calendar/samgun-incomplete-v1.png", 136),
    ("stamp-birthday", "art/birthday/samgun-stamp-v1.png", 120),
    ("stamp-toast", "art/stamp/samgun-smile.png", 120),
    ("pose-camera", "mascots/samgun-camera-v1.png", 384),
    ("send", "art/send/samgun-v1.png", 384),
]
for meal in ["breakfast", "lunch", "dinner", "snack", "full"] {
    items.append(("meal-\(meal)", "art/meal/samgun-\(meal).png", 288))
}
for face in ["smile", "wink"] {
    items.append(("stamp-calendar-\(face)", "art/calendar/samgun-complete-\(face)-v1.png", 136))
}
// bench 원본은 최종 승인 때 파란 매트의 팔굽혀펴기로 바뀌었다. 가슴 운동 자리에 사용한다.
for (original, name) in [("cheer", "summary"), ("coach", "pt"), ("gym-bag", "solo"),
                         ("hooray", "fullbody"), ("running", "running"), ("stairs", "stairs"),
                         ("barbell", "strength"), ("bench", "chest"), ("dumbbell", "arms")] {
    items.append(("pose-\(original)", "poses/samgun-\(name).png", 384))
}
for food in ["gimbap", "hotdog", "tteokbokki", "bungeoppang", "waffle", "donut", "salad",
             "yogurt", "chicken-skewer", "apple", "blueberry", "kiwi", "chestnut"] {
    items.append(("fill-\(food)", "art/fill/samgun-\(food)-v1.png", 360))
}
precondition(items.count == 39)
for (name, path, size) in items {
    let input = source.appendingPathComponent("samgun-\(name).png")
    guard let data = CGImageSourceCreateWithURL(input as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(data, 0, nil) else { fatalError("원본 없음: \(input.path)") }
    precondition(image.width == 1024 && image.height == 1024)
    let context = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: size * 4,
                            space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.interpolationQuality = .high
    context.draw(image, in: CGRect(x: 0, y: 0, width: size, height: size))
    let output = root.appendingPathComponent("assets/\(path)")
    try FileManager.default.createDirectory(at: output.deletingLastPathComponent(), withIntermediateDirectories: true)
    let destination = CGImageDestinationCreateWithURL(output as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(destination, context.makeImage()!, nil)
    precondition(CGImageDestinationFinalize(destination))
}
print("삼군이 그림 \(items.count)장 내보내기 완료")
