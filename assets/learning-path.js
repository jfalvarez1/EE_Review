/**
 * THE SYLLABUS
 *
 * Four semesters. Two of them cover Electronics I and Electronics II as those
 * courses are actually taught; the other two go past them, into the design
 * judgement, real parts and bench work a first pass never has room for.
 *
 *   S1  Electronics I - core          simple circuits, the abstraction, then the physics
 *   S2  Electronics I - beyond        those devices as amplifiers, properly
 *   S3  Electronics II - core         multi-device circuits and feedback
 *   S4  Electronics II - beyond       real design: noise, matching, systems
 *
 * ORDER. The sequence is deliberately not the traditional one. A standard
 * Electronics I opens on semiconductor physics and spends weeks inside the
 * device before the student builds anything. Here the ideal op-amp comes right
 * after simple circuits, because you can use one correctly long before you can explain one,
 * and the transistor arrives as the answer to "how was that built". The
 * physics is not skipped - it is stage 6, where it explains something the
 * reader has already used rather than something they have not.
 *
 * Stage 1, First Circuits, is for readers with no circuits course. It opens with
 * seven questions, and a reader who can answer them starts at stage 2.
 *
 * A step rests on the one before it. `rests` names another step, or null for none.
 *
 * The catalogue has been re-sequenced to match this, so the sidebar and this
 * file agree, with three exceptions. First Circuits is module 33 and stage 1.
 * Stage 3 borrows seven lessons from module 31, because 1-3 is the first lesson
 * that needs a capacitor. Active filters (2-3) wait until 3-3 has taught poles.
 * Modules used to be grouped purely by topic, which opened the
 * course on 35 lessons of BJT internals and left negative feedback until
 * module 25 - even though the golden rules were only true because of it.
 *
 * SOURCES. The shape of the syllabus is drawn from the courses that teach this
 * material best rather than invented: Agarwal's 6.002 for the abstraction-first
 * arc and the discipline of stating a model's validity; Shankar for deriving
 * rather than asserting; Razavi for the device-level treatment and for the
 * habit of asking what each topology fixes about the last one; Horowitz and
 * Hill (and the X Chapters) for judgement, part numbers and the things that
 * only appear on a bench; and TI's and NI's application notes for the design
 * procedures engineers actually follow.
 *
 * SCOPE, and what is deliberately skipped. The filter is practical use, not
 * tradition. A classical Electronics I spends a fortnight designing half-wave
 * and full-wave rectifiers; a working analog engineer buys a module or an IC
 * and needs the ripple and peak-current intuition, not the design procedure.
 * So that material is one survey lesson, and the space goes to things that are
 * used daily and usually taught thinly: datasheet reading, matching, noise,
 * frequency compensation, and choosing parts. Where a topic is glossed the
 * step says so, so the omission is a decision on the record rather than a hole.
 *
 * `ref` points at [module, lesson]. `status: 'todo'` marks a topic the
 * syllabus needs that has not been written yet: that is how the gaps stay
 * visible instead of being quietly dropped. LEARNING_PATH.todo() lists them.
 */
const LEARNING_PATH = (() => {
    'use strict';

    const SEMESTERS = [
        { id: 1, title: 'Electronics I — core',
          blurb: 'Simple circuits, then the ideal amplifier, then how diodes and transistors work. By the end you can ' +
                 'design working op-amp circuits and explain what a transistor is.' },
        { id: 2, title: 'Electronics I — beyond',
          blurb: 'The devices as amplifiers: model, bias, topology, and what the models get ' +
                 'wrong. Where a first course stops and design work starts.' },
        { id: 3, title: 'Electronics II — core',
          blurb: 'Circuits made of several devices — differential pairs, mirrors, multistage ' +
                 'amplifiers — and the feedback theory holding them together.' },
        { id: 4, title: 'Electronics II — beyond',
          blurb: 'Real design. Noise, matching, precision, power, and the judgment that ' +
                 'decides which of several correct circuits you actually build.' }
    ];

    const STAGES = [
        // ============================ SEMESTER 1 ============================
        {
            id: 'first-circuits', semester: 1,
            title: 'First Circuits',
            blurb: 'For readers who have never taken a circuits course, or who are out of practice. If all ' +
                   'seven answers in the first step are right, skip the nine lessons after it.',
            steps: [
                { ref: [33, 0], title: 'Do you need First Circuits? Seven questions',
                  earns: 'Which of the nine lessons you need, if any.' },
                { ref: [33, 1], title: 'What moves in a circuit, and is any of it used up?',
                  rests: null, earns: 'What current is, and why a lamp does not use it up.' },
                { ref: [33, 2], title: 'What does 9 V on a battery mean?',
                  earns: 'Voltage as energy for each coulomb, and power as energy for each second.' },
                { ref: [33, 3], title: 'What decides how much current flows?',
                  earns: 'Ohm’s law in volts, kilohms and milliamperes.' },
                { ref: [33, 4], title: 'How do parts in one loop share the voltage?',
                  earns: 'The current and the voltages in a loop with two resistors.' },
                { ref: [33, 5], title: 'What happens to the battery current when you add a branch?',
                  earns: 'How the currents in parallel branches add up.' },
                { ref: [33, 6], title: 'How do you read a schematic?',
                  earns: 'Nodes, ground, and which parts are in series or in parallel.' },
                { ref: [33, 7], title: 'How do two resistors make a smaller voltage?',
                  earns: 'The voltage divider, and how its two resistors set the output.' },
                { ref: [33, 8], title: 'Why does the voltage drop when you connect something?',
                  earns: 'Loading and source resistance. The lesson on the ideal amplifier builds on both.' },
                { ref: [33, 9], title: 'How do you measure voltage, current and resistance?',
                  earns: 'How to connect a multimeter, and how much it changes the voltage that you measure.' }
            ]
        },
        {
            id: 'what-is-an-amplifier', semester: 1,
            title: 'What an amplifier is',
            blurb: 'Before any device. An amplifier is a specification before it is a circuit, ' +
                   'and four numbers describe it.',
            steps: [
                { ref: [1, 1], title: 'The ideal amplifier', rests: [33, 8],
                  earns: 'Gain, input impedance, output impedance, and why there are exactly ' +
                         'four kinds of amplifier. The loading theorem, derived.' },
                { ref: [1, 2], title: 'Golden rules and the basic configurations',
                  earns: 'Inverting, non-inverting, buffer, summing, difference — every one ' +
                         'solved with two rules and no algebra about transistors.' }
            ]
        },
        {
            id: 'time-and-frequency', semester: 1,
            title: 'Capacitors, coils and sine waves',
            blurb: 'The op-amp circuits that come next work with signals that change. This stage adds the ' +
                   'parts and the math for them.',
            steps: [
                { ref: [31, 10], title: 'Node voltages and equivalent sources', rests: [33, 8],
                  earns: 'How to solve a circuit with several sources and branches.' },
                { ref: [31, 6], title: 'Differential equations and settling time',
                  earns: 'What a capacitor does, and how long its voltage takes to settle.' },
                { ref: [31, 20], title: 'Coils in DC circuits',
                  earns: 'How the current in a coil rises, and why a relay needs a diode.' },
                { ref: [31, 19], title: 'What does 20 dB mean?', rests: null,
                  earns: 'How to turn a voltage or power ratio into decibels, and back.' },
                { ref: [31, 2], title: 'Complex gain and phasors', rests: [31, 6],
                  earns: 'One complex number for the size and the shift of a sine wave.' },
                { ref: [31, 21], title: 'Series and parallel RLC resonance',
                  earns: 'Resonant frequency, Q and damping. Active filters use all three.' },
                { ref: [31, 22], title: 'The ideal transformer', rests: [31, 20],
                  earns: 'How the turns set voltage, current and the resistance that the source sees.' }
            ]
        },
        {
            id: 'using-the-ideal-opamp', semester: 1,
            title: 'Using the ideal op-amp',
            blurb: 'Get real work out of the abstraction while it is still simple. Everything ' +
                   'here is solvable with the golden rules alone.',
            steps: [
                { ref: [1, 3], title: 'Integrator and differentiator', rests: [1, 2],
                  earns: 'The golden rules applied to a capacitor: the same two rules now give ' +
                         'you calculus.' },
                { ref: [2, 1], title: 'Transimpedance amplifier',
                  earns: 'Your first amplifier whose input is a current — the reason the four ' +
                         'amplifier types were worth naming.' },
                { ref: [2, 2], title: 'Instrumentation amplifier',
                  earns: 'Difference amplification done properly, and the first circuit where ' +
                         'resistor matching, not the op-amp, sets performance.' }
            ]
        },
        {
            id: 'why-it-works', semester: 1,
            title: 'Why any of that worked: feedback',
            blurb: 'The golden rules are not axioms. They are what a large loop gain looks ' +
                   'like from outside.',
            steps: [
                { ref: [3, 1], title: 'Feedback fundamentals',
                  earns: 'A/(1+Aβ), loop gain, and why "the inputs are equal" is an ' +
                         'approximation with a known error rather than a law.' },
                { ref: [3, 2], title: 'Feedback topologies',
                  earns: 'Why feedback raises one impedance and lowers another — how the four ' +
                         'amplifier types get built on purpose.' },
                { ref: [3, 3], title: 'Poles, zeros and Bode plots by hand',
                  earns: 'Sketching a response straight from the circuit, without a simulator ' +
                         '— the skill that makes the next step intuitive rather than ' +
                         'numerical. Sketch errors of 3.01, 0.97 and 0.04 dB, and why a pole a ' +
                         'decade past crossover still costs 5.7 degrees of margin.' },
                { ref: [1, 8], title: 'Stability and compensation',
                  earns: 'What you pay for loop gain: phase margin, and the ringing you get ' +
                         'when you spend it all.' },
                { ref: [2, 3], title: 'Active filters (Sallen-Key)', rests: [3, 3],
                  earns: 'A filter from one op-amp, with Q and the resonant frequency set by resistors and capacitors.' }
            ]
        },
        {
            id: 'not-ideal', semester: 1,
            title: 'The op-amp stops being ideal',
            blurb: 'Every departure from the ideal model, in the order you meet them on a ' +
                   'bench — then the datasheet that predicts them.',
            steps: [
                { ref: [1, 4], title: 'Bandwidth and slew rate',
                  earns: 'Gain is not free above DC. GBW, and why slew rate is a different ' +
                         'limit that bandwidth will not warn you about.' },
                { ref: [1, 5], title: 'DC errors: Vos, Ib, Ios',
                  earns: 'Why a circuit that should output zero does not, and which of the ' +
                         'three is to blame at your source impedance.' },
                { ref: [1, 6], title: 'Power supply rejection',
                  earns: 'The supply is an input too.' },
                // Pointed at 2-4 for a long time, which is "Comparators and
                // Schmitt Triggers" - the catalogue title said "Noise Analysis"
                // and the file never did. There is no op-amp noise lesson: the
                // nearest are 5-17 (device-level BJT noise) and 1-16, which
                // quotes noise densities without deriving anything. Marked as
                // the gap it is rather than pointed somewhere plausible.
                { ref: [2, 16], title: 'Noise analysis',
                  earns: 'The floor you cannot design below, and where it comes from: en and ' +
                         'in, 1/f, resistor thermal noise, and why noise gain is not signal ' +
                         'gain.' },
                { ref: [1, 7], title: 'Reading an op-amp datasheet',
                  earns: 'Every error above, located on a real datasheet: where the number ' +
                         'hides, its test conditions, and which typical-only specs must never ' +
                         'be designed against. Then all of them assembled into one number, ' +
                         'worst-case and RSS.' }
            ]
        },
        {
            id: 'semiconductors', semester: 1,
            title: 'What a semiconductor actually does',
            blurb: 'The physics, arriving where it explains something you have already used ' +
                   'rather than as a barrier before you have used anything. Two lessons, not ' +
                   'the usual four — see the note on scope below.',
            steps: [
                { ref: [4, 1], title: 'The pn junction and the exponential',
                  earns: 'Where 0.7 V comes from, why it drifts at −2 mV/°C, why VT = kT/q is ' +
                         '26 mV, and why every device in this course is exponential underneath. ' +
                         'The diode equation and the three models — ideal, constant-drop, and ' +
                         'small-signal rd = VT/ID — with the error each one costs you.' },
                { ref: [4, 2], title: 'Diodes in practice: an overview',
                  earns: 'Rectification, clamping and protection at the level you actually use ' +
                         'them: ripple as ΔV = I·t/C, why the capacitor and not the diode sets ' +
                         'peak current, Schottky versus silicon, and what a TVS is for. ' +
                         'Deliberately a survey — nobody designs a linear supply front end from ' +
                         'scratch any more, but everybody sizes an input capacitor.' }
            ]
        },
        {
            id: 'inside-switch', semester: 1,
            title: 'The transistor as a switch',
            blurb: 'Open the box. The switch comes first because it needs no small-signal ' +
                   'model — it is on or it is off.',
            steps: [
                { ref: [5, 9], title: 'BJT as a switch',
                  earns: 'Saturation, base drive, and why an overdriven BJT turns off slowly.' },
                { ref: [6, 11], title: 'MOSFET as a switch',
                  earns: 'The same job done by a voltage, and Rds(on) instead of Vce(sat).' },
                { ref: [5, 30], title: 'BJT versus MOSFET',
                  earns: 'When each wins, on the axes that actually decide it.' }
            ]
        },

        // ============================ SEMESTER 2 ============================
        {
            id: 'bjt-amplifier', semester: 2,
            title: 'The BJT as an amplifier',
            blurb: 'The device that made the op-amp. Model first, then bias, then topologies.',
            steps: [
                { ref: [5, 1], title: 'The BJT as a voltage-controlled current source',
                  earns: 'gm = IC/VT and re = VT/IE, the two numbers in most BJT formulas.' },
                { ref: [5, 2], title: 'The small-signal model',
                  earns: 'Hybrid-pi derived from the exponential: gm, r-pi, ro, the intrinsic ' +
                         'gain VA/VT, and how small the signal must be.' },
                { ref: [5, 5], title: 'DC biasing',
                  earns: 'How to set an operating point that hardly changes with temperature and ' +
                         'beta.' },
                { ref: [5, 6], title: 'Common-emitter',
                  earns: 'The voltage gain, and what an emitter resistor does to gain, ' +
                         'distortion and input impedance.' },
                { ref: [5, 7], title: 'Emitter follower',
                  earns: 'A gain of about one, a high input impedance and a low output impedance.' },
                { ref: [5, 8], title: 'Common-base',
                  earns: 'A stage with a low input impedance and no Miller effect.' }
            ]
        },
        {
            id: 'fet-amplifier', semester: 2,
            title: 'The FET as an amplifier',
            blurb: 'The analog half of the MOSFET, which a power-electronics treatment of the ' +
                   'device never reaches.',
            steps: [
                { ref: [6, 1], title: 'MOSFET fundamentals',
                  earns: 'Threshold, the channel, and the three regions.' },
                { ref: [6, 2], title: 'Small-signal model and gm',
                  earns: 'gm = √(2k·ID) = 2ID/Vov, and why a FET needs far more ' + 'current than a BJT for the same gm.' },
                { ref: [6, 3], title: 'The common-source amplifier',
                  earns: 'The FET counterpart of common-emitter, worked end to end, and why ' +
                         'fixed-VGS biasing fails on threshold spread.' },
                { ref: [6, 4], title: 'The source follower (common-drain)',
                  earns: 'The FET buffer, and the body effect that stops its gain reaching one.' },
                { ref: [6, 5], title: 'The common-gate amplifier',
                  earns: 'Low input impedance by design, no Miller effect, and the other ' +
                         'half of the cascode.' },
                { ref: [6, 7], title: 'Body effect and the back gate',
                  earns: 'The fourth terminal, and how it shifts the threshold and lowers ' + 'the gain of a source follower.' },
                { ref: [6, 6], title: 'What the square law gets wrong',
                  earns: 'Subthreshold, velocity saturation, Pelgrom matching, and the ' +
                         'zero-tempco point.' }
            ]
        },
        {
            id: 'frequency', semester: 2,
            title: 'Frequency response',
            blurb: 'Every amplifier so far has been treated as if it worked at all frequencies. ' +
                   'None of them do.',
            steps: [
                { ref: [5, 15], title: 'BJT frequency response',
                  earns: 'fT, the fall of beta with frequency, and the lower and upper corner frequency of a stage.' },
                { ref: [5, 4], title: 'The Miller effect, derived',
                  earns: 'Why 4 pF between collector and base acts like 732 pF at the input, and ' +
                         'why the gain-bandwidth product then depends only on the source ' +
                         'resistance and these 4 pF.' },
                { ref: [5, 10], title: 'Cascode',
                  earns: 'The fix for Miller, and why high-frequency circuits look the way ' +
                         'they do.' }
            ]
        },

        // ============================ SEMESTER 3 ============================
        {
            id: 'building-blocks', semester: 3,
            title: 'The blocks an op-amp is made of',
            blurb: 'Back to where the course started, from the inside. By the end of this ' +
                   'stage you can draw the op-amp you were using in semester 1.',
            steps: [
                { ref: [5, 11], title: 'The differential pair',
                  earns: 'The input stage of essentially every op-amp ever made.' },
                { ref: [5, 12], title: 'Current mirrors',
                  earns: 'Biasing and active loads from one matched pair — and the error ' +
                         'budget that decides whether yours works.' },
                { ref: [6, 9], title: 'MOSFET current mirrors',
                  earns: 'The same idea where matching is a layout problem, not a purchase.' },
                { ref: [5, 13], title: 'Active loads',
                  earns: 'Where the enormous open-loop gain in semester 1 came from.' },
                { ref: [5, 19], title: 'Multistage amplifier design',
                  earns: 'Putting stages together without the interfaces eating the gain.' },
                { ref: [8, 2], title: 'Bandgap references',
                  earns: 'Two temperature coefficients canceled on purpose — the most elegant ' +
                         'use of everything above.' }
            ]
        },
        {
            id: 'feedback-deep', semester: 3,
            title: 'Feedback, properly',
            blurb: 'Semester 1 used feedback. This is the analysis: how much you have, what it ' +
                   'buys, and when it turns into an oscillator.',
            steps: [
                { ref: [3, 4], title: 'Stability analysis',
                  earns: 'Loop gain, phase margin, and the relation between margin and ' +
                         'overshoot — derived, not asserted.' },
                { ref: [3, 5], title: 'Compensation techniques',
                  earns: 'Dominant pole, lead, lag: moving poles on purpose.' },
                { ref: [3, 6], title: 'Two-stage amplifier compensation',
                  earns: 'Miller compensation and pole splitting — the technique behind almost ' +
                         'every integrated op-amp.' },
                { ref: [3, 7], title: 'Stability with reactive loads',
                  earns: 'Why a capacitive load turns a stable amplifier into an oscillator.' },
                { ref: [3, 9], title: 'The Nyquist criterion',
                  earns: 'The general statement, for cases where phase margin cannot answer ' +
                         'the question.' }
            ]
        },
        {
            id: 'output-and-signal', semester: 3,
            title: 'Output stages, oscillators and filters',
            blurb: 'The circuits that deliver power, generate signals, and shape spectra.',
            steps: [
                { ref: [7, 1], title: 'Push-pull output stages',
                  earns: 'Class A, B and AB, and where crossover distortion comes from.' },
                { ref: [7, 5], title: 'Class AB biasing',
                  earns: 'The VBE multiplier, and thermal runaway in an output stage.' },
                { ref: [9, 2], title: 'RC oscillators (Wien bridge)',
                  earns: 'Barkhausen, and the amplitude control problem every oscillator has.' },
                { ref: [9, 1], title: 'LC oscillators',
                  earns: 'Colpitts and Hartley, and why Q matters.' },
                { ref: [9, 3], title: 'Crystal oscillators',
                  earns: 'What a 10,000× improvement in Q buys, and what it costs.' }
            ]
        },

        // ============================ SEMESTER 4 ============================
        {
            id: 'real-design', semester: 4,
            title: 'Designing with real parts',
            blurb: 'Not "how does this work" but "which one do I buy, and will it still meet ' +
                   'spec at 70 °C with the part I actually receive".',
            steps: [
                { ref: [5, 36], title: 'Choosing a transistor from a datasheet',
                  earns: 'Which parameters are guaranteed and which are typical-only, how much ' +
                         'beta really varies, forced beta, and the thermal arithmetic — worked ' +
                         'through a real selection until the answer turns out to be "use a ' +
                         'MOSFET", which is the useful kind of answer.' },
                { ref: [5, 37], title: 'Industry BJT selection guide',
                  earns: 'The reference list, useful once you know what the columns mean.' },
                { ref: [5, 39], title: 'Design: a current mirror from a datasheet',
                  earns: 'An error budget against a real spec, and choosing between a $0.15 ' +
                         'dual and an $8 matched pair.' }
            ]
        },
        {
            id: 'systems', semester: 4,
            title: 'Systems and the real world',
            blurb: 'Where analog design meets everything else: converters, power, interference, ' +
                   'and the grid.',
            steps: [
                { ref: [17, 1], title: 'Data conversion',
                  earns: 'What happens at the boundary between this course and the digital one.' },
                { ref: [14, 1], title: 'Power supply design',
                  earns: 'The circuit every other circuit depends on.' },
                { ref: [22, 1], title: 'EMI and EMC',
                  earns: 'Why a circuit that works on a bench fails in a product.' },
                { ref: [27, 1], title: 'Power systems and the grid',
                  earns: 'The same physics, six orders of magnitude larger.' }
            ]
        }
    ];

    function steps() {
        const out = [];
        STAGES.forEach((stage, si) => {
            stage.steps.forEach((step, i) => {
                out.push(Object.assign({}, step, {
                    stageId: stage.id,
                    stageTitle: stage.title,
                    semester: stage.semester,
                    stageIndex: si,
                    indexInStage: i,
                    position: out.length + 1
                }));
            });
        });
        return out;
    }

    function total() {
        return STAGES.reduce((n, s) => n + s.steps.length, 0);
    }

    /** Topics the syllabus calls for that have not been written yet. */
    function todo() {
        return steps().filter(s => !s.ref);
    }

    function stagesFor(semester) {
        return STAGES.filter(s => s.semester === semester);
    }

    function positionOf(moduleId, lessonId) {
        const hit = steps().find(s => s.ref && s.ref[0] === moduleId && s.ref[1] === lessonId);
        return hit ? hit.position : null;
    }

    /**
     * The step to continue with. `done` holds the finished lessons as { m1l1: true },
     * `answers` the saved questions as { 'cp-33-0-1': { solved: true } }.
     * First Circuits is over for a reader who has finished anything after it, has
     * finished its nine lessons, or has its seven questions right. With everything
     * finished it is the first lesson of the main course.
     */
    function next(done, answers = {}) {
        const all = steps().filter(s => s.ref), finished = s => !!done['m' + s.ref[0] + 'l' + s.ref[1]];
        const main = all.filter(s => s.stageId !== 'first-circuits'), [questions, ...nine] = all.filter(s => s.stageId === 'first-circuits');
        const right = n => !!(answers['cp-33-0-' + n] && answers['cp-33-0-' + n].solved);
        if (main.some(finished) || nine.every(finished) || [1, 2, 3, 4, 5, 6, 7].every(right)) return main.find(s => !finished(s)) || main[0];
        return finished(questions) || nine.some(finished) ? nine.find(s => !finished(s)) : questions;
    }

    return { SEMESTERS, STAGES, steps, total, todo, stagesFor, positionOf, next };
})();

if (typeof window !== 'undefined') window.LEARNING_PATH = LEARNING_PATH;
if (typeof module !== 'undefined' && module.exports) module.exports = LEARNING_PATH;
