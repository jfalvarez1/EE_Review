#!/usr/bin/env node
'use strict';

// Module 1, lessons 7 to 12: the callouts of a hostile accuracy review
// (Le Redditor, 2026-12-20) that were checked again and held. Each check is a
// wrong fact, a rule stated without its conditions, or a calculator that
// printed the wrong quantity. Expected values are worked out here from the
// circuit or from the maker's datasheet, never copied from the lesson.
//
// Datasheets read for this file (maker PDFs): TI SLOS100E (OP27), SLOS075K
// (NE5532), SNOSC25D (LM741), SLOS099H (OP07C/D), SLOS080W (TL07x), SBOS058B
// (OPA134), SBOS073C (OPA340), SNOS674J (LMC6482), SBOS830I (OPA189),
// SLOS068AB (LM358), SBOS839N (TLV9062), SBOS969F (OPA991), SNOSBP3E (LM675),
// SBOS030C (BUF634), SBOS948F (BUF634A), SBOS070D (OPA548); TI notes SBOA590,
// SLOA054; onsemi TIP31A/D Rev. 17.
//
//   node tools/test-redditor-module-01-b.js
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
    deg: '°', plusmn: '±', radic: '√', asymp: '≈', amp: '&', lt: '<', gt: '>', middot: '·', pi: 'π', le: '≤', ge: '≥',
    divide: '÷', ne: '≠', rarr: '→', infin: '∞', parallel: '∥', beta: 'β', Delta: 'Δ' };
const plain = h => String(h).replace(/<[^>]+>/g, ' ').replace(/&(\w+);/g, (m, e) => (e in ENT ? ENT[e] : m)).replace(/\s+/g, ' ');
const said = (text, re, what) => { const m = re.exec(text); assert(m, `${what}: the page no longer says ${re}`); return Number(m[1]); };
const failed = [];
let passed = 0;
function check(what, fn) {
    try { fn(); passed++; } catch (e) { failed.push(`${what}: ${e.message.split('\n')[0]}`); }
}

/* Run a lesson as the browser would, with each control at its shipped value. */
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
    const text = id => { const el = document.getElementById(id); assert(el, `${rel(n)}: no #${id}`); return plain(el.innerHTML || el.textContent); };
    const put = (id, value) => { const el = document.getElementById(id); assert(el, `${rel(n)}: no #${id}`); el.value = String(value); };
    return { html, context, document, drawn, text, put };
}
const exercise = (html, re) => {
    const m = new RegExp(`question: "(${re}[^"]*)",[\\s\\S]*?(?:answer: ([\\d.]+))[\\s\\S]*?hint: "([^"]*)"`).exec(html);
    assert(m, `no exercise matching ${re}`);
    return { q: m[1], answer: Number(m[2]), hint: m[3], block: m[0] };
};
const row = (html, first) => {
    const m = new RegExp(`<tr>\\s*<td>${first}</td>([\\s\\S]*?)</tr>`).exec(html);
    assert(m, `no table row starting ${first}`);
    return [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]).trim());
};

// ---------------------------------------------------------------- own working
// Two-pole loop L = f0/(jf(1 + jf/fp)): closed loop zeta = sqrt(fp/f0)/2.
const loop2 = (f0, fp) => {
    const fc = f0 * Math.sqrt(2 / (1 + Math.hypot(1, 2 * f0 / fp)));
    const pm = 90 - Math.atan(fc / fp) * 180 / Math.PI, z = 0.5 * Math.sqrt(fp / f0);
    const os = z < 1 ? 100 * Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)) : 0;
    const pk = z < Math.SQRT1_2 ? 20 * Math.log10(1 / (2 * z * Math.sqrt(1 - z * z))) : 0;
    return { fc, pm, z, os, pk };
};
const fromPm = pm => {
    let lo = 1e-4, hi = 1e4;
    for (let i = 0; i < 200; i++) { const m = Math.sqrt(lo * hi); if (loop2(1, m).pm < pm) lo = m; else hi = m; }
    return loop2(1, Math.sqrt(lo * hi));
};
// Integrator plus poles: crossover, phase margin, and gain margin at the -180° frequency.
const loopN = (f0, poles) => {
    const mag = f => f0 / f / poles.reduce((a, p) => a * Math.hypot(1, f / p), 1);
    const phase = f => -90 - poles.reduce((a, p) => a + Math.atan(f / p) * 180 / Math.PI, 0);
    let lo = f0 * 1e-6, hi = f0 * 10;
    for (let i = 0; i < 200; i++) { const m = Math.sqrt(lo * hi); if (mag(m) > 1) lo = m; else hi = m; }
    const fc = Math.sqrt(lo * hi);
    let a = 1, b = 1e13;
    for (let i = 0; i < 200; i++) { const m = Math.sqrt(a * b); if (phase(m) > -180) a = m; else b = m; }
    return { fc, pm: 180 + phase(fc), gm: -20 * Math.log10(mag(Math.sqrt(a * b))) };
};
const rcPole = (r, c) => 1 / (2 * Math.PI * r * c);
// Ideal fully differential amplifier: V- = V+, (OUT+ + OUT-)/2 = VOCM. Rg1/Rf1 go to the
// minus input (fed back from OUT+), Rg2/Rf2 to the plus input (from OUT-).
function fda({ Rg1, Rf1, Rg2, Rf2, vinA, vinB, vocm }) {
    const M = [[1 / Rf1, 0, -(1 / Rg1 + 1 / Rf1)], [0, 1 / Rf2, -(1 / Rg2 + 1 / Rf2)], [1, 1, 0]];
    const y = [-vinA / Rg1, -vinB / Rg2, 2 * vocm];
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
        m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M), col = k => M.map((r, i) => r.map((v, j) => (j === k ? y[i] : v)));
    const [vop, vom, vx] = [0, 1, 2].map(k => det(col(k)) / D);
    return { vod: vop - vom, vx, iA: (vinA - vx) / Rg1 };
}
const corners = (n, t, fn) => { const out = []; for (let k = 0; k < 1 << n; k++) out.push(fn(i => ((k >> i) & 1 ? 1 + t : 1 - t))); return out; };

// Datasheet figures (typical unless marked), used to rebuild the lesson's numbers.
const DS = {
    op27: { vomTyp: 13.8, vomMin: 12, ibA: 10, ibC: 15, iosA: 7, iosC: 12, clampV: 0.7 },        // SLOS100E, ±15 V, RL ≥ 2 kΩ
    ne5532: { ib: 200, ios: 10, clampV: 0.6 },                                                // SLOS075K
    lm741: { ib: 80, ios: 20 },                                                               // SNOSC25D
    op07c: { ib: 1.8, ios: 0.8 },                                                             // SLOS099H
    tl07xC: { cmrrMin: 70, cmrrTyp: 100, psrrMin: 70, psrrTyp: 100, aolMin: 25e3, aolTyp: 200e3, ib25max: 0.2, ib85max: 7, ib125maxM: 50 },
    opa134: { ib85max: 5 },   // nA, -40 to 85 °C
    opa340: { ib85max: 60 },  // pA, -40 to 85 °C
    lm358SR: 0.3, tl07xSR: 20 // V/µs typical
};

// ---------------------------------------------------------------- lesson 1-7
const h7 = read('07'), t7 = plain(h7);

check('1-7 #5 CMRR corner is not the first pole', () => {
    assert.doesNotMatch(t7, /above the amplifier's first pole|above the first pole/, 'CMRR/PSRR roll-off tied to the first pole');
    assert.doesNotMatch(t7, /the roll-off starts at the same place/, 'problem 4 still says a better part cannot help');
    assert.doesNotMatch(t7, /part's first pole is at 5 Hz|first pole really is at 5 Hz/, 'problem 4 still calls the CMRR corner the first pole');
    const cell = plain(/<td>CMRR, PSRR<\/td>[\s\S]*?<td>[\s\S]*?<\/td>\s*<td>([\s\S]*?)<\/td>/.exec(h7)[1]);
    assert.match(cell, /curve/, 'section 2: the corner is read from the CMRR and PSRR curves');
});

check('1-7 #9 TL07x calculator figures are TI\'s TL07xC rows', () => {
    const PARTS = new Function('return ' + /const PARTS = (\[[\s\S]*?\]);/.exec(h7)[1])();
    const tl = PARTS.find(p => p.name === 'TL07x class');
    const T = DS.tl07xC, dB = v => Math.round(20 * Math.log10(v));
    assert.deepStrictEqual(tl.cmrr, [T.cmrrTyp, T.cmrrMin], 'TL07x CMRR [typ, min]');
    assert.deepStrictEqual(tl.psrr, [T.psrrTyp, T.psrrMin], 'TL07x PSRR [typ, min]');
    assert.deepStrictEqual(tl.aol, [dB(T.aolTyp), dB(T.aolMin)], 'TL07x open-loop gain [typ, min] in dB');
    assert(tl.driftNote && /no maximum/.test(tl.driftNote), 'TL07x worst-case drift must say the datasheet has no maximum');
    const cells = /<span class="mono">TL07x class<\/span><\/td>[\s\S]*?<\/tr>/.exec(h7)[0];
    assert.match(plain(cells), new RegExp(`${T.cmrrTyp} typ / ${T.cmrrMin} min dB`), 'section 3 table CMRR of the TL07x class');
});

check('1-7 #19 typ is not the median', () => {
    assert.doesNotMatch(t7, /The median of a characteri[sz]ation lot/, 'TYP row');
    assert.match(t7, /standard deviation/, 'TYP row: zero-centred parameters use one standard deviation');
    assert.doesNotMatch(t7, /Half the parts are worse/, 'summary box');
    assert.doesNotMatch(t7, /There is no fourth/, 'blank-max box: TI gives a sigma guardband');
    assert.doesNotMatch(t7, /roughly half your production/, 'notice: about a third of parts exceed a ±1σ typical');
});

check('1-7 #20 back-to-back input diodes clamp near 0.7 V', () => {
    assert.doesNotMatch(t7, /a couple of volts/, 'differential input clamp');
    assert.match(t7, new RegExp(`±${DS.op27.clampV} V`), 'differential clamp voltage (OP27 note 2)');
});

check('1-7 #21 the table is not 25 °C only', () => {
    assert.doesNotMatch(t7, /The table only has 25 °C/, 'summary box contradicts section 1');
    assert.doesNotMatch(t7, /gives you one temperature and one set/, 'section 5 contradicts section 1');
});

check('1-7 #22 the doubling rule is an estimate; the full-range row wins', () => {
    const p2 = plain(/problem-num">2<\/span>([\s\S]*?)<\/details>/.exec(h7)[1]);
    const T = DS.tl07xC;
    close(said(p2, /(\d+(?:\.\d+)?) nA to 85 °C/, '1-7 P2 guaranteed at 85 °C'), T.ib85max, 0, '1-7 P2: TL07xI full-range maximum');
    close(said(p2, /(\d+(?:\.\d+)?) nA to 125 °C/, '1-7 P2 guaranteed at 125 °C'), T.ib125maxM, 0, '1-7 P2: TL072M full-range maximum');
    close(said(p2, /predicts? (\d+(?:\.\d+)?) and/, '1-7 P2 rule at 85 °C'), T.ib25max * 2 ** 6, 0.05, '1-7 P2: the rule at 85 °C, nA');
    close(said(p2, /predicts? [\d.]+ and (\d+) nA/, '1-7 P2 rule at 125 °C'), T.ib25max * 2 ** 10, 0.5, '1-7 P2: the rule at 125 °C, nA');
    assert.doesNotMatch(t7, /Bipolar inputs barely move/, 'section 2: bipolar bias current changes a few times');
});

check('1-7 #23 the rail-to-rail handover sits near V+', () => {
    assert.doesNotMatch(t7, /somewhere in the middle/, 'handover position');
    assert.match(t7, /V\+ − 1\.2 V/, 'TLV9062 transition region (SBOS839N §7.3.1)');
});

check('1-7 #3 balancing helps only without bias cancellation', () => {
    assert.doesNotMatch(h7, /into a much smaller\s+\\\(I_\{OS\}\\\) error/, 'section 4 drv-why');
});

// ---------------------------------------------------------------- lesson 1-8
const l8 = load('08'), t8 = plain(l8.html);
const run8 = (cl, p2 = '') => { l8.put('cload-val', cl); l8.put('pole2-val', p2); l8.context.calcStability(); return l8.text('stability-result'); };

check('1-8 #7 overshoot and peaking for a two-pole loop', () => {
    const table = /<table class="data-table" id="pm-ringing">([\s\S]*?)<\/table>/.exec(l8.html);
    assert(table, '1-8: no phase-margin table');
    const rows = [...table[1].matchAll(/<tr><td>([\d.]+)°<\/td><td>([\d.]+)<\/td><td>([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)];
    assert(rows.length >= 4, `1-8 PM table: ${rows.length} rows`);
    for (const [, pm, z, os, pk] of rows) {
        const want = fromPm(+pm), num = s => (/none/.test(s) ? 0 : parseFloat(s));
        close(+z, want.z, 0.006, `PM ${pm}°: zeta`);
        close(num(os), want.os, Math.max(0.6, want.os * 0.03), `PM ${pm}°: overshoot %`);
        close(num(pk), want.pk, 0.06, `PM ${pm}°: peaking dB`);
    }
    for (const cl of [1e-9, 10e-9]) {
        const out = run8(cl === 1e-9 ? '1n' : '10n'), want = loop2(10e6, rcPole(50, cl));
        close(said(out, /overshoot about ([\d.]+)%/, '1-8 calculator overshoot'), want.os, 0.6, `1-8 calculator overshoot at ${cl}`);
        close(said(out, /peaking about ([\d.]+) dB/, '1-8 calculator peaking'), want.pk, 0.06, `1-8 calculator peaking at ${cl}`);
    }
    assert.match(plain(l8.html), /Breaks when/, '1-8: the overshoot mapping says when it breaks');
});

check('1-8 #24 45° is a design margin, not the stability limit', () => {
    assert.doesNotMatch(t8, /for stable operation/, 'rule of thumb and quiz');
    assert.match(t8, /PM > 0°/, 'stable means a positive phase margin');
});

check('1-8 #25 feedback after Riso works with a capacitor', () => {
    assert.doesNotMatch(l8.html, /Riso must be outside the feedback loop to be effective/, 'quiz 5 hint');
    assert.match(t8, /dual feedback/i, 'the dual-feedback form is named');
});

check('1-8 #26 a third pole gives a finite gain margin', () => {
    const fp2 = 15e6, want = loopN(10e6, [rcPole(50, 100e-12), fp2]);
    const out = run8('100p', '15M');
    close(said(out, /phase margin: (-?[\d.]+)°/, '1-8 PM with a third pole'), want.pm, 0.15, '1-8 PM, second internal pole at 15 MHz');
    close(said(out, /Gain margin: ([\d.]+) dB/, '1-8 GM with a third pole'), want.gm, 0.15, '1-8 GM, second internal pole at 15 MHz');
    const two = run8('100p', '');
    assert.match(two, /9\.6 MHz/); assert.match(two, /73\.3°/);
    assert.match(two, /no −180° crossing/, '1-8: a two-pole loop has no gain margin to read');
    assert.match(t8, /Miller/, '1-8: compensation names the internal Miller capacitor');
});

// ---------------------------------------------------------------- lesson 1-9
const l9 = load('09'), t9 = plain(l9.html);

check('1-9 #2 hot FET inputs do not beat CMOS', () => {
    const r = row(l9.html, 'High temperature \\(>85(?:\\s|&nbsp;)?°C\\)');
    assert.doesNotMatch(r.join(' '), /Better leakage performance than CMOS/, 'high-temperature row');
    assert.match(r[0], /CMOS/, 'recommended input at high temperature');
    assert.match(r[1], new RegExp(`${DS.opa134.ib85max} nA`), 'OPA134 at 85 °C');
    assert.match(r[1], new RegExp(`${DS.opa340.ib85max} pA`), 'OPA340 at 85 °C');
});

check('1-9 #3 Ios is small only without bias cancellation', () => {
    const box = plain(/<h4>When the Resistor Helps<\/h4>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/.exec(l9.html)[1]);
    assert.match(box, /Holds when/); assert.match(box, /Breaks when/);
    assert.match(box, /cancel/, 'bias-cancelled parts are the case where it breaks');
    assert.doesNotMatch(row(l9.html, 'Precision instrumentation').join(' '), /Low I OS/, 'selection table');
    // The calculator says so when the part's Ios is not much smaller than its Ib (OP07C typical).
    l9.put('ib-val', DS.op07c.ib + 'n'); l9.put('ios-val', DS.op07c.ios + 'n'); l9.context.calculateRcomp();
    assert.match(l9.text('rcomp-result'), /gains little/, '1-9 calculator: Ios close to Ib');
    l9.put('ib-val', '100n'); l9.put('ios-val', '20n'); l9.context.calculateRcomp();
    assert.doesNotMatch(l9.text('rcomp-result'), /gains little/, '1-9 calculator: plain bipolar part');
});

check('1-9 #6 typical bias-current table', () => {
    const range = xs => `${Math.min(...xs)}-${Math.max(...xs)} nA`;
    const bip = row(l9.html, 'Bipolar'), bc = row(l9.html, 'Bias-Compensated Bipolar');
    assert.strictEqual(bip[1], range([DS.lm741.ib, DS.ne5532.ib]), 'bipolar IB typ');
    assert.strictEqual(bip[2], range([DS.lm741.ios, DS.ne5532.ios]), 'bipolar IOS typ');
    assert.strictEqual(bc[1], range([DS.op07c.ib, DS.op27.ibA, DS.op27.ibC]), 'bias-compensated IB typ');
    assert.strictEqual(bc[2], range([DS.op07c.ios, DS.op27.iosA, DS.op27.iosC]), 'bias-compensated IOS typ');
});

check('1-9 #13 nearest E96 value rounds up to the next decade', () => {
    for (const [r1, rf] of [['1k', '100k'], ['10k', '1M']]) {
        l9.put('r1-val', r1); l9.put('rf-val', rf); l9.context.calculateRcomp();
        const out = l9.text('rcomp-result'), v = /Nearest standard value: ([\d.]+) ?(k?)Ω/.exec(out);
        assert(v, `no nearest value in "${out}"`);
        const R1 = l9.context.AD.parseValue(r1), RF = l9.context.AD.parseValue(rf);
        close(+v[1] * (v[2] ? 1e3 : 1), Math.pow(10, Math.ceil(Math.log10(R1 * RF / (R1 + RF)))), 1e-6, `E96 nearest to ${R1}∥${RF}`);
    }
    l9.put('r1-val', '10k'); l9.put('rf-val', '100k'); l9.context.calculateRcomp();
});

check('1-9 #27 AC coupling and source resistance', () => {
    assert.match(t9, /R COMP = R F/, 'AC-coupled stage: Rcomp = RF');
    assert.match(t9, /− R S/, 'source resistance is subtracted');
});

// ---------------------------------------------------------------- lesson 1-10
const h10 = read('10'), t10 = plain(h10);

check('1-10 #4 OP27 output swing', () => {
    const r = row(h10, 'Precision BJT'), O = DS.op27;
    const typ = +(15 - O.vomTyp).toFixed(1), worst = 15 - O.vomMin;
    assert.strictEqual(r[0], `V− + ${typ} V typ (${worst} V worst)`, 'OP27 low swing');
    assert.strictEqual(r[1], `V+ − ${typ} V typ (${worst} V worst)`, 'OP27 high swing');
    assert.doesNotMatch(h10, /V− \+ 0\.1(?:\s|&nbsp;)?V/, 'the old OP27 row');
});

check('1-10 #8 thermal shutdown is a power-part feature', () => {
    assert.doesNotMatch(t10, /Most op-amps have thermal shutdown/);
    for (const p of ['OPA548', 'BUF634', 'LM675']) assert(new RegExp(p).test(/<h4>Thermal Consideration<\/h4>([\s\S]*?)<\/div>/.exec(h10)[1]), `thermal box names ${p}`);
});

check('1-10 #14 LM675 needs a gain of 10', () => {
    const r = row(h10, 'LM675');
    assert.match(r[3], /gain ≥ 10/, 'LM675 note');
});

check('1-10 #15 #16 boosters: phase, heat and the crossover slew', () => {
    const buf = plain(/<div id="out-stage-buffer"><\/div>\s*<p class="fig-note">([\s\S]*?)<\/p>/.exec(h10)[1]);
    assert.match(buf, /phase/, 'buffer in the loop costs phase margin');
    const disc = plain(/<div id="out-stage-discrete"><\/div>\s*((?:<p class="fig-note">[\s\S]*?<\/p>\s*)+)/.exec(h10)[1]);
    close(said(disc, /([\d.]+) µs for an LM358/, '1-10 LM358 crossing'), 1.2 / DS.lm358SR, 0.05, 'LM358 crossing time, µs');
    close(said(disc, /([\d.]+) µs for a TL07x/, '1-10 TL07x crossing'), 1.2 / DS.tl07xSR, 0.005, 'TL07x crossing time, µs');
    close(said(disc, /(\d+) mA of base current/, '1-10 base current'), 0.5 / 25 * 1e3, 0.5, 'base current at 0.5 A, hFE 25');
    close(said(disc, /up to ([\d.]+) W/, '1-10 dissipation'), 15 * 15 / (4 * 30), 0.05, 'worst DC dissipation per transistor, 30 Ω from 15 V');
});

check('1-10 #17 rail-to-rail is the connection, not the MOSFET', () => {
    assert.doesNotMatch(t10, /replace Q1 and Q2 with a pair of MOSFETs/);
    assert.match(t10, /collectors/, 'bipolar rail-to-rail outputs exist');
    assert.match(t10, /output resistance/, 'the price is a higher output resistance');
});

check('1-10 #28 exercise 1 states the output asked for', () => {
    const ex = exercise(h10, 'An op-amp with ISC = 25');
    const v = said(ex.q, /asked for \+(\d+) ?V/, '1-10 exercise 1 voltage'), r = said(ex.q, /(\d+) ?Ω/, '1-10 exercise 1 load');
    assert(v / r > 0.025, '1-10 exercise 1: the requested current must exceed the limit');
    close(ex.answer, 25, 0, '1-10 exercise 1 answer, mA');
});

check('1-10 #29 rail-to-rail swing depends on load', () => {
    const r = row(h10, 'Rail-to-Rail CMOS');
    assert.match(r[0], /10 mV \(10 kΩ\)/); assert.match(r[0], /40 mV \(2 kΩ\)/);
    assert.match(exercise(h10, 'A rail-to-rail output op-amp').hint, /10 kΩ/, 'exercise 2 hint names the load');
});

check('1-10 #31 BUF634A replaces BUF634', () => {
    const r = row(h10, 'BUF634A');
    assert.deepStrictEqual(r.slice(0, 3), ['±250 mA', '210 MHz', '3750 V/µs'], 'BUF634A row (SBOS948F)');
});

// ---------------------------------------------------------------- lesson 1-11
const l11 = load('11'), t11 = plain(l11.html);

check('1-11 #18 the gain formula needs matched resistors', () => {
    const leak = Math.max(...corners(4, 0.01, e => Math.abs(fda({ Rg1: 1e3 * e(0), Rf1: 2e3 * e(1), Rg2: 1e3 * e(2), Rf2: 2e3 * e(3), vinA: 0, vinB: 0, vocm: 1.5 }).vod)));
    close(said(t11, /up to (\d+) mV for 1 k\/2 k/, '1-11 VOCM leak'), leak * 1e3, 0.5, 'VOCM leak into VOD with 1 % resistors, mV');
    // Input-referred CMRR at gain 2: worst-case VOD from 1 V of input common mode.
    for (const [t, re] of [[0.01, /CMRR falls to about (\d+) dB/], [0.001, /0\.1% parts give about (\d+) dB/]]) {
        const cm = Math.max(...corners(4, t, e => Math.abs(fda({ Rg1: 1e3 * e(0), Rf1: 2e3 * e(1), Rg2: 1e3 * e(2), Rf2: 2e3 * e(3), vinA: 1, vinB: 1, vocm: 0 }).vod)));
        close(said(t11, re, `1-11 CMRR at ${t * 100} %`), 20 * Math.log10(2 / cm), 0.6, `CMRR with ${t * 100} % resistors, dB`);
    }
    const a = fda({ Rg1: 1e3, Rf1: 2e3, Rg2: 1e3, Rf2: 2e3, vinA: 1, vinB: 0, vocm: 0 });
    const b = fda({ Rg1: 1e3, Rf1: 2e3, Rg2: 1e3, Rf2: 2e3, vinA: 1.001, vinB: 0, vocm: 0 });
    const rin = 0.001 / (b.iA - a.iA);
    close(said(t11, /source sees ([\d.]+) kΩ/, '1-11 single-ended input resistance'), rin / 1e3, 0.005, 'single-ended input resistance, kΩ');
    const out = l11.text('fda-result');
    close(said(out, /Source sees \(single-ended drive\): ([\d.]+) kΩ/, '1-11 calculator input resistance'), rin / 1e3, 0.005, '1-11 calculator: input resistance');
    const pins = fda({ Rg1: 1e3, Rf1: 2e3, Rg2: 1e3, Rf2: 2e3, vinA: 0, vinB: 0, vocm: 1.5 }).vx;
    close(said(out, /Input pins: ([\d.]+) V/, '1-11 calculator input pins'), pins, 0.005, '1-11 calculator: input-pin rest voltage');
});

check('1-11 #32 HD2 is reduced, not cancelled', () => {
    assert.doesNotMatch(t11, /cancels the second harmonic/);
    assert.match(t11, /match/, 'HD2 cancellation depends on matching');
});

// ---------------------------------------------------------------- lesson 1-12
const l12 = load('12'), t12 = plain(l12.html);
const VF = 0.6, VSAT = 14;
const run12 = (type, sr, gbw, vpk) => {
    l12.put('rect-type', type); l12.put('slew-rate', sr); l12.put('gbw-rect', gbw); l12.put('vpk', vpk);
    l12.context.calcMaxFreq();
    return l12.text('freq-result');
};

check('1-12 #1 the rectifier limit is the zero-crossing jump', () => {
    assert.doesNotMatch(l12.html, /Maximum undistorted frequency/, 'full-power bandwidth printed as the rectifier limit');
    for (const [type, sr, jump, crossings] of [['improved', 10, 2 * VF, 2], ['basic', 10, VSAT + VF, 1], ['improved', 5, 2 * VF, 2]]) {
        const out = run12(type, sr, 10, 5);
        const fpbw = sr * 1e6 / (2 * Math.PI * 5) / 1e3;
        close(said(out, /full-power bandwidth[^:]*: ([\d.]+) kHz/i, '1-12 FPBW'), fpbw, fpbw * 0.005, `${type}: FPBW, kHz`);
        close(said(out, /jump at each zero crossing: ([\d.]+) V/, '1-12 jump'), jump, 0.01, `${type}: output jump, V`);
        close(said(out, /Dead time per crossing: ([\d.]+) µs/, '1-12 dead time'), jump / sr, 0.002, `${type}: dead time, µs`);
        close(said(out, /1% of each period: ([\d.]+) kHz/, '1-12 1 % frequency'), 0.01 * sr * 1e6 / (crossings * jump) / 1e3, 0.06, `${type}: 1 % frequency, kHz`);
        const f1 = 0.01 * sr * 1e6 / (crossings * jump);
        close(said(out, /dead zone about ([\d.]+) mV/, '1-12 dead zone'), VF * f1 / 10e6 * 1e3, 0.02, `${type}: small-signal dead zone, mV`);
    }
    assert.match(run12('improved', 10, 10, 20), /outside/i, '1-12 calculator: a 20 V peak is beyond the swing and must be refused');
    assert.match(run12('improved', 10, 10, 0.01), /⚠/, '1-12 calculator: a 10 mV peak is near the dead zone and must warn');
    assert.doesNotMatch(run12('improved', 10, 10, 5), /⚠/, '1-12 calculator: the default case needs no warning');
    run12('improved', 10, 10, 5);
    const ex = exercise(l12.html, 'An op-amp with SR = 5');
    close(ex.answer, 2 * VF / 5, 0.001, '1-12 exercise 3: dead time, µs');
});

check('1-12 #10 the basic super diode puts |Vin| across the inputs', () => {
    const box = plain(/<h4>How It Works<\/h4>([\s\S]*?)<\/div>/.exec(l12.html)[1]);
    assert.match(box, /differential input/, 'how it works: the inputs sit |Vin| apart');
    assert.match(box, /OP27/, 'a part with input clamp diodes is named');
});

check('1-12 #11 #12 dead zone divided by loop gain; no decompensated advice', () => {
    assert.doesNotMatch(l12.html, /No dead zone!/);
    assert.doesNotMatch(t12, /millivolt-level signals that would be completely lost/);
    assert.match(t12, /V F \/A\(f\)/, 'intro: dead zone is VF/A(f)');
    assert.doesNotMatch(l12.html, /AD8099/, '1-12: a decompensated part recommended for a follower');
});

check('1-12 #33 a rectifier does not measure power', () => {
    assert.doesNotMatch(t12, /Average power calculation/);
    const k = Math.PI / (2 * Math.SQRT2);
    close(said(t12, /square wave reads (\d+)% high/, '1-12 square'), 100 * (k - 1), 0.5, 'square wave error, %');
    close(said(t12, /triangle ([\d.]+)% low/, '1-12 triangle'), -100 * (k * 0.5 * Math.sqrt(3) - 1), 0.05, 'triangle error, %');
});

check('1-12 #34 the absolute-value circuit needs matched resistors', () => {
    // P = R2f (Rf1/(R1 Rv1) - 1/Rvin), N = R2f/Rvin; R1 = Rf1 = Rvin = R2f = R, Rv1 = R/2.
    const halves = corners(5, 0.01, e => { const P = e(4) * (e(1) / (e(0) * 0.5 * e(2)) - 1 / e(3)), N = e(4) / e(3); return { P, N }; });
    // One feedback resistor serves both paths of A2, so it is shared, not two independent ratios.
    const off = Math.max(...halves.map(h => Math.abs(h.P - 1))), offN = Math.max(...halves.map(h => Math.abs(h.N - 1)));
    const box = plain(/<h4>Full-Wave Operation<\/h4>([\s\S]*?)<\/div>/.exec(l12.html)[1]);
    close(said(box, /positive half can be (\d+)% off/, '1-12 positive half'), 100 * off, 0.5, 'positive-half gain error with 1 % parts, %');
    close(said(box, /negative half stays within (\d+)%/, '1-12 negative half'), 100 * offN, 0.5, 'negative-half gain error with 1 % parts, %');
});

// Settled later from a table of Analog Devices datasheet figures with page links (compiled by
// another assistant; analog.com did not answer here, so these were not re-opened).
check('1-10 LT1010 slew: 75 V/µs minimum (LT1010 data sheet Rev. E p. 3)', () => {
    const row = plain(/<td>LT1010<\/td>([\s\S]*?)<\/tr>/.exec(read(10))[1]);
    assert(/75 V\/µs/.test(row) && !/100 V\/µs/.test(row), `row: ${row}`);
});
check('1-11 ADA4930 (Rev. D p. 3) and LTC6362 (Rev. A p. 4) rows', () => {
    const l = read(11);
    const ada = plain(/<td>ADA4930<\/td>([\s\S]*?)<\/tr>/.exec(l)[1]), ltc = plain(/<td>LTC6362<\/td>([\s\S]*?)<\/tr>/.exec(l)[1]);
    assert(/1\.43 GHz/.test(ada) && /2877 V\/µs/.test(ada) && !/±5(?:\s|&nbsp;)?V/.test(ada), `ADA4930: ${ada}`);
    assert(/34 MHz/.test(ltc) && /45 V\/µs/.test(ltc) && /Last Time Buy/.test(ltc) && !/0\.5 V\/µs/.test(ltc), `LTC6362: ${ltc}`);
});
check('1-8 AD8099 slew rate is the G = +10 figure (Rev. F p. 4)', () => {
    const row = plain(/<td>AD8099[^<]*<\/td>([\s\S]*?)<\/tr>/.exec(read('08'))[1]);
    assert(/1350 V\/µs at G = \+10/.test(row), `row: ${row}`);
});
check('1-7 OP07 class row names maker, grade and status (OP07 Rev. G p. 3)', () => {
    assert(/Analog Devices OP07E, NRND/.test(plain(read('07'))), 'OP07 row source');
});
check('1-9 exercise: R_COMP helps a part without internal bias cancellation', () => {
    const l = read('09');
    assert(!/An OP07 has IB = 2(?:\s|&nbsp;)?nA/.test(l) && /without internal bias cancellation has IB = 2(?:\s|&nbsp;)?nA and IOS = 0\.5(?:\s|&nbsp;)?nA/.test(l));
});

if (failed.length) {
    console.error(failed.map(f => 'FAIL - ' + f).join('\n'));
    console.error(`${failed.length} failed, ${passed} passed`);
    process.exit(1);
}
console.log(`PASS - ${passed} checks: lessons 1-7 to 1-12 after the accuracy review (CMRR corner, TL07x figures, typ, clamps, ` +
    'bias rules, stability margins, bias tables, E96, output swing, boosters, FDA matching, rectifier speed and scope).');
