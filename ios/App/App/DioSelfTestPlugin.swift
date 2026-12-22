#if DEBUG
import UIKit
import QuickLookThumbnailing
import Capacitor

/// Support for the self-test the simulator runs in CI (tools/ios/selftest-run.sh, tools/ios/selftest/). Debug builds only:
/// the app that is archived does not carry it. It is inert unless the app is launched with DIORAME_SELFTEST=1.
/// The page writes small text files into Documents/selftest: its results, its log, and the requests the script on the
/// Mac answers (a screenshot, a restart of the app).
@objc(DioSelfTestPlugin)
class DioSelfTestPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "DioSelfTestPlugin"
    let jsName = "DioSelfTest"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "info", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "append", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "exists", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "rotate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sandbox", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dismiss", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pencilTap", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "thumbnail", returnType: CAPPluginReturnPromise)
    ]

    private var enabled: Bool { ProcessInfo.processInfo.environment["DIORAME_SELFTEST"] == "1" }

    private var folder: URL {
        let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        return documents.appendingPathComponent("selftest", isDirectory: true)
    }

    /// A plain file name inside the folder, or nil: no path may leave it.
    private func file(_ call: CAPPluginCall) -> URL? {
        guard enabled, let name = call.getString("name"), !name.isEmpty,
              name.range(of: "^[A-Za-z0-9._-]+$", options: .regularExpression) != nil, !name.hasPrefix(".") else {
            call.reject("not available")
            return nil
        }
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder.appendingPathComponent(name)
    }

    @objc func info(_ call: CAPPluginCall) {
        let env = ProcessInfo.processInfo.environment
        DispatchQueue.main.async {
            let bounds = self.bridge?.viewController?.view.bounds ?? .zero
            call.resolve([
                "enabled": self.enabled,
                "run": Int(env["DIORAME_SELFTEST_RUN"] ?? "1") ?? 1,
                "system": UIDevice.current.systemName + " " + UIDevice.current.systemVersion,
                "model": env["SIMULATOR_MODEL_IDENTIFIER"] ?? UIDevice.current.model,
                "device": env["SIMULATOR_DEVICE_NAME"] ?? UIDevice.current.name,
                "width": Double(bounds.width),
                "height": Double(bounds.height)
            ])
        }
    }

    @objc func write(_ call: CAPPluginCall) {
        guard let url = file(call) else { return }
        do {
            try (call.getString("text") ?? "").write(to: url, atomically: true, encoding: .utf8)
            call.resolve()
        } catch { call.reject("write failed: \(error.localizedDescription)") }
    }

    @objc func append(_ call: CAPPluginCall) {
        guard let url = file(call) else { return }
        // base64: a piece of a file of bytes (the exported video), written as the bytes themselves.
        let text = call.getString("text") ?? ""
        guard let data = call.getBool("base64") == true ? Data(base64Encoded: text) : text.data(using: .utf8) else {
            call.reject("append failed: not base64")
            return
        }
        if let handle = try? FileHandle(forWritingTo: url) {
            defer { try? handle.close() }
            _ = try? handle.seekToEnd()
            try? handle.write(contentsOf: data)
            call.resolve()
        } else {
            do { try data.write(to: url); call.resolve() } catch { call.reject("append failed: \(error.localizedDescription)") }
        }
    }

    @objc func read(_ call: CAPPluginCall) {
        guard let url = file(call) else { return }
        if let text = try? String(contentsOf: url, encoding: .utf8) { call.resolve(["exists": true, "text": text]) } else { call.resolve(["exists": false]) }
    }

    @objc func exists(_ call: CAPPluginCall) {
        guard let url = file(call) else { return }
        call.resolve(["exists": FileManager.default.fileExists(atPath: url.path)])
    }

    /// A folder of the app's own that stands in for one the user would pick (the system's dialog cannot be pressed from a
    /// test): its bookmark, as the dialog's answer carries it. Emptied on the first run, kept on the second.
    private var sandboxFolder: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("selftest-files", isDirectory: true)
    }

    @objc func sandbox(_ call: CAPPluginCall) {
        guard enabled else { call.reject("not available"); return }
        do {
            if call.getBool("fresh") == true { try? FileManager.default.removeItem(at: sandboxFolder) }
            try FileManager.default.createDirectory(at: sandboxFolder, withIntermediateDirectories: true)
            call.resolve(["bookmark": try DioFileAccess.bookmark(of: sandboxFolder), "name": sandboxFolder.lastPathComponent])
        } catch { call.reject("sandbox failed: \(error.localizedDescription)") }
    }

    /// Hands a file of that folder to the app the way the system does for «Open with Diorame».
    @objc func openFile(_ call: CAPPluginCall) {
        guard enabled, let name = call.getString("name"), DioFileAccess.isPlainName(name) else { call.reject("not available"); return }
        let url = sandboxFolder.appendingPathComponent(name)
        guard FileManager.default.fileExists(atPath: url.path) else { call.reject("no such file"); return }
        DispatchQueue.main.async { call.resolve(["taken": DioLaunches.shared.receive(url)]) }
    }

    /// Closes whatever the system has put over the page (the share sheet). Says whether there was something.
    @objc func dismiss(_ call: CAPPluginCall) {
        guard enabled else { call.reject("not available"); return }
        DispatchQueue.main.async {
            guard let host = self.bridge?.viewController, let shown = host.presentedViewController else { call.resolve(["shown": ""]); return }
            let kind = String(describing: type(of: shown))
            host.dismiss(animated: false) { call.resolve(["shown": kind]) }
        }
    }

    /// The thumbnail of a file of the test's folder, twice: read by the app's own reader (DioThumbnail), and asked of the
    /// system the way Files asks, which only answers with a real thumbnail if the extension produced one.
    @objc func thumbnail(_ call: CAPPluginCall) {
        guard enabled, let name = call.getString("name"), DioFileAccess.isPlainName(name) else { call.reject("not available"); return }
        let url = sandboxFolder.appendingPathComponent(name)
        var out: [String: Any] = ["read": "", "system": "", "error": ""]
        if let data = DioThumbnail.picture(of: url), let image = UIImage(data: data) {
            out["read"] = "\(Int(image.size.width))x\(Int(image.size.height))"
        }
        let request = QLThumbnailGenerator.Request(fileAt: url, size: CGSize(width: 256, height: 256), scale: 1, representationTypes: .thumbnail)
        QLThumbnailGenerator.shared.generateBestRepresentation(for: request) { made, error in
            if let made { out["system"] = "\(Int(made.uiImage.size.width))x\(Int(made.uiImage.size.height))" }
            if let error { out["error"] = error.localizedDescription }
            call.resolve(out)
        }
    }

    /// A double tap of the Pencil nobody made, as if Settings said `action` ("eraser" or "previous").
    @objc func pencilTap(_ call: CAPPluginCall) {
        guard enabled else { call.reject("not available"); return }
        NotificationCenter.default.post(name: DioPencilPlugin.simulated, object: call.getString("action") ?? "eraser")
        call.resolve()
    }

    /// Turns the interface: "landscape" or "portrait". The simulator in CI has no window to turn by hand.
    @objc func rotate(_ call: CAPPluginCall) {
        guard enabled else { call.reject("not available"); return }
        let landscape = call.getString("to") == "landscape"
        DispatchQueue.main.async {
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else { call.reject("no window"); return }
            var refused: String?
            scene.requestGeometryUpdate(.iOS(interfaceOrientations: landscape ? .landscapeRight : .portrait)) { error in
                refused = error.localizedDescription
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
                let bounds = self.bridge?.viewController?.view.bounds ?? .zero
                var result: [String: Any] = ["width": Double(bounds.width), "height": Double(bounds.height)]
                if let refused { result["refused"] = refused }
                call.resolve(result)
            }
        }
    }
}
#endif
