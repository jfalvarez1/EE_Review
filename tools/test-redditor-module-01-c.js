#!/usr/bin/env node
'use strict';

// Module 1, lessons 13 to 17: the callouts of the hostile accuracy review
// (Le Redditor) that held up when checked again. Each expected value is worked
// out here from the maker's datasheet, the textbook or the circuit, never
// copied from the lesson, so a page and its test cannot be wrong together.
// The calculators, the selector and the two slider figures are run from the
// lesson's own script, as the other op-amp lesson tests do.
//
//   node tools/test-redditor-module-01-c.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { render } = require('./test-diagram-geometry');

const ROOT = path.dirname(__dirname);
const file = n => path.join(ROOT, `lessons/module-01/lesson-${n}.html`);
const source = n => fs.readFileSync(file(n), 'utf8');
const strip = html => String(html).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&asymp;/g, '≈').replace(/&nbsp;/g, ' ').replace(/&minus;/g, '−')
    .replace(/&times;/g, '×').replace(/&deg;/g, '°').replace(/&middot;/g, '·').replace(/\s+/g, ' ').trim();
const shown = (page, id) => { const el = page.document.getElementById(id); assert(el, `no element ${id}`); return strip(el.innerHTML || el.textContent); };
const snip = s => String(s).length > 160 ? String(s).slice(0, 160) + '…' : String(s);
const present = (s, re, what) => assert(re.test(s), `${what ? what + ': ' : ''}missing ${re}${String(s).length <= 400 ? ` in "${s}"` : ''}`);
const absent = (s, re, what) => { const m = re.exec(s); assert(!m, `${what ? what + ': ' : ''}still says "${m && snip(m[0])}"`); };
const close = (got, want, tol, what) =>
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const PREFIX = { p: 1e-12, n: 1e-9, 'µ': 1e-6, u: 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6, G: 1e9 };
function eng(text, unit, what) {
    const m = new RegExp(`(-?[\\d.]+)\\s*([pnµumkMG]?)${unit}`).exec(text);
    assert(m, `${what}: no value in ${unit} in "${text}"`);
    return Number(m[1]) * PREFIX[m[2]];
}
// The number after a label: after("phase margin 32°", /phase margin/) is 32.
function after(text, label, what) {
    const m = new RegExp(label.source + '\\s*(-?[\\d.]+)').exec(text);
    assert(m, `${what}: "${label.source}" not followed by a number in "${text}"`);
    return Number(m[1]);
}
function setValue(page, id, value) {
    const el = page.document.getElementById(id);
    assert(el, `no control ${id}`);
    el.value = String(value);
}
function slide(page, id, value) {
    setValue(page, id, value);
    page.document.getElementById(id).dispatchEvent({ type: 'input', target: page.document.getElementById(id) });
}
/** The range input's own attributes, read from the page source. */
function rangeOf(src, id) {
    const tag = new RegExp(`<input[^>]*\\bid="${id}"[^>]*>`).exec(src);
    assert(tag, `no input ${id}`);
    present(tag[0], /type="range"/, `${id} is not a slider`);
    const a = n => Number(new RegExp(`\\b${n}="([^"]+)"`).exec(tag[0])[1]);
    assert(new RegExp(`<label[^>]*for="${id}"`).test(src), `${id} has no label`);
    assert(new RegExp(`<span class="range-value" id="${id}-val"`).test(src), `${id} has no range-value span`);
    return { min: a('min'), max: a('max'), value: a('value'), step: a('step') };
}
/** The lesson's exercises array, evaluated as the literal it is. */
function exercises(src) {
    const m = /const exercises = (\[[\s\S]*?\n\s*\]);/.exec(src);
    assert(m, 'no exercises array');
    return vm.runInNewContext('(' + m[1] + ')');
}
const find = (list, re, what) => { const e = list.find(x => re.test(x.question)); assert(e, `${what}: no exercise matching ${re}`); return e; };

let checks = 0;
const ok = () => { checks++; };
const failures = [];
let part = 0;
function section(name, fn) { part++; try { fn(); ok(); } catch (e) { failures.push(`${name}: ${e.message}`); } }

// ---------------------------------------------------------------------------
// Small complex arithmetic for the loop models.
const C = (re, im = 0) => ({ re, im });
const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const div = (a, b) => { const d = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
const add = (a, b) => C(a.re + b.re, a.im + b.im);
const mag = a => Math.hypot(a.re, a.im);
const deg = a => Math.atan2(a.im, a.re) * 180 / Math.PI;
function crossover(T) {
    let lo = 1, hi = 1e11;
    for (let i = 0; i < 200; i++) { const m = Math.sqrt(lo * hi); if (mag(T(m)) > 1) lo = m; else hi = m; }
    return Math.sqrt(lo * hi);
}
/** Photodiode TIA, single-pole op-amp: loop gain (GBW/jf)·(1+jf/fp)/(1+jf/fz). */
function tia(gbw, rf, cd, cf) {
    const fz = 1 / (2 * Math.PI * rf * (cd + cf)), fp = 1 / (2 * Math.PI * rf * cf);
    const T = f => mul(div(C(gbw), C(0, f)), div(C(1, f / fp), C(1, f / fz)));
    const fc = crossover(T);
    const Z = f => mul(div(C(1), C(1, f / fp)), div(T(f), add(C(1), T(f))));
    let peak = 0, f3 = null;
    for (let i = 0; i <= 3000; i++) {
        const f = Math.pow(10, 1 + i * 7 / 3000), g = mag(Z(f));
        if (g > peak) peak = g;
        if (f3 === null && g < Math.SQRT1_2) f3 = f;
    }
    return { fz, fp, fc, pm: 180 + deg(T(fc)), peakDb: 20 * Math.log10(peak), f3 };
}

// ---------------------------------------------------------------------------
// 1-13. Voltage references.
{
    const src = source(13);
    const text = strip(src);

    section('1-13 #44/#49 reference classes', () => {
        // Art of Electronics 3rd ed. Table 9.8 lists the LTC6655B and ADR45xx as
        // series (3-terminal) references; TI's REF02 page names a newer version.
        absent(src, /Precision ICs:/, 'precision is a grade, not a third topology');
        const series = /<li><strong>[^<]*[Ss]eries[^<]*<\/strong>([\s\S]*?)<\/li>/.exec(src);
        assert(series, 'no series list item');
        for (const part of ['REF5050', 'ADR4550', 'LTC6655']) assert(series[1].includes(part), `${part} belongs with the series references`);
        present(series[1], /REF02[\s\S]*REF50E/, 'REF02: TI points to the newer REF50E');
    });

    section('1-13 #3 noise column', () => {
        // REF50xx SBOS410O: 3 µVpp/V (high grade), 0.1-10 Hz. ADR4550 Rev. 0: 2.8 µVpp, 0.1-10 Hz.
        const row = name => strip(new RegExp(`<td>${name}</td>([\\s\\S]*?)</tr>`).exec(src)[1]);
        present(row('REF5050'), new RegExp(`${3 * 5} µVpp \\(0\\.1.10 Hz\\)`), 'REF5050 noise');
        present(row('ADR4550'), /2\.8 µVpp \(0\.1.10 Hz\)/, 'ADR4550 noise');
        // LTC6655 data sheet Rev. J p. 4 (from Astra's table, not re-opened): 0.25 ppm p-p typ, so 1.25 µVpp on the 5 V part.
        present(row('LTC6655-5'), new RegExp(`${0.25 * 5} µVpp \\(0\\.1.10 Hz\\)`), 'LTC6655-5 noise');
    });

    section('1-13 #22 bias current and the reference', () => {
        absent(src, /Prevents loading the reference/, 'I_B does not load a sub-ohm source');
        // REF50xx load regulation 30 ppm/mA max: 5 V × 30e-6 per mA = 0.15 Ω.
        close(5 * 30e-6 / 1e-3, 0.15, 1e-9, 'output impedance from load regulation');
        present(text, /0\.15 Ω/, 'names the REF5050 output impedance');
        present(text, new RegExp(`100 nA × 10 kΩ = ${Math.round(100e-9 * 10e3 * 1e3)} mV`), 'I_B through a filter resistor');
        const ex = find(exercises(src), /low-IB op-amp/, 'exercise 2');
        absent(ex.hint, /reference's output impedance/, 'exercise 2 hint');
        present(ex.options[ex.answer], /resistance/i, 'exercise 2 answer names the series resistance');
    });

    section('1-13 #39 current', () => {
        absent(src, /Most references can supply little current/, 'REF50xx and ADR4550 source 10 mA');
        present(text, /±10 mA/, 'names the 10 mA parts');
    });

    section('1-13 #23/#24/#37 error budget', () => {
        const card = /<h3>Error Budget Analysis<\/h3>([\s\S]*?)<\/div>/.exec(src)[1];
        absent(card, /Typical Value/, 'heading: these are limits');
        absent(card, /Resistor matching/, 'row label: tolerance of each resistor');
        const rows = [...card.matchAll(/<tr>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g)]
            .map(r => ({ label: strip(r[1]), value: strip(r[2]), mv: strip(r[3]) }));
        const row = re => { const r = rows.find(x => re.test(x.label)); assert(r, `no budget row ${re}`); return r; };
        const mv = r => Number(/±([\d.]+) mV/.exec(r.mv)[1]);
        // Offset reaches the output through the noise gain of 2.
        close(mv(row(/V<?OS|Op-amp VOS/)), 25e-6 * 2 * 1e3, 1e-9, 'op-amp offset at the output');
        close(mv(row(/Op-amp drift/)), 0.5e-6 * 50 * 2 * 1e3, 1e-9, 'op-amp drift at the output');
        // REF50xx SOIC-8: thermal hysteresis 70 ppm typ, long-term 22 ppm typ (first 1000 h).
        close(mv(row(/hysteresis/i)), 70e-6 * 5 * 1e3, 1e-9, 'hysteresis row');
        close(mv(row(/[Ll]ong-term/)), 22e-6 * 5 * 1e3, 1e-9, 'long-term drift row');
        present(row(/[Rr]esistor/).label, /each/, 'tolerance is per resistor');
        const parts = rows.filter(r => !/Total|sum/i.test(r.label)).map(mv);
        const rss = Math.sqrt(parts.reduce((s, x) => s + x * x, 0)), sum = parts.reduce((s, x) => s + x, 0);
        close(mv(row(/RSS/)), rss, 0.006, 'RSS total');
        const straight = /straight sum[^±]*±([\d.]+) mV/i.exec(strip(card));
        assert(straight, 'the straight-sum worst case is stated');
        close(+straight[1], sum, 0.051, 'straight sum');
        // Art of Electronics 3rd ed. §9.10: zener (buried zener), bandgap, JFET pinch-off, floating gate.
        present(text, /buried zener/i);
        present(text, /floating.gate/i);
        present(text, /JFET pinch.off/i);
    });
}

// ---------------------------------------------------------------------------
// 1-14. Composite amplifiers.
{
    const src = source(14);
    const text = strip(src);
    const list = exercises(src);

    section('1-14 #2 AD8099', () => {
        // AD8099 Rev. B: "gain range -1, +2 to +10"; not unity-gain stable.
        const hits = [...text.matchAll(/AD8099/g)];
        assert(hits.length, 'AD8099 still named');
        for (const h of hits) present(text.slice(h.index, h.index + 160), /not unity-gain stable/, `AD8099 without its gain limit: "${text.slice(h.index, h.index + 80)}"`);
        absent(src, /A2: AD8099 \(GBW = 3\.8(?:\s|&nbsp;)?GHz\)/);
    });

    section('1-14 #14/#36 buffer adds no speed; A2 with gain', () => {
        absent(src, /Sub-microvolt offset with MHz bandwidth/);
        present(text, /adds output drive, not speed/);
        // SBOA015: net open-loop gain is the product; crossover GBW1·G2/NG.
        const fc = 1e6 * 10 / 11;
        present(text, new RegExp(`${(fc / 1e6).toFixed(2)} MHz`), 'worked example crossover');
        const ex = find(list, /unity-gain buffer/, 'exercise 3');
        present(ex.question, /[Ii]n this lesson's (buffer )?form/, 'exercise 3 names the form');
    });

    section('1-14 #20 errors divided by loop gain', () => {
        absent(src, /are divided by A1's open-loop gain/);
        // A1: GBW 1 MHz, A0 1e5 -> |A1| = 100 at 10 kHz; noise gain 11 -> loop gain 9.1.
        present(text, new RegExp(`about ${Math.round(100 / 11)} at 10 kHz`), 'loop gain at 10 kHz');
        const ex = find(list, /VOS = 3(?:\s|&nbsp;)?mV/, 'exercise 1');
        present(ex.question, /referred to the input/);
        close(ex.answer, 3e-3 / 1e5 * 1e9, 0.5, 'exercise 1');
        const page = render(file(14));
        assert.equal(page.document.getElementById('a1-aol').value, '100k', 'A1 gain default');
        setValue(page, 'a1-aol', '1M');
        page.context.calcComposite();
        const out = shown(page, 'composite-result');
        const a2 = eng(/A2 contribution[^:]*:\s*([-\d.]+\s*[pnµumkMG]?V)/.exec(out)[1], 'V', 'A2 term');
        close(a2, 2e-3 / 1e6 * 11, 1e-10, 'A2 term follows the A1 gain input');
    });

    section('1-14 #33 margin, not a minimum', () => {
        const ex = find(list, /A1 has GBW = 1(?:\s|&nbsp;)?MHz/, 'exercise 2');
        absent(ex.question, /stable operation/);
        present(ex.question, /3×/);
        close(ex.answer, 3 * 1e6 / 101 / 1e3, 0.1, 'exercise 2: 3 × GBW1/noise gain');
        assert(ex.tolerance <= 2, 'exercise 2 tolerance');
        // One-pole A2 at GBW1/NG: 52° of margin; at 3×: 72.5°.
        const pm = ratio => { const a = 1e6 / 11, f2 = ratio * a; const T = f => div(div(C(a), C(0, f)), C(1, f / f2)); return 180 + deg(T(crossover(T))); };
        const page = render(file(14));
        for (const ratio of [1, 3]) {
            setValue(page, 'a2-gbw', String(ratio * 1e6 / 11));
            page.context.calcComposite();
            close(after(shown(page, 'composite-result'), /[Pp]hase margin[^:]*:/, 'PM'), pm(ratio), 0.6, `calculator phase margin at ${ratio}×`);
        }
    });

    section('1-14 #34 OP27 + OPA548', () => {
        // TI pages: OP27 8 MHz, OPA548 1 MHz. 3× needs (G + 1) >= 3 × 8 / 1 = 24.
        const g = 3 * 8 / 1 - 1;
        const row = strip(/<td>OP27 input \+ OPA548 output([\s\S]*?)<\/td>/.exec(src)[0]);
        present(row, new RegExp(`gain of about ${g}`), 'OP27/OPA548 row');
    });

    section('1-14 #21 zero placement and lead', () => {
        absent(src, /near A2's dominant pole/);
        const ex = find(list, /creates a zero at 100(?:\s|&nbsp;)?kHz|zero at 100 ?kHz/, 'exercise 4');
        present(ex.question, /noise gain of 11/);
        absent(ex.options[ex.answer], /90°/);
        present(ex.options[ex.answer], /30°/);
    });

    section('1-14 #45 OP07', () => {
        // TI SLOS099H: OP07C 60 µV typical; no output-current line.
        absent(src, /OP07 \(V<sub>OS<\/sub> = 30(?:\s|&nbsp;)?µV, I<sub>out<\/sub> = 25(?:\s|&nbsp;)?mA\)/);
        present(text, /OP07C \(TI\): VOS = 60(?:\s|&nbsp;)?µV typical/);
    });

    section('1-14 slider: noise gain against the lead C_F can give', () => {
        const r = rangeOf(src, 'lead-ng');
        assert.deepEqual([r.min, r.value, r.max], [2, 11, 101]);
        const page = render(file(14));
        for (const ng of [r.min, r.value, r.max]) {
            slide(page, 'lead-ng', ng);
            assert.equal(shown(page, 'lead-ng-val'), String(ng), 'printed noise gain');
            const lead = Math.asin((ng - 1) / (ng + 1)) * 180 / Math.PI;
            const out = shown(page, 'lead-readout');
            close(after(out, /at most/, 'lead'), lead, 0.05, `max lead at NG ${ng}`);
            close(after(out, /of lead, at/, 'where'), Math.sqrt(ng), 0.006, `frequency of max lead at NG ${ng}`);
            present(String(page.document.getElementById('lead-figure').innerHTML), /<svg/, 'figure drawn');
        }
        const ex = find(list, /lead figure|noise-gain slider/, 'slider quiz');
        close(ex.answer, Math.asin(1 / 3) * 180 / Math.PI, ex.tolerance, 'quiz: NG 2');
    });
}

// ---------------------------------------------------------------------------
// 1-15. Current-feedback amplifiers.
{
    const src = source(15);
    const text = strip(src);

    section('1-15 #6 stability verdict against the datasheet R_F', () => {
        absent(src, /rf < 400|rf > 2000/);
        const page = render(file(15));
        const run = (rf, rg, ds) => { setValue(page, 'rf-cfa', rf); setValue(page, 'rg-cfa', rg); setValue(page, 'rf-ds', ds); page.context.calcCfaBw(); return shown(page, 'cfa-result'); };
        // LMH6702 (SNOSA03H) is specified at RF = 237 Ω, AV = +2.
        let out = run('237', '237', '237');
        absent(out, /unstable/i, 'LMH6702 at its datasheet value');
        present(out, /[Aa]t the datasheet value/);
        // THS3091 (SLOS423K): 1.21 kΩ at G = 2. 400 Ω is below it.
        out = run('400', '400', '1.21k');
        present(out, /below the datasheet value/);
        present(out, /not valid/, 'bandwidth estimate withheld below the datasheet value');
        out = run('1k', '142.9', '402');
        present(out, /above the datasheet value/);
        out = run('680', '68', '');
        present(out, /Enter the datasheet R/);
    });

    section('1-15 #19 integrators', () => {
        absent(src, /CFAs are <strong>NOT suitable<\/strong>/);
        present(text, /SLYT099/);
        const ex = find(exercises(src), /NOT suitable for a CFA/, 'exercise 5');
        present(ex.question, /wired directly/);
    });

    section('1-15 #32/#35/#47/#48 table and pitfalls', () => {
        absent(src, /Generally better/);
        present(text, /stray capacitance at the inverting input/i);
        present(text, /R ?F \+ G·r ?in constant/);
        // OPA695 SBOS293J: 1900 MHz, 5000 V/µs (ID/DBV/DSG); 1700 MHz, 4300 V/µs (DGK).
        present(strip(/<td>OPA695<\/td>([\s\S]*?)<\/tr>/.exec(src)[1]), /^1700.1900 4300.5000 V\/µs/);
        absent(src, /High input impedance required/);
    });

    section('1-15 #46 bandwidth chart', () => {
        const page = render(file(15));
        const ops = page.document.getElementById('bw-comparison-canvas').getContext('2d').operations;
        const ticks = ops.map(o => /^fillText\((1|2|5|10|20|50|100),([\d.]+),/.exec(o)).filter(Boolean).map(m => [+m[1], +m[2]]);
        assert(ticks.length >= 7, 'gain ticks');
        const [g0, x0] = ticks[0], [g1, x1] = ticks[ticks.length - 1];
        for (const [g, x] of ticks) close(x, x0 + (x1 - x0) * Math.log10(g / g0) / Math.log10(g1 / g0), 0.5, `gain ${g} on a log axis`);
        const legend = ops.filter(o => /^fillText\((VFA|CFA)/.test(o)).join(' ');
        absent(legend, /BW ≈ 200(?:\s|&nbsp;)?MHz|GBW = 10(?:\s|&nbsp;)?MHz/);
        present(legend, /VFA \(200 MHz at G = 1\)/);
        present(legend, /CFA \(200 MHz at G = 1/);
    });
}

// ---------------------------------------------------------------------------
// 1-16. Selection guide.
{
    const src = source(16);
    const text = strip(src);

    section('1-16 #1 categories and prices', () => {
        // LTC6655: a series voltage reference (AoE Table 9.8). AD8428: "G = 2000 Instrumentation Amplifier".
        absent(src, /LTC6655|AD8428/);
        const card = /<h3>Cost vs Performance Trade-offs<\/h3>([\s\S]*?)<h3>Step 5/.exec(src)[1];
        absent(card, /\$\s?\d|\$\d|&lt;\$|>\$/, 'no unchecked dollar figures');
        const page = render(file(16));
        const ops = page.document.getElementById('cost-perf-canvas').getContext('2d').operations.join(' ');
        absent(ops, /\$/, 'chart has no dollar ticks');
        absent(ops, /LTC6655/);
    });

    section('1-16 #4 photodiode GBW', () => {
        absent(src, /GBW > 10(?:\s|&nbsp;)?MHz minimum/);
        const fp = 1 / (2 * Math.PI * 1e6 * 0.5e-12);
        present(text, new RegExp(`fp = ${Math.round(fp / 1e3)} kHz`), 'feedback pole');
        present(text, new RegExp(`≈ ${Math.round((1 + 50 / 0.5) * fp / 1e6)} MHz`), '45° GBW');
        const at10 = tia(10e6, 1e6, 50e-12, 0.5e-12);
        present(text, new RegExp(`${Math.round(at10.pm)}° of margin and peaks about ${Math.round(at10.peakDb)} dB`));
        const ex = find(exercises(src), /1(?:\s|&nbsp;)?MΩ transimpedance/, 'exercise 2');
        present(ex.question, /\(1 \+ CD\/CF\) × fp/);
        close(ex.answer, (1 + 10) / (2 * Math.PI * 1e6 * 1e-12) / 1e6, 0.01, 'exercise 2');
    });

    section('1-16 #5 op-amp noise in the TIA', () => {
        absent(src, /e<sub>n<\/sub> &lt; 10 nV\/√Hz to keep noise below resistor limit/);
        // Integrated to 100 kHz: equal contributions at e_n = 7.1 nV/√Hz; under the
        // resistor's 129 nV/√Hz at 100 kHz (noise gain 30.3) needs 4.2 nV/√Hz.
        const k = 1.380649e-23, T = 300, RF = 1e6, CD = 50e-12, CF = 0.5e-12;
        const fz = 1 / (2 * Math.PI * RF * (CD + CF)), fp = 1 / (2 * Math.PI * RF * CF);
        const ng = f => Math.hypot(1, f / fz) / Math.hypot(1, f / fp), eR = Math.sqrt(4 * k * T * RF);
        let sR = 0, sA = 0; const N = 20000, B = 1e5;
        for (let i = 0; i < N; i++) { const f = (i + 0.5) * B / N; sR += (eR / Math.hypot(1, f / fp)) ** 2; sA += (1e-9 * ng(f)) ** 2; }
        present(text, new RegExp(`below about ${Math.round(Math.sqrt(sR / sA))} nV/√Hz`), 'equal-contribution e_n');
        present(text, new RegExp(`below ${Math.floor(eR / ng(1e5) * 1e9)} nV/√Hz`), 'in-band e_n');
        present(text, new RegExp(`to ${Math.round(ng(1e5))} at 100 kHz`), 'noise gain at 100 kHz');
    });

    section('1-16 #10/#38 technology table', () => {
        const row = name => strip(new RegExp(`<td><strong>${name}</strong></td>([\\s\\S]*?)</tr>`).exec(src)[1]);
        const range = s => { const m = /([\d.]+)\s*(nA|µA|pA)?(?:\s*[-–]\s*| to )([\d.]+)\s*(nA|µA|pA)/.exec(s); const u = { pA: 1e-12, nA: 1e-9, 'µA': 1e-6 }; return [m[1] * u[m[2] || m[4]], m[3] * u[m[4]]]; };
        const noise = s => { const m = /([\d.]+)\s*[-–]\s*([\d.]+) nV\/√Hz/.exec(s); return [+m[1], +m[2]]; };
        const bip = row('Bipolar'), jfet = row('JFET');
        const [ibLo, ibHi] = range(bip), [enLo, enHi] = noise(bip);
        // TI: OPA277 0.5 nA typ, OP07C 1.8 nA typ, LM358 250 nA max; OPA211 1.1, OP07C 9.8, LM358 40 nV/√Hz.
        for (const ib of [0.5e-9, 1.8e-9, 250e-9]) assert(ib >= ibLo * 0.999 && ib <= ibHi, `bipolar I_B range excludes ${ib}`);
        for (const en of [1.1, 9.8, 40]) assert(en >= enLo * 0.9 && en <= enHi, `bipolar noise range excludes ${en}`);
        const [jLo, jHi] = noise(jfet);
        for (const en of [4, 37]) assert(en >= jLo && en <= jHi, `JFET noise range excludes ${en} (OPA827, TL07xH)`);
        // LF353-N: FET bias current about doubles per 10 °C: 100 pA at 25 °C -> 6.4 nA at 85 °C.
        present(text, /doubles every 10(?:\s|&nbsp;)?°C/);
        present(text, new RegExp(`about ${Math.round(100e-12 * 2 ** 6 * 1e9)} nA at 85(?:\\s|&nbsp;)?°C`));
        present(text, /1\/f corner/);
    });

    section('1-16 #11/#12/#42 selector', () => {
        absent(src, /needs rail-to-rail|requires rail-to-rail operation/);
        absent(src, /GBW &gt;200(?:\s|&nbsp;)?MHz|GBW >100(?:\s|&nbsp;)?MHz|GBW > 50(?:\s|&nbsp;)?MHz/);
        const page = render(file(16));
        const opts = { 'supply-type': ['single', 'dual'], 'accuracy-need': ['general', 'precision', 'ultra'], 'speed-need': ['low', 'medium', 'high'], 'source-z': ['low', 'medium', 'high'], 'power-need': ['none', 'moderate', 'low'] };
        let runs = 0, clashes = 0;
        for (const s of opts['supply-type']) for (const a of opts['accuracy-need']) for (const sp of opts['speed-need']) for (const z of opts['source-z']) for (const p of opts['power-need']) {
            setValue(page, 'supply-type', s); setValue(page, 'accuracy-need', a); setValue(page, 'speed-need', sp); setValue(page, 'source-z', z); setValue(page, 'power-need', p);
            page.context.recommendOpAmp();
            const out = shown(page, 'opamp-recommendation'), tag = `${s}/${a}/${sp}/${z}/${p}`;
            runs++;
            const clash = sp === 'high' && (a === 'ultra' || p === 'low');
            if (clash) {
                clashes++;
                present(out, /Conflict:/, `${tag}: conflict not reported`);
                absent(out, /Recommended Category/, `${tag}: conflict still recommends`);
                continue;
            }
            const cat = /Recommended Category:\s*(.*?)\s*Key Specs/.exec(out)[1];
            if (/V_OS < 10(?:\s|&nbsp;)?µV/.test(out)) present(cat, /zero-drift/i, `${tag}: zero-drift spec without zero-drift category`);
            if (p === 'low') present(cat, /Micro-power/, `${tag}: micro-power lost`);
            if (sp === 'high') present(out, /at your gain/, `${tag}: speed spec must be bandwidth at the working gain`);
            absent(out, /requires rail-to-rail/);
        }
        assert.equal(runs, 162);
        // ultra & high: 2·1·1·3·3 = 18; micro-power & high: 2·3·1·3·1 = 18; both: 2·1·1·3·1 = 6.
        assert.equal(clashes, 18 + 18 - 6, 'conflicting combinations');
    });

    section('1-16 #13/#18/#40 trade-offs', () => {
        absent(src, /R-R output stages have crossover distortion/);
        present(text, /\(V\+\) − 1\.5 V and \(V\+\) − 1\.1 V/, 'OPA340 transition region');
        absent(src, /Noise power ∝ 1\/I<sub>Q<\/sub>/);
        present(text, /1\/√I/);
        absent(src, /Chopper\/auto-zero adds precision but limits bandwidth/);
        present(text, /OPA189: 14(?:\s|&nbsp;)?MHz/);
        const ex = find(exercises(src), /chop/, 'exercise 6');
        absent(ex.options[ex.answer], /Below ~100(?:\s|&nbsp;)?Hz/);
        present(ex.options[ex.answer], /continuous signal path/);
    });

    section('1-16 #15/#16 gain error and strain bandwidth', () => {
        absent(src, /error grows at\s*20&nbsp;dB\/decade/);
        const err = x => (1 - 1 / Math.hypot(1, x)) * 100;
        present(text, new RegExp(`${err(0.1).toFixed(1)}% at fc/10`));
        present(text, new RegExp(`${err(1 / 22).toFixed(1)}% at fc/22`));
        const x = Math.sqrt(1 / 0.999 ** 2 - 1);
        present(text, new RegExp(`about ${Math.round(1e4 * x / 10) * 10} Hz`), '1 MHz part at G = 100');
        present(text, new RegExp(`10 MHz: ${(1e5 * x / 1e3).toFixed(1)} kHz`), '10 MHz part');
        present(text, new RegExp(`GBW ≥ ${Math.round(1e4 / x * 100 / 1e6)} MHz`), 'GBW for 0.1 % to 10 kHz');
    });

    section('1-16 #25/#26/#41 application table', () => {
        const video = strip(/<td><strong>Video distribution<\/strong><\/td>([\s\S]*?)<\/tr>/.exec(src)[1]);
        absent(video, /HD-SDI|1000 V\/µs/);
        present(video, new RegExp(`≈ ${Math.round(2 * Math.PI * 6e6 * 1 / 1e6)} V/µs`), 'video slew rate');
        present(video, new RegExp(`about ${Math.round(6 / Math.sqrt(10 ** 0.01 - 1) / 10) * 10} MHz`), 'video bandwidth for 0.1 dB');
        const pd = strip(/<td><strong>Photodiode TIA<\/strong><\/td>([\s\S]*?)<\/tr>/.exec(src)[1]);
        absent(pd, /C ?load/);
        present(pd, /inverting input/);
        absent(src, /Stable with capacitive load → Check datasheet phase margin/);
        const sar = strip(/<td><strong>SAR ADC driver<\/strong><\/td>([\s\S]*?)<\/tr>/.exec(src)[1]);
        absent(sar, /0\.01%|50(?:\s|&nbsp;)?mA/);
        present(sar, new RegExp(`${(100 / 65536).toFixed(4)}% at 16 bits`));
        absent(src, /I<sub>out<\/sub> &gt; 20(?:\s|&nbsp;)?mA<\/strong> recommended/);
    });

    section('1-16 #27 package sizes', () => {
        absent(src, /<th>Footprint<\/th>/);
        present(src, /<th>Body size<\/th>/);
        // TI LM358 SLOS068AB, sizes including pins: SOIC-8 4.9 × 6 mm, VSSOP-8 3 × 4.9 mm.
        present(text, /SOIC-8 4\.9 × 6 mm/);
        present(text, /VSSOP-8 3 × 4\.9 mm/);
    });

    section('1-16 #43/#45/#50 sourcing and named parts', () => {
        absent(src, /any of them work/);
        absent(src, /OP07-class\): V<sub>OS<\/sub>=30(?:\s|&nbsp;)?µV/);
        present(text, /OP07C \(TI, typical\): VOS=60(?:\s|&nbsp;)?µV, drift=0\.5(?:\s|&nbsp;)?µV\/°C/);
        absent(src, /\(e\.g\. OP07, chopper\)/);
        present(text, /LM358B, TL072H, LM324B/);
        present(text, /newer version/);
    });

    section('1-16 slider: C_F and GBW against TIA phase margin', () => {
        const cf = rangeOf(src, 'tia-cf'), gbw = rangeOf(src, 'tia-gbw');
        assert.deepEqual([cf.min, cf.value, cf.max], [0.2, 0.5, 3]);
        assert.deepEqual([gbw.min, gbw.value, gbw.max], [1, 10, 100]);
        const page = render(file(16));
        const check = (c, g) => {
            const m = tia(g * 1e6, 1e6, 50e-12, c * 1e-12), out = shown(page, 'tia-readout');
            assert.equal(shown(page, 'tia-cf-val'), `${c.toFixed(2)} pF`);
            assert.equal(shown(page, 'tia-gbw-val'), `${g} MHz`);
            close(after(out, /phase margin/, 'PM'), m.pm, 0.6, `PM at ${c} pF, ${g} MHz`);
            close(after(out, /fp =/, 'fp') * 1e3, m.fp, m.fp * 0.01, `fp at ${c} pF`);
            if (m.peakDb > 0.05) close(after(out, /peaking/, 'peak'), m.peakDb, 0.15, `peaking at ${c} pF, ${g} MHz`);
            present(String(page.document.getElementById('tia-figure').innerHTML), /<svg/, 'figure drawn');
            if (m.pm < 45) present(out, /rings/, `warning below 45° at ${c} pF, ${g} MHz`);
        };
        for (const c of [cf.min, cf.value, cf.max]) { slide(page, 'tia-gbw', gbw.value); slide(page, 'tia-cf', c); check(c, gbw.value); }
        for (const g of [gbw.min, gbw.max]) { slide(page, 'tia-cf', cf.value); slide(page, 'tia-gbw', g); check(cf.value, g); }
        // Quiz: with 10 MHz, the C_F that gives 45°.
        let lo = 0.2e-12, hi = 3e-12;
        for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (tia(10e6, 1e6, 50e-12, m).pm < 45) lo = m; else hi = m; }
        const ex = find(exercises(src), /C_F slider|slider/, 'slider quiz');
        close(ex.answer, lo * 1e12, ex.tolerance, 'quiz: C_F for 45°');
    });
}

// ---------------------------------------------------------------------------
// 1-17. Interview problems.
{
    const src = source(17);
    const text = strip(src);

    section('1-17 #7 input diodes and phase reversal', () => {
        absent(src, /Every op-amp has ESD/);
        absent(src, /On many older bipolar parts/);
        // LM358 SLOS068AB: no clamp to V+, 1 mA below V-; LF353-N: phase reversal; OPA340: 10 mA.
        present(text, /1 mA on the LM358/);
        present(text, /10 mA/);
        present(text, /LF353/);
    });

    section('1-17 #8 offset of the two-stage buffer', () => {
        const total = (1 + 100 / 10) * 0.1 + (1 + 4.7 / 47);
        absent(src, /multiplied by 10 and then divided by 10/);
        present(text, new RegExp(`about ${total.toFixed(1)} V ?OS`));
    });

    section('1-17 #9 CMRR with 1 % resistors', () => {
        const worst = (G, t) => {
            let w = Infinity;
            for (let s = 0; s < 16; s++) {
                const e = [0, 1, 2, 3].map(i => (s >> i & 1) ? t : -t);
                const R1 = 1 + e[0], Rf = G * (1 + e[1]), R2 = 1 + e[2], Rg = G * (1 + e[3]);
                const a2 = Rg / (R2 + Rg) * (1 + Rf / R1), a1 = Rf / R1;
                w = Math.min(w, Math.abs(((a1 + a2) / 2) / (a2 - a1)));
            }
            return 20 * Math.log10(w);
        };
        absent(src, /1\/0\.02 = 50/);
        present(text, new RegExp(`${Math.round(worst(1, 0.01))} dB`));
        present(text, new RegExp(`${Math.round(worst(10, 0.01))} dB at G = 10`));
        present(text, new RegExp(`${Math.round(worst(100, 0.01))} dB at G = 100`));
        present(text, /1% gives about 34 dB at unity gain/);
        absent(src, /That is the entire reason\s+instrumentation amplifiers exist/);
    });

    section('1-17 #17 capacitive load', () => {
        absent(src, /tens of ohms typically/);
        present(text, /1\.2 kΩ at 1 MHz/);
        present(text, new RegExp(`${Math.round(1 / (2 * Math.PI * 1200 * 10e-9) / 1e3)} kHz`));
        present(text, /dual feedback/);
    });

    section('1-17 #28-#31, #51-#53 wording', () => {
        absent(src, /bounded by the input bias current/);
        present(text, /common-mode input impedance/);
        present(text, /OPA277/);
        absent(src, /bipolar inputs are quieter and better\s+matched/);
        present(text, /current noise/);
        absent(src, /with \\\(10\^5\\\) of loop gain/);
        present(text, /about 70 instead of 100|about 70/);
        present(text, /real comparator/);
        absent(src, /picodamps/);
        absent(src, /about a third/);
    });
}

if (failures.length) {
    console.error(failures.map(f => 'FAIL ' + f).join('\n'));
    console.error(`${failures.length} failing part(s); ${checks} passed.`);
    process.exit(1);
}
console.log(`PASS - ${checks} parts: lessons 1-13 to 1-17 review callouts, the CFA verdict, the selector over all 162 inputs, and the two slider figures at min, default and max.`);
