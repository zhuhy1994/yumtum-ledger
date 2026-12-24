# Credits

## Scripts in this repo that others wrote
`.audit/probe-core.js`, `probe-focus.js`, `probe-heuristics.js`, `probe-ltr.js` and `probe-perception.js` are unchanged copies from
[ux-ui-audit](https://github.com/uxbyissa/ux-ui-audit) by UXBYISSA. They're under the MIT licence, not this repo's. The same notice sits beside them in `.audit/probes-LICENSE.txt`:

```text
MIT License

Copyright (c) 2026 UXBYISSA (uxbyissa.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Skills that were consulted
Nothing from these is copied here, apart from the scripts above. They shaped questions and checks, and the rules are YumTum's own wording.

| Skills | Used for |
|---|---|
| [design-skills](https://github.com/cuellarfr/design-skills) (MIT) | Critique, interaction design, UX writing, research, strategy, accessibility |
| [ux-ui-audit](https://github.com/uxbyissa/ux-ui-audit) (MIT) | The first audit, and a later one |
| [mobile-app-design](https://github.com/uxkin/agent) (MIT) | iOS review and flows |
| Anthropic's design, engineering, data and chart skills for Claude | Design systems, UX copy, research synthesis, debugging, test strategy, thresholds, palette |
| Backend, test-planning and UX-discovery skill packs from Claude's plugin directory | Planning, test design, the first look at who uses the app |

## Guidelines
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): contrast, target size, focus, dragging.
- [Apple's Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines): sheets, bars, tap targets, text size.
- [Material Design](https://m3.material.io): tap targets on Android, and how long a message without a button stays.
- [Nielsen's ten usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/): the first audit.
- [Android: gesture navigation](https://developer.android.com/develop/ui/views/touch-and-input/gestures/gesturenav) and [Chrome: drawing to the edge](https://developer.chrome.com/docs/css-ui/edge-to-edge).
