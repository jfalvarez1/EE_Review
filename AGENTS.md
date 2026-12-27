# EE Review

## Standing rules

These rules come from mistakes that were on the site once. Each rule in the table has a check, and the names in the last column are scripts in the tools folder. `node tools/audit.js` runs them all, and GitHub runs the audit before it publishes. A check finds only the cases it was written for, so read the page too.

| Rule | Mistake it prevents | Check |
| --- | --- | --- |
| Give a drawn instrument every control of the real one, in the same arrangement and with the same labels. A control that the lab does not need still says what it does. Give advice only where it works. Draw it yourself, without the logo or the name of the maker on the housing. Keep the class names of the panel out of assets/styles.css. | A simplified panel that did not prepare anyone for a real oscilloscope, advice to turn a knob that could not help | `test-scope-lab`, including `--browser` |
| Draw every circuit with `ComponentModels.diagram`. | Old drawings with gaps, dots without a wire and wires through parts | `check-schematic-format`, `check-diagram-nets`, `test-diagram-geometry` |
| Use the symbols in assets/component-models.js, the right way around. Use its ground symbol too. | A curved plate on the plus side, a reversed diode | `test-symbol-shapes`, `test-polarized-capacitor`, `test-diode-direction`, `test-circuit-connections` |
| Wire straight, with few bends and crossings. Turn or flip a part before you bend a wire. | Zigzags and S-shaped wires | `test-wiring-style` |
| Look at a new or changed circuit first. Then put its connections on record with `node tools/test-circuit-connections.js`. Use `--new` for a new drawing, and `--accept` with its name for a changed one. | A drawing that shows another circuit than the text | `test-circuit-connections` |
| Keep the scales and the starting trace fixed during a slider sweep, in signal labs and in two-trace scopes. If a trace does not fit, widen its scale just enough to hold it and say so on the chart. If a slider moves a trace by less than the width of its line, say in the caption where to look. Offer Auto fit separately where small signals need it. Check the drawn height at each step. | A growing waveform looks smaller when the vertical limits double | `test-astra-response-labs`, `test-scope-scales` |
| Show the source, input and load on the same time and voltage scales when teaching signal loss. Use the exact divider for each stage. | An approximate input loss exceeds 100% and identical waves hide the attenuation | `test-op-amp-lessons-a` |
| Give each subject step a direct lesson or activity and each expanded career skill a way to practice. Check the links on the rendered pages. | Students open a question with no explanation or next step | `test-astra-module-00` |
| Keep curves inside their axes and give every line a name. The level part of a curve has to stay in view at both ends of every slider. | Cut-off, stretched or wrongly scaled curves, dashed lines without a meaning | `test-chart-curves`, `test-drawn-charts`, `test-lesson-plots` |
| Keep the letters in a picture file readable on a phone: at least 9 pixels when the picture is 340 pixels wide. Do not put a wide picture into a box that scrolls. Draw charts of simulation results with `node tools/draw-result-charts.js`. The check reads SVG files only, so look at a photo or a screenshot yourself. | Letters 4 pixels high, charts that a phone cuts off | `check-picture-lettering`, `draw-result-charts --check` |
| Use MathJax for displayed equations. Typeset fractions, roots and parallel combinations. Check the rendered math at all three widths. | A formula looks like code even when the page fits | `test-astra-module-21` |
| Give a long formula a line of its own. Inside a sentence it can make the whole lesson scroll sideways on a phone. | Pages that slide to the side | `figure-browser-audit` |
| Keep a value on one line with its unit. The page does this by itself with assets/unit-spaces.js. Add a new unit there. The same file keeps the number of a lesson whole, such as 32-5. | 50 at the end of a line and Ω at the start of the next, a link that breaks inside "Lesson 32-5" | `test-unit-spaces` |
| Look at a page on a phone from its first line to its last, not only at its figures. A formula must begin inside its box, a period stays with the formula in front of it, a formula that scrolls must say so, and no table row is higher than 600 pixels. The page enlarges small letters on a phone, so leave room in each box for its label. The browser audit measures this. | A formula without its first symbol, a row 900 pixels high with two words in each line, a name that stood half outside its box | `figure-browser-audit`, `check-css` |
| Write numbers one way: 10 kΩ, 25 °C, 5%. A calculator prints four digits, or six where two close values are subtracted. | 49.999 instead of 50, 10kΩ beside 10 kΩ | `check-unit-spaces` |
| Accept a right answer with or without its unit. It may be off by 5% at most. Only a value read from a chart or a simulator may be off by more. Where the answer is a share, 1 or 100% is wrong. The number of such questions and lab table rows in each lesson is on record under "wide" and "rows" in tools/fixtures/course-rules.json. | Right answers refused, wrong answers accepted | `test-typed-answers`, `test-exercise-widget` |
| Make every printed sum come out from the numbers that stand in it, also in hints and solutions. The check cannot read a sum with a symbol in it, so work that one out yourself. | 0.64 × 2 = 1.29, because a hidden digit was used | `check-arithmetic`, `test-lesson-corrections` |
| Give every option of a choice question its own reason, the wrong ones too. Take the wrong options from mistakes that people really make. The length of an option or the word "because" must not give the answer away. Every lesson of the first two semesters needs such a question. Do not put a new question before an old one in the same lesson, because the saved answers go by position. | "Not quite" with nothing to read, a right answer that is always the longest | `check-choice-questions` |
| Give a slider a step that contains its starting value. The browser moves any other value to the nearest step. In the HTML, give each result box the value that the page will calculate at the start. | A calculator that opens with 4.47 kΩ below a text that works with 4.71 kΩ, a box that shows an old result for a moment | `check-slider-starts` |
| Do not use `repeat()` in a `grid` or `grid-template` rule that names its areas. A browser drops such a rule without a message. | Two pictures on top of each other | `check-css` |
| Draw a recording of a serial bus so that a student can read it. Each part begins where the last one ended, and all parts have one time scale. A separate decoder has to read the answer from the drawn lines. | A part called "Pulses 9 to 16" that showed ten pulses | `test-bus-lessons`, `test-bus-player` |
| Leave no box, paragraph or list empty. | A frame with nothing in it | `check-empty-containers` |
| Give every design task and every fault exercise a case in tools/design-fault-cases. The check then tries all values and all causes. | Two right answers where the page accepts one | `test-design-faults` |
| Circuit Toy is the circuit simulator linked in README.md. Give a lab built for it the values and the results that it shows. The checks cover steady voltages and currents only. | Labs that do not work as printed | `check-sim-values`, `test-sim-dc-case` |
| No colored bar on the left of anything, no glow, no tinted boxes side by side, no labels such as "Important:". No emoji in a heading and no color written into a heading or a table cell. Let columns wrap by themselves on a phone. | A page that looks like a stock template | `check-css` |
| Write American English in short, plain sentences. No canned phrases such as "that is the whole trick". No dashes or semicolons in new text. | Text that sounds machine-made | `check-course-rules` |
| Break up long passages: at most 100 words in a paragraph or an answer, and 320 without a heading, list or picture. | Walls of text | `check-course-rules` |
| Link an interview case in assets/study.js to a lesson that teaches its topic. Name two terms for it in tools/fixtures/course-rules.json. The check finds words. It cannot tell whether the lesson teaches the topic. | A case about a topic that its lesson never mentions | `check-course-rules` |
| Give each career interview its own question, a worked answer and a visible link to the lesson behind it. Check the follow-up on a phone. | Forty paths that asked the same question without teaching the skill | `test-astra-module-00`, including `--browser` |
| Give every career path in assets/study.js six different lessons, basics first. Open each lesson before you list it, because a title can mislead. The check finds missing lessons and equal lists. It cannot tell whether a lesson fits the job. | A path for control engineers that began with Ohm's law | `test-astra-module-00` |
| Each box in the map of the chip design flow explains its step and links only to a lesson that teaches it. A box without a lesson promises none. When you add a lesson for a box, change its link in assets/chip-lab.js and its entry in tools/fixtures/chip-flow.json. The page enlarges labels below 12 px after the drawing is done, so draw them large enough for a phone. | A box that leads nowhere, a promise that stands there for months, or a name that sticks out of its box | `test-chip-flow`, including `--browser` |
| The menu entries Interviews and Projects always open their list, also while one interview or project is open. | No way back to the interview topics | `test-astra-module-00` |
| Learn lists every topic, and a topic opens with all of its lessons. Suggestions come after the list. Give a new module a home topic in `topicModules` in assets/study.js. Its lessons then join the topic by themselves. | Three menu entries for the lessons, and none of them showed all lessons of a topic | `test-astra-module-00`, including `--browser` |

Five of these scripts have a second part that needs a browser and Playwright, which you install yourself. The strict browser audit in the next section needs both too. The audit and GitHub skip all six, so run them before a push: `node tools/test-lesson-plots.js --browser`, `node tools/test-chip-flow.js --browser`, `node tools/test-astra-module-00.js --browser`, `node tools/test-scope-lab.js --browser`, `node tools/test-bus-player.js --browser` and `node tools/figure-browser-audit.js --strict`. The first one also looks for a number that covers part of an axis line.

These are examples of mistakes that the checks do not see:

- a circuit that a lesson draws line by line and not with `ComponentModels.diagram`
- a ground symbol with a wrong shape
- a curve or a slider answer at the wrong height, unless you add it to part 2 of `tools/test-chart-curves.js` or to `tools/test-drawn-charts.js`
- a line without a name, or a menu entry that does not open its list, if you skip the browser parts
- too many digits in the text, or in a calculator that does not print with `show()`
- a sum with a symbol in it, or a sum told in words, such as "3 apples and 4 pears are 8 pieces"
- an old dash that was swapped for a new one, because the check only counts them
- a wrong value in a lab table without the mark `dc: true`. The top of `tools/check-sim-values.js` explains this mark
- a chart question whose allowed error is too wide
- a wrong reason under an option, two options that are both right, or a new question placed before an old one

These four points have no check at all:

1. **Facts.** Take a number, a limit or a part value from a source that you opened, or from your own calculation. Do not cite a search result. Open the page that it points to. If something is unverified, say so in the commit message.
2. **Reviews.** Three separate readers go through every new or changed lesson before it is published. The first looks for technical errors, the second for text that sounds machine-made, and the third reads as a newcomer. They can be people or AI agents, but none of them wrote the text. Fix what they find and have the fixes read again.
3. **Look at the page.** Open every changed page at 390, 1043 and 1280 CSS pixels.
4. **Other copies.** When you find a mistake, search the whole course for the same mistake and fix every one. Then add a check, prove with a planted mistake that it fails, and add the rule to the table above. Never loosen a limit, drop a test or add an exception to get a release through.

## Review of lesson links and controls

1. Open each subject step and career skill as a student. Answer the opening question in plain language. Put the next lesson, lab, example or project in that step. Show what the link teaches and add a diagram when direction, timing or connections matter. A list at the bottom alone leaves a student guessing. Check that each link opens the intended material.
2. For a signal slider, choose the starting condition and show a named reference trace. Hold voltage and time scales fixed during the comparison when practical. A larger amplitude must look larger. Let a change in damping show up in ringing and settling. Test the actual trace at the start, middle and both ends, including values on either side of any old scale change.
3. If one range hides small effects, provide a clearly labeled zoom or Auto fit. Keep the original and current signals visible on the same axes. Explain any deliberate change in scale. Check the results and captions at all three widths with floating navigation visible. Verify it moves clear of the controls.
4. Include these points in handoffs. Release desktop control as soon as the interactive step ends. Run unattended checks in an isolated browser profile.

## Figure review

Run these checks for every changed diagram, plot, board view, animation and interactive figure, including changes to shared renderers.

1. Identify every affected lesson and compare the original and revised render on the actual page. Inspect desktop and phone views at 1280 and 390 CSS pixels and the intermediate layout at 1043. Open disclosures, scroll the full figure into view, and wait for fonts, images and calculations. Verify each image has loaded. Check the smallest labels, contrast, visible edges, leader lines, intended junctions and any crossings. Confirm that diagrams fit their column with no sideways scrolling.
2. Compare the visible drawing, caption, prose, worked examples, exercise answers, alternative text and data. Check polarity, references, pin names, component values, physical layer spans, return paths, units, axes and limits against the source or an independent calculation. Verify the view from a beginner's perspective after the accuracy review. Introduce unfamiliar symbols with a visible key before the first example. Review legacy graphics for visual consistency even when their geometry passes. Label illustrative constructions and distinguish calculated, simulated and measured data.
3. For interactions, check default, limit and intermediate states and resize in both directions. Confirm the output, annotations, table and units stay synchronized. Check the actual rendered pixels for canvas, imported images, hidden panels and Blender exports. A green automated check alone cannot confirm a circuit or a physical layout.
4. Run `node tools/figure-browser-audit.js --strict` with Playwright and a local browser, `node tools/audit.js --full`, and `python3 tools/test_serve.py`. Record exact coverage, skips and any unresolved discrepancy. Keep private screenshots and working files out of the published tree. After a push verify that published files match the reviewed commit.
