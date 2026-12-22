import UIKit
import Capacitor

/// Capacitor's view controller with Diorame's own plugins registered (docs/ipad-app.md).
/// A plugin that lives in the app, and not in an npm package, is registered here by hand.
class DioBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(DioFilesPlugin())
        bridge?.registerPluginInstance(DioPencilPlugin())
        #if DEBUG
        bridge?.registerPluginInstance(DioSelfTestPlugin())
        #endif
    }
}
