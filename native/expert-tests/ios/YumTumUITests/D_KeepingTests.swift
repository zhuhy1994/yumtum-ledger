//  D: nothing is lost: leaving the app, closing it, iOS ending it, no connection, a new day.

import XCTest

final class D_KeepingTests: YumTumTest {
    private var waiting: XCUIElement { app.staticTexts.matching(NSPredicate(format: "label MATCHES '(Saving|Offline:) 1 change.*'")).firstMatch }

    /// D1. Half an expense is still there after a visit to another app, e.g. to look up the price.
    func testD1_halfAnExpenseSurvivesLeaving() {
        open(.ledger)
        openAddForm()
        focus(amount); type("18.60", into: amount)
        focus(app.textFields["Remarks"].firstMatch); type("two bowls", into: app.textFields["Remarks"].firstMatch)
        leaveAndComeBack()
        wait(until: "the form is still open") { amount.exists }
        XCTAssertEqual(amount.value as? String, "18.60")
        XCTAssertEqual(app.textFields["Remarks"].firstMatch.value as? String, "two bowls")
        if keyboard.exists { putKeyboardAway() }
        wait(until: "Save can be tapped") { saveButton.isHittable }
        saveButton.tap()
        XCTAssertTrue(rows("$18.60").firstMatch.waitForExistence(timeout: 10))
    }

    /// D2. Saved with no connection, app closed at once (swiped away): it's still there next time, says it's waiting, and goes out once when there's a connection.
    func testD2_offlineSaveSurvivesClosing() {
        open(.ledgerWithNoConnection)
        addExpense("6.66", name: "Tunnel Toast")
        app.terminate()
        open(.ledgerWithNoConnection, fresh: false)
        XCTAssertTrue(rows("Tunnel Toast", "$6.66").firstMatch.waitForExistence(timeout: 10), "The expense was lost when the app was closed")
        XCTAssertTrue(waiting.waitForExistence(timeout: 10), "Nothing says that a change is waiting")
        app.terminate()
        open(.ledger, fresh: false) // connected again: this waits for “Synced”
        XCTAssertEqual(rows("Tunnel Toast", "$6.66").count, 1, "It should be there once")
    }

    /// D3. iOS ends the web page of an app in the background when memory is short. Coming back mustn't be a blank screen, and waiting changes must still be there.
    func testD3_iOSEndsThePageInTheBackground() throws {
        open(.ledgerWithNoConnection)
        addExpense("7.77", name: "Memory Mee")
        XCTAssertTrue(waiting.waitForExistence(timeout: 15))
        leaveAndComeBack {
            signal("yt.kill-web")
            wait(until: "the page's process has ended") { written("killed.txt") != nil }
            XCTAssertNotEqual(written("killed.txt"), "0", "The helper couldn't find the page's process")
        }
        XCTAssertTrue(addButton.waitForExistence(timeout: 30), "The screen stayed blank")
        XCTAssertTrue(rows("Memory Mee", "$7.77").firstMatch.waitForExistence(timeout: 10), "The waiting expense is gone")
        XCTAssertTrue(waiting.waitForExistence(timeout: 10), "Nothing says that a change is waiting")
        let clock = try XCTUnwrap(ask("parseFloat(getComputedStyle(document.body).paddingTop)") as? Double)
        XCTAssertGreaterThanOrEqual(clock, clockArea, "After reloading, the page starts behind the clock")
    }

    /// D4. Left open overnight: iOS stops the app's timers, so the new day has to be noticed on the way back in. Otherwise breakfast is dated yesterday.
    func testD4_aNewDayWhileInTheBackground() throws {
        open(.ledger)
        XCTAssertFalse(app.buttons["14 Nov 2026"].exists)
        try leaveAndComeBack {
            try ask("(() => { const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + 864e5); } static now() { return D.now() + 864e5; } }; return 1; })()")
        }
        settle(addButton, "+") // iOS is still zooming the app open: a tap in its first quarter of a second lands 30 to 40 points beside the button (measured, 24 Dec)
        openAddForm()
        XCTAssertTrue(app.buttons["14 Nov 2026"].firstMatch.waitForExistence(timeout: 5), "A new expense isn't dated today")
    }

    /// D5. “Copy all data” really puts the whole ledger on the clipboard. It's the only copy a person can keep, and apps' web pages often may not use the clipboard.
    func testD5_copyAllData() throws {
        open(.ledger)
        app.buttons["Settings"].firstMatch.tap()
        let page = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Backup and restore'")).firstMatch
        XCTAssertTrue(page.waitForExistence(timeout: 10)); page.tap()
        let copy = app.buttons["Copy all data (JSON)"].firstMatch
        XCTAssertTrue(copy.waitForExistence(timeout: 10)); copy.tap()
        XCTAssertTrue(text(containing: "Copied all data").waitForExistence(timeout: 5), "It didn't say that it copied")
        signal("yt.clipboard")
        wait(until: "the clipboard has something") { !(written("clipboard.txt") ?? "").isEmpty }
        let all = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(XCTUnwrap(written("clipboard.txt")).utf8)) as? [String: Any], "What was copied isn't whole")
        let months = try XCTUnwrap(all["months"] as? [String: [[String: Any]]])
        XCTAssertGreaterThan(months.values.map(\.count).reduce(0, +), 100, "Most of the entries are missing")
        XCTAssertNotNil(all["settings"])
    }
}
