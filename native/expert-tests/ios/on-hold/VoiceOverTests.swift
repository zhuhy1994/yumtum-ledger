//  ON HOLD: the owner has put all VoiceOver (screen reader) tests on hold until a later release.
//  This file is outside the test target, so run.sh never builds or runs it. To take it up again, move it into YumTumUITests/.
//  It has its own safety rules: the screen must be open before a walk, a walk ends when the same thing is said 3 times,
//  and VoiceOver goes off after every test, also one that failed.

import XCTest

final class VoiceOverTests: YumTumTest {
    override func tearDown() async throws { try? voiceOverOff(); try await super.tearDown() }

    /// F3. With the real VoiceOver: the form says what each field is and what is picked, and VoiceOver can't wander out of the form into the list behind.
    func testF3_voiceOverInTheForm() throws {
        open(.ledger)
        openAddForm()
        let said = try voiceOverWalk(amount, steps: 40)
        let all = said.joined(separator: " | ")
        for words in ["Amount", "Category", "Lunch", "Name", "Remarks", "Save"] { XCTAssertTrue(all.contains(words), "VoiceOver never said “\(words)”: \(all)") }
        XCTAssertTrue(said.contains { $0.contains("Lunch") && $0.localizedCaseInsensitiveContains("pressed") && !$0.localizedCaseInsensitiveContains("not pressed") }, "VoiceOver doesn't say that Lunch is picked: \(all)")
        for outside in ["Previous month", "Synced", "Left in November", "Search the log"] { XCTAssertFalse(all.contains(outside), "VoiceOver got out of the form, to “\(outside)”") }
        XCTAssertFalse(XCUIDevice.shared.voiceOverService.isEnabled)
    }

    /// F4. VoiceOver reads an entry in the Log in one go: what, how much. An owner who can't see the screen has nothing else.
    func testF4_voiceOverInTheLog() throws {
        open(.ledger)
        let said = try voiceOverWalk(app.staticTexts["November 2026"].firstMatch, steps: 34)
        XCTAssertTrue(said.contains { $0.contains("Dinner") && $0.contains("14.96") }, "VoiceOver didn't read the first entry whole: \(said.joined(separator: " | "))")
    }

    /// Apple's audit, the part for screen readers: everything that can be reached has a name.
    func testF5_everythingHasAName() throws {
        open(.ledger)
        for tab in ["Log", "Summary", "Settings"] {
            app.buttons[tab].firstMatch.tap()
            try app.performAccessibilityAudit(for: [.elementDetection, .sufficientElementDescription]) { issue in !(issue.element?.label ?? "").isEmpty } // “$12.50” is a readable name
        }
    }

    // MARK: VoiceOver

    func voiceOverOff() throws {
        let vo = XCUIDevice.shared.voiceOverService
        if vo.isEnabled { try vo.disable() }
    }

    /// Walks VoiceOver forward from the top of `screen`, which must already be open, and returns what it said.
    /// Stops at `steps`, or as soon as the same thing has been said 3 times running (the end, or stuck). VoiceOver is off again afterwards.
    func voiceOverWalk(_ screen: XCUIElement, steps: Int) throws -> [String] {
        XCTAssertTrue(screen.exists && screen.isHittable, "The screen to walk isn't open")
        let vo = XCUIDevice.shared.voiceOverService
        try vo.enable()
        defer { try? vo.disable() }
        var said: [String] = []
        for _ in 0..<steps {
            guard let words = try? vo.moveForward().utterance else { break }
            said.append(words)
            if said.count >= 3, Set(said.suffix(3)).count == 1 { break }
        }
        return said
    }
}
