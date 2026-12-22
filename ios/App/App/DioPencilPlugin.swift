import UIKit
import Capacitor

/// The Apple Pencil's double tap for the page (src/hooks/usePencilDoubleTap.ts), with what the user chose in
/// Settings ▸ Apple Pencil. Diorame answers two of the choices: «switch to eraser» and «switch to the last tool».
/// The others (colour palette, ink attributes, a shortcut, nothing) have no equivalent here and are left alone.
@objc(DioPencilPlugin)
class DioPencilPlugin: CAPPlugin, CAPBridgedPlugin, UIPencilInteractionDelegate {
    let identifier = "DioPencilPlugin"
    let jsName = "DioPencil"
    let pluginMethods: [CAPPluginMethod] = []

    /// For the self-test: a tap nobody made, with the action as the notification's object.
    static let simulated = Notification.Name("DioPencilTapSimulated")

    override public func load() {
        DispatchQueue.main.async {
            let interaction = UIPencilInteraction()
            interaction.delegate = self
            self.bridge?.webView?.addInteraction(interaction)
        }
        NotificationCenter.default.addObserver(forName: DioPencilPlugin.simulated, object: nil, queue: .main) { [weak self] note in
            self?.tell(note.object as? String ?? "eraser")
        }
    }

    func pencilInteractionDidTap(_ interaction: UIPencilInteraction) {
        switch UIPencilInteraction.preferredTapAction {
        case .switchEraser: tell("eraser")
        case .switchPrevious: tell("previous")
        default: break
        }
    }

    private func tell(_ action: String) {
        notifyListeners("doubleTap", data: ["action": action])
    }
}
