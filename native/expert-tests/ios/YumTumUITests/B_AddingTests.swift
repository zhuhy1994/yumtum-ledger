//  B: adding an expense with the iPhone's own keyboard: what most people do every day.

import XCTest

final class B_AddingTests: YumTumTest {

    /// B1. The ordinary way, on the real keys: +, amount, name, Save. The row, the budget and "Synced" all follow.
    func testB1_addAnExpense() {
        open(.ledger)
        XCTAssertTrue(app.staticTexts["$1,089.95"].firstMatch.exists, "The made-up ledger isn't the one this test knows")
        openAddForm()
        focus(amount)
        for key in ["1", "2", ".", "3", "5"] { app.keyboards.keys[key].firstMatch.tap() }
        XCTAssertEqual(amount.value as? String, "12.35")
        focus(app.textFields["Name"].firstMatch); type("Quokka Kitchen", into: app.textFields["Name"].firstMatch)
        putKeyboardAway()
        saveButton.tap()
        XCTAssertTrue(rows("Quokka Kitchen", "$12.35").firstMatch.waitForExistence(timeout: 10), "The new expense isn't in the Log")
        XCTAssertTrue(app.staticTexts["$1,077.60"].firstMatch.waitForExistence(timeout: 5), "What's left in the budget didn't go down by $12.35")
        XCTAssertTrue(synced.waitForExistence(timeout: 10), "It never said “Synced”")
        XCTAssertTrue(addButton.isHittable, "The buttons at the bottom didn't come back")
    }

    /// B2. Whichever field is in use, tapped or reached with the arrows on the keyboard's bar, it is in view: above the keys and below the clock.
    func testB2_theFieldIsNeverUnderTheKeyboard() {
        open(.ledger)
        openAddForm()
        func inView(_ name: String) {
            let field = app.textFields[name].firstMatch
            wait(5, until: "\(name) is the field in use") { typingIn(field) }
            wait(until: "\(name) is in view with the keyboard up") { field.frame.maxY <= keyboardTop && field.frame.minY >= 62 }
            type("7", into: field)
            XCTAssertLessThanOrEqual(field.frame.maxY, keyboardTop, "\(name) went under the keyboard while typing")
        }
        let next = app.toolbars.buttons["Next"].firstMatch, previous = app.toolbars.buttons["Previous"].firstMatch
        focus(app.textFields["Remarks"].firstMatch); inView("Remarks")
        previous.tap(); inView("Name")
        putKeyboardAway()
        app.swipeDown()
        settle(amount, "Amount")
        focus(amount); inView("Amount")
        next.tap(); inView("Name")
        next.tap(); inView("Remarks")
    }

    /// B3. After Done, everything is back where it was: Save in its place, and the bottom buttons after closing. iOS 26 and later can leave a page shifted.
    func testB3_theKeyboardLeavesNothingShifted() {
        open(.ledger)
        let dock = addButton.frame
        openAddForm()
        let save = saveButton.frame
        focus(app.textFields["Remarks"].firstMatch)
        putKeyboardAway()
        wait(until: "Save is back in its place") { abs(saveButton.frame.minY - save.minY) < 2 && saveButton.isHittable }
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(amount.waitForNonExistence(timeout: 10))
        wait(until: "the + button is back in its place") { abs(addButton.frame.minY - dock.minY) < 2 && addButton.isHittable }
    }

    /// B4. Tapping a field never zooms the page. iPhones zoom in on any field with small text, and don't zoom back out.
    func testB4_noFieldZoomsThePage() throws {
        open(.ledger)
        func check(_ field: XCUIElement, _ name: String) throws {
            focus(field)
            RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.6)) // the zoom, if there is one, is an animation with no end signal
            XCTAssertEqual(try XCTUnwrap(ask("visualViewport.scale") as? Double), 1, accuracy: 0.01, "\(name) zoomed the page")
        }
        openAddForm()
        try check(amount, "Amount"); try check(app.textFields["Name"].firstMatch, "Name")
        putKeyboardAway()
        app.buttons["Close"].firstMatch.tap()
        let discard = app.buttons["Discard expense"].firstMatch
        if discard.waitForExistence(timeout: 2) { discard.tap() }
        XCTAssertTrue(amount.waitForNonExistence(timeout: 10))
        app.buttons["Search the log"].firstMatch.tap()
        try check(app.searchFields.firstMatch, "Search")
        putKeyboardAway()
        app.webViews.buttons["Done"].firstMatch.tap()
        app.buttons["Settings"].firstMatch.tap()
        try check(app.textFields.matching(NSPredicate(format: "label BEGINSWITH 'Budget for'")).firstMatch, "The budget in Settings")
    }

    /// B5. On an iPhone set to a region that writes 12,50, the keypad has a comma and no full stop. It must mean $12.50, not $1,250.
    func testB5_commaKeypad() {
        open(.ledger)
        openAddForm()
        focus(amount); type("12,50", into: amount)
        putKeyboardAway()
        saveButton.tap()
        XCTAssertTrue(rows("$12.50").firstMatch.waitForExistence(timeout: 10), "12,50 wasn't saved as $12.50")
    }

    /// B6. A second, impatient tap on Save adds nothing and opens nothing. The + button lies right under Save, so once the form is gone the tap lands there.
    func testB6_tappingSaveTwice() throws {
        open(.ledger)
        openAddForm()
        focus(amount); type("41.17", into: amount)
        putKeyboardAway()
        settle(saveButton, "Save")
        try ask("(() => { window.taps = []; addEventListener('touchstart', e => taps.push(e.timeStamp), { capture: true, passive: true }); return 1; })()")
        let spot = app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: saveButton.frame.midX, dy: saveButton.frame.midY))
        spot.tap(); spot.tap() // as quick as two separate taps get here: about a third of a second
        let gap = try XCTUnwrap(ask("Math.round(taps[1] - taps[0])") as? Int)
        RunLoop.current.run(until: Date(timeIntervalSinceNow: 1)) // time for anything the second tap opened to show
        XCTAssertFalse(amount.exists, "The second tap, \(gap) ms after the first, opened a new empty form, as if the expense was lost")
        XCTAssertEqual(rows("$41.17").count, 1, "It should be in the Log once")
    }
}
