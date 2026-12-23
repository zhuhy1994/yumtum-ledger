import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        let page = CAPBridgeViewController()
        page.view.backgroundColor = UIColor(named: "Page") // the page's own colour, light or dark, until it has drawn itself
        return page
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
