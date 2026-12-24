#!/usr/bin/env node
'use strict';

// Technical errors that were live in the lessons and that no other check could
// see: every sum evaluated as written, but the formula, the rule or the source
// was wrong. Expected values here are derived again from the physics, not
// copied from the lesson, so a lesson and its test cannot be wrong together.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { render } = require('./test-diagram-geometry');

const ROOT = path.dirname(__dirname);
const read = f => fs.readFileSync(path.join(ROOT, 'lessons', f), 'utf8');
const text = (lesson, id) => lesson.document.getElementById(id).textContent;
const number = s => parseFloat(String(s).replace('−', '-'));
const close = (got, want, tol, what) =>
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
function change(lesson, id, value, event = 'input') {
    const el = lesson.document.getElementById(id);
    el.value = String(value);
    const listeners = el._listeners.get(event) || [];
    assert(listeners.length, `${id} has no ${event} handler`);
    for (const fn of listeners) fn();
}
const deg = rad => rad * 180 / Math.PI;

// 25-16. Rebuild the loop phase from the zeros and poles the page shows, with
// the power stage as a complex transfer function, and recover the phase margin.
const comp = render('lessons/module-25/lesson-16.html');
function loopPhaseMargin(fcKhz, lUh, cUf, esrMohm) {
    const w = 2 * Math.PI * fcKhz * 1e3, l = lUh * 1e-6, c = cUf * 1e-6, esr = esrMohm * 1e-3;
    // H = (1 + jwRC) / (1 - w²LC + jw·2RC), the lesson's Q with DCR = ESR.
    const num = [1, w * esr * c], den = [1 - w * w * l * c, w * 2 * esr * c];
    const re = num[0] * den[0] + num[1] * den[1], im = num[1] * den[0] - num[0] * den[1];
    const plant = deg(Math.atan2(im, re));
    close(number(text(comp, 'comp-plant')), plant, 0.51, 'power-stage phase');
    const fz = number(text(comp, 'comp-fz')), fp = number(text(comp, 'comp-fp'));
    assert(fz < fcKhz && fp > fcKhz, `zeros ${fz} kHz and poles ${fp} kHz must straddle ${fcKhz} kHz`);
    return 180 + plant - 90 + 2 * deg(Math.atan(fcKhz / fz) - Math.atan(fcKhz / fp));
}
close(loopPhaseMargin(50, 10, 100, 10), 52, 1, 'phase margin at the defaults');
change(comp, 'comp-pm', 60);
close(loopPhaseMargin(50, 10, 100, 10), 60, 1, 'phase margin after the target changes');
change(comp, 'loop-esr', 1);
close(loopPhaseMargin(50, 10, 100, 1), 60, 1, 'phase margin after the power stage changes');

// 13-07. Control-to-output gain has units of V/V only if R is divided by Ri.
const loop = read('module-13/lesson-07.html');
assert.match(loop, /Gvc\(s\) ≈ \(R\/Ri\)/);
assert.doesNotMatch(loop, /Vin × Ri/);

// 05-11. One-collector CMRR from the two small-signal gains.
const pair = render('lessons/module-05/lesson-11.html', undefined, true);
assert(pair.figures.get('dp-equivalent')?.svg, 'Missing compensation capacitor equivalent');
const cmrrDb = (icMa, rtail) => {
    const re = 26 / icMa, rc = 1000;
    return 20 * Math.log10((rc / (2 * re)) / (rc / (2 * rtail + re)));
};
close(number(text(pair, 'cmrr-result')), cmrrDb(1, 100e3), 0.1, 'CMRR calculator');
const pairSource = read('module-05/lesson-11.html');
const answer = id => number(new RegExp(`id: '${id}'[\\s\\S]*?expected: ([\\d.]+)`).exec(pairSource)[1]);
close(answer('M1L3-L3b'), cmrrDb(0.5, 1e3), 0.3, 'resistor-tail exercise');
close(answer('M1L3-L4b'), cmrrDb(0.5, 500e3), 0.3, 'Wilson-tail exercise');
assert.doesNotMatch(pairSource, /2\s*\*\s*gm|2gm|2g<sub>m/);

// 01-05 and 01-09. The 10 °C doubling is FET leakage, not bipolar base current.
const dc = render('lessons/module-01/lesson-05.html');
const ibError = (type, temp) => {
    change(dc, 'dc-type', type, 'change');
    change(dc, 'dc-temp', temp);
    return text(dc, 'dc-err-ib');
};
assert.equal(ibError('bjt', 85), ibError('bjt', 25), 'bipolar bias current must not follow the FET rule');
// 50 pA × 2^6 × 10 kΩ × gain of 10 = 320 µV
assert.match(ibError('jfet', 85), /^320(\.0+)?\s*[µu]V$/);
const bias = read('module-01/lesson-09.html');
const ib = /JFET-input op-amp has IB = 50pA at 25°C[\s\S]*?answer: ([\d.]+)[\s\S]*?unit: "nA"/.exec(bias);
assert(ib, 'the bias-current exercise must ask about a FET input');
close(number(ib[1]), 50e-3 * Math.pow(2, (85 - 25) / 10), 0.01, 'bias-current exercise');

// 10-08. Knee frequency is 0.5/tr; 0.35/tr is the -3 dB bandwidth.
const emi = render('lessons/module-10/lesson-08.html');
assert.match(text(emi, 'emi-bw'), /^500(\.0+)?\s*MHz$/);

// 11-14. Two independent 1% resistors, each with a sensitivity of one half.
const rss = /RSS: ±([\d.]+)%/.exec(read('module-11/lesson-14.html'));
close(number(rss[1]), Math.hypot(0.5, 0.5), 0.005, 'RSS tolerance of an equal divider');

// 22-02. Self-resonance of each listed range at the stated 1 nH.
const emc = read('module-22/lesson-02.html');
const scale = { p: 1e-12, n: 1e-9, 'μ': 1e-6 };
const rows = [...emc.matchAll(/\(([\d.]+)(?: ([pnμ])F)?-([\d.]+) ([pnμ])F\):<\/span><span class="kv-value">SRF ([\d.]+)-([\d.]+) MHz/g)];
assert.equal(rows.length, 4, 'all four capacitor ranges must state their SRF');
for (const [row, lo, loUnit, hi, hiUnit, srfLo, srfHi] of rows) {
    const srf = (value, unit) => 1e-6 / (2 * Math.PI * Math.sqrt(1e-9 * value * scale[unit]));
    const low = srf(hi, hiUnit), high = srf(lo, loUnit || hiUnit);
    close(number(srfLo), low, low * 0.06, `low end of ${row}`);
    close(number(srfHi), high, high * 0.06, `high end of ${row}`);
}

// 10-03. Jitter-limited SNR for 1 ps at a 100 MHz input.
const layout = read('module-10/lesson-03.html');
const snr = /1 ps RMS of jitter, a 100 MHz input cannot do better than about (\d+) dB/.exec(layout);
assert(snr, 'the jitter limit must be tied to input frequency');
close(number(snr[1]), -20 * Math.log10(2 * Math.PI * 100e6 * 1e-12), 0.5, 'jitter-limited SNR');
assert.match(layout, /Hot loop:<\/strong> Minimize area of input cap → high-side switch → low-side switch/);

// 10-01. One bit per transfer on each pin.
for (const [, rate, perPin] of read('module-10/lesson-01.html').matchAll(/Up to (\d+) MT\/s \(([\d.]+) Gbps\/pin\)/g)) {
    close(number(perPin), rate / 1000, 0.001, `per-pin rate at ${rate} MT/s`);
}

// Statements and citations that were wrong, and must not come back.
for (const [file, pattern, why] of [
    ['module-10/lesson-06.html', /Capacitive \(FEXT\)|Inductive \(NEXT\)/, 'both couplings act at both ends'],
    ['module-22/lesson-06.html', /3dB per Octave/, 'a loop rises 12 dB per octave and a cable 6 dB'],
    ['module-05/lesson-24.html', /60V\/µs/, '40 V in 5 ns is 8000 V/µs'],
    ['module-01/lesson-08.html', /LT1028 \(compensated\)/, 'the LT1128 is the unity-gain-stable part'],
    ['module-10/lesson-02.html', /SLVA458/, 'SLVA458 is an inverting-supply note, not current sensing'],
    ['module-10/lesson-03.html', /SLVA458|SLVA372|AN-1368/, 'these notes do not cover the cited topic'],
    ['module-25/lesson-03.html', /Revision 3\.1/, 'USB PD 3.1 is not the current revision']
]) assert.doesNotMatch(read(file), pattern, `${file}: ${why}`);
assert.match(layout, /JESD209-5 \(LPDDR5\)/);

// 03-04. Damping and overshoot for a two-pole loop. With phase margin PM,
// zeta = sin(PM) / (2 sqrt(cos PM)), the closed form of the relation the page
// solves by bisection.
const margin = read('module-03/lesson-04.html');
const zeta = pm => Math.sin(pm / 180 * Math.PI) / (2 * Math.sqrt(Math.cos(pm / 180 * Math.PI)));
const overshoot = z => z >= 1 ? 0 : 100 * Math.exp(-Math.PI * z / Math.sqrt(1 - z * z));
const damping = [...margin.matchAll(/<td>(\d+)&deg;<\/td>\s*<td>([\d.]+)<\/td>\s*<td>(\d+)%<\/td>/g)];
assert(damping.length >= 4, `03-04: read only ${damping.length} rows of the damping table`);
for (const [, pm, z, os] of damping) {
    close(+z, zeta(+pm), 0.02, `03-04 damping ratio at ${pm} degrees`);
    close(+os, overshoot(zeta(+pm)), 1, `03-04 overshoot at ${pm} degrees`);
}
assert.doesNotMatch(margin, /tan\(PM\) \/ 2/, '03-04: tan(PM)/2 is not the damping ratio');
// Two poles, GBW and the second pole in MHz: where the loop gain really is 1.
const crossover = (gbw, p2) => Math.sqrt(p2 * p2 * (Math.sqrt(1 + 4 * gbw * gbw / (p2 * p2)) - 1) / 2);
const realMargin = (gbw, p2) => 90 - deg(Math.atan(crossover(gbw, p2) / p2));
const exercise = (src, start) => +new RegExp(start + '[\\s\\S]*?answer: ([\\d.]+)').exec(src)[1];
close(exercise(margin, 'An op-amp has 60'), overshoot(zeta(60)), 0.5, '03-04 exercise: overshoot at 60 degrees');
close(exercise(margin, 'GBW = 10 MHz and two poles at 100 Hz and 5 MHz'), realMargin(10, 5), 0.5, '03-04 exercise: phase margin');
const buffer = /crossover down to ([\d.]+) MHz\. There the phase margin is (\d+)&deg;, which gives about (\d+)% overshoot/.exec(margin);
assert(buffer, '03-04: the worked buffer must state its real crossover');
close(+buffer[1], crossover(1, 1), 0.01, '03-04 buffer crossover');
close(+buffer[2], realMargin(1, 1), 0.5, '03-04 buffer phase margin');
close(+buffer[3], overshoot(zeta(realMargin(1, 1))), 0.5, '03-04 buffer overshoot');

// 05-12. A Wilson mirror reaches beta*ro/2, half of a cascode, as the
// comparison table and the plot on the same page say.
const mirrors = read('module-05/lesson-12.html');
const wilson = /A Wilson current mirror operates at Iref = 100µA with β = 150 and VA = 100V[\s\S]*?expected: ([\d.]+)/.exec(mirrors);
close(+wilson[1], 150 * (100 / 100e-6) / 2 / 1e6, 0.5, '05-12 Wilson output resistance');
assert.doesNotMatch(mirrors, /Both achieve β×r/, '05-12: a Wilson mirror does not reach the cascode figure');
const [, ofWilson, ofCascode] = [.../<td>Output Impedance<\/td>([\s\S]*?)<\/tr>/.exec(mirrors)[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)]
    .map(m => m[1].replace(/<[^>]+>|\s/g, ''));
assert.equal(ofWilson, '≈β×ro/2', '05-12 table: Wilson output impedance');
assert.equal(ofCascode, '≈β×ro/2', '05-12 table: cascode output impedance');
// The calculator at its defaults: ro = 100 V / 100 µA = 1 MΩ and β = 150.
const mirrorPage = render('lessons/module-05/lesson-12.html');
for (const [type, megohms] of [['simple', 1], ['wilson', 75], ['cascode', 75]]) {
    change(mirrorPage, 'cm-type', type, 'change');
    const shown = text(mirrorPage, 'cm-rout');
    assert.match(shown, /M/, `05-12 calculator, ${type}: ${shown} should be in megohms`);
    close(number(shown), megohms, megohms * 0.01, `05-12 calculator, ${type}`);
}
// Minimum output voltage. In the self-biased cascode as drawn, the top bases
// sit at 2 VBE, so the output device's emitter is at VBE and it needs VCE(sat)
// above that: the same VBE + VCE(sat) as a Wilson. A bipolar cascode with its
// bases held still stops at beta*ro, because r_pi loads the upper emitter;
// gm*ro^2 is the MOSFET result. In the four-transistor mirror the bases are not
// held: Q4's base current returns through the diodes Q3 and Q1, and Q2 copies it,
// so half is left. Every table row about a mirror has to agree.
/** Output resistance of the four-transistor mirror from its small-signal model. */
function mirrorRout(beta, ro, gm, held) {
    const G = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0]);          // nodes a, x, b, out, and the driven side
    const put = (i, j, g) => { if (i !== null && j !== null) G[i][j] += g; };
    const resistor = (i, j, g) => { put(i, i, g); put(j, j, g); put(i, j, -g); put(j, i, -g); };
    const npn = (b, c, e) => {
        resistor(b, e, gm / beta); resistor(c, e, 1 / ro);
        put(c, b, gm); put(c, e, -gm); put(e, b, -gm); put(e, e, gm);
    };
    const [a, x, b, out] = [0, 1, 2, 3];
    npn(a, a, null); npn(a, x, null); npn(b, b, a); npn(b, out, x);
    if (held) { put(a, a, 1e6); put(b, b, 1e6); }
    G[out][4] = 1;                                                 // one ampere into the output
    for (let i = 0; i < 4; i++) {
        const p = G.slice(i).reduce((best, _, k) => Math.abs(G[i + k][i]) > Math.abs(G[best][i]) ? i + k : best, i);
        [G[i], G[p]] = [G[p], G[i]];
        for (let r = 0; r < 4; r++) if (r !== i) { const f = G[r][i] / G[i][i]; for (let k = i; k < 5; k++) G[r][k] -= f * G[i][k]; }
    }
    return G[out][4] / G[out][out];
}
for (const beta of [100, 150, 200]) {
    const ro = 1e6, gm = 100e-6 / 0.025;
    close(mirrorRout(beta, ro, gm, false) / (beta * ro), 0.5, 0.03, `05-12: four-transistor cascode mirror at β = ${beta}`);
    close(mirrorRout(beta, ro, gm, true) / (beta * ro), 1, 0.06, `05-12: cascode with its bases held, at β = ${beta}`);
}
// Its base currents: Q3 and Q4 take one each from Iref, Q1 and Q2 take theirs through Q3, and Q4 loses one more on the way out.
for (const beta of [100, 150, 200]) {
    const ie3 = 1 + 2 / beta, iref = ie3 + 1 / (beta + 1), iout = beta / (beta + 1);
    close((1 - iout / iref) * beta, 4, 0.15, `05-12: base-current error of the cascode mirror at β = ${beta}`);
}
assert.match(mirrors, /<td>β Error<\/td>\s*<td>2\/β<\/td>\s*<td>2\/β²[^<]*<\/td>\s*<td>4\/β/, '05-12 table: base-current errors');
const VBE = 0.65, stacked = VBE + 0.2;
const plain = html => html.replace(/<[^>]+>/g, '').replace(/&beta;/g, 'β').replace(/&asymp;/g, '≈').replace(/&middot;/g, '·').replace(/\s+/g, ' ').trim();
let resistances = 0, voltages = 0;
for (const [, row] of mirrors.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const [name, ...cells] = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => plain(m[1]));
    if (!/^(Wilson|Cascode|Wide-swing Cascode)$/.test(name || '')) continue;
    for (const cell of cells) {
        if (/\bro\b|ro[²·]|× ro/.test(cell)) {
            assert.match(cell, /β/, `05-12 table, ${name}: ${cell}`);
            assert.doesNotMatch(cell, /gm|²/, `05-12 table, ${name}: ${cell}`);
            assert.equal(/\/ ?2/.test(cell), name !== 'Wide-swing Cascode', `05-12 table, ${name}: ${cell}`);
            resistances++;
        }
        const volts = /([\d.]+) ?V(?![A-Z(])/.exec(cell);
        if (volts) {
            if (name !== 'Wide-swing Cascode') close(+volts[1], stacked, 0.06, `05-12 table, ${name}: ${cell}`);
            assert.doesNotMatch(cell, /2 ?VBE/, `05-12 table, ${name}: ${cell} is not 2 VBE`);
            voltages++;
        }
    }
}
assert(resistances >= 5 && voltages >= 5, `05-12: read only ${resistances} resistances and ${voltages} voltages`);
for (const type of ['wilson', 'cascode']) {
    change(mirrorPage, 'cm-type', type, 'change');
    close(number(text(mirrorPage, 'cm-vmin')), stacked, 0.11, `05-12 calculator minimum voltage, ${type}`);
}
const starts = /does not start working until ([\d.]+) V/.exec(text(mirrorPage, 'cmp-note'));
assert(starts, '05-12: the comparison plot must state the cascode minimum voltage');
close(+starts[1], stacked, 0.01, '05-12 plot: cascode minimum voltage');
// At 1 V out every mirror is already working, so each copies about 100 µA less what the bases take.
const b = 150, left = { simple: b / (b + 2), wilson: (b * b + 2 * b) / (b * b + 2 * b + 2), cascode: b * b / (b * b + 4 * b + 2) };
change(mirrorPage, 'cmp-vout', 1);
for (const [type, k] of Object.entries(left)) close(number(text(mirrorPage, 'cmp-i-' + type)), 100 * k, 0.4, `05-12 plot: ${type} current at 1 V`);
// The first calculator, 5 V out. The table beside it gives the cascode an error of 4/β, so it cannot read 99.9%.
for (const [type, k] of Object.entries(left)) {
    change(mirrorPage, 'cm-type', type, 'change');
    const share = k * (type === 'simple' ? 1 + (5 - VBE) / 100 : 1 + (5 - stacked) / (100 * b / 2));
    close(number(text(mirrorPage, 'cm-iout')), 100 * share, 0.06, `05-12 calculator: ${type} output current`);
    close(number(text(mirrorPage, 'cm-accuracy')), 100 * (1 - Math.abs(share - 1)), 0.02, `05-12 calculator: ${type} accuracy`);
}

// A lab must describe the circuit it draws. 05-10: RE is bypassed, and a shorted CB takes the base to 0 V.
const cascodeLab = read('module-05/lesson-10.html');
assert.ok(cascodeLab.includes(String.raw`R_E = 600\,\Omega\) bypassed`), '05-10 lab');
assert.match(cascodeLab, /label: 'CE'/, '05-10 draws the capacitor across RE');
assert.doesNotMatch(cascodeLab, /change the DC voltage at all/, '05-10: a shorted CB does change the DC voltage');
// 05-02: the drawn divider has to give the 1 mA the example starts from.
const ce = read('module-05/lesson-02.html'), kohm = name => +new RegExp(`label: '${name}', value: '(\\d+) kΩ'`).exec(ce)[1] * 1e3;
{
    const r1 = kohm('R1'), r2 = kohm('R2'), rth = r1 * r2 / (r1 + r2);
    close(150 * (10 * r2 / (r1 + r2) - 0.675) / (rth + 151 * kohm('RE')) * 1e3, 1, 0.05, '05-02 collector current in mA');
}
// 05-11: 2% between the load resistors, read between the two collectors.
{
    let lo = 0, hi = 5; const vt = 25.85;
    for (let i = 0; i < 60; i++) { const v = (lo + hi) / 2, i1 = 1 / (1 + Math.exp(v / vt)); i1 * 5.1 < (1 - i1) * 5 ? hi = v : lo = v; }
    const said = /input offset voltage of 50&nbsp;mV\/97 = ' \+\s*'([\d.]+)&nbsp;mV/.exec(read('module-05/lesson-11.html'));
    assert(said, '05-11: offset voltage'); close(+said[1], lo, 0.02, '05-11: offset voltage in mV');
}
// 14-06 is a flyback, so the secondary starts at ground. 14-12: the gate supply is not the rail that M1 discharges.
assert.match(read('module-14/lesson-06.html'), /<td class="mono">L2<\/td>.*between ground and <span class="mono">sec_a/, '14-06 secondary polarity');
assert.doesNotMatch(read('module-14/lesson-12.html'), /pulls the gate of M1 up to V_RAIL/, '14-12 gate supply');
// A high-side N-channel FET with a low gate is a follower. It is not hard off.
for (const f of ['module-06/lesson-26.html', 'module-19/lesson-11.html']) assert.doesNotMatch(read(f), /hard off|Hard off/, f + ': high-side N-channel');
// 02-03: with equal capacitors a unity-gain Sallen-Key lowpass cannot pass Q = 0.5.
assert.doesNotMatch(read('module-02/lesson-03.html'), /Butterworth lowpass at fc = 1kHz with C1 = C2/, '02-03 exercise');

// 01-04 and 01-07. LM358 figures from TI's datasheets: SLOS068AB (October 2024), section 5.7, for the
// LM358; SNOSBT3J (March 2022) for the older LM358-N. Neither guarantees a CMRR or PSRR better than 65 dB,
// and only the LM358A has a maximum drift (20 µV/°C).
const slew = read('module-01/lesson-04.html');
const row358 = /<td>LM358<\/td>\s*<td class="mono">([^<]*)<\/td>\s*<td class="mono">([^<]*)<\/td>\s*<td class="mono">([^<]*)<\/td>/.exec(slew);
assert(row358, '01-04: no LM358 row');
assert.deepEqual(row358.slice(1), ['0.3 V/µs', '0.7 MHz', '0.35 mA'], '01-04: LM358 slew rate, bandwidth and current per amplifier');
assert(/LM358 \(0\.35 mA per amplifier\)/.test(slew) && !/0\.5mA/.test(slew), '01-04: selection guide current');
const sheet = read('module-01/lesson-07.html'), lm358 = /name: 'LM358 class',([\s\S]*?)\}/.exec(sheet);
assert(lm358, '01-07: no LM358 class');
const lmPair = k => new RegExp(k + ':\\s*\\[([^\\]]+)\\]').exec(lm358[1])[1].split(',').map(Number);
assert.deepEqual([lmPair('cmrr'), lmPair('psrr')], [[85, 65], [100, 65]], '01-07: LM358-N CMRR and PSRR, typical and minimum');
assert(/driftNote: '[^']*LM358A[^']*'/.test(lm358[1]) && /P\.driftNote/.test(sheet), '01-07: the worst-case drift must say it is the LM358A figure');
assert(/<td>250 nA<\/td><td>85 typ \/ 65 min dB<\/td>/.test(sheet), '01-07: table CMRR of the LM358 class');

// 05-11 Lab 4. The build table has to bias and amplify. At each level of its input pulse the output must
// settle at 1 + RF/RI times that level, with every loop transistor out of saturation.
{
    const N = require('./netlist'), OP = require('./solve-op');
    const rows = N.tablesIn(read('module-05/lesson-11.html')).find(t => t.some(r => r[0] === 'ITAIL1') && t.some(r => r[0] === 'Q7'));
    assert(rows, '05-11 Lab 4: no build table');
    const drive = rows.find(r => r[0] === 'VIN+');
    const levels = /pulse (-?[\d.]+) V to \+?(-?[\d.]+) V/.exec(drive[2].replace(/−/g, '-'));
    assert(levels, '05-11 Lab 4: the input must be a pulse, or a transient run shows no slewing');
    const ohms = part => N.magnitude(rows.find(r => r[0] === part)[2]);
    const gain = 1 + ohms('RF') / ohms('RI');
    for (const level of levels.slice(1).map(Number)) {
        const p = N.parse(rows.map(r => r === drive ? [r[0], r[1], level + ' V DC', r[3]] : r), 'op');
        assert(!p.error, '05-11 Lab 4: ' + p.error);
        const r = OP.operatingPoint(p.parts, N.nodeIndex(p.parts));
        assert(r && !OP.absurdity(p.parts, r.v), `05-11 Lab 4 has no usable operating point at ${level} V in`);
        close(r.v.out, gain * level, 0.05, `05-11 Lab 4 output at ${level} V in`);
        for (const line of OP.devices(p.parts, r.v)) if (/^\s*Q[1-5]\s/.test(line)) assert(!/saturated|\[off\]/.test(line), '05-11 Lab 4: ' + line.trim());
    }
}

// Six older lessons with a calculator, a worked example and a typed question each. Every number is
// worked out again here from the values in the text, and each calculator runs with its own defaults
// and with the changed values that the page asks for.
{
    const words = file => read(file).replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    const holds = (file, ...lines) => { const t = words(file); for (const l of lines) assert(t.includes(l), file + ' does not say: ' + l); };
    const typed = (file, id) => {
        const block = read(file).split("id: '" + id + "'")[1];
        assert(block, file + ' has no question ' + id);
        return Number(/(?:expected|correctAnswer): ([\d.]+),/.exec(block.split('explanation:')[0])[1]);
    };
    const set = (page, values) => { for (const [id, v] of Object.entries(values)) page.document.getElementById(id).value = String(v); };
    const shown = (page, id) => page.document.getElementById(id).innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const near = (got, want, what) => close(got, want, Math.abs(want) * 0.005, what);
    // The number that the page prints after a label, in base units.
    const scale = { p: 1e-12, n: 1e-9, 'µ': 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9 };
    const printed = (page, id, label) => {
        const rest = shown(page, id).split(label)[1];
        assert(rest !== undefined, id + ' does not print: ' + label);
        const m = /^[^\d−-]*([\d.]+) ?([pnµmkMG]?)(?=[A-Za-zΩ°%])/.exec(rest);
        assert(m, id + ' prints no number after: ' + label);
        return Number(m[1]) * (scale[m[2]] || 1);
    };

    // 19-03. The time from 30% to 70% of an RC edge is ln(0.7/0.3) RC, from 10% to 90% it is ln(9) RC.
    {
        const file = 'module-19/lesson-03.html', page = render('lessons/' + file);
        const max = (t, c, a = 0.3) => t / (Math.log((1 - a) / a) * c);
        near(max(300e-9, 120e-12), 2950, '19-03 largest pull-up');
        near((3.3 - 0.4) / 3e-3, 967, '19-03 smallest pull-up');
        near(0.8473 * 2200 * 120e-12, 224e-9, '19-03 edge with 2.2 kΩ');
        near(0.8473 * 1e4 * 120e-12, 1017e-9, '19-03 edge with 10 kΩ');
        near(2.9 / 2200, 1.32e-3, '19-03 current when low');
        near(max(300e-9, 400e-12), 885, '19-03 largest pull-up at 400 pF');
        near(typed(file, 'pullup-max'), max(1e-6, 250e-12), '19-03 typed answer');
        near(printed(page, 'od-results', 'Smallest Rp (sink current):'), 2.9 / 3e-3, '19-03 printed minimum');
        near(printed(page, 'od-results', 'Largest Rp (rise time):'), max(300e-9, 120e-12), '19-03 printed maximum');
        near(printed(page, 'od-results', 'Middle of the range:'), Math.sqrt(2.9 / 3e-3 * max(300e-9, 120e-12)), '19-03 printed middle');
        assert.match(shown(page, 'od-results'), /Any value between/, '19-03 defaults');
        set(page, { 'od-span': '10' });
        page.context.calculatePullUp();
        near(printed(page, 'od-results', 'Largest Rp (rise time):'), max(300e-9, 120e-12, 0.1), '19-03 with 10% to 90%');
        set(page, { 'od-span': '30', 'od-cbus': '400pF' });
        page.context.calculatePullUp();
        near(printed(page, 'od-results', 'Largest Rp (rise time):'), max(300e-9, 400e-12), '19-03 printed at 400 pF');
        assert.match(shown(page, 'od-results'), /Middle of the range: none.*No resistor fits/, '19-03 at 400 pF');
        holds(file, '0.7 × 3.3 = 2.31 V', '(3.3 − 0.4) / 3 mA = 967 Ω', '300 ns / (0.8473 × 120 pF) = 2.95 kΩ', '0.8473 × 2.2 kΩ × 120 pF = 224 ns', 'At 400 pF the largest resistor would be 885 Ω.', 'two boards each bring a pull-up of 1.5 kΩ, they act as one of 750 Ω',
            'Stay away from both limits, because the supply and the resistor have tolerances.', 'At 100 kHz and 400 kHz the I²C rules allow at most 400 pF on one bus.',
            'NXP wants a high line to stay above 0.9 × the supply.', '0.33 V / 80 µA = 4.1 kΩ', 'I also measure the low level, because every board may bring its own pull-up.', 'If the low level is too high, I remove some of the pull-ups.');
        // NXP UM10204, table 10: 10 µA for each pin, a high from 0.7 of the supply, and a margin of 0.2 on top.
        near((1 - 0.7 - 0.2) * 3.3 / (8 * 10e-6), 4125, '19-03 pull-up for eight chips');
        assert(max(1e-6, 50e-12) > 4125 && max(1e-6, 100e-12) > 4125, '19-03 the leakage limit comes first on a short, slow bus');
        assert.doesNotMatch(read(file), /Any value between the (two )?limits works/, '19-03 has a third limit');
    }

    // 07-07. Charge that leaves the bootstrap capacitor in one period, and ten times the gate capacitance.
    {
        const file = 'module-07/lesson-07.html', page = render('lessons/' + file);
        const charge = (qg, leak, iq, f, d) => qg + leak * d / f + iq / f;
        const q = charge(80e-9, 20e-6, 100e-6, 20e3, 0.9);
        near(q, 85.9e-9, '07-07 charge');
        near(q / 0.5, 172e-9, '07-07 capacitor for the droop');
        near(10 * 80e-9 / 11.4, 70.2e-9, '07-07 rule of ten');
        near(q / 220e-9, 0.39, '07-07 droop with 220 nF');
        near(3 * 2.2 * 220e-9, 1.45e-6, '07-07 charging time');
        near(220e-9 * 0.5 / 120e-6, 0.92e-3, '07-07 one long pulse');
        near(typed(file, 'bs-size'), charge(45e-9, 10e-6, 200e-6, 10e3, 0.8) / 0.3 * 1e9, '07-07 typed answer');
        for (const [label, want] of [['Leakage while the switch is on', 0.9e-9], ['Charge for the driver', 5e-9], ['Total charge per period', q], ['Smallest Cboot for this droop', q / 0.5], ['Ten times the gate capacitance', 800e-9 / 11.4],
            ['Highest charging current, first charge', 11.4 / 2.2], ['Three time constants to charge', 3 * 2.2 * q / 0.5], ['Shortest time that the lower switch is on', 5e-6]]) near(printed(page, 'bs-results', label), want, '07-07 ' + label);
        assert.match(shown(page, 'bs-results'), /11\.4 V and 10\.9 V/, '07-07 voltages');
        assert.doesNotMatch(shown(page, 'bs-results'), /too short a time/, '07-07 defaults need no warning');
        set(page, { 'bs-qg': '50nC' });
        page.context.calculateBootstrap();
        near(printed(page, 'bs-results', 'Charge for the gate'), 50e-9, '07-07 with 50nC typed');
        near(printed(page, 'bs-results', 'Smallest Cboot for this droop'), charge(50e-9, 20e-6, 100e-6, 20e3, 0.9) / 0.5, '07-07 capacitor with 50nC typed');
        set(page, { 'bs-qg': '80n', 'bs-duty': '0.99' });
        page.context.calculateBootstrap();
        assert.match(shown(page, 'bs-results'), /too short a time/, '07-07 at 99% duty');
        set(page, { 'bs-duty': '1' });
        page.context.calculateBootstrap();
        assert.match(text(page, 'bs-results'), /duty cycle must lie between 0 and 1/, '07-07 at 100% duty');
        assert.doesNotMatch(read(file), /Voltage rating: > Vbus/, '07-07 the capacitor does not see the bus');
        holds(file, 'the gate needs 59 V', '220 nF × 0.5 V / 120 µA = 0.92 ms', 'Together 85.9 nC.', 'C = Q / V = 85.9 nC / 0.5 V = 172 nF', 'The lower switch must come on first', 'The diode has to block the bus while the upper switch is on',
            'After three time constants 95% of the missing charge is back.', 'For the TI driver UCC27710 this limit is 8.3 V at most.', 'a droop of 3.1 V would already reach it', 'Silicon Schottky diodes end at about 200 V.',
            'check in the data sheet that the part still has 172 nF at 11.4 V', 'The capacitor charges only while VS is low.', '5.2 A in the example below, for about a microsecond. The average is less than 2 mA');
        near(1 - Math.exp(-3), 0.95, '07-07 three time constants');
        near(12 - 0.6 - 8.3, 3.1, '07-07 droop that reaches the lockout');
        assert(q * 20e3 < 2e-3, '07-07 average current of the diode');
        assert.match(shown(page, 'bs-results') + read(file), /is above the undervoltage limit of your driver/, '07-07 names the lockout');
        assert.doesNotMatch(read(file), /< 0\.5V|1-10A typical|10-1000nC|Schottky preferred/, '07-07 figures without a source');
    }

    // 17-12. Speed gives the largest Cf. The flat response of a second-order loop, Q = 0.707, gives the other one.
    {
        const file = 'module-17/lesson-12.html', page = render('lessons/' + file);
        const flat = Math.sqrt(100e-12 / (Math.PI * 5e3 * 50e6));
        const largest = 8e-6 / Math.log(65536) / 5e3;
        near(10 / 65536, 152.6e-6, '17-12 one step');
        near(Math.log(65536), 11.09, '17-12 time constants');
        near(largest, 144e-12, '17-12 largest Cf');
        near(flat, 11.3e-12, '17-12 Cf for a flat response');
        // Q from the loop itself: P1 = 1/(2π Rf Cf) and F0 = √(GBP/(2π Rf Cs)).
        near((1 / (2 * Math.PI * 5e3 * flat)) / Math.sqrt(50e6 / (2 * Math.PI * 5e3 * 100e-12)), Math.SQRT1_2, '17-12 Q');
        near(Math.log(65536) * 5e3 * 22e-12, 1.22e-6, '17-12 settling with 22 pF');
        near(typed(file, 'dout4'), 2e-6 / Math.log(2 * 4096) / 2500 * 1e12, '17-12 typed answer');
        assert(read(file).includes('A 12-bit DAC works into Rf = 2.5 kΩ with Cf across it. The output settles like a charging capacitor, with the time constant Rf × Cf. In the 2 µs after a full-scale step it must come within half an LSB of its final value.'), '17-12 the question gives the model and all numbers');
        const out = shown(page, 'dout-results');
        near(printed(page, 'dout-results', 'Largest Cf that still settles in time:'), largest, '17-12 printed largest Cf');
        near(printed(page, 'dout-results', 'Cf for a flat response:'), flat, '17-12 printed Cf for a flat response');
        near(printed(page, 'dout-results', 'with a bandwidth of'), Math.sqrt(50e6 / (2 * Math.PI * 5e3 * 100e-12)), '17-12 printed bandwidth');
        assert.match(out, /more than 1\.25 V\/µs\. This is the bare minimum\. Add the time for slewing to the time for settling/, '17-12 slew rate');
        close(10 / (8e-6 - Math.log(65536) * 5e3 * 22e-12) / 1e6, 1.5, 0.05, '17-12 slew rate with 22 pF');
        near(100e-9 * 5e3 / (10 / 65536), 3.28, '17-12 steps of error from the input current');
        // The noise of a resistor behind one pole is √(kT/C).
        near(number(/Noise of Rf alone, with the largest Cf: ([\d.]+)/.exec(out)[1]), Math.sqrt(1.38e-23 * 300 / largest) * 1e6, '17-12 noise');
        assert.match(out, /Choose a value between/, '17-12 has a range');
        set(page, { 'dout-rate': '5M' });
        page.context.calculateDACOutput();
        assert.match(shown(page, 'dout-results'), /No capacitor fits/, '17-12 at 5 MSPS');
        holds(file, '10 V / 65,536 = 152.6 µV', '8 µs / 11.09 = 721 ns', '√(100 pF / (π × 5 kΩ × 50 MHz)) = 11.3 pF', '11.09 × 110 ns = 1.2 µs', 'use an amplifier that is stable at a gain of 1',
            '10 V / 6.8 µs = 1.5 V/µs. Take several times more.', '100 nA × 5 kΩ = 0.5 mV, more than three steps', 'The capacitance of many DACs changes with the code', 'Output = Vref × code / 2N, for N bits');
        for (const bad of [{ 'dout-cs': '0' }, { 'dout-rate': '0' }, { 'dout-bits': '0' }]) {
            const other = render('lessons/' + file);
            set(other, bad);
            other.context.calculateDACOutput();
            assert.match(text(other, 'dout-results'), /^Enter positive values/, '17-12 with ' + JSON.stringify(bad));
        }
    }

    // 19-07. A straight line through the two loads of the SN74HC245 data sheet (4.5 V, 25 °C, longest delay).
    {
        const file = 'module-19/lesson-07.html', page = render('lessons/' + file);
        const delay = (c, a = 21, b = 27) => a + (c - 50) * (b - a) / 100;
        near(delay(20 * 5 + 20), 25.2, '19-07 delay');
        near(delay(120, 26, 34), 31.6, '19-07 delay over temperature');
        near(typed(file, 'fanout-delay'), delay(12 * 6 + 28), '19-07 typed answer');
        assert.match(shown(page, 'fo-results'), /Fan-out by current alone: 6000 loads.*Load of 20 inputs: 120 pF.*25\.2 ns\. /, '19-07 defaults');
        assert.doesNotMatch(shown(page, 'fo-results'), /rough guess/, '19-07 defaults lie between the two loads');
        // 50 pF and 150 pF are the two loads of the data sheet, so neither is outside.
        for (const [n, trace, load, ns] of [['10', '0', '50', '21\\.0'], ['6', '20pF', '50', '21\\.0'], ['26', '20pF', '150', '27\\.0'], ['30', '0', '150', '27\\.0']]) {
            const two = render('lessons/' + file);
            set(two, { 'fo-n': n, 'fo-ctrace': trace });
            two.context.calculateFanOut();
            assert.match(shown(two, 'fo-results'), new RegExp('Load of ' + n + ' inputs: ' + load + ' pF.*' + ns + ' ns\\. '), '19-07 with ' + n + ' inputs');
            assert.doesNotMatch(shown(two, 'fo-results'), /rough guess/, '19-07: ' + load + ' pF is a load of the data sheet');
        }
        set(page, { 'fo-n': '60' });
        page.context.calculateFanOut();
        assert.match(shown(page, 'fo-results'), /Load of 60 inputs: 320 pF.*37\.2 ns.*rough guess/, '19-07 with 60 inputs');
        assert.doesNotMatch(read(file), /40µA for IIL|>4 loads|24mA\+/, '19-07 figures without a source');
        holds(file, '20 × 5 pF + 20 pF = 120 pF', '21 ns + 70 × 0.06 ns = 25.2 ns', '26 ns and 34 ns, and the same steps give 31.6 ns', 'the data sheet gives at most 50 ns, with a load of 50 pF', 'A bus pin such as A1 may draw 5 µA. That still allows 1,200.', 'at most 12 ns at 50 pF and 42 ns at 150 pF', 'Strong driver with a series resistor');
        assert.equal(6e-3 / 5e-6, 1200, '19-07 bus pins');
        assert.doesNotMatch(read(file).replace(/SN74HC245/g, ''), /74HC245/, '19-07 the numbers belong to the TI part');
    }

    // Key statements of the six pages, word for word. A changed meaning has to change the test too.
    for (const [file, ...lines] of [
        ['module-07/lesson-06.html', 'The two switches of one leg must never be on together, because they would short the supply to ground.', 'With all gates off, the motor current still flows for a moment, through two diodes and back into the supply.', 'Q1 and Q4 apply positive voltage from left to right. Q3 and Q2 reverse it.',
            'the switching loss at ' + (12 * 8 * 50e-9 * 20e3 * 1e3).toFixed(0) + ' mW for 12 V, 8 A and 20 kHz', 'The gap must cover the real turn-off time and the difference between the delays of the two switches.', 'At standstill only the resistance of the winding is left.', 'The switching loss and the share of the dead time both grow with the frequency.', 'because a half-open MOSFET has a high resistance', 'The supply needs a capacitor that can take this energy.', 'One leg then turns its upper and its lower switch on in turn, ' + (20e3).toLocaleString('en-US') + ' times per second at 20 kHz. The other leg stays as it is.', 'The share of each period in which the motor gets the supply voltage is the duty cycle.', 'Each MOSFET also has a diode inside that conducts from source to drain.', 'That is 12 V × 8 A × 50 ns × 20 kHz.', 'Hot, each switch has 1.5 × 15 = ' + 1.5 * 15 + ' mΩ.'],
        ['module-07/lesson-07.html', 'The more current the gate driver gives, the faster that goes. An upper N-channel MOSFET also needs a gate voltage above the supply of the bridge', 'With a bus of 48 V and a gate drive of 11 V, the gate needs ' + (48 + 11) + ' V.', 'About 1 ms at most. The time is C × V / I = 220 nF × 0.5 V / 120 µA = ' + (220e-9 * 0.5 / 120e-6 * 1e3).toFixed(2) + ' ms. This leaves out the charge for the gate. With the 80 nC of the box below, only ' + ((220e-9 * 0.5 - 80e-9) / 120e-6 * 1e3).toFixed(2) + ' ms are left.', 'works only while the bridge keeps switching',
            'With a duty cycle of 100% it is never refilled. Then you need a charge pump or an isolated supply.', 'It turns the upper switch off when VB − VS gets too low, even if the input says on.', 'Many ceramic capacitors lose capacitance when a DC voltage is across them', 'nothing refills it while the upper switch is on', 'The capacitor sits between VB and VS and moves up and down with them. It sees about 12 V in normal operation.',
            'Silicon Schottky diodes end at about 200 V. Above that use an ultrafast diode', 'To turn QH on, it connects HO to VB. To turn QH off, it connects HO to VS. LO drives QL, the lower switch.', 'Cboot keeps its voltage, so VB rises with VS.', 'A charge pump has its own oscillator, so it supplies VB even when the bridge does not switch.', 'The diode leaves 12 − 0.6 = ' + (12 - 0.6).toFixed(1) + ' V for the capacitor.', 'The nearly flat section is the Miller plateau. The drain voltage changes during this time.', 'Turns the switch off when its gate drive gets too low', 'usually gives less than that on the plateau, so the real edge takes longer'],
        ['module-09/lesson-09.html', 'The later edge runs through the faster chain and catches up by ' + (30 - 20) + ' ps in each cell.', 'takes two edges that overlap in time and mixes them', 'Then the line takes exactly one period.', 'The input clock goes to the phase detector and into the delay line. The two arrows between the boxes carry only the correction.', 'Count the cells until it has caught up. Each one stands for ' + (30 - 20) + ' ps.', 'so the shift is 416 / 1,250 × 360° = ' + (416 / 1250 * 360).toFixed(1) + '°', 'An output edge always comes after the input edge that caused it.', 'Many PLLs use a ring of such cells as their oscillator.', 'It is not a delay line, because it does not delay every frequency by the same time.', 'The phase detector compares the edge that comes out with the edge that goes in.', 'If it also includes ' + 2 * 1e9 / 100e6 + ' ns, the loop may settle there. That is a false lock.', 'steers only a delay, so its output has the same frequency as its input', 'the jitter of the input clock passes through',
            'No chip may ever reach two periods, or 2,500 / 64 = 39 ps per cell. Otherwise the line could settle there.', 'The edges line up again, but every step is twice as large as planned.', 'it makes the line ever shorter, down to its limit', 'The loop only sets the sum of all cells. If single cells differ, the 90° output is off even in lock.', 'It does not clean it.', 'so the noise of its cells does not build up from period to period', 'A simple DLL cannot make a new frequency'],
        ['module-17/lesson-12.html', 'The time constant is Rf × Cf. A large Cf is slow. A Cf that is too small lets the amplifier ring', 'In each time constant the error shrinks to ' + (100 / Math.E).toFixed(0) + '%. It has to shrink to 1/65,536, and ln(65,536) = ' + Math.log(65536).toFixed(2) + '.', 'only then does it settle like a charging capacitor. So add both times.', 'A larger Cf lets less noise through, but it leaves less time for slewing.', 'The formula for the flat response needs Cs much larger than Cf.',
            'One LSB at 16 bits is ' + (100 / 65536).toFixed(4) + '% of full scale. If the data sheet stops at a larger error, measure.', 'Cf makes it lower and wider, but does not remove it.', 'Then the offset voltage of the amplifier makes a different error at each code.', 'The calculator shows only ' + (10 / 8).toFixed(2) + ' V/µs, because it gives all 8 µs to the slewing.', 'The switches in the DAC do not all change at the same moment, so for a moment the output belongs to a wrong code.', 'The logarithm works because 37% is 1/e.', 'It is called Cs, and the drawing does not show it.', 'The time constant is 5 kΩ × 22 pF = ' + 5 * 22 + ' ns', 'At 1.5 V/µs almost nothing is left over.', 'The DAC capacitance and the amplifier bandwidth set how small Cf may be.', 'Their area in nV·s is called glitch energy', 'The output can supply only a limited current'],
        ['module-19/lesson-03.html', 'can only pull the line low, and a resistor pulls it up again. That is slower, but several outputs can share one line.', 'If the resistor is too small, the driver cannot pull the line low enough. If it is too large, the line rises too slowly', 'The edge takes 0.8473 × 10 kΩ × 120 pF = ' + Math.round(Math.log(7 / 3) * 1200).toLocaleString('en-US') + ' ns', 'needs ' + Math.log(0.7 / 0.3).toFixed(4) + ' × R × C to go from 30% to 70%. The number is ln(0.7 / 0.3).',
            'From 10% to 90% the same edge takes ' + Math.log(9).toFixed(1) + ' × R × C.', 'A smaller resistor gives faster edges. A larger one saves power.', 'The line goes high only when all four let go.', 'The bus is high only if all three let go. This is called a wired AND. If a low bus means a request, any one of them can make it. This is called a wired OR.', 'The part that is still missing shrinks from 70% to 30%.', 'An input needs only 0.7 × the supply, and the rest is a margin against noise.', 'The rising edge. Each device and its wiring add capacitance, so the same pull-up needs longer.', 'I lower the resistor, but not below the value that the weakest driver can pull low.', 'No (one can drive high while another drives low)'],
        ['module-19/lesson-07.html', 'An open-drain output needs a pull-up resistor.', '10, because 10 × 5 pF = ' + 10 * 5 + ' pF. So the capacitance counts long before the current does.', 'More inputs make the edge later.', 'Far outside them it is only a rough guess.', 'A trace counts as long when the edge takes less time than the signal needs there and back.', 'It already shows on a somewhat shorter trace, so lesson 10-6 starts to check at two thirds of this length.', 'It can still destroy the buffer, so check the largest output current in its data sheet', 'An LED or a resistor to ground needs current all the time.', 'I switch the first one off, wait for its longest disable time, and only then switch the second one on.',
            'Hi-Z means that the output lets go of the line. A transceiver connects two buses and drives in one direction at a time.', 'Fan-out is the number of inputs that one output can drive.', 'Between two supply voltages use a buffer with two supplies.', 'The output of a buffer always changes a little later than its input.', 'Output current when high (IOH)', 'Current of one input when low (IIL)', 'Against reflections slower edges also help']
    ]) holds(file, ...lines);

    // 07-06. Losses of the bridge, and the time in which the diodes conduct.
    {
        const file = 'module-07/lesson-06.html', page = render('lessons/' + file);
        const diode = (v, i, t, f) => 2 * v * i * t * f;
        near(2 * 64 * 0.015, 1.92, '07-06 cold'); near(1.92 * 1.5, 2.88, '07-06 hot');
        near(2 * 8 * 0.0225, 0.36, '07-06 drop'); near(12 - 0.36, 11.64, '07-06 motor voltage');
        close(diode(0.8, 8, 200e-9, 20e3), 0.051, 0.0005, '07-06 diode loss');
        near(2 * 200e-9 * 20e3, 0.008, '07-06 dead time'); near(2 * 200e-9 * 200e3, 0.08, '07-06 dead time at 200 kHz');
        near((12 / 0.5) ** 2 / 8 ** 2, 9, '07-06 heat at standstill');
        near(typed(file, 'hb4'), diode(0.7, 10, 150e-9, 25e3) * 1e3, '07-06 typed answer');
        const loss = 2 * 25 * 0.01 + 24 * 5 * 20e3 * 50e-9;
        assert(shown(page, 'hb-results').includes('Efficiency (at 50% duty) ' + (60 / (60 + loss) * 100).toFixed(1) + '%'), '07-06 efficiency counts every loss it shows');
        assert.doesNotMatch(read(file), /regenerative braking|Turn both high-side switches on/, '07-06 brake question');
        holds(file, '12 V / 30 mΩ = 400 A', '2 × 0.8 V × 8 A × 200 ns × 20 kHz = 51 mW', 'With 12 V and 0.5 Ω that is 24 A', 'back into the supply until the winding has given up its energy',
            'Only one leg switches, and the other one stays as it is. In each period there are two pauses.', 'With both lower switches on, the current only circulates.', 'or when the duty cycle suddenly drops. Then the motor feeds energy back into the supply.',
            'current at standstill, or the current limit of the driver', 'because the other causes grow with the motor current, and here it is small', 'Use this value and the switching loss for the heat sink.');
        assert.match(read(file), /question: 'Only one leg of a bridge switches, at 25 kHz/, '07-06 the question says which legs switch');
        assert.doesNotMatch(read(file), /2 × Im|idRating|stack complementary|Rail-to-rail swing/, '07-06 a rating below its own standstill current');
        // Running at 8 A the motor makes 11.64 V - 8 A × 0.5 Ω. Shorted, it drives more than 8 A. At 6 V it drives current back.
        const emf = 11.64 - 8 * 0.5;
        assert(emf / (0.5 + 2 * 0.0225) > 8 && (6 - emf) / 0.5 < 0, '07-06 braking');
        for (const bad of [{ 'hb-im': '0' }, { 'hb-rds': '0' }]) {
            const other = render('lessons/' + file);
            set(other, bad);
            other.context.calculateHBridge();
            assert.match(text(other, 'hb-results'), /^Enter positive values/, '07-06 with ' + JSON.stringify(bad));
        }
    }

    // 09-09. Delay as a part of the period, and the range of a line that must span exactly one period.
    {
        const file = 'module-09/lesson-09.html', page = render('lessons/' + file);
        const shift = (ps, f) => ps * 1e-12 * f * 360;
        near(shift(16 * 20, 800e6), 92.2, '09-09 nominal'); near(shift(16 * 14, 800e6), 64.5, '09-09 fast');
        near(shift(16 * 26, 800e6), 119.8, '09-09 slow'); near(shift(20, 800e6), 5.76, '09-09 one cell');
        near(shift(16 * 1250 / 64, 800e6), 90, '09-09 quarter tap');
        const cell = 1250 / 64;
        close(cell / 14 - 1, 0.40, 0.006, '09-09 the fast chip needs longer cells'); close(1 - cell / 26, 0.25, 0.006, '09-09 the slow chip needs shorter cells');
        close(2500 / 64, 39, 0.1, '09-09 two periods'); assert(26 * 1.4 < 2500 / 64, '09-09 the slow chip with the same 40% stays below two periods');
        near(typed(file, 'dly4'), shift(40 * 35, 250e6), '09-09 typed answer');
        near(printed(page, 'dly-results', 'Longest delay, all stages'), 1600e-12, '09-09 longest delay');
        near(printed(page, 'dly-results', 'Lowest clock that the line can delay by one full period'), 1 / 1600e-12, '09-09 lowest clock');
        set(page, { 'dly-base': '26', 'dly-stages': '16', 'dly-target': '416', 'dly-freq': '800M' });
        page.context.calculateDelay();
        assert.match(shown(page, 'dly-results'), /Actual delay 416\.0 ps.*Phase shift 119\.8°/, '09-09 the guess');
        assert.match(read(file), /A smaller step can come closer to the target\./, '09-09: the error can already be zero with a coarse step');
        assert.doesNotMatch(read(file), /Max supported frequency/, '09-09 a longer line does not limit the clock');
        holds(file, '312.5 / 20 = 15.6. Take 16 cells. They give 320 ps, or 92.2°.', 'so its delay must grow by 40%', 'so its delay must shrink by 25%', '2,500 / 64 = 39 ps per cell', 'One cure is to ignore the first input edge.', 'start the loop from the shortest delay and ignore the first input edge', 'Vernier delay line has two chains', 'or VCDL');
        assert.doesNotMatch(read(file), /896 ps/, '09-09 the spread between chips is not the range of one chip');
        for (const bad of [{ 'dly-base': '0' }, { 'dly-stages': '0' }, { 'dly-freq': '0' }]) {
            const other = render('lessons/' + file);
            set(other, bad);
            other.context.calculateDelay();
            assert.match(text(other, 'dly-results'), /^Enter positive values/, '09-09 with ' + JSON.stringify(bad));
        }
    }
}

// The header comment in curriculum.js must match the catalogue below it.
const catalogue = fs.readFileSync(path.join(ROOT, 'assets/curriculum.js'), 'utf8');
const CURRICULUM = new Function('window', 'document', 'localStorage',
    catalogue + '\n;return window.CURRICULUM;')({}, undefined, undefined);
const stated = /(\d+) Modules, (\d+) Lessons/.exec(catalogue);
assert.deepEqual([+stated[1], +stated[2]],
    [CURRICULUM.modules.length, CURRICULUM.modules.reduce((n, m) => n + m.lessons.length, 0)]);

console.log('PASS - loop compensation, CMRR, bias current, knee frequency, SRF, jitter, LM358 figures and corrected sources.');
