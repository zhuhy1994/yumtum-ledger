//  F: finding things, and reading and tapping them comfortably.

import XCTest

final class F_AccessTests: YumTumTest {

    /// F1. Search: one tap brings the keyboard, typing finds, and one tap on a result opens it even with the keyboard up.
    func testF1_search() {
        open(.ledger)
        app.buttons["Search the log"].firstMatch.tap()
        waitForKeyboard()
        type("lantern", into: app.searchFields.firstMatch)
        let hit = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Edit Lantern Coffee'")).firstMatch
        XCTAssertTrue(hit.waitForExistence(timeout: 10), "Nothing found")
        XCTAssertLessThan(hit.frame.minY, keyboardTop, "The first result is under the keyboard")
        hit.tap()
        XCTAssertTrue(amount.waitForExistence(timeout: 5), "One tap didn't open the result")
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(amount.waitForNonExistence(timeout: 10))
        XCTAssertEqual(app.searchFields.firstMatch.value as? String, "lantern", "The search was forgotten")
    }

    /// F2. Apple's audit on the four main screens, in light and dark: text that can be read against its background, and nothing too small to tap.
    func testF2_audit() throws {
        var found: Set<String> = []
        for (mode, name) in [(XCUIDevice.Appearance.light, "light"), (.dark, "dark")] {
            XCUIDevice.shared.appearance = mode
            open(.ledger)
            func audit(_ screen: String) throws {
                try app.performAccessibilityAudit(for: [.contrast, .hitRegion]) { issue in
                    let el = issue.element, tappable = [.button, .switch, .link, .textField, .searchField, .checkBox].contains(el?.elementType ?? .other)
                    if issue.auditType == .hitRegion && !tappable { return true } // plain words aren't tap targets
                    found.insert("\(screen), \(name): \(issue.compactDescription): “\(el?.label ?? "")” at \(el.map { "\($0.frame.integral)" } ?? "?")")
                    return true
                }
            }
            try audit("Log")
            openAddForm(); try audit("Add expense"); app.buttons["Close"].firstMatch.tap()
            XCTAssertTrue(amount.waitForNonExistence(timeout: 10))
            for tab in ["Summary", "Settings"] {
                app.buttons[tab].firstMatch.tap()
                wait(until: "\(tab) is selected") { app.buttons[tab].firstMatch.isSelected }
                try audit(tab)
            }
            app.terminate()
        }
        XCTAssertTrue(found.isEmpty, "\n" + found.sorted().joined(separator: "\n"))
    }
}
