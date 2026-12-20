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
    figures(t, /ran from ([\d.]+) to ([\d.]+) V, and ([\d.]+)% were outside/, mc.min_V, mc.max_V, mc.fraction_outside_rss * 100);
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
console.log(`PASS - ${checked} printed figures in six lessons match the model and the LTspice results.`);
