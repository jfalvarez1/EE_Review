#!/usr/bin/env node
'use strict';

// Module 1, lessons 1 to 6: the callouts of the hostile accuracy review
// (redditor-module-01-lessons-01-06) that held up when worked again. Every
// expected value below is worked out here from the circuit or read from the
// maker's datasheet, never copied from the page, so a lesson and its test
// cannot be wrong together. Numbers in [brackets] are the callout numbers.
//
// Datasheets read for this file. Typical curves read from the PDF's vector
// paths: TI SBOS079C (OPA2277) Fig. 6-2, TI SBOS377L (OPA211) Fig. 6, Linear
// 3042fb (LT3042) front-page curve. By eye, about 3 dB: TI SNOSBT0L (LM7805)
// Fig. 5. Tables: TI SNVS798Q (LP5907), ADI AD8065 Rev. D, TI SBOS197F
// (OPA657), TI SBOS450C (OPA1612), TI SBOS351E (OPA333), TI SLOS080W (TL072),
// TI SNOSC51D (LMC660), TI SNOSC25D (LM741), TI SLOS068AB (LM358B).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createLessonContext, extractScripts } = require('./validate-schematics');

const ROOT = path.dirname(__dirname);
const rel = n => `lessons/module-01/lesson-${n}.html`;
const read = n => fs.readFileSync(path.join(ROOT, rel(n)), 'utf8');
const close = (got, want, tol, what) =>
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const ENT = { nbsp: ' ', thinsp: ' ', minus: '−', mdash: '—', ndash: '–', times: '×', micro: 'µ', Omega: 'Ω',
    deg: '°', plusmn: '±', asymp: '≈', amp: '&', lt: '<', gt: '>', middot: '·', pi: 'π', le: '≤', ge: '≥',
    rsquo: '’', lsquo: '‘', Delta: 'Δ', beta: 'β', ll: '≪' };
const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/&(\w+);/g, (m, e) => (e in ENT ? ENT[e] : m)).replace(/\s+/g, ' ');
// Text that a script builds from 'a' + 'b' pieces, joined back into one string.
const joined = src => src.replace(/'\s*\+\s*\r?\n\s*'/g, '');
const PREFIX = { a: 1e-18, f: 1e-15, p: 1e-12, n: 1e-9, 'µ': 1e-6, u: 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6, G: 1e9 };
function si(s, unit) {
    const m = new RegExp('(-?[\\d.]+(?:e[-+]?\\d+)?)\\s*([afpnµumkMG]?)' + unit).exec(String(s).replace(/−/g, '-'));
    assert(m, `no value in ${unit} in "${s}"`);
    return parseFloat(m[1]) * PREFIX[m[2]];
}
const num = s => parseFloat(String(s).replace(/−/g, '-'));
const deg = r => r * 180 / Math.PI;
const failed = [];
function check(fn) { try { fn(); } catch (e) { failed.push(e.message.split('\n')[0]); } }
/* Solve f(x) = 0 on a log scale between lo and hi, f(lo) and f(hi) of opposite signs. */
function root(f, lo, hi) {
    for (let i = 0; i < 200; i++) {
        const mid = Math.sqrt(lo * hi);
        if ((f(mid) > 0) === (f(lo) > 0)) lo = mid; else hi = mid;
    }
    return Math.sqrt(lo * hi);
}

/* Run a lesson as the browser would, with each control at its shipped value. */
function load(n) {
    const html = read(n), { context, document } = createLessonContext(html);
    new vm.Script(fs.readFileSync(path.join(ROOT, 'assets/component-models.js'), 'utf8')).runInContext(context);
    const drawn = [], draw = context.ComponentModels.diagram;
    context.ComponentModels.diagram = spec => { const svg = draw(spec); drawn.push({ spec, svg }); return svg; };
    const ranges = {};
    for (const tag of html.match(/<(?:input|select)\b[^>]*>/gi) || []) {
        const id = /\bid="([^"]+)"/.exec(tag);
        if (!id) continue;
        const el = document.getElementById(id[1]);
        ranges[id[1]] = {};
        for (const a of ['value', 'min', 'max']) {
            const m = new RegExp('\\b' + a + '="([^"]+)"').exec(tag);
            if (m) { el.setAttribute(a, m[1]); ranges[id[1]][a] = m[1]; if (a === 'value') el.value = el.defaultValue = m[1]; }
        }
    }
    for (const select of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/gi)) {
        const options = [...select[2].matchAll(/<option\b([^>]*)>/gi)];
        const option = options.find(o => /\bselected\b/.test(o[1])) || options[0];
        const value = option && /\bvalue="([^"]*)"/.exec(option[1]);
        if (value) document.getElementById(select[1]).value = value[1];
    }
    for (const s of extractScripts(html)) new vm.Script(s, { filename: rel(n) }).runInContext(context);
    const el = id => { const e = document.getElementById(id); assert(e, `${rel(n)}: no #${id}`); return e; };
    const text = id => { const e = el(id); return e.textContent || e.innerHTML; };
    const set = (id, value, event = 'input') => {
        const e = el(id);
        e.value = String(value);
        const listeners = e._listeners.get(event) || [];
        assert(listeners.length, `${id} has no ${event} handler`);
        for (const fn of listeners) fn();
    };
    return { html, context, document, drawn, text, set, el, ranges };
}
function polylines(canvas) {
    const out = [];
    let cur = null;
    for (const op of canvas.getContext('2d').operations) {
        if (op === 'beginPath') cur = [];
        const m = /^(?:moveTo|lineTo)\(([-\d.e]+),([-\d.e]+)\)$/.exec(op);
        if (m && cur) cur.push([+m[1], +m[2]]);
        if (op === 'stroke' && cur) { if (cur.length > 1) out.push(cur); cur = null; }
    }
    return out;
}
const exercise = (html, id) => { const m = new RegExp(`id: '${id}'[\\s\\S]*?\\n\\s*\\}`).exec(html); assert(m, `no exercise ${id}`); return joined(m[0]); };

// ================================================================ lesson 1-1
const l1 = read('01');
check(() => {
    // [22] Matching halves the signal (6 dB) and puts Rs || Rs = Rs/2 across the
    // input, whose thermal noise is 1/sqrt(2) of the open-circuit source's.
    const sourceLoss = -20 * Math.log10(0.5 / Math.SQRT1_2), ampLoss = -20 * Math.log10(0.5);
    const p = plain(l1);
    assert.doesNotMatch(p, /discarding 6 dB of signal-to-noise/, '1-1 [22]: 6 dB of SNR is only the amplifier-noise case');
    const m = /(\d) dB of signal-to-noise ratio when the source[^.]*?(\d) dB when the amplifier/.exec(p);
    assert(m, '1-1 [22]: say which noise gives 3 dB and which 6 dB');
    close(+m[1], sourceLoss, 0.05, '1-1 [22]: SNR lost when source noise dominates');
    close(+m[2], ampLoss, 0.05, '1-1 [22]: SNR lost when amplifier voltage noise dominates');
});
check(() => {
    // [35] The table's first two columns are "Part" and "Input stage".
    const p = plain(l1);
    assert.doesNotMatch(p, /multiplies the first column/, '1-1 [35]: the first column is the part name');
    assert.match(p, /multiplies the[^.]*Between the inputs[^.]*Each input to ground/, '1-1 [35]: name the columns');
});

// ================================================================ lesson 1-2
const l2 = load('02');
check(() => {
    // [21] Follower with one pole: |V+ - V-| / |Vin| = x / sqrt(1 + x^2), x = f / BW.
    const m = /well below the closed-loop bandwidth[^.]*?one tenth of it[^.]*?differ by (\d+) ?%/.exec(plain(l2.html));
    assert(m, '1-2 [21]: the golden rules need f well below the closed-loop bandwidth, with a number');
    close(+m[1], 100 * 0.1 / Math.hypot(1, 0.1), 0.6, '1-2 [21]: input difference at a tenth of the bandwidth');
});
check(() => {
    // [14] Rule I fails when the input protection diodes conduct (TI SBOS450C, OPA1612).
    const insight = /<p>(Rule I \(no current into the inputs\)[\s\S]*?)<\/div>/.exec(l2.html)[1];
    assert.match(insight, /Rule I[^.]*with or without feedback/, '1-2: rule I is the op-amp\'s own');
    assert.match(insight, /diode/, '1-2 [14]: say when rule I fails: diodes across the inputs');
    assert.match(insight, /OPA1612/, '1-2 [14]: name a part with input diodes');
    // [34] The Art of Electronics 3e §4.1.3 numbers them the other way around.
    assert.match(plain(l2.html), /other way around: The Art of Electronics, 3rd ed\., (?:§|&sect;)4\.1\.3/, '1-2 [34]: say the textbook numbers the rules the other way');
});
check(() => {
    // [23] V1 sees (V1 - V+)/R1 with V+ = V2 Rf/(R1 + Rf) (R2 = Rf): R1 only at V2 = 0.
    const R1 = 10e3, Rf = 100e3, zin = (v1, v2) => v1 / ((v1 - v2 * Rf / (R1 + Rf)) / R1);
    close(zin(1, 0), R1, 1e-6, '1-2 [23]: V1 sees R1 with V2 = 0');
    close(zin(1, 1), R1 + Rf, 1e-6, '1-2 [23]: V1 sees R1 + Rf with V2 = V1');
    const row = /<td>Difference<\/td>[\s\S]*?<\/tr>/.exec(l2.html)[0];
    assert(row.includes('V<sub>2</sub> = 0'), '1-2 [23]: R1 at V1 holds only with V2 = 0');
    assert(row.includes('R<sub>1</sub>+R<sub>f</sub> when V<sub>2</sub> = V<sub>1</sub>'), '1-2 [23]: give the common-mode case');
});
check(() => {
    // [19] Output held at the ±12 V rails; then V- = (Vin Rf + Vout R1)/(R1 + Rf).
    const R = l2.ranges;
    for (const vin of [R['vg-vin'].min, R['vg-vin'].value, R['vg-vin'].max]) for (const lr1 of [R['vg-r1'].min, R['vg-r1'].max]) for (const lrf of [R['vg-rf'].min, R['vg-rf'].max]) {
        l2.set('vg-vin', vin); l2.set('vg-r1', lr1); l2.set('vg-rf', lrf);
        const r1 = 10 ** lr1, rf = 10 ** lrf, ideal = -vin * rf / r1, vout = Math.max(-12, Math.min(12, ideal));
        const vminus = (vin * rf + vout * r1) / (r1 + rf);
        const at = `${vin} V, ${r1} Ω, ${rf} Ω`;
        close(num(l2.text('vg-vout')), vout, 0.0015, `1-2 [19]: output at ${at}`);
        close(num(l2.text('vg-vminus')), Math.abs(ideal) > 12 ? vminus : 0, 0.0015, `1-2 [19]: minus input at ${at}`);
    }
    l2.set('vg-vin', 2); l2.set('vg-r1', 3); l2.set('vg-rf', 6);
    close(num(l2.text('vg-vminus')), 1.986, 0.001, '1-2 [19]: the reviewer\'s case, 2 V, 1 kΩ, 1 MΩ');
    assert.doesNotMatch(l2.text('vg-note'), /for every setting on these sliders/, '1-2 [19]: the note contradicts itself');
    const b = /<li data-k="b">([\s\S]*?)<\/li>/.exec(l2.html)[1];
    assert.match(b, /rail/, '1-2 [19]: the checkpoint answer holds only while the output is off the rails');
});

// ================================================================ lesson 1-3
const l3 = load('03'), l3src = joined(l3.html);
check(() => {
    // [17] H = -sRC/(1 + sRsC): above 1/(2πRsC) the gain levels off at R/Rs; Cf makes it fall.
    const row = /<td>HF noise amplification<\/td>[\s\S]*?<\/tr>/.exec(l3.html)[0];
    assert.doesNotMatch(row, /Rolls off/, '1-3 [17]: Rs stops the rise, it does not roll off');
    assert(row.includes('R/R<sub>s</sub>'), '1-3 [17]: the gain levels off at R/Rs');
    assert.match(/<td>Oscillation<\/td>[\s\S]*?<\/tr>/.exec(l3.html)[0], /fall/, '1-3 [17]: Cf makes the gain fall');
});
check(() => {
    // [29] Square in, triangle out: pk-pk ratio 1/(4fRC). A sine's gain is 1/(2πfRC).
    const R = si(l3.ranges['int-r'].value, ''), C = si(l3.ranges['int-c'].value, '');
    for (const f of [1000, 250]) {
        l3.set('int-freq', f);
        close(num(l3.text('int-ratio')), 1 / (4 * f * R * C), 0.005, `1-3 [29]: triangle/square ratio at ${f} Hz`);
        close(num(l3.text('int-gain')), 1 / (2 * Math.PI * f * R * C), 0.005, `1-3 [29]: sine gain at ${f} Hz`);
    }
    l3.set('int-freq', l3.ranges['int-freq'].value);
    const label = /<div class="k">([^<]*(?:<[^>]+>[^<]*)*?)<\/div>\s*<div class="v mono" id="int-gain">/.exec(l3.html)[1];
    assert.match(label, /[Ss]ine/, '1-3 [29]: the 1/(2πfRC) readout is the sine-wave gain');
});
check(() => {
    // [20] Schmitt trigger trips at ±Vsat R1/R2; f = R2/(4 R1 R C).
    const R = si(l3.ranges['wg-r'].value, ''), C = si(l3.ranges['wg-c'].value, ''), vsat = +l3.ranges['wg-vsat'].value;
    const r = l3.ranges['wg-ratio'];
    assert(r, '1-3 [20]: no R1/R2 slider');
    for (const k of [r.min, r.value, r.max].map(Number)) {
        l3.set('wg-ratio', k);
        close(si(l3.text('wg-freq'), 'Hz'), 1 / (4 * k * R * C), 1 / (4 * k * R * C) * 0.002, `1-3 [20]: frequency at R1/R2 = ${k}`);
        close(num(l3.text('wg-tri-amp').replace('±', '')), vsat * k, 0.05, `1-3 [20]: triangle amplitude at R1/R2 = ${k}`);
    }
    assert(+r.max < 1, '1-3 [20]: R1 = R2 needs the integrator to reach its own rail');
    const formula = /<div class="k">Formula<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/.exec(l3.html)[1];
    assert.match(formula, /V<sub>sat<\/sub>\s*&times;\s*R<sub>1<\/sub>\/R<sub>2<\/sub>/, '1-3 [20]: amplitude = Vsat R1/R2');
    assert.match(plain(l3.html), /R1? ?[^.]*from the triangle output to the comparator's \+ input/i, '1-3 [20]: say where R1 and R2 go');
});
check(() => {
    // [12] The offset arrives with R_F_DC C_INT = 1 MΩ × 100 nF = 0.1 s.
    const p = plain(l3src), tau = 1e6 * 100e-9;
    // Circuit Toy starts from the operating point: VIN1 = −1 V and a DC gain of −100 ask for 100 V, so the output starts at its limit.
    const lab = /transient run of (\d+) ms/.exec(p), end = /read the end of the (\d+) ms run/.exec(p.slice(p.search(/inject an offset/i)));
    assert(lab, '1-3 [12]: say how long to run'); assert(end, '1-3 [12]: say when to read the offset');
    assert.strictEqual(end[1], lab[1], '1-3 [12]: one run length');
    assert(+lab[1] * 1e-3 >= 5.9 * tau, '1-3 [12]: the start value must have died away');
    assert(p.includes('At the start VIN1 is at −1 V, and the DC gain is −100. So V(int_out) begins at the upper limit of the op-amp, near 15 V.'), '1-3 [12]: say where the output starts');
    assert(/RF_DC then brings it back to zero with a time constant of ([\d.]+) s\./.test(p) && Math.abs(RegExp.$1 - tau) < 1e-9, '1-3 [12]: time constant');
});
check(() => {
    // [28] 1/(2πRC) is the unity-gain frequency; "corner" is 1/(2π Rf C).
    assert.doesNotMatch(l3.html, /corner frequency where gain = 1/, '1-3 [28]: gain = 1 is not a corner');
    assert.doesNotMatch(l3.html, /Calculate corner frequency: fc = 1\/\(2πRC\)/, '1-3 [28]: checklist');
    const ex = exercise(l3.html, 'B1-4-L4a');
    assert.match(ex, /unity-gain frequency/, '1-3 [28]: Level 4 asks for the unity-gain frequency');
    const corner = /corner[^=']*= (\d+) Hz/.exec(plain(ex));
    assert(corner, '1-3 [28]: Level 4 must give the corner that Rf makes');
    close(+corner[1], 1 / (2 * Math.PI * 500e3 * 1 / (2 * Math.PI * 1e3 * 10e3)), 0.5, '1-3 [28]: corner of 500 kΩ and 15.9 nF');
});
check(() => {
    // [37] Differentiator loop gain T = (GBW/jf) (1 + jf/fs)/(1 + jf/f1), f1 = 1/(2π(R+Rs)C),
    // fs = 1/(2πRsC). R = 10 kΩ, C = 100 nF, GBW = 1 MHz, as the figure states.
    const R = 10e3, C = 100e-9, GBW = 1e6, r = l3.ranges['diff-rs'];
    assert(r, '1-3 [37]: no Rs slider for the loop-gain figure');
    for (const rs of [r.min, r.value, '100', r.max].map(Number)) {
        l3.set('diff-rs', rs);
        const f1 = 1 / (2 * Math.PI * (R + rs) * C), fs = rs ? 1 / (2 * Math.PI * rs * C) : Infinity;
        const mag = f => GBW / f * Math.hypot(1, f / fs) / Math.hypot(1, f / f1);
        const fc = root(f => mag(f) - 1, 10, 1e8), pm = 90 - deg(Math.atan(fc / f1)) + deg(Math.atan(fc / fs));
        const svg = l3.el('diff-loop').innerHTML, t = svg.replace(/<[^>]+>/g, ' ');
        assert(/<svg/.test(svg), '1-3 [37]: no loop-gain figure');
        const got = /crosses 1 at ([\d.]+) kHz/.exec(t), m = /phase margin ([\d.]+)°/.exec(t);
        assert(got && m, `1-3 [37]: the figure must give the crossing and the phase margin (Rs = ${rs} Ω)`);
        close(+got[1], fc / 1e3, Math.max(0.05, fc / 1e3 * 0.01), `1-3 [37]: crossing with Rs = ${rs} Ω`);
        close(+m[1], pm, 0.6, `1-3 [37]: phase margin with Rs = ${rs} Ω`);
    }
    l3.set('diff-rs', r.value);
    const q = exercise(l3.html, 'B1-4-L3c');
    close(+/expected: ([\d.]+)/.exec(q)[1], Math.sqrt(GBW / (2 * Math.PI * R * C)) / 1e3, 0.1, '1-3 [37]: quiz, loop-gain crossing');
});

// ================================================================ lesson 1-4
const l4 = load('04');
// Two-pole op-amp: A = A0 / ((1 + jf/fp1)(1 + jf/fp2)), fp1 = GBW/A0, fp2 = k GBW.
function twoPole(ng, gbw, a0, k) {
    const fp1 = gbw / a0, fp2 = k * gbw;
    const A = f => { const a = f / fp1, b = f / fp2, d = (1 + a * a) * (1 + b * b); return [a0 * (1 - a * b) / d, -a0 * (a + b) / d]; };
    const cl = f => { const [re, im] = A(f); return Math.hypot(re, im) / Math.hypot(1 + re / ng, im / ng); };
    const fc = root(f => Math.hypot(...A(f)) / ng - 1, fp1, 1e12);
    const pm = 180 - deg(Math.atan(fc / fp1)) - deg(Math.atan(fc / fp2));
    const g0 = cl(1e-3);
    let f = 1;
    while (cl(f) >= g0 / Math.SQRT2) f *= 1.01;
    const f3 = root(x => cl(x) - g0 / Math.SQRT2, f / 1.01, f);
    return { pm, f3 };
}
check(() => {
    // [9] With a second pole the phase margin depends on the noise gain.
    const r = l4.ranges['bw-p2'];
    assert(r, '1-4 [9]: no second-pole slider');
    const gbw = 1e6 * l4.ranges['bw-gbw'].value, a0 = 10 ** (l4.ranges['bw-aol'].value / 20);
    for (const ng of [1, +l4.ranges['bw-gain'].value, 100]) for (const k of [r.min, r.value, r.max].map(Number)) {
        l4.set('bw-gain', ng); l4.set('bw-p2', k);
        const want = twoPole(ng, gbw, a0, k);
        close(num(l4.text('bw-pm')), want.pm, 0.6, `1-4 [9]: phase margin at noise gain ${ng}, pole at ${k} × GBW`);
        close(si(l4.text('bw-bw3db'), 'Hz'), want.f3, want.f3 * 0.02, `1-4 [9]: −3 dB bandwidth at noise gain ${ng}, pole at ${k} × GBW`);
        // The note may say GBW/NG holds only where the −3 dB point is within 15 % of it.
        if (/holds/.test(l4.text('bw-note'))) assert(Math.abs(want.f3 / (gbw / ng) - 1) <= 0.15,
            `1-4 [9]: the note says GBW/NG holds at noise gain ${ng}, pole at ${k} × GBW, where the −3 dB point is ${(want.f3 / (gbw / ng)).toFixed(2)} × GBW/NG`);
    }
    l4.set('bw-gain', 1); l4.set('bw-p2', 1);
    close(num(l4.text('bw-pm')), 52, 1, '1-4 [9]: a follower with the second pole at GBW has about 52°');
    l4.set('bw-p2', r.value); l4.set('bw-gain', l4.ranges['bw-gain'].value);
});
check(() => {
    // [4] The divisor is the noise gain, 1 + Rf/R1, for both configurations (Sedra/Smith 7e Eq. 2.53).
    const top = l4.html.slice(0, l4.html.indexOf('Interactive: Bandwidth'));
    assert(!top.includes('BW = GBW / A<sub>CL</sub>'), '1-4 [4]: BW = GBW / A_CL divides by the signal gain');
    assert.match(top, /BW = GBW \/ noise gain/, '1-4 [4]: BW = GBW / noise gain');
    assert.match(plain(top), /Holds when[\s\S]*Breaks when/, '1-4 [4]: say when it holds and when it breaks');
    assert.match(plain(top), /OPA657[^.;]*\+7/, '1-4 [4]: the OPA657 is stable only from a gain of +7 (SBOS197F)');
    assert.match(plain(top), /OPA1612: 80 MHz at G = 100, 40 MHz at G = 1/, '1-4 [4]: OPA1612 GBW depends on gain (SBOS450C)');
    assert.match(/<label for="bw-gain">([\s\S]*?)<\/label>/.exec(l4.html)[1], /[Nn]oise gain/, '1-4 [4]: the slider sets the noise gain');
    for (const ng of [2, 10]) { l4.set('bw-gain', ng); close(num(l4.text('bw-inv')), -(ng - 1), 1e-9, `1-4 [4]: inverting gain at noise gain ${ng}`); }
    l4.set('bw-gain', l4.ranges['bw-gain'].value);
    assert(!/BW = GBW ?\/ ?Gain/.test(l4.html), '1-4 [4]: hint and checklist divide by the signal gain');
    assert.doesNotMatch(exercise(l4.html, 'B1-2-4'), /product is constant/, '1-4 [4]: not constant for every part');
    close(+/expected: ([\d.]+)/.exec(exercise(l4.html, 'B1-2-7'))[1], 1e6 / (1 + 1) / 1e3, 0.5, '1-4 [4]: quiz, inverting gain −1 on 1 MHz');
});
check(() => {
    // [5] AD8065 Rev. D: crossover 65 MHz; 145 MHz is the G = +1 bandwidth; 50 MHz at G = +2.
    const row = /<td>AD8065<\/td>[\s\S]*?<\/tr>/.exec(l4.html)[0];
    assert.match(row, /<td class="mono">65 MHz/, '1-4 [5]: AD8065 GBW is its 65 MHz crossover');
    assert.match(plain(row), /follower[^)]*145 MHz[^)]*50 MHz at G = \+2/, '1-4 [5]: name 145 MHz as the follower bandwidth');
    assert.match(plain(/<td>OPA657<\/td>[\s\S]*?<\/tr>/.exec(l4.html)[0]), /\+7/, '1-4 [4]: OPA657 minimum gain');
});
check(() => {
    // [8] A step stays linear (exponential) while it is below SR / (2π f3dB).
    const ex = plain(exercise(l4.html, 'B1-2-6'));
    assert.doesNotMatch(ex, /always encounter slew limiting/, '1-4 [8]: small steps never slew');
    const lim = /([\d.]+) V, so the edge/.exec(ex);
    assert(lim, '1-4 [8]: give the linear limit of the step');
    close(+lim[1], 0.5e6 / (2 * Math.PI * 1e6 / 5), 0.005, '1-4 [8]: LM741 at gain 5, linear step limit');
    l4.set('sr-wave', 'square', 'change');
    l4.set('sr-vpk', 0.5); l4.set('sr-freq', 1); l4.set('sr-rate', Math.log10(50));
    assert.notStrictEqual(l4.text('sr-status'), 'SLEW LIMITED', '1-4 [8]: a 1 V step that ramps in 0.02 µs of 500 µs');
    l4.set('sr-vpk', 5); l4.set('sr-freq', 50); l4.set('sr-rate', 0);
    assert.strictEqual(l4.text('sr-status'), 'SLEW LIMITED', '1-4 [8]: a 10 V step that ramps for the whole half-period');
    assert.match(l4.text('sr-margin'), /exponential/, '1-4 [8]: say what the slope-only model leaves out');
    l4.set('sr-wave', 'sine', 'change');
});
check(() => {
    // [16] Sedra/Smith 7e §13.3.5: SR = 4 VT ωt for the 741's input stage.
    const warn = /Trade-off:<\/strong>([\s\S]*?)<\/div>/.exec(l4.html)[1];
    assert.doesNotMatch(warn, /higher bias currents/, '1-4 [16]: more tail current alone does not raise SR at a given GBW');
    assert.match(warn, /4V<sub>T<\/sub>/, '1-4 [16]: SR = 4 VT ωt');
    const per = /([\d.]+)&nbsp;V\/&micro;s per MHz/.exec(warn);
    assert(per, '1-4 [16]: give SR per MHz of GBW');
    close(+per[1], 4 * 0.02585 * 2 * Math.PI, 0.02, '1-4 [16]: 4 VT 2π, V/µs per MHz');
});
check(() => {
    // [25] [26] [27] [33] [36] Selection guide and table.
    const guide = plain(/Selection Guide:<\/strong>([\s\S]*?)<\/ul>/.exec(l4.html)[1]);
    assert.match(guide, /LM358 \(0\.35 mA per amplifier\)/, '1-4: LM358 current stays');
    assert.match(guide, /OPA333[^.]*17 µA/, '1-4 [25]: a battery part draws microamps (SBOS351E)');
    assert.match(guide, /TL072[^.]*37 nV/, '1-4 [26]: TL072 noise is 37 nV/√Hz (SLOS080W)');
    assert.doesNotMatch(guide, /OPA series/, '1-4 [33]: OPA is a prefix, not an input type');
    assert.match(guide, /OPA1612[^.]*bipolar/, '1-4 [33]: the OPA1612 is bipolar');
    assert.match(plain(/<td>LM741[^<]*<\/td>[\s\S]*?<\/tr>/.exec(l4.html)[0]), /±10 V/, '1-4 [27]: LM741 needs ±10 V');
    assert.match(l4.html, /row 2\./, '1-4 [36]: the GBW comes from row 2');
});

// ================================================================ lesson 1-5
const l5 = load('05');
const spec = t => { const m = new RegExp(t + ':\\s*\\{ vos: ([\\d.e-]+),\\s*ib: ([\\d.e-]+),\\s*ios: ([\\d.e-]+),\\s*drift: ([\\d.e-]+)').exec(l5.html); assert(m, `1-5: no ${t} model`); return m.slice(1).map(Number); };
check(() => {
    // [7] OPA333 (SBOS351E) maxima: Vos 10 µV, drift 0.05 µV/°C, IB 200 pA, IOS 400 pA.
    const [vos, ib, ios, drift] = spec('chopper');
    assert.deepStrictEqual([vos, ib, ios, drift], [10e-6, 200e-12, 400e-12, 0.05e-6], '1-5 [7]: chopper = OPA333 maxima');
    assert.match(plain(l5.html), /R comp[^.]*helps only when I os ≪ I b/, '1-5 [7]: say when Rcomp helps');
    assert.match(plain(l5.html), /OPA2277[^.]*I os ≈ I b/, '1-5 [7]: bias-cancelled bipolar inputs gain nothing');
});
check(() => {
    // [13] A guaranteed limit adds magnitudes; RSS is the likely spread.
    for (const type of ['bjt', 'chopper']) {
        l5.set('dc-type', type, 'change'); l5.set('dc-temp', 85);
        const eVos = si(l5.text('dc-err-vos'), 'V'), eIb = si(l5.text('dc-err-ib'), 'V');
        close(si(l5.text('dc-err-sum'), 'V'), eVos + eIb, (eVos + eIb) * 0.002, `1-5 [13]: worst-case sum, ${type}`);
        close(si(l5.text('dc-err-total'), 'V'), Math.hypot(eVos, eIb), Math.hypot(eVos, eIb) * 0.002, `1-5 [13]: RSS, ${type}`);
    }
    l5.set('dc-type', 'bjt', 'change'); l5.set('dc-temp', 25);
    assert.match(plain(exercise(l5.html, 'B1-3-L4a')), /100 ?mV/, '1-5 [13]: a guaranteed limit needs the sum, 100 mV');
});
check(() => {
    // [18] 1 pA halving every 10 °C down to -40 °C is 11 fA.
    l5.set('dc-type', 'cmos', 'change'); l5.set('dc-temp', -40);
    assert.doesNotMatch(l5.text('dc-ib') + l5.text('dc-ios'), /e-/, '1-5 [18]: no exponent notation');
    close(si(l5.text('dc-ib'), 'A'), 1e-12 * 2 ** -6.5, 1e-16, '1-5 [18]: Ib at −40 °C in fA');
    l5.set('dc-type', 'bjt', 'change'); l5.set('dc-temp', 25);
});
check(() => {
    // [6] Plot data against the datasheets.
    const row = name => { const m = new RegExp(`name: '[^']*${name}[^']*', vos25: ([\\d.e-]+), drift: ([\\d.e-]+)`).exec(l5.html); assert(m, `1-5 [6]: no ${name} trace`); return m.slice(1).map(Number); };
    assert.deepStrictEqual(row('TL072C'), [3e-3, 18e-6], '1-5 [6]: TL07xC 3 mV typ, ±18 µV/°C typ (SLOS080W)');
    assert.deepStrictEqual(row('LMC660'), [1e-3, 1.3e-6], '1-5 [6]: LMC660 1 mV, 1.3 µV/°C typ (SNOSC51D)');
    assert.deepStrictEqual(row('OPA333'), [2e-6, 0.02e-6], '1-5 [6]: OPA333 2 µV, 0.02 µV/°C typ (SBOS351E)');
    assert.deepStrictEqual(row('LM741A'), [0.8e-3, 15e-6], '1-5 [6]: LM741A 0.8 mV typ, 15 µV/°C max (SNOSC25D)');
    const m = /chopper stays between ([\d.]+) and ([\d.]+)/.exec(plain(l5.html));
    assert(m, '1-5 [6]: chopper range in the caption');
    close(+m[1], (2 - 0.02 * 65) , 0.05, '1-5 [6]: chopper at −40 °C, µV');
    close(+m[2], (2 + 0.02 * 100), 0.05, '1-5 [6]: chopper at 125 °C, µV');
});
check(() => {
    // [15] Total noise of OPA1612 (1.1 nV, 1.7 pA) against OPA2134 (8 nV, FET) with the
    // source's own 4kTR: they cross near 4.7 kΩ, so 1 kΩ and 10 kΩ are on either side.
    const kT4 = 4 * 1.380649e-23 * 300, tot = (en, inn, r) => Math.sqrt(en * en + (inn * r) ** 2 + kT4 * r);
    const cross = root(r => tot(1.1e-9, 1.7e-12, r) - tot(8e-9, 0, r), 10, 1e6);
    const p = plain(l5.html);
    const lo = /Low noise, source below about (\d+) kΩ/.exec(p), hi = /Low noise, source above about (\d+) kΩ/.exec(p);
    assert(lo && hi, '1-5 [15]: split the low-noise row by source resistance');
    assert(+lo[1] * 1e3 < cross && cross < +hi[1] * 1e3, `1-5 [15]: the crossing, ${(cross / 1e3).toFixed(1)} kΩ, lies between the rows`);
    // [25] Micropower: OPA333 17 µA from 1.8 V; the LMC660 draws 400 µA per amplifier.
    assert.doesNotMatch(p, /LMC660, OPA344, TLV2372/, '1-5 [25]: the LMC660 is not a battery part');
    assert.match(p, /Low power \/ battery[^|]*?CMOS OPA333/, '1-5 [25]: OPA333 for a battery');
});
check(() => {
    // [24] Bipolar bias current stays roughly constant (AoE 3e §4.5.6). [32] Type rows.
    const p = plain(l5.html);
    assert.doesNotMatch(p, /All DC errors worsen with temperature/, '1-5 [24]');
    assert.match(p, /bipolar input's bias current stays roughly constant/i, '1-5 [24]');
    assert.match(p, /BJT input, general purpose/, '1-5 [32]: split general-purpose bipolar');
    assert.match(p, /BJT input, precision \(OPA2277\)/, '1-5 [32]: precision bipolar row');
    assert.match(p, /2 fA to 10 pA/, '1-5 [32]: CMOS Ib runs from 2 fA (LMC660) to 10 pA (OPA1656)');
});
check(() => {
    // [38] An input needs a DC path for its bias current (AoE 3e §4.3.1B).
    const pics = l5.drawn.filter(d => /coupled/i.test(d.spec.title || ''));
    assert.strictEqual(pics.length, 2, `1-5 [38]: two AC-coupled follower drawings, found ${pics.length}`);
    assert(pics.some(d => d.spec.parts.some(p => p.key === 'resistor')) && pics.some(d => !d.spec.parts.some(p => p.key === 'resistor')),
        '1-5 [38]: one without and one with the resistor to ground');
    const q = plain(exercise(l5.html, 'B1-3-L2c'));
    close(+/expected: ([\d.]+)/.exec(q)[1], 10e-9 * 1e6 * 1e3, 0.01, '1-5 [38]: quiz, 10 nA × 1 MΩ in mV');
});

// ================================================================ lesson 1-6
const l6 = load('06');
// Typical PSRR read from the makers' plots (vector paths): OPA2277 SBOS079C Fig. 6-2,
// OPA211 SBOS377L Fig. 6 (+ rail). [f, dB].
const SHEET = {
    'OPA2277 (V+)': [[1e3, 112.0], [1e5, 33.4], [5e5, 4.2]],
    'OPA2277 (V−)': [[1e3, 70.5], [1e5, 29.5], [5e5, 15.6]],
    'OPA211 (V+)': [[1e3, 93.4], [1e5, 53.9], [5e5, 39.8]]
};
check(() => {
    // [11] The drawn curves are the named parts. x = 70 + 460/6 log10(f), y = 280 - 260/140 dB.
    const canvas = l6.el('psrr-freq-canvas'), ops = canvas.getContext('2d').operations;
    const lines = polylines(canvas).filter(p => p.length > 8);
    assert.strictEqual(lines.length, 3, `1-6 [11]: ${lines.length} curves, expected 3`);
    const f = x => 10 ** ((x - 70) / (460 / 6)), dB = y => (280 - y) * 140 / 260;
    const at = (line, fq) => {
        for (let i = 1; i < line.length; i++) {
            const [a, b] = [line[i - 1], line[i]];
            if (f(a[0]) <= fq * 1.0001 && fq <= f(b[0]) * 1.0001) return dB(a[1] + (b[1] - a[1]) * (Math.log10(fq) - Math.log10(f(a[0]))) / (Math.log10(f(b[0])) - Math.log10(f(a[0]))));
        }
        return NaN;
    };
    for (const [name, pts] of Object.entries(SHEET)) {
        const i = ops.findIndex(o => o.startsWith('fillText(' + name));
        assert(i >= 0, `1-6 [11]: no label "${name}"`);
        const matches = lines.filter(l => pts.every(([fq, d]) => Math.abs(at(l, fq) - d) <= 1.5));
        assert.strictEqual(matches.length, 1, `1-6 [11]: no curve matches ${name} at 1 kHz, 100 kHz and 500 kHz`);
    }
    assert.doesNotMatch(plain(l6.html), /keeps only 40–60 dB of its 100 dB/, '1-6 [11]: caption describes no real part');
});
check(() => {
    // [2] Table row and the sentence built on it.
    const row = plain(/<td>OPA2277<\/td>[\s\S]*?<\/tr>/.exec(l6.html)[0]);
    const m = /≈(\d+) \/ ≈(\d+) dB ≈(\d+) \/ ≈(\d+) dB/.exec(row);
    assert(m, '1-6 [2]: OPA2277 row');
    [112.0, 70.5, 33.4, 29.5].forEach((v, i) => close(+m[i + 1], v, 1.5, `1-6 [2]: OPA2277 cell ${i + 1}`));
    const apart = /OPA2277's rails are about (\d+) dB apart at 1 kHz/.exec(plain(l6.html));
    assert(apart, '1-6 [2]: rails sentence');
    close(+apart[1], 112.0 - 70.5, 2, '1-6 [2]: rails apart at 1 kHz');
});
check(() => {
    // [1] [3] Regulator rows: LT3042 3042fb; LM7805 SNOSBT0L Fig. 5 (by eye); LP5907 SNVS798Q.
    const cells = name => [.../<tr>\s*<td>([^<]*)<\/td>([\s\S]*?)<\/tr>/g[Symbol.matchAll](l6.html)].find(r => r[1].startsWith(name))[2].match(/<td>([\s\S]*?)<\/td>/g).map(plain);
    const lt = cells('LT3042'), lm = cells('LM7805'), lp = cells('LP5907');
    close(num(lt[0].replace('≈', '')), 107.9, 1.5, '1-6 [1]: LT3042 at 1 kHz (curve)');
    close(num(lt[1]), 78, 0.5, '1-6 [1]: LT3042 at 100 kHz (table)');
    close(num(lm[0].replace('≈', '')), 75, 3, '1-6 [3]: LM7805 at 1 kHz');
    close(num(lm[1].replace('≈', '')), 49, 3, '1-6 [3]: LM7805 at 100 kHz');
    close(num(lp[1]), 60, 0.5, '1-6 [3]: LP5907 at 100 kHz');
    assert.match(lp[2], /250 mA/, '1-6 [3]: LP5907 noise is 6.5 µV at 250 mA');
    assert.match(plain(l6.html), /79 dB[^.]*1 MHz/, '1-6 [1]: the LT3042 keeps 79 dB at 1 MHz');
    assert.match(plain(l6.html), /TPS7A20/, '1-6 [3]: TI points LP5907 users to the TPS7A20');
    // ADM7154 Rev. C, Table 1, p. 3 (from Astra's table, not re-opened; the reviewer's preview of
    // Rev. B agrees): 90 dB typ from 200 Hz to 200 kHz at 400 mA; 1.6 µV rms, 10 Hz-100 kHz, 10 mA.
    const adm = cells('ADM7154');
    close(num(adm[0]), 90, 0.5, '1-6 [3]: ADM7154 at 1 kHz'); close(num(adm[1]), 90, 0.5, '1-6 [3]: ADM7154 at 100 kHz');
    close(num(adm[2]), 1.6, 0.05, '1-6 [3]: ADM7154 noise');
    assert.match(plain(l6.html), /ADM7154 at 400 mA/, '1-6 [3]: state the ADM7154 test condition');
});
check(() => {
    // [11] Worked example: 20 mV at 500 kHz through 70 dB of filter, target 1 µV.
    const p = plain(/Practical Example: Precision ADC Reference([\s\S]*?)<\/div>\s*<div class="card">/.exec(l6.html)[1]);
    const out = dB => 20e-3 / 10 ** ((dB + 70) / 20);
    const g = /OPA211 \(V\+\): ≈(\d+) ?dB\. OPA2277 \(V\+\): ≈(\d+) ?dB/.exec(p);
    assert(g, '1-6 [11]: read both parts\' curves at 500 kHz');
    close(+g[1], 39.8, 1.5, '1-6 [11]: OPA211 at 500 kHz'); close(+g[2], 4.2, 1.5, '1-6 [11]: OPA2277 at 500 kHz');
    const r = /≈ ?(\d+) ?nV[\s\S]*?≈ ?([\d.]+) ?µV/.exec(p);
    assert(r, '1-6 [11]: give both results');
    close(+r[1] * 1e-9, out(+g[1]), 2e-9, '1-6 [11]: OPA211 result'); close(+r[2] * 1e-6, out(+g[2]), 0.1e-6, '1-6 [11]: OPA2277 result');
    assert(out(+g[2]) > 1e-6 && /fails/.test(p), '1-6 [11]: say the OPA2277 misses the target');
    assert.match(joined(l6.html), /needed 46&nbsp;dB/, '1-6 [11]: SimCheck uses the new shortfall');
});
check(() => {
    // [10] [30] Noise gain at f against the follower of a data sheet: NG * sqrt(1 + (f / GBW)^2) / sqrt(1 + (f NG / GBW)^2). It falls toward 1.
    assert.match(/<label for="psrr-ol">([\s\S]*?)<\/label>/.exec(l6.html)[1], /ripple frequency/, '1-6 [30]: not "open-loop"');
    assert.doesNotMatch(l6.html, /on one rail\. It is referred/, '1-6 [30]: the table figure moves both rails');
    const put = (id, v) => { l6.el(id).value = String(v); };
    put('psrr-ol', 40); put('noise-gain', 100); put('supply-ripple', 20); put('psrr-f', 500); put('psrr-gbw', 1);
    l6.context.calcPsrr();
    const mult = 100 * Math.hypot(1, 500e3 / 1e6) / Math.hypot(1, 500e3 * 100 / 1e6);
    close(si(plain(l6.text('psrr-result')).split('Output ripple')[1], 'V'), 20e-3 / 100 * mult, 1e-6, '1-6 [10]: output ripple, NG 100 at 500 kHz on 1 MHz');
    put('noise-gain', 10); put('psrr-f', 1); put('psrr-gbw', 10);
    l6.context.calcPsrr();
    close(si(plain(l6.text('psrr-result')).split('Output ripple')[1], 'V'), 20e-3 / 100 * 10 / Math.sqrt(1 + (1e3 * 10 / 10e6) ** 2), 1e-7, '1-6 [10]: inside the bandwidth');
    assert.match(plain(/Closed-Loop PSRR<\/h3>([\s\S]*?)<\/div>\s*<\/div>/.exec(l6.html)[1]), /Holds when/, '1-6 [10]: say where the formula holds');
});
check(() => {
    // [31] The quiz asks what the lesson means.
    assert.doesNotMatch(l6.html, /typically degrade most significantly/, '1-6 [31]');
    assert.doesNotMatch(l6.html, /PSRR follows the op-amp's open-loop gain/, '1-6 [31]: hint');
});

if (failed.length) {
    console.error(failed.map(f => 'FAIL - ' + f).join('\n'));
    process.exit(1);
}
console.log('PASS - redditor review, module 1 lessons 1-6: SNR of matching, golden-rule limits, difference Zin, clamped ' +
    'virtual ground, integrator and wave-generator scope, differentiator loop gain, noise-gain bandwidth and second pole, ' +
    'AD8065 and OPA657, slewing steps, DC-error models and parts, PSRR curves, regulators and the worked example.');
