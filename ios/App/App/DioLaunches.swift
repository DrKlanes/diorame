import Foundation

/// The files the system hands to the app («Open with Diorame» in Files, a .dior tapped in another app), kept until the
/// page asks for them: with the app closed they arrive before the page exists. The page takes them through DioFilesPlugin
/// and treats them like the desktop's launch queue (src/platform/native/launch.ts → utils/launchConsumer.ts).
final class DioLaunches {
    static let shared = DioLaunches()
    static let arrived = Notification.Name("DioLaunchArrived")

    private var pending: [[String: Any]] = []
    private let lock = NSLock()

    /// True when the URL is a file for the app; false for anything else (a link), which stays Capacitor's.
    @discardableResult
    func receive(_ url: URL) -> Bool {
        guard url.isFileURL else { return false }
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let bookmark = try? DioFileAccess.bookmark(of: url) else {
            NSLog("[Diorame] a launched file could not be kept: %@", url.lastPathComponent)
            return true
        }
        lock.lock()
        pending.append(["bookmark": bookmark, "name": url.lastPathComponent])
        lock.unlock()
        NotificationCenter.default.post(name: DioLaunches.arrived, object: nil)
        return true
    }

    func take() -> [[String: Any]] {
        lock.lock()
        defer { lock.unlock() }
        let all = pending
        pending = []
        return all
    }
}
