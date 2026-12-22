import UIKit
import UniformTypeIdentifiers
import Capacitor

/// The user's files for the page (src/platform/native/): the system's dialogs to open a drawing, to choose where a new
/// one is saved and to choose a folder; reading and writing what was chosen, now and in later runs (DioFileAccess); the
/// share sheet for what the app exports; and the files the system hands over (DioLaunches).
/// Nothing here deletes a file of the user's: a discard is a move (the page asks for it), as on the web.
@objc(DioFilesPlugin)
class DioFilesPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    let identifier = "DioFilesPlugin"
    let jsName = "DioFiles"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pickOpen", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pickSave", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pickFolder", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stat", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "child", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "release", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "beginWrite", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "appendWrite", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "commitWrite", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "abortWrite", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "move", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "relative", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "same", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeLaunches", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keepCopy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "copyPath", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dropCopy", returnType: CAPPluginReturnPromise)
    ]

    static let diorType = "com.dumaker.diorame.dior"
    private static let transits = ["dio-read", "dio-write", "dio-save", "dio-share"]

    private let work = DispatchQueue(label: "com.dumaker.diorame.files", attributes: .concurrent)
    /// The dialog on screen: its call, and the empty file a «save as» moves to the place chosen.
    private var picking: (call: CAPPluginCall, placeholder: URL?)?

    override public func load() {
        // What a run that ended badly left in transit.
        for name in DioFilesPlugin.transits {
            try? FileManager.default.removeItem(at: FileManager.default.temporaryDirectory.appendingPathComponent(name, isDirectory: true))
        }
        NotificationCenter.default.addObserver(forName: DioLaunches.arrived, object: nil, queue: nil) { [weak self] _ in
            self?.notifyListeners("launch", data: [:])
        }
    }

    // MARK: - Dialogs

    @objc func pickOpen(_ call: CAPPluginCall) {
        present(call) {
            let types = [UTType(DioFilesPlugin.diorType), UTType.json].compactMap { $0 }
            return UIDocumentPickerViewController(forOpeningContentTypes: types.isEmpty ? [UTType.data] : types, asCopy: false)
        }
    }

    @objc func pickFolder(_ call: CAPPluginCall) {
        present(call) { UIDocumentPickerViewController(forOpeningContentTypes: [UTType.folder], asCopy: false) }
    }

    /// «Save as»: an empty file with the name proposed is MOVED to where the user says (a move, and not a copy, is what
    /// leaves the app able to write that file afterwards). The page then writes the drawing over it.
    @objc func pickSave(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), DioFileAccess.isPlainName(name) else { call.reject("BadName", "BadName"); return }
        let holder = DioFileAccess.transit("dio-save").appendingPathComponent(UUID().uuidString, isDirectory: true)
        let placeholder = holder.appendingPathComponent(name)
        do {
            try FileManager.default.createDirectory(at: holder, withIntermediateDirectories: true)
            try Data().write(to: placeholder)
        } catch { call.reject(error.localizedDescription, "Failed"); return }
        // The dialog opens in the folder of the file the drawing is already saved in, when the page names it.
        var startIn: URL?
        if let node = DioNode(call.getObject("startIn")) {
            startIn = try? DioFileAccess.with(node) { url, _ in url.deletingLastPathComponent() }
        }
        present(call, placeholder: placeholder, startIn: startIn) {
            UIDocumentPickerViewController(forExporting: [placeholder], asCopy: false)
        }
    }

    private func present(_ call: CAPPluginCall, placeholder: URL? = nil, startIn: URL? = nil, _ make: @escaping () -> UIDocumentPickerViewController) {
        DispatchQueue.main.async {
            guard self.picking == nil, let host = self.bridge?.viewController else {
                self.discard(placeholder)
                call.reject("Busy", "Busy")
                return
            }
            let picker = make()
            picker.delegate = self
            picker.allowsMultipleSelection = false
            if let startIn { picker.directoryURL = startIn }
            self.picking = (call, placeholder)
            // Over a sheet still on screen (a share sheet, say): asked of the view under it, the dialog would never show
            // and this call would wait for ever, with every later one answered «Busy».
            var top = host
            while let above = top.presentedViewController, !above.isBeingDismissed { top = above }
            top.present(picker, animated: true)
        }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let (call, placeholder) = picking else { return }
        picking = nil
        discard(placeholder)
        guard let url = urls.first else { call.resolve(["cancelled": true]); return }
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        do {
            call.resolve(["bookmark": try DioFileAccess.bookmark(of: url), "name": url.lastPathComponent])
        } catch {
            call.reject("the place chosen cannot be remembered: \(error.localizedDescription)", "Unreachable")
        }
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        guard let (call, placeholder) = picking else { return }
        picking = nil
        discard(placeholder)
        call.resolve(["cancelled": true])
    }

    /// The folder made for a «save as» placeholder, whether the file left it or not.
    private func discard(_ placeholder: URL?) {
        if let placeholder { try? FileManager.default.removeItem(at: placeholder.deletingLastPathComponent()) }
    }

    // MARK: - What was picked

    /// Still there? Its name today, its kind, and a newer bookmark if the system offers one.
    @objc func check(_ call: CAPPluginCall) {
        run(call) { node in
            try DioFileAccess.with(node) { url, fresh in
                guard FileManager.default.fileExists(atPath: url.path) else { throw DioFileError.notFound }
                var out = try DioFileAccess.facts(url)
                if let fresh { out["bookmark"] = fresh }
                return out
            }
        }
    }

    @objc func stat(_ call: CAPPluginCall) {
        run(call) { node in
            try DioFileAccess.with(node) { url, _ in
                guard FileManager.default.fileExists(atPath: url.path) else { throw DioFileError.notFound }
                return try DioFileAccess.facts(url)
            }
        }
    }

    /// What a folder holds, one level: the page walks down itself, as it does on the web.
    @objc func list(_ call: CAPPluginCall) {
        run(call) { node in
            try DioFileAccess.with(node) { url, _ in
                let keys: [URLResourceKey] = [.isDirectoryKey, .fileSizeKey, .contentModificationDateKey]
                let found = try FileManager.default.contentsOfDirectory(at: url, includingPropertiesForKeys: keys, options: [.skipsHiddenFiles])
                return ["entries": found.compactMap { try? DioFileAccess.facts($0) }]
            }
        }
    }

    /// A file or folder inside a folder, by name; made empty if asked and it is not there.
    @objc func child(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), DioFileAccess.isPlainName(name) else { call.reject("BadName", "BadName"); return }
        let wantsFolder = call.getString("kind") == "directory"
        let create = call.getBool("create", false)
        run(call) { node in
            try DioFileAccess.with(node) { dir, _ in
                let url = dir.appendingPathComponent(name, isDirectory: wantsFolder)
                var isFolder: ObjCBool = false
                if FileManager.default.fileExists(atPath: url.path, isDirectory: &isFolder) {
                    guard isFolder.boolValue == wantsFolder else { throw DioFileError.mismatch }
                    return [:]
                }
                guard create else { throw DioFileError.notFound }
                if wantsFolder {
                    try FileManager.default.createDirectory(at: url, withIntermediateDirectories: false)
                } else {
                    try DioFileAccess.write(url) { at in try Data().write(to: at) }
                }
                return [:]
            }
        }
    }

    /// A copy of the file where the page can fetch it (never its bytes over the bridge: a drawing can be 150 MB).
    /// The page lets go of it with `release` as soon as it has it.
    @objc func read(_ call: CAPPluginCall) {
        run(call) { node in
            try DioFileAccess.with(node) { url, _ in
                let holder = DioFileAccess.transit("dio-read").appendingPathComponent(UUID().uuidString, isDirectory: true)
                try FileManager.default.createDirectory(at: holder, withIntermediateDirectories: true)
                let copy = holder.appendingPathComponent("file")
                var facts: [String: Any] = [:]
                do {
                    try DioFileAccess.read(url) { at in
                        try FileManager.default.copyItem(at: at, to: copy)
                        facts = try DioFileAccess.facts(at)
                    }
                } catch {
                    try? FileManager.default.removeItem(at: holder)
                    throw error
                }
                facts["path"] = copy.path
                return facts
            }
        }
    }

    @objc func release(_ call: CAPPluginCall) {
        if let path = call.getString("path") { removeTransit(URL(fileURLWithPath: path).deletingLastPathComponent(), in: "dio-read") }
        call.resolve()
    }

    // MARK: - Writing

    /// A write goes in pieces to a file of the app's own, and only a finished one takes the place of the user's file.
    @objc func beginWrite(_ call: CAPPluginCall) {
        let id = UUID().uuidString
        let made = FileManager.default.createFile(atPath: DioFileAccess.transit("dio-write").appendingPathComponent(id).path, contents: nil)
        guard made else { call.reject("no room to write", "Failed"); return }
        // A write that starts as the app leaves the screen (the autosave's copy) is given the time the system allows.
        DispatchQueue.main.async {
            var task = UIBackgroundTaskIdentifier.invalid
            task = UIApplication.shared.beginBackgroundTask(withName: "diorame-write") {
                UIApplication.shared.endBackgroundTask(task)
                task = .invalid
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
                if task != .invalid { UIApplication.shared.endBackgroundTask(task); task = .invalid }
            }
        }
        call.resolve(["id": id])
    }

    @objc func appendWrite(_ call: CAPPluginCall) {
        guard let staged = staged(call), let text = call.getString("data"), let data = Data(base64Encoded: text) else {
            call.reject("BadName", "BadName")
            return
        }
        do {
            let handle = try FileHandle(forWritingTo: staged)
            defer { try? handle.close() }
            try handle.seekToEnd()
            try handle.write(contentsOf: data)
            call.resolve()
        } catch { call.reject(error.localizedDescription, "Failed") }
    }

    @objc func commitWrite(_ call: CAPPluginCall) {
        guard let staged = staged(call) else { call.reject("BadName", "BadName"); return }
        run(call) { node in
            defer { try? FileManager.default.removeItem(at: staged) }
            let how = try DioFileAccess.with(node) { url, _ in try DioFileAccess.replace(url, with: staged) }
            return ["how": how]
        }
    }

    @objc func abortWrite(_ call: CAPPluginCall) {
        if let staged = staged(call) { try? FileManager.default.removeItem(at: staged) }
        call.resolve()
    }

    /// The file of a write in progress, from the id `beginWrite` gave.
    func staged(_ call: CAPPluginCall) -> URL? {
        guard let id = call.getString("id"), UUID(uuidString: id) != nil else { return nil }
        let url = DioFileAccess.transit("dio-write").appendingPathComponent(id)
        return FileManager.default.fileExists(atPath: url.path) ? url : nil
    }

    // MARK: - Moving and comparing

    /// A new name in the same folder, or into another folder (`toDir`) under `name`. Never over something already there.
    /// For a file picked alone, a bookmark of it under its new name.
    @objc func move(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), DioFileAccess.isPlainName(name) else { call.reject("BadName", "BadName"); return }
        let toDir = DioNode(call.getObject("toDir"))
        run(call) { node in
            try DioFileAccess.with(node) { from, _ in
                guard FileManager.default.fileExists(atPath: from.path) else { throw DioFileError.notFound }
                func go(_ folder: URL) throws -> [String: Any] {
                    let to = folder.appendingPathComponent(name)
                    try DioFileAccess.move(from, to: to)
                    guard node.rel.isEmpty, toDir == nil, let bookmark = try? DioFileAccess.bookmark(of: to) else { return [:] }
                    return ["bookmark": bookmark]
                }
                if let toDir { return try DioFileAccess.with(toDir) { folder, _ in try go(folder) } }
                return try go(from.deletingLastPathComponent())
            }
        }
    }

    /// The way from a folder down to a file, name by name; nothing if the file is not inside it.
    @objc func relative(_ call: CAPPluginCall) {
        guard let dir = DioNode(call.getObject("dir")), let file = DioNode(call.getObject("file")) else { call.reject("BadName", "BadName"); return }
        answer(call) {
            try DioFileAccess.with(dir) { folder, _ in
                try DioFileAccess.with(file) { url, _ in
                    let outer = DioFileAccess.parts(folder)
                    let inner = DioFileAccess.parts(url)
                    guard inner.count > outer.count, Array(inner.prefix(outer.count)) == outer else { return [:] }
                    return ["path": Array(inner.dropFirst(outer.count))]
                }
            }
        }
    }

    @objc func same(_ call: CAPPluginCall) {
        guard let a = DioNode(call.getObject("a")), let b = DioNode(call.getObject("b")) else { call.reject("BadName", "BadName"); return }
        answer(call) {
            try DioFileAccess.with(a) { one, _ in
                try DioFileAccess.with(b) { other, _ in ["same": DioFileAccess.parts(one) == DioFileAccess.parts(other)] }
            }
        }
    }

    // MARK: - Going out, coming in

    /// A file the app made (an export), written with beginWrite / appendWrite: the system's share sheet, with «Save to
    /// Files», «Save Image», AirDrop and the rest.
    @objc func share(_ call: CAPPluginCall) {
        guard let staged = staged(call), let name = call.getString("name"), DioFileAccess.isPlainName(name) else {
            call.reject("BadName", "BadName")
            return
        }
        let holder = DioFileAccess.transit("dio-share").appendingPathComponent(UUID().uuidString, isDirectory: true)
        let file = holder.appendingPathComponent(name)
        do {
            try FileManager.default.createDirectory(at: holder, withIntermediateDirectories: true)
            try FileManager.default.moveItem(at: staged, to: file)
        } catch { call.reject(error.localizedDescription, "Failed"); return }
        DispatchQueue.main.async {
            guard let host = self.bridge?.viewController else { call.reject("Busy", "Busy"); return }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: holder) }
            if let popover = sheet.popoverPresentationController {
                popover.sourceView = host.view
                popover.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 0, height: 0)
                popover.permittedArrowDirections = []
            }
            // Over whatever is on screen (a dialog of the page is not a view controller; a system one is).
            var top = host
            while let above = top.presentedViewController { top = above }
            top.present(sheet, animated: true) { call.resolve() }
        }
    }

    @objc func takeLaunches(_ call: CAPPluginCall) {
        call.resolve(["files": DioLaunches.shared.take()])
    }

    // MARK: - Plumbing

    /// Runs `body` off the main thread with the call's `ref`, and answers with what it returns or with the error's code.
    private func run(_ call: CAPPluginCall, _ body: @escaping (DioNode) throws -> [String: Any]) {
        guard let node = DioNode(call.getObject("ref")) else { call.reject("BadName", "BadName"); return }
        answer(call) { try body(node) }
    }

    private func answer(_ call: CAPPluginCall, _ body: @escaping () throws -> [String: Any]) {
        work.async {
            do {
                call.resolve(try body())
            } catch let known as DioFileError {
                call.reject(known.message, known.code)
            } catch {
                let cocoa = error as NSError
                let missing = cocoa.domain == NSCocoaErrorDomain && (cocoa.code == NSFileNoSuchFileError || cocoa.code == NSFileReadNoSuchFileError)
                call.reject(cocoa.localizedDescription, missing ? "NotFound" : "Failed")
            }
        }
    }

    private func removeTransit(_ url: URL, in name: String) {
        let root = DioFileAccess.parts(DioFileAccess.transit(name))
        let inner = DioFileAccess.parts(url)
        if inner.count == root.count + 1, Array(inner.prefix(root.count)) == root { try? FileManager.default.removeItem(at: url) }
    }
}
