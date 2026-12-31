/* synth-measure.js - the measuring desk of tools/test-synth-lab.js. It runs in the page of the test, beside assets/synth-lab.js.
   It renders the instruments with an OfflineAudioContext and reads the numbers from the samples. Nothing here comes from the instruments themselves. */
window.Desk = (() => {
    'use strict';
    const RATE = 48000, L = () => window.SynthLab.engine, TURN = 2 * Math.PI, wait = (ctx, t, f) => ctx.suspend(t).then(() => { f(); ctx.resume(); });
    /* The part of a wave at one frequency, with a Hann window: [size, phase]. */
    function part(x, hz, from, length, rate = RATE) {
        let re = 0, im = 0, sum = 0;
        for (let i = 0; i < length; i++) { const w = 0.5 - 0.5 * Math.cos(TURN * i / length), a = TURN * hz * i / rate, v = x[from + i] * w; re += v * Math.cos(a); im -= v * Math.sin(a); sum += w; }
        return [2 * Math.hypot(re, im) / sum, Math.atan2(im, re)];
    }
    /* The exact frequency near a guess, from the phase of the wave at two moments. */
    function pitch(x, guess, from, length, rate = RATE) {
        let hz = guess;
        for (let turn = 0; turn < 3; turn++) {
            const gap = Math.round(rate / hz * 4), a = part(x, hz, from, length, rate)[1], b = part(x, hz, from + gap, length, rate)[1], expected = TURN * hz * gap / rate;
            let d = b - a - expected; d -= TURN * Math.round(d / TURN); hz += d * rate / (TURN * gap);
        }
        return hz;
    }
    /* The pitch of a tone, cycle by cycle: [the middle of the cycle in seconds, hertz]. A cycle lasts from one rising zero crossing to the next one, or from one falling crossing to the next one. The crossing itself lies between two samples, on the straight line from one to the other.
       It needs a single tone that crosses zero twice in a cycle, such as a triangle. */
    function cycles(x, from, to, rate = RATE) {
        const out = [], last = [];
        for (let i = from + 1; i < to; i++) { const up = x[i] >= 0 ? 1 : 0; if (up === (x[i - 1] >= 0 ? 1 : 0)) continue; const t = (i - 1 + x[i - 1] / (x[i - 1] - x[i])) / rate; if (last[up] !== undefined) out.push([(t + last[up]) / 2, 1 / (t - last[up])]); last[up] = t; }
        return out;
    }
    /* The highest and the lowest pitch under a slow wave, in cents from `base`. Each value is the mean over one cycle. The slow wave is a triangle, so this mean blunts its tip by a quarter of the way that it covers in one cycle: 1.4 of 30 cents at 6 Hz and 130.8 Hz. The middle one of all steps from a cycle to the next is that way, and a quarter of it comes back. */
    function tips(x, base, from, to, rate = RATE) {
        const l = cycles(x, from, to, rate).map(v => cents(v[1], base)), steps = l.slice(2).map((v, i) => Math.abs(v - l[i])).sort((a, b) => a - b), way = steps[steps.length >> 1]; return [Math.max(...l) + way / 4, Math.min(...l) - way / 4];
    }
    /* How often the pitch rises through `middle` in a second. It counts only after the pitch was a quarter of the way down. */
    function turning(x, middle, from, to, rate = RATE) {
        const l = cycles(x, from, to, rate).map(([t, hz]) => [t, hz - middle]), most = Math.max(...l.map(v => Math.abs(v[1]))), ups = []; let low = false; for (const [t, v] of l) if (v < -most / 4) low = true; else if (v >= 0 && low) { ups.push(t); low = false; } return (ups.length - 1) / (ups[ups.length - 1] - ups[0]);
    }
    /* A tone whose loudness or pitch changes 120 times a second has side tones 120 Hz above and below it. Half the distance between the strongest one on each side is the rate. It needs 1.4 s of the sound. Side tones below a thousandth of the tone do not count, and without any there is no number. */
    function sides(x, hz, from) {
        const N = 65536, p = power(x, from, N), bin = v => Math.round(v * N / RATE), tone = Math.max(...p.subarray(bin(hz - 5), bin(hz + 5))), find = (a, b) => { let best = bin(a); for (let i = best; i < bin(b); i++) if (p[i] > p[best]) best = i; return p[best] < 1e-6 * tone ? NaN : pitch(x, best * RATE / N, from, RATE); };
        return (find(hz + 10, 1.5 * hz) - find(hz / 2, hz - 10)) / 2;
    }
    const cents = (a, b) => 1200 * Math.log2(a / b), top = (x, from = 0, to = x.length) => { let m = 0; for (let i = from; i < to; i++) m = Math.max(m, Math.abs(x[i])); return m; };
    const effective = (x, from, to) => { let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return Math.sqrt(s / (to - from)); };
    /* One voice of the synthesizer. play(voice, at) plans the notes, and at(t, f) does something in the middle of the sound. */
    async function voice(set, seconds, play, { guard = 0 } = {}) {
        const ctx = new OfflineAudioContext(1, Math.round(seconds * RATE), RATE), v = L().voice(ctx, { ...L().start.synth, ...set });
        if (guard) { const g = L().guard(ctx, guard); v.out.connect(g.input); g.out.connect(ctx.destination); } else v.out.connect(ctx.destination);
        play(v, (t, f) => wait(ctx, t, f)); return (await ctx.startRendering()).getChannelData(0);
    }
    /* The pedal board with a sound of the test in place of the guitar. Returns [before, after]. */
    async function board(set, wave, seconds, { guard = 0, change, drums, match, timed = false } = {}) {
        await L().rounds();
        const ctx = new OfflineAudioContext(guard ? 1 : 2, Math.round(seconds * RATE), RATE), phrase = { rate: RATE, guitar: wave, drums: drums || new Float32Array(wave.length) };
        const all = { ...L().start.pedals, ...Object.fromEntries(L().PEDALS.map(p => [p, false])), ...set }, b = L().board(ctx, all, phrase); if (match) b.match(match);
        if (guard) { const g = L().guard(ctx, guard); b.out.connect(g.input); g.out.connect(ctx.destination); }
        else { const m = ctx.createChannelMerger(2); b.before.connect(m, 0, 0); b.after.connect(m, 0, 1); m.connect(ctx.destination); }
        b.begin(0); const real = [window.setTimeout, window.clearTimeout];
        /* A calculated sound runs much faster than the clock. A pedal that waits 30 ms with setTimeout for the end of a fade would then act far too late and jump. With `timed` such a wait lasts 30 ms of the sound. */
        if (timed) { const gone = new Set(); let id = 0; window.setTimeout = (f, ms = 0) => { const me = ++id, at = n => { const t = (Math.ceil((ctx.currentTime + ms / 1000) * RATE / 128) + n) * 128 / RATE; if (t < seconds && n < 9) wait(ctx, t, () => { if (!gone.has(me)) f(); }).catch(() => at(n + 1)); }; at(0); return me; }; window.clearTimeout = me => gone.add(me); }
        if (change) change(b, (t, f) => wait(ctx, t, f));
        const out = await ctx.startRendering().finally(() => { [window.setTimeout, window.clearTimeout] = real; }); return Array.from({ length: out.numberOfChannels }, (_, i) => out.getChannelData(i));
    }
    const sine = (hz, size, seconds) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => size * Math.sin(TURN * hz * i / RATE));
    const noise = seconds => { let s = 7; return Float32Array.from({ length: Math.round(seconds * RATE) }, () => { s = (s * 1103515245 + 12345) % 2147483648; return 0.4 * (s / 1073741824 - 1); }); };

    const plain = { wave: 'saw', detune: 0, octave: 0, filter: false, envelope: false, lfo: false };
    /* A sharp step in a wave shows up in its second difference. The largest one around a change is compared with the same sound before and after it, or with a step of 1% where that sound is smooth. */
    const kink = (x, from, to) => { let m = 0; for (let i = Math.max(2, from); i < to; i++) m = Math.max(m, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2])); return m; };
    const click = (x, at, own = 0) => { const a = Math.round(at * RATE), before = kink(x, a - 9600, a - 10), after = kink(x, a + 9600, a + 19200), step = kink(x, a - 10, a + 9600); return step / Math.max(before, after, own, 0.01 * top(x, a - 9600, a + 9600)); };

    /* ---- The ready sounds ---- */
    /* How the ear weighs a sound, after ITU-R BS.1770: a lift above 1.5 kHz and less below 60 Hz, for any sample rate. At 48 kHz the formulas give the numbers of its two tables. */
    function weighed(x, rate) {
        const K = Math.tan(Math.PI * 1681.974450955533 / rate), Q = 0.7071752369554196, V = Math.pow(10, 3.999843853973347 / 20), B = Math.pow(V, 0.4996667741545416), a = 1 + K / Q + K * K, k = Math.tan(Math.PI * 38.13547087602444 / rate), q = 0.5003270373238773, c = 1 + k / q + k * k; let y = x;
        for (const [b0, b1, b2, a1, a2] of [[(V + B * K / Q + K * K) / a, 2 * (K * K - V) / a, (V - B * K / Q + K * K) / a, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a], [1, -2, 1, 2 * (k * k - 1) / c, (1 - k / q + k * k) / c]]) { const out = new Float64Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < y.length; i++) { const v = b0 * y[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; out[i] = v; } y = out; }
        return y;
    }
    /* The energy of N samples in each step of rate/N hertz, N a power of 2, with a Hann window over the first `length` of them. */
    function power(x, from, N, length = N) {
        const re = new Float64Array(N), im = new Float64Array(N), bits = Math.log2(N); for (let i = 0; i < length; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); re[r] = x[from + i] * (0.5 - 0.5 * Math.cos(TURN * i / length)); }
        for (let n = 2; n <= N; n *= 2) for (let k = 0, h = n / 2; k < h; k++) { const c = Math.cos(TURN * k / n), s = -Math.sin(TURN * k / n); for (let i = k; i < N; i += n) { const j = i + h, p = re[j] * c - im[j] * s, q = re[j] * s + im[j] * c; re[j] = re[i] - p; im[j] = im[i] - q; re[i] += p; im[i] += q; } }
        return Float64Array.from({ length: N / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2);
    }
    /* The loudest 0.4 s of a sound, in LUFS. */
    const loudness = (x, from, rate) => { const y = weighed(x, rate), n = Math.round(0.4 * rate); let most = 0; for (let i = from; i + n <= y.length; i += n >> 3) most = Math.max(most, effective(y, i, i + n)); return -0.691 + 20 * Math.log10(most + 1e-9); };
    /* Two rounds of the tune, as the page plays it. */
    const tune = (set, seconds) => { const all = { ...L().start.synth, ...set }; return voice(all, seconds || 0.1 + 480 / all.tempo, v => { const s = L().sequence(v, () => all); s.begin(0.1); s.plan(seconds || 0.1 + 480 / all.tempo); }); };
    /* Thirty sines of equal height, 100 Hz apart, through a board. For each moment, what the pedals do to each of them. */
    async function comb(set, seconds) {
        const wave = Float32Array.from({ length: Math.round((seconds + 0.6) * RATE) }, (_, i) => { let v = 0; for (let k = 1; k <= 30; k++) v += 0.02 * Math.sin(TURN * 100 * k * i / RATE - Math.PI * k * k / 30); return v; }), [a, b] = await board(set, wave, seconds + 0.5), out = [];
        for (let t = 0.2; t < seconds + 0.2; t += 0.05) { const i = Math.round(t * RATE); out.push([t, Array.from({ length: 30 }, (_, k) => part(b, 100 * (k + 1), i, 2400)[0] / part(a, 100 * (k + 1), i, 2400)[0])]); } return out;
    }

    const views = (kind, blocks) => Object.entries(window.SynthCircuits.CIRCUITS).filter(([v, c]) => (kind === 'synth') === !L().PEDALS.includes(v) && blocks.includes(c.of || v)), group = kind => kind === 'synth' ? L().SYNTH : L().PEDAL;
    return {
        cents, kink, part, pitch, tips, turning, sides, voice, board, RATE, comb,
        /* The knobs that a lesson shows, the swaps of its circuits (first none) and what its questions change. */
        knobs: (kind, blocks) => blocks.flatMap(b => Object.keys(group(kind)[b].knobs)).filter(k => k !== 'sweep' || blocks.includes('envelope')),
        swaps: (kind, blocks) => [{}, ...views(kind, blocks).flatMap(([, c]) => Object.entries(c.picks).flatMap(([key, [, list]]) => list.map(([v]) => ({ [key]: v }))))],
        asks: (kind, blocks) => views(kind, blocks).map(([v, c]) => [v, { ...c.ask.change, ...((c.of || v) in L().start[kind] ? { [c.of || v]: true } : {}) }]),
        /* A knob goes through all of its places, 60 changes a second, while a note is held. The sharpest step against the same sound with the knob at rest at five places.
           The two voices of the synthesizer drift past each other, and where their edges fall together, a sawtooth is nearly twice as sharp without any fault. So each moment is compared with the 0.1 s before and after the same moment of the sounds at rest. Only Second voice, Octave and Pulse width move that meeting themselves, and there the sharpest place of the sounds at rest counts. */
        /* Behind the filter a jump of a knob is too soft for that comparison. The fourth difference takes the 24 dB per octave of the filter back, so the jump stands out again. The same way in four times as many places is the sound to compare with, with one voice at the usual pitch, so that each piece of 0.05 s holds enough edges. Samples of 24 bits are rounded, and the fourth difference can make 16 times that error out of it, so no comparison goes below this. Measured: 1.01 to 1.25 with the glide of the knobs, 3.4 to 4.3 without it. */
        async stairs(set, k, name, up) {
            const n = k.steps, way = fine => voice({ ...set, detune: 0, octave: 0, oscillatorC: L().start.synth.oscillatorC, [name]: k.value(up ? 0 : n) }, 0.95 + n / 60, (v, at) => { v.press(110, 0.05); for (let i = 1; i <= n * fine; i++) at(0.6 + (i / fine - 1) / 60, () => v.set({ [name]: k.value(up ? i / fine : n - i / fine) })); }), fourth = (x, i) => { let m = 0; for (let j = i; j < i + 2400; j++) m = Math.max(m, Math.abs(x[j] - 4 * x[j - 1] + 6 * x[j - 2] - 4 * x[j - 3] + x[j - 4])); return m; };
            const a = await way(1), b = await way(4); let most = 0; for (let i = Math.round(0.65 * RATE); i + 2400 < a.length; i += 2400) most = Math.max(most, fourth(a, i) / Math.max(fourth(b, i), 16 * 2 ** -24 * top(b, i, i + 2400))); return most;
        },
        /* The knobs of the envelope move the height of the note, and through the filter how bright it is. While Attack goes down, the note stands at 97% of its height where the sounds at rest stand at 25 to 50%, and an edge is as much sharper as it is higher. So here each moment is compared with a note at rest at the same height: 13 held notes from 0 to the full height, and the way between two of them is straight.
           tall[ms] is the height that the envelope has at each millisecond. The lowest one from 1 ms before the sharpest sample to 1 ms after it counts, so a jump of the envelope itself is compared with the quieter side. The strength of the sound does not show the height: with 3.3 nF the peak of the filter passes the tone, and `attack down` gave 2.99 where the height of the envelope gives 1.08 and the same way in four times as many places 1.31. */
        async asHigh(x, set, seconds, from, to, tall) {
            const heights = [0, 0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], held = []; for (const sustain of heights) held.push(await voice({ ...set, envelope: true, attack: 0.002, decay: 0.01, sustain }, seconds, v => v.press(110, 0.05)));
            const part = 480, near = 0.1 * RATE, rest = 0.3 * RATE, around = (y, i) => kink(y, Math.max(rest, i - near), Math.min(y.length, i + part + near)), least = 1e-4 * top(held[12], rest); let most = 0;
            for (let i = from; i < to; i += part) {
                let sharp = 0, at = i; for (let k = i; k < Math.min(to, i + part); k++) { const v = Math.abs(x[k] - 2 * x[k - 1] + x[k - 2]); if (v > sharp) { sharp = v; at = k; } }
                const ms = Math.round(1000 * at / RATE), h = Math.min(tall[ms - 1], tall[ms], tall[ms + 1]); let j = 1; while (j < 12 && heights[j] < h) j++; const share = (h - heights[j - 1]) / (heights[j] - heights[j - 1]), low = around(held[j - 1], i); most = Math.max(most, sharp / Math.max(least, low + share * (around(held[j], i) - low)));
            } return most;
        },
        async drag(kind, set, name, up) {
            const own = Object.keys(group(kind)).find(g => name in group(kind)[g].knobs), k = group(kind)[own].knobs[name], n = k.steps, all = { ...set, ...(own in set ? { [own]: true } : {}), ...(name === 'width' ? { wave: 'square' } : {}) }, value = i => k.value(up ? i : n - i), last = 0.6 + n / 60, wave = sine(110, 0.5, last + 0.6);
            const steps = change => { for (let i = 1; i <= n; i++) change(i, 0.6 + (i - 1) / 60); }, from = Math.round(0.59 * RATE), to = Math.round((last + 0.3) * RATE), rest = Math.round(0.3 * RATE), still = [], tall = []; let x;
            if (kind === 'synth') { x = await voice({ ...all, [name]: value(0) }, last + 0.35, (v, at) => { const note = t => { for (let ms = Math.ceil(1000 * t); ms < 1000 * (last + 0.4); ms++) tall[ms] = v.level(ms / 1000); }; v.press(110, 0.05); note(0); steps((i, t) => at(t, () => { v.set({ [name]: value(i) }); note(t + 128 / RATE); })); }); if (own === 'envelope') return this.asHigh(x, all, last + 0.35, from, to, tall); for (const p of [0, 0.25, 0.5, 0.75, 1]) { still.push(await voice({ ...all, [name]: value(Math.round(p * n)) }, last + 0.35, v => v.press(110, 0.05))); }
                const near = /^(detune|octave|width)$/.test(name) ? Infinity : 0.1 * RATE, part = 480, floor = 0.01 * Math.max(...still.map(y => top(y, rest))); let most = 0;
                for (let i = from; i < to; i += part) most = Math.max(most, kink(x, i, Math.min(to, i + part)) / Math.max(floor, ...still.map(y => kink(y, Math.max(rest, i - near), Math.min(y.length, i + part + near))))); return own === 'filter' ? Math.max(most, await this.stairs(all, k, name, up)) : most; }
            else { [, x] = await board({ ...all, [name]: value(0) }, wave, last + 0.35, { timed: true, change: (b, at) => steps((i, t) => at(t, () => b.set({ [name]: value(i) }))) }); for (const p of [0, 0.25, 0.5, 0.75, 1]) { const [, y] = await board({ ...all, [name]: value(Math.round(p * n)) }, wave, 1); still.push(kink(y, rest, y.length), 0.01 * top(y, rest)); } }
            return kink(x, from, to) / Math.max(...still);
        },
        /* In front of the last curve: the share of the samples that it bends, and the steady part over the last second. The tune plays, or the guitar without its drums.
           The mean for the steady part fades in and out. A plain mean counts the unfinished wave of a very low tone: a triangle of 3 Hz gave 0.011 without any steady part. */
        async flat(kind, set) {
            const x = kind === 'synth' ? await tune(set) : await (async () => { const all = { ...L().start.pedals, ...set, drums: false }, r = await L().survey(all); return (all.compare ? r.before : r.after).map(v => v * (all.compare ? 1 : r.match)); })(), g = new OfflineAudioContext(1, 128, RATE), into = L().guard(g, 1).input.gain.value;
            let bent = 0, sum = 0; const from = kind === 'synth' ? x.length - RATE : x.length >> 1; for (let i = from; i < x.length; i++) { const v = into * x[i]; if (L().ceiling(v) !== v) bent++; sum += v * (1 - Math.cos(TURN * (i - from) / (x.length - from))); } return { bent: bent / (x.length - from), steady: sum / (x.length - from) };
        },
        /* The slow wave: its turns in a second, from the pitch of a tone of 1 kHz. A cycle of that tone lasts 1 ms, so a fast wave shows up too. From 20 Hz on, the side tones give the number. */
        async turns(set, seconds) {
            const x = await voice({ ...plain, wave: 'triangle', ...{ lfo: true, target: 'pitch', rate: set.rate, lfoC: set.lfoC, depth: 1 } }, seconds + 0.3, v => v.press(1000, 0.02)), hz = turning(x, 1000, 0.1 * RATE, Math.round(seconds * RATE)); return hz >= 20 ? sides(x, 1000, 0.1 * RATE) : hz;
        },
        /* The highest and the lowest pitch of a key under the slow wave, in cents, at the rate that is set. One turn of the slow wave has to hold at least eight cycles of the tone. */
        async sway(set, hz) {
            const s = L().real(set), base = hz * Math.pow(2, s.octave), seconds = Math.min(12, Math.max(1.5, 2.2 / s.rate)); if (8 * s.rate > base) throw new Error(`a slow wave of ${s.rate.toFixed(1)} Hz is too fast to read its depth from a tone of ${base.toFixed(1)} Hz. Take a higher key`);
            return tips(await voice({ ...set, wave: 'triangle', detune: 0, filter: false, envelope: false }, seconds + 0.3, v => v.press(hz, 0.02)), base, 0.1 * RATE, Math.round(seconds * RATE));
        },
        async dip(set) {
            const s = L().real(set), seconds = Math.min(12, Math.max(1.5, 2.2 / s.rate)), x = await voice({ ...set, wave: 'triangle', detune: 0, octave: 0, filter: false, envelope: false }, seconds + 0.3, v => v.press(2000, 0.02)), out = []; for (let t = 0.1; t < seconds; t += 0.001) { const i = Math.round(t * RATE); out.push(effective(x, i, i + 96)); } return 20 * Math.log10(Math.max(...out) / Math.min(...out));
        },
        /* The settings that the page brings by itself without the ready sounds: the start, the answer of each question, and the guitar alone. */
        today(kind) { const C = window.SynthCircuits.CIRCUITS, own = kind === 'synth' ? ['envelope', 'amplifier', 'filter', 'oscillator', 'lfo'] : L().PEDALS; return [{}, ...own.map(v => ({ ...C[v].ask.change, ...(v in L().start[kind] ? { [v]: true } : {}) })), ...(kind === 'synth' ? [] : [{ compare: true }])]; },
        /* How loud a setting is at the highest volume (LUFS), and its highest sample before the last curve. Without a key the tune plays. The guitar plays with its drums or without them.
           A pedal with a slow wave is louder in one round of the phrase than in the next. Without `rounds`, the round of the survey has to do. */
        async heard(kind, set, how, rounds = 0) {
            let x, from = 0, rate = RATE; if (kind === 'synth') { x = await (how === undefined ? tune(set) : voice(set, 4, v => v.press(L().hertz(how), 0.05))); if (how === undefined) from = x.length >> 1; }
            else { const all = { ...L().start.pedals, ...set, drums: how === 'drums' }, found = await L().survey(all), p = L().phrase(), n = p.guitar.length; rate = p.rate; from = n;
                if (rounds) { const ctx = new OfflineAudioContext(1, rounds * n, rate), b = L().board(ctx, all, p); b.match(found.match); b.out.connect(ctx.destination); b.begin(0); x = (await ctx.startRendering()).getChannelData(0); from = 0; }
                else { x = (all.compare ? found.before : found.after).map((v, i) => v * (all.compare ? 1 : found.match) + (all.drums ? p.drums[i % n] : 0)); from = x.length - n; } }
            const { ceiling, LEVELS } = L(); return { top: top(x) / 4, loud: loudness(x.map(v => ceiling(v / 4) * LEVELS[4]), from, rate) };
        },
        /* All settings change at once while a note is held, as after a tap on a ready sound. 1 is as sharp as the sound itself. A note of the synthesizer is sharper while it is young, so the new sound counts from 0.03 s after its start. */
        async leap(kind, from, to) {
            if (kind === 'pedals') return click((await board(from, sine(110, 0.5, 2), 1.4, { change: (b, at) => at(0.6, () => b.set({ ...L().start.pedals, ...to })) }))[1], 0.6);
            const x = await voice(from, 1.4, (v, at) => { v.press(110, 0.05); at(0.6, () => v.set({ ...L().start.synth, ...to })); }), own = await voice(to, 0.6, v => v.press(110, 0.05)); return click(x, 0.6, kink(own, 4000, own.length));
        },
        /* The part of the energy of the tune below a frequency. */
        async below(set, hz) {
            const N = 65536, x = await tune(set); let low = 0, all = 0; power(x, x.length - N, N).forEach((v, i) => { if (!i) return; all += v; if (i * RATE / N < hz) low += v; }); return low / all;
        },
        /* One held note: the seconds until it has 90% of its highest level, and its level after one second against the highest, in decibels. The deepest place of the second round of the tune, too. */
        async course(set) {
            const levels = x => { const out = []; for (let i = 0; i + 960 <= x.length; i += 240) out.push(effective(x, i, i + 960)); return out; }, l = levels(await voice(set, 4, v => v.press(L().hertz(0), 0.05))).slice(10), most = Math.max(...l), t = await tune(set), r = levels(t.subarray(t.length >> 1)), dB = v => 20 * Math.log10(v + 1e-9);
            return { rise: l.findIndex(v => v >= 0.9 * most) * 240 / RATE, later: dB(l[200] / most), deepest: dB(Math.min(...r) / Math.max(...r)) };
        },
        /* The tone that stands out most, ten times a second while the tune plays. The ear hears low tones less, so each one counts with the A weighting of IEC 61672. */
        async whistle(set, seconds) {
            const x = await tune(set, seconds + 0.3), A = f => 12194 ** 2 * f ** 4 / ((f * f + 20.6 ** 2) * Math.sqrt((f * f + 107.7 ** 2) * (f * f + 737.9 ** 2)) * (f * f + 12194 ** 2)), out = [];
            for (let t = 0.2; t < seconds; t += 0.1) { let best = [0, 0]; power(x, Math.round(t * RATE), 16384, 4800).forEach((v, i) => { const hz = i * RATE / 16384, a = v * A(hz) ** 2; if (hz > 50 && hz < 5000 && a > best[1]) best = [hz, a]; }); out.push([t + 0.05, best[0]]); } return out;
        },
        async keys() {
            const out = [];
            for (const octave of [-2, 0, 1]) for (let k = 0; k < L().KEYS; k++) {
                const goal = 440 * Math.pow(2, (48 + k - 69) / 12 + octave), x = await voice({ ...plain, octave }, 1.2, v => v.press(L().hertz(k), 0.02));
                out.push(cents(pitch(x, goal, 9600, 38400), goal));
            }
            return out;
        },
        /* The steps of the sequence, as the page plans them. */
        async steps() {
            const goal = [1, 1, 6, 1, 5, 0, 4, 2].map(n => n && 440 * Math.pow(2, (48 + [0, 0, 3, 5, 7, 10, 12, 15][n] - 69) / 12)), out = [];
            const x = await voice({ ...plain, tempo: 60 }, 4.2, v => { const s = L().sequence(v, () => ({ ...L().start.synth, ...plain, tempo: 60 })); s.begin(0.1); s.plan(4.2); });
            goal.forEach((hz, i) => { const from = Math.round((0.1 + i * 0.5 + 0.05) * RATE); out.push(hz ? cents(pitch(x, hz, from, 9600), hz) : top(x, from, from + 19200)); });
            return out;
        },
        /* Heights of the harmonics of a square with a pulse width, against the first one. */
        async pulse(width) { const x = await voice({ ...plain, wave: 'square', width }, 1.2, v => v.press(200, 0.02)), one = part(x, 200, 9600, 38400)[0]; return Array.from({ length: 12 }, (_, i) => part(x, 200 * (i + 1), 9600, 38400)[0] / one); },
        async triangle() { const x = await voice({ ...plain, wave: 'triangle' }, 1.2, v => v.press(200, 0.02)), one = part(x, 200, 9600, 38400)[0]; return [1, 2, 3, 5].map(n => part(x, 200 * n, 9600, 38400)[0] / one); },
        /* Two voices 20 cents apart: the size of the first harmonic rises and falls. Returns the time from one low point to the next. */
        async beat(detune) {
            const x = await voice({ ...plain, detune }, 3, v => v.press(400, 0.02)), sizes = []; for (let t = 0.1; t < 2.8; t += 0.002) sizes.push([t, part(x, 400, Math.round(t * RATE), 1200)[0]]);
            const low = sizes.filter(([, s], i) => i > 20 && i < sizes.length - 20 && s === Math.min(...sizes.slice(i - 20, i + 21).map(v => v[1]))).map(v => v[0]); return (low[low.length - 1] - low[0]) / (low.length - 1);
        },
        /* The filter: each harmonic of a sawtooth of 50 Hz with the filter, divided by the same one without it. */
        async filter(set, hz = 50, last = 200) {
            const all = { ...plain, ...set }, a = await voice(all, 1.6, v => v.press(hz, 0.02)), b = await voice({ ...all, filter: true }, 1.6, v => v.press(hz, 0.02));
            const level = L().even(all) / L().even({ ...all, filter: true }); return Array.from({ length: last }, (_, i) => [hz * (i + 1), level * part(b, hz * (i + 1), 19200, 48000)[0] / part(a, hz * (i + 1), 19200, 48000)[0]]);
        },
        /* The level of the envelope over the time, from a tone of 2 kHz. */
        async envelope(set, let_go, seconds) {
            const own = { ...set, ...plain, wave: 'triangle' }, x = await voice({ ...own, envelope: true }, seconds, v => { v.press(2000, 0.05); v.release(0.05 + let_go); }), steady = await voice(own, 0.5, v => v.press(2000, 0.05)), full = effective(steady, 14400, 19200) * L().even({ ...own, envelope: true }) / L().even(own);
            const levels = []; for (let t = 0.05; t < seconds - 0.002; t += 0.0005) { const i = Math.round(t * RATE); levels.push([t - 0.05, effective(x, i - 24, i + 24) / full]); } return levels;
        },
        async lfo(target, rate, depth) {
            const x = await voice({ ...plain, wave: 'triangle', lfo: true, target, rate, depth }, 3, v => v.press(1000, 0.02)), out = [];
            for (let t = 0.2; t < 2.7; t += 0.004) { const i = Math.round(t * RATE); out.push([t, target === 'pitch' ? pitch(x, 1000, i, 960) : effective(x, i, i + 480)]); } return out;
        },
        /* The loudest sample of a voice at the end of the whole chain. */
        async loudest(set, volume) { const x = await voice(set, 1.2, v => { v.press(L().hertz(0), 0.01); v.release(0.5); v.press(L().hertz(24), 0.55); }, { guard: volume }); return x.some(v => !Number.isFinite(v)) ? Infinity : top(x); },
        async loudestBoard(set, volume) { const p = L().phrase(), x = (await board(set, p.guitar, 3, { guard: volume, drums: p.drums, match: 4 }))[0]; return x.some(v => !Number.isFinite(v)) ? Infinity : top(x); },
        async click(set, name, value) { const x = await voice({ ...plain, filter: true, cutoff: 300, resonance: 0.2, sweep: 0, wave: 'triangle', ...set }, 1.4, (v, at) => { v.press(110, 0.05); at(0.6, () => v.set({ [name]: value })); }); return click(x, 0.6); },
        /* The longest row of samples that go up and down in turn. Only a tone near half the sample rate makes a long one. */
        async zigzag(set) {
            const x = await voice({ ...plain, wave: 'saw', filter: true, envelope: true, attack: 0.003, decay: 0.35, sustain: 0.25, ...set }, 1.2, v => v.press(110, 0.02)), least = 0.05 * top(x); let row = 0, most = 0;
            for (let i = 2; i < x.length; i++) { const a = x[i] - x[i - 1], b = x[i - 1] - x[i - 2]; row = a * b < 0 && Math.abs(a) > least && Math.abs(b) > least ? row + 1 : 0; most = Math.max(most, row); }
            return most;
        },
        async clickBoard(set, name, value) { const x = (await board(set, sine(110, 0.5, 2), 1.4, { change: (b, at) => at(0.6, () => b.set({ [name]: value })) }))[1]; return click(x, 0.6); },
        /* A burst of 2 ms goes through the delay: the moments and the heights of what comes back. */
        async echoes(set) {
            const wave = new Float32Array(3 * RATE); for (let i = 0; i < 96; i++) wave[4800 + i] = Math.sin(TURN * 1000 * i / RATE) * 0.5; const [, x] = await board({ delay: true, ...set }, wave, 2.4), peaks = [];
            for (let i = 4800; i < x.length - 480; i++) { const v = Math.abs(x[i]); if (v > 0.004 && v === top(x, Math.max(0, i - 700), i + 700)) { peaks.push([(i - 4800) / RATE, v]); i += 700; } } return peaks.slice(0, 7);
        },
        /* The harmonics of a tone behind a pedal, against the first one. */
        async harmonics(set, size, hz = 220) { const [, x] = await board(set, sine(hz, size, 2), 1.4), one = part(x, hz, 19200, 38400)[0]; return Array.from({ length: 8 }, (_, i) => part(x, hz * (i + 1), 19200, 38400)[0] / one); },
        /* The first five harmonics behind one pedal alone, without the amplifier and the loudspeaker. */
        async pedal(name, set, size, hz = 1000) {
            const ctx = new OfflineAudioContext(1, RATE, RATE), from = ctx.createBufferSource(), wave = ctx.createBuffer(1, RATE, RATE); wave.getChannelData(0).set(sine(hz, size, 1)); from.buffer = wave;
            L().BUILD[name](ctx, from, ctx.destination, n => { n.start(); return n; })(L().mover(ctx), L().real({ ...L().start.pedals, ...set })); from.start(); const x = (await ctx.startRendering()).getChannelData(0); return [1, 2, 3, 4, 5].map(n => part(x, n * hz, 9600, 28800)[0]);
        },
        /* A soft burst of 1 kHz through one pedal alone, without the guitar itself: when the first copies come (seconds) and how strong they are. Each copy is found by its shape. */
        async copies(name, set, count = 1, seconds = 1.2) {
            await L().rounds();
            const long = 480, ctx = new OfflineAudioContext(1, Math.round(seconds * RATE), RATE), from = ctx.createBufferSource(), wave = ctx.createBuffer(1, Math.round(seconds * RATE), RATE), w = wave.getChannelData(0); for (let i = 0; i < long; i++) w[1000 + i] = 0.4 * Math.sin(TURN * 1000 * i / RATE) * (0.5 - 0.5 * Math.cos(TURN * i / long));
            from.buffer = wave; L().BUILD[name](ctx, from, ctx.destination, n => { n.start(); return n; })(L().mover(ctx), L().real({ ...L().start.pedals, ...set })); from.start(); const x = (await ctx.startRendering()).getChannelData(0).map((v, i) => v - w[i] * L().DRY); let all = 0; for (let i = 0; i < long; i++) all += w[1000 + i] ** 2;
            const alike = k => { let s = 0; for (let i = 0; i < long; i++) s += x[1000 + k + i] * w[1000 + i]; return s / all; }, out = []; let k = 1;
            while (out.length < count) { let best = [0, 0]; for (let j = k; j < Math.min(x.length - 1000 - long, k + 0.4 * RATE); j++) { const v = alike(j); if (v > best[1]) best = [j, v]; } out.push([best[0] / RATE, best[1]]); k = best[0] + long; } return out;
        },
        /* What a pedal does to each frequency at one moment, from noise: the part of the sound after it, divided by the part before it, both in narrow bands. */
        async response(set, from = 0.5, seconds = 1.5) {
            const wave = noise(seconds + from + 0.2), [a, b] = await board(set, wave, from + seconds + 0.1), out = [];
            for (let hz = 60; hz < 5000; hz *= 1.03) { let p = 0, q = 0; for (let k = 0; k < 24; k++) { const f = hz * (1 + (k - 12) / 1800), at = Math.round((from + (k % 6) * seconds / 7) * RATE), length = Math.round(seconds / 7 * RATE); p += part(a, f, at, length)[0] ** 2; q += part(b, f, at, length)[0] ** 2; } out.push([hz, Math.sqrt(q / p)]); }
            return out;
        },
        /* The pitch of a tone behind the chorus alone (its dry part is taken away). */
        async wobble(set) { const wave = sine(1000, 0.4, 5), [, on] = await board({ chorus: true, ...set }, wave, 4.4), [, off] = await board({}, wave, 4.4), wet = on.map((v, i) => v - off[i] * L().DRY), out = []; for (let t = 0.3; t < 4.2; t += 0.01) out.push(pitch(wet, 1000, Math.round(t * RATE), 960)); return [Math.min(...out), Math.max(...out)]; },
        /* The loudness of the phrase with and without the pedals, by a second calculation of the weighting in ITU-R BS.1770. */
        async match(set) {
            const all = { ...L().start.pedals, ...set }, found = await L().survey(all), p = L().phrase(), count = p.guitar.length, twice = new Float32Array(count * 2); twice.set(p.guitar); twice.set(p.guitar, count);
            const ctx = new OfflineAudioContext(2, count * 2, p.rate), b = L().board(ctx, all, p); b.match(found.match); const m = ctx.createChannelMerger(2);
            for (const [node, i] of [[b.before, 0], [b.after, 1]]) { const shelf = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(); shelf.type = 'highshelf'; shelf.frequency.value = 1500; shelf.gain.value = 4; high.type = 'highpass'; high.frequency.value = 38; high.Q.value = -6; node.connect(shelf); shelf.connect(high); high.connect(m, 0, i); }
            m.connect(ctx.destination); b.begin(0); const out = await ctx.startRendering(); return 20 * Math.log10(effective(out.getChannelData(1), count, 2 * count) / effective(out.getChannelData(0), count, 2 * count));
        },
        /* How much a knob changes the sound: the difference of the spectra at its two ends, in decibels, as a mean over the loud bands. */
        async difference(kind, set, name, low, high) {
            const p = L().phrase(), run = async value => kind === 'synth' ? voice({ ...set, [name]: value }, 2.4, v => { const s = L().sequence(v, () => ({ ...L().start.synth, ...set, [name]: value })); s.begin(0.02); s.plan(2.4); }) : (await board({ ...set, [name]: value }, p.guitar, 2.4))[1];
            const bands = x => { const out = []; for (let t = 0.1; t < 2.2; t += 0.1) for (let hz = 80; hz < 6000; hz *= 1.26) { const i = Math.round(t * RATE); let s = 0; for (const k of [0.94, 1, 1.06]) s += part(x, hz * k, i, 2400)[0] ** 2; out.push(10 * Math.log10(s + 1e-7)); } return out; };
            const a = bands(await run(low)), b = bands(await run(high)), most = Math.max(...a, ...b), apart = a.map((v, i) => [v - b[i], Math.max(v, b[i])]).filter(v => v[1] > most - 40).map(v => v[0]);
            /* The board makes all settings equally loud, so a difference of the loudness alone does not count there. */
            const louder = kind === 'synth' ? 0 : apart.reduce((s, v) => s + v, 0) / apart.length; return apart.reduce((s, v) => s + Math.abs(v - louder), 0) / apart.length;
        },
        /* Pitches of the guitar phrase at the start of its notes. */
        guitar() { const p = L().phrase(), g = p.guitar, unit = p.seconds / 16; return [[3, 3], [4, 5], [5, 7], [7, 10], [8, 12]].map(([at, semis]) => { const hz = 110 * Math.pow(2, semis / 12); return cents(pitch(g, hz, Math.round((at * unit + 0.05) * p.rate), Math.round(0.2 * p.rate), p.rate), hz); }); },
        kick() { const p = L().phrase(), d = L().kick(p.rate), crossings = []; for (let i = 1; i < d.length; i++) if (d[i - 1] < 0 && d[i] >= 0) crossings.push(i / p.rate); return crossings.slice(0, 12).map((t, i, all) => i ? 1 / (t - all[i - 1]) : 0); }
    };
})();
