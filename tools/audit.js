#!/usr/bin/env node
/**
 * RUN EVERY CHECK
 *
 * One command, one exit code. Each checker below exists because something was
 * actually broken and nothing noticed - the reason is recorded next to it, so
 * the list reads as a history of what has gone wrong here rather than as a
 * generic lint suite.
 *
 * Gating checks fail the run. Advisory ones report and never fail: they measure
 * things that are improving rather than things that are correct, and a build
 * that is permanently red is a build nobody reads.
 *
 *   node tools/audit.js           gating checks, summarised
 *   node tools/audit.js --full    also run the advisory surveys
 *   node tools/audit.js --verbose print each checker's own output
 */

'use strict';

const { execFileSync } = require('child_process');
const path = require('path');

const ROOT = path.dirname(__dirname);
const FULL = process.argv.includes('--full');
const VERBOSE = process.argv.includes('--verbose') || process.argv.includes('-v');

const GATING = [
    ['test-link-power.js', 'loss, eye, power-network, tolerance and trade-study numbers match independent calculations and LTspice'],
    ['test-link-power-lessons.js', 'every figure printed in the signal, power and tolerance lessons matches the model'],
    ['test-grid-safety.js', 'approach distances, order of work, arc-flash boundary and meter ratings match OSHA and their other sources'],
    ['test-grid-faults.js', 'figures and calculators in the AC power, per-unit, transformer, fault and voltage lessons match separate calculations'],
    ['test-grid-protection.js', 'settings, clearing times, arrester checks and feeder figures in the protection, substation and distribution lessons match separate calculations'],
    ['test-grid-lines.js', 'overhead-line constants, ampacity, sag, clearance and loadability in the line lessons match separate calculations'],
    ['test-grid-texas.js', 'inertia, ERCOT, 2021 storm and AEP figures match their sources and separate calculations'],
    ['test-lesson-plots.js', 'Responsive lesson plots, reference ranges and coverage'],
    ['test-drawn-charts.js', 'Named line charts and one-slider charts calculated again from the numbers in the lesson'],
    ['test-follow-charts.js', 'Charts that follow the sliders of Lessons 6-7, 6-9 and 1-6, worked out a second way at both ends of every slider'],
    ['test-chart-curves.js', 'Every chart read back: axis numbers in their places, no curve pressed against its frame, and curves calculated again'],
    ['test-figure-quality.js', 'Canvas typeface and resolution, resize and standalone build'],
    ['test-responsive-figures.js', 'Figure labels stay readable in narrow and crowded panels'],
    ['test-emc-figures.js', 'EMC figures, circuit models, units and control limits'],
    ['test-astra-module-01.js', 'Module 01 circuit connections and diagram content'],
    ['test-astra-module-02.js', 'Module 02 circuit connections and diagram content'],
    ['test-astra-module-09.js', 'Module 09 circuit connections and diagram content'],
    ['test-astra-module-10.js', 'Module 10 circuit connections and diagram content'],
    ['test-astra-module-17.js', 'Module 17 circuit connections and diagram content'],
    ['test-astra-module-19.js', 'Module 19 circuit connections and diagram content'],
    ['test-astra-module-18.js', 'Sensor interfaces, figures, limits and worked results'],
    ['test-astra-module-26.js', 'Project models, limits, worked answers and drawings'],
    ['test-astra-module-21.js', 'RF Analog equations, validity limits, quizzes and figures'],
    ['test-astra-module-08.js', 'Advanced Analog Blocks circuits, sliders, scope and quiz keys'],
    ['test-astra-module-20.js', 'Communication interfaces, redraws, faults and timing margins'],
    ['test-astra-module-27.js', 'Power grid predictions, chart lifecycle, signed quantities and limits'],
    ['test-astra-module-23.js', 'Real-world scenarios, limits, exercises and figures'],
    ['test-astra-module-24.js', 'Troubleshooting models, diagnostic decisions and figures'],
    ['test-astra-module-03.js', 'Feedback and op-amp input nets, load and TIA crossovers, injected opens and shorts'],
    ['test-astra-module-06.js', 'MOSFET pin orientation, gate references, SOA and diode paths'],
    ['test-astra-module-07.js', 'MOSFET overlap, FOM units, heating, SOA limits and canvas containment'],
    ['test-astra-module-11.js', 'EMI rise time, load power and buck frequency tradeoffs'],
    ['test-astra-module-12.js', 'PSRR, supply ripple, sensor gain and noise budgets'],
    ['test-astra-module-13.js', 'Converter scope plots, LDO feedback and headroom'],
    ['test-astra-module-14.js', 'Buck-boost voltage, timing, volt-second balance and SEPIC return'],
    ['test-astra-module-15.js', 'CC-CV current, delivered charge and shared time axes'],
    ['test-astra-module-29.js', 'KiCad trace measurements and opposite-face placement'],
    ['test-astra-response-labs.js', 'Interactive input and output traces, circuit symbols and transfer functions'],
    ['test-scope-scales.js', 'A larger signal never looks smaller in a two-trace scope, at up to 61 positions of each slider and at the corners'],
    ['test-astra-module-16.js', 'Baxandall feedback and 27 response values'],
    ['test-toy-audio.js', 'building tables of the audio lessons for Circuit Toy: parts, connections and the printed readings, calculated a second time'],
    ['test-audio-lessons.js', 'lessons 16-5, 16-11, 16-12 and 16-15 to 16-17: the woofer against its data sheet, the crossover, the diodes and every harmonic calculated a second time, each setting of each lab, the limits of the sound and every answer'],
    ['test-synth-circuits.js', 'the circuits behind the synthesizer and the pedals: every value worked out again from the parts, every printed sum, the marks and the drawings'],
    ['test-music-lessons.js', 'the lessons of Module 39: an instrument on each page, no other source of sound, sources, links, a promise for what one can hear, and the end of a sound when the system takes the device away'],
    ['test-music-39-01.js', 'Lesson 39-1: the voltage of the capacitor, the current of each key, the harmonics of each pulse and the time to empty C, all calculated a second time'],
    ['test-music-39-02.js', 'Lesson 39-2: the sawtooth through four stages, one stage read back from its drawing, and the loop at every place of the Resonance knob'],
    ['test-music-39-03.js', 'Lesson 39-3: the voltage of the envelope, the time to 5 V, the fade in decibels and the gain of the amplifier, walked through in small steps'],
    ['test-music-39-04.js', 'Lesson 39-4: both op-amps of the slow wave, cents and hertz for 37 notes, and the tones that a fast tremolo adds'],
    ['test-music-39-05.js', 'Lesson 39-5: the clock, the counter and the pots walked through step by step, each drawing read back as a circuit, the voltage of each note, and the table for Circuit Toy'],
    ['test-music-39-06.js', 'Lesson 39-6: samples passed on through the chain switch by switch, the delay of each number of chips, every echo in the loop, and the pitch of the chorus'],
    ['test-music-39-07.js', 'Lesson 39-7: Miller capacitance on one shared voltage scale, 50 RP×RQ nodal solves, wah promises and Circuit Toy schematic'],
    ['test-music-39-08.js', 'Lesson 39-8: 41 phasor-arrow frequencies, 33 VGS×stage sweeps, Shockley JFET model, phaser gap promises and Circuit Toy schematic'],
    ['test-music-39-09.js', 'Lesson 39-9: 10 R2 bias waveforms, 8 temperature states with live fuzz coupling, 4 even-harmonic promises, 6-pedal board and Circuit Toy schematic'],
    ['test-music-39-10.js', 'Lesson 39-10: 28 bench states, 62 unclamped temperature×tempco drift curves, kT/q physics, 5 pitch/beat promises and compensated expo schematic'],
    ['test-synth-lab.js', 'the synthesizer and the pedal board: the filter against its formula, the envelope, the pitch of 25 keys, 27 knobs against their sources, the limit of the loudness and what the name of each ready sound promises'],
    ['test-astra-module-05.js', 'BJT bias, matched-pair polarity, steering current, LED drive and derating'],
    ['test-astra-module-28.js', 'Mic preamp input polarity, feedback, subtraction and noise controls'],
    ['test-astra-module-25.js', 'System design cases, diagrams, prediction controls and quiz units'],
    ['test-astra-module-22.js', 'EMC scope, source labels and distance conversion'],
    ['test-grid-figures.js', 'labels in the grid drawings lie inside the picture, apart, clear of lines and readable on a phone, at every control setting'],
    ['test-part-pictures.js', 'photos with numbered parts: markers, texts, walk and quiz, a record with a checksum for every picture, and the credit on the page'],
    ['test-plant-lessons.js', 'lessons 32-35, 32-36 and 3-18: the Stop button in every state against the drawn circuit, the five signals with every row of readings and every answer against a second model, the fault bands at every current, the case, the 34 incidents that stay hidden until the reader guesses, the two contactors through every short series of presses, the linked contact, the valve that the reader moves by hand, its loop at every setting, the three loops with their tests, and the numbers of the practice questions'],
    ['test-building-lessons.js', 'lessons 37-1 to 37-5: the panel after every swap, the one-line diagram in every state of its breakers, the fault current at each step of the slider, both trip curves read back from the chart, the ghost voltages in the text, and the numbers of the practice questions'],
    ['test-radio-lesson.js', 'lesson 21-18: the arrow at every place of the station against a receiver that multiplies a real wave over time, AM and FM against a second demodulator, every slice of the band, the noise of 8-bit numbers measured, the steps of the open driver'],
    ['test-curious-lessons.js', 'lesson 38-1: Chua\'s circuit solved a second time without steps. The name and the size of the curve on the way down and up, the six settings where it changes, a picture that rests when nobody can see it, the moment when two runs part, the current of the special part at every step, and four coils'],
    ['test-lock-in.js', 'lesson 38-2: the lock-in amplifier. Rise and scatter of the output for each averaging time over many runs, the four traces against a second filter, the switched amplifier solved node by node at every step, the noise bars, the picture of the connection with a covered LED and a leaking reference, and the numbers of the text'],
    ['test-metal-detector.js', 'lesson 38-3: the metal detector. The answer of each coin and of a gold ring integrated over time, the field beside the coil from elliptic integrals, the whole circuit with both switches over time, the field inside an iron ball, the curves against the depth and the numbers of the text'],
    ['test-grid-terms.js', 'every abbreviation in the grid lessons is spelled out where it is first used, or earlier'],
    ['test-opening-figures.js', 'the first lesson opens with the ideal op-amp, and its circuits have the right nets, signs and impedances'],
    ['test-astra-module-00.js', 'FE topic ranges, worked answers and study links to the live curriculum'],
    ['test-navigation.js', 'the order of the topics in Learn, the home topic of each module, and no part of the page Change goal is left'],
    ['test-lesson-taps.js', 'the round arrow to the next lesson makes room for whatever can be tapped, and an answer below the screen comes into view'],
    ['test-iphone-fit.js', 'the page stays clear of a camera cutout, lists have a visible arrow and the explanation of a tapped byte comes into view'],
    ['test-astra-module-31.js', 'Engineering Mathematics labs, all slider combinations and practice widgets'],
    ['test-bus-player.js', 'UART, SPI, I2C, SWD, JTAG, CAN, I3C, SPMI and gamepad animations: every message read back from its wires by separate decoders, drivers, pictures and sentences of every step'],
    ['test-bus-lessons.js', 'lessons 20-14 to 20-22: recordings read back from their drawn lines, practice answers, two outputs on one wire, and a reason for every choice of a bus'],
    ['test-hdmi-lessons.js', 'module 35: an HDMI encoder and decoder of its own, all 108 settings of the rate calculator, pictures measured, recordings read from their lines, every answer worked out again'],
    ['test-usb-lessons.js', 'module 36: every plug measured over every socket, the contacts of each job, the oval plug turned over, the CC circuit solved at all settings, twelve names with their rates, ports with drives, every answer worked out again'],
    ['test-usb-protocol.js', 'lessons 36-5 to 36-7: the first quarter of a second with every device and fault, read back from the drawn levels, the requests and descriptors taken apart by a second parser, every set of devices in the timetable, every answer worked out again'],
    ['test-pc-lessons.js', 'lessons 35-3 to 35-10: every setting of the delay lab against a simulation of single presses, the blind test, the worn stick at every setting, all 512 sets of keys in the matrix, the report of the keyboard, the mouse at every move, counts and pointer steps, all 256 bytes on the wires of USB, the wires of three cables, the time of a copy, the pull of a turning weight, the pulses for a motor and a weight on springs, drawings measured, every answer worked out again'],
    ['test-safety-lessons.js', 'lessons 11-17 to 11-20: the oven with every set of faults and its circuit, the fault tree with every set and its sums, the proof test, 100 fans and three Weibull plots, worked out a second time'],
    ['test-digital-lessons.js', 'Verilog and microcontroller labs against separate formulas, fixed chart scales and listings that fit a phone'],
    ['test-chip-flow.js', 'the map of the chip design flow: every box, its text, its link to a lesson that teaches it, its arrows and buttons'],
    ['test-chip-design.js', 'module 34: the counter in code and in gates, the nine-gate flip-flop, gates as switches, transistors and nets read out of every layout, the cell library, every lab setting and every answer, worked out a second time'],
    ['test-control-board-lessons.js', 'state space, Kalman, stencil and board test labs against separate calculations, fixed chart scales and the bits in the scan pictures'],
    ['test-astra-module-32.js', 'Digital Design labs, all slider combinations and practice widgets'],
    ['circuit-response.js', 'the solver behind the design and fault exercises agrees with known formulas over frequency and time'],
    ['circuit-transistor.js', 'the solver for circuits with transistors agrees with known formulas at rest, in saturation and over time'],
    ['test-design-faults.js', 'Design tasks tried with every value and fault exercises solved for every cause, then each of their numbers changed once'],
    ['test-module-33.js', 'First Circuits: every printed sum, the list of values each lesson uses, every drawing solved from its labels, every question, and three labs at each setting'],
    ['test-live-circuits.js', 'live circuits at every position of their sliders and switches: read back from the picture and solved again with exact fractions, and planted mistakes'],
    ['test-engineering-labs.js', 'digital control, channel capacity, motor starting, hazardous areas, code sizing and field test labs at every setting'],
    ['test-course-storage.js', 'saved learning records survive storage failures and deletion stays scoped to the course'],
    ['check-structure.js',
     'lessons stay fragments: no standalone documents, stray nav, <h1> or netlists'],
    ['check-titles.js',
     'the sidebar names the lesson the file actually contains'],
    ['check-markup.js',
     'unbalanced tags the browser hides by silently reparenting'],
    ['check-lesson-js.js',
     'a syntax error in one lesson fails at runtime, silently, in that lesson only'],
    ['check-diagram-nets.js',
     'check every circuit variant for unconnected pins, near misses, shorts and unsupported calls'],
    ['test-diagram-net-faults.js', 'inject opens, bypasses, dotted crossings and invalid data'],
    ['check-drawn-shorts.js',
     'one wire drawn over another, joining two nets that should be separate'],
    ['test-polarized-capacitor.js',
     'a curved plate bent the wrong way, or a capacitor drawn with + on the lower side'],
    ['test-symbol-shapes.js',
     'a symbol with a loose lead, a misplaced arrow or a winding turned away from its core'],
    ['test-diode-direction.js',
     'a diode or other one-way part drawn against the way its circuit conducts'],
    ['test-circuit-connections.js',
     'a drawn circuit whose parts, pins or connections differ from the reviewed record'],
    ['test-wiring-style.js',
     'zigzag, slanted, crossing or winding wires, and wires drawn over a part'],
    ['test-lab-labels.js', 'no line or curve runs through a label in the interactive labs'],
    ['test-all-canvases.js', 'a canvas that stays empty or unlabeled, or a lesson script that stops with an error'],
    ['test-drawing-labels.js',
     'cut, overlapping or tiny labels in any drawing, and drawings in the older format'],
    ['check-svg-nets.js',
     'render circuit variants in the lesson harness, including switched topologies'],
    ['check-raw-svg.js',
     'the fourth drawing style - hand-written <line> markup - and its wires that go nowhere'],
    ['check-svg-legibility.js',
     'an SVG class no stylesheet defines: black ink on a black panel, invisibly'],
    ['check-hand-drawn.js',
     'freehand circuit constructors and aliases with no auditable component pins'],
    ['check-schematic-format.js',
     'a circuit written as literal <svg> markup with hard-coded ink, outside the schematic system'],
    ['test-diagram-geometry.js',
     'rendered introductory and audio diagrams: overlapping labels, wires through text and malformed arrow markers'],
    ['test-intro-interactives.js',
     'bench predictions and stability/slew controls must agree with their stated circuit models'],
    ['test-rf-filter-models.js', 'RF filter curves and group delay must match independent analog prototypes'],
    ['test-rf-matching.js', 'RF network equations, source/load reversal and control geometry'],
    ['test-pdn-layout.js', 'complex capacitor-bank impedance, shared inductance and worked examples'],
    ['test-field-evidence.js', 'published field-solver data, source hashes and independently recomputed PI/SI diagnostics'],
    ['test-protocol-evidence.js', 'LTspice signal-fault exports, independent analytical checks and native drawing'],
    ['test-power-topologies.js', 'boost nets and Sallen–Key capacitor placement'],
    ['test-coupled-vr.js',
     'coupled-winding equations, magnetic modes and current summation agree at equal common-mode inductance'],
    ['test-lesson-corrections.js',
     'formulas, rules of thumb and sources that were wrong while every sum still evaluated'],
    ['test-op-amp-lessons-a.js',
     'op-amp lessons 1-1 to 1-4: signs, gains, phases and plots worked out from the circuit'],
    ['test-op-amp-lessons-b.js',
     'op-amp lessons 1-5 to 1-10: error budgets, PSRR, datasheet sums, output-stage wiring and load lines'],
    ['test-op-amp-lessons-c.js',
     'op-amp lessons 1-11 to 1-17: differential swing, rectifier diodes, references, composite and current-feedback bandwidth'],
    ['test-redditor-module-01-a.js',
     'op-amp lessons 1-1 to 1-6 after the accuracy review: noise-gain bandwidth, PSRR curves, regulators, DC errors'],
    ['test-redditor-module-01-b.js',
     'op-amp lessons 1-7 to 1-12 after the accuracy review: datasheet figures, stability margins, bias rules, output stages'],
    ['test-redditor-module-01-c.js',
     'op-amp lessons 1-13 to 1-17 after the accuracy review: part categories, CFA feedback resistor, selector, photodiode margin'],
    ['test-layout-rules.js',
     'grounding, critical length, decoupling, stackup and spacing advice that differs between lessons'],
    ['check-bias.js',
     'no drawn BJT stage demands more voltage than its supply has'],
    ['check-canvas-circuits.js',
     'no NEW circuit drawn on a canvas, where it cannot be verified'],
    ['test-scope-lab.js', 'Every control of the drawn oscilloscope answers, trigger, Autoset, cursors'],
    ['test-meter-panel.js', 'The drawn multimeter of Lesson 33-9 in every state: display, words, fuse and leads, worked out separately'],
    ['test-unit-spaces.js',
     'a value and its unit on two lines, as in 50 at the end of a line and Ω at the start of the next'],
    ['check-picture-lettering.js',
     'picture files with letters too small to read on a phone'],
    ['draw-result-charts.js --check',
     'charts of simulation results that no longer match their data in docs/data'],
    ['check-unit-spaces.js',
     'values such as 10kΩ beside 10 kΩ, in the text and in what the pages print'],
    ['check-course-rules.js',
     'British spelling, canned phrases, walls of text, and interview cases whose lesson leaves out the topic'],
    ['check-css.js',
     'the phone layout rules a later stylesheet rule can silently undo'],
    ['check-palette.js',
     'a colour key that does not exist: undefined on strokeStyle is a silent no-op'],
    ['check-element-ids.js',
     'getElementById for an id the markup lacks: the throw kills the rest of the handler'],
    ['check-widget-args.js',
     'a widget given an argument shape it cannot render - the [object Object] class of bug'],
    ['test-exercise-widget.js',
     'every exercise shape lessons write shows its choices and marks answers right, with a sensible tolerance window'],
    ['test-typed-answers.js',
     'an answer box or a Verify it table that refuses its own answer when the unit is typed after it'],
    ['check-empty-containers.js',
     'a figure the markup promises, with a caption, that no code ever draws into, or a box with nothing in it'],
    ['check-slider-starts.js',
     'a slider that opens on another value than its lesson, because the browser moves it to the nearest step, and a result box that shows an old value first'],
    ['check-operable.js',
     'a lesson without a figure to operate, or with more than 1,000 words between two figures, that is not on record. The record can only get shorter'],
    ['check-choice-questions.js',
     'a choice question without a right answer or without a reason under an option, and answers that can be guessed'],
    ['check-build-nets.js',
     'a build table you cannot wire up: a lead going nowhere, or a node it never builds'],
    ['check-build-values.js',
     'a component with no value: perfectly wired, and nothing a reader can actually enter'],
    ['check-lesson-key.js',
     'a checklist keyed to another lesson, so two lessons share progress and neither can tell'],
    ['check-sim-values.js',
     'a SimCheck that disagrees with the circuit above it - the reader builds it right and blames themselves'],
    ['test-sim-dc-case.js',
     'changed circuit probes must not pass against the default build or lose small differential voltages'],
    ['check-feedback-polarity.js',
     'an op-amp fed back to the wrong input: every DC solve passes it, and on the bench it latches to a rail'],
    ['check-toy-steps.js',
     'steps below a building table that cannot be done in the window of Circuit Toy: Bode without a voltage source, FFT without its tab, a sine source set to a steady voltage, a wiper in percent'],
    ['check-toy-parts.js',
     'a build table naming a part Circuit Toy does not have, which sends readers to the wrong one'],
    ['test-lab-switches.js',
     'a build table with a transistor too weak for its load, or one whose size and drive the page does not state'],
    ['check-arithmetic.js',
     'a worked number that does not evaluate as written - the reader trusts it and blames themselves'],
    ['check-constants.js',
     'a remembered number that is wrong: every sum downstream of it still checks out'],
    ['check-tables.js',
     'a wrong row in a table of computed values, invisible because its neighbours are right'],
    ['check-citations.js --gate',
     'a standards limit with nothing behind it: the reader cannot check what they cannot find'],
    ['check-quotes.js',
     'a quotation or a book credit that a reader cannot look up'],
    ['validate-path.js',
     'every syllabus step resolves to a lesson that exists on disk'],
    ['test-placement-evidence.js',
     'layout comparisons retain their geometry, raw data and independent circuit checks'],
    ['build-capacitor-layouts.js --check',
     'capacitor placement illustrations must match their editable generator'],
    ['stamp-build.js --check',
     'a stale cache key: readers get the OLD lesson against the new assets']
];

const ADVISORY = [
    ['check-sim-metrics.js', 'build sections that never say what a correct build shows'],
    ['check-media.js',   'what each lesson draws, and whether it is interactive'],
    ['survey-depth.js',  'how deep each lesson is against the course standard'],
    ['check-taxonomy.js', 'lessons that may be filed under the wrong module (heuristic)']
];

function run(script) {
    // An entry may carry arguments, e.g. 'stamp-build.js --check'.
    const parts = String(script).split(/\s+/);
    const file = parts.shift();
    try {
        const out = execFileSync(process.execPath,
            [path.join(ROOT, 'tools', file)].concat(parts),
            { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
        return { ok: true, out };
    } catch (e) {
        return { ok: false, out: (e.stdout || '') + (e.stderr || '') };
    }
}

/** The last non-empty line is each checker's verdict. */
const verdict = out => {
    const lines = String(out).trimEnd().split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].trim()) return lines[i].trim();
    }
    return '';
};

console.log('AUDIT\n');

let failed = 0;
GATING.forEach(([script, why]) => {
    const r = run(script);
    if (!r.ok) failed++;
    // On GitHub a note names the failed check. Its full log needs a sign-in, the note does not.
    if (!r.ok && process.env.GITHUB_ACTIONS) {
        const why = String(r.out).split('\n').filter(l => l.trim() && !/^\s+at /.test(l)).slice(-25).join('\n').slice(-3000);
        console.log('::error title=' + script + '::' + why.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'));
    }
    console.log('  ' + (r.ok ? 'pass' : 'FAIL') + '  ' + script.replace('.js', '').padEnd(22) +
                verdict(r.out).slice(0, 62));
    console.log('        ' + why);
    if (VERBOSE || !r.ok) {
        console.log('');
        String(r.out).trimEnd().split('\n').forEach(l => console.log('        | ' + l));
    }
    console.log('');
});

if (FULL) {
    console.log('ADVISORY — reported, never fails the run\n');
    ADVISORY.forEach(([script, why]) => {
        const r = run(script);
        console.log('  ' + script.replace('.js', '').padEnd(22) + why);
        String(r.out).trimEnd().split('\n').slice(0, VERBOSE ? 500 : 8)
            .forEach(l => console.log('        | ' + l));
        console.log('');
    });
} else {
    console.log('Advisory surveys not run. Use --full for media, depth and taxonomy.\n');
}

if (failed) {
    console.log(failed + ' of ' + GATING.length + ' gating checks FAILED.');
    process.exit(1);
}
console.log('All ' + GATING.length + ' gating checks pass.');
