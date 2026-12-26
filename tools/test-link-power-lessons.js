#!/usr/bin/env node
'use strict';

// Figures printed in the signal, power, tolerance and trade-study lessons are
// typed by hand. This reads them back and recalculates each one. A figure that
// cannot be found is a failure too, so rewording a sentence cannot hide it.
const fs = require('fs'), path = require('path'), assert = require('assert');
const M = require('../assets/link-power-model');
const root = path.dirname(__dirname);
const read = name => fs.readFileSync(path.join(root, 'lessons', name + '.html'), 'utf8');
const plain = html => html.replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&minus;/g, '-').replace(/−/g, '-').replace(/\s+/g, ' ');
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want}`);
let checked = 0;
const wrong = [];
const match = (shown, value, what) => {
    const places = (shown.split('.')[1] || '').length;
    checked++;
    if (Number(shown) !== Number(value.toFixed(places))) wrong.push(`${what}: printed ${shown}, calculated ${value}`);
};

/* Each captured number must equal the calculated one at the precision printed. */
function figures(lesson, pattern, ...want) {
    const text = lesson.text || lesson, found = pattern.exec(text);
    assert(found, `not found: ${pattern}`);
    assert.strictEqual(found.length - 1, want.length, `captures in ${pattern}`);
    want.forEach((value, i) => match(found[i + 1], value, `${pattern} figure ${i + 1}`));
}
const rows = (html, id) => {
    const table = new RegExp(`<table id="${id}">([\\s\\S]*?)</table>`).exec(html);
    assert(table, `table ${id}`);
    return [...table[1].matchAll(/<tr>(<td>[\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]).trim()));
};
const same = (shown, value, what) => match(/-?[\d.]+/.exec(shown)[0], value, what);

const FR4 = { w: 127e-6, t: 17.5e-6, dk: 3.92, df: 0.025, rms: 1.5e-6 }, LOW = { w: 127e-6, t: 17.5e-6, dk: 3.34, df: 0.0037, rms: 0.5e-6 };
const BITS = { 2: 1, 3: 11 / 7, 4: 2 };
const eye = (line, inches, gbps, levels = 2) => M.eyeHeight(M.pulseResponse(gbps * 1e9 / BITS[levels], f => M.lineLoss(f, line).total * inches), levels);
const loss = (line, inches, gbps, levels = 2) => M.lineLoss(gbps * 1e9 / BITS[levels] / 2, line).total * inches;

// ---------- 30-01 ----------
{
    const html = read('module-30/lesson-01'), t = plain(html), answers = html;
    for (const r of rows(html, 'll-table')) {
        const [, dk, df] = /Dk ([\d.]+), Df ([\d.]+)/.exec(r[0]).map(Number);
        const x = M.lineLoss(parseFloat(r[1]) * 1e9, { ...(/370HR/.test(r[0]) ? FR4 : LOW), dk, df });
        ['smooth', 'rough', 'dielectric', 'total'].forEach((k, i) => same(r[2 + i], x[k], `30-01 ${r[0]} ${r[1]} ${k}`));
    }
    figures(t, /= ([\d.]+) · f GHz · Df/, M.dielectricLoss(1e9, 1, 1));
    figures(t, /([\d.]+) µm at 1 GHz and ([\d.]+) µm at 16 GHz/, M.skinDepth(1e9) * 1e6, M.skinDepth(16e9) * 1e6);
    const rs = Math.sqrt(Math.PI * 5e9 * 4e-7 * Math.PI * 1.724e-8), perimeter = 4.343 * rs / (2 * (FR4.w + FR4.t)) / 50 * 0.0254;
    figures(t, /at 5 GHz that gives ([\d.]+) dB per inch\..*? gives ([\d.]+) dB per inch/, perimeter, M.conductorLoss(5e9, FR4.w, FR4.t, FR4.dk));
    figures(t, /The model gives ([\d.]+)\..*?smooth foil would give ([\d.]+), and 1\.5 µm foil ([\d.]+)\./,
        ...[0.5e-6, 0, 1.5e-6].map(rms => M.lineLoss(16e9, { ...LOW, rms }).total));
    figures(t, /hides ([\d.]+)% of the dielectric/, 100 * (1 - 0.0150 / 0.0250));
    figures(t, /flat ([\d.]+) dB attenuator leaves an eye ([\d.]+)% as tall/, 12, 100 * 10 ** (-12 / 20));
    const shut = eye(FR4, 12, 10), open = eye(FR4, 4, 10);
    figures(t, /10 Gb\/s loses ([\d.]+) dB at 5 GHz\. The main sample is ([\d.]+) and the tails add up to ([\d.]+)/, loss(FR4, 12, 10), shut.main, shut.isi);
    figures(t, /leaves ([\d.]+) - ([\d.]+) = ([\d.]+), or ([\d.]+)%/, open.main, open.isi, open.height / 2, open.height * 50);
    for (const line of [FR4, LOW]) for (const inches of [5, 10, 20]) {
        let lo = 1, hi = 200;
        for (let i = 0; i < 24; i++) { const g = (lo + hi) / 2; if (eye(line, inches, g).height > 0) lo = g; else hi = g; }
        assert(Math.abs(loss(line, inches, lo) - 12) < 0.5, `30-01: the eye should shut near 12 dB, not ${loss(line, inches, lo)}`);
    }
    const at8 = M.lineLoss(8e9, FR4), at5 = M.lineLoss(5e9, FR4), low5 = M.lineLoss(5e9, LOW);
    figures(answers, /√3\.92 = ([\d.]+) dB per inch, so 6 inches lose ([\d.]+) dB/, at8.dielectric, 6 * at8.dielectric);
    figures(answers, /Copper adds about ([\d.]+) dB per inch with 1\.5 µm foil, for roughly (\d+) dB/, at8.rough, 6 * at8.total);
    figures(answers, /saves at most ([\d.]+) dB per inch, or ([\d.]+) dB over 10/, at5.rough - at5.smooth, 10 * (at5.rough - at5.smooth));
    figures(answers, /from ([\d.]+) to ([\d.]+), saving about ([\d.]+) dB/, at5.dielectric, low5.dielectric, 10 * (at5.dielectric - low5.dielectric));
}

// ---------- 29-03 exercise: the loss figure that used to be three times too high ----------
figures(read('module-29/lesson-03'), /sqrt\(4\.2\) = ([\d.]+) dB per inch, or ([\d.]+) dB over 300 mm/,
    M.dielectricLoss(5e9, 4.2, 0.02), M.dielectricLoss(5e9, 4.2, 0.02) * 300 / 25.4);
assert(!/20 dB or more/.test(read('module-29/lesson-03')), '29-03 still overstates the loss');
assert(Math.abs(M.lineLoss(5e9, FR4).rough * 300 / 25.4 - 5) < 0.5, '29-03: copper share');

// ---------- 30-02 ----------
{
    const html = read('module-30/lesson-02'), t = plain(html);
    rows(html, 'pm-table').forEach((r, i) => {
        const m = i + 2, baud = 40 / BITS[m];
        same(r[2], baud, `30-02 symbol rate, ${m} levels`); same(r[3], baud / 2, `30-02 Nyquist, ${m} levels`); same(r[6], M.swingPenalty(m), `30-02 penalty, ${m} levels`);
    });
    figures(t, /= ([\d.]+) bits at best/, Math.log2(3)); figures(t, /That is ([\d.]+) bits per symbol/, 11 / 7);
    assert(2 ** 11 === 2048 && 3 ** 7 === 2187 && /2048 patterns fit inside 3 7 = 2187/.test(t), '30-02: patterns');
    const at = [2, 3, 4].map(m => loss(LOW, 24, 40, m) + M.swingPenalty(m));
    figures(t, /the sums are ([\d.]+) dB for NRZ, ([\d.]+) dB for PAM3 and ([\d.]+) dB for PAM4/, ...at);
    for (const inches of [4, 8]) assert(eye(LOW, inches, 40).height > eye(LOW, inches, 40, 3).height && eye(LOW, inches, 40, 3).height > eye(LOW, inches, 40, 4).height, '30-02: NRZ leads on short lines');
    figures(t, /PAM3: 28 \+ 6\.0 = ([\d.]+) dB/, 28 + M.swingPenalty(3)); figures(t, /PAM4: 23 \+ 9\.5 = ([\d.]+) dB/, 23 + M.swingPenalty(4));
    assert.strictEqual(236 + 6 + 8 + 6, 256); figures(t, /236\/256 = ([\d.]+)%/, 100 * 236 / 256);
    const any = 1 - (1 - 1e-6) ** 2048;
    figures(t, /2048 = ([\d.]+)%/, 100 * any);
    assert(Math.abs(any / 5e-6 - 400) < 20, '30-02: share the light FEC repairs');
    const cliff = [-4, -3, -2].map(p => M.blockErrorLog10(504, 12, 10 ** p));
    assert(cliff[1] - cliff[0] > 10 && cliff[2] - cliff[1] > 10, '30-02: a decade of raw errors should change the result by over ten decades');
    figures(t, /Enter -7 .*? claims about 10 -(\d+) of blocks/, -M.blockErrorLog10(504, 12, 1e-7));
    assert(2 ** 8 < 504 && 504 < 2 ** 9, '30-02: shortest code symbol');
    for (const [line, from, to] of [[LOW, 16, 24], [FR4, 4, 8]]) {
        const gap = n => loss(line, n, 40) - loss(line, n, 40, 3) - M.swingPenalty(3);
        assert(gap(from) < 0 && gap(to) > 0, '30-02 lab: the crossover moved');
        assert([2, 3, 4].every(m => eye(line, to, 40, m).height < 0), '30-02 lab: the eyes should all be shut');
    }
}

// ---------- 30-03 ----------
{
    const html = read('module-30/lesson-03'), t = plain(html), P = M.PDN_DEFAULT;
    const run = require('../docs/data/link-power/manifest.json').runs;
    const peak = change => M.pdnPeaks({ ...P, ...change }, 5e6, 1e9).pop(), mOhm = x => x * 1e3;
    const loop = P.lCer / P.nCer + P.lBall + P.lBump, stuck = P.lBall + P.lBump;
    figures(t, /24 mV \/ 5 A = ([\d.]+) mΩ/, 24 / 5); figures(t, /16 mV \/ 40 A = ([\d.]+) mΩ/, 16 / 40);
    figures(t, /in this example is ([\d.]+) pH/, loop * 1e12); figures(t, /\(4\.8 mΩ\)² = ([\d.]+) µF/, loop / 4.8e-3 ** 2 * 1e6);
    figures(t, /example die has ([\d.]+) µF/, P.cDie * 1e6);
    const enough = peak({ cDie: 3390e-9 });
    figures(t, /still peaks at ([\d.]+) mΩ near ([\d.]+) MHz/, mOhm(enough.z), enough.f / 1e6);
    // Exercise 3: R + jωL in parallel with R + 1/jωC is flat only when R² = L/C.
    const handover = r => {
        let top = 0;
        for (let i = 0; i <= 4000; i++) {
            const w = 2 * Math.PI * 1e5 * 10 ** (i / 1000), l = w * 40e-12, c = -1 / (w * 1.6e-6);
            top = Math.max(top, Math.hypot(r * r - l * c, r * (l + c)) / Math.hypot(2 * r, l + c));
        }
        return top * 1e3;
    };
    close(handover(5e-3), 5, 0.01, '30-03 exercise 3, matched resistance');
    figures(html, /With 1 mΩ in each branch the same parts peak at ([\d.]+) mΩ/, handover(1e-3));
    const noBulk = M.pdnPeaks({ ...P, nBulk: 0 })[0];
    figures(t, /rises to ([\d.]+) mΩ near ([\d.]+) MHz/, mOhm(noBulk.z), noBulk.f / 1e6);
    figures(t, /drops from ([\d.]+) to ([\d.]+) mΩ, because ([\d.]+) pH/, mOhm(peak({}).z), mOhm(peak({ nCer: 48 }).z), stuck * 1e12);
    figures(t, /with the die near ([\d.]+) MHz/, 1 / (2 * Math.PI * Math.sqrt(stuck * P.cDie)) / 1e6);
    figures(t, /peak falls to ([\d.]+) mΩ and moves to ([\d.]+) MHz/, mOhm(peak({ nPkg: 8 }).z), peak({ nPkg: 8 }).f / 1e6);
    figures(t, /falls from ([\d.]+) to ([\d.]+) mΩ\. Explain/, mOhm(peak({}).z), mOhm(peak({ cDie: 400e-9 }).z));
    const table = rows(html, 'pw-evidence');
    ['board-only', 'package-caps'].forEach((name, i) => {
        const ac = run['ac-' + name], cells = /([\d.]+) mΩ at ([\d.]+) MHz/.exec(table[i][1]);
        same(cells[1], mOhm(ac.peak_ohm), `30-03 ${name} peak`); same(cells[2], ac.peak_hz / 1e6, `30-03 ${name} peak frequency`);
        same(table[i][2], mOhm(run['step-' + name].droop_V), `30-03 ${name} step`); same(table[i][3], mOhm(run['burst-' + name].droop_V), `30-03 ${name} burst`);
    });
    const late = fs.readFileSync(path.join(root, 'docs/data/link-power/link-load-burst-board-only.csv'), 'utf8').trim().split(/\r?\n/).slice(1)
        .map(r => r.split(',').map(Number)).filter(r => r[0] > 500e-9).map(r => r[1]);
    figures(t, /= ([\d.]+) A peak to peak\. Through ([\d.]+) mΩ that is ([\d.]+) V peak to peak, and the simulated steady swing is ([\d.]+) V/,
        20 / Math.PI, mOhm(run['ac-board-only'].peak_ohm), 20 / Math.PI * run['ac-board-only'].peak_ohm, Math.max(...late) - Math.min(...late));
    assert(Object.entries(run).filter(([k]) => /^ac-/.test(k)).every(([, r]) => r.max_relative_complex_error < 1e-8 && r.points === 1201), '30-03: sweep claims');
    // The lab asks for package counts that bring the peak under 20 and 15 mΩ; the field stops at 40.
    assert(peak({ nPkg: 8 }).z > 0.020 && peak({ nPkg: 40 }).z < 0.015, '30-03 lab: check what the page can reach');
}

// ---------- 30-04 ----------
{
    const html = read('module-30/lesson-04'), t = plain(html), RATE = 10e9, dB = x => 20 * Math.log10(x);
    const line = n => f => M.lineLoss(f, FR4).total * n, mV = (e, noise) => 400 * e.height / 2 / noise / M.Q12;
    const link = (n, { boost = 0, pre = 0, post = 0, taps = 0 } = {}) => {
        const gain = M.receiveStage(RATE, boost), noise = M.noiseGain(RATE, gain);
        return { ...M.eyeHeight(M.ffe(M.received(RATE, line(n), gain), [pre, 1 + pre + post, post]), 2, taps, 0.5), noise };
    };
    const range = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => Number((a + i * s).toFixed(2)));
    const search = (n, dfe) => M.bestEqualiser({ symbolRate: RATE, lossDb: line(n), dfe, limit: 0.5, boosts: range(0, 15, 1), pre: range(-0.2, 0, 0.05), post: range(-0.4, 0, 0.05) });
    const bare = link(16), raw = M.pulseResponse(RATE, line(16)), late = raw[M.eyeHeight(raw, 2).at + M.SPU];
    figures(t, /It loses ([\d.]+) dB at 5 GHz, the Nyquist/, line(16)(5e9)); figures(html, /'16 in, ([\d.]+) dB'/, line(16)(5e9));
    figures(t, /main sample is ([\d.]+) and everything else adds up to ([\d.]+)\. .*?, and ([\d.]+) - ([\d.]+) is negative/, bare.main, bare.isi, bare.main, bare.isi);
    const lab = [-0.131, 0.595, -0.274];
    figures(t, /- 0\.274 = ([\d.]+), which is -([\d.]+) dB/, M.ffeGain(lab, 0), -dB(M.ffeGain(lab, 0)));
    figures(t, /0\.131 \+ 0\.595 \+ 0\.274 = ([\d.]+), or 0 dB\. .*? are now ([\d.]+) dB smaller/, M.ffeGain(lab, 0.5), dB(M.ffeGain(lab, 0.5) / M.ffeGain(lab, 0)));
    const post = range(-0.4, 0, 0.01).map(x => ({ x, e: link(16, { post: x }).height })).sort((a, b) => b.e - a.e)[0];
    close(post.x, -0.35, 0.021, '30-04: where the transmit filter works best');
    figures(t, /at about -0\.35 \(([\d.]+)% of what was sent\)/, link(16, { post: -0.35 }).height * 50);
    // Passive stage: values in the drawing, the text and the LTspice run must be the same parts.
    const rc = require('../docs/data/link-power/manifest.json').ctle, fast = rc.c1 / (rc.c1 + rc.c2), slow = rc.r2 / (rc.r1 + rc.r2);
    for (const v of [`R1', value: '${rc.r1} Ω'`, `C1', value: '${Math.round(rc.c1 * 1e15)} fF'`, `R2', value: '${rc.r2} Ω'`, `C2', value: '${Math.round(rc.c2 * 1e15)} fF'`]) assert(html.includes(v), `30-04 drawing: ${v}`);
    figures(t, /100 \/ 400 = ([\d.]+), or -([\d.]+) dB/, slow, -dB(slow)); figures(t, /265 \/ 290 = ([\d.]+), or -([\d.]+) dB/, fast, -dB(fast));
    figures(t, /The difference, ([\d.]+) dB, is the peaking/, dB(fast / slow));
    figures(t, /π·R1·C1\) = ([\d.]+) GHz, and stops at the pole, .*? = ([\d.]+) GHz/, 1 / (2 * Math.PI * rc.r1 * rc.c1) / 1e9, 1 / (2 * Math.PI * rc.r1 * rc.r2 / (rc.r1 + rc.r2) * (rc.c1 + rc.c2)) / 1e9);
    figures(html, /rises from −([\d.]+) to −([\d.]+) decibels, and together/, -dB(slow), -dB(fast));
    figures(t, /RS = 300 Ω that is ([\d.]+), or ([\d.]+) dB/, 1 + 0.020 * 300 / 2, dB(1 + 0.020 * 300 / 2));
    const ohms = name => { const m = [...html.matchAll(new RegExp(`label: '${name}', value: '(\\d+) Ω'`, 'g'))]; assert.strictEqual(m.length, 1, '30-04 drawing: ' + name); return Number(m[0][1]); };
    const rd = ohms('RD1'), full = 0.020 * rd;
    assert.strictEqual(ohms('RD2'), rd, '30-04: both sides of the pair need the same load'); assert.strictEqual(ohms('RS'), 300, '30-04: RS in the drawing and in the text');
    figures(t, /With RD = (\d+) Ω the full gain is 20 mS × \d+ Ω = ([\d.]+), and the low-frequency gain is [\d.]+ \/ 4 = ([\d.]+)\./, rd, full, full / 4);
    // Step 3: the best boost, what is left there, and what happens beyond it.
    const boosted = range(0, 15, 1).map(b => ({ b, e: link(16, { boost: b }).height })), top = [...boosted].sort((x, y) => y.e - x.e)[0], given = b => { const g = M.receiveStage(RATE, b); return dB(g(5e9) / g(0)); };
    figures(t, /so (\d+) dB on the slider gives ([\d.]+) dB at 5 GHz/, top.b, given(top.b));
    figures(t, /The eye opens at (\d+) dB and is tallest at (\d+) dB \(([\d.]+)%\), although ([\d.]+) dB of slope is still left\. .*?: ([\d.]+)% at 15 dB/,
        boosted.find(x => x.e > 0).b, top.b, top.e * 50, line(16)(5e9) - given(top.b), boosted[15].e * 50);
    // Step 2 must never print NaN or Infinity, whatever the sliders say.
    const guard = /const taps = \[a, c, b\][\s\S]*?AD\.setText\('eq-eye2'/.exec(html)[0];
    assert.strictEqual((guard.match(/low < 0\.005 \?/g) || []).length, 2, '30-04 step 2: both readouts need the guard');
    figures(t, /first tap has to be decided, .*?: (\d+) ps at 10 Gb\/s/, 1e12 / RATE);
    // Step 4: the page's own bits. One hit spreads above 0.5 and stays alone below it.
    const bits = new Function(`return ${/const DATA = (\[[^\]]+\])/.exec(html)[1]}`)().map(b => b ? 1 : -1), h0 = Number(/H0 = ([\d.]+)/.exec(html)[1]);
    match(String(h0), bare.main, '30-04 step 4 main sample');
    figures(html, /First late ÷ main: <span class="mono" id="eq-h1-v">([\d.]+)</, late / bare.main);
    const wrongBits = r => M.dfeTrace(bits, [h0, h0 * r], [h0 * r], 3).map((s, i) => s.wrong ? i : -1).filter(i => i >= 0);
    assert.deepStrictEqual(wrongBits(0.49), [3]); assert(wrongBits(0.53).length > 1 && wrongBits(0.6).length > 1);
    const last = wrongBits(0.6).pop(); assert.strictEqual(bits[last + 1], bits[last], '30-04 lab: the first right bit should repeat the one before it');
    assert(/Which is the first bit that is right again\? Compare it with the bit before it/.test(t), '30-04 lab 5 must ask about the first right bit');
    // The table, the search it describes, and the lab's claims.
    const table = rows(html, 'eq-table'), best = search(16, 3);
    assert.deepStrictEqual([best.boost, best.pre + 0, best.post + 0], [10, 0, 0], '30-04: best setting for the example');
    [{}, { post: -0.35 }, { boost: 10 }, { taps: 3 }, { boost: 10, taps: 3 }].forEach((set, i) => {
        const x = link(16, set), [, main, rest, eyeCell, noise, stands] = table[i];
        same(main, x.main, `30-04 row ${i} main`); same(rest, x.isi, `30-04 row ${i} rest`); same(noise, x.noise, `30-04 row ${i} noise gain`);
        if (x.height <= 0) assert(eyeCell === 'Closed' && stands === 'None'); else { same(eyeCell, x.height * 50, `30-04 row ${i} eye`); same(stands, mV(x, x.noise), `30-04 row ${i} noise`); }
    });
    assert(/set three taps and press the button/.test(t) && search(16, 0).post < 0 && search(24, 1).pre < 0 && search(24, 1).eye.taps.length === 1, '30-04: when the search uses the transmit filter');
    const strong = link(8, { boost: 15 }), right = search(8, 0);
    assert(strong.height < 0.75 * right.eye.height, '30-04 lab: an 8-inch line can be equalised too much');
    figures(html, /With 10 dB of boost and three taps the first tap is only ([\d.]+) of/, best.eye.taps[0] / best.eye.main);
    figures(html, /([\d.]+) \/ 0\.389 = ([\d.]+), above 0\.5/, late, late / bare.main);
    const a = link(16, { post: -0.35 }), b = link(16, { boost: 10 });
    figures(html, /([\d.]+) \/ 1\.00 = ([\d.]+) and ([\d.]+) \/ 0\.72 = ([\d.]+)\./, a.height * 50, a.height * 50, b.height * 50, b.height * 50 / b.noise);
    figures(html, /a line that loses about (\d+) dB\. The short line loses about (\d+) dB/, line(20)(5e9), line(4)(5e9));
    figures(html, /−0\.1 \+ 0\.7 − 0\.2 = ([\d.]+), which is −([\d.]+) dB/, 0.4, -dB(0.4));
    // A 4-inch line with the settings, and the frozen taps, that suit 20 inches.
    const far = search(20, 3), near = M.ffe(M.received(RATE, line(4), M.receiveStage(RATE, far.boost)), [far.pre, 1 + far.pre + far.post, far.post]), peak = M.eyeHeight(near, 2).at;
    const at = k => near[(peak + k * M.SPU + near.length) % near.length];
    let tall = at(0); for (let k = -8; k <= 60; k++) if (k) tall -= Math.abs(at(k) - (far.eye.taps[k - 1] || 0));
    figures(html, /4-inch line has a (\d+)% eye with everything off, and only (\d+)% with/, link(4).height * 50, tall * 100);
    assert(at(1) < 0, '30-04: the late sample turns negative on a short line');
    for (const [x, y] of Object.values(new Function(`return ${/const PRESETS = (\{[^;]+\});/.exec(html)[1]}`)())) assert(x <= 0 && y <= 0 && -x - y < 0.4, '30-04 presets');
}

// Checklist ticks are stored per lesson key, so both new lessons need their own.
for (const n of [4, 5]) assert(read(`module-30/lesson-0${n}`).includes(`lessonKey: 'm30l${n}'`), `30-0${n}: checklist needs its own key`);

// ---------- 30-05 ----------
{
    const html = read('module-30/lesson-05'), t = plain(html), GEN = new Function(`return ${/const GEN = (\{[\s\S]*?\});/.exec(html)[1]}`)();
    const per = (f, l) => M.lineLoss(f, l).total, list = Object.values(GEN), arrives = (mv, db) => mv * 10 ** (-db / 20);
    list.forEach(g => close(g.root + g.slot + g.card + g.board, g.total, 1e-9, '30-05: the shares must add up'));
    rows(html, 'cb-table').forEach((r, i) => ['f', 'total', 'root', 'slot', 'card', 'board'].forEach((k, j) => {
        if (k === 'slot' && !list[i].slot) assert.strictEqual(r[4], 'With board'); else same(r[j + 1], k === 'f' ? list[i].f / 1e9 : list[i][k], `30-05 ${r[0]} ${k}`);
    }));
    rows(html, 'cb-inches').forEach((r, i) => {
        const g = list[i]; same(r[1], g.board, '30-05 board share');
        [FR4, LOW].forEach((l, k) => { same(r[2 + 2 * k], per(g.f, l), `30-05 ${r[0]} dB/in`); same(r[3 + 2 * k], g.board / per(g.f, l), `30-05 ${r[0]} inches`); });
    });
    figures(t, /36 dB is six halvings, or one part in (\d+)/, 10 ** (36 / 20)); figures(t, /allows 36 dB at 16 GHz, which leaves ([\d.]+) mV of an 800 mV sine wave/, arrives(800, 36)); figures(t, /holds a sine wave ([\d.]+) times its own height/, 4 / Math.PI);
    figures(t, /what those cost: ([\d.]+) dB of eye height/, M.swingPenalty(4));
    figures(t, /board share grew by (\d+)%, but/, 100 * (GEN[5].board / GEN[3].board - 1)); assert(per(16e9, FR4) / per(4e9, FR4) > 3);
    same(rows(html, 'cb-compare')[1][2], per(16e9, LOW), '30-05 model loss');
    const share = M.dielectricLoss(16e9, 3.4, 0.002);
    figures(t, /dielectric takes ([\d.]+) dB per inch, so TI's figure leaves ([\d.]+) for copper, .*? already loses ([\d.]+) in this model/, share, 0.336 - share, M.lineLoss(16e9, LOW).smooth);
    const fit = (g, cold, via, hot, margin) => (g.board - via - margin * g.total) / (cold * (1 + hot));
    figures(t, /([\d.]+) inches on Megtron 6 is the figure on paper\. .*? it is ([\d.]+) inches\. On 370HR .*? leave ([\d.]+) inches/,
        fit(GEN[5], per(16e9, LOW), 0, 0, 0), fit(GEN[5], per(16e9, LOW), 4, 0.08, 0.1), fit(GEN[5], per(16e9, FR4), 4, 0.11, 0.1));
    assert(html.includes('set(4, 8, 10)') && html.includes('Use 4 dB, 8% and 10%') && !/\b2 dB (of vias|, 8%)/.test(t), '30-05: the button, the text and the lab must use the same breakout figure');
    figures(html, /sets (\d+) dB aside for noise that nobody/, 4);
    // Repeater: the page's own line, noise and gain limit.
    const snr = (mode, at) => M.repeater(mode, at, 40 - at, -50, 16).snr, all = mode => Array.from({ length: 39 }, (_, i) => ({ at: i + 1, snr: snr(mode, i + 1) })).sort((a, b) => b.snr - a.snr);
    assert.strictEqual(all('redriver')[0].at, 16); assert.strictEqual(all('retimer')[0].at, 20);
    figures(t, /best at (\d+) dB, .*? it reaches ([\d.]+) dB of signal above noise\. .*? with ([\d.]+) dB\. With nothing there you get ([\d.]+) dB/, 16, snr('redriver', 16), snr('retimer', 20), snr('none', 20));
    figures(html, /grew by ([\d.]+) dB, from 6\.5 to 9\.5/, GEN[5].card - GEN[3].card);
    figures(html, /10\.3 to 16\.0 dB is ([\d.]+) dB more\. .*? with ([\d.]+) dB/, GEN[5].board - GEN[3].board, GEN[5].root - GEN[3].root);
    figures(html, /share grew by ([\d.]+) times and the loss per inch by ([\d.]+) times/, GEN[5].board / GEN[3].board, per(16e9, FR4) / per(4e9, FR4));
    figures(html, /0\.10 × 36 = ([\d.]+) dB/, 3.6);
    figures(html, /= ([\d.]+) dB, and 9\.2 \/ 0\.60 = ([\d.]+) inches/, 13.5 - 1.5 - 2.8, (13.5 - 1.5 - 2.8) / 0.6); figures(html, /10\^\(−28\/20\) = ([\d.]+) mV/, arrives(1000, 28));
    figures(html, /7 dB \/ 8 inches = ([\d.]+) dB per inch\. Without margin: 14\.5 − 6 − 1\.5 = ([\d.]+) dB, which is ([\d.]+) inches\. With 1\.45 dB kept back: ([\d.]+) dB, which is ([\d.]+) inches/, 7 / 8, 7, 8, 5.55, 5.55 / 0.875);
    const close1 = (mode, at) => snr('retimer', at) - snr(mode, at) < 1, near = Array.from({ length: 39 }, (_, i) => close1('redriver', i + 1));
    assert(near[0] && near[38] && near.filter((v, i) => i && v !== near[i - 1]).length === 2, '30-05 lab: two ranges within 1 dB');
    const room = GEN[5].board - 4 - 3.6, hot = per(16e9, FR4) * 1.11, low = 7 * per(16e9, LOW) * 1.08;
    figures(html, /× 1\.11 = ([\d.]+) dB of trace, against .*? = ([\d.]+) dB allowed: ([\d.]+) dB over\. .*? × 1\.08 = ([\d.]+) dB, which fits with ([\d.]+) dB to spare/, 7 * hot, room, 7 * hot - room, low, room - low);
    const first = 36 - GEN[5].root - 4 - 4 - 3.6, second = 36 - 4 - 4 - GEN[5].slot - GEN[5].card - 3.6;
    figures(html, /halfway leaves ([\d.]+) dB of trace in each half, .*?First half: .*? = ([\d.]+) dB allowed\. Second half: .*? = ([\d.]+) dB allowed\. Both fit/, 3.5 * hot, first, second);
    assert(3.5 * hot < first && 3.5 * hot < second, '30-05 practice 4: both halves must fit');
    // "An inch takes about a tenth of the voltage" and "more than fifty times smaller".
    close(1 - arrives(1, per(16e9, LOW)), 0.1, 0.02, '30-05 interview: one inch'); assert(10 ** (36 / 20) > 50);
}

// ---------- 11-15 ----------
{
    const html = read('module-11/lesson-15'), t = plain(html), vout = ([a, b, c]) => a * (1 + b / c);
    const rail = (v, r) => [{ nominal: 0.6, tol: v }, { nominal: 45300, tol: r }, { nominal: 10000, tol: r }];
    const x = M.tolerance(rail(.01, .01), vout), limits = [x.nominal * (1 - x.rss), x.nominal * (1 + x.rss)];
    const many = shape => M.tolerance(rail(.01, .01), vout, { runs: 100000, limits, shape });
    figures(t, /= ([\d.]+) V The sensitivity/, x.nominal);
    rows(html, 'tl-sens').forEach((r, i) => { same(r[2], x.sensitivity[i], '11-15 sensitivity'); same(r[3], Math.abs(x.sensitivity[i]), '11-15 effect'); });
    figures(t, /from ([\d.]+)% to ([\d.]+)%, and a 0\.5% reference on its own only reaches ([\d.]+)%/,
        x.worst * 100, M.tolerance(rail(.01, .001), vout).worst * 100, M.tolerance(rail(.005, .01), vout).worst * 100);
    const flat = many('uniform'), m = rows(html, 'tl-methods');
    figures(m[0][2], /±([\d.]+)% \(([\d.]+) to ([\d.]+) V/, x.worst * 100, x.low, x.high);
    same(m[1][2], x.rss * 100, '11-15 RSS'); figures(m[2][2], /σ = ([\d.]+)%/, flat.sigma / flat.nominal * 100);
    figures(t, /([\d.]+)% of units fall outside the RSS/, flat.outside * 100);
    const sorted = many('sorted').outside; assert(sorted > 0.22 && sorted < 0.28, `11-15 lab: about a quarter, got ${sorted}`);
    figures(t, /0\.4 \+ 1\.53 = ([\d.]+)%, not √\(0\.4² \+ 1\.53²\) = ([\d.]+)%/, 0.4 + x.rss * 100, Math.hypot(0.4, x.rss * 100));
    const mc = require('../docs/data/link-power/manifest.json').runs['tolerance-mc'];
    figures(t, /lie between ([\d.]+) and ([\d.]+) V, and ([\d.]+)% of them are outside/, mc.min_V, mc.max_V, mc.fraction_outside_rss * 100);
    // The gap between 10.1% and 8.6% must be within what 1,001 draws allow.
    assert(Math.abs(mc.fraction_outside_rss - flat.outside) < 2.6 * Math.sqrt(0.086 * 0.914 / 1001), '11-15: the two Monte Carlo results disagree');
    figures(html, /0\.5 × √2 = ([\d.]+)%/, 0.5 * Math.SQRT2);
    figures(html, /0\.5 \+ 0\.819 \+ 0\.819 = ([\d.]+)%.*?= ([\d.]+)%, which passes/, 0.5 + 2 * 0.8192, 1 + 2 * 0.08192);
    // The Python table must repeat the saved run, and that run must agree with the corners above.
    const saved = fs.readFileSync(path.join(root, 'docs/data/link-power/rail-3v3-budget.txt'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.match(/[\d.]+(?= |$)/g).map(Number));
    rows(html, 'tl-python').forEach((r, i) => assert.deepStrictEqual(r.slice(1).join(' ').match(/[\d.]+/g).map(Number), saved[i], `11-15 Python row ${i + 1}`));
    [x.nominal, x.low, x.high].forEach((v, i) => match(String([saved[0][0], saved[0][3], saved[0][4]][i].toFixed(4)), v, '11-15 Python rail'));
}

// ---------- 11-16: run the page's own scoring with its default weights ----------
{
    const html = read('module-11/lesson-16'), t = plain(html);
    const source = /const OPTIONS = \[[\s\S]*?\n {4}\];\r?\n {4}const lossScore = [^\n]+/.exec(html)[0];
    const { OPTIONS, lossScore } = new Function('VIN', 'VOUT', source + '\nreturn { OPTIONS, lossScore };')(12, 5);
    const weights = [0, 1, 2, 3, 4].map(i => Number(new RegExp(`id="ts-w${i}"[^>]*value="(\\d+)"`).exec(html)[1]));
    const score = (load, limit) => M.trade(weights, OPTIONS.map(o => ({ name: o.name, pass: o.loss(load) <= limit, scores: [lossScore(o.loss(load)), ...o.rest] })));
    const normal = score(1, 1), unscreened = score(1, 100);
    figures(t, /× 1 A = ([\d.]+) W/, OPTIONS[0].loss(1)); figures(t, /same part burns ([\d.]+) W/, OPTIONS[0].loss(0.1));
    assert.deepStrictEqual(normal.rejected, ['Linear regulator']);
    assert.strictEqual(unscreened.ranked[0].name, 'Linear regulator', '11-16: the rejected part should have scored highest');
    assert.strictEqual(score(0.1, 1).ranked[0].name, 'Linear regulator', '11-16: it wins fairly at 0.1 A');
    assert.deepStrictEqual(normal.ranked.slice(0, 2).map(r => r.name), ['Integrated buck', 'Power module']);
    figures(t, /beats the module by ([\d.]+) to ([\d.]+)\./, normal.ranked[0].total, normal.ranked[1].total);
    figures(t, /moves a total by ([\d.]+), four times the gap/, weights[1] / 100);
    assert(Math.abs(weights[1] / 100 / (normal.ranked[0].total - normal.ranked[1].total) - 4) < 1e-6);
    figures(t, /1 W \/ 7 V = ([\d.]+) A/, 1 / 7);
    assert(OPTIONS[0].loss(0.142) <= 1 && OPTIONS[0].loss(0.143) > 1, '11-16 lab: where the linear regulator stops passing');
}
assert.strictEqual(wrong.length, 0, '\n' + wrong.join('\n'));
console.log(`PASS - ${checked} printed figures in eight lessons match the model and the LTspice results.`);
