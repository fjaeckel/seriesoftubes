import UIKit
import WebKit

/// The whole game is the web build in `www/`, served offline from the app bundle under its own origin
/// (seriesoftubes://game/), so saves in localStorage and IndexedDB stay put across launches and updates.
final class GameViewController: UIViewController {
    static let scheme = "seriesoftubes"
    static let home = URL(string: "\(scheme)://game/")!
    /// Same-origin pages opened in a new window (privacy page, …) go to the web copy instead.
    static let web = URL(string: "https://seriesoftub.es")!

    private var webView: WKWebView!
    private let sockets = NativeSockets()
    /// The launch screen's logo, kept on top until the page has loaded: iOS removes the launch screen as soon as the app
    /// draws, seconds before the game's first frame on an older phone, and a blank blue screen looks like a hang.
    private let splash = UIImageView(image: UIImage(named: "LaunchLogo"))
    /// How far the keyboard reaches into the screen: the web view's bottom sits that far up.
    private var keyboardGap: NSLayoutConstraint!
    private var downloads: [WKDownload: URL] = [:]

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(root: Bundle.main.url(forResource: "www", withExtension: nil)!),
                                   forURLScheme: Self.scheme)
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.applicationNameForUserAgent = "SeriesOfTubesApp"
        // The page already knows how to behave when installed to the home screen (no install pitch, full-screen
        // layout); the app is exactly that, so say so before any of the game's code runs.
        config.userContentController.addUserScript(WKUserScript(
            source: "Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true});",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // An app does not zoom: no pinch, no double tap, and no zooming in on a text field whose font is under 16 px.
        // WKWebView honours the viewport's limits (Safari ignores them), so the page's own viewport gets them here; the
        // website stays zoomable.
        config.userContentController.addUserScript(WKUserScript(source: """
            (()=>{let m=document.querySelector('meta[name=viewport]');if(!m){m=document.createElement('meta');m.name='viewport';
              m.content='width=device-width, initial-scale=1, viewport-fit=cover';document.head.appendChild(m);}
              if(!/maximum-scale/.test(m.content))m.content+=', maximum-scale=1, user-scalable=no';})();
            """, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        // Multimode's sockets go through the app, so relays that do not know the app's origin still let it in.
        config.userContentController.add(sockets, name: NativeSockets.handlerName)
        config.userContentController.addUserScript(WKUserScript(source: NativeSockets.script,
                                                                injectionTime: .atDocumentStart, forMainFrameOnly: true))

        webView = WKWebView(frame: .zero, configuration: config)
        sockets.attach(webView)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsLinkPreview = false
        webView.isOpaque = false
        webView.backgroundColor = UIColor(named: "LaunchBackground")
        webView.scrollView.backgroundColor = webView.backgroundColor
        // The page lays itself out with env(safe-area-inset-*) (viewport-fit=cover).
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        // The page never scrolls as a whole (body is overflow:hidden; panels scroll inside). iOS would still slide the
        // whole page up under the status bar for the keyboard; the web view shrinks above it instead (loadView).
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.delegate = self
        #if DEBUG
        webView.isInspectable = true
        #endif
        // The web view ends where the keyboard begins, and at the bottom of the screen when there is none, so the page
        // lays itself out above the keyboard (as Android does) and the focused field scrolls into view in its panel.
        let root = UIView()
        root.backgroundColor = webView.backgroundColor
        view = root
        webView.translatesAutoresizingMaskIntoConstraints = false
        root.addSubview(webView)
        keyboardGap = webView.bottomAnchor.constraint(equalTo: root.bottomAnchor)
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: root.topAnchor),
            webView.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            keyboardGap,
        ])
        splash.contentMode = .center
        splash.frame = root.bounds
        splash.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        root.addSubview(splash)
    }

    // The keyboard's frame, in this view: whatever of it covers the screen comes off the web view's bottom. (UIKit's
    // keyboard layout guide left the web view 68 points short after the keyboard went away.)
    @objc private func keyboardWillChange(_ note: Notification) {
        guard let end = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect, let window = view.window else { return }
        let kb = view.convert(window.convert(end, from: nil), from: nil)
        setKeyboardGap(max(0, view.bounds.maxY - kb.minY), note)
    }

    @objc private func keyboardWillHide(_ note: Notification) { setKeyboardGap(0, note) }

    private func setKeyboardGap(_ gap: CGFloat, _ note: Notification) {
        guard keyboardGap.constant != -gap else { return }
        keyboardGap.constant = -gap
        let t = (note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double) ?? 0.25
        UIView.animate(withDuration: t) { self.view.layoutIfNeeded() }
    }

    /// The field got focus while the page was full height; now that it ends above the keyboard, bring the field into
    /// view inside its panel. The page itself never scrolls (body is overflow:hidden), so it goes back to the top.
    @objc private func keyboardDidShow() {
        webView.evaluateJavaScript("""
            (()=>{const e=document.activeElement;if(!e||e===document.body||!e.scrollIntoView)return;
              e.scrollIntoView({block:'center',inline:'nearest'});
              scrollTo(0,0);document.documentElement.scrollTop=0;document.body.scrollTop=0;})()
            """)
    }

    /// ⌘, opens the game's settings, as the Settings button on the title screen and in the menu does.
    @objc private func openSettings() {
        webView.evaluateJavaScript("typeof ACT!=='undefined'&&ACT.settings&&ACT.settings()")
    }

    private func hideSplash() {
        guard splash.superview != nil else { return }
        UIView.animate(withDuration: 0.25, animations: { self.splash.alpha = 0 }) { _ in self.splash.removeFromSuperview() }
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(keyboardWillChange(_:)), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        nc.addObserver(self, selector: #selector(keyboardWillHide(_:)), name: UIResponder.keyboardWillHideNotification, object: nil)
        nc.addObserver(self, selector: #selector(keyboardDidShow), name: UIResponder.keyboardDidShowNotification, object: nil)
        nc.addObserver(self, selector: #selector(openSettings), name: .openGameSettings, object: nil)
        webView.load(URLRequest(url: Self.home))
    }

    private func openOutside(_ url: URL) {
        var target = url
        if url.scheme == Self.scheme, var c = URLComponents(url: Self.web, resolvingAgainstBaseURL: false) {
            c.path = url.path
            c.query = url.query
            c.fragment = url.fragment
            target = c.url ?? Self.web
        }
        UIApplication.shared.open(target)
    }

    private func share(_ file: URL) {
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        if let pop = sheet.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        present(sheet, animated: true)
    }
}

extension GameViewController: UIScrollViewDelegate {
    func scrollViewDidScroll(_ scrollView: UIScrollView) {
        if scrollView.contentOffset != .zero { scrollView.contentOffset = .zero }
    }
}

extension GameViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // One frame for the game to draw what its load handler set up, then the logo fades.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { self.hideSplash() }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { hideSplash() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { hideSplash() }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { return decisionHandler(.download) }
        guard let url = action.request.url, let scheme = url.scheme?.lowercased() else { return decisionHandler(.cancel) }
        switch scheme {
        case Self.scheme, "blob", "data", "about":
            decisionHandler(.allow)
        default:
            // Links out of the game (GitHub, chat, the learning site, mailto:) open in Safari or their app.
            if action.navigationType == .linkActivated || action.targetFrame?.isMainFrame == true { openOutside(url) }
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // iOS reclaims the page's process under memory pressure; the save is in storage, so just come back.
        webView.load(URLRequest(url: Self.home))
    }
}

extension GameViewController: WKUIDelegate {
    // target="_blank" links and window.open: never a second web view.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { openOutside(url) }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(a, animated: true)
    }
}

// Save exports and share-card downloads (<a download> on a blob) land in a temp file and go to the share sheet,
// where players can keep them in Files, AirDrop them or send them on.
extension GameViewController: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                  completionHandler: @escaping (URL?) -> Void) {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let name = suggestedFilename.isEmpty ? "series-of-tubes" : suggestedFilename
        let dest = dir.appendingPathComponent(name)
        downloads[download] = dest
        completionHandler(dest)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = downloads.removeValue(forKey: download) else { return }
        share(file)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloads.removeValue(forKey: download)
    }
}
