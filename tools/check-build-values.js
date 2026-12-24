#!/usr/bin/env node
/**
 * check-build-values - a component the reader cannot enter.
 *
 * Why this exists
 * ---------------
 * check-build-nets asks whether a build table's components are connected to each
 * other. It says nothing about whether they have values. A row reading
 *
 *     L1  |  Inductor  |          |  between sw and out
 *
 * is perfectly wired and completely unbuildable, and there were 46 of them,
 * found only when solve-dc tried to compute an operating point and had no number
 * to work with.
 *
 * The placeholder forms are the interesting half. "set by VIN" and "{GAIN}" are
 * leftovers from a generator that expected a parameter block the build table
 * never carries, so they LOOK like values and are not.
 *
 * A zener is the one named part whose name is NOT its value. "Zener Diode" is a
 * category: the breakdown voltage is the design answer in every lesson that
 * uses one, and Circuit Toy's single zener part defaults to 5.1 V, so a reader
 * who places it as named gets a clamp nobody chose. Six protection lessons said
 * only "Zener Diode"; one of them, across a 24 V rail, could not converge.
 *
 * A repeating pulse needs an on-time. Circuit Toy's Pulse Source keeps its own
 * width of 500 us when the reader types a new period, so "pulse 0 V to 5 V,
 * period 10 us" built exactly as printed is a source that never switches off.
 * 35 rows said only that. The same source starts with 1 ns edges. When those
 * are a large part of the pulse, the row has to state its edges as well.
 *
 * What is allowed
 * ---------------
 * A part whose name is its value: an op-amp is an "Op-Amp", a transistor is a
 * "2N3904", a switch is an "SPDT Switch". Those rows are complete as they stand.
 *
 *   node tools/check-build-values.js
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.dirname(__dirname);
const LESSONS = path.join(ROOT, 'lessons');

function walk(dir, out) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, out);
        else if (e.name.endsWith('.html')) out.push(p);
    });
    return out;
}

const text = h => h
    .replace(/<(em|small|i)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&thinsp;/g, ' ')
    .replace(/&Omega;/g, 'ohm')
    .replace(/&micro;|&mu;/g, 'u')
    .replace(/&mdash;|&minus;|&ndash;/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

/** Empty, a dash, or a placeholder deferring to a variable nothing defines. */
const noValue = v =>
    v === '' || v === '-' ||
    (/^set by\b/i.test(v) && !/\d/.test(v)) ||
    /^\{.*\}$/.test(v);

/**
 * A semiconductor's value has to NAME A DEVICE, not be a number.
 *
 * Four transistors in module 16 lesson 2's push-pull output stage carried the
 * value "0", which sails past the check above because it contains a digit and
 * past every other checker because the row is wired correctly. It is still
 * unbuildable: there is no part called 0, and no way to know whether the
 * complementary half was meant to be an NPN or a PNP.
 */
const SEMI = /diode|transistor|mosfet|nmos|pmos|\bbjt\b|jfet|darlington/i;
const numericOnly = v => /^[\d.\s]+$/.test(v);
const zenerNoVolts = v => /zener/i.test(v) && !/\d(?:\.\d+)?\s*V\b/.test(v);

/** Parts whose name IS their value. */
const NAMED = /^(op-amp|opamp|nmos|pmos|npn|pnp|n-jfet|2n\d|1n\d|mbr|schottky|diode|led|photodiode|zener|sub-circuit|sr latch|not gate|and gate|or gate|xor gate|nor gate|buffer|analog switch|spdt switch|dpdt switch|spst switch|transmission line|d flip-flop|t flip-flop|counter|shift register|half adder|full adder|open loop|crystal|thermistor|photoresistor|ldr|optocoupler|memristor|varactor|tunnel diode|ujt|test point|magnetic coupling)/i;

const SCALE = { p: 1e-12, n: 1e-9, u: 1e-6, m: 1e-3, '': 1 };
const T = '(\\d+(?:\\.\\d+)?)\\s*([pnum]?)s\\b';
const time = (v, re) => {
    const m = new RegExp(re.replace(/T/g, T), 'i').exec(v);
    return m ? parseFloat(m[1]) * SCALE[m[2].toLowerCase()] : null;
};
const first = (v, list) => list.reduce((got, re) => got === null ? time(v, re) : got, null);

/** Why a repeating pulse cannot be entered as printed, or '' when it can. */
function pulseGap(value, what) {
    const v = value.replace(/&micro;|&mu;|[\u00b5\u03bc]/g, 'u').replace(/&ndash;|\u2013/g, '-');
    if (!/\bpulse\b/i.test(v) && !(/source/i.test(what) && /\b(?:square wave|clock|pwm)\b/i.test(v))) return '';
    let period = first(v, ['\\bperiod\\s+T', '\\b(?:per|every)\\s+T']);
    const hz = /(\d+(?:\.\d+)?)\s*(k|M|G)?Hz\b/.exec(v);
    if (period === null && hz) period = 1 / (parseFloat(hz[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[hz[2]] || 1));
    let width = first(v, [
        '\\b(?:on for|high(?: for)?|low for|width|duration)\\s+(?:about\\s+)?T',
        'T\\s+(?:on|high|low|plateau)\\b',
        'T\\s+at\\s+[+-]?[\\d.]+\\s*[mu]?[VA]\\b'
    ]);
    const duty = /(\d+(?:\.\d+)?)\s*%\s*duty/i.exec(v);
    if (width === null && duty) width = period * parseFloat(duty[1]) / 100;
    const span = /\bhigh\s+(?:from\s+)?(\d+(?:\.\d+)?)\s*([pnum]?)s?\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*([pnum]?)s\b/i.exec(v);
    if (span) width = parseFloat(span[3]) * SCALE[span[4]] - parseFloat(span[1]) * SCALE[span[2] || span[4]];
    if (width === null) return 'no on-time';
    if (period === null) return 'no period, and the part starts at 1 ms';
    if (!(width > 0 && width < period)) return 'the on-time does not fit in the period';
    if (Math.min(width, period - width) < 20e-9 && !/\b(?:rise|edges)\b/i.test(v)) return 'the edges are a large part of the pulse and are not stated';
    const rise = first(v, ['T\\s+(?:rise|edges)\\b', '\\b(?:rise(?:\\s+and\\s+fall)?|edges)\\s+T']) || 0;
    const fall = first(v, ['T\\s+fall\\b', '(?<!and\\s)\\bfall\\s+T']);
    if (rise + width + (fall === null ? rise : fall) > period * 1.0001) return 'the edges and the on-time do not fit in the period';
    return '';
}

/**
 * Two parts whose names mislead. Circuit Toy's plain SPDT and DPDT switches move
 * only by a click, so a row that wires a control node needs the driven one. And
 * its "Transmission Line" is a mains line, so a signal line is a "Delay Line".
 */
function wrongPart(what, value, connect) {
    const wires = connect.replace(/<[^>]+>/g, ''), cell = what + ' ' + value;
    const pins = (/^\s*pins?\s+(.+)$/i.exec(wires) || ['', ''])[1].split(',').length;
    // Moved by hand, a DPDT switch has four pins and an SPDT switch has three.
    const byHand = /\bDPDT\b/i.test(cell) ? 4 : /\bSPDT\b/i.test(cell) ? 3 : 0;
    if (byHand && (pins > byHand || /\b(?:control|ctl|ctrl)\b/i.test(wires)) && !/\(driven\)/i.test(value)) return 'this switch has a control node but moves only by hand';
    if (/\(driven\)/i.test(value) && /\bR_?on\b/i.test(value) && !/\bModel set to Real\b/i.test(value)) return 'R_on shows only after the Model row is set to Real';
    if (/\breal op-?amp\b/i.test(cell)) return 'that part has no bandwidth, slew or supply setting, use an Op-Amp with its Model set to Real';
    if (/\bzener\b/i.test(cell) && /\br_?z\b/i.test(value)) return 'Rz of a placed Zener is not a series resistance, give it its own resistor';
    if (/^(?:lossless\s+)?transmission line/i.test(what.trim()) || /^(?:lossless\s+)?transmission line/i.test(value.trim())) return 'that name is a mains line, a signal line is a Delay Line';
    if (/^magnetic coupling$/i.test(what.trim())) return 'no part in the window couples two coils, use a Transformer with a separate inductor';
    if (/^transformer$/i.test(what.trim()) && !/\bN2\/N1\s*=\s*[\d.]+/.test(value)) return 'the turns ratio N2/N1 is not stated';
    return '';
}

module.exports = { pulseGap, wrongPart };
if (require.main !== module) return;

const findings = [];
let rowsSeen = 0;
let pulsesSeen = 0;

walk(LESSONS, []).sort().forEach(file => {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    const tRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
    let tm;
    while ((tm = tRe.exec(src))) {
        const body = tm[1];
        if (!/<th[^>]*>\s*Part\s*<\/th>/i.test(body)) continue;
        if (!/<th[^>]*>\s*Connect\s*<\/th>/i.test(body)) continue;
        [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].forEach(rm => {
            const c = [...rm[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(x => text(x[1]));
            if (c.length < 4) return;
            rowsSeen++;
            const [part, what, value] = c;
            if (/\bpulse\b/i.test(value)) pulsesSeen++;
            const gap = pulseGap(value, what) || wrongPart(what, value, c[3] || '');
            const bad = (noValue(value) && !NAMED.test(value)) ||
                        (SEMI.test(what) && numericOnly(value)) ||
                        zenerNoVolts(value) || gap;
            if (!bad) return;
            findings.push({ rel, part, what, value, why: gap || (zenerNoVolts(value) ? 'no breakdown voltage' : '') });
        });
    }
});

console.log('BUILD TABLE VALUES\n');
console.log('  component rows      ' + String(rowsSeen).padStart(4));
console.log('  pulse sources       ' + String(pulsesSeen).padStart(4));
console.log('  cannot be entered   ' + String(findings.length).padStart(4));
console.log('');

if (findings.length) {
    let last = '';
    findings.forEach(f => {
        if (f.rel !== last) { console.log('  ' + f.rel); last = f.rel; }
        console.log('      ' + f.part.padEnd(12) + f.what.padEnd(24) +
                    (f.value ? '"' + f.value + '"' : '(empty)') + (f.why ? '  - ' + f.why : ''));
    });
    console.log('');
    console.log('FAIL - ' + findings.length + ' component row(s) a reader cannot enter into a simulator.');
    process.exit(1);
}
console.log('PASS - every component in every build table has a value.');
