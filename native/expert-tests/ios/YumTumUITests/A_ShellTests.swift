//  A: the app around the page: opening, the clock and home bar, light and dark, turning the phone, text size.

import XCTest

final class A_ShellTests: YumTumTest {

    /// A1. Opens by itself, with no test helper, twice in a row. Everything it needs has to be inside the app.
    func testA1_opensFromCold() throws {
        for again in 1...2 {
            app.launchEnvironment = [:]; app.launchArguments = []
            app.launch()
            XCTAssertTrue(synced.waitForExistence(timeout: 30), "Opening \(again): it never got to “Synced”")
            app.buttons["Log"].firstMatch.tap() // it opens on the tab used last
            XCTAssertTrue(app.staticTexts["November 2026"].firstMatch.waitForExistence(timeout: 10), "Opening \(again): no month on screen")
            XCTAssertTrue(text(containing: "Left in November").waitForExistence(timeout: 10), "Opening \(again): no budget on screen")
            XCTAssertTrue(addButton.isHittable, "Opening \(again): the + button can't be tapped")
            app.terminate()
        }
    }

    /// A2. Nothing hides behind the clock or the home bar, at rest or scrolled. A web page in an app draws there unless told not to.
    func testA2_clearOfClockAndHomeBar() throws {
        open(.ledger)
        let clock = try XCTUnwrap(ask("parseFloat(getComputedStyle(document.body).paddingTop)") as? Double)
        XCTAssertGreaterThanOrEqual(clock, clockArea, "The page thinks this iPhone has no clock area")
        for tab in ["Summary", "Settings", "Log"] {
            app.buttons[tab].firstMatch.tap()
            wait(until: "\(tab) is selected") { app.buttons[tab].firstMatch.isSelected }
            XCTAssertGreaterThanOrEqual(app.staticTexts["YumTum"].firstMatch.frame.minY, clock, "\(tab): the title is under the clock")
            app.swipeUp()
            // left of the clock's own digits, above them, only the page's plain colour may show
            // (a small phone's strip is filled by the clock's own row: there, only the gap between the clock and the battery)
            let strip = try colours(in: smallPhone ? CGRect(x: 230, y: 1, width: 100, height: 17) : CGRect(x: 0, y: 1, width: app.frame.width, height: 12))
            XCTAssertLessThan(strip.spread, 14, "\(tab): something scrolled in behind the clock")
        }
        XCTAssertLessThanOrEqual(addButton.frame.maxY, app.frame.maxY - (smallPhone ? 8 : 13), "The + button sits on the home bar")
        // the very last thing in the list can be brought clear of the buttons that float over it
        try ask("scrollTo(0, document.documentElement.scrollHeight)")
        let last = app.buttons["+ Add to Week 1"].firstMatch
        wait(until: "the end of the list is on screen") { last.exists && last.isHittable }
        XCTAssertLessThan(last.frame.maxY, addButton.frame.minY, "The last button in the list stays behind the floating buttons")
    }

    /// A3. A tap on the clock goes back to the top. Every iPhone user knows it, and a fixed strip or a locked page breaks it.
    func testA3_tapOnTheClockGoesToTheTop() {
        open(.ledger)
        let title = app.staticTexts["YumTum"].firstMatch, top = title.frame.minY
        app.swipeUp(velocity: .fast)
        wait(until: "the list has scrolled") { title.frame.minY < top - 300 }
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 80, dy: clockArea * 0.6)).tap()
        wait(until: "the list is back at the top") { abs(title.frame.minY - top) < 2 }
    }

    /// A4. Turning dark mode on or off while the app is open changes the page and the clock together, so both can be read.
    func testA4_lightAndDarkWhileOpen() throws {
        XCUIDevice.shared.appearance = .light
        open(.ledger)
        let corner = CGRect(x: 2, y: 300, width: 12, height: 200), clock = smallPhone ? CGRect(x: 100, y: 3, width: 175, height: 14) : CGRect(x: 40, y: 18, width: 100, height: 30)
        for (mode, dark) in [(XCUIDevice.Appearance.dark, true), (.light, false)] {
            XCUIDevice.shared.appearance = mode
            try wait(until: "the page is \(dark ? "dark" : "light")") { let bright = try colours(in: corner).mean; return dark ? bright < 60 : bright > 200 }
            try wait(until: "the clock stands out in \(dark ? "dark" : "light")") { try colours(in: clock).spread > 120 }
        }
    }

    /// A5. Turning the phone with a half-filled form and the keyboard up keeps what was typed, keeps the field in view, and Save works.
    func testA5_turningThePhoneMidEntry() {
        open(.ledger)
        openAddForm()
        focus(amount); type("23.40", into: amount)
        for way in [UIDeviceOrientation.landscapeLeft, .portrait] {
            XCUIDevice.shared.orientation = way
            wait(until: "the screen has turned") { (app.frame.width > app.frame.height) == (way != .portrait) }
            wait(until: "the amount is in view above the keyboard") { amount.frame.minY >= 0 && amount.frame.maxY <= keyboardTop }
            XCTAssertEqual(amount.value as? String, "23.40")
        }
        putKeyboardAway()
        wait(until: "Save can be tapped") { saveButton.isHittable }
        saveButton.tap()
        XCTAssertTrue(rows("23.40").firstMatch.waitForExistence(timeout: 10), "The expense isn't in the Log")
    }

    /// A6. On its side with the keyboard up, the Log can't be read behind the form or behind Search. The iPhone's keyboard is see-through, so whatever is behind it shows.
    func testA6_nothingShowsThroughOnItsSide() throws {
        open(.ledger)
        XCUIDevice.shared.orientation = .landscapeLeft
        wait(until: "the screen has turned") { app.frame.width > app.frame.height }
        var seen: [String] = []
        func look(_ place: String) throws {
            wait(until: "the keyboard is at rest") { let y = keyboardTop; RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.3)); return keyboardTop == y }
            let read = try readableText(in: CGRect(x: 0, y: keyboardTop, width: app.frame.width, height: app.frame.height)).joined(separator: " ")
            let leaked = ["Spent", "Nov", "Left in", "$"].filter { read.contains($0) }
            if !leaked.isEmpty { seen.append("\(place): \(read)") }
        }
        openAddForm(); focus(amount)
        try look("Add expense")
        putKeyboardAway(); app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(amount.waitForNonExistence(timeout: 10))
        app.buttons["Search the log"].firstMatch.tap()
        waitForKeyboard()
        try look("Search")
        XCTAssertTrue(seen.isEmpty, "The Log can be read around the keys. \(seen.joined(separator: " || "))")
    }

    /// A7. Text follows the iPhone's own text size (Settings > Display > Text Size). People who set it larger need it in every app.
    func testA7_textFollowsTheTextSizeSetting() {
        open(.ledger)
        let usual = app.staticTexts["Left in November"].firstMatch.frame.height
        app.terminate()
        open(.ledger, arguments: ["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityL"])
        let large = app.staticTexts["Left in November"].firstMatch.frame.height
        XCTAssertGreaterThan(large, usual * 1.2, "Text is the same size (\(usual) pt high) with the iPhone's text at an accessibility size")
    }
}
