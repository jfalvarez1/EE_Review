#!/usr/bin/env node
/**
 * test-typed-answers - a right answer typed with its unit is a right answer.
 *
 * AD.parseNumValue('8 mA') is 0.008, which is what a calculator that works in
 * amps wants. The answer boxes compared that with a stored 8, so a box that
 * asked for mA refused "8 mA". Most numeric boxes in the course refused their
 * own answer that way, and the "Verify it" tables had the same fault.
 *
 * AD.answerReadings() reads typed text in the unit its box asks for. These
 * checks drive it with hand cases, with wrong scales and wrong quantities that
 * must stay wrong, and with the stored answer of every numeric box and every
 * checked table row. The last part drives the widgets themselves.
 *
 * Run: node tools/test-typed-answers.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
process.chdir(path.dirname(__dirname));
const { render } = require('./test-diagram-geometry.js');

let failed = 0, passed = 0;
function check(name, ok) {
    if (ok) { passed++; return; }
    if (++failed <= 25) console.log('FAIL  ' + name);
}

const page = render('lessons/module-12/lesson-01.html', undefined, true);
const { AD, ExerciseWidget, CircuitExerciseWidget } = page.context;
if (typeof AD.answerReadings !== 'function' || typeof AD.checkAnswerText !== 'function') {
    console.log('FAIL - AD.answerReadings and AD.checkAnswerText do not exist.');
    process.exit(1);
}
const near = (list, want) => list.some(v => Math.abs(v - want) <= Math.abs(want) * 1e-9);

// [typed, unit of the box, the number it means there]
const same = [['$6,240', '$', 6240], ['$ 6240', '$', 6240], ['6240 dollars', '$', 6240], ['200 lux', 'lx', 200], ['200 lx', 'lx', 200], ['0.159 W/m^2', 'W/m²', 0.159], ['0.159 W/m2', 'W/m²', 0.159], ['0.159 W/m²', 'W/m²', 0.159], ['15.9 mW/m2', 'W/m²', 0.0159], ['124 kB', 'bytes', 124000], ['124KB', 'bytes', 124000], ['124,000 bytes', 'bytes', 124000],
    ['8', 'mA', 8], ['8 mA', 'mA', 8], ['8mA', 'mA', 8], ['8 ma', 'mA', 8], ['0.008 A', 'mA', 8],
    ['8000 µA', 'mA', 8], ['8000uA', 'mA', 8], ['8m', 'mA', 8], ['150 kΩ', 'kΩ', 150], ['150k', 'kΩ', 150],
    ['150 kohm', 'kΩ', 150], ['150000', 'Ω', 150000], ['150k', 'Ω', 150000], ['0.15 MΩ', 'kΩ', 150],
    ['4k7', 'Ω', 4700], ['4k7', 'kΩ', 4.7], ['2u2', 'µF', 2.2], ['2.2 \u03bcF', '\u00b5F', 2.2], ['2.2 \u00b5F', '\u03bcF', 2.2],
    ['\u22123', 'V', -3], ['-0.5 V', 'V', -0.5], ['500 mV', 'V', 0.5], ['4 V/V', 'V/V', 4], ['4', 'V/V', 4], ['4x', '×', 4],
    ['25 °C', '°C', 25], ['25 C', '°C', 25], ['45°', '°', 45], ['5%', '%', 5], ['5 ns', 'ns', 5], ['0.005 us', 'ns', 5],
    ['38 mS', 'mS', 38], ['12 bits', 'bits', 12], ['3 mV', 'mV peak', 3], ['1e-3 A', 'mA', 1], ['2.5e3', 'Hz', 2500], ['5 mm', 'mm', 5],
    // The way a phone or a parts list writes it.
    ['5.5v', 'V', 5.5], ['0.008 a', 'mA', 8], ['100 mhz', 'MHz', 100], ['4.6 v/v', 'V/V', 4.6], ['3 sec', 's', 3], ['5 msec', 'ms', 5],
    ['8 amps', 'A', 8], ['8 milliamps', 'mA', 8], ['5 volts', 'V', 5], ['2 megahertz', 'MHz', 2], ['4k7Ω', 'kΩ', 4.7], ['4R7', 'Ω', 4.7], ['R47', 'Ω', 0.47], ['4.7R', 'Ω', 4.7], ['1,500', 'Ω', 1500], ['1,234,567 Ω', 'Ω', 1234567],
    ['1.5 x 10^-3 A', 'mA', 1.5], ['2×10^3', 'Ω', 2000], ['77 mA/V', 'mS', 77], ['0.5 K/W', '°C/W', 0.5], ['1k', 'mA', 1000],
    ['2.048 Mbps', 'Mb/s', 2.048], ['2048 kb/s', 'Mb/s', 2.048], ['2 mbps', 'Mb/s', 2], ['49.8 Mbit/s', 'Mb/s', 49.8], ['27 deg', '°', 27], ['27 degrees', '°', 27],
    ['25 deg C', '°C', 25], ['1.6 bits/symbol', 'bits per symbol', 1.6], ['1.6 bits per symbol', 'bits per symbol', 1.6], ['1.6 bits', 'bits per symbol', 1.6],
    ['10 volts per second', 'V/s', 10], ['10 Mbits per second', 'Mb/s', 10], ['11520 bytes/s', 'B/s', 11520], ['11520 bytes per second', 'B/s', 11520], ['3 volts/microsecond', 'V/µs', 3], ['5 microseconds', 'µs', 5],
    ['0.2 V/s', 'mV/s', 200], ['0.2 v/s', 'mV/s', 200], ['200 mV/s', 'mV/s', 200], ['200', 'mV/s', 200], ['200 mV/s', 'V/s', 0.2],
    // Copied from the page, with the marks that keep a value on one line.
    ['40\u00a0V/\u2060µs', 'V/µs', 40], ['5\u00a0nV/\u2060√Hz', 'nV/√Hz', 5]];
for (const [text, unit, want] of same) {
    check(`"${text}" in a ${unit} box is ${want}`, near(AD.answerReadings(text, unit), want));
    check(`"${text}" is right when the answer is ${want} ${unit}`, AD.checkAnswerText(text, unit, want, 0.01).ok);
}

// A wrong scale or a different quantity must stay wrong, in the reader and in the grader.
for (const [text, unit, not] of [['0.159 W', 'W/m²', 0.159], ['0.159 W/m', 'W/m²', 0.159], ['$5,670', '$', 6240], ['200 fc', 'lx', 200], ['124 kb', 'bytes', 124000], ['124 bytes', 'bytes', 124000], ['8 A', 'mA', 8], ['8 µA', 'mA', 8], ['5 mW', 'MW', 5], ['150 Ω', 'kΩ', 150], ['8 mA', 'mA', 0.008], ['8 kHz', 'Hz', 8],
    ['500m', 'mV', 0.5], ['1k', 'MHz', 1000], ['693m', 'ms', 0.693], ['4k7Ω', 'kΩ', 4700], ['1,5', 'V', 15],
    ['8 V', 'mA', 8], ['10 V', 'kΩ', 10], ['110 F', '°C', 110], ['22.4 dB', 'V/V', 22.4], ['8 dBm', 'dB', 8], ['8 dB', 'mA', 8], ['-1 V/ns', 'V/ms', -1], ['2.048 MB/s', 'Mb/s', 2.048]]) {
    check(`"${text}" in a ${unit} box is not ${not}`, !near(AD.answerReadings(text, unit), not));
    check(`"${text}" is wrong when the answer is ${not} ${unit}`, !AD.checkAnswerText(text, unit, not, 0.05).ok);
}
for (const text of ['', '  ', 'abc', 'mA', 'R']) check(`"${text}" is refused`, !AD.checkAnswerText(text, 'mA', 8, 0.5).ok);
check('a wrong number with the right unit is refused', !AD.checkAnswerText('4 mA', 'mA', 8, 0.05).ok);
for (const text of ['8 bananas', '8 V', '1,5', '1/2'])
    check(`"${text}" is told what to type`, /^Could not read your entry\. .* Unit: mA\.$/.test(AD.checkAnswerText(text, 'mA', 8, 0.05).msg));
check('no unit, no "Unit:"', !/Unit/.test(AD.checkAnswerText('8 bananas', '', 8, 0.05).msg));
check('an empty box is told to enter a number', AD.checkAnswerText('', 'mA', 8, 0.05).msg === 'Enter a number');
check('a miss on a zero answer is not a percentage', !/Infinity|NaN/.test(AD.checkAnswerText('5', 'W', 0, 0.01).msg));
check('a wrong sign is named', AD.checkAnswerText('6.67', '', -6.67, 0.01).msg === 'Right number, wrong sign' && AD.checkAnswerText('-5 V', 'V', 5, 0.01).msg === 'Right number, wrong sign' && !AD.checkAnswerText('6.67', '', -6.67, 0.01).ok);
check('a miss reports the nearer reading', AD.checkAnswerText('1.2k', 'mA', 1000, 0.05).msg === 'Off by 20.0%');

// The calculators read 4k7 too. A part number is not a value.
for (const [text, want] of [['4k7', 4700], ['49k9', 49900], ['2u2', 2.2e-6], ['1M5', 1.5e6], ['2G4', 2.4e9], ['4k7Ω', 4700], ['4.7k', 4700], ['8 mA', 0.008],
    ['50nC', 50e-9], ['50 nC', 50e-9], ['5mJ', 5e-3], ['2 J', 2], ['25 °C', 25], ['25C', 25], ['0x3C', 60], ['0xC', 12], ['0xFF', 255], ['0x1F', 31],
    ['1,000', 1000], ['22,500', 22500], ['-1,000', -1000], ['1,000,000', 1e6], ['1,000 Ω', 1000], ['1,500.5', 1500.5], ['−5', -5], ['−1,000', -1000], ['2.2 μF', 2.2e-6]])
    check(`a calculator reads "${text}" as ${want}`, near([AD.parseNumValue(text)], want));
for (const text of ['2N3904', '1N4148', 'k7', '1,5', '1,00', '0,500', '1,0000', '1,000,5']) check(`a calculator does not read "${text}" as a value`, Number.isNaN(AD.parseNumValue(text)));

// The page changes the text beside a box: it adds spaces that do not break and an invisible mark in V/√Hz.
const { join } = require('../assets/unit-spaces.js');
// A calculator box with a unit printed beside it takes a number typed with that unit. "12 bits" used to
// be thrown away without a word, and "50 ps" was read as 50 trillionths of a picosecond.
const boxReads = (typed, unit, start) => {
    const el = page.document.getElementById('typed-answer-box');
    Object.assign(el, { value: typed, defaultValue: start, nextSibling: unit ? { nodeType: 3, textContent: join(' ' + unit) } : null, getAttribute: () => null });
    return AD.num('typed-answer-box');
};
for (const [typed, unit, want] of [['12 bits', 'bits', 12], ['50 ps', 'ps', 50], ['30m', 'm', 30], ['100kSPS', 'SPS', 1e5], ['0.6 °C/W', '°C/W', 0.6], ['8 mA', 'mA', 8], ['20 nV/√Hz', 'V/√Hz', 2e-8], ['20n V/√Hz', 'V/√Hz', 2e-8], ['20n', 'V/√Hz', 2e-8], ['3 V/µs', 'V/µs', 3],
    // Without the printed unit, and with a prefix in front of it, nothing changes.
    ['1.5 A', 'mA', 1500], ['500 µA', 'mA', 0.5], ['1,500 µA', 'mA', 1.5], ['1e-3 A', 'mA', 1], ['−1.5 A', 'mA', -1500], ['1.5', 'mA', 1.5], ['2 V', 'mA', 2],
    ['12', 'bits', 12], ['100k', 'SPS', 1e5], ['20mA', 'A', 0.02], ['4k7', 'Ω', 4700], ['5 V', 'V', 5], ['5 V', '', 5]])
    check(`a calculator box marked ${unit} reads "${typed}" as ${want}`, near([boxReads(typed, unit, '777')], want));
// Some boxes have their unit in the label above, as in "Switching Frequency (kHz)". "100 kHz" was read as 100000 there.
{
    const el = page.document.getElementById('typed-answer-box');
    const labelReads = (typed, label, start) => {
        Object.assign(el, { value: typed, defaultValue: start, nextSibling: { nodeType: 3, textContent: '\n   ' }, previousElementSibling: { tagName: 'LABEL', textContent: join(label) }, getAttribute: () => null });
        return AD.num('typed-answer-box');
    };
    for (const [typed, label, want] of [['100 kHz', 'Switching Frequency (kHz)', 100], ['1 MHz', 'Switching Frequency (kHz)', 1000], ['100', 'Switching Frequency (kHz)', 100],
        ['5 V', 'Diode drop (typical)', 5], ['20 nV/√Hz', 'Noise density (V/√Hz)', 2e-8], ['10mΩ', 'Rdson (mΩ) ', 10], ['5 V', 'Supply', 5]])
        check(`a calculator box under "${label}" reads "${typed}" as ${want}`, near([labelReads(typed, label, '777')], want));
    let labelled = 0;
    for (const d of fs.readdirSync('lessons').filter(d => /^module-/.test(d))) for (const f of fs.readdirSync('lessons/' + d)) {
        const html = fs.readFileSync(`lessons/${d}/${f}`, 'utf8');
        for (const [, label, tag] of html.matchAll(/<label[^>]*>((?:(?!<\/label>)[\s\S])*)<\/label>\s*(<input[^>]*>)/g)) {
            const text = label.replace(/<[^>]+>/g, ''), unit = /\(([^()\s]+)\)\s*$/.exec(text), start = /value="([^"]*)"/.exec(tag);
            if (!unit || !start || !/type="text"/.test(tag)) continue;
            labelled++;
            check(`${d}/${f}: "${start[1]} ${unit[1]}" under "${text.trim()}"`, near([labelReads(start[1] + ' ' + unit[1], text, '777')], labelReads(start[1], text, '777')));
        }
    }
    check('boxes with a unit in their label: ' + labelled, labelled >= 5);
    delete el.previousElementSibling;
}
check('text that is only a unit falls back to the start value', boxReads('bits', 'bits', '16') === 16);

// When a calculator works with another number than the one in the box, a note behind the box says so.
{
    const box = page.document.getElementById('typed-answer-box'), notes = [];
    const read = (typed, instead, { unit = '', start = '12', min = null, max = null, type = 'text', badInput = false } = {}) => {
        const parentNode = { insertBefore: (note, before) => notes.push([note, before]) };
        Object.assign(box, { value: typed, defaultValue: start, type, parentNode, validity: { badInput }, nextSibling: unit ? { nodeType: 3, textContent: ' ' + unit, parentNode, nextSibling: 'after the unit' } : 'after the box',
            getAttribute: name => ({ min, max })[name] ?? null });
        const value = page.context.AD.num('typed-answer-box', instead);
        return [value, notes.length ? notes[0][0].textContent : ''];
    };
    const same = (got, want, name) => check(name + ': ' + JSON.stringify(got), JSON.stringify(got) === JSON.stringify(want));
    same(read('5', 12), [5, ''], 'a number that works needs no note'); check('no empty note is made', notes.length === 0);
    same(read('0', 12, { unit: 'V' }), [12, '0 does not work here. The result uses 12.'], 'a zero that cannot work');
    check('one note, behind the unit, read out by a screen reader', notes.length === 1 && notes[0][1] === 'after the unit' && notes[0][0].className === 'used-note' && notes[0][0].getAttribute('role') === 'status');
    same(read('7', 12), [7, ''], 'the note goes away'); check('the same note is used again', notes.length === 1);
    same(read('0'), [0, ''], 'a zero that counts'); same(read('-3', 12, { min: '1' }), [1, 'Out of range. The result uses 1.'], 'below the limit');
    same(read('-3', 12, { min: '0' }), [12, 'Out of range. The result uses 12.'], 'a negative number where 0 does not work');
    same(read('99', 12, { max: '24' }), [24, 'Out of range. The result uses 24.'], 'above the limit'); same(read('0', 12, { min: '0.5' }), [12, '0 does not work here. The result uses 12.'], 'a zero below the limit');
    same(read('abc', 12), [12, 'Could not read this. The result uses 12.'], 'text'); same(read('1,5', 12), [12, 'Could not read this. The result uses 12.'], 'a decimal comma');
    same(read('1,000', 12), [1000, ''], 'a comma between thousands'); same(read('', 12, { type: 'number', badInput: true }), [12, 'Could not read this. The result uses 12.'], 'text that a number box hides from the page'); same(read('', 12), [12, 'Empty. The result uses 12.'], 'an empty box');
    same(read('0', 5e5, { start: '500k' }), [500000, '0 does not work here. The result uses 500k.'], 'as the lesson writes it'); same(read('0', 5e5, { start: '3' }), [500000, '0 does not work here. The result uses 500k.'], 'engineering notation');
    same(read('99', undefined, { max: '24', type: 'range', start: '1' })[0], 24, 'a slider');
}

// Every numeric box and every checked table row in the course takes its own answer, with and without the unit.
// Questions that accept an answer more than 5% off, by lesson. The record can only go down.
const wide = {}, loose = {}, { wide: WIDE, rows: LOOSE } = JSON.parse(fs.readFileSync('tools/fixtures/course-rules.json', 'utf8'));
const lessons = fs.readdirSync('lessons').filter(d => fs.statSync('lessons/' + d).isDirectory())
    .flatMap(d => fs.readdirSync('lessons/' + d).filter(f => f.endsWith('.html')).map(f => `lessons/${d}/${f}`));
const designBrief = fs.readFileSync('assets/design-brief.js', 'utf8');
const CAPTURE = '<script>\nwindow.boxes=[];window.tables=[];function captureBox(id,row){window.boxes.push(row);}' +
    'function captureTable(id,row){window.tables.push(row);}\n';
let boxes = 0, rows = 0, picks = 0, marked = 0;
for (const file of lessons) {
    const html = fs.readFileSync(file, 'utf8');
    for (const [, tag, unit] of html.matchAll(/(<input\b[^>]*type="text"[^>]*>)\s*([^<\s][^<]{0,14}?)\s*<\/label>/g)) {
        const start = /value="([^"]*)"/.exec(tag)?.[1], want = AD.parseNumValue(start);
        if (!Number.isFinite(want)) continue;
        marked++;
        for (const typed of [start + unit, start + ' ' + unit]) check(`${file}: a box marked ${unit} reads "${typed}"`, near([boxReads(typed, unit, '777')], want));
    }
    if (!/new (ExerciseWidget|SimCheckWidget)\(/.test(html)) continue;
    const view = render(file, s => s.replaceAll('new ExerciseWidget(', 'captureBox(').replaceAll('new SimCheckWidget(', 'captureTable(')
        .replaceAll("typeof SimCheckWidget === 'undefined'", 'false').replace('<script>', CAPTURE), true);
    const { ExerciseWidget, boxes: found = [], tables = [] } = view.context;
    // A lesson passes one question, or a list of them.
    for (const raw of found.flatMap(r => Array.isArray(r.exercises) ? r.exercises : [r])) {
        const row = ExerciseWidget.normalise(raw);
        // A question with no right choice, or no number to check, can never be answered.
        if ((row.choices || []).length) {
            picks++;
            check(`${file} ${row.id || ''}: exactly one right choice`, row.choices.filter(c => c.correct === true).length === 1);
            check(`${file} ${row.id || ''}: every choice has words`, row.choices.every(c => typeof c.text === 'string' && c.text.trim()));
            continue;
        }
        if (row.type === 'numeric' || /choice/.test(row.type || '')) check(`${file} ${row.id || ''}: has an answer to check`, typeof row.expected === 'number' && Number.isFinite(row.expected));
        if (typeof row.expected !== 'number') continue;
        boxes++;
        const unit = row.unit || '', limit = ExerciseWidget.toleranceFraction(row.expected, row.tolerance || 0.05);
        // A whole number such as 3 bits or 8 taps needs an exact answer. There the limit in percent says nothing.
        if (limit > 0.0501 && !(Number.isInteger(row.expected) && limit * Math.abs(row.expected) < 1)) { const id = +file.slice(15, 17) + '-' + +file.slice(25, 27); wide[id] = (wide[id] || 0) + 1; }
        // An answer just below 1, or below 100%, is a share. A wide limit would call the whole of it right.
        const whole = unit === '%' ? 100 : unit === '' ? 1 : 0;
        if (whole && row.expected > 0 && row.expected < whole) check(`${file} ${row.id || ''}: ${whole}${unit} is wrong`, !AD.checkAnswerText(whole + unit, unit, row.expected, limit).ok);
        for (const text of [`${row.expected}`, `${row.expected} ${unit}`, `${row.expected}${unit}`])
            check(`${file} ${row.id || ''}: "${text}"`, AD.checkAnswerText(text, unit, row.expected, limit).ok);
        if (row.expected) check(`${file} ${row.id || ''}: 0 is wrong`, !AD.checkAnswerText('0', unit, row.expected, limit).ok);
        if (unit && !/^dB/.test(unit)) check(`${file} ${row.id || ''}: "${row.expected} dB" is wrong`, !AD.checkAnswerText(`${row.expected} dB`, unit, row.expected, limit).ok);
    }
    if (!tables.length) continue;
    if (!view.context.SimCheckWidget) new vm.Script(designBrief).runInContext(view.context);
    const Table = view.context.SimCheckWidget || view.context.window.SimCheckWidget;
    for (const probe of tables.flatMap(t => t.probes || []).filter(p => !p.record)) {
        rows++;
        const want = view.context.window.DesignBriefWidget.parseValue(probe.expect);
        check(`${file} table row ${probe.id}: has a number`, Number.isFinite(want));
        if (want && !(probe.tol <= 0.0501 * Math.abs(want))) { const id = +file.slice(15, 17) + '-' + +file.slice(25, 27); loose[id] = (loose[id] || 0) + 1; }
        // "38.7" joined to "1/V" would read as 38.71, so a unit that starts with a digit needs its space.
        const joined = /^\d/.test(probe.unit || '') ? '' : probe.unit || '';
        for (const text of [probe.expect, `${probe.expect} ${probe.unit || ''}`, `${probe.expect}${joined}`])
            check(`${file} table row ${probe.id}: "${text}"`, Math.abs(Table.readProbe(text, probe.unit, want) - want) <= Math.abs(want) * 1e-9);
    }
}
check('found the numeric boxes: ' + boxes, boxes >= 900);
check('found the choice questions: ' + picks, picks >= 300);
check('found the checked table rows: ' + rows, rows >= 100);
check('found the calculator boxes with a unit: ' + marked, marked >= 170);

// The widgets themselves. Press Check or Compare on stand-in boxes and read what the reader sees.
function press(Widget, setup, typed) {
    const said = { innerHTML: '', style: {} }, blank = { style: {}, classList: { add() {} } };
    const w = Object.assign(Object.create(Widget.prototype), { type: 'numeric', exerciseId: 'q', explanation: '', hint: '', solution: '', choices: [], waveformChoices: [] }, setup);
    w.container = { querySelector: s => /feedback/.test(s) ? said : blank };
    const doc = page.context.document, keep = [doc.getElementById, AD.setExerciseSolved, AD.incrementExerciseAttempts];
    let solved = false;
    doc.getElementById = id => id === 'q-answer' ? { value: typed } : said;
    AD.setExerciseSolved = () => { solved = true; };
    AD.incrementExerciseAttempts = () => 1;
    try { w.checkAnswer(); } finally { [doc.getElementById, AD.setExerciseSolved, AD.incrementExerciseAttempts] = keep; }
    return { solved, text: said.innerHTML.replace(/<[^>]+>/g, '') };
}
for (const [name, Widget] of [['exercise box', ExerciseWidget], ['circuit box', CircuitExerciseWidget]]) {
    for (const [typed, right] of [['8', true], ['8 mA', true], ['0.008 A', true], ['8 A', false], ['8 V', false], ['4 mA', false], ['', false]]) {
        const got = press(Widget, { expected: 8, unit: 'mA', tolerance: 0.05 }, typed);
        check(`${name}: "${typed}" for 8 mA is ${right ? 'right' : 'wrong'}, said "${got.text}"`, got.solved === right && got.text.startsWith(right ? '✓' : '✗'));
    }
    check(`${name}: "1k" for 1000 mA is right`, press(Widget, { expected: 1000, unit: 'mA', tolerance: 0.05 }, '1k').solved);
}
for (const [expected, unit, typed, right] of [[500, 'mΩ', '0', false], [500, 'mΩ', '900', false], [500, 'mΩ', '501', true], [3333.33, 'Ω', '3.33k', true]])
    check(`exercise box: "${typed}" for ${expected} ${unit} within 1 is ${right ? 'right' : 'wrong'}`, press(ExerciseWidget, { expected, unit, tolerance: 1 }, typed).solved === right);

if (!page.context.SimCheckWidget) new vm.Script(designBrief).runInContext(page.context);
const Table = page.context.SimCheckWidget || page.context.window.SimCheckWidget;
function compare(probes, typed) {
    const marks = {}, box = { innerHTML: '' };
    const host = { classList: { toggle() {} }, querySelector: s => {
        const input = s.match(/data-probe="(.+?)"/), mark = s.match(/data-mark="(.+?)"/);
        return input ? { value: typed[input[1]] ?? '' } : mark ? marks[mark[1]] ??= {} : s === '.sc-verdict' ? box : null;
    } };
    const w = Object.assign(Object.create(Table.prototype), { o: { probes }, id: 'test', host, state: { values: {} } });
    w.compare();
    return { mark: marks.a?.textContent, passed: !!w.state.passed, text: box.innerHTML.replace(/<[^>]+>/g, '') };
}
for (const [expect, unit, tol, typed, mark] of [['4.3', 'mA', 0.2, '4.3 mA', '✓'], ['4.3', 'mA', 0.2, '0.0043 A', '✓'], ['4.3', 'mA', 0.2, '4.3', '✓'],
    ['4.3', 'mA', 0.2, '4.3 V', '?'], ['4.3', 'mA', 0.2, '4.3 A', '✗'], ['4.3', 'mA', 0.2, '9', '✗'], ['4.3', 'mA', 0.2, '', ''], ['-1.0', 'V/ms', 0.05, '-1.0 V/ns', '?'],
    ['1000', 'mA', 20, '1k', '✓'], ['4.7', 'Ω', 0.03, '4R7', '✓'], ['0.693', 'ms', 0.03, '693m', '✗']]) {
    const got = compare([{ id: 'a', label: 'Reading', expect, unit, tol }], { a: typed });
    check(`table row: "${typed}" for ${expect} ${unit} is marked "${mark}", got "${got.mark}"`, got.mark === mark && got.passed === (mark === '✓') && !/NaN/.test(got.text));
}
const noted = [{ id: 'a', label: 'Reading', expect: '4.3', unit: 'mA', tol: 0.2 }, { id: 'b', label: 'Grow, decay or hold?', unit: '(g/d/h)', record: true }];
check('a table with a letter to record can be completed', compare(noted, { a: '4.3', b: 'g' }).passed);
check('a table with an empty row is not complete', !compare(noted, { a: '4.3', b: '' }).passed);
const pair = [noted[0], { id: 'b', label: 'Second', expect: '2', unit: 'V', tol: 0.1 }];
for (const [typed, says, not] of [[{ a: '4,3', b: '2' }, /^1 entry could not be read\. It was not compared/, /not match/], [{ a: '4,3', b: '2 A' }, /^2 entries could not be read\. They were/, /not match/],
    [{ a: '4,3', b: '5' }, /^1 measurement does not match.*1 entry could not be read/, /NaN/], [{ a: '9', b: '2' }, /^1 measurement does not match/, /could not be read/]]) {
    const got = compare(pair, typed);
    check(`table says the right thing for ${JSON.stringify(typed)}: ${got.text.slice(0, 90)}`, says.test(got.text) && !not.test(got.text) && !got.passed);
}

// A design task reads each box in the unit beside it, and judges nothing until every box holds a value above zero.
const Design = page.context.DesignBriefWidget || page.context.window.DesignBriefWidget;
function submit(typed, unit, options) {
    const results = { innerHTML: '' }, seen = [], field = { value: typed, getAttribute: () => 'R', addEventListener() {} };
    const host = { innerHTML: '', className: '', classList: { toggle() {} }, querySelectorAll: s => /db-input/.test(s) ? [field] : [],
        querySelector: s => s === '.db-results' ? results : { addEventListener() {}, removeAttribute() {} } };
    const w = new Design(host, { id: 'typed-' + unit + typed, inputs: [{ id: 'R', label: 'R', unit, options }], check: v => { seen.push(v.R); return [{ name: 'x', pass: true }]; } });
    w.check();
    return { value: seen[0], judged: seen.length, text: results.innerHTML.replace(/<[^>]+>/g, '') };
}
for (const [typed, unit, want] of [['4.7', 'kΩ', 4.7], ['4k7', 'kΩ', 4.7], ['4.7 kΩ', 'kΩ', 4.7], ['4700 Ω', 'kΩ', 4.7], ['3.3', 'MΩ', 3.3], ['3M3', 'MΩ', 3.3], ['3300k', 'MΩ', 3.3], ['0.0033 GΩ', 'MΩ', 3.3],
    ['470', 'Ω', 470], ['0.47 kΩ', 'Ω', 470], ['20', 'mA', 20], ['0.02 A', 'mA', 20], ['100 nF', 'nF', 100], ['0.1 µF', 'nF', 100], ['0.1 uF', 'nF', 100], ['10 kΩ', 'kΩ', 10]]) {
    const got = submit(typed, unit);
    check(`design box: "${typed}" in ${unit} is ${want}, got ${got.value}`, Math.abs(got.value - want) <= want * 1e-9);
}
for (const [typed, unit, says] of [['', 'kΩ', /enter a value in kΩ/], ['0', 'kΩ', /larger than 0/], ['-5', 'kΩ', /larger than 0/], ['\u22125 kΩ', 'kΩ', /larger than 0/], ['ten', 'kΩ', /could not be read/], ['1,5', 'kΩ', /could not be read/], ['5 V', 'kΩ', /could not be read/]]) {
    const got = submit(typed, unit);
    check(`design box: "${typed}" is refused, said "${got.text}"`, got.judged === 0 && says.test(got.text));
}
// A printed number stands on the same side of its limit as the number itself, above it and below it. Only the limit itself prints as the limit.
for (const [value, limit, digits, want] of [[2.0026, 2, 2, 2.003], [1.9997, 2, 2, 1.9997], [150.15, 150, 3, 150.2], [149.8, 150, 3, 149.8], [150.5, 150, 3, 151], [1.404, 2, 2, 1.4], [150, 150, 3, 150], [2.1977, 2.2, 3, 2.198], [2.2, 2.2, 3, 2.2]])
    check(`design number: ${value} near ${limit} is ${want}, got ${Design.shown(value, limit, digits)}`, Design.shown(value, limit, digits) === want);
// A result says so when it no longer belongs to the values in the boxes.
{
    const on = {}, field = { value: '10', getAttribute: () => 'R', addEventListener(type, f) { (on[type] ||= []).push(f); } }, note = { remove() { results.note = null; } };
    const results = { note: null, set innerHTML(x) { this.note = null; this.body = x; }, get innerHTML() { return this.body; }, insertAdjacentHTML(where, x) { this.note = x; }, querySelector() { return this.note && note; } };
    const w = new Design({ innerHTML: '', className: '', classList: { toggle() {} }, querySelectorAll: s => /db-input/.test(s) ? [field] : [], querySelector: s => s === '.db-results' ? results : { addEventListener() {}, removeAttribute() {} } },
        { id: 'stale', inputs: [{ id: 'R', label: 'R', unit: 'kΩ' }], check: () => [{ name: 'x', pass: false, got: '1', want: '2', why: 'No.' }] });
    const type = value => { field.value = value; for (const f of on.input || []) f({}); return !!results.note; };
    check('design result: no note before the first check', type('11') === false);
    w.check();
    check('design result: one reason', /<strong>The requirement is not met\.<\/strong> The reason is below\./.test(results.innerHTML));
    check('design result: a new value is marked', type('12') === true && /old values/.test(results.note));
    check('design result: the old value again takes the note away', type('11') === false);
    type('12'); w.check();
    check('design result: a new check takes the note away', !results.note && type('12') === false);
}
check('design list: a 0 on the list can be chosen', submit('0 pF', 'pF', ['0 pF', '1 pF']).value === 0);
check('design list: nothing chosen is refused', submit('', 'kΩ', ['10 kΩ']).judged === 0 && /choose a value/.test(submit('', 'kΩ', ['10 kΩ']).text));

// The checkpoints are not driven here: no lesson has a numeric one. Hold the two lines that matter.
for (const id of new Set([...Object.keys(wide), ...Object.keys(WIDE)])) {
    const n = wide[id] || 0, was = WIDE[id] || 0;
    check(`lesson ${id}: ${n} questions accept an answer more than 5% off, ${was} on record. ${n > was ? 'Tighten the new one' : 'Write the lower number into tools/fixtures/course-rules.json'}`, n === was);
}
// The same for the rows of the lab tables.
for (const id of new Set([...Object.keys(loose), ...Object.keys(LOOSE)])) {
    const n = loose[id] || 0, was = LOOSE[id] || 0;
    check(`lesson ${id}: ${n} rows of its lab table accept a reading more than 5% off, ${was} on record. ${n > was ? 'Tighten the new one' : 'Write the lower number into tools/fixtures/course-rules.json'}`, n === was);
}
if (process.argv.includes('--wide')) console.log(JSON.stringify({ wide, rows: loose }));
const checkpoints = fs.readFileSync('assets/checkpoints.js', 'utf8');
for (const line of ['AD.answerReadings(input.value, unit)', 'Math.min(...readings.map('])
    check(`assets/checkpoints.js keeps ${line}`, checkpoints.includes(line));

console.log(`${failed ? 'FAIL' : 'PASS'} - typed answers: ${passed} passed, ${failed} failed (${boxes} answer boxes, ${picks} choice questions, ${rows} table rows).`);
process.exit(failed ? 1 : 0);
