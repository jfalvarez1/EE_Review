#!/usr/bin/env node
'use strict';

// The shared model behind Module 30 and the tolerance and trade-study lessons.
// Every expected value here comes from a different route than the model takes:
// an exact solution, a brute-force count, or a separate physical argument.
const assert = require('assert');
const M = require('../assets/link-power-model');
const close = (got, want, tol, what) =>
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const mil = 25.4e-6, MU0 = 4e-7 * Math.PI, RHO = 1.724e-8;

// ---------- Line loss ----------
close(M.skinDepth(1e9) * 1e6, 2.09, 0.01, 'copper skin depth at 1 GHz, µm');
// tan δ is the loss per radian, so loss over one wavelength is π·tan δ nepers.
const wavelength = 299792458 / (10e9 * Math.sqrt(4)) / 0.0254;      // inches
close(M.dielectricLoss(10e9, 4, 0.02) * wavelength, Math.PI * 0.02 * 8.685889638, 1e-9, 'dielectric loss per wavelength');
// Conductor loss by Wheeler's rule instead: move every copper surface back by
// half a skin depth and see how much the impedance rises.
for (const [w, t, dk] of [[5 * mil, 17.5e-6, 3.92], [5 * mil, 17.5e-6, 3.34], [4 * mil, 17.5e-6, 4.2], [8 * mil, 35e-6, 3.92]]) {
    const b = M.striplineSpacing(w, t, dk), f = 10e9, n = 1e-9;
    close(M.striplineZ0(w, t, b, dk), 50, 1e-6, 'stripline solved for 50 Ω');
    const rs = Math.sqrt(Math.PI * f * MU0 * RHO), eta = 376.73 / Math.sqrt(dk);
    const slope = (M.striplineZ0(w - 2 * n, t - 2 * n, b + 2 * n, dk) - 50) / n;
    const wheeler = rs * slope / (2 * 50 * eta) * 8.686 * 0.0254;
    close(M.conductorLoss(f, w, t, dk) / wheeler, 1, 0.08, `conductor loss of a ${(w / mil).toFixed(0)} mil line against Wheeler`);
}
close(M.roughness(1e6, 1.5e-6), 1, 0.001, 'roughness at 1 MHz');
assert(M.roughness(1e12, 1.5e-6) < 2 && M.roughness(1e12, 1.5e-6) > 1.99, 'roughness factor must level off at 2');

// ---------- Pulse response ----------
// Skin loss alone has an exact step response, erfc(a / 2√t).
const erfc = x => {                                  // Simpson on the definition
    const top = x + 8, n = 4000, h = (top - x) / n;
    let s = Math.exp(-x * x) + Math.exp(-top * top);
    for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * Math.exp(-((x + i * h) ** 2));
    return 2 / Math.sqrt(Math.PI) * s * h / 3;
};
for (const db of [4, 8]) {
    const rate = 10e9, T = 1 / rate, a = db / 8.685889638 / Math.sqrt(Math.PI * 5e9);
    const step = t => t <= 0 ? 0 : erfc(a / (2 * Math.sqrt(t)));
    const pulse = M.pulseResponse(rate, f => db * Math.sqrt(f / 5e9));
    const eye = M.eyeHeight(pulse, 2);
    let best = -Infinity;
    for (let s = 1; s < 128; s++) {
        const t0 = s * T / 32, main = step(t0) - step(t0 - T);
        const total = 1;                            // a steady run of ones: no loss at DC
        // All later samples are positive here, so the ISI is total minus main.
        best = Math.max(best, 2 * (main - (total - main)));
    }
    close(eye.height, best, 0.015, `eye height through ${db} dB of skin loss`);
}
// An RC low-pass is a minimum-phase network, so its pulse is known exactly.
{
    const rate = 10e9, T = 1 / rate, fc = 2e9, tau = 1 / (2 * Math.PI * fc);
    const pulse = M.pulseResponse(rate, f => 10 * Math.log10(1 + (f / fc) ** 2));
    for (const s of [8, 16, 24, 32, 48, 64, 96]) {
        const t = (s + 0.5) * T / M.SPU;             // a sample stands for the middle of its step
        const exact = t <= T ? 1 - Math.exp(-t / tau) : (1 - Math.exp(-T / tau)) * Math.exp(-(t - T) / tau);
        close(pulse[s], exact, 0.02, `RC pulse at sample ${s}`);
    }
}
// With no loss every eye is its level spacing, and the waveform hits the levels.
const clean = M.pulseResponse(1e9, () => 0);
for (const levels of [2, 3, 4]) {
    close(M.eyeHeight(clean, levels).height, 2 / (levels - 1), 1e-9, `lossless ${levels}-level eye`);
    const seen = new Set([...M.waveform(clean, levels, 400)].map(v => Math.round(v * 1e6) + 0));
    assert.strictEqual(seen.size, levels, `${levels} levels expected in the waveform`);
}
close(M.swingPenalty(3), 6.02, 0.01, 'PAM3 level penalty'); close(M.swingPenalty(4), 9.54, 0.01, 'PAM4 level penalty');
// The worst-case eye is a bound: no random pattern may beat it.
{
    const pulse = M.pulseResponse(10e9, f => 6 * f / 5e9), eye = M.eyeHeight(pulse, 2), wave = M.waveform(pulse, 2, 4000, 7);
    let inner = Infinity;
    for (let i = eye.at % M.SPU; i < wave.length; i += M.SPU) inner = Math.min(inner, Math.abs(wave[i]));
    assert(inner >= eye.height / 2 - 1e-6, 'random data fell inside the worst-case eye');
    assert(inner < eye.height / 2 + 0.15, 'worst-case eye is far from what random data reaches');
}

// ---------- Equalisation ----------
{   // Transmit filter: send real patterns through it instead of using the gain formula.
    const send = (taps, data) => data.map((_, n) => taps.reduce((a, c, k) => a + c * (data[n - k] || 0), 0)).slice(taps.length);
    const steady = Array(12).fill(1), toggling = Array.from({ length: 12 }, (_, i) => i % 2 ? -1 : 1);
    for (const taps of [[-0.131, 0.595, -0.274], [0, 0.75, -0.25], [-0.1, 0.7, -0.2]]) {
        close(M.ffeGain(taps, 0), Math.abs(send(taps, steady)[0]), 1e-12, 'transmit filter on a long run of ones');
        close(M.ffeGain(taps, 0.5), Math.abs(send(taps, toggling)[0]), 1e-12, 'transmit filter on 1010');
    }
    // Published values: 0.190 (-14.4 dB) and 1 for the first; PCIe preset 7 for the last.
    close(20 * Math.log10(M.ffeGain([-0.131, 0.595, -0.274], 0)), -14.4, 0.05, 'published low-frequency gain');
    close(20 * Math.log10(M.ffeGain([-0.1, 0.7, -0.2], 0) / 0.8), -6.0, 0.05, 'preset 7 de-emphasis');
    // Taps are scaled to full swing, so doubling them all changes nothing.
    const p = M.pulseResponse(1e9, () => 0);
    assert.deepStrictEqual([...M.ffe(p, [0, 1.5, -0.5])], [...M.ffe(p, [0, 0.75, -0.25])], 'tap scaling');
    const q = M.ffe(p, [-0.1, 0.7, -0.2]);
    [-0.1, 0.7, -0.2, 0].forEach((c, k) => close(q[k * M.SPU + 16], c, 1e-9, `filtered pulse, symbol ${k}`));
}
{   // Receive stages against complex arithmetic on the circuit itself.
    const div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const rc = { r1: 300, c1: 265e-15, r2: 100, c2: 25e-15 };
    for (const f of [0, 1e8, 1e9, 2e9, 5e9, 1e10, 4e10]) {
        const w = 2 * Math.PI * f, z1 = div([rc.r1, 0], [1, w * rc.r1 * rc.c1]), z2 = div([rc.r2, 0], [1, w * rc.r2 * rc.c2]);
        close(M.passiveCtle(f, rc), Math.hypot(...div(z2, [z1[0] + z2[0], z1[1] + z2[1]])), 1e-12, `passive stage at ${f} Hz`);
    }
    const stage = { boost: 9, p1: 2.5e9, p2: 10e9 };
    close(20 * Math.log10(M.ctle(0, stage)), -9, 1e-9, 'DC sits at the boost below the peak');
    let top = 0; for (let f = 1e8; f < 1e11; f *= 1.02) top = Math.max(top, M.ctle(f, stage));
    assert(top > 0.75 && top < 1, `peak gain ${top}`);
    // Flat noise through one pole has an exact answer: fc·atan(B/fc).
    close(M.noiseGain(10e9, f => 1 / Math.hypot(1, f / 2e9)), Math.sqrt(0.2 * Math.atan(5)), 1e-4, 'noise after one pole');
    close(M.noiseGain(10e9, () => 1), 1, 1e-12, 'noise through a wire');
}
{   // A stage whose zero sits on the channel's pole leaves one faster pole, so the answer is exact.
    const rate = 10e9, T = 1 / rate, fc = 2e9, rc = { r1: 300, c1: 1 / (2 * Math.PI * 300 * fc), r2: 100, c2: 0 };
    const pulse = M.received(rate, f => 10 * Math.log10(1 + (f / fc) ** 2), f => M.passiveCtle(f, rc)), tau = 1 / (2 * Math.PI * 4 * fc);
    for (const s of [4, 8, 16, 24, 32, 40, 48, 64]) {
        const exact = t => 0.25 * (t <= T ? 1 - Math.exp(-t / tau) : (1 - Math.exp(-T / tau)) * Math.exp(-(t - T) / tau));
        // Right height, and right time to within half a sample (1/64 of a symbol).
        const around = [s, s + 1].map(x => exact(x * T / M.SPU));
        assert(pulse[s] > Math.min(...around) - 0.002 && pulse[s] < Math.max(...around) + 0.002, `equalised RC pulse at sample ${s}: ${pulse[s]}, expected ${around}`);
    }
}
{   // Decision feedback on an RC channel: each later sample is r times the one before.
    const rate = 10e9, fc = 1e9, r = Math.exp(-2 * Math.PI * fc / rate), pulse = M.pulseResponse(rate, f => 10 * Math.log10(1 + (f / fc) ** 2));
    for (const n of [0, 1, 3, 8]) {
        const eye = M.eyeHeight(pulse, 2, n);
        close(eye.main, 1 - r, 0.02, `${n} taps: main sample`);
        close(eye.isi, (1 - r) * r ** (n + 1) / (1 - r), 0.02, `${n} taps: tail that is left`);
    }
    const capped = M.eyeHeight(pulse, 2, 1, 0.5);
    close(capped.taps[0] / capped.main, 0.5, 1e-9, 'tap limit');
    // Nothing a tap can do touches the samples before the main one.
    const early = M.ffe(pulse, [0.3, 0.7]), all = M.eyeHeight(early, 2, 200);
    assert(all.isi > 0.05, 'early samples must survive any number of taps');
}
{   // The worst-case eye must hold for random data with decision feedback too.
    const pulse = M.pulseResponse(10e9, f => 16 * f / 5e9);
    for (const levels of [2, 4]) {
        const eye = M.eyeHeight(pulse, levels, 5), wave = M.waveform(pulse, levels, 3000, 9, eye), step = 2 / (levels - 1);
        assert(eye.height > 0, 'this case must be open');
        for (let i = eye.at + 8 * M.SPU; i < wave.length; i += M.SPU) {
            const near = Math.round((wave[i] / eye.main + 1) / step) * step - 1;
            assert(Math.abs(wave[i] - near * eye.main) <= eye.main / (levels - 1) - eye.height / 2 + 1e-3, `${levels} levels: random data left the worst case`);
        }
    }
}
{   // Decision feedback, every 10-bit pattern. A single wrong decision can only
    // start another one, without any noise, when the tap exceeds half the main sample.
    const spread = h1 => {
        let more = false;
        for (let m = 0; m < 1024; m++) {
            const bits = Array.from({ length: 10 }, (_, i) => m >> i & 1 ? 1 : -1);
            assert(M.dfeTrace(bits, [0.5, h1], [h1]).every(r => !r.wrong), 'a clean run must decide every bit correctly');
            if (M.dfeTrace(bits, [0.5, h1], [h1], 3).filter(r => r.wrong).length > 1) more = true;
        }
        return more;
    };
    assert(!spread(0.24), 'a tap under half the main sample must not spread one error');
    assert(spread(0.26), 'a tap over half the main sample must be able to spread one error');
}
{   // The search must agree with building the winning link by hand.
    const rate = 10e9, lossDb = f => 16 * f / 5e9, b = M.bestEqualiser({ symbolRate: rate, lossDb, dfe: 2, limit: 0.5, boosts: [0, 6, 12], pre: [-0.1, 0], post: [-0.2, 0] });
    const gain = b.boost ? f => M.ctle(f, { boost: b.boost, p1: rate / 4, p2: rate }) : () => 1;
    const again = M.eyeHeight(M.ffe(M.received(rate, lossDb, gain), [b.pre, 1 + b.pre + b.post, b.post]), 2, 2, 0.5);
    close(b.eye.height, again.height, 1e-9, 'best setting, rebuilt');
    const plain = M.bestEqualiser({ symbolRate: rate, lossDb, dfe: 2, limit: 0.5 });
    assert(b.margin >= plain.margin, 'the search lost to one of its own options');
    close(plain.eye.height, M.eyeHeight(M.pulseResponse(rate, lossDb), 2, 2, 0.5).height, 1e-12, 'no boost must mean no stage');
    close(plain.noise, 1, 1e-12, 'no stage, no change in the noise');
    // Integrate the Gaussian tail directly: one crossing in 10^12.
    let tail = 0; for (let x = M.Q12; x < 15; x += 1e-4) tail += Math.exp(-((x + 5e-5) ** 2) / 2) * 1e-4 / Math.sqrt(2 * Math.PI);
    close(tail / 1e-12, 1, 0.01, 'noise crossings at the stated distance');
}

// ---------- Repeaters ----------
{
    const N = -50;
    close(M.repeater('none', 20, 20, N).snr, 10, 1e-9, 'no repeater');
    close(M.repeater('retimer', 20, 20, N).snr, 30, 1e-9, 'retimer in the middle: only half the loss counts');
    // Equal halves and full gain: two equal noises arrive together, so 10·log10(2) worse than the retimer.
    close(M.repeater('redriver', 20, 20, N).snr, 30 - 10 * Math.log10(2), 1e-9, 'redriver in the middle');
    for (const at of [0, 10, 25, 40]) {
        const a = M.repeater('none', at, 40 - at, N).snr, b = M.repeater('redriver', at, 40 - at, N).snr, c = M.repeater('retimer', at, 40 - at, N).snr;
        assert(c >= b - 1e-9, 'a redriver cannot beat a retimer at the same place');
        if (at === 0 || at === 40) for (const x of [b, c]) close(x, a, 3.02, 'a repeater at either end gains nothing');
    }
    assert(M.repeater('redriver', 30, 10, N, 12).gain === 12, 'redriver gain limit');
}

// ---------- Error correction ----------
// Small block, every error pattern counted.
{
    const n = 12, t = 2, p = 0.1;
    let bad = 0;
    for (let m = 0; m < 2 ** n; m++) {
        let k = 0; for (let b = m; b; b &= b - 1) k++;
        if (k > t) bad += p ** k * (1 - p) ** (n - k);
    }
    close(M.blockErrorLog10(n, t, p), Math.log10(bad), 1e-9, 'block error rate by counting');
}

// ---------- Power network ----------
// Solve the same ladder as node equations instead of series and parallel steps.
function nodal(f, p) {
    const w = 2 * Math.PI * f, G = Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => [0, 0]));
    const y = (r, x) => { const d = r * r + x * x; return [r / d, -x / d]; };
    const put = (i, j, [g, b]) => { G[i][j][0] += g; G[i][j][1] += b; };
    const link = (i, j, r, l) => { const a = y(r, w * l), m = [-a[0], -a[1]]; put(i, i, a); if (j >= 0) { put(j, j, a); put(i, j, m); put(j, i, m); } };
    const cap = (i, n, c, r, l) => { if (n) { const a = y(r, w * l - 1 / (w * c)); put(i, i, [a[0] * n, a[1] * n]); } };
    link(0, -1, p.rVrm, p.lVrm); cap(0, p.nBulk, p.cBulk, p.rBulk, p.lBulk);
    link(0, 1, p.rPlane, p.lPlane); cap(1, p.nCer, p.cCer, p.rCer, p.lCer);
    link(1, 2, p.rBall, p.lBall); cap(2, p.nPkg, p.cPkg, p.rPkgCap, p.lPkgCap);
    link(2, 3, p.rBump, p.lBump); cap(3, 1, p.cDie, p.rDie, 0);
    G[3][4] = [1, 0];                                // one amp into the die
    const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) if (r !== c) {
        const k = div(G[r][c], G[c][c]);
        for (let j = c; j < 5; j++) { const s = mul(k, G[c][j]); G[r][j] = [G[r][j][0] - s[0], G[r][j][1] - s[1]]; }
    }
    return Math.hypot(...div(G[3][4], G[3][3]));
}
for (const change of [{}, { nPkg: 8 }, { nBulk: 0 }, { nCer: 40, cDie: 400e-9 }]) {
    const p = { ...M.PDN_DEFAULT, ...change };
    for (let d = 3; d <= 9; d += 0.25) {
        const f = 10 ** d, want = nodal(f, p);
        close(M.mag(M.pdnImpedance(f, p)) / want, 1, 1e-9, `power network at ${f.toExponential(1)} Hz`);
    }
}
{   // The die peak sits where the loop inductance resonates with the die.
    const p = M.PDN_DEFAULT, loop = p.lCer / p.nCer + p.lBall + p.lBump, f0 = 1 / (2 * Math.PI * Math.sqrt(loop * p.cDie));
    const top = M.pdnPeaks(p).pop();
    close(top.f / f0, 1, 0.05, 'die peak frequency');
}

// ---------- Tolerance ----------
const rail = [{ nominal: 0.6, tol: 0.01 }, { nominal: 45300, tol: 0.01 }, { nominal: 10000, tol: 0.01 }];
const vout = ([v, top, bottom]) => v * (1 + top / bottom);
{
    const r = M.tolerance(rail, vout), s = 45300 / 55300;
    [1, s, -s].forEach((want, i) => close(r.sensitivity[i], want, 1e-6, `sensitivity ${i}`));
    close(r.worst, 0.01 * (1 + 2 * s), 1e-9, 'worst case, linear sum');
    close(r.rss, 0.01 * Math.sqrt(1 + 2 * s * s), 1e-9, 'RSS');
    close(r.high, 0.606 * (1 + 45753 / 9900), 1e-12, 'highest corner');
    close(r.low, 0.594 * (1 + 44847 / 10100), 1e-12, 'lowest corner');
    assert(r.rss < r.worst, 'RSS can never exceed the worst case');
    const limits = [r.nominal * (1 - r.rss), r.nominal * (1 + r.rss)];
    const flat = M.tolerance(rail, vout, { runs: 100000, limits });
    // A flat spread of ±t has a standard deviation of t/√3.
    close(flat.sigma / r.nominal, r.rss / Math.sqrt(3), 5e-5, 'standard deviation with flat spreads');
    assert(flat.outside > 0.08 && flat.outside < 0.09, `flat spreads outside RSS: ${flat.outside}`);
    const bell = M.tolerance(rail, vout, { runs: 100000, limits, shape: 'normal' });
    assert(bell.outside < 0.004, `bell-shaped spreads outside RSS: ${bell.outside}`);
    for (const x of [flat, bell]) assert(Math.min(...x.samples) >= r.low && Math.max(...x.samples) <= r.high, 'a run left the worst case');
}

// ---------- Trade study ----------
{
    const options = [{ name: 'A', scores: [5, 1] }, { name: 'B', scores: [2, 4] }, { name: 'C', scores: [5, 5], pass: false }];
    const t = M.trade([1, 1], options);
    assert.deepStrictEqual(t.rejected, ['C'], 'an option that fails a mandatory requirement must never win');
    assert.strictEqual(M.trade([2, 1], options).ranked[0].name, 'A');
    assert.strictEqual(M.trade([1, 2], options).ranked[0].name, 'B');
    const flip = M.flipWeight([3, 1], options, 0);
    close(flip.at, 0.5, 1e-12, 'weight at which the ranking flips');   // 5x + 1(1-x) = 2x + 4(1-x)
    assert.strictEqual(flip.to, 'B');
    assert.strictEqual(M.flipWeight([1, 1], [{ name: 'A', scores: [5, 5] }, { name: 'B', scores: [1, 1] }], 0), null);
    // Equal scores on a criterion only tie at 100%, so its weight can never change the winner.
    assert.strictEqual(M.flipWeight([1, 1], [{ name: 'A', scores: [3, 5] }, { name: 'B', scores: [3, 1] }], 0), null);
}

// ---------- Published LTspice evidence ----------
{
    const fs = require('fs'), path = require('path'), crypto = require('crypto');
    const root = path.dirname(__dirname), run = require('../docs/data/link-power/manifest.json');
    assert.deepStrictEqual(run.parameters, M.PDN_DEFAULT, 'the simulated network must be the one on the page');
    const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
    const rows = name => fs.readFileSync(path.join(root, 'docs/data/link-power', name + '.csv'), 'utf8')
        .trim().split(/\r?\n/).slice(1).map(r => r.split(',').map(Number));
    const decks = {
        'ac-board-only': 'link-pdn-board-only', 'ac-package-caps': 'link-pdn-package-caps', 'tolerance-mc': 'link-tolerance-mc',
        'ctle-ac': 'link-ctle-ac', 'ctle-pulse': 'link-ctle-pulse'
    };
    for (const [name, record] of Object.entries(run.runs)) {
        const deck = decks[name] || 'link-load-' + name;
        assert.strictEqual(sha(`docs/examples/${deck}.cir`), record.deck_sha256, `${deck}.cir changed without a new run`);
        if (record.fine_run) assert.strictEqual(sha(`docs/examples/${deck}-fine.cir`), record.fine_run.deck_sha256);
        assert.strictEqual(rows(deck).length, record.points, `${deck}: samples`);
    }
    for (const [name, change] of [['board-only', {}], ['package-caps', { nPkg: 8 }]]) {
        const p = { ...M.PDN_DEFAULT, ...change };
        for (const [f, , , z] of rows('link-pdn-' + name)) close(z / M.mag(M.pdnImpedance(f, p)), 1, 1e-6, `LTspice ${name} at ${f} Hz`);
        // Driven at its peak long enough, the swing is set by the fundamental
        // of the square wave: (4/π)·ΔI·|Z| peak to peak, plus small harmonics.
        const load = run.runs['burst-' + name], late = rows('link-load-burst-' + name).filter(r => r[0] > 500e-9).map(r => r[1]);
        const swing = Math.max(...late) - Math.min(...late);
        close(swing / (4 / Math.PI * 5 * run.runs['ac-' + name].peak_ohm), 1, 0.12, `steady swing, ${name}`);
        assert(load.droop_V > 1.2 * run.runs['step-' + name].droop_V, `${name}: a burst at the peak must be worse than one step`);
    }
    // The passive equaliser on the page, and a pulse through an RC channel with it and without it.
    const stage = run.ctle;
    for (const [f, , channel, stageGain, both] of rows('link-ctle-ac')) {
        close(stageGain / M.passiveCtle(f, stage), 1, 1e-6, `LTspice passive equaliser at ${f} Hz`);
        close(both / (channel * stageGain), 1, 1e-6, 'the buffer must keep the two stages independent');
    }
    {
        const rate = stage.rate_bps, T = 1 / rate, lossDb = f => 10 * Math.log10(1 + (f / stage.channel_pole_hz) ** 2);
        const models = [M.pulseResponse(rate, lossDb), M.received(rate, lossDb, f => M.passiveCtle(f, stage))];
        const data = rows('link-ctle-pulse').filter(r => r[0] > stage.start_s);
        [2, 3].forEach((column, i) => {
            const at = t => { const k = data.findIndex(r => r[0] >= t), [a, b] = [data[k - 1] || data[k], data[k]]; return b[0] === a[0] ? b[column] : a[column] + (b[column] - a[column]) * (t - a[0]) / (b[0] - a[0]); };
            for (let s = 4; s < 6 * M.SPU; s += 4) {
                const around = [s - 0.25, s + 1.25].map(x => at(stage.start_s + x * T / M.SPU));
                assert(models[i][s] > Math.min(...around) - 0.004 && models[i][s] < Math.max(...around) + 0.004,
                    `LTspice pulse, column ${column}, sample ${s}: ${models[i][s]} against ${around}`);
            }
        });
    }
    const mc = rows('link-tolerance-mc').map(r => r[1]), ref = M.tolerance(rail, vout);
    assert(Math.min(...mc) >= ref.low && Math.max(...mc) <= ref.high, 'an LTspice run left the worst case');
    const limits = mc.filter(v => Math.abs(v / ref.nominal - 1) > ref.rss).length / mc.length;
    close(limits, run.runs['tolerance-mc'].fraction_outside_rss, 1e-9, 'runs outside RSS');
    close(limits, 0.086, 0.03, 'runs outside RSS against the 100,000-run model');
}
console.log('PASS - line loss, pulse response, eyes, error correction, power network, tolerance and trade-study model.');
