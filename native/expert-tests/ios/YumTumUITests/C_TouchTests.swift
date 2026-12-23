//  C: fingers: sheets, dragging, scrolling, charts.

import XCTest

final class C_TouchTests: YumTumTest {
    private var form: XCUIElement { app.otherElements["Add expense, web dialogue"].firstMatch }
    private func pullTheFormDown() {
        let grabber = app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: app.frame.midX, dy: form.frame.minY + 12))
        grabber.press(forDuration: 0.05, thenDragTo: grabber.withOffset(CGVector(dx: 0, dy: 520)), withVelocity: .default, thenHoldForDuration: 0.05)
    }

    /// C1. Pulling the form down closes it when it's empty, and asks first when something was typed. A slip mustn't lose an expense.
    func testC1_pullDownToClose() {
        open(.ledger)
        openAddForm()
        pullTheFormDown()
        XCTAssertTrue(amount.waitForNonExistence(timeout: 10), "An empty form didn't close")
        openAddForm()
        focus(amount); type("48.37", into: amount); putKeyboardAway()
        pullTheFormDown()
        let keep = app.buttons["Keep editing"].firstMatch
        XCTAssertTrue(keep.waitForExistence(timeout: 10), "It didn't ask before throwing the expense away")
        keep.tap()
        XCTAssertTrue(keep.waitForNonExistence(timeout: 5))
        XCTAssertEqual(amount.value as? String, "48.37", "What was typed is gone")
        wait(until: "the form is back up, with Save") { saveButton.isHittable }
        pullTheFormDown()
        app.buttons["Discard expense"].firstMatch.tap()
        XCTAssertTrue(amount.waitForNonExistence(timeout: 10), "Discard didn't close it")
        XCTAssertEqual(rows("$48.37").count, 0)
    }

    /// C2. With the form open, the list behind stays put, however the form is scrolled, and is where it was afterwards.
    func testC2_theListBehindStaysPut() {
        open(.ledger)
        app.swipeUp()
        let row = rows("$").element(boundBy: 12)
        wait(until: "the list has stopped") { let y = row.frame.minY; RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.3)); return row.frame.minY == y }
        let before = row.frame.minY
        openAddForm()
        app.swipeUp(); app.swipeUp(); app.swipeDown()
        XCTAssertTrue(amount.exists, "Scrolling inside the form closed it")
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(amount.waitForNonExistence(timeout: 10))
        wait(until: "the list is where it was") { abs(row.frame.minY - before) < 2 }
    }

    /// C3. An entry dragged by its handle changes place, the page doesn't scroll along, and the new order is saved.
    func testC3_dragByTheHandle() {
        open(.ledger)
        let dinner = rows("Dinner", "$14.96").firstMatch, bun = rows("Bun", "$2.70").firstMatch, title = app.staticTexts["YumTum"].firstMatch
        app.swipeUp(velocity: .slow)
        wait(until: "the day is on screen") { dinner.isHittable && bun.isHittable && bun.frame.maxY < addButton.frame.minY }
        XCTAssertLessThan(dinner.frame.minY, bun.frame.minY)
        let page = title.frame.minY
        let handle = dinner.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 17, dy: 25))
        handle.press(forDuration: 0.1, thenDragTo: bun.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 17, dy: 48)), withVelocity: .slow, thenHoldForDuration: 0.3)
        wait(until: "Dinner is below Bun") { dinner.frame.minY > bun.frame.minY }
        XCTAssertEqual(title.frame.minY, page, accuracy: 2, "The page scrolled while dragging")
        XCTAssertTrue(synced.waitForExistence(timeout: 10), "The new order wasn't saved")
        XCTAssertFalse(amount.exists, "Letting go opened the entry")
    }

    /// C4. A finger that starts on an entry and moves is scrolling: it opens nothing and moves nothing.
    func testC4_scrollingOpensNothing() {
        open(.ledger)
        let row = rows("Dinner", "$14.96").firstMatch, first = row.frame.minY
        let start = row.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4))
        start.press(forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: 0, dy: -420)))
        wait(until: "the list has scrolled") { row.frame.minY < first - 200 }
        XCTAssertFalse(amount.exists, "Scrolling opened an entry")
        XCTAssertTrue(synced.exists, "Scrolling changed something")
    }

    /// C5. Delete asks, then offers Undo, and Undo brings the entry back whole. Undo is a small target near the bottom buttons.
    func testC5_deleteAndUndo() {
        open(.ledger)
        app.swipeUp(velocity: .slow)
        let bun = rows("Bun", "$2.70").firstMatch
        wait(until: "the entry can be tapped") { bun.isHittable && bun.frame.maxY < addButton.frame.minY }
        let before = rows("$2.70").count
        bun.tap()
        app.buttons["Delete"].firstMatch.tap()
        app.buttons["Delete expense"].firstMatch.tap()
        let undo = app.buttons["Undo"].firstMatch
        XCTAssertTrue(undo.waitForExistence(timeout: 5), "No Undo after deleting")
        XCTAssertEqual(rows("$2.70").count, before - 1, "It wasn't deleted")
        undo.tap()
        wait(until: "the entry is back") { rows("$2.70").count == before && bun.exists }
    }

    /// C6. A tap on a chart shows its numbers, and a tap on a plain area clears them. iPhones send a page no click for plain areas, so the app listens for this itself.
    func testC6_tapAChart() {
        open(.ledger)
        app.buttons["Summary"].firstMatch.tap()
        let budget = app.buttons["Budget"].firstMatch
        XCTAssertTrue(budget.waitForExistence(timeout: 10)); budget.tap()
        let bar = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'November Week 1'")).firstMatch
        XCTAssertTrue(bar.waitForExistence(timeout: 10), "No bar for Week 1 in Summary > Budget")
        let numbers = app.staticTexts["share of the monthly budget"].firstMatch
        XCTAssertFalse(numbers.exists)
        bar.tap()
        XCTAssertTrue(numbers.waitForExistence(timeout: 5), "Tapping the bar showed no numbers")
        XCTAssertLessThanOrEqual(numbers.frame.maxY, app.buttons["Log"].firstMatch.frame.minY, "The numbers are under the tab bar")
        app.staticTexts["YumTum"].firstMatch.tap()
        XCTAssertTrue(numbers.waitForNonExistence(timeout: 5), "Tapping elsewhere didn't clear the numbers")
    }
}
