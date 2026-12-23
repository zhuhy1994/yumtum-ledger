//  E: visitors: signing in, the demo, the screenshots, and the one link that leaves the app.

import XCTest

final class E_VisitorTests: YumTumTest {

    /// E1. An owner signs in and lands in the ledger, with the welcome page gone. Inside the app this goes a different way from the website (a token from the phone).
    func testE1_ownerSignsIn() {
        open(.visitorWhoIsAlex)
        XCTAssertEqual(rows("$").count, 0, "The ledger can be reached behind the welcome page")
        app.buttons["Sign in with Google"].firstMatch.tap()
        XCTAssertTrue(synced.waitForExistence(timeout: 20), "Signing in didn't open the ledger")
        XCTAssertTrue(app.links["Try the demo"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(addButton.isHittable)
    }

    /// E2. Anyone else is told so, can't reach anything of the ledger, and can get back to the start.
    func testE2_strangerStaysOut() {
        open(.visitorWhoIsAStranger)
        app.buttons["Sign in with Google"].firstMatch.tap()
        XCTAssertTrue(text(containing: "curious.person@example.com").waitForExistence(timeout: 20), "It doesn't say which account was refused")
        XCTAssertEqual(rows("$").count, 0, "Entries can be reached behind the card")
        XCTAssertFalse(text(containing: "Left in").exists, "The budget can be reached behind the card")
        app.buttons["Sign out"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Sign in with Google"].firstMatch.waitForExistence(timeout: 10), "No way back to sign in")
    }

    /// E3. The demo opens inside the app, clear of the clock, keeps what was added after the app is closed, and closes again. There's no Back button on an iPhone.
    func testE3_demoKeepsItsOwnData() {
        open(.visitor)
        func openDemo() {
            app.links["Try the demo"].firstMatch.tap()
            XCTAssertTrue(app.buttons["Close demo"].firstMatch.waitForExistence(timeout: 20), "The demo didn't open")
            XCTAssertTrue(addButton.waitForExistence(timeout: 10))
        }
        openDemo()
        XCTAssertGreaterThanOrEqual(app.buttons["Close demo"].firstMatch.frame.minY, 58, "The way out of the demo is behind the clock")
        addExpense("5.55", name: "Demo Dosa")
        XCTAssertTrue(rows("Demo Dosa", "$5.55").firstMatch.waitForExistence(timeout: 10))
        XCTAssertTrue(text(containing: "Saved in this").waitForExistence(timeout: 10), "It never said that it's saved")
        app.terminate()
        open(.visitor, fresh: false)
        openDemo()
        XCTAssertTrue(rows("Demo Dosa", "$5.55").firstMatch.waitForExistence(timeout: 10), "The demo forgot what was added")
        app.buttons["Close demo"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Close demo"].firstMatch.waitForNonExistence(timeout: 15), "Close demo didn't leave the demo")
        XCTAssertTrue(app.staticTexts["November 2026"].firstMatch.waitForExistence(timeout: 20)) // the test build goes to the ledger from here
        XCTAssertEqual(rows("Demo Dosa").count, 0, "A demo entry is in the real ledger")
    }

    /// E4. “Start over” asks with an iPhone alert. In an app a page's own questions only appear if the shell shows them; without that the button does nothing, or wipes at once.
    func testE4_startOverAsks() {
        open(.visitor)
        app.links["Try the demo"].firstMatch.tap()
        XCTAssertTrue(addButton.waitForExistence(timeout: 20))
        addExpense("5.55", name: "Demo Dosa")
        app.buttons["Start over"].firstMatch.tap()
        let alert = app.alerts.firstMatch
        XCTAssertTrue(alert.waitForExistence(timeout: 10), "It didn't ask")
        alert.buttons["Cancel"].tap()
        XCTAssertTrue(rows("Demo Dosa").firstMatch.exists, "Cancel wiped the demo")
        app.buttons["Start over"].firstMatch.tap()
        XCTAssertTrue(alert.waitForExistence(timeout: 10)); alert.buttons["Ok"].tap()
        wait(20, until: "the demo has started over") { addButton.exists && rows("Demo Dosa").count == 0 }
    }

    /// E5. The link to the code opens outside the app, once, and the app stays where it was. A page that loads in place would trap people: there's no Back.
    func testE5_linkLeavesTheApp() {
        open(.visitor)
        app.links["See the code on GitHub"].firstMatch.tap()
        wait(until: "iOS was asked to open the link") { written("links.txt") != nil }
        XCTAssertEqual((written("links.txt") ?? "").split(separator: "\n").count, 1, "The link was opened more than once")
        XCTAssertTrue((written("links.txt") ?? "").hasPrefix("https://github.com/"))
        XCTAssertTrue(app.links["Try the demo"].firstMatch.isHittable, "The app left its own page")
    }

    /// E6. All five screenshots really show (they're files inside the app), by button and by swipe, and Close goes back.
    func testE6_screenshots() throws {
        open(.visitor)
        app.buttons["View screenshots"].firstMatch.tap()
        let count = text(containing: " of 5")
        XCTAssertTrue(count.waitForExistence(timeout: 10))
        for n in 1...5 {
            wait(until: "picture \(n) is showing") { count.label == "\(n) of 5" }
            try wait(until: "picture \(n) has loaded") { (try ask("(() => { const i = document.querySelector('#shots img'); return i.complete && i.naturalWidth > 200; })()") as? Bool) == true }
            if n < 5 { if n % 2 == 1 { app.buttons["Next"].firstMatch.tap() } else { app.images.firstMatch.swipeLeft() } }
        }
        app.images.firstMatch.swipeRight()
        wait(until: "a swipe the other way goes back one") { count.label == "4 of 5" }
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(app.links["Try the demo"].firstMatch.waitForExistence(timeout: 10))
    }
}
