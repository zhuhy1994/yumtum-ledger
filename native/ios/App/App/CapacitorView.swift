import SwiftUI
import Capacitor

/// iOS app: its one screen, Capacitor's page, with YumTum's own two plugins added before the page starts.
class PageViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(KeepPlugin())
        bridge?.registerPluginInstance(SignInPlugin())
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        let page = PageViewController()
        page.view.backgroundColor = UIColor(named: "Page") // the page's own colour, light or dark, until it has drawn itself
        return page
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
