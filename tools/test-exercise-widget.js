#!/usr/bin/env node
/**
 * test-exercise-widget - the exercise shapes lessons write are the ones the widget reads.
 *
 * Fourteen lessons build their exercises through a small wrapper that passes
 *
 *     { question, type: 'multiple-choice' | 'numeric', options: [...strings], answer, tolerance, unit, hint }
 *
 * where `answer` is the index of the right option, or the numeric answer. The
 * widget read `choices: [{text, correct}]` and `expected`, so those multiple-choice
 * items showed no choices at all and numeric items could never be marked right.
 * ExerciseWidget.normalise() turns that shape into the one the widget renders;
 * these checks drive it with each shape and with the real exercises of those lessons.
 *
 * Run: node tools/test-exercise-widget.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.dirname(__dirname);
const src = fs.readFileSync(path.join(ROOT, 'assets', 'widgets.js'), 'utf8');

const sandbox = { window: {}, document: { getElementById: () => null, createElement: () => ({}) }, console };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(src, sandbox, { filename: 'widgets.js' });
const EW = sandbox.window.ExerciseWidget;

let failed = 0, passed = 0;
function check(name, ok, detail) {
    if (ok) { passed++; return; }
    failed++;
    console.log('FAIL  ' + name + (detail ? '  (' + detail + ')' : ''));
}

check('widget exposes ExerciseWidget', typeof EW === 'function');
check('ExerciseWidget.normalise exists', EW && typeof EW.normalise === 'function');
const norm = (EW && EW.normalise) ? EW.normalise : (o) => o;

// 1. Multiple choice written with options + answer index.
check('an answer in percent stays close to its sign', norm({ type: 'numeric', answer: 0.001, unit: '%' }).solution === '0.001%');
check('an answer in ohms has a space', norm({ type: 'numeric', answer: 5, unit: 'Ω' }).solution === '5 Ω');
const mc = norm({ question: 'Q', type: 'multiple-choice', options: ['a', 'b', 'c', 'd'], answer: 2, hint: 'h' });
check('mc: four choices', Array.isArray(mc.choices) && mc.choices.length === 4, JSON.stringify(mc.choices));
check('mc: only the answer index is correct',
      Array.isArray(mc.choices) && mc.choices.map(c => c.correct === true).join() === 'false,false,true,false');
check('mc: choice text kept', Array.isArray(mc.choices) && mc.choices[1] && mc.choices[1].text === 'b');
check('mc: not rendered as numeric or worked', mc.type !== 'numeric' && mc.type !== 'worked', mc.type);
check('mc: solution names the right option, not the bare index', mc.solution === 'c', String(mc.solution));
check('mc: answer index 0 still marks the first option',
      (norm({ type: 'multiple-choice', options: ['x', 'y'], answer: 0 }).choices || [])[0]?.correct === true);

// 2. Numeric written with answer instead of expected.
const nu = norm({ question: 'Q', type: 'numeric', answer: 42, tolerance: 0.1, unit: 'Hz' });
check('numeric: answer becomes expected', nu.expected === 42, String(nu.expected));
check('numeric: tolerance kept', nu.tolerance === 0.1);
check('numeric: a numeric string answer is read as a number',
      norm({ type: 'numeric', answer: '3.3' }).expected === 3.3);
check('numeric: solution shows the value and unit', nu.solution === '42 Hz', String(nu.solution));

// 3. The two shapes the widget already read are left alone.
const drill = norm({ question: 'Q', expected: 5, unit: 'V', solution: 's' });
check('drill: expected unchanged', drill.expected === 5);
check('drill: no choices invented', !drill.choices || drill.choices.length === 0);
check('drill: solution unchanged', drill.solution === 's');
const worked = norm({ title: 'T', problem: 'P', hints: ['a'], answer: 'the derivation' });
check('worked: text answer is not turned into a number', worked.expected === undefined);
check('worked: no choices invented', !worked.choices || worked.choices.length === 0);
const withChoices = norm({ question: 'Q', choices: [{ text: 'a', correct: true }, { text: 'b' }] });
check('choices: an existing choices list is kept as is',
      withChoices.choices.length === 2 && withChoices.choices[0].correct === true && withChoices.choices[1].correct !== true);

// 3b. Tolerance. AD.checkTolerance reads it as a fraction of the answer (0.05 = 5 %),
// but lessons often write it in the answer's own unit: 909 kHz with tolerance 50 means
// +/-50 kHz, and read as a fraction it accepted anything within +/-5000 %.
const tf = EW && EW.toleranceFraction;
check('ExerciseWidget.toleranceFraction exists', typeof tf === 'function');
if (typeof tf === 'function') {
    const within = (v, e, t) => Math.abs(v - e) <= Math.abs(e * tf(e, t));
    check('tolerance 50 on 909: 930 is right', within(930, 909, 50));
    check('tolerance 50 on 909: 2000 is wrong', !within(2000, 909, 50));
    check('tolerance 50 on 909: 1000 is wrong', !within(1000, 909, 50));
    check('tolerance 1 on 15.9: 16.5 is right', within(16.5, 15.9, 1));
    check('tolerance 1 on 15.9: 31 is wrong', !within(31, 15.9, 1));
    check('a fraction under 1 stays a fraction (0.05 on 3.3)', tf(3.3, 0.05) === 0.05);
    check('a fraction under 1 stays a fraction (0.5 on 2)', tf(2, 0.5) === 0.5);
    check('negative answers: tolerance 2 on -10 accepts -11', within(-11, -10, 2));
    // Small tolerances are written in units too: read as fractions they demanded exact answers.
    check('0.0002 on 0.001 (units): 0.0011 is right', within(0.0011, 0.001, 0.0002));
    check('0.0002 on 0.001 (units): 0.0015 is wrong', !within(0.0015, 0.001, 0.0002));
    check('0.002 on 0.024 (units): 0.025 is right', within(0.025, 0.024, 0.002));
    check('1.5e-10 on 5.4e-10 (units): 5e-10 is right', within(5e-10, 5.4e-10, 1.5e-10));
    check('1.5e-10 on 5.4e-10 (units): 1e-9 is wrong', !within(1e-9, 5.4e-10, 1.5e-10));
    // A fraction stays a fraction when the units reading would be absurdly tight.
    check('0.05 on 100 (fraction): 104 is right', within(104, 100, 0.05));
    check('0.05 on 100 (fraction): 110 is wrong', !within(110, 100, 0.05));
    // Both readings sensible: the more forgiving one, so a right answer is never refused.
    check('0.1 on 3.3: 3.55 is right (10 %)', within(3.55, 3.3, 0.1));
    check('0.1 on 3.3: 3.8 is wrong', !within(3.8, 3.3, 0.1));
    // A range answer: HART load 230-600 ohm written as 415 +/- 185.
    check('185 on 415: 250 and 600 are right', within(250, 415, 185) && within(600, 415, 185));
    check('185 on 415: 700 is wrong', !within(700, 415, 185));
}

// 3c. A fourth name for the answer: modules 19 and 25 write `correctAnswer`.
if (EW && typeof EW.normalise === 'function') {
    const n = EW.normalise({ type: 'numeric', question: 'q', correctAnswer: 96, tolerance: 2, unit: 'dB' });
    check('correctAnswer (numeric) becomes expected', n.expected === 96);
    const c = EW.normalise({ type: 'choice', question: 'q', options: ['a', 'b', 'c', 'd'], correctAnswer: 0 });
    check('correctAnswer (choice) marks option 0 only',
          Array.isArray(c.choices) && c.choices.length === 4 && c.choices[0].correct === true
          && c.choices.slice(1).every(x => x.correct === false));
    const w = EW.normalise({ title: 't', problem: 'p', hints: [], answer: 'the derivation', correctAnswer: 3 });
    check('a worked answer is not replaced by correctAnswer', w.answer === 'the derivation' && w.expected === undefined);
}
const widgetBody = src.slice(src.indexOf('class ExerciseWidget'), src.indexOf('\nclass ', src.indexOf('class ExerciseWidget') + 10));
check('the numeric check uses toleranceFraction',
      /checkAnswerText\(\s*typed\s*,\s*this\.unit\s*,\s*this\.expected\s*,\s*ExerciseWidget\.toleranceFraction\(/.test(widgetBody));

// 4. The real exercises of the lessons that use the wrapper.
function exerciseArrays(html) {
    const out = [];
    const re = /const\s+exercises\s*=\s*\[/g;
    let m;
    while ((m = re.exec(html))) {
        let i = m.index + m[0].length - 1, depth = 0, inStr = null;
        for (; i < html.length; i++) {
            const ch = html[i];
            if (inStr) { if (ch === '\\') { i++; continue; } if (ch === inStr) inStr = null; continue; }
            if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
            if (ch === '[') depth++;
            else if (ch === ']') { depth--; if (depth === 0) break; }
        }
        out.push(html.slice(m.index + m[0].length - 1, i + 1));
    }
    return out;
}
const lessonsDir = path.join(ROOT, 'lessons');
let wrapperLessons = 0, items = 0;
for (const mod of fs.readdirSync(lessonsDir).sort()) {
    const dir = path.join(lessonsDir, mod);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.html')).sort()) {
        const html = fs.readFileSync(path.join(dir, f), 'utf8');
        if (!/options:\s*ex\.options/.test(html)) continue;
        wrapperLessons++;
        for (const text of exerciseArrays(html)) {
            let list;
            try { list = vm.runInNewContext('(' + text + ')'); } catch (e) {
                check(mod + '/' + f + ': exercises parse', false, e.message); continue;
            }
            list.forEach((ex, k) => {
                items++;
                const where = mod + '/' + f + ' exercise ' + (k + 1);
                const n = norm({ question: ex.question, type: ex.type, answer: ex.answer, tolerance: ex.tolerance,
                                 unit: ex.unit, options: ex.options, hint: ex.hint });
                if (Array.isArray(ex.options)) {
                    check(where + ': every option rendered', (n.choices || []).length === ex.options.length);
                    check(where + ': exactly one correct option', (n.choices || []).filter(c => c.correct === true).length === 1,
                          'answer=' + JSON.stringify(ex.answer));
                } else if (ex.type === 'numeric') {
                    check(where + ': has a number to check against', typeof n.expected === 'number' && isFinite(n.expected),
                          'answer=' + JSON.stringify(ex.answer));
                }
            });
        }
    }
}
// The solution box keeps line breaks, so indentation in the code would push "Solution:" to the right.
// The page's own helper: a unit stays on the line of its number. Tags, and with them the paths of drawings, stay as they are.
const keepUnits = new Function(/const BEFORE_UNIT = [^\n]*\n\s*const keepUnits = [^\n]*/.exec(fs.readFileSync(path.join(ROOT, 'assets', 'ad-framework.js'), 'utf8'))[0] + '\nreturn keepUnits;')();
check('a number keeps its unit', keepUnits('R1 = 4.7 kΩ, 50 mV, 3 dB, 25 °C and 10 µs') === 'R1 = 4.7\u00a0kΩ, 50\u00a0mV, 3\u00a0dB, 25\u00a0°C and 10\u00a0µs');
check('other words may still move', keepUnits('5 Apples, 3 Values, 2 of 4 parts') === '5 Apples, 3 Values, 2 of 4 parts');
check('a tag stays as it is', keepUnits('<path d="M 0 0 H 10 V 20"> 5 V') === '<path d="M 0 0 H 10 V 20"> 5\u00a0V');
sandbox.AD = { getExerciseState: () => ({ solved: false }), checkAnswerText: () => ({ ok: true }), keepUnits };
for (const name of ['ExerciseWidget', 'CircuitExerciseWidget']) {
    const Widget = sandbox.window[name];
    check(name + ' is exposed', typeof Widget === 'function');
    if (typeof Widget !== 'function') continue;
    for (const explanation of ['', 'Because.']) {
        const container = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
        new Widget(container, { id: 'x', type: 'numeric', question: 'Q', expected: 1, unit: 'V', solution: 'line 1\nline 2', explanation });
        const html = container.innerHTML;
        const box = /class="exercise-solution-text"[^>]*>([\s\S]*?)<\/div>/.exec(html);
        check(name + ' draws a solution box', !!box, html.slice(0, 160));
        if (!box) continue;
        check(name + ': no indentation in the solution box', !/^\s|\n[ \t]+|\s$/.test(box[1]), JSON.stringify(box[1].slice(0, 80)));
        check(name + ': the line break of the solution stays', box[1].includes('line 1\nline 2'));
        check(name + ': one empty line before the explanation', (box[1].match(/<br>/g) || []).length === (explanation ? 2 : 0));
    }
}

// A question about a byte. 12, 0x12, 12h and 12 hex are the same byte there, and only there. A period after it does no harm. A wrong byte is shown in bits.
{
    const page = {}, host = { innerHTML: '', querySelector: () => ({ style: {}, classList: { add() {} }, addEventListener() {} }), querySelectorAll: () => [] }, old = sandbox.document.getElementById;
    sandbox.document.getElementById = id => page[id] || null;
    sandbox.AD = { ...sandbox.AD, checkAnswerText: (typed, unit, want) => ({ ok: Number(typed) === want, msg: 'read as a decimal number' }), incrementExerciseAttempts: () => 1, setExerciseSolved: () => {} };
    const answer = (options, typed) => { page['b-answer'] = { value: typed }; page['b-feedback'] = { innerHTML: '' }; page['b-hint'] = { style: {} }; const w = new EW(host, { id: 'b', type: 'numeric', question: 'Q', solution: 'The byte is 12.', ...options }); w.showSolvedState = () => {}; w.exerciseId = 'b'; w.checkAnswer(); return page['b-feedback'].innerHTML; };
    let good = 0, bad = 0;
    for (let byte = 0; byte < 256; byte++) {
        const digits = byte.toString(16).padStart(2, '0'), wrong = (byte ^ 0x11).toString(16).padStart(2, '0'), bits = (byte ^ 0x11).toString(2).padStart(8, '0');
        for (const typed of [digits, digits.toUpperCase(), '0x' + digits, '0X' + digits.toUpperCase(), digits + 'h', digits + ' hex', digits + 'hex', digits + '.', '0x' + digits + '.', ' ' + digits + ' ', ...(byte < 16 ? [digits[1], '0x' + digits[1]] : [])]) if (/Correct!/.test(answer({ hex: true, expected: byte }, typed))) good++; else check('the byte ' + typed + ' is refused', false);
        for (const typed of [wrong, '0x' + wrong]) if (answer({ hex: true, expected: byte }, typed).includes(`${wrong.toUpperCase()} stands for the bits ${bits.slice(0, 4)} ${bits.slice(4)}.`)) bad++; else check('the byte ' + typed + ' for ' + digits, false);
    }
    check('every byte in every spelling', good === 256 * 10 + 32 && bad === 512, good + ', ' + bad);
    // The digits of a byte that was read from the wrong end get a sentence of their own, and only they.
    const back = v => parseInt(v.toString(2).padStart(8, '0').split('').reverse().join(''), 2), said = (want, typed) => answer({ hex: true, expected: want }, typed.toString(16).padStart(2, '0')), turned = [...Array(256).keys()];
    check('a byte that is backward', turned.every(v => back(v) === v ? /Correct!/.test(said(v, back(v))) : /These are the right bits, but backward\./.test(said(v, back(v)))));
    check('a byte that is only wrong', turned.filter(typed => /backward/.test(said(0x17, typed))).join() === String(0xE8));
    for (const typed of ['', '0001 0010', '112', '1G', '12.0', '12..', '.', 'hex', '12 hexes', '-12', '12 V']) check(`"${typed}" is not a byte`, /Type two hexadecimal digits/.test(answer({ hex: true, expected: 0x12 }, typed)));
    check('a decimal number is not the byte', !/Correct!/.test(answer({ hex: true, expected: 0x12 }, '18')));
    check('other boxes read 12 as twelve', /Correct!/.test(answer({ expected: 12 }, '12')) && /decimal number/.test(answer({ expected: 0x12 }, '12')));
    const solution = options => new EW(host, { id: 'b', type: 'numeric', question: 'Q', hex: true, expected: 0x12, ...options }).solution;
    check('the solution shows the byte', solution({}) === '0x12.' && solution({ solution: 'Add the bits.' }) === '0x12. Add the bits.' && solution({ solution: 'The byte is 12.' }) === 'The byte is 12.', solution({}) + ' ' + solution({ solution: 'Add the bits.' }));
    sandbox.document.getElementById = old;
}

// A worked problem shows its short answer, unless the solution already names it.
{
    const shown = options => { const c = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] }; new EW(c, { id: 'w', question: 'Q', ...options }); return /class="exercise-solution-text"[^>]*>([\s\S]*?)<\/div>/.exec(c.innerHTML)[1]; };
    check('worked: a short answer comes first', /<\/strong> No\. It needs more\./.test(shown({ answer: 'No.', solution: 'It needs more.' })), shown({ answer: 'No.', solution: 'It needs more.' }));
    check('worked: an answer in the solution is not repeated', /<\/strong> P = 3\u00a0V × 2\u00a0A = 6\u00a0W$/.test(shown({ answer: '6W', solution: 'P = 3 V × 2 A = 6 W' })), shown({ answer: '6W', solution: 'P = 3 V × 2 A = 6 W' }));
}

check('found the lessons that use the wrapper', wrapperLessons >= 10, String(wrapperLessons));
check('found their exercises', items >= 30, String(items));

console.log((failed ? 'FAIL' : 'PASS') + ' - test-exercise-widget: ' + passed + ' passed, ' + failed + ' failed (' +
            wrapperLessons + ' lessons, ' + items + ' exercises).');
process.exit(failed ? 1 : 0);
