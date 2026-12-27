#!/usr/bin/env node
'use strict';

// Module 1, lessons 1 to 4 (the first op-amp lessons), and the drawing in 12-2
// that shares their kit. Each check below is a technical error that was live
// in these pages: a sign, a factor of two, a phase, a datasheet figure or a
// drawing that showed a different circuit from the one in its table. The
// expected values are worked out again here from the circuit, not copied from
// the lesson, so a lesson and its test cannot be wrong together.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { render } = require('./test-diagram-geometry');
const { paths } = require('./drawn-circuit');

const ROOT = path.dirname(__dirname);
const read = f => fs.readFileSync(path.join(ROOT, 'lessons', f), 'utf8');
const text = (lesson, id) => lesson.document.getElementById(id).textContent;
const number = s => parseFloat(String(s).replace('−', '-'));
const close = (got, want, tol, what) =>
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
// "25.119kHz" -> 25119, "500.000mV" -> 0.5
const PREFIX = { p: 1e-12, n: 1e-9, 'µ': 1e-6, u: 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6, G: 1e9 };
function si(s) {
    const m = /(-?[\d.]+)\s*([pnµumkMG]?)(?:Hz|V|Ω|s)/.exec(String(s).replace('−', '-'));
    assert(m, `no value with a unit in "${s}"`);
    return parseFloat(m[1]) * PREFIX[m[2]];
}
function change(lesson, id, value, event = 'input') {
    const el = lesson.document.getElementById(id);
    el.value = String(value);
    const listeners = el._listeners.get(event) || [];
    assert(listeners.length, `${id} has no ${event} handler`);
    for (const fn of listeners) fn();
}
// Text that a script builds from 'a' + 'b' pieces, joined back into one string.
const joined = src => src.replace(/'\s*\+\s*\r?\n\s*'/g, '');
const deg = rad => rad * 180 / Math.PI;
// Every check runs, so one wrong page does not hide the next.
const failed = [];
function check(fn) {
    try { fn(); } catch (e) { failed.push(e.message.split('\n')[0]); }
}

// ---------------------------------------------------------------- lesson 1-1
const l1 = read('module-01/lesson-01.html');

check(() => {
// 1.8: 2 m of 100 pF/m cable plus the amplifier's 5 pF, against a 1 MΩ source.
const corner18 = /1\/\(2\\pi R_s C\) = (\d+)\\,\\mathrm\{Hz\}/.exec(l1);
assert(corner18, '1-1 problem 1.8: the -3 dB point is not stated');
close(+corner18[1], 1 / (2 * Math.PI * 1e6 * (2 * 100e-12 + 5e-12)), 0.5, '1-1 problem 1.8: -3 dB point, Hz');
});

check(() => {
// 1.5: of the factor lost, the output divider (1 k into 1 k) takes exactly 2.
const total15 = 1e4 / (1e4 * (50 / 55) * (50 / 51) ** 3 * 0.5);
const lost15 = /a factor of ([\d.]+) lost/.exec(l1);
assert(lost15, '1-1 problem 1.5: the factor lost is not stated');
close(+lost15[1], total15, 0.05, '1-1 problem 1.5: factor lost');
assert.doesNotMatch(l1, /accounts for half of it/, '1-1 problem 1.5: the output divider costs a factor of 2, not half the loss');
const outDivider = /output divider alone costs a factor of (\d+)/.exec(l1);
assert(outDivider, '1-1 problem 1.5: the output divider\'s share is not stated');
close(+outDivider[1], 1 / (1e3 / (1e3 + 1e3)), 0, '1-1 problem 1.5: output divider factor');
});

check(() => {
// The loading interactive: an error of a third of 0.1 % must not be called "about 0.1 %".
const ia = render('lessons/module-01/lesson-01.html');
change(ia, 'ia-rs', 2.5); change(ia, 'ia-zin', 6); change(ia, 'ia-zout', -1); change(ia, 'ia-rl', 6);
const rs = 10 ** 2.5, zin = 1e6, zout = 0.1, rl = 1e6;
const iaErr = 100 * (1 - zin / (rs + zin) * rl / (zout + rl));
assert(iaErr > 0.01 && iaErr < 0.05, `the chosen settings give ${iaErr} %`);
close(number(text(ia, 'ia-err')), iaErr, 0.001, '1-1 loading interactive: total error, %');
assert.doesNotMatch(text(ia, 'ia-note'), /About 0\.1%/, `1-1 loading interactive: ${iaErr.toFixed(3)} % is called about 0.1 %`);
assert.match(text(ia, 'ia-note'), /At most 0\.1%/, '1-1 loading interactive: the 0.01-0.1 % verdict must be an upper bound');
const traces = () => {
    const svg = ia.document.getElementById('ia-waves').innerHTML;
    const result = {};
    for (const [,d,name] of svg.matchAll(/<path d="([^"]+)"[^>]*data-mark="([^"]+)"/g)) {
        const y = Array.from(d.matchAll(/[ML] [\d.]+ ([\d.]+)/g), m => +m[1]);
        result[name] = y;
    }
    return result;
};
const before = traces();
function verifyLoading(values) {
    ['rs','zin','zout','rl'].forEach((key,i) => change(ia,'ia-'+key,values[i]));
    const [source,input,out,load] = values.map(v => 10**v);
    const vin = 1/(1 + source/input), vl = vin/(1 + out/load);
    const wave = traces();
    for (const k of ['source','input-start','load-start']) assert.deepStrictEqual(wave[k],before[k],'1-1 moving reference');
    for (const [row,name,ratio] of [[0,'source',1],[1,'input',vin],[2,'load',vl]]) {
        assert.strictEqual(wave[name].length,241);
        wave[name].forEach((y,j) => close(y,67+108*row-33*ratio*Math.sin(4*Math.PI*j/240),.0051,'1-1 fixed scale '+name));
    }
}
verifyLoading([5.95,5.85,1.7,4]);
assert.match(text(ia,'ia-note'),/55\.731%|55\.73%/);
assert.doesNotMatch(text(ia,'ia-note'),/≈|estimated input loss/);
verifyLoading([7,2,4,1]);
assert.doesNotMatch(text(ia,'ia-note'),/100%/);
for (const settings of [[4,4,3,3],[1,13,-1,6],[5,6,1.7,4],[3,4,2,3]]) verifyLoading(settings);
});

// ---------------------------------------------------------------- lesson 1-2
const l2 = read('module-01/lesson-02.html');

// Virtual-ground derivation. Golden rules with Vin = 1 V, R1 = 10 k, Rf = 100 k:
// the node sits at 0 V, so Vout = -10 V, and the current that flows from the
// node through Rf to the output must equal the current arriving through R1.
check(() => {
    const vin = 1, r1 = 10e3, rf = 100e3, vout = -rf / r1 * vin, iR1 = vin / r1;
    const def = /I<sub>Rf<\/sub> = \(([^)]*)\)\/R<sub>f<\/sub>/.exec(l2);
    assert(def, '1-2: the derivation no longer defines I_Rf');
    const numerator = def[1].replace(/V<sub>out<\/sub>/g, `(${vout})`).replace(/−/g, '-');
    assert(/^[\d\s()+\-.]+$/.test(numerator), `1-2: cannot evaluate ${def[1]}`);
    const iRf = Function(`return (${numerator}) / ${rf};`)();
    assert(/Since I<sub>R1<\/sub> = I<sub>Rf<\/sub>/.test(l2), '1-2: the derivation no longer equates the two currents');
    close(iRf, iR1, 1e-12, '1-2 derivation: I_Rf as defined, with I_R1 = I_Rf');
});

// Simulator Lab 4: the drawing must show the amplifier the table builds.
check(() => {
    const lab4 = /Simulator Lab 4[\s\S]*?Simulator Lab 5/.exec(l2)[0];
    const kohm = name => {
        const m = new RegExp(`<td class="mono">${name}</td><td>Resistor</td><td>(\\d+)&nbsp;k&Omega;`).exec(lab4);
        assert(m, `1-2 Lab 4: no ${name} row`);
        return +m[1];
    };
    const ra = kohm('RA'), rb = kohm('RB'), r1 = kohm('(?:R1|Rin)'), rf = kohm('(?:RF|Rf)');
    const vsig = +/VSIG<\/td><td>Voltage source<\/td><td>(\d+)&nbsp;V DC/.exec(lab4)[1];
    const drawn = /\{ fn: 'nonInvertingAmp', opts: \{ rf: '(\d+) kΩ', rin: '(\d+) kΩ'[^}]*\} \}\s*\/\/ Lab 4/.exec(l2);
    assert(drawn, '1-2 Lab 4: no drawing for the lab');
    close(1 + drawn[1] / drawn[2], 1 + rf / r1, 1e-9, '1-2 Lab 4: gain of the drawing against the table');
    close(+/expected: ([\d.]+)/.exec(lab4)[1], vsig * rb / (ra + rb) * (1 + rf / r1), 1e-9, '1-2 Lab 4: answer');
});

// The difference amplifier is (Rf/R1)(V2 - V1) only when its ground leg R2 equals Rf.
// In general Vout = V2 * R2/(R1+R2) * (1 + Rf/R1) - V1 * Rf/R1: with R1 = 10 k,
// Rf = 100 k, R2 = 22 k and V2 = 1 V, V1 = 0 V that is 7.56 V, not 10 V.
check(() => {
    const general = (v1, v2, r1, rf, r2) => v2 * r2 / (r1 + r2) * (1 + rf / r1) - v1 * rf / r1;
    close(general(0, 1, 10e3, 100e3, 22e3), 7.5625, 1e-9, 'without R2 = Rf the simple form fails');
    close(general(0.3, 1, 10e3, 100e3, 100e3), 10 * 0.7, 1e-9, 'and with R2 = Rf the simple form holds');
    const caption = /id="sch-difference"><\/div>\s*<p[^>]*>([\s\S]*?)<\/p>/.exec(l2)[1];
    assert.match(caption, /R<sub>2<\/sub> = R<sub>f<\/sub>/, '1-2 difference caption: the formula needs R2 = Rf');
});

// Rule I is the op-amp's own: it does not need feedback. Rule II does.
check(() => {
    const insight = /<p>(Rule I \(no current into the inputs\)[\s\S]*?)<\/div>/.exec(l2)[1];
    assert.doesNotMatch(insight, /These rules only apply with negative feedback/, '1-2: rule I holds without feedback');
    assert.match(insight, /Rule I[^.]*with or without feedback/, '1-2: say that rule I holds without feedback');
    assert.match(insight, /Rule II[^.]*negative feedback/, '1-2: say that rule II needs negative feedback');
});

// A virtual ground appears wherever + is grounded and feedback closes on -:
// the summing stage drawn on this page has one too.
check(() => {
assert.doesNotMatch(l2, /only exists in the inverting configuration/, '1-2: the summing stage also has a virtual ground');
});

// Summary table. Difference amplifier input impedance: R1 at V1 (the node is held
// at V+ = 0 with V2 grounded), R1 + R2 at V2 (no current enters +), and 2 R1 for
// a floating differential source (equal current through both R1).
check(() => {
    const cells = name => [...new RegExp(`<td>${name}</td>([\\s\\S]*?)</tr>`).exec(l2)[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
    const zinDiff = cells('Difference')[1];
    assert.doesNotMatch(zinDiff, /Depends on matching/, '1-2 table: difference Zin is known');
    for (const term of ['R<sub>1</sub> at V<sub>1</sub>', 'R<sub>1</sub>+R<sub>2</sub> at V<sub>2</sub>', '2R<sub>1</sub>'])
        assert(zinDiff.includes(term), `1-2 table: difference Zin should give ${term}`);
    const oa = render('lessons/module-01/lesson-02.html');
    change(oa, 'oa-config', 'diff', 'change');
    close(si(text(oa, 'oa-zin')), 2 * 10e3, 1, '1-2 interactive: differential Zin is 2 R1');
});
check(() => {
    const cells = name => [...new RegExp(`<td>${name}</td>([\\s\\S]*?)</tr>`).exec(l2)[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
    assert.doesNotMatch(cells('Buffer')[3], /Z transform/, '1-2 table: "Z transform" is a signal-processing term');
    assert.match(cells('Difference')[3], /CMRR \(/, '1-2 table: CMRR must be spelled out');
});

// Closed-loop gain A/(1+Aβ) → 1/β is the non-inverting gain. With R1 = 10 k and
// Rf = 100 k, β = R1/(R1+Rf) gives 1/β = 11, while the inverting gain is -10.
check(() => {
    const r1 = 10e3, rf = 100e3, beta = r1 / (r1 + rf);
    assert.notEqual(Math.round(1 / beta), Math.round(rf / r1), 'the noise gain and the inverting gain differ');
    const box = /<div class="k">Closed-Loop Gain<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/.exec(l2)[1];
    assert.match(box, /non-inverting/, '1-2: A/(1+Aβ) ≈ 1/β is the non-inverting gain');
    assert.match(box, /−R<sub>f<\/sub>\/R<sub>1<\/sub>/, '1-2: give the inverting signal gain beside it');
});

// ---------------------------------------------------------------- lesson 1-3
const l3 = read('module-01/lesson-03.html');

// Inverting integrator, square wave in. Each half-period ramps Vin*(T/2)/RC,
// which is the peak-to-peak of the triangle; while Vin is positive the output falls.
check(() => {
    const page = render('lessons/module-01/lesson-03.html');
    const ppWant = (vin, f, tau) => vin / (2 * f * tau);
    check(() => close(si(text(page, 'int-vout')), ppWant(1, 1000, 10e3 * 100e-9), 0.005, '1-3 integrator at 1 kHz: Vout pk-pk'));
    let traces = null;
    const plot = page.context.AD.plotMultiWave;
    page.context.AD.plotMultiWave = function (ctx, w, h, t, ...rest) {
        if (/square/.test(t[0].name)) traces = t;
        return plot.call(this, ctx, w, h, t, ...rest);
    };
    change(page, 'int-freq', 2000);
    page.context.AD.plotMultiWave = plot;
    check(() => close(si(text(page, 'int-vout')), ppWant(1, 2000, 1e-3), 0.005, '1-3 integrator at 2 kHz (the SimCheck build): Vout pk-pk'));
    assert(traces, '1-3: the integrator plot was not drawn');
    const [vin, vout] = traces.map(t => t.samples);
    let rising = 0, falling = 0;
    for (let i = 0; i + 1 < vin.length; i++) {
        if (vin[i] > 0 && vin[i + 1] > 0) {
            if (vout[i + 1] > vout[i] + 1e-12) rising++;
            else if (vout[i + 1] < vout[i] - 1e-12) falling++;
        }
    }
    assert(falling > 0 && rising === 0, `1-3 integrator: while Vin > 0 the output rose ${rising} times and fell ${falling} times`);
});
const page3 = render('lessons/module-01/lesson-03.html');
check(() => {
    // Differentiator: Vout = -RC dVin/dt, so H(jw) = -jwRC, whose angle is -90°:
    // Vin = sin(wt) gives -wRC cos(wt) = wRC sin(wt - 90°).
    close(number(text(page3, 'diff-phase')), deg(Math.atan2(-1, 0)), 0.5, '1-3 differentiator phase, degrees');
});
check(() => {
    // The integrator's 1/(2πRC) is the frequency where its gain fc/f equals 1.
    close(si(text(page3, 'int-fc')), 1 / (2 * Math.PI * 1e-3), 0.5, '1-3 integrator: 1/(2πRC)');
    const fcName = /<div class="k">([^<]*)<\/div>\s*<div class="v mono" id="int-fc">/.exec(l3)[1];
    assert.match(fcName, /[Uu]nity-gain/, `1-3: "${fcName}" names 1/(2πRC), which is where the gain is 1`);
});
check(() => {
    // Wave generator: f = R2/(4 R1 R C); the demo starts at R1/R2 = 0.5, so 1/(2RC).
    // (R1 = R2 would need the integrator to reach its own rail: redditor review, callout 20.)
    close(si(text(page3, 'wg-freq')), 1 / (4 * 0.5 * 10e3 * 100e-9), 0.5, '1-3 wave generator frequency');
    const formula = /<div class="k">Formula<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/.exec(l3)[1];
    assert.match(formula, /R<sub>2<\/sub>\/\(4 R<sub>1<\/sub> R C\)/, '1-3 wave generator: state f = R2/(4 R1 R C)');
});

// SimCheck: the DC error is (R_F_DC / R_IN) * V_DC, so halving it halves R_F_DC,
// and the corner 1/(2π R_F_DC C) rises.
check(() => {
    const src = joined(l3);
    const halve = /Halve it by ([^,]*?)R<sub>F_DC<\/sub>(?: to ([\d.]+) k&Omega;)?/.exec(src);
    assert(halve, '1-3 SimCheck: the halving instruction is gone');
    assert.doesNotMatch(halve[1], /raising/, '1-3 SimCheck: raising R_F_DC raises the error');
    close(+halve[2] * 1e3, 1e6 / 2, 0, '1-3 SimCheck: R_F_DC that halves the error');
    const moved = /corner in row 4 move (up|down) to ([\d.]+) Hz/.exec(src);
    assert(moved, '1-3 SimCheck: where the corner goes is not stated');
    assert.equal(moved[1], 'up', '1-3 SimCheck: a smaller R_F_DC moves the corner up');
    close(+moved[2], 1 / (2 * Math.PI * 500e3 * 100e-9), 0.05, '1-3 SimCheck: new corner, Hz');
});

// ---------------------------------------------------------------- lesson 1-4
const l4 = read('module-01/lesson-04.html');
const zeta = pm => Math.sin(pm / 180 * Math.PI) / (2 * Math.sqrt(Math.cos(pm / 180 * Math.PI)));
const overshoot = z => z >= 1 ? 0 : 100 * Math.exp(-Math.PI * z / Math.sqrt(1 - z * z));
check(() => {
    const page = render('lessons/module-01/lesson-04.html');
    // The marker readout shows the marker's own frequency, not the nearest decade.
    change(page, 'bw-marker', 4.4);
    close(si(text(page, 'bw-marker-val')), 10 ** 4.4, 10 ** 4.4 * 0.005, '1-4 marker readout');
});
check(() => {
    const page = render('lessons/module-01/lesson-04.html');
    // Phase margin is taken where the loop gain is 1, wherever the marker is.
    // Poles at GBW/A0 and at the second-pole slider's default, 1 × GBW (a one-pole
    // model gave 90° at every setting: redditor review, callout 9). Loop gain
    // A0 β / |(1 + j f/fp)(1 + j f/fp2)| = 1 at fc, found by bisection.
    const gain = 10, gbw = 10e6, a0 = 10 ** (100 / 20), fp = gbw / a0, fp2 = 1 * gbw;
    const loop = f => a0 / gain / Math.hypot(1, f / fp) / Math.hypot(1, f / fp2);
    let lo = fp, hi = 1e12;
    for (let i = 0; i < 200; i++) { const m = Math.sqrt(lo * hi); if (loop(m) > 1) lo = m; else hi = m; }
    const fc = Math.sqrt(lo * hi), pm = 180 - deg(Math.atan(fc / fp)) - deg(Math.atan(fc / fp2));
    for (const at of [1, 4, 7]) {
        change(page, 'bw-marker', at);
        close(number(text(page, 'bw-pm')), pm, 0.6, `1-4 phase margin with the marker at 10^${at} Hz`);
    }
});

// The uncompensated gain curve. Asymptotes only: every segment falls at a whole
// number of 20 dB/decade, never rises, and gets steeper at each pole. The phase
// at the 0 dB crossing, summed over those poles, must be past -180°, as the plot
// says ("UNSTABLE").
check(() => {
    const block = /drawCurve\(\s*leftX0,(?:\s*leftTop,)?\s*\[([\s\S]*?)\],\s*'rgba/.exec(l4);
    assert(block, '1-4: the uncompensated curve is not found');
    const pts = [...block[1].matchAll(/\[([\d.e]+),\s*(-?[\d.]+)\]/g)].map(m => [+m[1], +m[2]]);
    const slopes = pts.slice(1).map(([f, db], i) => (db - pts[i][1]) / Math.log10(f / pts[i][0]));
    const poles = [];
    slopes.forEach((s, i) => {
        const k = Math.round(-s / 20);
        assert(k >= 0 && Math.abs(s + 20 * k) < 0.5, `1-4 uncompensated curve: segment ${i + 1} falls at ${s.toFixed(1)} dB/dec`);
        const before = i ? Math.round(-slopes[i - 1] / 20) : 0;
        assert(k >= before, `1-4 uncompensated curve: segment ${i + 1} is shallower than the one before it`);
        for (let j = before; j < k; j++) poles.push(pts[i][0]);
    });
    const [fx, last] = pts[pts.length - 1];
    close(last, 0, 0.01, '1-4 uncompensated curve ends at 0 dB');
    const phase = -poles.reduce((sum, p) => sum + deg(Math.atan(fx / p)), 0);
    assert(phase < -180, `1-4 uncompensated curve: phase at the crossing is ${phase.toFixed(0)}°, not past -180°`);
    assert(+/const fMax = ([\d.e]+);\s*const dbMin = 0;/.exec(l4)[1] >= fx, '1-4: the frequency axis stops before the crossing');
});

// Phase-margin table: two-pole loop, 45° to 60° gives between overshoot(60°) and overshoot(45°).
check(() => {
    const row = /<td>45° - 60°<\/td>\s*<td>Some overshoot \(about (\d+)–(\d+)%\)<\/td>/.exec(l4);
    assert(row, '1-4: the 45-60° row does not state its overshoot');
    close(+row[1], overshoot(zeta(60)), 0.6, '1-4 table: overshoot at 60°');
    close(+row[2], overshoot(zeta(45)), 0.6, '1-4 table: overshoot at 45°');
});

// Exercise: the square wave a 741 on ±15 V can deliver, and the step the solution uses.
check(() => {
    const ex = /id: 'B1-2-6',[\s\S]*?solution: '([^']*)'/.exec(l4);
    const q = /question: '([^']*)'/.exec(ex[0])[1];
    const out = /delivers a 100(?:\s|&nbsp;)?Hz, (\d+) ?Vpk square wave at its output/.exec(q);
    const amp = /amplifies a 100(?:\s|&nbsp;)?Hz, (\d+) ?Vpk square wave at gain=(\d+)/.exec(q);
    const outPk = out ? +out[1] : amp[1] * amp[2];
    assert(outPk < 15, `1-4 exercise B1-2-6: a ${outPk} V peak output from ±15 V rails`);
    close(+/(\d+) ?V step/.exec(ex[1])[1], 2 * outPk, 0, '1-4 exercise B1-2-6: step size');
});

// SimCheck. Two identical one-pole stages of gain 10: each GBW/10, together
// sqrt(sqrt(2) - 1) of that, against GBW/100 for one stage of 100.
check(() => {
    const src = joined(l4);
    const words = { five: 5, six: 6, seven: 7, ten: 10 };
    const times = /two stages\s+of 10 have about (\w+) times the bandwidth of one stage of 100/.exec(src);
    assert(times, '1-4 SimCheck: the cascade comparison is gone');
    close(words[times[1]], 10 * Math.sqrt(Math.SQRT2 - 1), 0.5, '1-4 SimCheck: two stages of 10 against one of 100');
    assert.doesNotMatch(src, /it is always far\s+below/, '1-4 SimCheck: at small amplitude the full-power bandwidth can pass the corner');
});

// Datasheet figures, typical, from the makers' current datasheets.
// TL072 (TI SLOS080W, July 2025, sections 5.8 and 5.9, TL07xC at ±15 V): SR 20 V/µs,
// GBW 5.25 MHz (3 MHz only for the NS and PS packages and the M grade).
// OPA657 (TI SBOS197F, August 2015, section 6.5 at ±6 V, 25 °C): quiescent current 14 mA.
check(() => {
    const row = part => [...new RegExp(`<td>${part}</td>([\\s\\S]*?)</tr>`).exec(l4)[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
    assert.deepEqual(row('TL072 \\(JFET\\)').slice(0, 3), ['20 V/µs', '5.25 MHz', '1.4 mA'], '1-4 table: TL072');
    assert.equal(row('OPA657')[2], '14 mA', '1-4 table: OPA657 quiescent current');
    assert.match(l4, /A TL072 has SR = 20(?:\s|&nbsp;)?V\/µs/, '1-4 exercise: the TL072 slew rate');
});

// ---------------------------------------------------------------- lesson 12-2
// The shared non-inverting drawing reads rf and rin; any other name is dropped and
// the value is left out of the drawing.
check(() => {
    const kit = fs.readFileSync(path.join(ROOT, 'assets/practical-schematics.js'), 'utf8');
    const keys = /S\.nonInvertingAmp = \(host, \{([^}]*)\}\) =>/.exec(kit)[1]
        .split(',').map(k => k.split('=')[0].trim());
    const calls = [...read('module-01/lesson-02.html').matchAll(/nonInvertingAmp(?:\([^{)]*, |', opts: )\{([^}]*)\}/g)];
    assert(calls.length > 1, '1-2: no non-inverting drawing found');
    for (const [, call] of calls) for (const [, k] of call.matchAll(/(\w+):/g)) assert(keys.includes(k), `1-2: the kit has no option "${k}"`);
    const l12 = read('module-12/lesson-02.html');
    const parts = render('lessons/module-12/lesson-02.html', undefined, true).figures.get('noninv-amp-schematic').spec.parts;
    const kilo = name => +/^(\d+) kΩ$/.exec(parts.find(p => p.label === name).value)[1];
    const expected = +/A non-inverting amplifier uses Rf = 47 ?kΩ and Rg = 10 ?kΩ[\s\S]*?expected: ([\d.]+)/.exec(l12)[1];
    close(1 + kilo('Rf') / kilo('Rg'), expected, 1e-9, '12-2: gain of the drawing against the exercise');
});

// ------------------------------------------------------- a 390 px phone
// A drawing shrinks to its box, so its text shrinks with it.
// The boxes are the widths measured at 390 px: 306 in 1-2's reference row, 340
// for a 1-2 sim-lab drawing, 374 for the 1-3 wave generator and in 12-2. Text
// must be at least 8.95·W/330 px, readable once the drawing is shrunk to 330.
const { labels } = require('./test-grid-figures');
function drawings(file) {
    return [...render('lessons/' + file, undefined, true).figures].map(([id, { spec, svg }]) => {
        const sizes = labels(svg).map(t => t.size);
        assert(sizes.length && sizes.every(Number.isFinite), `${file} #${id}: a drawing with no sized text`);
        return { id, width: spec.width, font: Math.min(...sizes) };
    });
}
function fits(d, box, what) {
    assert(d, `${what}: drawing not found`);
    assert(Math.max(300, d.width) <= box, `${what}: ${d.width} px wide in a ${box} px box on a phone`);
    assert(d.font >= 8.95 * d.width / 330 - 0.05, `${what}: ${d.font} px text in a drawing ${d.width} px wide`);
}

check(() => {
    const d = drawings('module-01/lesson-02.html');
    fits(d.find(x => x.id === 'sch-noninv'), 306, '1-2 reference non-inverting drawing');
    fits(d.find(x => x.id === 'sch-inv'), 306, '1-2 reference inverting drawing');
    const labs = d.filter(x => /^late-\d+$/.test(x.id));   // added after the exercise list, with no name of their own
    assert.strictEqual(labs.length, 4, `1-2: expected 4 sim-lab drawings, found ${labs.length}`);
    labs.forEach((x, i) => fits(x, 340, `1-2 sim lab ${i + 1} drawing`));
});

check(() => {
    const l3 = read('module-01/lesson-03.html');
    const block = /getElementById\('wavegen-schematic'\)[\s\S]*?\n    \}\);/.exec(l3)[0];
    // Drawings read size and anchor. fontSize and textAnchor would be dropped in silence.
    assert.doesNotMatch(block, /fontSize|textAnchor/, '1-3 wave generator: text options the kit ignores');
    // The loop: integrator to comparator, and the square wave back into the integrator.
    const { spec } = render('lessons/module-01/lesson-03.html', undefined, true).figures.get('wavegen-schematic');
    const [int, cmp] = ['Integrator', 'Comparator'].map(n => spec.blocks.find(b => b.label === n));
    const touches = (b, [x, y]) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2;
    assert(spec.wires.some(w => touches(int, w[0]) && touches(cmp, w.at(-1))), '1-3 wave generator: the triangle goes to the comparator');
    assert(spec.wires.some(w => spec.dots.some(d => d[0] === w[0][0] && d[1] === w[0][1]) && touches(int, w.at(-1))), '1-3 wave generator: the square wave returns to the integrator');
    fits(drawings('module-01/lesson-03.html').find(x => x.id === 'wavegen-schematic'), 374, '1-3 wave generator');
});

check(() => {
    const l12 = read('module-12/lesson-02.html');
    assert.doesNotMatch(l12, /grid-template-columns: 1fr 1fr/, '12-2: two fixed columns push the second drawing off a phone screen');
    // The captions, the equations and the drawings have to use one name for each resistor.
    assert.match(l12, /Inverting: Av = -Rf\/Rin</);
    assert.match(l12, /Non-Inverting: Av = 1 \+ Rf\/Rg</);
    const { figures } = render('lessons/module-12/lesson-02.html', undefined, true);
    for (const [id, want] of [
        ['inv-amp-schematic', 'Rf.a Rin.b opamp.in_neg | Rf.b Vout.a opamp.out | Rin.a Vin.a | ground.gnd opamp.in_pos | open opamp.vcc | open opamp.vee'],
        ['noninv-amp-schematic', 'Rf.a Rg.a opamp.in_neg | Rf.b Vout.a opamp.out | Rg.b ground.gnd | Vin.a opamp.in_pos | open opamp.vcc | open opamp.vee']
    ]) {
        const f = figures.get(id);
        assert.equal(paths(f), want, '12-2 ' + id);
        assert(f.spec.width <= 374, `12-2 ${id} is ${f.spec.width} px wide on a phone`);
    }
});

if (failed.length) {
    console.error(failed.map(f => 'FAIL - ' + f).join('\n'));
    process.exit(1);
}
console.log('PASS - op-amp lessons 1-1 to 1-4 and 12-2: loading, virtual ground, lab drawing, difference and feedback gain, ' +
    'integrator size and sign, differentiator phase, marker and phase margin, three-pole curve, overshoot, datasheets, ' +
    'drawings that fit a 390 px phone.');
