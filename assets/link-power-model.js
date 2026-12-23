/* Shared numerical model for Module 30 (signal and power integrity) and the
   tolerance and trade-study lessons in Module 11. Every function is pure, so
   tools/test-link-power.js can check it against independent calculations.

   Assumptions, stated once here and again in each lesson that uses them:
   - Lines are uniform, matched 50 ohm striplines. No vias, connectors,
     crosstalk or packages, so a real channel loses more.
   - Dk and Df are constant with frequency. Phase is the minimum phase that
     belongs to the loss, which keeps the pulse causal.
   - The power network is a lumped ladder seen from the die. */
(function (root) {
    'use strict';
    const C0 = 299792458, MU0 = 4e-7 * Math.PI, RHO = 1.724e-8, NP = 20 / Math.LN10, INCH = 0.0254;
    const need = (ok, what) => { if (!ok) throw new RangeError(what); };

    // ---------- Line loss ----------
    const skinDepth = f => { need(f > 0, 'Frequency must be positive'); return Math.sqrt(RHO / (Math.PI * f * MU0)); };
    const dielectricLoss = (f, dk, df) => Math.PI * f * Math.sqrt(dk) * df / C0 * NP * INCH;   // dB per inch
    /* Impedance of a centred stripline with real copper thickness (Wheeler
       1978): w = trace width, t = thickness, b = plane spacing, in metres. */
    function striplineZ0(w, t, b, dk) {
        const x = t / b, m = 2 / (1 + (2 / 3) * x / (1 - x));
        const grow = x / (Math.PI * (1 - x)) *
            (1 - 0.5 * Math.log((x / (2 - x)) ** 2 + (0.0796 * x / (w / b + 1.1 * x)) ** m));
        const k = 1 / (w / (b - t) + grow), a = 8 / Math.PI * k;
        return 30 / Math.sqrt(dk) * Math.log(1 + 4 / Math.PI * k * (a + Math.sqrt(a * a + 6.27)));
    }
    function striplineSpacing(w, t, dk, z0 = 50) {
        need(w > 0 && t > 0 && dk >= 1, 'Width, thickness and Dk must be physical');
        let lo = 1.02 * t, hi = 100 * (w + t);
        for (let i = 0; i < 80; i++) { const b = (lo + hi) / 2; if (striplineZ0(w, t, b, dk) < z0) lo = b; else hi = b; }
        return (lo + hi) / 2;
    }
    /* Smooth-copper loss of that line at z0 (stripline form in Pozar 3.7, for
       sqrt(Dk)*Z0 below 120 ohm, which covers 50 ohm on any Dk up to 5.7). */
    function conductorLoss(f, w, t, dk, z0 = 50) {
        need(Math.sqrt(dk) * z0 < 120, 'Outside the range of this loss formula');
        const b = striplineSpacing(w, t, dk, z0), rs = Math.sqrt(Math.PI * f * MU0 * RHO);
        const a = 1 + 2 * w / (b - t) + (1 / Math.PI) * (b + t) / (b - t) * Math.log((2 * b - t) / t);
        return 2.7e-3 * rs * dk * z0 * a / (30 * Math.PI * (b - t)) * NP * INCH;
    }
    const roughness = (f, rms) => 1 + 2 / Math.PI * Math.atan(1.4 * (rms / skinDepth(f)) ** 2);
    /* line = { w, t, dk, df, rms } in metres; returns dB per inch */
    function lineLoss(f, line) {
        const smooth = conductorLoss(f, line.w, line.t, line.dk), rough = smooth * roughness(f, line.rms);
        const dielectric = dielectricLoss(f, line.dk, line.df);
        return { smooth, rough, dielectric, total: rough + dielectric };
    }

    // ---------- Pulse response and eye ----------
    function fft(re, im, inverse) {
        const n = re.length;
        for (let i = 1, j = 0; i < n; i++) {
            let bit = n >> 1;
            for (; j & bit; bit >>= 1) j ^= bit;
            j ^= bit;
            if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
        }
        for (let len = 2; len <= n; len <<= 1) {
            const ang = (inverse ? 2 : -2) * Math.PI / len, half = len >> 1;
            const cr = new Float64Array(half), ci = new Float64Array(half);
            for (let k = 0; k < half; k++) { cr[k] = Math.cos(ang * k); ci[k] = Math.sin(ang * k); }
            for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) {
                const a = i + k, b = a + half;
                const xr = re[b] * cr[k] - im[b] * ci[k], xi = re[b] * ci[k] + im[b] * cr[k];
                re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
            }
        }
        if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
    }
    const SPU = 32, UIS = 256;      // samples per symbol, symbols in the record
    /* Response at the far end to one full-height symbol. lossDb(f) is the loss
       of the whole line in dB. The flight time is left out. */
    function pulseResponse(symbolRate, lossDb) {
        const n = SPU * UIS, df = symbolRate * SPU / n, re = new Float64Array(n), im = new Float64Array(n);
        for (let k = 0; k <= n / 2; k++) {
            const v = k ? -lossDb(k * df) / NP : 0;
            re[k] = v; if (k && k < n / 2) re[n - k] = v;
        }
        fft(re, im, true);                              // real cepstrum
        for (let i = 1; i < n / 2; i++) { re[i] *= 2; re[n - i] = 0; }
        im.fill(0); fft(re, im, false);                 // log of the minimum-phase response
        const pr = new Float64Array(n), pi = new Float64Array(n);
        for (let i = 0; i < SPU; i++) pr[i] = 1;
        fft(pr, pi, false);
        for (let i = 0; i < n; i++) {
            const m = Math.exp(re[i]), a = m * Math.cos(im[i]), b = m * Math.sin(im[i]);
            const x = pr[i] * a - pi[i] * b, y = pr[i] * b + pi[i] * a;
            pr[i] = x; pi[i] = y;
        }
        fft(pr, pi, true);
        return pr;
    }
    /* Worst-case eye height by peak distortion. Levels run from -1 to +1, so
       adjacent levels are 2/(M-1) apart and a full-swing NRZ eye is 2.
       dfe is the number of decision-feedback taps. Each one removes the sample
       of one later symbol, up to limit times the main sample. */
    function eyeHeight(pulse, levels, dfe = 0, limit = Infinity) {
        let best = { height: -Infinity, at: 0, main: 0, isi: 0, taps: [] };
        const sum = new Float64Array(SPU);              // all samples at each phase
        for (let i = 0; i < pulse.length; i++) sum[i % SPU] += Math.abs(pulse[i]);
        for (let s = 0; s < 6 * SPU; s++) {
            let isi = sum[s % SPU] - Math.abs(pulse[s]);
            const taps = [], most = limit * Math.abs(pulse[s]);
            for (let k = 1; k <= dfe; k++) {
                const h = pulse[s + k * SPU], tap = Math.max(-most, Math.min(most, h));
                taps.push(tap); isi += Math.abs(h - tap) - Math.abs(h);
            }
            const height = 2 * (pulse[s] / (levels - 1) - isi);
            if (height > best.height) best = { height, at: s, main: pulse[s], isi, taps };
        }
        return best;
    }
    function random(seed) {                             // mulberry32: repeatable draws
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    /* Random symbols through the pulse response; used to draw a folded eye.
       With eye.taps, each decision is subtracted for one symbol, centred on
       the moment the next decision is made. */
    function waveform(pulse, levels, symbols, seed = 1, eye = null) {
        const next = random(seed), tail = 40, data = [];
        for (let i = 0; i < symbols + tail; i++) data.push(2 * Math.floor(next() * levels) / (levels - 1) - 1);
        const out = new Float64Array(symbols * SPU);
        for (let i = 0; i < out.length; i++) {
            const sym = Math.floor(i / SPU) + tail, phase = i % SPU;
            let v = 0;
            for (let k = 0; k < tail; k++) v += data[sym - k] * pulse[k * SPU + phase];
            if (eye && eye.taps.length) {
                const now = Math.floor((i - eye.at) / SPU + 0.5) + tail;
                eye.taps.forEach((h, k) => { v -= h * (data[now - k - 1] || 0); });
            }
            out[i] = v;
        }
        return out;
    }
    const swingPenalty = levels => 20 * Math.log10(levels - 1);

    // ---------- Equalisation ----------
    /* Transmit filter, taps one symbol apart and earliest first. The driver
       already uses its full swing, so the magnitudes are scaled to add to 1. */
    const unit = taps => {
        const sum = taps.reduce((a, c) => a + Math.abs(c), 0) || 1;
        return taps.map(c => c / sum);
    };
    function ffe(pulse, taps) {
        const n = pulse.length, out = new Float64Array(n);
        unit(taps).forEach((c, k) => { if (c) for (let i = 0; i < n; i++) out[(i + k * SPU) % n] += c * pulse[i]; });
        return out;
    }
    /* Gain of that filter. x is frequency over symbol rate: 0 DC, 0.5 Nyquist. */
    function ffeGain(taps, x) {
        let re = 0, im = 0;
        unit(taps).forEach((c, k) => { re += c * Math.cos(2 * Math.PI * k * x); im -= c * Math.sin(2 * Math.PI * k * x); });
        return Math.hypot(re, im);
    }
    /* Receive peaking stage (CTLE): one zero, two poles. It is scaled so that
       the gain between the poles is 1, and DC sits boost dB below that. */
    const ctle = (f, { boost, p1, p2 }) => Math.hypot(10 ** (-boost / 20), f / p1) / Math.hypot(1, f / p1) / Math.hypot(1, f / p2);
    /* The passive version: R1 and C1 in parallel, feeding R2 and C2 to ground. */
    function passiveCtle(f, { r1, c1, r2, c2 }) {
        const w = 2 * Math.PI * f, rp = r1 * r2 / (r1 + r2);
        return r2 / (r1 + r2) * Math.hypot(1, w * r1 * c1) / Math.hypot(1, w * rp * (c1 + c2));
    }
    /* Pulse response of a line followed by a receive stage with gain(f). Both
       are minimum phase, so their losses can be added before the phase is found. */
    function received(symbolRate, lossDb, gain) {
        const dc = gain(0), out = pulseResponse(symbolRate, f => lossDb(f) - 20 * Math.log10(gain(f) / dc));
        return out.map(v => v * dc);
    }
    /* Noise after the receive stage over noise before it, for noise that is
       flat up to the symbol rate. */
    function noiseGain(symbolRate, gain, steps = 400) {
        let sum = 0;
        for (let i = 0; i < steps; i++) sum += gain((i + 0.5) * symbolRate / steps) ** 2;
        return Math.sqrt(sum / steps);
    }
    /* The stage used on the lesson pages: poles at a quarter of the symbol rate
       and at the symbol rate. A boost of 0 means there is no stage at all. */
    const receiveStage = (symbolRate, boost) => boost
        ? f => ctle(f, { boost, p1: symbolRate / 4, p2: symbolRate }) : () => 1;
    /* Gaussian noise crosses 7.034 standard deviations once in 10^12 symbols. */
    const Q12 = 7.034;
    /* Try every setting in the lists and keep the one with the most eye per
       unit of noise. Returns the settings with the eye they give. */
    function bestEqualiser({ symbolRate, lossDb, levels = 2, dfe = 0, limit = Infinity, boosts = [0], pre = [0], post = [0] }) {
        let best = null;
        for (const boost of boosts) {
            const gain = receiveStage(symbolRate, boost);
            const line = received(symbolRate, lossDb, gain), noise = noiseGain(symbolRate, gain);
            for (const a of pre) for (const b of post) {
                const pulse = ffe(line, [a, 1 - Math.abs(a) - Math.abs(b), b]), eye = eyeHeight(pulse, levels, dfe, limit);
                const margin = eye.height / 2 / noise;
                if (!best || margin > best.margin) best = { boost, pre: a, post: b, pulse, eye, noise, margin };
            }
        }
        return best;
    }
    /* A decision-feedback receiver, one symbol at a time. cursors are the main
       sample and its tails; bits are +1 or -1. flip marks a decision that noise
       turns over. */
    function dfeTrace(bits, cursors, taps, flip = -1) {
        const decided = [];
        return bits.map((sent, n) => {
            let input = 0, correction = 0;
            cursors.forEach((h, k) => { input += h * (bits[n - k] || 0); });
            taps.forEach((h, k) => { correction += h * (decided[n - k - 1] || 0); });
            const corrected = input - correction, clean = corrected >= 0 ? 1 : -1;
            decided.push(n === flip ? -clean : clean);
            return { sent, input, correction, corrected, decided: decided[n], hit: n === flip, wrong: decided[n] !== sent };
        });
    }

    // ---------- Repeaters ----------
    /* Signal and noise in dB below the transmitter, at each point along a path
       that loses before + after dB. Every receiver input adds the same noise. */
    function repeater(mode, before, after, noise, maxGain = Infinity) {
        const sum = (a, b) => 10 * Math.log10(10 ** (a / 10) + 10 ** (b / 10)), total = before + after;
        if (mode === 'none') return { path: [[0, 0, -Infinity], [total, -total, noise]], snr: -total - noise, gain: 0 };
        if (mode === 'retimer') return {
            path: [[0, 0, -Infinity], [before, -before, noise], [before, 0, -Infinity], [total, -after, noise]],
            snr: -Math.max(before, after) - noise, gain: before
        };
        need(mode === 'redriver', 'Unknown repeater');
        const gain = Math.min(before, maxGain), signal = gain - before;
        return {
            path: [[0, 0, -Infinity], [before, -before, noise], [before, signal, noise + gain],
                [total, signal - after, noise + gain - after], [total, signal - after, sum(noise + gain - after, noise)]],
            snr: signal - after - sum(noise + gain - after, noise), gain
        };
    }

    // ---------- Error correction ----------
    /* Chance that a block of n symbols holds more than t errors, when errors
       are independent. Summed in logs so that tiny results stay meaningful. */
    function blockErrorLog10(n, t, p) {
        need(p > 0 && p < 1 && t >= 0 && n > t, 'Need 0 < p < 1 and n > t');
        let lnC = 0, total = -Infinity;
        for (let i = 1; i <= n; i++) {
            lnC += Math.log((n - i + 1) / i);
            if (i <= t) continue;
            const term = lnC + i * Math.log(p) + (n - i) * Math.log1p(-p);
            const hi = Math.max(total, term);
            total = hi + Math.log(Math.exp(total - hi) + Math.exp(term - hi));
            if (term < total - 40) break;
        }
        return total / Math.LN10;
    }

    // ---------- Power network, seen from the die ----------
    const add = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
    const inv = z => { const d = z.re * z.re + z.im * z.im; return { re: z.re / d, im: -z.im / d }; };
    const par = (a, b) => inv(add(inv(a), inv(b)));
    const mag = z => Math.hypot(z.re, z.im);
    /* A 0.8 V processor rail with a 5 A step. Illustrative, not a product. */
    const PDN_DEFAULT = {
        rVrm: 1e-3, lVrm: 5e-9,                         // regulator output, closed loop
        nBulk: 2, cBulk: 220e-6, rBulk: 6e-3, lBulk: 2e-9,
        rPlane: 0.2e-3, lPlane: 40e-12,                 // board spreading
        nCer: 12, cCer: 10e-6, rCer: 4e-3, lCer: 0.6e-9,
        rBall: 0.3e-3, lBall: 20e-12,                   // balls and package planes
        nPkg: 0, cPkg: 1e-6, rPkgCap: 8e-3, lPkgCap: 120e-12,
        rBump: 0.3e-3, lBump: 8e-12,                    // package to die
        cDie: 200e-9, rDie: 4e-3
    };
    function pdnImpedance(f, p) {
        const w = 2 * Math.PI * f, rl = (r, l) => ({ re: r, im: w * l });
        const cap = (n, c, r, l) => ({ re: r / n, im: (w * l - 1 / (w * c)) / n });
        let z = rl(p.rVrm, p.lVrm);
        if (p.nBulk) z = par(z, cap(p.nBulk, p.cBulk, p.rBulk, p.lBulk));
        z = add(z, rl(p.rPlane, p.lPlane));
        if (p.nCer) z = par(z, cap(p.nCer, p.cCer, p.rCer, p.lCer));
        z = add(z, rl(p.rBall, p.lBall));
        if (p.nPkg) z = par(z, cap(p.nPkg, p.cPkg, p.rPkgCap, p.lPkgCap));
        z = add(z, rl(p.rBump, p.lBump));
        return par(z, cap(1, p.cDie, p.rDie, 0));
    }
    /* Local maxima of |Z| between two frequencies, lowest frequency first. */
    function pdnPeaks(p, lo = 1e4, hi = 1e9, points = 2400) {
        const out = [];
        let a = null, b = null;
        for (let i = 0; i <= points; i++) {
            const f = lo * (hi / lo) ** (i / points), z = mag(pdnImpedance(f, p));
            if (a && b && b.z > a.z && b.z >= z) out.push(b);
            a = b; b = { f, z };
        }
        return out;
    }

    // ---------- Tolerance ----------
    /* parts = [{ nominal, tol }]; fn takes the values in the same order. */
    function tolerance(parts, fn, { runs = 0, seed = 1, shape = 'uniform', limits = null } = {}) {
        const nominal = parts.map(p => p.nominal), y0 = fn(nominal);
        const sensitivity = parts.map((p, i) => {
            const h = 1e-5, hiV = nominal.slice(), loV = nominal.slice();
            hiV[i] *= 1 + h; loV[i] *= 1 - h;
            return (fn(hiV) - fn(loV)) / (2 * h * y0);
        });
        const shift = parts.map((p, i) => Math.abs(sensitivity[i] * p.tol));
        let low = Infinity, high = -Infinity;
        for (let c = 0; c < 2 ** parts.length; c++) {
            const y = fn(parts.map((p, i) => p.nominal * (1 + (c >> i & 1 ? p.tol : -p.tol))));
            low = Math.min(low, y); high = Math.max(high, y);
        }
        const result = {
            nominal: y0, sensitivity, low, high,
            worst: shift.reduce((a, b) => a + b, 0), rss: Math.hypot(...shift)
        };
        if (!runs) return result;
        const next = random(seed), out = new Float64Array(runs);
        const draw = {
            uniform: () => 2 * next() - 1,
            // 3 sigma at the limit; parts outside the limit are rejected at test.
            normal: () => {
                let g;
                do { g = Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()) / 3; } while (Math.abs(g) > 1);
                return g;
            },
            // The tightest half of the batch was sorted out and sold as a better grade.
            sorted: () => { const u = next(); return (u < 0.5 ? -1 : 1) * (0.5 + 0.5 * next()); }
        }[shape];
        need(draw, 'Unknown distribution');
        for (let k = 0; k < runs; k++) out[k] = fn(parts.map(p => p.nominal * (1 + p.tol * draw())));
        const mean = out.reduce((a, b) => a + b, 0) / runs;
        result.samples = out; result.mean = mean;
        result.sigma = Math.sqrt(out.reduce((a, b) => a + (b - mean) ** 2, 0) / (runs - 1));
        if (limits) result.outside = out.reduce((a, b) => a + (b < limits[0] || b > limits[1] ? 1 : 0), 0) / runs;
        return result;
    }

    // ---------- Trade study ----------
    /* weights: any positive numbers. options: [{ name, scores, pass }]. An
       option that fails a mandatory requirement is never scored. */
    function trade(weights, options) {
        const sum = weights.reduce((a, b) => a + b, 0);
        need(sum > 0 && weights.every(w => w >= 0), 'Weights must be nonnegative and not all zero');
        const w = weights.map(x => x / sum);
        const ranked = options.filter(o => o.pass !== false)
            .map(o => ({ name: o.name, scores: o.scores, total: o.scores.reduce((a, s, i) => a + s * w[i], 0) }))
            .sort((a, b) => b.total - a.total);
        return { weights: w, ranked, rejected: options.filter(o => o.pass === false).map(o => o.name) };
    }
    /* How far one weight (as a share of the total, others kept in proportion)
       must move before a different option wins. Null if none ever does. */
    function flipWeight(weights, options, index) {
        const base = trade(weights, options), winner = base.ranked[0], w = base.weights, now = w[index];
        const rest = o => now < 1 ? o.scores.reduce((a, s, i) => i === index ? a : a + s * w[i], 0) / (1 - now) : 0;
        let best = null;
        for (const other of base.ranked.slice(1)) {
            // x*s + (1-x)*rest is a straight line in x; find where the two cross.
            const a = winner.scores[index] - rest(winner), b = other.scores[index] - rest(other);
            if (Math.abs(a - b) < 1e-12) continue;
            const x = (rest(other) - rest(winner)) / (a - b);
            if (x < 1e-9 || x > 1 - 1e-9) continue;     // a tie at 0% or 100% is not a change
            if (!best || Math.abs(x - now) < Math.abs(best.at - now)) best = { at: x, to: other.name, from: now };
        }
        return best;
    }

    const api = {
        skinDepth, dielectricLoss, conductorLoss, striplineZ0, striplineSpacing, roughness, lineLoss,
        SPU, pulseResponse, eyeHeight, waveform, swingPenalty, random, blockErrorLog10,
        ffe, ffeGain, ctle, passiveCtle, received, noiseGain, receiveStage, bestEqualiser, dfeTrace, Q12, repeater,
        PDN_DEFAULT, pdnImpedance, pdnPeaks, mag, tolerance, trade, flipWeight
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.LinkPower = api;
    if (!root.AD) return;

    // ---------- Drawing ----------
    const INK = '#dce8f1', MUTED = '#a8b9c9', GRID = '#283645', CYAN = '#6ee7ff', GOLD = '#ffce71', VIOLET = '#a78bfa';
    /* Labelled linear axes. x and y are [from, to, step]. */
    function axes(canvas, { x, y, xLabel, yLabel, top = 50, showX = v => String(v), showY = v => String(v) }) {
        const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, left = 80, right = W - 25, bottom = H - 58;
        if (W<800 && top!==25) top = 98;
        const X = v => left + (right - left) * (v - x[0]) / (x[1] - x[0]), Y = v => bottom - (bottom - top) * (v - y[0]) / (y[1] - y[0]);
        c.clearRect(0, 0, W, H); c.font = '15px system-ui'; c.setLineDash([]); c.lineWidth = 1; c.strokeStyle = GRID;
        for (let i = 0; x[0] + i * x[2] <= x[1] + 1e-9; i++) {
            const v = Number((x[0] + i * x[2]).toFixed(6)); c.beginPath(); c.moveTo(X(v), top); c.lineTo(X(v), bottom); c.stroke();
            c.fillStyle = MUTED; c.textAlign = 'center'; c.fillText(showX(v), X(v), bottom + 22);
        }
        for (let i = 0; y[0] + i * y[2] <= y[1] + 1e-9; i++) {
            const v = Number((y[0] + i * y[2]).toFixed(6)); c.beginPath(); c.moveTo(left, Y(v)); c.lineTo(right, Y(v)); c.stroke();
            c.fillStyle = MUTED; c.textAlign = 'right'; c.fillText(showY(v), left - 10, Y(v) + 5);
        }
        c.fillStyle = INK; c.textAlign = 'center'; c.fillText(xLabel.startsWith('One column') && W<550 ? 'Sent above, decided below' : xLabel, W/2, H - 10);
        c.save(); c.translate(22, (top + bottom) / 2); c.rotate(-Math.PI / 2); c.fillText(yLabel, 0, 0); c.restore();
        return { c, X, Y, left, right, top, bottom };
    }
    /* Colour sample beside plain text, so colour is never the only clue. */
    function legend(c, items, left, width) {
        items.forEach((k, i) => {
            const narrow = width<695, x = narrow ? 12 : left + i * width / items.length;
            c.save();
            if (narrow) c.translate(0,20*i-6);
            if (k.dot) { c.fillStyle = k.color; c.beginPath(); c.arc(x + 10, 22, 6, 0, 7); c.fill(); }
            else { c.strokeStyle = k.color; c.lineWidth = 3; c.setLineDash(k.dash || []); c.beginPath(); c.moveTo(x, 22); c.lineTo(x + 24, 22); c.stroke(); c.setLineDash([]); }
            c.fillStyle = INK; c.textAlign = 'left'; c.fillText(k.label, x + 32, 27); c.restore();
        });
    }
    /* One symbol at the receiver, sampled once per symbol. The optional second
       pulse is drawn dashed for comparison. Each is { pulse, at }. */
    api.drawPulse = function (canvas, { now, before }) {
        const v = k => now.pulse[(now.at + Math.round(k * SPU) + now.pulse.length) % now.pulse.length];
        const { c, X, Y, left, right } = axes(canvas, { x: [-2, 8, 1], y: [-0.2, 1, 0.2], showY: n => n.toFixed(1), xLabel: 'Symbols after the main sample', yLabel: 'Voltage (sent: 1)' });
        const trace = (p, color, dash) => {
            c.strokeStyle = color; c.lineWidth = 2.4; c.setLineDash(dash); c.beginPath();
            for (let i = -2 * SPU; i <= 8 * SPU; i++) { const y = Y(p.pulse[(p.at + i + p.pulse.length) % p.pulse.length]); if (i > -2 * SPU) c.lineTo(X(i / SPU), y); else c.moveTo(X(i / SPU), y); }
            c.stroke(); c.setLineDash([]);
        };
        if (before) trace(before, '#8b9eae', [7, 6]);
        trace(now, '#e3edf4', []);
        for (let k = -2; k <= 8; k++) {
            const color = k ? k < 0 ? VIOLET : GOLD : CYAN;
            c.strokeStyle = color; c.lineWidth = 4; c.beginPath(); c.moveTo(X(k), Y(0)); c.lineTo(X(k), Y(v(k))); c.stroke();
            c.fillStyle = color; c.beginPath(); c.arc(X(k), Y(v(k)), 6, 0, 7); c.fill();
            if (Math.abs(v(k)) < 0.0005 || k === -2 || k === 8) continue;
            // Early values go to the left of the rising edge, and a dark outline
            // keeps the others readable where a curve passes behind them.
            const x = X(k) - (k < 0 ? 12 : 0);
            const y = Y(Math.max(0, v(k))) - (k < 0 ? 18 : 13) - (right-left<510 && k>0 ? (k%2)*28 : 0);
            c.textAlign = k < 0 ? 'right' : 'center'; c.strokeStyle = '#101d29'; c.lineWidth = 6; c.lineJoin = 'round';
            c.strokeText(v(k).toFixed(3), x, y); c.fillStyle = INK; c.fillText(v(k).toFixed(3), x, y);
        }
        legend(c, [{ label: 'Early sample', color: VIOLET, dot: 1 }, { label: 'Main sample', color: CYAN, dot: 1 }, { label: 'Late samples', color: GOLD, dot: 1 }]
            .concat(before ? [{ label: 'Without it', color: '#8b9eae', dash: [7, 6] }] : []), left, right - left);
    };
    /* Voltage left after a loss in dB, with the chosen loss marked. */
    api.drawArrival = function (canvas, { sent, db }) {
        const { c, X, Y, left, top, bottom } = axes(canvas, { x: [0, 40, 5], y: [0, sent, sent / 4], top: 25, xLabel: 'Loss (dB)', yLabel: 'Arrives (mV)' });
        const at = x => sent * 10 ** (-x / 20), x = X(db), y = Y(at(db));
        c.strokeStyle = CYAN; c.lineWidth = 3; c.beginPath(); c.moveTo(X(0), Y(sent));
        for (let d = 0.25; d <= 40; d += 0.25) c.lineTo(X(d), Y(at(d)));
        c.stroke();
        c.strokeStyle = GOLD; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(left, y); c.lineTo(x, y); c.lineTo(x, bottom); c.stroke(); c.setLineDash([]);
        c.fillStyle = GOLD; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill();
        c.fillStyle = INK; c.textAlign = db > 30 ? 'right' : 'left'; c.fillText(`${at(db).toFixed(at(db) < 100 ? 1 : 0)} mV`, x + (db > 30 ? -4 : 14), Math.max(top + 18, y - 14));
    };
    /* What the transmitter puts on the line for a bit pattern (1s and 0s). */
    api.drawSent = function (canvas, { taps, bits }) {
        const t = unit(taps), data = bits.map(b => b ? 1 : -1), n = bits.length;
        const out = data.map((_, i) => t.reduce((a, c, k) => a + c * (data[Math.max(0, Math.min(n - 1, i + 1 - k))]), 0));
        const { c, X, Y, left, right } = axes(canvas, { x: [0, n, 1], y: [-1.5, 1.5, 0.5], showX: () => '', showY: v => v.toFixed(1), xLabel: 'Time (one symbol per box)', yLabel: 'Driver output' });
        const steps = (values, color, dash, width) => {
            c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash); c.beginPath();
            values.forEach((v, i) => { if (i) c.lineTo(X(i), Y(v)); else c.moveTo(X(0), Y(v)); c.lineTo(X(i + 1), Y(v)); });
            c.stroke(); c.setLineDash([]);
        };
        steps(data, '#8b9eae', [7, 6], 2); steps(out, CYAN, [], 3);
        c.textAlign = 'center';
        bits.forEach((b, i) => { c.fillStyle = INK; c.fillText(String(b), X(i + 0.5), Y(1.28)); });
        legend(c, [{ label: 'With the filter', color: CYAN }, { label: 'Without it', color: '#8b9eae', dash: [7, 6] }], left, right - left);
    };
    /* Decision feedback, one column per symbol, up to and including step last. */
    api.drawDfe = function (canvas, { steps, last, main }) {
        const n = steps.length, top = Math.ceil(Math.max(0.5, ...steps.map(s => Math.max(Math.abs(s.input), Math.abs(s.corrected)))) * 5 + 0.5) / 5;
        const { c, X, Y, left, right, bottom } = axes(canvas, { x: [0, n, 1], y: [-top - 0.4, top + 0.4, 0.2], top: 45, showX: () => '', showY: v => Math.abs(v) > top + 0.01 ? '' : v.toFixed(1), xLabel: 'One column per symbol: sent bit on top, decided bit below', yLabel: 'Voltage at the slicer' });
        c.strokeStyle = '#e3edf4'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(left, Y(0)); c.lineTo(right, Y(0)); c.stroke();
        for (const v of [main, -main]) { c.strokeStyle = '#8b9eae'; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(left, Y(v)); c.lineTo(right, Y(v)); c.stroke(); c.setLineDash([]); }
        c.textAlign = 'center';
        steps.forEach((s, i) => {
            const x = X(i + 0.5), bit = b => b > 0 ? '1' : '0';
            c.fillStyle = i > last ? '#5d6f7e' : INK; c.fillText(bit(s.sent), x, Y(top + 0.2) + 5);
            if (i > last) return;
            c.strokeStyle = GOLD; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, Y(s.input)); c.lineTo(x, Y(s.corrected)); c.stroke();
            c.fillStyle = '#101d29'; c.beginPath(); c.arc(x, Y(s.input), 6, 0, 7); c.fill(); c.stroke();
            c.fillStyle = CYAN; c.beginPath(); c.arc(x, Y(s.corrected), 7, 0, 7); c.fill();
            c.fillStyle = s.wrong ? GOLD : INK; c.font = s.wrong ? 'bold 16px system-ui' : '15px system-ui';
            c.fillText(bit(s.decided) + (s.wrong ? ' ✗' : ''), x, Y(-top - 0.2) + 5); c.font = '15px system-ui';
            if (s.hit) { c.strokeStyle = VIOLET; c.lineWidth = 2; c.strokeRect(X(i) + 4, Y(top + 0.36), X(1) - X(0) - 8, bottom - Y(top + 0.36) - 4); }
        });
        legend(c, [{ label: 'As received', color: GOLD, dot: 1 }, { label: 'After the feedback', color: CYAN, dot: 1 }, { label: 'Clean level', color: '#8b9eae', dash: [3, 5] }], left, right - left);
    };
    /* A stacked bar against a limit. parts = [{ label, value, color }] in dB. */
    api.drawBudget = function (canvas, { parts, limit }) {
        const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, left = 25, right = W - 25, y = 70, h = 70;
        const total = parts.reduce((a, p) => a + p.value, 0), max = Math.max(total, limit) * 1.06, X = v => left + (right - left) * v / max;
        c.clearRect(0, 0, W, H); c.font = '15px system-ui';
        let at = 0;
        parts.forEach((p, i) => {
            const a = X(at), b = X(at + p.value); at += p.value;
            c.fillStyle = p.color; c.fillRect(a, y, Math.max(0, b - a - 2), h);
            if (p.value > 0 && b - a > 42) { c.fillStyle = '#0b141c'; c.textAlign = 'center'; c.fillText(p.value.toFixed(1), (a + b) / 2, y + h / 2 + 5); }
            const cols = W<680 ? 2 : 3;
            const x = 8 + (i % cols) * (W-12) / cols, row = H - (cols===2 ? 69 : 52) + Math.floor(i / cols) * 26;
            c.fillStyle = p.color; c.fillRect(x, row - 12, 14, 14);
            c.fillStyle = INK; c.textAlign = 'left'; c.fillText(`${W<480 ? p.label.replace('Processor package','CPU package') : p.label}: ${p.value.toFixed(1)} dB`, x + 22, row);
        });
        c.strokeStyle = '#e3edf4'; c.lineWidth = 2.5; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(X(limit), y - 18); c.lineTo(X(limit), y + h + 18); c.stroke(); c.setLineDash([]);
        c.fillStyle = INK; c.textAlign = 'right'; c.fillText(`Limit ${limit.toFixed(1)} dB`, X(limit) - 8, y - 22);
        c.fillStyle = MUTED; c.textAlign = 'left';
        for (let v = 0; v <= max; v += 5) { c.fillRect(X(v), y + h + 4, 1, 8); c.fillText(String(v), X(v) + 3, y + h + 28); }
    };
    /* Signal and noise along a path with or without a repeater. */
    api.drawLevels = function (canvas, { result, total, at, noise }) {
        const { c, X, Y, left, right, top, bottom } = axes(canvas, { x: [0, total, 5], y: [-60, 10, 10], xLabel: 'Line loss from the transmitter (dB at Nyquist)', yLabel: 'Level (dB)' });
        const line = (k, color, dash) => {
            c.strokeStyle = color; c.lineWidth = 3; c.setLineDash(dash); c.beginPath(); let pen = false;
            for (const p of result.path) { if (!Number.isFinite(p[k])) { pen = false; continue; } if (pen) c.lineTo(X(p[0]), Y(p[k])); else { c.moveTo(X(p[0]), Y(p[k])); pen = true; } }
            c.stroke(); c.setLineDash([]);
        };
        c.strokeStyle = '#8b9eae'; c.lineWidth = 1.8; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(left, Y(noise)); c.lineTo(right, Y(noise)); c.stroke(); c.setLineDash([]);
        if (at !== null) { c.strokeStyle = VIOLET; c.lineWidth = 2; c.strokeRect(X(at) - 9, top, 18, bottom - top); }
        line(1, CYAN, []); line(2, GOLD, [9, 5]);
        const end = result.path[result.path.length - 1];
        for (const [v, color] of [[end[1], CYAN], [Number.isFinite(end[2]) ? end[2] : noise, GOLD]]) { c.fillStyle = color; c.beginPath(); c.arc(X(total), Y(v), 7, 0, 7); c.fill(); }
        legend(c, [{ label: 'Signal', color: CYAN }, { label: 'Noise carried along', color: GOLD, dash: [9, 5] }, { label: 'Noise of one receiver', color: '#8b9eae', dash: [3, 5] }]
            .concat(at !== null ? [{ label: 'Repeater', color: VIOLET }] : []), left, right - left);
    };
    /* A folded eye, two symbols wide, with the worst-case opening boxed. */
    api.drawEye = function (canvas, { pulse, levels, eye, color = '#6ee7ff' }) {
        const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
        const left = 70, right = W - 25, top = 20, bottom = H - 45, pw = right - left, ph = bottom - top;
        const X = u => left + pw * u / 2, Y = v => bottom - ph * (v + 1.15) / 2.3;
        c.clearRect(0, 0, W, H); c.font = '14px system-ui'; c.lineWidth = 1;
        for (const v of [-1, -0.5, 0, 0.5, 1]) {
            c.strokeStyle = '#283645'; c.beginPath(); c.moveTo(left, Y(v)); c.lineTo(right, Y(v)); c.stroke();
            c.fillStyle = '#a8b9c9'; c.textAlign = 'right'; c.fillText(v.toFixed(1), left - 10, Y(v) + 5);
        }
        const wave = waveform(pulse, levels, 420, 3, eye), start = (eye.at % SPU + SPU / 2) % SPU;
        c.save(); c.beginPath(); c.rect(left, top, pw, ph); c.clip();
        c.strokeStyle = color; c.globalAlpha = 0.22; c.lineWidth = 1.3;
        for (let s = 0; start + (s + 2) * SPU < wave.length; s++) {
            c.beginPath();
            for (let i = 0; i <= 2 * SPU; i++) {
                const x = X(i / SPU), y = Y(wave[start + s * SPU + i]);
                if (i) c.lineTo(x, y); else c.moveTo(x, y);
            }
            c.stroke();
        }
        c.restore();
        if (eye.height > 0) {
            c.strokeStyle = '#ffce71'; c.lineWidth = 2;
            for (let k = 0; k < levels - 1; k++) {
                const mid = eye.main * (-1 + (2 * k + 1) / (levels - 1));
                for (const u of [0.5, 1.5]) c.strokeRect(X(u) - pw * 0.03, Y(mid + eye.height / 2), pw * 0.06, Y(mid - eye.height / 2) - Y(mid + eye.height / 2));
            }
        }
        c.fillStyle = '#dce8f1'; c.textAlign = 'center'; c.fillText('Time (two symbols wide)', left + pw / 2, H - 12);
        c.save(); c.translate(18, top + ph / 2); c.rotate(-Math.PI / 2); c.fillText('Received voltage (sent: ±1)', 0, 0); c.restore();
    };
    /* Impedance on two logarithmic axes: Hz across, milliohms up. */
    api.plotImpedance = function (canvas, { curves, target, fMin = 1e3, fMax = 1e9, zMin = 0.1, zMax = 1000 }) {
        const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
        const left = 85, right = W - 25, top = W<800 ? 116 : 50, bottom = H - (W<620 ? 74 : 60), pw = right - left, ph = bottom - top;
        const X = f => left + pw * Math.log(f / fMin) / Math.log(fMax / fMin);
        const Y = z => bottom - ph * Math.log(z / zMin) / Math.log(zMax / zMin);
        const name = f => f >= 1e9 ? f / 1e9 + ' GHz' : f >= 1e6 ? f / 1e6 + ' MHz' : f / 1e3 + ' kHz';
        c.clearRect(0, 0, W, H); c.font = '15px system-ui'; c.lineWidth = 1; c.strokeStyle = '#283645';
        for (let f = fMin; f <= fMax * 1.001; f *= 10) {
            c.beginPath(); c.moveTo(X(f), top); c.lineTo(X(f), bottom); c.stroke();
            c.fillStyle = '#a8b9c9'; c.textAlign = 'center'; c.fillText(name(f), X(f), bottom + 20 + (W<620 && Math.round(Math.log10(f))%2 ? 16 : 0));
        }
        for (let z = zMin; z <= zMax * 1.001; z *= 10) {
            c.beginPath(); c.moveTo(left, Y(z)); c.lineTo(right, Y(z)); c.stroke();
            c.fillStyle = '#a8b9c9'; c.textAlign = 'right'; c.fillText(String(Number(z.toPrecision(2))), left - 10, Y(z) + 5);
        }
        c.save(); c.beginPath(); c.rect(left, top, pw, ph); c.clip();
        if (target) { c.strokeStyle = '#e3edf4'; c.setLineDash([3, 5]); c.lineWidth = 1.8; c.beginPath(); c.moveTo(left, Y(target)); c.lineTo(right, Y(target)); c.stroke(); }
        for (const k of curves) {
            c.strokeStyle = k.color; c.setLineDash(k.dash || []); c.lineWidth = 2.4; c.beginPath();
            for (let i = 0; i <= 700; i++) { const f = fMin * (fMax / fMin) ** (i / 700), y = Y(k.fn(f)); if (i) c.lineTo(X(f), y); else c.moveTo(X(f), y); }
            c.stroke();
        }
        c.restore(); c.setLineDash([]); c.textAlign = 'left';
        const names = curves.concat(target ? [{ label: 'Target (dotted)', color: '#e3edf4' }] : []);
        names.forEach((k, i) => { c.fillStyle = k.color; c.fillText(k.label, W<800 ? 14 : left+i*pw/names.length, W<800 ? 18+i*19 : 25); });
        c.fillStyle = '#dce8f1'; c.textAlign = 'center'; c.fillText('Frequency', left + pw / 2, H - 12);
        c.save(); c.translate(20, top + ph / 2); c.rotate(-Math.PI / 2); c.fillText('Impedance at the die (mΩ)', 0, 0); c.restore();
    };
    /* Counts per bin, with labelled vertical limits: [{ x, label, color }]. */
    api.histogram = function (canvas, { samples, lo, hi, bins = 48, marks = [], xLabel = '' }) {
        const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
        const left = 25, right = W - 25, top = 75, bottom = H - 60, pw = right - left, ph = bottom - top;
        const X = x => left + pw * (x - lo) / (hi - lo), count = new Array(bins).fill(0);
        for (const s of samples) { const i = Math.floor(bins * (s - lo) / (hi - lo)); if (i >= 0 && i < bins) count[i]++; }
        const most = Math.max(...count, 1);
        c.clearRect(0, 0, W, H); c.font = '15px system-ui'; c.fillStyle = '#34d399';
        count.forEach((n, i) => c.fillRect(left + i * pw / bins + 1, bottom - ph * n / most, pw / bins - 2, ph * n / most));
        c.strokeStyle = '#8b9eae'; c.lineWidth = 1; c.beginPath(); c.moveTo(left, bottom); c.lineTo(right, bottom); c.stroke();
        c.fillStyle = '#a8b9c9'; c.textAlign = 'center';
        for (let i = 1; i < 8; i+=(W<510?2:1)) { const x = lo + (hi - lo) * i / 8; c.fillText(x.toFixed(3), X(x), bottom + 22); }
        marks.forEach(m => {
            c.strokeStyle = m.color; c.lineWidth = 2; c.setLineDash(m.dash || []);
            c.beginPath(); c.moveTo(X(m.x), top - 5); c.lineTo(X(m.x), bottom); c.stroke();
        });
        c.setLineDash([]); c.textAlign = 'left';
        const names = marks.filter(m => m.label);
        names.forEach((m, i) => { c.fillStyle = m.color; c.fillText(m.label, W<800 ? 10 : left+i*pw/names.length, W<800 ? 16+i*18 : 28); });
        c.fillStyle = '#dce8f1'; c.textAlign = 'center'; c.fillText(xLabel, W / 2, H - 12);
    };
    if (root.FigureQuality?.responsivePlot) {
        for (const key of ['drawPulse','drawArrival','drawSent','drawDfe','drawBudget',
            'drawLevels','drawEye','plotImpedance','histogram']) {
            api[key] = root.FigureQuality.responsivePlot(api[key]);
        }
    }
    /* The regulator-to-die ladder with the default values. */
    api.ladderDiagram = function (host) {
        const p = PDN_DEFAULT, ohms = r => (r * 1e3).toFixed(1) + ' mΩ', henries = l => l >= 1e-9 ? l * 1e9 + ' nH' : (l * 1e12).toFixed(0) + ' pH';
        document.getElementById(host).innerHTML = root.ComponentModels.diagram({
            width: 368, height: 615,
            title: 'Power delivery ladder, from the regulator at the top to the load at the bottom. Each stage adds a series R and L and one capacitor branch to ground.',
            parts: [
                { key: 'resistor', x: 85, y: 65, rotate: 90, label: 'R reg', value: ohms(p.rVrm), labelPos: 'left' },
                { key: 'inductor', x: 85, y: 115, rotate: 90, label: 'L reg', value: henries(p.lVrm), labelPos: 'left', labelDx: 2 },
                { key: 'resistor', x: 125, y: 150, value: '6 mΩ', labelPos: 'top', labelDy: -3 },
                { key: 'inductor', x: 178, y: 150, value: '2 nH', labelPos: 'top', labelDy: -4 },
                { key: 'capacitor', x: 231, y: 150, value: '220 µF', labelPos: 'top' },
                { key: 'ground', x: 262, y: 174 },
                { key: 'resistor', x: 85, y: 185, rotate: 90, label: 'R board', value: ohms(p.rPlane), labelPos: 'left' },
                { key: 'inductor', x: 85, y: 235, rotate: 90, label: 'L board', value: henries(p.lPlane), labelPos: 'left', labelDx: 2 },
                { key: 'resistor', x: 125, y: 270, value: '4 mΩ', labelPos: 'top', labelDy: -3 },
                { key: 'inductor', x: 178, y: 270, value: '0.6 nH', labelPos: 'top', labelDy: -4 },
                { key: 'capacitor', x: 231, y: 270, value: '10 µF', labelPos: 'top' },
                { key: 'ground', x: 262, y: 294 },
                { key: 'resistor', x: 85, y: 305, rotate: 90, label: 'R balls', value: ohms(p.rBall), labelPos: 'left' },
                { key: 'inductor', x: 85, y: 355, rotate: 90, label: 'L balls', value: henries(p.lBall), labelPos: 'left', labelDx: 2 },
                { key: 'resistor', x: 125, y: 390, value: '8 mΩ', labelPos: 'top', labelDy: -3 },
                { key: 'inductor', x: 178, y: 390, value: '120 pH', labelPos: 'top', labelDy: -4 },
                { key: 'capacitor', x: 231, y: 390, value: '1 µF', labelPos: 'top' },
                { key: 'ground', x: 262, y: 414 },
                { key: 'resistor', x: 85, y: 425, rotate: 90, label: 'R bumps', value: ohms(p.rBump), labelPos: 'left' },
                { key: 'inductor', x: 85, y: 475, rotate: 90, label: 'L bumps', value: henries(p.lBump), labelPos: 'left', labelDx: 2 },
                { key: 'resistor', x: 125, y: 510, value: '4 mΩ', labelPos: 'top', labelDy: -3 },
                { key: 'capacitor', x: 231, y: 510, value: '200 nF', labelPos: 'top' },
                { key: 'ground', x: 262, y: 534 },
                { key: 'vsource', x: 240, y: 65, label: 'VREG', value: '0.8 V', labelPos: 'right' },
                { key: 'ground', x: 240, y: 105 },
                { key: 'isource', x: 85, y: 550, rotate: 180, label: 'Load', labelPos: 'right' },
                { key: 'ground', x: 85, y: 595 }
            ],
            wires: [
                [[85,140],[85,160]], [[85,150],[100,150]], [[150,150],[153,150]], [[203,150],[206,150]],
                [[256,150],[262,150],[262,164]], [[85,260],[85,280]], [[85,270],[100,270]], [[150,270],[153,270]],
                [[203,270],[206,270]], [[256,270],[262,270],[262,284]], [[85,380],[85,400]], [[85,390],[100,390]],
                [[150,390],[153,390]], [[203,390],[206,390]], [[256,390],[262,390],[262,404]], [[85,500],[85,520]],
                [[85,510],[100,510]], [[150,510],[206,510]], [[256,510],[262,510],[262,524]],
                [[85,40],[85,25],[240,25],[240,40]], [[240,90],[240,95]], [[85,510],[85,525]], [[85,575],[85,585]]
            ],
            dots: [[85,150], [85,270], [85,390], [85,510]],
            texts: [{ x: 278, y: 154, text: '2 × bulk', size: 12, anchor: 'start', weight: 'bold' }, { x: 278, y: 274, text: '12 × ceramic', size: 12, anchor: 'start', weight: 'bold' }, { x: 278, y: 394, text: 'Package', size: 12, anchor: 'start', weight: 'bold' }, { x: 278, y: 409, text: '(optional)', size: 12, anchor: 'start' }, { x: 278, y: 514, text: 'Die', size: 12, anchor: 'start', weight: 'bold' }]
        });
    };
})(typeof window !== 'undefined' ? window : globalThis);
