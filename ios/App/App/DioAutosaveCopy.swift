import Foundation
import Capacitor

/// The safe copy of the autosave (src/utils/autosaveCopy.ts): one file of the app's own, outside the web view's storage,
/// which the system may empty on its own. Application Support: not shown in Files, kept in the device's backups.
enum DioAutosaveCopy {
    static var file: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let dir = base.appendingPathComponent("autosave", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("autosave.json")
    }
}

extension DioFilesPlugin {
    /// A finished write (beginWrite / appendWrite) becomes the copy, in one step: never a half-written one.
    @objc func keepCopy(_ call: CAPPluginCall) {
        guard let staged = staged(call) else { call.reject("BadName", "BadName"); return }
        let file = DioAutosaveCopy.file
        do {
            if FileManager.default.fileExists(atPath: file.path) {
                _ = try FileManager.default.replaceItemAt(file, withItemAt: staged)
            } else {
                try FileManager.default.moveItem(at: staged, to: file)
            }
            call.resolve()
        } catch {
            try? FileManager.default.removeItem(at: staged)
            call.reject(error.localizedDescription, "Failed")
        }
    }

    /// Where the page can fetch the copy from, if there is one.
    @objc func copyPath(_ call: CAPPluginCall) {
        let file = DioAutosaveCopy.file
        call.resolve(FileManager.default.fileExists(atPath: file.path) ? ["path": file.path] : [:])
    }

    @objc func dropCopy(_ call: CAPPluginCall) {
        try? FileManager.default.removeItem(at: DioAutosaveCopy.file)
        call.resolve()
    }
}
