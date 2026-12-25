#!/usr/bin/env node
'use strict';

// Module 1, lessons 5 to 10: DC errors, PSRR, the datasheet, stability, bias
// current and the output stage. Each check below is a technical error that was
// live in these pages: a sum that did not follow from its own numbers, a model
// that counted one current twice, a datasheet figure, or a circuit drawn with
// the wrong wiring. The expected values are worked out again here from the
// circuit, the page's own inputs or the maker's datasheet, never copied from
// the answer, so a lesson and its test cannot be wrong together.
//
// Datasheets read for this file: TI SNOSC25D (LM741), TI SBOS445C (INA333),
// TI SNOSBT0L (LM340/LM7805), Apex PA10U Rev Y (PA10).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { render, issues } = require('./test-diagram-geometry');
const { faults } = require('./test-grid-figures');
const CM = require('../assets/component-models.js');

const ROOT = path.dirname(__dirname);
const rel = n => `lessons/module-01/lesson-${n}.html`;
const read = n => fs.readFileSync(path.join(ROOT, rel(n)), 'utf8');
const close = (got, want, tol, what) =>
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const ENT = { nbsp: ' ', thinsp: ' ', minus: '−', mdash: '—', ndash: '–', times: '×', micro: 'µ', Omega: 'Ω',
    deg: '°', plusmn: '±', radic: '√', asymp: '≈', amp: '&', lt: '<', gt: '>', middot: '·', pi: 'π', le: '≤', ge: '≥' };
const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/&(\w+);/g, (m, e) => (e in ENT ? ENT[e] : m)).replace(/\s+/g, ' ');
// "5.120mV" -> 5.12e-3, "93 mW" -> 0.093
const PREFIX = { f: 1e-15, p: 1e-12, n: 1e-9, 'µ': 1e-6, u: 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6, G: 1e9 };
function si(s, unit) {
    const m = new RegExp('(-?[\\d.]+(?:e[-+]?\\d+)?)\\s*([fpnµumkMG]?)' + unit).exec(String(s).replace('−', '-'));
    assert(m, `no value in ${unit} in "${s}"`);
    return parseFloat(m[1]) * PREFIX[m[2]];
}
const said = (text, re, what) => { const m = re.exec(text); assert(m, `${what}: the page no longer says ${re}`); return Number(m[1]); };
// Every check runs, so one wrong page does not hide the next.
const failed = [];
function check(fn) {
    try { fn(); } catch (e) { failed.push(e.message.split('\n')[0]); }
}

/* Run a lesson as the browser would, keeping every ComponentModels.diagram()
   it draws, with each control at the value the page ships with. */
function load(n) {
    const html = read(n), { context, document } = createLessonContext(html);
    new vm.Script(fs.readFileSync(path.join(ROOT, 'assets/component-models.js'), 'utf8')).runInContext(context);
    const drawn = [], draw = context.ComponentModels.diagram;
    context.ComponentModels.diagram = spec => { const svg = draw(spec); drawn.push({ spec, svg }); return svg; };
    for (const tag of html.match(/<(?:input|select)\b[^>]*>/gi) || []) {
        const id = /\bid="([^"]+)"/.exec(tag);
        if (!id) continue;
        const el = document.getElementById(id[1]);
        for (const a of ['value', 'min', 'max']) {
            const m = new RegExp('\\b' + a + '="([^"]+)"').exec(tag);
            if (m) { el.setAttribute(a, m[1]); if (a === 'value') el.value = el.defaultValue = m[1]; }
        }
    }
    for (const select of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/gi)) {
        const options = [...select[2].matchAll(/<option\b([^>]*)>/gi)];
        const option = options.find(o => /\bselected\b/.test(o[1])) || options[0];
        const value = option && /\bvalue="([^"]*)"/.exec(option[1]);
        if (value) document.getElementById(select[1]).value = value[1];
    }
    for (const s of extractScripts(html)) new vm.Script(s, { filename: rel(n) }).runInContext(context);
    const text = id => { const el = document.getElementById(id); assert(el, `${rel(n)}: no #${id}`); return el.textContent || el.innerHTML; };
    const set = (id, value, event = 'input') => {
        const el = document.getElementById(id);
        el.value = String(value);
        const listeners = el._listeners.get(event) || [];
        assert(listeners.length, `${id} has no ${event} handler`);
        for (const fn of listeners) fn();
    };
    return { html, context, document, drawn, text, set };
}

/* Which pins a ComponentModels drawing joins: at('part name', 'pin') -> net. */
function nets(spec) {
    const on = (p, a, b) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1e-6 &&
        p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
    const touches = (w, p) => w.slice(1).some((b, i) => on(p, w[i], b));
    const net = spec.wires.map((_, i) => i);
    for (let pass = 0; pass < net.length; pass++) spec.wires.forEach((a, i) => spec.wires.forEach((b, j) => {
        if (i !== j && (a.some(p => touches(b, p)) || b.some(p => touches(a, p)))) net[i] = net[j] = Math.min(net[i], net[j]);
    }));
    const pins = [];
    spec.parts.forEach(part => CM.get(part.key).pins.forEach(pin => {
        const q = CM.place(pin.x, pin.y, part), i = spec.wires.findIndex(w => touches(w, [q.x, q.y]));
        pins.push({ part: part.name || part.key, pin: pin.name, q, net: i < 0 ? null : net[i] });
    }));
    // Two pins drawn on the same spot are joined without a wire between them.
    pins.forEach((a, i) => {
        const twin = pins.find((b, j) => i !== j && b.q.x === a.q.x && b.q.y === a.q.y);
        if (twin && a.net === null) a.net = twin.net !== null ? twin.net : `${a.q.x},${a.q.y}`;
    });
    const at = (part, pin) => {
        const f = pins.filter(p => p.part === part && (!pin || p.pin === pin));
        assert.strictEqual(f.length, 1, `${spec.title}: ${f.length} pins called ${part}.${pin || ''}`);
        assert.notStrictEqual(f[0].net, null, `${spec.title}: ${part}.${pin || ''} touches no wire`);
        return f[0].net;
    };
    return { at };
}
function figure(L, title) {
    const f = L.drawn.filter(d => d.spec.title === title);
    assert.strictEqual(f.length, 1, `${f.length} drawings called "${title}"`);
    const wrong = faults(f[0].svg);
    assert.deepStrictEqual(wrong, [], `"${title}": ${wrong.join('; ')}`);
    return { spec: f[0].spec, n: nets(f[0].spec) };
}
/* Every polyline a canvas stroked: [[x, y], ...] per beginPath ... stroke. */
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
const geometry = (n, id) => {
    const { figures } = render(path.join(ROOT, rel(n)), undefined, true);
    assert(figures.has(id), `${rel(n)}: no #${id}`);
    const found = issues(figures.get(id));
    assert.deepStrictEqual(found.map(f => f.type + ': ' + f.message), [], `${rel(n)} #${id}`);
};

// ---------------------------------------------------------------- lesson 1-5
const l5 = load('05');

check(() => {
// The INA333 is an instrumentation amplifier (TI SBOS445C, title page), not an op-amp.
const guide = /<h3>Op-Amp Selection Guide<\/h3>([\s\S]*?)<\/table>/.exec(l5.html)[1];
assert.doesNotMatch(guide, /INA333/, '1-5 selection guide: the INA333 is an instrumentation amplifier, not an op-amp');
});

check(() => {
// The error budget. One source resistor carries one current: Ib without Rcomp, or
// only Ios with it, never both. A FET input's Ios is leakage too and doubles every
// 10 °C with Ib. Drift has no known sign, so a budget adds |drift x dT| either way.
const spec = /jfet:\s*\{ vos: ([\d.e-]+),\s*ib: ([\d.e-]+),\s*ios: ([\d.e-]+),\s*drift: ([\d.e-]+)/.exec(l5.html);
assert(spec, '1-5: no JFET model');
const [vos, ib, ios, drift] = spec.slice(1).map(Number), R = 10e3, G = 10;
l5.set('dc-type', 'jfet', 'change');
for (const T of [125, -40]) {
    l5.set('dc-temp', T);
    const k = T > 25 ? Math.pow(2, (T - 25) / 10) : Math.pow(2, (T - 25) / 10);
    const eVos = (vos + drift * Math.abs(T - 25)) * G, eIb = ib * k * R * G, eIos = ios * k * R * G;
    close(si(l5.text('dc-err-vos'), 'V'), eVos, eVos * 0.002, `1-5 Vos error at ${T} °C`);
    close(si(l5.text('dc-err-ios'), 'V'), eIos, eIos * 0.002, `1-5 Ios error at ${T} °C`);
    close(si(l5.text('dc-err-total'), 'V'), Math.hypot(eVos, eIb), Math.hypot(eVos, eIb) * 0.002, `1-5 total error at ${T} °C`);
    // The boxes above the bars hold the values the bars were worked out from.
    close(si(l5.text('dc-ib'), 'A'), ib * k, ib * k * 0.002, `1-5 Ib box at ${T} °C`);
    close(si(l5.text('dc-ios'), 'A'), ios * k, ios * k * 0.002, `1-5 Ios box at ${T} °C`);
}
l5.set('dc-temp', 25);
});

check(() => {
// Without Rcomp the + input is grounded: Ib flows in R1 || Rf and is amplified by
// 1 + Rf/R1, which is Ib x Rf at the output. With Rcomp, Ios x Rf. The figures
// name output errors, as Lesson 9 does for the same circuit.
const R1 = 10e3, Rf = 100e3, par = R1 * Rf / (R1 + Rf);
close(par * (1 + Rf / R1), Rf, 1e-6, 'input-referred times noise gain');
assert.match(l5.html, /'Output error = Ib × Rf'/, '1-5 figure without compensation: output error is Ib × Rf');
assert.match(l5.html, /'Output error = Ios × Rf \(smaller\)'/, '1-5 figure with compensation: output error is Ios × Rf');
assert.match(l5.html, /ΔV<sub>out<\/sub> = I<sub>os<\/sub> × R<sub>f<\/sub>/, '1-5 remaining output error');
geometry('05', 'bias-uncomp-schematic');
geometry('05', 'bias-comp-schematic');
});

// ---------------------------------------------------------------- lesson 1-6
const l6 = load('06');

check(() => {
// TI SNOSBT0L: the LM7805 drops 2 V at 1 A and 25 °C. It is a standard regulator.
const row = /<td>LM7805[^<]*<\/td>/.exec(l6.html);
assert(row && /standard regulator/.test(row[0]) && /2 V dropout/.test(row[0]) && /not an LDO/.test(row[0]),
    '1-6 LDO table: the LM7805 is a standard regulator with 2 V dropout');
});

check(() => {
// PSRR against frequency for the parts the table names, typical, read from the vector
// paths of TI SBOS377L Fig. 6 (OPA211, + rail) and SBOS079C Fig. 6-2 (OPA2277, both
// rails). The generic curves drawn before (flat to 1 kHz, then 20 dB per decade)
// matched neither part: redditor review, callout 11. Two fall about 20 dB per decade;
// the OPA2277's + rail about 40. x = 70 + (460/6) log10(f / 1 Hz), y = 280 - (260/140) PSRR.
const lines = polylines(l6.document.getElementById('psrr-freq-canvas')).filter(p => p.length > 8);
assert.strictEqual(lines.length, 3, `1-6 PSRR chart: ${lines.length} curves`);
const dB = y => (280 - y) * 140 / 260, X = f => 70 + 460 / 6 * Math.log10(f);
const at = (p, f) => { const i = p.findIndex(q => q[0] >= X(f) - 1e-6), [a, b] = [p[i - 1] || p[i], p[i]];
    return b[0] === a[0] ? dB(b[1]) : dB(a[1] + (b[1] - a[1]) * (X(f) - a[0]) / (b[0] - a[0])); };
const slopes = lines.map(p => at(p, 1e4) - at(p, 1e5)).sort((a, b) => a - b);
[19.9, 20.4, 41.7].forEach((s, i) => close(slopes[i], s, 1, '1-6 PSRR roll-off from 10 to 100 kHz, dB per decade'));
// In the switcher band, at 100 kHz: OPA2277 29.5 (V-) and 33.4 (V+), OPA211 53.9.
const at100k = lines.map(p => at(p, 1e5)).sort((a, b) => a - b);
[29.5, 33.4, 53.9].forEach((v, i) => close(at100k[i], v, 1, '1-6 PSRR at 100 kHz'));
});

check(() => {
// Only a follower puts dVOS at its output unchanged.
const ex = /question: "([^"]*PSRR = 80(?:\s|&nbsp;)?dB[^"]*)",[\s\S]*?answer: ([\d.]+)/.exec(l6.html);
assert(ex && /follower/.test(ex[1]), '1-6 exercise 1 must say the op-amp is a follower');
close(+ex[2], 100e3 / Math.pow(10, 80 / 20), 0.01, '1-6 exercise 1, µV');
});

// ---------------------------------------------------------------- lesson 1-7
const l7 = load('07'), t7 = plain(l7.html);
const row7 = name => {
    const m = new RegExp(`<span class="mono">${name}</span></td>\\s*<td>([^<]*)<strong>([^<]*)</strong></td><td>[^<]*(?:<em>[^<]*</em>)?</td>\\s*<td>([^<]*)</td>`).exec(l7.html);
    assert(m, `1-7 table: no ${name} row`);
    return { typ: si(plain(m[1]), 'V'), max: si(plain(m[2]), 'V'), ib: si(plain(m[3]), 'A') };
};
const PARTS = new Function('return ' + /const PARTS = (\[[\s\S]*?\]);/.exec(l7.html)[1])();
const part = name => PARTS.find(p => p.name === name);

check(() => {
// Problem 6. The signal has to fit the 5 V supply, and the distortion has to follow
// from the step. A step S at a handover h is a pulse train of duty D, high while
// the sine is above h; it is in phase with the sine, so its fundamental only moves
// the gain, and the rest is S sqrt(D(1 - D) - 2 sin²(πD)/π²) RMS.
const p6 = plain(/problem-num">6<\/span>([\s\S]*?)<\/details>/.exec(l7.html)[1]);
const supply = said(p6, /on a ([\d.]+) V supply/, '1-7 P6 supply');
const vpp = said(p6, /on a ([\d.]+) V peak-to-peak sine/, '1-7 P6 amplitude');
const centre = said(p6, /sine centered at ([\d.]+) V/, '1-7 P6 centre');
assert.match(p6, /unity-gain follower/, '1-7 P6: the stage must be a follower, so the output equals the input');
assert(centre - vpp / 2 > 0 && centre + vpp / 2 < supply, '1-7 P6: the output must fit inside the supply');
const S = said(p6, /a ([\d.]+) mV step/, '1-7 P6 step') * 1e-3, h = said(p6, /handover sits at ([\d.]+) V/, '1-7 P6 handover');
const A = vpp / 2, D = (Math.PI - 2 * Math.asin((h - centre) / A)) / (2 * Math.PI);
const rms = S * Math.sqrt(D * (1 - D) - 2 * Math.sin(Math.PI * D) ** 2 / Math.PI ** 2), thd = 100 * rms / (A / Math.SQRT2);
close(said(p6, /shows about ([\d.]+)% total harmonic distortion/, '1-7 P6 THD'), thd, 0.003, '1-7 P6: THD from the step, %');
close(said(p6, /harmonics total about ([\d.]+) mV RMS/, '1-7 P6 harmonics'), rms * 1e3, 0.01, '1-7 P6: harmonic content, mV RMS');
});

check(() => {
// Section 3. At 1 MΩ, with the table's maximum figures, offset plus bias.
const tl = row7('TL07x class'), op = row7('OP07 class'), R = 1e6;
const tlErr = tl.max + tl.ib * R, opErr = op.max + op.ib * R, even = (tl.max - op.max) / (op.ib - tl.ib);
assert.doesNotMatch(l7.html, /The cheap part wins by twenty times/, '1-7 section 3: on totals the OP07 still wins at 1 MΩ');
close(said(t7, /OP07 still wins : ([\d.]+) mV for the TL072/, '1-7 TL072 total'), tlErr * 1e3, 0.05, '1-7 TL072 total at 1 MΩ, mV');
close(said(t7, /mV for the TL072 against ([\d.]+) mV/, '1-7 OP07 total'), opErr * 1e3, 0.05, '1-7 OP07 total at 1 MΩ, mV');
close(said(t7, /above about ([\d.]+) MΩ/, '1-7 break-even'), even / 1e6, 0.05, '1-7 break-even source resistance, MΩ');
// Read down the offset column: max and typ both span more than three, less than four, orders.
const rows = ['LM358 class', 'TL07x class', 'OP07 class', 'OPA189 / LTC2057 class'].map(row7);
for (const k of ['typ', 'max']) {
    const span = Math.log10(Math.max(...rows.map(r => r[k])) / Math.min(...rows.map(r => r[k])));
    assert(span > 3 && span < 4, `1-7 offset column (${k}) spans ${span.toFixed(2)} orders`);
}
assert.match(t7, /Read down the offset column: more than three orders of magnitude/, '1-7 section 3: offset span');
});

check(() => {
// Problem 3, at maximum figures: balancing only swaps Ib for Ios, which in the
// OP07 class is almost as large. Trimming leaves drift and bias; a zero-drift part
// takes all three down.
const op = part('OP07 class'), zd = part('OPA189 class'), R = 10e3, G = 100, dT = 45;
const drift = op.drift[1] * dT * G, bias = op.ib[1] * R * G;
assert.doesNotMatch(l7.html, /The single most effective change is balancing/, '1-7 P3: balancing barely helps an OP07');
close(said(t7, /bias term only falls from 4\.0 to ([\d.]+) mV/, '1-7 P3 balanced'), op.ios[1] * R * G * 1e3, 0.05, '1-7 P3 balanced bias term, mV');
close(said(t7, /Trimming the offset at 25 °C leaves ([\d.]+) mV/, '1-7 P3 trimmed'), Math.hypot(drift, bias) * 1e3, 0.05, '1-7 P3 after a trim, mV');
const z = [zd.vos[1] * G, zd.drift[1] * dT * G, zd.ib[1] * R * G];
close(said(t7, /about ([\d.]+) mV RSS/, '1-7 P3 zero-drift'), Math.hypot(...z) * 1e3, 0.02, '1-7 P3 zero-drift RSS, mV');
});

check(() => {
// The calculator's advice. Balancing replaces Ib by Ios; it is only worth a resistor
// when Ios is much smaller, which it is not in a bias-compensated or chopper input.
const advice = (p, rs, g) => { l7.set('ds-part', p, 'change'); l7.set('ds-grade', g, 'change'); l7.set('ds-rs', rs); l7.set('ds-bal', 0, 'change'); return l7.text('ds-note'); };
const op = advice(2, 7, 1), lm = advice(0, 5, 0);
assert.match(op, /Bias current dominates/, '1-7 calculator: OP07 at 10 MΩ');
assert.doesNotMatch(op, /cheapest fix/, '1-7 calculator: balancing is not the fix when Ios is 95% of Ib');
assert.match(op, new RegExp(`${Math.round(100 * part('OP07 class').ios[1] / part('OP07 class').ib[1])}% of this term`), '1-7 calculator: says how much balancing leaves');
assert.match(lm, /cheapest fix/, '1-7 calculator: an LM358 at typical figures does gain from balancing');
advice(1, 4, 1);
});

check(() => {
// Section 1: 60 µV plus 1.3 µV/°C over the 65 °C from 25 to -40 °C.
close(said(l7.html, /drift is a \\\(\\pm ([\d.]+)\\,\\mathrm\{\\mu V\}\\\) part/, '1-7 temperature'), 60 + 1.3 * 65, 1, '1-7 section 1 offset over temperature, µV');
});

check(() => {
// Problem 4: 2 V through 50 dB is 6.3 mV, against a 10 µV budget.
close(said(t7, /About (\d+) times over budget/, '1-7 P4'), 2 / Math.pow(10, 50 / 20) / 10e-6, 5, '1-7 P4 times over budget');
// and with the roll-off from 5 Hz, 50 Hz is already a decade down.
close(said(t7, /50 Hz would already be at (\d+) dB/, '1-7 P4 50 Hz'), 110 - 20 * Math.log10(50 / 5), 0.5, '1-7 P4 CMRR at 50 Hz');
close(said(t7, /at 90 dB and the error ([\d.]+) µV/, '1-7 P4 50 Hz error'), 2 / Math.pow(10, 90 / 20) * 1e6, 0.5, '1-7 P4 error at 50 Hz, µV');
});

check(() => {
// Problem 5: 800 pA in 20 Ω against 40 µV.
const orders = Math.log10(40e-6 / (800e-12 * 20));
assert(orders > 3 && orders < 4, '1-7 P5 orders');
assert.match(t7, /which is more than three orders of magnitude below the budget/, '1-7 P5: 2500 times is three orders, not six');
});

check(() => {
// Problem 1: the stage is closed-loop.
assert.doesNotMatch(l7.html, /used open-loop at a gain of 50/, '1-7 P1: a noise gain of 50 is a closed loop');
});

check(() => geometry('07', 'sch-offset-bench'));

// ---------------------------------------------------------------- lesson 1-8
const l8 = load('08');

check(() => {
// The Bode plot draws the model's gain, not a floor where the drawing stops.
const [gain] = polylines(l8.document.getElementById('bode-canvas')).filter(p => p.length > 100);
assert(gain, '1-8: no gain curve');
const flat = gain.slice(1).filter((p, i) => p[1] === gain[i][1] && (p[1] === 195 || p[1] === 30));
assert.strictEqual(flat.length, 0, '1-8 Bode plot: the gain curve is clamped into a flat line');
geometry('08', 'sch-stability-load');
});

// ---------------------------------------------------------------- lesson 1-9
const l9 = load('09');

check(() => {
// "1M" is a megohm and "1m" a milliohm; the calculator must read them as AD.parseValue does.
assert.strictEqual(l9.context.AD.parseValue('1M'), 1e6);
assert.strictEqual(l9.context.AD.parseValue('1m'), 1e-3);
const r1 = 10e3, rf = 1e6, ib = 100e-9;
l9.document.getElementById('rf-val').value = '1M';
l9.context.calculateRcomp();
const out = plain(l9.text('rcomp-result'));
close(si(/R COMP : ([^ ]+ ?[^ ]*)/.exec(out)[1], 'Ω'), r1 * rf / (r1 + rf), 1, '1-9 Rcomp with RF = 1M');
close(si(/without compensation: ([^ ]+ ?[^ ]*)/.exec(out)[1], 'V'), ib * rf, 1e-6, '1-9 error without compensation, RF = 1M');
l9.document.getElementById('rf-val').value = '100k';
l9.context.calculateRcomp();
});

check(() => {
// Non-inverting compensation: Rcomp in series with Vin into +, R1 from - to ground.
const { n } = figure(l9, 'Non-inverting amplifier with bias compensation');
const pair = p => [n.at(p, 'a'), n.at(p, 'b')].sort();
assert.deepStrictEqual(pair('Rcomp'), [n.at('Vin'), n.at('U1', 'in_pos')].sort(), '1-9: Rcomp is not between Vin and the + input');
assert.deepStrictEqual(pair('R1'), [n.at('U1', 'in_neg'), n.at('gnd')].sort(), '1-9: R1 is not from the - input to ground');
assert.deepStrictEqual(pair('RF'), [n.at('U1', 'in_neg'), n.at('U1', 'out')].sort(), '1-9: RF is not from the output to the - input');
assert.notStrictEqual(n.at('U1', 'in_pos'), n.at('gnd'), '1-9: the + input is grounded');
assert.strictEqual(n.at('Vout'), n.at('U1', 'out'));
assert.doesNotMatch(l9.html, /<svg viewBox="0 0 450 280"/, '1-9: the hand-drawn non-inverting figure is back');
});

// ---------------------------------------------------------------- lesson 1-10
const l10 = load('10'), cells = (html, name) => {
    const m = new RegExp(`<tr>\\s*<td>${name}</td>([\\s\\S]*?)</tr>`).exec(html);
    assert(m, `1-10: no ${name} row`);
    return [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]).trim());
};

check(() => {
// Apex PA10U Rev Y: GBW 4 MHz typ, slew rate 3 V/µs typ, 5 A peak, supply to ±45 V (PA10A ±50 V).
const [iout, bw, slew, note] = cells(l10.html, 'PA10');
assert.strictEqual(iout, '±5 A peak', '1-10 PA10 output current');
assert.strictEqual(bw, '4 MHz', '1-10 PA10 gain-bandwidth');
assert.strictEqual(slew, '3 V/µs', '1-10 PA10 slew rate');
assert(/±45 ?V/.test(note) && !/175/.test(note), `1-10 PA10 supply: ${note}`);
});

check(() => {
// TI SNOSC25D: ±14 V typ, ±12 V min at ±15 V into 10 kΩ, the same distance from both rails.
const [lo, hi] = cells(l10.html, 'Traditional BJT');
const typ = 15 - 14, worst = 15 - 12;
assert.strictEqual(lo, `V− + ${typ} V typ (${worst} V worst)`, '1-10 LM741 low swing');
assert.strictEqual(hi, `V+ − ${typ} V typ (${worst} V worst)`, '1-10 LM741 high swing');
});

check(() => {
// Class AB: two diode drops between the bases, so neither transistor ever turns off.
const { n } = figure(l10, 'Class AB push-pull output stage'), pair = p => [n.at(p, 'a'), n.at(p, 'b')].sort();
assert.notStrictEqual(n.at('Q1', 'base'), n.at('Q2', 'base'), '1-10 class AB: the bases are joined, which is class B');
assert.strictEqual(n.at('D1', 'anode'), n.at('Q1', 'base'));
assert.strictEqual(n.at('D1', 'cathode'), n.at('D2', 'anode'));
assert.strictEqual(n.at('D2', 'anode'), n.at('Drive'));
assert.strictEqual(n.at('D2', 'cathode'), n.at('Q2', 'base'));
assert.deepStrictEqual(pair('Rb1'), [n.at('V+'), n.at('Q1', 'base')].sort());
assert.deepStrictEqual(pair('Rb2'), [n.at('Q2', 'base'), n.at('V−')].sort());
assert.strictEqual(n.at('Q1', 'collector'), n.at('V+'));
assert.strictEqual(n.at('Q2', 'collector'), n.at('V−'));
assert.strictEqual(n.at('Q1', 'emitter'), n.at('Out')); assert.strictEqual(n.at('Q2', 'emitter'), n.at('Out'));
});

check(() => {
// Current limit: Qlimit's base-emitter sits across Rs; its collector takes Q1's base drive.
const { n } = figure(l10, 'Output current limit'), pair = p => [n.at(p, 'a'), n.at(p, 'b')].sort();
assert.deepStrictEqual(pair('Rs'), [n.at('Q1', 'emitter'), n.at('Out')].sort(), '1-10 limit: Rs is not between Q1 emitter and Out');
assert.strictEqual(n.at('Qlimit', 'base'), n.at('Q1', 'emitter'));
assert.strictEqual(n.at('Qlimit', 'emitter'), n.at('Out'));
assert.strictEqual(n.at('Qlimit', 'collector'), n.at('Q1', 'base'));
assert.strictEqual(n.at('Drive'), n.at('Q1', 'base'));
assert.strictEqual(n.at('Q1', 'collector'), n.at('V+'));
});

check(() => {
// Discrete booster: Vin on +, the op-amp drives both bases, feedback from Vout.
const { n } = figure(l10, 'Op-amp with a discrete push-pull booster'), pair = p => [n.at(p, 'a'), n.at(p, 'b')].sort();
assert.strictEqual(n.at('U1', 'in_pos'), n.at('Vin'));
assert.strictEqual(n.at('U1', 'out'), n.at('Q1', 'base')); assert.strictEqual(n.at('U1', 'out'), n.at('Q2', 'base'));
assert.strictEqual(n.at('U1', 'in_neg'), n.at('Vout'), '1-10 booster: feedback is not taken from Vout');
assert.deepStrictEqual(pair('RE1'), [n.at('Q1', 'emitter'), n.at('Vout')].sort());
assert.deepStrictEqual(pair('RE2'), [n.at('Vout'), n.at('Q2', 'emitter')].sort());
assert.strictEqual(n.at('Q1', 'collector'), n.at('+15 V')); assert.strictEqual(n.at('Q2', 'collector'), n.at('−15 V'));
// Buffer: the same idea with a buffer IC.
const b = figure(l10, 'Op-amp with a unity-gain buffer inside the loop').n;
assert.strictEqual(b.at('U1', 'in_pos'), b.at('Vin'));
assert.strictEqual(b.at('U1', 'in_neg'), b.at('Vout'), '1-10 buffer: feedback is not taken from Vout');
assert.notStrictEqual(b.at('U1', 'out'), b.at('Vout'), '1-10 buffer: the buffer is shorted out');
assert.doesNotMatch(l10.html, /<svg viewBox="0 0 (300 220|400 200|450 220|450 280)"/, '1-10: a hand-drawn output-stage figure is back');
});

check(() => {
// Rail-to-rail output: each MOSFET's drain is the output, its source a rail.
const { n } = figure(l10, 'Rail-to-rail output stage');
assert.strictEqual(n.at('M1', 'drain'), n.at('Out')); assert.strictEqual(n.at('M2', 'drain'), n.at('Out'));
assert.strictEqual(n.at('M1', 'source'), n.at('V+')); assert.strictEqual(n.at('M2', 'source'), n.at('V−'));
assert.notStrictEqual(n.at('M1', 'gate'), n.at('M2', 'gate'), '1-10 rail-to-rail: the gates are driven apart');
});

check(() => {
// Load lines on the positive half of ±15 V. A line is I = V/R and stops where it
// meets the current limit or the top of the swing, whichever comes first.
const vs = 15, vdrop = +/id="vdrop" value="([\d.]+)"/.exec(l10.html)[1], ilim = +/id="imax" value="([\d.]+)"/.exec(l10.html)[1];
const canvas = l10.document.getElementById('loadline-canvas');
const lines = polylines(canvas).filter(p => p[0][0] === 60 && p[0][1] === 250);
assert.strictEqual(lines.length, 3, `1-10 load lines: ${lines.length}`);
const seen = lines.map(p => {
    const [x, y] = p[p.length - 1], v = (x - 60) / 28, i = (250 - y) / 4.4;
    p.forEach(([px, py]) => assert((250 - py) / 4.4 <= ilim + 0.01, '1-10 load line drawn above the current limit'));
    const r = Math.round(v / i * 1000);
    close(v, Math.min(vs - vdrop, ilim * r / 1000), 0.02, `1-10 load line ${r} Ω ends at`);
    return r;
}).sort((a, b) => a - b);
assert.deepStrictEqual(seen, [150, 300, 600]);
assert(!canvas.getContext('2d').operations.includes('fillRect(60,20,30,230)'), '1-10: 0 V is mid-supply on ±15 V, not a rail');
});

check(() => {
// Output-stage dissipation into a resistor, (Vs - V) V / R, is largest at V = Vs/2,
// or at the highest V the limit or the swing allows if that comes first.
const worst = (vs, ilim, vdrop, r) => { const v = Math.min(vs / 2, ilim * r, vs - vdrop); return (vs - v) * v / r; };
for (const r of [600, 150]) {
    l10.document.getElementById('rload').value = String(r);
    l10.context.calcOutput();
    const got = said(plain(l10.text('output-result')), /Worst case[^:]*: (\d+) mW/, '1-10 worst-case dissipation');
    close(got, worst(15, 0.025, 1.5, r) * 1e3, 0.6, `1-10 worst-case dissipation at ${r} Ω, mW`);
}
l10.document.getElementById('rload').value = '600';
l10.context.calcOutput();
});

if (failed.length) {
    console.error(failed.map(f => 'FAIL - ' + f).join('\n'));
    process.exit(1);
}
console.log('PASS - op-amp lessons 1-5 to 1-10: error budget, bias figures, PSRR slope and regulator, datasheet sums and ' +
    'problem 6, calculator advice, Bode plot, unit parsing, output-stage wiring, load lines, dissipation, datasheet rows.');
