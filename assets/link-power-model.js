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
       adjacent levels are 2/(M-1) apart and a full-swing NRZ eye is 2. */
    function eyeHeight(pulse, levels) {
        let best = { height: -Infinity, at: 0, main: 0, isi: 0 };
        for (let s = 0; s < 4 * SPU; s++) {
            let sum = 0;
            for (let i = s % SPU; i < pulse.length; i += SPU) sum += Math.abs(pulse[i]);
            const isi = sum - Math.abs(pulse[s]), height = 2 * (pulse[s] / (levels - 1) - isi);
            if (height > best.height) best = { height, at: s, main: pulse[s], isi };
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
    /* Random symbols through the pulse response; used to draw a folded eye. */
    function waveform(pulse, levels, symbols, seed = 1) {
        const next = random(seed), tail = 40, data = [];
        for (let i = 0; i < symbols + tail; i++) data.push(2 * Math.floor(next() * levels) / (levels - 1) - 1);
        const out = new Float64Array(symbols * SPU);
        for (let i = 0; i < out.length; i++) {
            const sym = Math.floor(i / SPU) + tail, phase = i % SPU;
            let v = 0;
            for (let k = 0; k < tail; k++) v += data[sym - k] * pulse[k * SPU + phase];
            out[i] = v;
        }
        return out;
    }
    const swingPenalty = levels => 20 * Math.log10(levels - 1);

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
        PDN_DEFAULT, pdnImpedance, pdnPeaks, mag, tolerance, trade, flipWeight
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.LinkPower = api;
    if (!root.AD) return;

    // ---------- Drawing ----------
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
        const wave = waveform(pulse, levels, 420, 3), start = (eye.at % SPU + SPU / 2) % SPU;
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
        const left = 85, right = W - 25, top = 50, bottom = H - 60, pw = right - left, ph = bottom - top;
        const X = f => left + pw * Math.log(f / fMin) / Math.log(fMax / fMin);
        const Y = z => bottom - ph * Math.log(z / zMin) / Math.log(zMax / zMin);
        const name = f => f >= 1e9 ? f / 1e9 + ' GHz' : f >= 1e6 ? f / 1e6 + ' MHz' : f / 1e3 + ' kHz';
        c.clearRect(0, 0, W, H); c.font = '15px system-ui'; c.lineWidth = 1; c.strokeStyle = '#283645';
        for (let f = fMin; f <= fMax * 1.001; f *= 10) {
            c.beginPath(); c.moveTo(X(f), top); c.lineTo(X(f), bottom); c.stroke();
            c.fillStyle = '#a8b9c9'; c.textAlign = 'center'; c.fillText(name(f), X(f), bottom + 22);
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
        names.forEach((k, i) => { c.fillStyle = k.color; c.fillText(k.label, left + i * pw / names.length, 25); });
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
        for (let i = 1; i < 8; i++) { const x = lo + (hi - lo) * i / 8; c.fillText(x.toFixed(3), X(x), bottom + 22); }
        marks.forEach(m => {
            c.strokeStyle = m.color; c.lineWidth = 2; c.setLineDash(m.dash || []);
            c.beginPath(); c.moveTo(X(m.x), top - 5); c.lineTo(X(m.x), bottom); c.stroke();
        });
        c.setLineDash([]); c.textAlign = 'left';
        const names = marks.filter(m => m.label);
        names.forEach((m, i) => { c.fillStyle = m.color; c.fillText(m.label, left + i * pw / names.length, 28); });
        c.fillStyle = '#dce8f1'; c.textAlign = 'center'; c.fillText(xLabel, W / 2, H - 12);
    };
    /* The regulator-to-die ladder with the default values. */
    api.ladderDiagram = function (host) {
        const el = document.getElementById(host), p = PDN_DEFAULT;
        const s = root.AD.Schematic.create(el, { width: 1150, height: 470 });
        s.voltageSource(60, 200, 'vertical', { label: 'VREG', value: '0.8 V' });
        s.wire([[60, 200], [60, 80], [90, 80]]);
        const series = (x, r, l, name) => {
            s.resistor(x, 80, 'horizontal', { label: 'R ' + name, value: (r * 1e3).toFixed(1) + ' mΩ' });
            s.wire([[x + 50, 80], [x + 80, 80]]);
            s.inductor(x + 80, 80, 'horizontal', { label: 'L ' + name, value: l >= 1e-9 ? l * 1e9 + ' nH' : (l * 1e12).toFixed(0) + ' pH' });
        };
        const branch = (x, title, r, l, c) => {
            s.junction(x, 80); s.wire([[x, 80], [x, 140]]);
            s.resistor(x, 140, 'vertical', { label: r });
            if (l) { s.wire([[x, 190], [x, 220]]); s.inductor(x, 220, 'vertical', { label: l }); s.wire([[x, 270], [x, 300]]); }
            else s.wire([[x, 190], [x, 300]]);
            s.capacitor(x, 300, 'vertical', { label: c });
            s.wire([[x, 350], [x, 390]]); s.ground(x, 390);
            s.text(x, 445, title, { size: 13, bold: true });
        };
        series(90, p.rVrm, p.lVrm, 'reg'); s.wire([[220, 80], [330, 80]]);
        branch(260, '2 × bulk', '6 mΩ', '2 nH', '220 µF');
        series(330, p.rPlane, p.lPlane, 'board'); s.wire([[460, 80], [580, 80]]);
        branch(510, '12 × ceramic', '4 mΩ', '0.6 nH', '10 µF');
        series(580, p.rBall, p.lBall, 'balls'); s.wire([[710, 80], [840, 80]]);
        branch(760, 'Package (optional)', '8 mΩ', '120 pH', '1 µF');
        series(840, p.rBump, p.lBump, 'bumps'); s.wire([[970, 80], [1090, 80], [1090, 200]]);
        branch(1010, 'Die', '4 mΩ', null, '200 nF');
        s.currentSource(1090, 200, 'vertical', { label: 'Load', direction: 'down' });
        s.wire([[1090, 250], [1090, 390]]); s.ground(1090, 390);
        s.wire([[60, 250], [60, 390]]); s.ground(60, 390);
        s.finalize();
        return s;
    };
})(typeof window !== 'undefined' ? window : globalThis);
