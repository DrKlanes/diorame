import Foundation

/// A file or a folder of the user's as the page names it (src/platform/native/handles.ts): the bookmark of something the
/// user picked, and the way down from it when that something is a folder. The page keeps the bookmark (in IndexedDB too),
/// so nothing has to be remembered here between two calls, or between two runs of the app.
struct DioNode {
    let bookmark: Data
    let rel: [String]

    /// From what the page sent: { bookmark: base64, rel: [name, ...] }. nil if it is not that.
    init?(_ any: Any?) {
        guard let dict = any as? [String: Any], let text = dict["bookmark"] as? String,
              let data = Data(base64Encoded: text), !data.isEmpty else { return nil }
        let rel = dict["rel"] as? [String] ?? []
        guard rel.allSatisfy(DioFileAccess.isPlainName) else { return nil }
        self.bookmark = data
        self.rel = rel
    }
}

enum DioFileError: Error {
    case unreachable
    case badName
    case notFound
    case exists
    case mismatch
    case failed(String)

    /// The code the page reads (src/platform/native/handles.ts).
    var code: String {
        switch self {
        case .unreachable: return "Unreachable"
        case .badName: return "BadName"
        case .notFound: return "NotFound"
        case .exists: return "Exists"
        case .mismatch: return "TypeMismatch"
        case .failed: return "Failed"
        }
    }

    var message: String {
        if case .failed(let why) = self { return why }
        return code
    }
}

/// Access to the user's files, wherever they are (On My iPad, iCloud Drive, another provider): always inside the security
/// scope the bookmark carries, and always through a file coordinator, so that a file still in the cloud is brought down
/// first and nothing is read or written while its provider is syncing it.
enum DioFileAccess {
    /// One name of a file or folder: never a path, never «.» or «..».
    static func isPlainName(_ name: String) -> Bool {
        !name.isEmpty && name != "." && name != ".." && !name.contains("/") && !name.contains("\0")
    }

    /// Must be called while the URL can be reached (inside its security scope, if it has one).
    static func bookmark(of url: URL) throws -> String {
        try url.bookmarkData(options: .minimalBookmark, includingResourceValuesForKeys: nil, relativeTo: nil).base64EncodedString()
    }

    /// Runs `body` with the node's URL, inside its security scope. `fresh` is a new bookmark when the system says the one
    /// the page holds is getting old.
    static func with<T>(_ node: DioNode, _ body: (_ url: URL, _ fresh: String?) throws -> T) throws -> T {
        var stale = false
        guard let root = try? URL(resolvingBookmarkData: node.bookmark, options: [], relativeTo: nil, bookmarkDataIsStale: &stale) else {
            throw DioFileError.unreachable
        }
        // A bookmark follows its file, also into «Recently Deleted»: a drawing written there would go with it.
        guard !root.pathComponents.contains(".Trash") else { throw DioFileError.unreachable }
        let scoped = root.startAccessingSecurityScopedResource()
        defer { if scoped { root.stopAccessingSecurityScopedResource() } }
        var url = root
        for part in node.rel { url.appendPathComponent(part) }
        let fresh: String? = stale ? (try? bookmark(of: root)) : nil
        return try body(url, fresh)
    }

    static func read(_ url: URL, _ body: (URL) throws -> Void) throws {
        var coordination: NSError?
        var inner: Error?
        NSFileCoordinator(filePresenter: nil).coordinate(readingItemAt: url, options: [], error: &coordination) { at in
            do { try body(at) } catch { inner = error }
        }
        if let coordination { throw coordination }
        if let inner { throw inner }
    }

    static func write(_ url: URL, _ body: (URL) throws -> Void) throws {
        var coordination: NSError?
        var inner: Error?
        NSFileCoordinator(filePresenter: nil).coordinate(writingItemAt: url, options: .forReplacing, error: &coordination) { at in
            do { try body(at) } catch { inner = error }
        }
        if let coordination { throw coordination }
        if let inner { throw inner }
    }

    /// Never over something that is already there.
    static func move(_ from: URL, to: URL) throws {
        guard !FileManager.default.fileExists(atPath: to.path) else { throw DioFileError.exists }
        var coordination: NSError?
        var inner: Error?
        let coordinator = NSFileCoordinator(filePresenter: nil)
        coordinator.coordinate(writingItemAt: from, options: .forMoving, writingItemAt: to, options: .forReplacing, error: &coordination) { a, b in
            do {
                try FileManager.default.moveItem(at: a, to: b)
                coordinator.item(at: a, didMoveTo: b)
            } catch { inner = error }
        }
        if let coordination { throw coordination }
        if let inner { throw inner }
    }

    /// The file's whole content becomes that of `source`. First the safe way (a finished copy takes the file's place in
    /// one step); where the system does not allow that for a file picked alone, byte by byte over the file itself.
    /// Returns which of the two it was.
    static func replace(_ url: URL, with source: URL) throws -> String {
        var how = "replace"
        try write(url) { at in
            let files = FileManager.default
            var from = source
            var holder: URL?
            defer { if let holder { try? files.removeItem(at: holder) } }
            if files.fileExists(atPath: at.path),
               let made = try? files.url(for: .itemReplacementDirectory, in: .userDomainMask, appropriateFor: at, create: true) {
                holder = made
                let staged = made.appendingPathComponent(at.lastPathComponent)
                do {
                    try files.moveItem(at: source, to: staged)
                    from = staged
                    _ = try files.replaceItemAt(at, withItemAt: staged)
                    return
                } catch { /* falls to the copy below, from wherever the new content is now */ }
            }
            guard files.fileExists(atPath: from.path) else { throw DioFileError.failed("the new content was lost before it could be written") }
            how = "inPlace"
            try overwrite(at, from: from)
        }
        return how
    }

    private static func overwrite(_ url: URL, from source: URL) throws {
        let files = FileManager.default
        if !files.fileExists(atPath: url.path), !files.createFile(atPath: url.path, contents: nil) {
            throw DioFileError.failed("the file could not be created")
        }
        let input = try FileHandle(forReadingFrom: source)
        defer { try? input.close() }
        let output = try FileHandle(forWritingTo: url)
        defer { try? output.close() }
        try output.truncate(atOffset: 0)
        while true {
            let piece = try input.read(upToCount: 1 << 20) ?? Data()
            if piece.isEmpty { break }
            try output.write(contentsOf: piece)
        }
        try output.synchronize()
    }

    /// Size, date and kind, as the page's stat() and the folder's listing give them.
    static func facts(_ url: URL) throws -> [String: Any] {
        let values = try url.resourceValues(forKeys: [.isDirectoryKey, .fileSizeKey, .contentModificationDateKey])
        return [
            "name": url.lastPathComponent,
            "kind": values.isDirectory == true ? "directory" : "file",
            "size": values.fileSize ?? 0,
            "lastModified": Int64((values.contentModificationDate ?? Date()).timeIntervalSince1970 * 1000)
        ]
    }

    /// A folder of the app's own for files in transit (tmp/<name>): what the page is about to read, or is writing.
    static func transit(_ name: String) -> URL {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(name, isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    /// Path components with every link resolved: what two URLs are compared by.
    static func parts(_ url: URL) -> [String] {
        url.resolvingSymlinksInPath().standardizedFileURL.pathComponents
    }
}
