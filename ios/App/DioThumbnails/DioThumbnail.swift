import Foundation

/// The picture a .dior carries of itself: `meta.thumbnail`, a data: URL (WebP or JPEG, 256 px on its long side) that
/// Diorame writes at the very start of the file (src/utils/projectMeta.ts). Only that start is read: a drawing can be
/// 150 MB and a thumbnail is asked for every file of a folder.
/// Compiled into the thumbnail extension and into the app (whose self-test checks it against a real file).
enum DioThumbnail {
    static let lookIn = 512 * 1024

    static func picture(of url: URL) -> Data? {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let file = try? FileHandle(forReadingFrom: url) else { return nil }
        defer { try? file.close() }
        guard let head = try? file.read(upToCount: lookIn), !head.isEmpty else { return nil }
        return picture(in: head)
    }

    /// nil when there is none in these bytes: a file from before thumbnails, or not a .dior at all.
    static func picture(in head: Data) -> Data? {
        guard let key = head.range(of: Data("\"thumbnail\"".utf8)) else { return nil }
        var at = key.upperBound
        func skipSpaces() { while at < head.endIndex, head[at] == 0x20 || head[at] == 0x0A || head[at] == 0x0D || head[at] == 0x09 { at += 1 } }
        skipSpaces()
        guard at < head.endIndex, head[at] == UInt8(ascii: ":") else { return nil }
        at += 1
        skipSpaces()
        guard at < head.endIndex, head[at] == UInt8(ascii: "\"") else { return nil }
        at += 1
        // The value runs to the next quote: a data: URL in base64 holds no quote and no backslash.
        guard let end = head[at...].firstIndex(of: UInt8(ascii: "\"")) else { return nil }
        let value = head[at..<end]
        guard value.starts(with: Data("data:image/".utf8)),
              let marker = value.range(of: Data(";base64,".utf8)) else { return nil }
        return Data(base64Encoded: Data(value[marker.upperBound...]))
    }
}
