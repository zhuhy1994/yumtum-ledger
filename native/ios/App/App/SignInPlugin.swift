import AuthenticationServices
import Capacitor
import CryptoKit
import Foundation

/// Google sign-in in the iPhone's own sign-in window, which is Safari's, not the app's page: Google doesn't allow its sign-in page inside an app.
/// The page gets a token to give to Firebase. The same calls as on Android (SignInPlugin.java); native/shell.js uses them.
///
/// It's Google's published way for apps (OAuth 2.0 with PKCE), with the iPhone app's own client id. There's no secret in it: the code that
/// comes back is only good together with `verifier`, which never leaves this phone until the exchange.
@objc(SignInPlugin)
class SignInPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    let identifier = "SignInPlugin"
    let jsName = "SignIn"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "google", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "forget", returnType: CAPPluginReturnPromise)
    ]
    private var session: ASWebAuthenticationSession?

    @objc func google(_ call: CAPPluginCall) {
        let suffix = ".apps.googleusercontent.com"
        guard let client = call.getString("iosClientId"), client.hasSuffix(suffix) else {
            call.reject("sign-in isn't set up", "not-set-up")
            return
        }
        let scheme = "com.googleusercontent.apps." + client.dropLast(suffix.count), back = scheme + ":/oauth2redirect"
        let verifier = Self.random(), state = Self.random()
        let challenge = Self.base64url(Data(SHA256.hash(data: Data(verifier.utf8))))
        var ask = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        ask.queryItems = ["client_id": client, "redirect_uri": back, "response_type": "code", "scope": "openid email profile", "state": state,
                          "code_challenge": challenge, "code_challenge_method": "S256", "prompt": "select_account"].map { URLQueryItem(name: $0.key, value: $0.value) }
        DispatchQueue.main.async {
            let session = ASWebAuthenticationSession(url: ask.url!, callbackURLScheme: scheme) { [weak self] url, error in
                self?.session = nil
                if let error {
                    let closed = (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin
                    call.reject(error.localizedDescription, closed ? "cancelled" : "failed", error)
                    return
                }
                let answer = url.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false) }?.queryItems ?? []
                func value(_ name: String) -> String? { answer.first { $0.name == name }?.value }
                guard value("state") == state, let code = value("code") else {
                    call.reject(value("error") ?? "no code came back", value("error") == "access_denied" ? "cancelled" : "failed")
                    return
                }
                Self.exchange(code: code, client: client, verifier: verifier, back: back, call: call)
            }
            session.presentationContextProvider = self
            self.session = session
            if !session.start() { call.reject("the sign-in window didn't open", "failed") }
        }
    }

    /// iOS keeps no account for the app: the next sign-in asks which one anyway (prompt=select_account).
    @objc func forget(_ call: CAPPluginCall) { call.resolve() }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    private static func exchange(code: String, client: String, verifier: String, back: String, call: CAPPluginCall) {
        var form = URLComponents()
        form.queryItems = ["client_id": client, "code": code, "code_verifier": verifier, "grant_type": "authorization_code", "redirect_uri": back].map { URLQueryItem(name: $0.key, value: $0.value) }
        var request = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        request.httpBody = form.percentEncodedQuery.map { Data($0.replacingOccurrences(of: "+", with: "%2B").utf8) }
        URLSession.shared.dataTask(with: request) { data, _, error in
            let json = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
            if let token = json?["id_token"] as? String {
                call.resolve(["idToken": token])
            } else {
                call.reject(error?.localizedDescription ?? json?["error"] as? String ?? "no token came back", "failed", error)
            }
        }.resume()
    }

    private static func random() -> String { base64url(Data((0..<32).map { _ in UInt8.random(in: .min ... .max) })) }
    private static func base64url(_ data: Data) -> String {
        data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}
