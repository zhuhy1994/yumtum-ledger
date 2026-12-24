//  Support.swift: opening YumTum in a known state, waiting for things, and putting the simulator back.

import XCTest
import Vision

/// Where the app opens. These are the test build's own page addresses (see BRIEF.md); the app itself isn't changed.
enum Page: String {
    case ledger = "&fbuser=alex&signedin=1"
    case ledgerWithNoConnection = "&fbuser=alex&signedin=1&fbfail=offline"
    case visitor = ""
    case visitorWhoIsAlex = "&fbuser=alex"
    case visitorWhoIsAStranger = "&fbuser=stranger"
    var address: String { "index.html?web=1&now=2026-11-13" + rawValue }
}

@MainActor
class YumTumTest: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "io.github.zhuhy1994.yumtum")
    private var appearanceBefore = XCUIDevice.Appearance.unspecified
    private var folder = URL(fileURLWithPath: "/")

    override func setUp() async throws {
        continueAfterFailure = false
        appearanceBefore = XCUIDevice.shared.appearance
        folder = FileManager.default.temporaryDirectory.appendingPathComponent("yt-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        if XCUIDevice.shared.orientation != .portrait { XCUIDevice.shared.orientation = .portrait }
    }

    /// Runs after every test, also one that failed.
    override func tearDown() async throws {
        if let run = testRun, run.hasSucceeded == false {
            let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); shot.name = "Screen when it failed"; shot.lifetime = .keepAlways; add(shot)
        }
        app.terminate()
        XCUIDevice.shared.orientation = .portrait
        XCUIDevice.shared.appearance = appearanceBefore
        try? FileManager.default.removeItem(at: folder)
    }

    // MARK: Opening

    /// Opens the app at a page. `fresh` starts with nothing kept on the phone; false is the same phone, opened again.
    func open(_ page: Page, fresh: Bool = true, arguments: [String] = []) {
        let helper = Bundle(for: YumTumTest.self).bundleURL.appendingPathComponent("Frameworks/Stage.framework/Stage").path
        app.launchEnvironment = ["DYLD_INSERT_LIBRARIES": helper, "YT_OUT": folder.path, "YT_PAGE": page.address]
        if fresh { app.launchEnvironment["YT_FRESH"] = "1" }
        app.launchArguments = arguments
        app.launch()
        switch page {
        case .ledger: XCTAssertTrue(synced.waitForExistence(timeout: 30), "The ledger didn't open to “Synced”")
        case .ledgerWithNoConnection: XCTAssertTrue(addButton.waitForExistence(timeout: 30), "The ledger didn't open")
        default: XCTAssertTrue(app.links["Try the demo"].waitForExistence(timeout: 30), "The welcome page didn't open")
        }
    }

    var synced: XCUIElement { app.staticTexts["Synced"].firstMatch }
    var addButton: XCUIElement { app.buttons["Add an entry"].firstMatch }
    var amount: XCUIElement { app.textFields["Amount"].firstMatch }
    var saveButton: XCUIElement { app.buttons["Save"].firstMatch }
    var keyboard: XCUIElement { app.keyboards.firstMatch }
    var keyboardDone: XCUIElement { app.toolbars.buttons["Done"].firstMatch }

    func openAddForm() {
        addButton.tap()
        XCTAssertTrue(amount.waitForExistence(timeout: 10), "The Add expense form didn't open")
    }

    /// The keys themselves, not only the small bar that iOS shows when a physical keyboard is connected.
    func waitForKeyboard() {
        wait(until: "the on-screen keyboard is up (if it never is: Simulator > I/O > Keyboard > turn off Connect Hardware Keyboard)") {
            keyboard.exists && keyboard.frame.minY < app.frame.maxY - 100
        }
    }

    /// Taps a field, and waits until it has the cursor and the iPhone's own keyboard is up.
    func focus(_ field: XCUIElement) {
        if keyboard.exists, field.frame.maxY > keyboardTop { putKeyboardAway() } // under the keys: press Done first, as a person would
        let save = app.buttons["Save"].firstMatch // on a small phone Remarks starts behind the Save row: scroll the form up first, as a person would
        for _ in 0..<4 where !keyboard.exists && save.exists && field.frame.maxY > save.frame.minY && field.frame.minY < app.frame.maxY {
            let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.6)); from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: 0, dy: -140)), withVelocity: .slow, thenHoldForDuration: 0.2)
        }
        settle(field, field.label)
        field.tap()
        wait(until: "\(field.label) is the field in use") { typingIn(field) }
        waitForKeyboard()
    }

    /// Types, and waits until the field shows it. On a busy Mac letters can arrive seconds late, and whatever is still on its way is lost when the keyboard closes.
    func type(_ words: String, into field: XCUIElement, file: StaticString = #filePath, line: UInt = #line) {
        field.typeText(words)
        wait(until: "the field shows “\(words)”", file: file, line: line) { (field.value as? String ?? "").hasSuffix(words) }
    }

    /// An iPhone with a Home button (24 Dec 2026): 667 high at most, and a clock strip of 20 instead of 50 or more.
    var smallPhone: Bool { app.frame.height < 700 }
    var clockArea: CGFloat { smallPhone ? 20 : 41 }

    /// Whether what's typed now goes into this field.
    func typingIn(_ field: XCUIElement) -> Bool { (field.value(forKey: "hasKeyboardFocus") as? Bool) ?? false }

    func putKeyboardAway() {
        settle(keyboardDone, "Done, on the keyboard's bar") // the bar slides up with the keyboard; a tap on its way misses
        keyboardDone.tap()
        XCTAssertTrue(keyboard.waitForNonExistence(timeout: 10), "Done didn't put the keyboard away")
    }

    /// The ordinary way in: +, amount, name, Save.
    func addExpense(_ dollars: String, name: String) {
        openAddForm()
        focus(amount); type(dollars, into: amount)
        focus(app.textFields["Name"].firstMatch); type(name, into: app.textFields["Name"].firstMatch)
        putKeyboardAway()
        saveButton.tap()
        XCTAssertTrue(amount.waitForNonExistence(timeout: 10), "The form didn't close after Save")
    }

    /// Rows of the Log (or of search) that contain these words. Not the message “Added …”, which is a button too.
    func rows(_ words: String...) -> XCUIElementQuery {
        app.buttons.matching(NSCompoundPredicate(andPredicateWithSubpredicates: [NSPredicate(format: "NOT (label BEGINSWITH 'Added ' OR label BEGINSWITH 'Updated ')")]
            + words.map { NSPredicate(format: "label CONTAINS %@", $0) }))
    }
    func text(containing words: String) -> XCUIElement {
        app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
    }

    // MARK: Waiting and looking

    func wait(_ seconds: TimeInterval = 10, until what: String, file: StaticString = #filePath, line: UInt = #line, _ isTrue: () throws -> Bool) rethrows {
        let end = Date(timeIntervalSinceNow: seconds)
        while Date() < end { if try isTrue() { return }; RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.15)) }
        if try isTrue() { return }
        XCTFail("Waited \(Int(seconds)) s, but not yet: \(what)", file: file, line: line)
    }

    /// Waits until something has stopped moving and can be tapped, as a person would.
    func settle(_ el: XCUIElement, _ name: String) {
        var last = CGRect.null
        wait(until: "\(name) is at rest and can be tapped") { let now = el.frame; defer { last = now }; return now == last && el.isHittable }
    }

    /// Goes to the Home Screen, stays away a moment (iOS may put the app to sleep; a simulator often doesn't), then comes back.
    func leaveAndComeBack(whileAway: () throws -> Void) rethrows {
        XCUIDevice.shared.press(.home)
        wait(until: "the app is in the background") { app.state == .runningBackground || app.state == .runningBackgroundSuspended }
        _ = app.wait(for: .runningBackgroundSuspended, timeout: 4)
        try whileAway()
        app.activate()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 15), "The app didn't come back")
    }

    func leaveAndComeBack() { leaveAndComeBack {} }

    /// What the person can actually read in part of the screen (Apple's text recognition on a screenshot).
    func readableText(in area: CGRect? = nil) throws -> [String] {
        let shot = XCUIScreen.main.screenshot().image, scale = shot.scale
        let whole = CGRect(origin: .zero, size: shot.size), r = (area ?? whole).intersection(whole)
        let upright = UIGraphicsImageRenderer(size: r.size, format: { let f = UIGraphicsImageRendererFormat(); f.scale = scale; return f }()).image { _ in
            shot.draw(at: CGPoint(x: -r.minX, y: -r.minY))
        }
        let ask = VNRecognizeTextRequest(); ask.recognitionLevel = .accurate; ask.usesLanguageCorrection = false
        if let cpu = try ask.supportedComputeStageDevices[.main]?.first(where: { if case .cpu = $0 { return true } else { return false } }) { ask.setComputeDevice(cpu, for: .main) }
        try VNImageRequestHandler(cgImage: XCTUnwrap(upright.cgImage)).perform([ask])
        return (ask.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    }

    // MARK: The helper (Stage.m)

    /// Asks the page a question, in JavaScript. Only for what the screen can't tell, or to move the page's clock.
    @discardableResult
    func ask(_ js: String, file: StaticString = #filePath, line: UInt = #line) throws -> Any {
        let id = UUID().uuidString, answer = folder.appendingPathComponent("answer-\(id).json")
        try "\(id)\n\(js)".write(to: folder.appendingPathComponent("ask.js"), atomically: true, encoding: .utf8)
        signal("yt.ask")
        wait(until: "the page answered", file: file, line: line) { FileManager.default.fileExists(atPath: answer.path) }
        let said = try String(contentsOf: answer, encoding: .utf8)
        XCTAssertFalse(said.hasPrefix("!"), "The page couldn't answer: \(said)", file: file, line: line)
        return try JSONSerialization.jsonObject(with: Data(said.utf8), options: .fragmentsAllowed)
    }
    func signal(_ name: String) { CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(name as CFString), nil, nil, true) }
    func written(_ name: String) -> String? { try? String(contentsOf: folder.appendingPathComponent(name), encoding: .utf8) }
}

extension YumTumTest {
    /// Where the keyboard starts, counting the bar with the arrows and Done on top of it.
    var keyboardTop: CGFloat {
        let bar = app.toolbars.firstMatch
        return min(keyboard.exists ? keyboard.frame.minY : app.frame.maxY, bar.exists ? bar.frame.minY : app.frame.maxY)
    }

    /// How bright part of the screen is (0 to 255), and how far apart its darkest and lightest points are.
    func colours(in area: CGRect) throws -> (mean: Double, spread: Double) {
        let shot = XCUIScreen.main.screenshot().image, w = Int(area.width), h = Int(area.height)
        var grey = [UInt8](repeating: 0, count: w * h)
        let space = CGColorSpaceCreateDeviceGray()
        try grey.withUnsafeMutableBytes { raw in
            let ctx = try XCTUnwrap(CGContext(data: raw.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w, space: space, bitmapInfo: 0))
            let k = shot.size.width / CGFloat(try XCTUnwrap(shot.cgImage).width)
            let cut = try XCTUnwrap(try XCTUnwrap(shot.cgImage).cropping(to: CGRect(x: area.minX / k, y: area.minY / k, width: area.width / k, height: area.height / k)))
            ctx.draw(cut, in: CGRect(x: 0, y: 0, width: w, height: h))
        }
        return (grey.reduce(0) { $0 + Double($1) } / Double(grey.count), Double(grey.max() ?? 0) - Double(grey.min() ?? 0))
    }
}
