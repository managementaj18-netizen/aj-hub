import UIKit
import WebKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        let bridgeVC = CAPBridgeViewController()
        window?.rootViewController = bridgeVC
        InboxDelivery.shared.controller = bridgeVC
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        InboxDelivery.shared.add(connectionOptions.urlContexts.map { $0.url })
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
        InboxDelivery.shared.add(URLContexts.map { $0.url })
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// Takes PDF / photo files shared into the app from other apps ("Copy to S&A Notebook")
/// and hands them to the web app by calling window.saReceive(name, mime, base64).
final class InboxDelivery {
    static let shared = InboxDelivery()
    weak var controller: CAPBridgeViewController?
    private var queue: [URL] = []
    private var timer: Timer?
    private var tries = 0

    func add(_ urls: [URL]) {
        let files = urls.filter { $0.isFileURL }
        if files.isEmpty { return }
        queue.append(contentsOf: files)
        start()
    }

    private func start() {
        if timer != nil { return }
        tries = 0
        timer = Timer.scheduledTimer(withTimeInterval: 0.6, repeats: true) { [weak self] _ in self?.tick() }
    }

    private func stop() {
        timer?.invalidate()
        timer = nil
    }

    private func tick() {
        tries += 1
        if queue.isEmpty || tries > 60 { stop(); return }
        guard let web = controller?.bridge?.webView else { return }
        web.evaluateJavaScript("typeof window.saReceive") { [weak self] result, _ in
            guard let self = self, let kind = result as? String, kind == "function", !self.queue.isEmpty else { return }
            let url = self.queue.removeFirst()
            self.deliver(url, to: web)
            if self.queue.isEmpty { self.stop() }
        }
    }

    private func deliver(_ url: URL, to web: WKWebView) {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let data = try? Data(contentsOf: url), data.count < 80_000_000 else { return }
        let ext = url.pathExtension.lowercased()
        let mime: String
        switch ext {
        case "pdf": mime = "application/pdf"
        case "png": mime = "image/png"
        case "heic", "heif": mime = "image/heic"
        default: mime = "image/jpeg"
        }
        let name = (try? String(data: JSONSerialization.data(withJSONObject: [url.lastPathComponent]), encoding: .utf8)) ?? "[\"file\"]"
        let b64 = data.base64EncodedString()
        // name is a JSON array like ["a.pdf"], so take element 0
        web.evaluateJavaScript("window.saReceive(\(name)[0], \"\(mime)\", \"\(b64)\")", completionHandler: nil)
    }
}
