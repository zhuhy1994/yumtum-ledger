import Foundation
import Capacitor

/// What must outlast the page: changes waiting to save, and a half-typed expense. One small file for each.
///
/// Why not the page's own storage: iOS may clear it when the phone is short of space.
/// The folder isn't part of backups or of a copy to another phone: a waiting change belongs to this phone only.
/// Restored on another, it could be sent twice. The same calls as on Android (KeepPlugin.java); native/shell.js is the only one to use them.
@objc(KeepPlugin)
class KeepPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "KeepPlugin"
    let jsName = "Keep"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "all", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "aside", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise)
    ]

    private func folder() throws -> URL {
        let files = FileManager.default
        var url = try files.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true).appendingPathComponent("keep", isDirectory: true)
        if !files.fileExists(atPath: url.path) {
            try files.createDirectory(at: url, withIntermediateDirectories: true)
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try url.setResourceValues(values)
        }
        return url
    }

    private func file(_ call: CAPPluginCall) throws -> URL? {
        let key = call.getString("key") ?? ""
        guard key.range(of: "^[a-z0-9-]+$", options: .regularExpression) != nil else {
            call.reject("not a key: \(key)")
            return nil
        }
        return try folder().appendingPathComponent(key)
    }

    /// Everything kept, as { values: { key: text }, unreadable: [key] }. The page asks before it starts.
    @objc func all(_ call: CAPPluginCall) {
        do {
            var values: [String: String] = [:], unreadable: [String] = []
            for url in try FileManager.default.contentsOfDirectory(at: folder(), includingPropertiesForKeys: nil, options: .skipsHiddenFiles) {
                // said, never skipped: the page must not take it for an empty list
                if let text = try? String(contentsOf: url, encoding: .utf8) { values[url.lastPathComponent] = text } else { unreadable.append(url.lastPathComponent) }
            }
            call.resolve(["values": values, "unreadable": unreadable])
        } catch {
            call.reject("couldn't read", nil, error)
        }
    }

    /// Answers once the file is written, not before. Readable from the first unlock after a restart.
    @objc func set(_ call: CAPPluginCall) {
        do {
            guard let url = try file(call) else { return }
            try Data((call.getString("value") ?? "").utf8).write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            call.resolve()
        } catch {
            call.reject("couldn't write", nil, error)
        }
    }

    /// Moves a file that couldn't be read to another name, as it is. Never over another file.
    /// Nothing there is fine: it was moved the first time, and the answer got lost.
    @objc func aside(_ call: CAPPluginCall) {
        do {
            let ok = "^[a-z0-9-]+$", key = call.getString("key") ?? "", to = call.getString("to") ?? ""
            guard key.range(of: ok, options: .regularExpression) != nil, to.range(of: ok, options: .regularExpression) != nil else {
                call.reject("not a key: \(key), \(to)")
                return
            }
            let from = try folder().appendingPathComponent(key)
            if FileManager.default.fileExists(atPath: from.path) { try FileManager.default.moveItem(at: from, to: folder().appendingPathComponent(to)) }
            call.resolve()
        } catch {
            call.reject("couldn't set it aside", nil, error)
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        do {
            guard let url = try file(call) else { return }
            if FileManager.default.fileExists(atPath: url.path) { try FileManager.default.removeItem(at: url) }
            call.resolve()
        } catch {
            call.reject("couldn't remove", nil, error)
        }
    }
}
