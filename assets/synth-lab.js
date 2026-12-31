/* synth-lab.js - two instruments that the reader plays.

   SynthLab.synth(host, options)    a synthesizer: oscillator, filter, envelope, slow oscillator, eight steps and a keyboard
   SynthLab.pedals(host, options)   a guitar phrase and drums, both calculated on the page, behind six pedals
   SynthLab.stop()                  ends every sound of this file

   host is the id of an empty element. All sound comes from the parts of the browser's own sound system (Web Audio).
   Each knob moves a value while the sound plays, with a short time constant and never with a jump.
   No sound starts without a tap. Nothing leaves this file above a quarter of the full scale: guard() is the last part of
   both chains, and its curve cannot give more than 1 before the volume control divides it by at least 4.
   The ranges and their sources: LM13700, SSI2144, EnvGen7B and MN3207 data sheets, and the papers named beside the values.
   tools/test-synth-lab.js measures all of this. */
(function (root) {
    'use strict';

    const TURN = 2 * Math.PI, NB = '\u00a0', GLIDE = 0.015, SWOOP = 0.12;     // seconds, the time constant of every knob. A delay time moves more slowly, and the pitch swoops while it does, as in a real echo pedal.
    const dB = v => 20 * Math.log10(v), clamp = (v, low, high) => Math.max(low, Math.min(high, v));

    /* The circuits of synth-circuits.js. A knob sets a part there, and the parts give the frequencies, the times and the curves that this file plays. */
    const CIRCUITS = root.SynthCircuits, real = set => ({ ...set, ...CIRCUITS.sound(set) }), drawn = name => Boolean(CIRCUITS.CIRCUITS[name]);

    // ---------- Knobs ----------
    const three = v => String(Number(v.toPrecision(3))), tenth = v => Number(v.toFixed(1));
    const hertz = v => v < 1000 ? three(v) + NB + 'Hz' : three(v / 1000) + NB + 'kHz', seconds = v => v < 1 ? three(v * 1000) + NB + 'ms' : three(v) + NB + 's', percent = v => Math.round(v * 100) + '%';
    /* A knob has `steps` positions from 0 up. value(position) is what the sound uses and show(value) what the reader sees. */
    const line = (label, low, high, steps, show) => ({ label, steps, show, value: p => low + (high - low) * p / steps });
    const curve = (label, low, high, steps, show) => ({ label, steps, show, value: p => low * Math.pow(high / low, p / steps) });
    const position = (knob, value) => { let best = 0; for (let p = 1; p <= knob.steps; p++) if (Math.abs(knob.value(p) - value) < Math.abs(knob.value(best) - value)) best = p; return best; };

    const SYNTH = {
        oscillator: { name: 'Oscillator', says: 'Makes the tone.', pick: { of: 'wave', label: 'Wave', from: [['saw', 'Saw'], ['square', 'Square'], ['triangle', 'Triangle']] }, knobs: {
            width: line('Pulse width', 0.05, 0.5, 45, percent),
            detune: line('Second voice', 0, 30, 30, v => { v = tenth(v); return v ? v + (v === 1 ? ' cent' : ' cents') : 'off'; }),
            octave: line('Octave', -2, 1, 3, v => { v = tenth(v); return v > 0 ? '+' + v : String(v).replace('-', '−'); }) } },
        filter: { name: 'Filter', says: 'Takes away the high part of the tone.', knobs: {
            cutoff: curve('Cutoff', 50, 10000, 100, hertz),                                            // SSI2144 sweeps 10,000 to 1. 50 Hz to 10 kHz is the part that one hears.
            resonance: line('Resonance', 0, 3.9, 100, v => Math.round(v / 0.039) + '%'),               // the feedback r. The filter would sing by itself at 4.
            sweep: line('Envelope', 0, 5, 20, v => v ? '+' + v + ' oct' : 'off') } },                  // usual range
        envelope: { name: 'Envelope', says: 'Gives each note a start and an end.', knobs: {            // EnvGen7B: about 1 ms to 10 s
            attack: curve('Attack', 0.002, 3, 100, seconds),
            decay: curve('Decay', 0.01, 3, 100, seconds),
            sustain: line('Sustain', 0, 1, 100, percent),
            release: curve('Release', 0.002, 3, 100, seconds) } },
        lfo: { name: 'Slow wave', says: 'Moves what you choose, up and down.', pick: { of: 'target', label: 'What it moves', from: [['pitch', 'Pitch'], ['filter', 'Filter'], ['loudness', 'Loudness']] }, knobs: {
            rate: curve('Rate', 0.1, 12, 100, v => (v < 1 ? v.toFixed(2) : three(v)) + NB + 'Hz'),     // usual range
            depth: line('Depth', 0, 1, 50, (v, set) => set.target === 'pitch' ? '±' + Math.round(v * CENTS) + ' cents' : set.target === 'filter' ? '±' + three(v * OCTAVES) + ' oct' : percent(v * DIP)) } }
    };
    /* What the slow oscillator does at its full depth: 50 cents of pitch, 2 octaves of the filter, or 80% of the loudness. */
    const CENTS = 50, OCTAVES = 2, DIP = 0.8;
    const TEMPO = line('Tempo', 60, 200, 140, v => v + ' bpm');

    const HEEL = 410, TOE = 2250;       // Hz, the two ends of a wah: guitarscience.net/papers/wahwah.pdf
    const PEDALS = {
        wah: { name: 'Wah', says: 'Lifts one narrow band and moves it.', knobs: {
            toe: curve('Pedal', HEEL, TOE, 50, hertz),
            rock: line('Rocking', 0, 4, 40, v => v ? three(v) + NB + 'Hz' : 'off'),            // usual range
            peak: curve('Sharpness', 1.4, 14, 50, v => 'Q' + NB + three(v)) } },                       // Q = 33 kΩ/(2π · 2251 Hz · 0.5 H) = 4.7, from 10 to 100 kΩ
        fuzz: { name: 'Fuzz', says: 'Turns the wave into a lopsided square.', knobs: {
            fuzz: curve('Fuzz', 43, 1920, 100, v => '×' + three(v)),                                   // both ends of the 1 kΩ pot at a bias of 1.6 V, from the two transistors in synth-circuits.js
            bias: line('Bias', 0.5, 7, 65, v => three(v) + NB + 'V') } },
        overdrive: { name: 'Overdrive', says: 'Rounds off the tops of the wave.', knobs: {
            drive: curve('Drive', 1, 80, 100, v => '×' + three(1 + v)),                                // RF/R1, usual range. The gain is 1 more.
            tone: curve('Tone', 600, 6000, 50, hertz) } },                                             // usual range
        phaser: { name: 'Phaser', says: 'Moves gaps through the sound.', knobs: {                      // two gaps for four stages: DAFx 2014, Eichas. The rates are the usual ones.
            swirl: curve('Rate', 0.1, 5, 100, v => (v < 1 ? v.toFixed(2) : three(v)) + NB + 'Hz'),
            wide: line('Depth', 0, 1, 50, percent) } },
        chorus: { name: 'Chorus', says: 'Adds a copy that drifts in pitch.', knobs: {                  // MN3207: 2.56 to 51.2 ms. The slow wave moves the time by up to a quarter, so its middle stays a quarter inside.
            later: curve('Time', 3.5, 40, 50, v => three(v) + NB + 'ms'),
            wave: curve('Rate', 0.1, 5, 100, v => (v < 1 ? v.toFixed(2) : three(v)) + NB + 'Hz'),
            drift: line('Depth', 0, 2, 50, v => '±' + three(v) + NB + 'ms') } },
        delay: { name: 'Delay', says: 'Sends back echoes.', knobs: {
            time: line('Time', 32, 342, 62, v => Math.round(v) + NB + 'ms'),                           // part of the 20.5 to 410 ms of eight MN3207 in a row
            repeats: line('Repeats', 0, 0.8, 40, percent),
            echo: line('Echo level', 0, 1, 50, percent) } }
    };
    /* The settings at the start, in the units of the sound. */
    const START = {
        synth: { wave: 'saw', width: 0.5, detune: 8, octave: 0, filter: true, cutoff: 420, resonance: 2.2, sweep: 2.5, envelope: true, attack: 0.003, decay: 0.35, sustain: 0.25, release: 0.15, lfo: false, target: 'filter', rate: 0.5, depth: 0.6, tempo: 130, notes: [1, 1, 6, 1, 5, 0, 4, 2], root: 0, drift: 0, reference: false, ...CIRCUITS.START.synth },
        pedals: { wah: false, toe: 2250, rock: 1.6, peak: 4.7, fuzz: false, gain: 800, bias: 1.6, warm: 0, overdrive: true, drive: 18, tone: 2600, phaser: false, swirl: 0.6, wide: 0.9, chorus: false, later: 8, wave: 0.8, drift: 1.4, delay: true, time: 227, repeats: 0.4, echo: 0.5, ...CIRCUITS.START.pedals }
    };
    /* The switch of the fuzz pedal and its first knob would share a name, so the knob is called gain. */
    PEDALS.fuzz.knobs = { gain: PEDALS.fuzz.knobs.fuzz, bias: PEDALS.fuzz.knobs.bias };

    /* Ready sounds: the start plus these values, with all other pedals off. view is the circuit that matters most for the sound.
       tools/test-synth-lab.js measures each one: what the name promises, and that it is not louder than what the page played before there were ready sounds. */
    const READY = {
        synth: [
            { name: 'Bass', view: 'filter', set: { octave: -1, detune: 6, cutoff: 150, resonance: 1.599, sweep: 3.25, sustain: 0.3 } },
            { name: 'Pluck', view: 'envelope', set: { wave: 'square', width: 0.25, detune: 0, cutoff: 600, resonance: 1.521, sweep: 3.5, sustain: 0, release: 0.25 } },
            /* The slow wave moves the pitch by 50 cents at most, which is no siren. So the filter whistles here, close to the point where it sings by itself, and the slow wave moves its tone over two octaves. Narrow pulses two octaves down give it a harmonic at nearly every place. */
            { name: 'Siren', view: 'lfo', set: { wave: 'square', width: 0.05, detune: 0, octave: -2, cutoff: 900, resonance: 3.783, sweep: 0, attack: 0.05, decay: 0.1, sustain: 0.25, release: 1.5, lfo: true, target: 'filter', rate: 0.5, depth: 0.5 } },
            { name: 'Slow pad', view: 'envelope', set: { detune: 14, cutoff: 350, resonance: 1.209, sweep: 1, attack: 1, decay: 1.5, sustain: 0.7, release: 2, tempo: 60 } }
        ],
        pedals: [
            { name: 'Crunch', view: 'overdrive', set: { overdrive: true, drive: 30, tone: 3500 } },
            { name: 'Fuzz and wah', view: 'fuzz', set: { fuzz: true, wah: true, rock: 1.2 } },
            { name: 'Swirl', view: 'phaser', set: { overdrive: true, drive: 45, phaser: true, swirl: 0.4, wide: 0.8 } },
            { name: 'Long echo', view: 'delay', set: { overdrive: true, drive: 5, tone: 2000, delay: true, time: 342, repeats: 0.6, echo: 0.7 } }
        ]
    };
    /* The ready sounds for the blocks of a lesson, with all their settings. The tune, the key and the drums stay as the reader left them. A sound that needs a block which is not there is left out. */
    function sounds(kind, groups = kind === 'synth' ? SYNTH : PEDALS) {
        const all = kind === 'synth' ? SYNTH : PEDALS, { notes, root: key, ...rest } = START[kind], off = Object.fromEntries(Object.keys(all).filter(g => g in rest && (kind === 'pedals' || !groups[g])).map(g => [g, false]));
        return READY[kind].filter(({ set }) => Object.entries(all).every(([g, { knobs, pick }]) => groups[g] || !Object.keys(set).some(k => k === g || k in knobs || (pick && pick.of === k)))).map(sound => {
            const set = { ...rest, ...off, ...(kind === 'pedals' ? { compare: false } : {}), ...sound.set }; for (const g in groups) for (const k in groups[g].knobs) set[k] = groups[g].knobs[k].value(position(groups[g].knobs[k], set[k])); return { ...sound, set };
        });
    }

    // ---------- Notes ----------
    /* The keyboard has 25 keys, from C3 to C5. Key 0 is note 48 of the usual count, in which the A of 440 Hz is note 69. */
    const KEYS = 25, NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], hertzOf = key => 440 * Math.pow(2, (48 + key - 69) / 12), nameOf = key => NAMES[((key % 12) + 12) % 12] + (3 + Math.floor(key / 12));
    /* The heights of a step: 0 is a rest, and 1 to 11 are the notes of a minor pentatonic scale over two octaves. They fit together in any order. */
    const SCALE = [null, 0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];

    // ---------- Small parts ----------
    const amplify = (ctx, value) => { const g = ctx.createGain(); g.gain.value = value; return g; };
    const constant = (ctx, value) => { const s = ctx.createConstantSource(); s.offset.value = value; return s; };
    const swing = (ctx, type, hz) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; return o; };
    /* Q in the unit that the browser wants: decibels for a low-pass and a high-pass, a plain number for the others. */
    const biquad = (ctx, type, hz, q, lift) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = /pass$/.test(type) && /^(low|high)/.test(type) ? dB(q) : q; if (lift) b.gain.value = lift; return b; };
    const chain = (...nodes) => { nodes.reduce((a, b) => { a.connect(b); return b; }); return nodes[nodes.length - 1]; };
    /* A bent line for the wave shaper. The input from -reach to reach has to be divided by reach first. */
    const shaper = (ctx, f, reach, smooth) => { const s = ctx.createWaveShaper(), count = 16385; s.curve = Float32Array.from({ length: count }, (_, i) => f(reach * (2 * i / (count - 1) - 1))); s.oversample = smooth ? '4x' : 'none'; return s; };
    /* Moves a value to its new place. The first call sets it at once. */
    const mover = ctx => { const last = new Map(); return (param, value, slow = GLIDE) => { if (last.get(param) === value) return; if (last.has(param)) param.setTargetAtTime(value, ctx.currentTime, slow); else param.value = value; last.set(param, value); }; };

    // ---------- The end of both chains ----------
    /* LEVELS are the highest samples at the five positions of the volume control. */
    const LEVELS = [0.06, 0.09, 0.13, 0.18, 0.25], FADE = 0.012, KNEE = 0.6;
    /* Straight up to 0.6, then bent, and never above 1. */
    const ceiling = v => { const a = Math.abs(v); return Math.sign(v) * (a <= KNEE ? a : KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE))); };
    function guard(ctx, volume) {
        const input = amplify(ctx, 0.25), limit = shaper(ctx, ceiling, 4), level = amplify(ctx, LEVELS[volume - 1]), out = amplify(ctx, 1), aim = mover(ctx);
        chain(input, limit, level, out); aim(level.gain, LEVELS[volume - 1]);
        return { input, tap: limit, out, volume: v => aim(level.gain, LEVELS[v - 1]), close: () => out.gain.setTargetAtTime(0, ctx.currentTime, FADE) };
    }

    // ---------- The synthesizer ----------
    /* The envelope. A capacitor is charged through one resistor toward 1.5 and switched to the next one when it reaches 1, so the way up bends like the real one.
       A decay or a release has 5% of its way left after the time on its knob. level(t) knows the height at any moment, so a new note starts from there and not from 0. */
    /* rate is the number of samples in a second. The browser starts a second curve from the sample before its time. So the attack ends a thousandth of a sample after a sample. Otherwise the note stands up to 0.4% beside the height that level() gives, and the next turn of a knob pulls it there in a jump. */
    function envelope(param, rate) {
        let plan = [{ at: 0, from: 0, goal: 0, tau: 1 }], top = 0;
        const level = t => { let s = plan[0]; for (const p of plan) if (p.at <= t) s = p; return s.goal + (s.from - s.goal) * Math.exp(-Math.max(0, t - s.at) / s.tau); };
        function follow(t, parts) {
            let at = t, from = level(t); plan = plan.filter((p, i) => !i || p.at < t).slice(-8);
            param.cancelScheduledValues(t); param.setValueAtTime(from, t);
            for (const [goal, tau, length] of parts) { plan.push({ at, from, goal, tau }); param.setTargetAtTime(goal, at, tau); from = goal + (from - goal) * Math.exp(-length / tau); at += length; }
        }
        const fall = ({ sustain, decay }) => [sustain, decay / 3, 1e9];
        return {
            level,
            press(t, set) { const tau = set.attack / Math.log(3), rise = tau * Math.log((1.5 - level(t)) / 0.5); top = rate ? (Math.ceil((t + rise) * rate) + 0.001) / rate : t + rise; follow(t, [[1.5, tau, top - t], fall(set)]); },
            release(t, set) { follow(t, [[0, set.release / 3, 1e9]]); },
            /* A knob of the envelope moved while a key is down. */
            change(t, set) { if (t < top) this.press(t, set); else follow(t, [fall(set)]); }
        };
    }
    /* Without the envelope a key only switches the tone on and off. */
    const GATE = { attack: 0.003, decay: 0.01, sustain: 1, release: 0.01 }, shapeOf = set => set.envelope ? real(set) : GATE;

    /* Four RC stages in a row with feedback r: H = 1/((1 + jf/fc)⁴ + r). The four poles lie in two pairs, so two filters of the browser are exactly this circuit.
       Returns for each pair the frequency as a multiple of fc and its Q. */
    const pairs = r => { const a = Math.pow(r, 0.25) / Math.SQRT2; return [1 - a, 1 + a].map(re => { const w = Math.hypot(re, a); return [w, w / (2 * re)]; }); };
    /* The feedback takes 1 + r away from the low notes. Half of it is given back, so that the sound does not get too quiet. */
    const refund = r => 1 + r / 2, ladder = (f, fc, r) => { const x = f / fc, re = 1 - 6 * x * x + x * x * x * x + r, im = 4 * x - 4 * x * x * x; return refund(r) / Math.hypot(re, im); };

    /* One voice, for a running device or for a calculation in advance. */
    /* The filter stays between 20 Hz and 15 kHz, however far the envelope and the slow oscillator push it. Near half the sample rate it would ring and break off.
       MIDDLE is the middle of this range on the scale of pitch, WAY the way to either end in cents. */
    const LOWEST = 20, HIGHEST = 15000, MIDDLE = Math.sqrt(LOWEST * HIGHEST), WAY = 1200 * Math.log2(HIGHEST / MIDDLE);

    /* The heights of the harmonics of the three waves. A browser lowers its sawtooth so that the overshoot at the edges stays at 1, and that overshoot is 2/π · Si(π) = 1.179 times the height. */
    const OVERSHOOT = 1.179, harmonics = width => ({ saw: n => -0.7 / OVERSHOOT * 2 / (Math.PI * n) * (n % 2 ? -1 : 1), square: n => 0.5 / OVERSHOOT * 4 / (Math.PI * n) * Math.sin(Math.PI * n * width), triangle: n => n % 2 ? 0.8 * 8 / (Math.PI * n) ** 2 * (n % 4 === 1 ? 1 : -1) : 0 });
    /* Without the filter all harmonics come through, and without the envelope a note stays at its full level. even(set) takes this back, so that a lesson with few blocks is as loud as the whole instrument, and it is 1 with both blocks.
       It compares the power of a held key at the settings of the start: over the first 0.4 s, which is the window of ITU-R BS.1770, and as a mean over all keys and the three waves. No knob changes it.
       A larger capacitor in the envelope does. With 10 µF a note stays near its full level for seconds, and without the filter it was 0.8 dB too loud. The other parts to swap leave the smaller sets below the limit. */
    function power(filter, envelope, envelopeC = START.synth.envelopeC) {
        const s = real({ ...START.synth, envelopeC }), waves = Object.values(harmonics(s.width)), times = envelope ? 20 : 1; let sum = 0;
        for (let i = 0; i < times; i++) {
            const level = envelope ? s.sustain + (1 - s.sustain) * Math.exp(-3 * 0.4 * (i + 0.5) / times / s.decay) : 1, fc = Math.min(HIGHEST, s.cutoff * Math.pow(2, envelope ? s.sweep * level : 0));
            for (let key = 0; key < KEYS; key++) for (let n = 1, hz = hertzOf(key); n * hz < 16000; n++) { const H = level * (filter ? ladder(n * hz, fc, s.resonance) : 1); for (const height of waves) sum += (height(n) * H) ** 2 / times; }
        }
        return sum;
    }
    const levels = {}, even = ({ filter, envelope, envelopeC = START.synth.envelopeC }) => { if (filter && envelope) return 1; const name = filter ? 'filter' : envelope ? 'envelope ' + envelopeC : 'none'; return levels[name] = levels[name] || Math.sqrt(power(true, true) / power(filter, envelope, envelopeC)); };
    function voice(ctx, start) {
        const set = { ...start }, aim = mover(ctx), mix = amplify(ctx, 1), out = amplify(ctx, 1), running = [];
        const run = node => { running.push(node); node.start(); return node; };
        /* A square is a late copy of a sawtooth minus the sawtooth itself. It is high from the drop of the sawtooth to the drop of the copy, and that part of a period is the pulse width. */
        const period = run(constant(ctx, 1 / hertzOf(0))), tones = [0, 1].map(() => {
            const saw = run(swing(ctx, 'sawtooth', hertzOf(0))), triangle = run(swing(ctx, 'triangle', hertzOf(0))), late = ctx.createDelay(1), part = amplify(ctx, 0.5), up = amplify(ctx, 0), down = amplify(ctx, 0), even = amplify(ctx, 0);
            late.delayTime.value = 0; period.connect(part); part.connect(late.delayTime);
            chain(saw, up, mix); chain(saw, late, down, mix); chain(triangle, even, mix);
            return { saw, triangle, part, up, down, even };
        });
        const around = amplify(ctx, 0), entry = amplify(ctx, 0), stages = [0, 1].map(() => biquad(ctx, 'lowpass', MIDDLE, 1)), through = amplify(ctx, 1), sum = amplify(ctx, 1);
        const ref = run(swing(ctx, 'sine', hertzOf(0))), refGain = amplify(ctx, 0);
        chain(mix, around, sum); chain(mix, entry, ...stages, through, sum); chain(ref, refGain, sum);
        const level = run(constant(ctx, 0)), vca = amplify(ctx, 0), load = amplify(ctx, 1), tremble = amplify(ctx, 1), sweep = amplify(ctx, 0), shape = envelope(level.offset, ctx.sampleRate);
        chain(sum, vca, load, tremble, out); level.connect(vca.gain); level.connect(sweep);
        const slow = run(swing(ctx, 'triangle', 1)), toPitch = amplify(ctx, 0), toFilter = amplify(ctx, 0), toLoudness = amplify(ctx, 0);
        slow.connect(toPitch); slow.connect(toFilter); slow.connect(toLoudness); toLoudness.connect(tremble.gain);
        for (const t of tones) { toPitch.connect(t.saw.detune); toPitch.connect(t.triangle.detune); }
        /* All three voltages that move the filter add up first. The shaper then holds the sum inside the range. */
        const places = stages.map(s => {
            const place = run(constant(ctx, 0)), into = amplify(ctx, 1 / WAY), stop = shaper(ctx, v => v, 1), back = amplify(ctx, WAY);
            chain(place, into, stop, back); back.connect(s.detune); sweep.connect(into); toFilter.connect(into); return place;
        });
        let held = false;
        let driftUsed = false, baseOct = 0, plannedOcts = [], detuneKey = null;
        const nowOct = () => {
            if (held || !plannedOcts.length) return baseOct;
            const now = ctx.currentTime;
            while (plannedOcts.length > 1 && plannedOcts[1].t <= now) plannedOcts.shift();
            return plannedOcts[0].t <= now ? plannedOcts[0].oct : baseOct;
        };

        function apply() {
            const { cutoff, resonance, octave, detune, width, rate, depth, full } = real(set), share = detune ? Math.SQRT1_2 : 1, saw = set.wave === 'saw', square = set.wave === 'square';
            const drift = set.drift || 0, nextKey = `${octave}|${detune}|${drift}`, detuneChanged = nextKey !== detuneKey;
            if (drift) driftUsed = true;
            const driftCents = set.drift ? set.drift * (nowOct() + octave) : 0;
            const now = ctx.currentTime;
            tones.forEach((t, i) => {
                const own = !i || detune ? share : 0, baseCents = 1200 * octave + (i ? detune : 0), cents = baseCents + driftCents;
                if (detuneKey === null) {
                    t.saw.detune.value = cents; t.triangle.detune.value = cents;
                } else if (detuneChanged) {
                    for (const p of [t.saw.detune, t.triangle.detune]) {
                        if (driftUsed) p.cancelScheduledValues(now);
                        p.setTargetAtTime(cents, now, GLIDE);
                        if (!held && driftUsed) for (const e of plannedOcts) if (e.t > now) p.setValueAtTime(baseCents + drift * (e.oct + octave), e.t);
                    }
                }
                aim(t.part.gain, width * Math.pow(2, -octave));
                aim(t.up.gain, own * (saw ? 0.7 : square ? -0.5 : 0)); aim(t.down.gain, square ? 0.5 * own : 0); aim(t.even.gain, set.wave === 'triangle' ? 0.8 * own : 0);
            });
            detuneKey = nextKey;
            aim(ref.detune, 1200 * octave); aim(refGain.gain, set.reference ? 0.35 : 0);
            const lfo = target => set.lfo && set.target === target ? depth : 0;
            aim(around.gain, set.filter ? 0 : 1); aim(through.gain, set.filter ? 1 : 0); aim(entry.gain, refund(resonance) / (1 + resonance));
            pairs(resonance).forEach(([w, q], i) => { aim(places[i].offset, 1200 * Math.log2(w * cutoff / MIDDLE)); aim(stages[i].Q, dB(q)); });
            aim(sweep.gain, set.envelope ? 1200 * set.sweep : 0); aim(slow.frequency, rate);
            aim(load.gain, full * even(set)); aim(toPitch.gain, CENTS * lfo('pitch')); aim(toFilter.gain, 1200 * OCTAVES * lfo('filter')); aim(toLoudness.gain, DIP / 2 * lfo('loudness')); aim(tremble.gain, 1 - DIP / 2 * lfo('loudness'));
        }
        apply();
        return {
            out, level: shape.level,
            set(change) {
                const before = shapeOf(set); Object.assign(set, change); apply(); const after = shapeOf(set);
                if (held && ['attack', 'decay', 'sustain'].some(k => before[k] !== after[k])) shape.change(ctx.currentTime, after);
            },
            press(hz, t, hold = true) {
                const oct = Math.log2(hz / hertzOf(0));
                if (hold) { baseOct = oct; plannedOcts = []; } else { plannedOcts = plannedOcts.filter(e => e.t < t).concat({ t, oct }).slice(-12); }
                for (const { saw, triangle } of tones) for (const p of [saw.frequency, triangle.frequency]) { p.cancelScheduledValues(t); p.setValueAtTime(hz, t); }
                ref.frequency.cancelScheduledValues(t); ref.frequency.setValueAtTime(hz, t);
                if (set.drift || driftUsed) {
                    if (set.drift) driftUsed = true;
                    const { octave, detune } = real(set), driftCents = set.drift ? set.drift * (oct + octave) : 0;
                    tones.forEach((n, i) => { const c = octave * 1200 + driftCents + (i === 0 ? 0 : detune); for (const p of [n.saw.detune, n.triangle.detune]) { p.cancelScheduledValues(t); p.setValueAtTime(c, t); } });
                }
                period.offset.cancelScheduledValues(t); period.offset.setValueAtTime(1 / hz, t); shape.press(t, shapeOf(set)); held = hold;
            },
            release(t) { shape.release(t, shapeOf(set)); held = false; },
            stop(t) { running.forEach(n => n.stop(t)); }
        };
    }
    /* Eight steps, two to a beat. plan(until) hands all notes up to that moment to the voice. */
    const GATED = 0.6;
    function sequence(voice, settings) {
        let next = 0, step = 0, planned = [];
        return {
            begin(t) { next = t; step = 0; planned = []; },
            plan(until) {
                while (next < until) {
                    const set = settings(), length = 30 / set.tempo, height = SCALE[set.notes[step]];
                    if (height !== null) { voice.press(hertzOf(set.root + height), next, false); voice.release(next + GATED * length); }
                    planned.push([next, step, height === null ? null : set.root + height]); next += length; step = (step + 1) % 8;
                }
                planned = planned.slice(-12);
            },
            /* The step that one hears at the moment t: [start, step, key]. */
            at: t => planned.filter(p => p[0] <= t).pop()
        };
    }

    // ---------- Guitar and drums ----------
    const chance = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 1073741824 - 1; };
    /* A plucked string after Karplus and Strong: a loop of memory as long as one period, filled with noise. On each round it goes through a weak low-pass, so the high parts fade first.
       An all-pass adds the part of a sample that is missing for the right pitch. The pickup sits at a fifth of the string and hears each wave twice. */
    function pluck(hz, length, rate, random, { dull = 0.28, fade = 2.6 } = {}) {
        const whole = rate / hz - dull, count = Math.floor(whole - 0.3), rest = whole - count, c = (1 - rest) / (1 + rest), keep = Math.pow(0.001, 1 / (hz * fade)), pickup = Math.round(count / 5);
        const loop = new Float32Array(count), out = new Float32Array(length); let soft = 0, mean = 0;
        for (let i = 0; i < count; i++) { soft += 0.55 * (random() - soft); loop[i] = soft; mean += soft / count; }
        for (let i = 0; i < count; i++) loop[i] -= mean;
        let before = 0, x1 = 0, y1 = 0;
        for (let i = 0, at = 0; i < length; i++) {
            const v = loop[at]; out[i] = v - loop[(at + count - pickup) % count];
            const damped = keep * ((1 - dull) * v + dull * before); before = v;
            const y = c * damped + x1 - c * y1; x1 = damped; y1 = y; loop[at] = y; at = (at + 1) % count;
        }
        return out;
    }
    /* A kick drum: a sine of 49.5 Hz that fades. In its first 6 ms the pitch is more than an octave higher. Both from DAFx 2014, Werner.
       It is pressed flat a little, because the loudspeaker of a phone plays only the harmonics that this adds. */
    const kick = rate => { let turn = 0; return Float32Array.from({ length: Math.round(0.5 * rate) }, (_, i) => { const t = i / rate; turn += TURN * 49.5 * (1 + 1.6 * Math.exp(-Math.pow(t / 0.008, 2))) / rate; return Math.tanh(2.2 * Math.sin(turn) * Math.exp(-t / 0.13)); }); };
    function snare(rate, random) { let slow = 0; return Float32Array.from({ length: Math.round(0.25 * rate) }, (_, i) => { const t = i / rate, n = random(); slow += 0.25 * (n - slow); return 0.55 * (n - slow) * Math.exp(-t / 0.055) + 0.5 * Math.sin(TURN * 185 * t) * Math.exp(-t / 0.05); }); }
    function hat(rate, random) { let a = 0, b = 0; return Float32Array.from({ length: Math.round(0.08 * rate) }, (_, i) => { const n = random(), high = n - a; a = n; const higher = high - b; b = high; return 0.2 * higher * Math.exp(-i / rate / 0.016); }); }
    /* Two bars at 100 beats a minute, in eighths: [start, half tones above the A of 110 Hz, length, strength]. Written for this page. */
    const RIFF = [[0, 0, 3, 1], [0, 7, 3, 0.8], [3, 3, 1, 0.8], [4, 5, 1, 0.9], [5, 7, 2, 1], [7, 10, 1, 0.8], [8, 12, 3, 1], [11, 10, 1, 0.8], [12, 7, 1, 0.9], [13, 5, 1, 0.8], [14, 3, 1.5, 0.9]], BEAT = 0.3;
    const DRUMS = { kick: [0, 3, 8, 11], snare: [4, 12], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] };
    const QUIET = 0.2;      // the effective value of the guitar
    let made = null;
    /* The phrase as one round of samples. What rings on at the end runs into the beginning, so the round has no seam. */
    function phrase() {
        if (made) return made;
        const rate = 44100, count = Math.round(16 * BEAT * rate), guitar = new Float32Array(count), drums = new Float32Array(count), random = chance(11);
        const put = (into, sound, at, size) => { const from = Math.round(at * BEAT * rate); for (let i = 0; i < sound.length; i++) into[(from + i) % count] += size * sound[i]; };
        for (const [at, semis, length, size] of RIFF) {
            const sound = pluck(110 * Math.pow(2, semis / 12), Math.round((length * BEAT + 0.12) * rate), rate, random), end = length * BEAT * rate;
            for (let i = 0; i < sound.length; i++) { if (i < 60) sound[i] *= i / 60; if (i > end) sound[i] *= Math.exp(-(i - end) / (0.02 * rate)) * Math.min(1, (sound.length - i) / 200); }
            put(guitar, sound, at, size);
        }
        const size = Math.sqrt(guitar.reduce((s, v) => s + v * v, 0) / count); for (let i = 0; i < count; i++) guitar[i] *= QUIET / size;
        const sounds = { kick: kick(rate), snare: snare(rate, random), hat: hat(rate, random) };
        for (const name in DRUMS) for (const at of DRUMS[name]) put(drums, sounds[name], at, name === 'hat' && at % 2 ? 0.3 : 0.6);
        return made = { rate, guitar, drums, seconds: 16 * BEAT };
    }

    // ---------- The pedals ----------
    const DRY = 1, REACH = { fuzz: 6.5, overdrive: 6.5 };     // in samples. The loudest chord of the guitar has 1.96, and the wah can make the guitar six times larger. The volts for a sample of 1 are s.volts, for both pedals.
    /* The effective value of the guitar behind a bent line. A pedal that distorts divides by it, so that more drive changes the sound and not the loudness. */
    let points = null;
    function strength(f) { if (!points) { const g = phrase().guitar; points = Array.from({ length: 1500 }, (_, i) => g[Math.floor(i * g.length / 1500)]); } let sum = 0, mean = 0; for (const v of points) { const y = f(v); sum += y * y; mean += y; } return Math.sqrt(Math.max(1e-9, sum / 1500 - (mean / 1500) ** 2)); }

    /* One RC stage. The browser has only filters with two poles, so the second one lies at 20 kHz, where it does no harm. */
    const FAR = 20000, two = f => { const w = Math.sqrt(f * FAR); return [w, dB(w / (f + FAR))]; }, once = (ctx, f) => { const n = ctx.createBiquadFilter(), [w, q] = two(f); n.type = 'lowpass'; n.frequency.value = w; n.Q.value = q; return n; }, aimOnce = (aim, node, f) => { const [w, q] = two(f); aim(node.frequency, w); aim(node.Q, q); };
    /* A bent line that can change while it plays: the new curve fades in as the old one fades out. The last request wins.
       A 4x-oversampled WaveShaper starts with an empty resampling filter, so hold the new branch silent for 5 ms before crossfading. */
    const FADING = 0.03, PRIME = 0.005;
    function bender(ctx, reach) {
        const input = amplify(ctx, 1), output = amplify(ctx, 1); let now = null, key = '', free = 0, wait = 0;
        function to(name, f, scale = 1) {
            if (name === key) return; clearTimeout(wait); const t = ctx.currentTime; if (now && t < free) { wait = setTimeout(() => to(name, f, scale), (free - t) * 1000 + 4); return; }
            const old = now; key = name; now = { bend: shaper(ctx, f, reach, true), level: amplify(ctx, old ? 0 : scale), scale }; chain(input, now.bend, now.level, output); if (!old) return;
            const at = t + PRIME;
            for (const [p, from, goal] of [[now.level.gain, 0, scale], [old.level.gain, old.scale, 0]]) { p.setValueAtTime(from, at); p.linearRampToValueAtTime(goal, at + FADING); }
            free = at + FADING; setTimeout(() => { input.disconnect(old.bend); old.level.disconnect(); }, (PRIME + FADING) * 1000 + 100);
        }
        return { input, output, to };
    }

    /* A sound that goes around a loop with a delay line in it can need more time than the line says. Edge takes one block of 128 samples more for each round, and the standard does not ask for that. So one click goes around such a loop, once for each page, and extra is what the second round took too long, in samples.
       The click has to come back with the height that the loop gives it. If it does not, or if the measurement fails, extra stays 0 and nothing is corrected. */
    let extra = 0, measured = null;
    const ROUND = 1024;
    const rounds = () => measured = measured || (async () => {
        const Device = root.OfflineAudioContext || root.webkitOfflineAudioContext; if (!Device) return extra;
        const ctx = new Device(1, 4 * ROUND, 44100), click = ctx.createBufferSource(), one = ctx.createBuffer(1, 1, 44100), late = ctx.createDelay(1), back = amplify(ctx, 0.5); one.getChannelData(0)[0] = 1; click.buffer = one; late.delayTime.value = ROUND / 44100;
        chain(click, late, ctx.destination); chain(late, back, late); click.start();
        const x = (await ctx.startRendering()).getChannelData(0).map(Math.abs), highest = (from, to) => { let at = from; for (let i = from; i < to; i++) if (x[i] > x[at]) at = i; return at; }, first = highest(0, 2 * ROUND - 8), second = highest(first + 8, x.length), more = second - first - ROUND;
        if (Math.abs(x[first] - 1) < 0.1 && Math.abs(x[second] - 0.5) < 0.1 && more >= 0 && more <= ROUND) extra = more; return extra;
    })().catch(e => { console.warn('The echo is not corrected: ' + e.message); return extra; });

    /* Each entry builds one pedal between two nodes and returns what its knobs do. */
    const BUILD = {
        wah(ctx, a, b, run) {
            const band = biquad(ctx, 'bandpass', HEEL, 4.7), lift = amplify(ctx, 3), foot = run(swing(ctx, 'sine', 1)), way = amplify(ctx, 0); chain(a, band, lift, b); chain(foot, way); way.connect(band.detune);
            /* The coil and the resistors stay the same, so Q falls as f rises: Q = R/(2π · f · L). lean is half the way in octaves, and the bent line gives what Q gains or loses there. It is 0 in the middle. */
            const FAR = 1.5, lean = amplify(ctx, 0), more = amplify(ctx, 0); chain(foot, lean, shaper(ctx, x => Math.pow(2, -x) - 1, FAR), more); more.connect(band.Q);
            /* The foot rocks between the heel and the place of the knob. The divider at the output is 0.36, so that the pedal gives about as much as the guitar. */
            return (aim, s) => {
                const span = 1200 * Math.log2(s.toe / s.heel), middle = s.rock ? s.peak * Math.pow(2, span / 2400) : s.peak; aim(band.frequency, s.rock ? s.heel * Math.pow(2, span / 2400) : s.toe); aim(way.gain, s.rock ? span / 2 : 0); aim(foot.frequency, s.rock || 1);
                aim(band.Q, middle); aim(more.gain, middle); aim(lean.gain, s.rock ? span / 2400 / FAR : 0); aim(lift.gain, 0.36 * s.lift);
            };
        },
        /* The voltage at the collector of the second transistor, less what it is at rest. */
        fuzz(ctx, a, b) {
            const small = amplify(ctx, 1 / REACH.fuzz), bend = bender(ctx, REACH.fuzz), block = biquad(ctx, 'highpass', 25, 0.7), dark = biquad(ctx, 'lowpass', 5000, 0.6);
            chain(a, small, bend.input); chain(bend.output, block, dark, b);
            return (aim, s) => { const f = v => s.collector(v * s.volts); bend.to(s.pull, f, QUIET / strength(f)); };
        },
        /* The op-amp gives the guitar itself plus the voltage across RF and the diodes. That voltage has less bass, because C1 stands in the way. */
        overdrive(ctx, a, b) {
            const less = once(ctx, 339), minus = amplify(ctx, -1), small = amplify(ctx, 1 / REACH.overdrive), bend = bender(ctx, REACH.overdrive), own = amplify(ctx, 1), both = amplify(ctx, 1), tone = once(ctx, 2600), size = amplify(ctx, 0);
            chain(a, less, minus, small); chain(a, small, bend.input); bend.output.connect(both); chain(a, own, both); chain(both, tone, size, b);
            return (aim, s) => { aimOnce(aim, less, s.thin); aim(own.gain, s.volts); bend.to(s.bend, v => s.across(v * s.volts)); aimOnce(aim, tone, s.tone); aim(size.gain, QUIET / strength(v => s.across(v * s.volts) + v * s.volts)); };
        },
        /* A filter of the browser with a Q of one half is two all-pass stages. Three of them stand in a row, and the sound is taken after the first, the second or the third.
           The corner follows the gate of J1 in a straight line, so the triangle moves the frequency itself. */
        phaser(ctx, a, b, run) {
            const pairs = [0, 1, 2].map(() => biquad(ctx, 'allpass', 847, 0.5)), taps = pairs.map(() => amplify(ctx, 0)), slow = run(swing(ctx, 'triangle', 0.6)), way = amplify(ctx, 0), dry = amplify(ctx, 0.7);
            chain(a, dry, b); chain(a, ...pairs); chain(slow, way); pairs.forEach((s, i) => { way.connect(s.frequency); chain(s, taps[i], b); });
            return (aim, s) => { aim(slow.frequency, s.swirl); pairs.forEach(n => aim(n.frequency, (s.highest + s.lowest) / 2)); aim(way.gain, (s.highest - s.lowest) / 2); taps.forEach((t, i) => aim(t.gain, i === s.count / 2 - 1 ? 0.7 : 0)); };
        },
        chorus(ctx, a, b, run) {
            const late = ctx.createDelay(0.3), slow = run(swing(ctx, 'sine', 0.8)), way = amplify(ctx, 0), wet = amplify(ctx, 0.8), dry = amplify(ctx, DRY); chain(a, dry, b); chain(a, late, wet, b); chain(slow, way); way.connect(late.delayTime);
            return (aim, s) => { aim(late.delayTime, s.later / 1000, SWOOP); aim(slow.frequency, s.wave); aim(way.gain, s.drift / 1000, SWOOP); };
        },
        /* Each round goes through a low-pass, so the echoes get darker. The feedback cannot reach 1.
           What the browser needs for a round on top of the delay comes off the line in the loop, and a second line in front of the output gives it back. So the first echo and all others come on time. */
        delay(ctx, a, b) {
            const late = ctx.createDelay(1), rest = ctx.createDelay(1), dark = biquad(ctx, 'lowpass', 3500, 0.6), back = amplify(ctx, 0), wet = amplify(ctx, 0); chain(a, b); chain(a, late, rest, wet, b); chain(late, dark, back, late);
            return (aim, s) => { const time = s.time / 1000, off = Math.min(time, extra / ctx.sampleRate); aim(late.delayTime, time - off, SWOOP); aim(rest.delayTime, off, SWOOP); aim(back.gain, clamp(s.repeats, 0, 0.8)); aim(wet.gain, s.echo); };
        }
    };
    /* The amplifier and its loudspeaker: little below 80 Hz, a lift at 2.2 kHz, hardly anything above 5 kHz. Usual values. Without them a fuzz only hisses. */
    const amp = ctx => [biquad(ctx, 'highpass', 80, 0.7), biquad(ctx, 'peaking', 2200, 0.8, 4), biquad(ctx, 'lowpass', 4800, 0.54), biquad(ctx, 'lowpass', 4800, 1.31)];

    /* The whole board. before: the guitar through the amplifier alone. after: through the pedals as well. out: the one that is switched on, with the drums. */
    function board(ctx, start, sound) {
        const set = { drums: true, compare: false, ...start }, aim = mover(ctx), running = [], run = node => { running.push(node); return node; };
        const play = wave => { const buffer = ctx.createBuffer(1, wave.length, sound.rate), s = run(ctx.createBufferSource()); buffer.getChannelData(0).set(wave); s.buffer = buffer; s.loop = true; return s; };
        const guitar = play(sound.guitar), drums = play(sound.drums), hits = amplify(ctx, 1), before = amplify(ctx, 1), after = amplify(ctx, 1), even = amplify(ctx, 1), plain = amplify(ctx, 0), full = amplify(ctx, 1), out = amplify(ctx, 1);
        const knobs = [], switches = {}; let node = guitar;
        for (const name in BUILD) {
            const into = amplify(ctx, 1), effect = amplify(ctx, 1), around = amplify(ctx, 1), through = amplify(ctx, 0), sum = amplify(ctx, 1);
            node.connect(into); chain(into, around, sum); chain(effect, through, sum); knobs.push(BUILD[name](ctx, into, effect, run)); switches[name] = [around, through]; node = sum;
        }
        chain(guitar, ...amp(ctx), before, plain, out); chain(node, ...amp(ctx), even, after, full, out); chain(drums, hits, out);
        function apply() {
            const now = real(set); for (const k of knobs) k(aim, now);
            for (const name in switches) { const [around, through] = switches[name]; aim(around.gain, set[name] ? 0 : 1); aim(through.gain, set[name] ? 1 : 0); }
            aim(hits.gain, set.drums ? 1 : 0); aim(plain.gain, set.compare ? 1 : 0); aim(full.gain, set.compare ? 0 : 1);
        }
        /* Play does not wait for the measurement. A board that starts before it has ended gets the right time a moment later. */
        let started = false;
        apply(); aim(even.gain, 1); rounds().then(apply);
        return { out, before, after, begin: t => { started = true; running.forEach(n => n.start(t)); }, set(change) { Object.assign(set, change); apply(); }, match: v => aim(even.gain, v), stop: t => { if (started) running.forEach(n => n.stop(t)); } };
    }

    // ---------- Calculated in advance ----------
    /* The loudness of a sound as the ear weighs it: ITU-R BS.1770, a lift of 4 dB above 1.5 kHz and less below 60 Hz. */
    function loudness(x, rate) {
        const w = TURN * 1681.97 / rate, A = Math.pow(10, 3.99984 / 40), q = 0.7071752, al = Math.sin(w) / (2 * q), cos = Math.cos(w), r = 2 * Math.sqrt(A) * al;
        const shelf = [A * (A + 1 + (A - 1) * cos + r), -2 * A * (A - 1 + (A + 1) * cos), A * (A + 1 + (A - 1) * cos - r), A + 1 - (A - 1) * cos + r, 2 * (A - 1 - (A + 1) * cos), A + 1 - (A - 1) * cos - r];
        const v = TURN * 38.1355 / rate, be = Math.sin(v) / (2 * 0.5003), k = Math.cos(v), high = [(1 + k) / 2, -(1 + k), (1 + k) / 2, 1 + be, -2 * k, 1 - be];
        let y = x; for (const [b0, b1, b2, a0, a1, a2] of [shelf, high]) { const out = new Float32Array(y.length); let s = 0, t = 0; for (let i = 0; i < y.length; i++) { const v = y[i], o = (b0 * v + s) / a0; s = b1 * v - a1 * o + t; t = b2 * v - a2 * o; out[i] = o; } y = out; }
        return y;
    }
    const size = (x, from, to) => { let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return Math.sqrt(s / (to - from)); };
    const moment = (x, from, rate) => { const y = loudness(x, rate), n = Math.round(0.4 * rate); let most = 0; for (let i = from; i + n <= y.length; i += n >> 3) most = Math.max(most, size(y, i, i + n)); return most; };
    /* Plays one round of the phrase through the board without a loudspeaker. match is the factor that makes the pedals as loud as the plain guitar.
       The narrow band of the wah needs higher peaks for the same loudness, up to 0.63 in front of the last curve, which bends from KNEE on, and a clean phaser can push one chord above the loudest 0.4 s of the plain guitar. So the factor gives way until both the highest sample and the loudest 0.4 s fit, by 1 dB at most. guard() divides by 4. */
    const SURVEY = 1.2;
    async function survey(now) {
        const set = { ...now }; await rounds();
        const p = phrase(), count = p.guitar.length, extra = Math.round(SURVEY * p.rate), Device = root.OfflineAudioContext || root.webkitOfflineAudioContext, ctx = new Device(2, count + extra, p.rate), b = board(ctx, set, p), m = ctx.createChannelMerger(2);
        b.before.connect(m, 0, 0); b.after.connect(m, 0, 1); m.connect(ctx.destination); b.begin(0);
        return ctx.startRendering().then(out => { const before = out.getChannelData(0), after = out.getChannelData(1), of = x => size(loudness(x, p.rate), extra, count + extra), match = clamp(of(before) / Math.max(1e-6, of(after)), 0.05, 8), room = clamp(Math.min(3.99 * KNEE / (match * after.reduce((most, v) => Math.max(most, Math.abs(v)), 1e-6)), moment(before, extra, p.rate) / Math.max(1e-6, match * moment(after, extra, p.rate))), 0.892, 1); return { before, after, match: match * room, rate: p.rate }; });
    }
    /* The wave of a held note at its loudest moment, from its harmonics. It needs no sound system. */
    function still(set, count, rate) {
        set = real(set);
        const x = new Float32Array(count), hz = hertzOf(set.root) * Math.pow(2, set.octave), fc = Math.min(HIGHEST, set.cutoff * Math.pow(2, set.envelope ? set.sweep : 0)), share = set.detune ? Math.SQRT1_2 : 1;
        const parts = harmonics(set.width)[set.wave];
        for (const cents of set.detune ? [0, set.detune] : [0]) {
            const f = hz * Math.pow(2, cents / 1200);
            for (let n = 1; n * f < Math.min(16000, rate / 2); n++) {
                const a = parts(n) * share, x2 = n * f / fc, H = set.filter ? ladder(n * f, fc, set.resonance) : 1; if (Math.abs(a * H) < 1e-5) continue;
                const turn = set.filter ? -Math.atan2(4 * x2 - 4 * x2 ** 3, 1 - 6 * x2 * x2 + x2 ** 4 + set.resonance) : 0, step = TURN * n * f / rate, c = Math.cos(step), s = Math.sin(step); let re = Math.cos(turn), im = Math.sin(turn);
                const by = set.wave === 'square' ? 1 : 0; for (let i = 0; i < count; i++) { x[i] += a * H * (by ? re : im); const t = re * c - im * s; im = re * s + im * c; re = t; }
            }
        }
        return x.map(v => ceiling(v * set.full * even(set)));
    }

    // ---------- Drawings ----------
    /* The spectrum of the last 4096 samples in decibels. A sine at full scale is 0 dB. */
    const FFT = 4096, HANN = Float32Array.from({ length: FFT }, (_, i) => 0.5 - 0.5 * Math.cos(TURN * i / FFT));
    function spectrum(x) {
        const re = new Float64Array(FFT), im = new Float64Array(FFT);
        for (let i = 0, j = 0; i < FFT; i++) { re[j] = x[i] * HANN[i]; let bit = FFT >> 1; while (j & bit) { j ^= bit; bit >>= 1; } j |= bit; }
        for (let half = 1; half < FFT; half *= 2) {
            const c = Math.cos(Math.PI / half), s = -Math.sin(Math.PI / half);
            for (let at = 0; at < FFT; at += 2 * half) { let u = 1, v = 0; for (let k = at; k < at + half; k++) { const a = re[k + half] * u - im[k + half] * v, b = re[k + half] * v + im[k + half] * u; re[k + half] = re[k] - a; im[k + half] = im[k] - b; re[k] += a; im[k] += b; const t = u * c - v * s; v = u * s + v * c; u = t; } }
        }
        return Float32Array.from({ length: FFT / 2 }, (_, i) => 20 * Math.log10(Math.hypot(re[i], im[i]) * 4 / FFT + 1e-9));
    }
    const WINDOW = 0.02, LOW = 50, HIGH = 16000, FLOOR = -72, MARKS = [[100, '100' + NB + 'Hz'], [1000, '1' + NB + 'kHz'], [10000, '10' + NB + 'kHz']];
    /* The wave starts where it rises through zero before its highest point, so the picture stands still. */
    function wavePath(x, rate, X, Y) {
        const count = Math.round(WINDOW * rate), search = Math.min(x.length - count, Math.round(0.03 * rate)); let best = 0; for (let i = 1; i < search; i++) if (x[i] > x[best] + 1e-4) best = i;
        while (best > 1 && !(x[best - 1] < 0 && x[best] >= 0)) best--;
        let d = ''; const each = Math.max(1, Math.floor(count / 420)); for (let i = 0; i <= count; i += each) d += (i ? 'L' : 'M') + X(i / count).toFixed(1) + ' ' + Y(clamp(x[best + i] || 0, -1, 1)).toFixed(1); return d;
    }
    function spectrumPath(x, rate, X, Y, columns) {
        const s = spectrum(x), bin = rate / FFT; let d = '';
        for (let i = 0; i <= columns; i++) {
            const f = LOW * Math.pow(HIGH / LOW, i / columns), a = f / bin, b = f * Math.pow(HIGH / LOW, 1 / columns) / bin; let v;
            if (b - a < 1) { const k = Math.floor(a); v = s[k] + (s[k + 1] - s[k]) * (a - k); } else { v = -200; for (let k = Math.floor(a); k < b; k++) v = Math.max(v, s[k] || -200); }
            d += (i ? 'L' : 'M') + X(i / columns).toFixed(1) + ' ' + Y(clamp(v, FLOOR, 0)).toFixed(1);
        }
        return d;
    }
    /* The two charts: the wave over 20 ms and its spectrum. traces: names of the lines, the last one is what one hears. */
    function screen(host, traces) {
        let size = null;
        const paths = kind => traces.map((_, i) => `<path class="sd-${i === traces.length - 1 ? 'heard' : 'plain'}" data-line="${kind}-${i}"/>`).join('');
        function frame(width, height) {
            const gap = 10, w = (width - gap) / 2, foot = 17, bottom = height - foot, x2 = w + gap, at = f => x2 + w * Math.log(f / LOW) / Math.log(HIGH / LOW); size = { w, x2, bottom };
            const text = (x, y, s, anchor = 'start') => `<text x="${x.toFixed(1)}" y="${y}" text-anchor="${anchor}">${s}</text>`;
            host.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Left: the wave over 20 milliseconds. Right: its spectrum from 50 hertz to 16 kilohertz.">` +
                `<rect class="sd-glass" x="0.5" y="0.5" width="${w - 1}" height="${bottom - 1}" rx="5"/><rect class="sd-glass" x="${x2 + 0.5}" y="0.5" width="${w - 1}" height="${bottom - 1}" rx="5"/>` +
                `<path class="sd-grid" d="M1 ${bottom / 2}H${w - 1}${MARKS.map(([f]) => `M${at(f).toFixed(1)} 1V${bottom - 1}`).join('')}"/>` + paths('wave') + paths('spectrum') +
                text(1, height - 3, 'Wave, 20' + NB + 'ms') + text(w - 1, height - 3, '', 'end').replace('<text', '<text data-line="state"') + MARKS.map(([f, name]) => text(Math.min(at(f), width - 22), height - 3, name, 'middle')).join('') + text(width - 6, 15, 'Tones', 'end').replace('<text', '<text class="sd-title"') + '</svg>';
        }
        return {
            frame,
            draw(waves, rate, state) {
                if (!size) return; const { w, x2, bottom } = size, line = name => host.querySelector(`[data-line="${name}"]`);
                waves.forEach((x, i) => { line('wave-' + i).setAttribute('d', x ? wavePath(x, rate, u => 2 + (w - 4) * u, v => bottom / 2 - (bottom / 2 - 4) * v) : ''); line('spectrum-' + i).setAttribute('d', x ? spectrumPath(x, rate, u => x2 + 2 + (w - 4) * u, v => 4 + (bottom - 8) * v / FLOOR, Math.round(w / 2)) : ''); });
                if (line('state').textContent !== state) line('state').textContent = state;
            }
        };
    }
    /* Small pictures of 72 by 28 units on the blocks and the pedals. Each knob changes its own one. */
    const PW = 72, PH = 28, trace = f => Array.from({ length: 73 }, (_, i) => (i ? 'L' : 'M') + i + ' ' + clamp(PH / 2 - (PH / 2 - 2) * f(i / 72), 1, PH - 1).toFixed(1)).join('');
    const overHz = f => trace(u => f(40 * Math.pow(400, u))), share = (group, name, set) => { const k = group[name.split('.')[0]].knobs[name.split('.')[1]]; return position(k, set[name.split('.')[1]]) / k.steps; };
    const PICTURES = {
        oscillator(s) {
            const wave = p => { p -= Math.floor(p); return s.wave === 'saw' ? 2 * p - 1 : s.wave === 'square' ? (p < s.width ? 1 : -1) : 1 - 4 * Math.abs(p - 0.5); }, turns = 3 * Math.pow(2, s.octave);
            return [s.detune ? trace(u => 0.8 * wave(turns * u - 0.05 - 0.3 * s.detune / 30)) : '', trace(u => 0.8 * wave(turns * u))];
        },
        filter: s => [s.envelope && s.sweep ? overHz(f => (dB(ladder(f, Math.min(HIGHEST, s.cutoff * Math.pow(2, s.sweep)), s.resonance)) + 12) / 36) : '', overHz(f => (dB(ladder(f, s.cutoff, s.resonance)) + 12) / 36)],
        envelope(s) {
            const [a, d, r] = ['attack', 'decay', 'release'].map(k => 0.03 + 0.22 * share(SYNTH, 'envelope.' + k, s)), hold = a + d + 0.2;
            return ['', trace(u => -1 + 2 * (u < a ? 1.5 * (1 - Math.pow(1 / 3, u / a)) : u < hold ? s.sustain + (1 - s.sustain) * Math.exp(-3 * (u - a) / d) : s.sustain * Math.exp(-3 * (u - hold) / r)))];
        },
        lfo(s) { const turns = 1 + 7 * share(SYNTH, 'lfo.rate', s); return ['', trace(u => 0.95 * s.depth * 2 / Math.PI * Math.asin(Math.sin(TURN * turns * u)))]; },
        wah(s) { const band = f0 => overHz(f => 2 / Math.hypot(1, s.peak * s.toe / f0 * (f / f0 - f0 / f)) - 1); return [s.rock ? band(s.heel) : '', band(s.toe)]; },
        /* A note that has faded to 15 mV, about the middle of the recording. At 60 mV only 4% of the line would lie on a slope at the start settings, and nobody could see the bend. */
        fuzz: s => [trace(u => 0.8 * Math.sin(TURN * 2 * u)), trace(u => (s.collector(0.075 * s.volts * Math.sin(TURN * 2 * u)) + s.bias) / 9 * 1.7 - 0.85)],
        overdrive(s) { let y = 0; const keep = Math.exp(-s.tone / 3000), wave = []; for (let i = 0; i < 217; i++) { y = keep * y + (1 - keep) * s.across(0.6 * s.volts * Math.sin(TURN * 2 * i / 72)) / s.across(0.6 * s.volts); wave.push(y); } return [trace(u => 0.8 * Math.sin(TURN * 2 * u)), trace(u => 0.85 * wave[Math.round(u * 72) + 144])]; },
        /* The gray line is the slow wave that moves the gaps. */
        phaser: s => [trace(u => 0.9 * s.wide * 2 / Math.PI * Math.asin(Math.sin(TURN * (1 + 6 * share(PEDALS, 'phaser.swirl', s)) * u))), overHz(f => 2 * Math.abs(Math.cos(s.count * Math.atan(2 * f / (s.highest + s.lowest)))) - 1)],
        chorus(s) { return [trace(u => 0.8 * Math.sin(TURN * 2 * (u - 0.02 - 0.2 * s.later / 49 - 0.28 * s.drift / s.later * Math.sin(TURN * (0.5 + 2.5 * share(PEDALS, 'chorus.wave', s)) * u)))), trace(u => 0.8 * Math.sin(TURN * 2 * u))]; },
        delay(s) { let d = 'M3 27V3', high = s.echo; for (let k = 1; k * s.time < 1100 && high > 0.03; k++, high *= s.repeats) d += `M${(3 + k * s.time / 16.5).toFixed(1)} 27V${(27 - 24 * high).toFixed(1)}`; return ['', d]; }
    };
    const picture = name => `<svg class="sd-picture" viewBox="0 0 ${PW} ${PH}" preserveAspectRatio="none" aria-hidden="true"><path class="sd-ghost"/><path class="sd-now"/></svg><span class="sd-done"></span>`;

    // ---------- Knobs that one can touch ----------
    const spot = (turn, r) => { const a = (270 * turn - 135) * Math.PI / 180; return (32 + r * Math.sin(a)).toFixed(2) + ' ' + (32 - r * Math.cos(a)).toFixed(2); }, arc = (to, r = 28.5) => `M${spot(0, r)}A${r} ${r} 0 ${to > 2 / 3 ? 1 : 0} 1 ${spot(to, r)}`;
    const knobHTML = (id, name, k) => `<div class="sd-knob" data-knob="${name}"><label for="${id}-${name}">${k.label}</label><div class="sd-dial"><input type="range" id="${id}-${name}" min="0" max="${k.steps}" step="1" value="0">` +
        `<svg viewBox="0 0 64 64" aria-hidden="true"><path class="sd-track" d="${arc(1)}"/><path class="sd-arc"/><g class="sd-cap"><circle cx="32" cy="32" r="22"/><circle class="sd-grip" cx="32" cy="32" r="20.5"/><circle class="sd-face" cx="32" cy="32" r="16.5"/><path d="M32 12V23"/></g></svg></div><output for="${id}-${name}"></output></div>`;
    /* A finger or a mouse on `face` moves the slider that lies inside it. The arrow keys move the same slider. */
    function drag(face, input, place) {
        face.addEventListener('pointerdown', e => {
            if (e.button) return; e.preventDefault(); input.focus({ preventScroll: true }); face.setPointerCapture(e.pointerId);
            const from = { x: e.clientX, y: e.clientY, p: Number(input.value), box: face.getBoundingClientRect() };
            const move = m => { if (m.pointerId !== e.pointerId) return; const v = String(clamp(Math.round(place(m, from)), 0, Number(input.max))); if (v !== input.value) { input.value = v; input.dispatchEvent(new Event('input', { bubbles: true })); } };
            const end = m => { if (m.pointerId !== e.pointerId) return; for (const [kind, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end], ['lostpointercapture', end]]) face.removeEventListener(kind, f); face.classList.remove('sd-held'); };
            for (const [kind, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end], ['lostpointercapture', end]]) face.addEventListener(kind, f);
            face.classList.add('sd-held'); move(e);
        });
    }

    // ---------- What both instruments share ----------
    const SECONDS = 60, AHEAD = 0.12, WIDE = 820;
    let device = null, playing = null;      // the audio device of the page, and the instrument that plays
    const stop = () => { if (playing) playing.stop(); };
    /* The instruments on the page, in the order in which the lesson put them there. The tests read here what a lesson mounted, and change it. One that is no longer on the page drops out. */
    const all = [], mounted = () => { for (let i = all.length; i--;) if (root.document.getElementById(all[i].host) !== all[i].box) all.splice(i, 1); return all.map(({ box, ...rest }) => rest); };
    const mount = (host, kind, groups, me, set) => { all.push({ box: me.box, host, kind, blocks: Object.keys(groups), settings: set, set: me.change, stop: () => me.stop(), playing: () => Boolean(me.running()) }); return { stop: () => me.stop(), set: me.change, settings: set }; };
    /* An address with ?probe before the # shows a line below each instrument: what the audio device does, the highest sample of the last second as it leaves the page, and the pitch. For tests on a phone. */
    const probing = Boolean(root.location) && /[?&]probe\b/.test(root.location.search || '');
    /* The pitch of a wave from the shift at which it fits itself best, or 0 if none fits. */
    function pitchOf(x, rate) {
        const long = x.length >> 1, low = Math.floor(rate / 2000), high = Math.min(long, Math.ceil(rate / 30)), fit = k => { let a = 0, b = 0, c = 0; for (let i = 0; i < long; i++) { a += x[i] * x[i + k]; b += x[i] * x[i]; c += x[i + k] * x[i + k]; } return a / Math.sqrt(b * c + 1e-30); };
        const fits = []; for (let k = low; k <= high; k++) fits.push(fit(k)); let k = 1; while (k < fits.length && fits[k] > 0) k++; const best = Math.max(...fits.slice(k), 0); if (best < 0.8) return 0;
        while (k < fits.length - 1 && !(fits[k] > 0.95 * best && fits[k] >= fits[k - 1] && fits[k] >= fits[k + 1])) k++; if (k >= fits.length - 1) return 0;
        const [a, b, c] = [fits[k - 1], fits[k], fits[k + 1]]; return rate / (low + k + (a - c) / (2 * (a - 2 * b + c) || 1));
    }
    function probe(box) {
        const line = root.document.createElement('p'), x = new Float32Array(FFT), peaks = []; line.className = 'sd-hint sd-probe'; line.textContent = 'Probe: no device'; box.append(line); let ear = null;
        const timer = setInterval(() => {
            if (!box.isConnected) return clearInterval(timer); if (!device) return; let top = 0;
            if (ear && device.state === 'running') { ear.getFloatTimeDomainData(x); for (const v of x) top = Math.max(top, Math.abs(v)); } else x.fill(0);
            peaks.push(top); if (peaks.length > 10) peaks.shift(); const hz = top > 1e-4 ? pitchOf(x, device.sampleRate) : 0;
            line.textContent = `Probe: ${device.state}, peak ${Math.max(...peaks).toFixed(4)}, pitch ${hz ? hz.toFixed(1) + NB + 'Hz' : 'none'}`;
        }, 100);
        return node => { ear = device.createAnalyser(); ear.fftSize = FFT; node.connect(ear); };
    }
    const slide = (id, name, low, high) => `<div class="sd-slide"><label for="${id}">${name}</label><input type="range" id="${id}" min="${low}" max="${high}" step="1"><output for="${id}"></output></div>`;
    const choice = (name, label, list) => `<div class="sd-pick" role="group" aria-label="${label}">${list.map(([v, text]) => `<button type="button" data-pick="${name}" data-value="${v}" aria-pressed="false">${text}</button>`).join('')}</div>`;

    /* The line below Play says what to do now. why is the reason why a sound ended by itself. */
    const advice = ({ playing: on, volume, why }) => on ? volume > 1 ? 'Drag a knob up or down and listen.' : 'Too quiet? Move Volume up. Then drag a knob.' : why || (volume > 1 ? 'Tap Play to hear it again.' : 'Tap Play. The sound starts quietly.');
    /* The frame of an instrument: Play, Stop, volume, the drawing, the knobs, and the rules for the end of a sound.
       parts: { title, groups, set, traces, build(ctx, into) → { set, tick, frame, taps, stop }, rest(draw), html, extra, hint } */
    function desk(host, parts) {
        const { set, groups } = parts, box = document.getElementById(host), id = host, Device = root.AudioContext || root.webkitAudioContext, $ = q => box.querySelector(q), $$ = q => [...box.querySelectorAll(q)], knobs = {};
        for (const g in groups) for (const k in groups[g].knobs) knobs[k] = [g, groups[g].knobs[k]];
        box.className = 'sd ' + parts.kind; box.setAttribute('role', 'group'); box.setAttribute('aria-label', parts.title); box.setAttribute('data-clear-navigation', '');
        box.innerHTML = (parts.ready.length ? `<div class="sd-pick sd-ready" role="group" aria-label="Ready sounds">${parts.ready.map(({ name }, i) => `<button type="button" data-preset="${i}" aria-pressed="false">${name}</button>`).join('')}</div>` : '') + '<div class="sd-top"><button type="button" class="sd-play" data-do="play" aria-pressed="false"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1L11 6L2 11Z"/></svg>Play</button><button type="button" class="sd-stop" data-do="stop" disabled><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2H10V10H2Z"/></svg>Stop</button>' +
            `<div class="sd-slides">${slide(id + '-volume', 'Volume', 1, LEVELS.length)}${parts.slides || ''}</div></div><p class="sd-state" role="status"></p><div class="sd-screen"></div>${parts.html.replace('<!--circuit-->', '<div class="sd-circuit" data-clear-navigation hidden></div>')}` +
            `<p class="sd-hint">${parts.ready.length ? 'Each button at the top sets the knobs. ' : ''}${parts.hint} ${Device ? 'The sound ends 60 seconds after your last touch. If a phone makes no sound, check its silent mode.' : 'The drawings still follow the knobs.'}</p>`;
        if (!$$('input').length) return null;      // the simulated page of the site's own tools, which cannot find elements
        const view = screen($('.sd-screen'), parts.traces), volume = $(`#${id}-volume`); let now = null, touched = 0, timer = 0, ticks = 0, open = null, queued = 0, seen = false, tell = 0, shown = '', wish = Boolean(parts.circuit), ended = '';
        volume.value = 1;
        const chosen = () => parts.ready.find(sound => Object.keys(sound.set).every(k => set[k] === sound.set[k]));
        const say = () => { const sound = chosen(), text = Device ? advice({ playing: Boolean(now), volume: Number(volume.value), why: ended || (sound ? sound.name + ' is set. Tap Play to hear it.' : '') }) : 'This browser cannot make sound.', line = $('.sd-state'); if (line.textContent !== text) line.textContent = text; };

        const paintKnob = (name, heard) => {
            const [g, k] = knobs[name], input = $(`#${id}-${name}`), p = position(k, set[name]), text = shown === g && sheet.view() === g ? CIRCUITS.shows(g, name, set) : k.show(name in heard ? heard[name] : k.value(p), set), dial = input.parentNode; if (Number(input.value) !== p || !input.dataset.ready) { input.value = p; input.dataset.ready = 1; }
            input.setAttribute('aria-valuetext', text); dial.parentNode.querySelector('output').textContent = text; dial.querySelector('.sd-arc').setAttribute('d', p ? arc(p / k.steps) : ''); dial.querySelector('.sd-cap').setAttribute('transform', `rotate(${(270 * p / k.steps - 135).toFixed(1)} 32 32)`);
        };
        function paint() {
            const heard = CIRCUITS.sound(set); for (const name in knobs) paintKnob(name, heard); sheet.paint();
            for (const b of $$('[data-pick]')) b.setAttribute('aria-pressed', String(String(set[b.dataset.pick]) === b.dataset.value));
            const sound = chosen(); for (const b of $$('[data-preset]')) b.setAttribute('aria-pressed', String(parts.ready[b.dataset.preset] === sound));
            for (const b of $$('[data-switch]')) { b.setAttribute('aria-pressed', String(set[b.dataset.switch])); if (b.dataset.words) b.textContent = b.dataset.words.split('|')[set[b.dataset.switch] ? 0 : 1]; }
            for (const g in groups) { const [ghost, line] = PICTURES[g](real(set)); $(`[data-block="${g}"] .sd-ghost`).setAttribute('d', ghost); $(`[data-block="${g}"] .sd-now`).setAttribute('d', line); $(`[data-block="${g}"] .sd-done`).innerHTML = CIRCUITS.marks(g); for (const e of $$(`[data-group="${g}"]`)) e.toggleAttribute('data-on', set[g] !== false); }
            say(); volume.setAttribute('aria-valuetext', volume.value + ' of 5'); volume.parentNode.querySelector('output').textContent = volume.value + ' of 5'; parts.paint();
        }
        /* The picture without sound. It waits a moment, so that a moving knob is not held up. */
        function still() { clearTimeout(queued); queued = setTimeout(() => { if (box.isConnected && seen) parts.rest((waves, rate) => { if (!now) view.draw(waves, rate, 'calculated'); }, () => now && now.made); }, 60); }
        function change(values) { Object.assign(set, values); if (now) now.made.set(values); paint(); still(); }
        /* The circuit of the open block takes the place below the knobs. */
        const sheet = CIRCUITS.panel({ host: $('.sd-circuit'), set, change: v => change(v), play: () => { if (!now) $('[data-do="play"]').click(); }, label: name => knobs[name] ? knobs[name][1].label : '', playing: () => Boolean(now), places: name => { if (!knobs[name]) return []; const [, k] = knobs[name]; return [0, k.steps >> 1, k.steps].map(k.value); }, turned: () => paint(), views: CIRCUITS.route(Object.keys(groups)), lead: view => lead(view), jump(name) { const e = $(`#${id}-${name}`); e.closest('.sd-knob').scrollIntoView({ block: 'nearest', behavior: 'instant' }); e.focus({ preventScroll: true }); } });
        function circuit(name) {
            shown = name && drawn(name) ? name : ''; box.toggleAttribute('data-circuit', Boolean(shown)); $('.sd-circuit').hidden = !shown; if (shown) sheet.show(shown, parts.view); else sheet.close(); parts.view = '';
            for (const b of $$('[data-circuit-of]')) { const on = b.dataset.circuitOf === shown; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? parts.back : 'Circuit'; b.setAttribute('aria-label', (on ? parts.closes : 'Circuit') + ' of the ' + groups[b.dataset.circuitOf].name.toLowerCase()); }
            for (const e of $$('[data-knob]')) { const [g] = knobs[e.dataset.knob]; if (g === shown) e.dataset.tone = CIRCUITS.toneOf(g, e.dataset.knob); else delete e.dataset.tone; } paint();
        }
        function show(name) { if (wish ? name !== shown : shown) circuit(wish ? name : ''); open = name; for (const e of $$('[data-panel]')) e.toggleAttribute('data-open', e.dataset.panel === name); for (const e of $$('[data-block]')) e.setAttribute('aria-expanded', String(e.dataset.block === name)); }

        const turnTo = view => { const g = CIRCUITS.blockOf(view); if (g === shown) sheet.turn(view); else { parts.view = view; show(g); } };
        /* A ready sound sets everything at once, and nothing starts by itself. A question that still waits ends. The knobs that matter most open, and an open circuit makes way for theirs. The tapped button stays on the screen, so that one can try the next sound. */
        function ready(button, { view, set: values }) { ended = ''; sheet.calm(); change(values); turnTo(view); if (shown) CIRCUITS.bring(button, $('.sd-sheet')); }
        /* Opens a circuit from another place of the page. The head of its block comes to the upper edge, as after a tap on Circuit. */
        function lead(view) {
            wish = true; turnTo(view);
            const see = $(`[data-circuit-of="${CIRCUITS.blockOf(view)}"]`), top = see.closest('.sd-head').querySelector('.sd-mark'); see.focus({ preventScroll: true }); top.scrollIntoView({ block: 'nearest', behavior: 'instant' }); CIRCUITS.bring(top, $('.sd-sheet'));
        }

        function begin() {
            if (!Device) return null;
            if (!device) { device = new Device(); if (device.addEventListener) device.addEventListener('statechange', () => { if (device.state === 'interrupted') stop(); }); } clearTimeout(tell); if (device.state !== 'running') device.resume(); if (now) return now;
            if (playing) playing.stop(); if (root.AudioLab && root.AudioLab.stop) root.AudioLab.stop();
            const end = guard(device, Number(volume.value)), made = parts.build(device, end), taps = made.taps.map(node => { const a = device.createAnalyser(); a.fftSize = FFT; node.connect(a); return [a, new Float32Array(FFT)]; });
            end.out.connect(device.destination); if (hear) hear(end.out); touched = performance.now(); ticks = 0; now = { end, made }; playing = me; ended = ''; say(); $('[data-do="stop"]').disabled = false;
            timer = setInterval(tick, 25); const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; let last = -1000;
            const draw = t => { if (!now || now.made !== made) return; requestAnimationFrame(draw); if (calm && t - last < 250) return; last = t; for (const [a, x] of taps) a.getFloatTimeDomainData(x); view.draw(parts.pickTraces(taps.map(v => v[1])), device.sampleRate, 'live'); made.frame(device.currentTime); };
            requestAnimationFrame(draw); return now;
        }
        function tick() {
            if (performance.now() - touched > SECONDS * 1000) return me.stop('The sound ended after 60 seconds without a touch.');
            if (ticks++ % 8 === 0 && (!box.isConnected || !box.getClientRects().length)) return me.stop();
            now.made.tick(device.currentTime + AHEAD);
        }
        const hear = probing ? probe(box) : null, me = {
            box, set, $, $$, change, show, begin, running: () => now, device: () => device, get open() { return open; },
            stop(why = '') {
                if (!now) return; const { end, made } = now, t = device.currentTime; clearInterval(timer); now = null; playing = null;
                end.close(); made.stop(t + 0.15); setTimeout(() => end.out.disconnect(), 200); tell = setTimeout(() => { if (!playing) device.suspend(); }, 3000);
                ended = why; say(); $('[data-do="stop"]').disabled = true; $('[data-do="play"]').setAttribute('aria-pressed', 'false'); parts.stopped(); still();
            }
        };
        box.addEventListener('input', e => {
            const name = e.target.id.slice(id.length + 1); touched = performance.now();
            if (name === 'volume') { if (now) now.end.volume(Number(volume.value)); paint(); }
            else if (knobs[name]) { const [g, k] = knobs[name]; if (shown && g !== shown && drawn(g)) show(g); sheet.knob(name); change({ [name]: k.value(Number(e.target.value)), ...(g in set ? { [g]: true } : {}), ...(parts.also ? parts.also(name) : {}) }); }
            else parts.input(name, Number(e.target.value));
        });
        box.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !box.contains(b)) return; const d = b.dataset;
            if (d.do === 'play') { b.focus({ preventScroll: true }); begin(); parts.play();      /* Safari gives a tapped button no focus, and without it the letters A to L are not heard here. */
                b.setAttribute('aria-pressed', 'true'); }
            else if (d.do === 'stop') me.stop();
            else if (d.preset) ready(b, parts.ready[d.preset]);
            else if (d.pick) { const v = d.value === 'true' ? true : d.value === 'false' ? false : d.value; change({ [d.pick]: v, ...(d.pick === 'target' ? { lfo: true } : b.closest('.sd-circuit') && shown in set ? { [shown]: true } : {}) }); if (b.closest('.sd-circuit')) sheet.note(); }
            else if (d.switch) { change({ [d.switch]: !set[d.switch] }); if (groups[d.switch]) show(d.switch); }
            else if (d.block) show(d.block);
            else if (d.circuitOf) { wish = shown !== d.circuitOf; show(d.circuitOf); if (wish) CIRCUITS.bring(b.closest('.sd-head').querySelector('.sd-mark'), $('.sd-sheet')); }
        });
        /* An iPhone lets a sound begin only when the finger leaves the screen, so the device is woken a second time there. */
        for (const kind of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) box.addEventListener(kind, () => { touched = performance.now(); if (now && device.state !== 'running') device.resume(); });
        for (const name in knobs) $(`#${id}-${name}`).addEventListener('focus', () => { if (shown && knobs[name][0] === shown) { sheet.knob(name); sheet.paint(); } });
        for (const name in knobs) { const input = $(`#${id}-${name}`), reach = input.dataset.reach = clamp(knobs[name][1].steps * 12, 100, 170); drag(input.parentNode, input, (m, from) => from.p + (from.y - m.clientY + m.clientX - from.x) * Number(input.max) / reach); }
        const measure = () => { const w = Math.floor(box.clientWidth); if (!w) return; const wide = w >= WIDE; box.toggleAttribute('data-wide', wide); view.frame(Math.floor($('.sd-screen').clientWidth), wide ? 136 : 96); parts.layout(w, wide); sheet.fit(); still(); };
        if (!Device) $('[data-do="play"]').disabled = volume.disabled = true;
        me.ready = () => {
            paint(); show(parts.first); measure();
            if (typeof ResizeObserver === 'function') { let last = 0; new ResizeObserver(() => { const w = box.clientWidth; if (w !== last) { last = w; measure(); } }).observe(box); }
            if (typeof IntersectionObserver === 'function') new IntersectionObserver(all => { if (all.some(a => a.isIntersecting)) { seen = true; still(); } }).observe(box); else { seen = true; still(); }
        };
        return me;
    }
    const toggle = (name, called) => `<button type="button" class="sd-switch" data-switch="${name}" data-words="On|Off" aria-label="${called} on or off"></button>`;
    /* sd-mark stands so far above the head that the row with Stop, which stays on the screen of a phone, does not cover the head after a tap on Circuit. */
    const slot = (id, group, name, extra) => `<div class="sd-panel" data-panel="${name}" data-group="${name}"><div class="sd-head"><i class="sd-mark" aria-hidden="true"></i><b>${group.name}</b><span class="sd-says">${group.says}</span>${group.pick ? choice(group.pick.of, group.pick.label, group.pick.from) : ''}${drawn(name) ? `<button type="button" class="sd-switch sd-see" data-circuit-of="${name}" aria-label="Circuit of the ${group.name.toLowerCase()}" aria-pressed="false">Circuit</button>` : ''}${extra}</div><div class="sd-knobs">${Object.entries(group.knobs).map(([k, def]) => knobHTML(id, k, def)).join('')}</div></div>`;
    const only = (all, names) => names ? Object.fromEntries(names.map(n => [n, all[n]])) : all;

    // ---------- The synthesizer on the page ----------
    /* The keys of a computer: the row from A for the white keys and the row above it for the black ones. */
    const LETTERS = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP'], black = key => [1, 3, 6, 8, 10].includes(key % 12);
    /* A knob or a button that does nothing without a block that the lesson leaves out is not there: the way of the envelope to the filter, and the filter as the target of the slow wave. */
    function useful(groups) {
        const out = { ...groups }; if (out.filter && !out.envelope) { const { sweep, ...knobs } = out.filter.knobs; out.filter = { ...out.filter, knobs }; }
        if (out.lfo && !out.filter) out.lfo = { ...out.lfo, pick: { ...out.lfo.pick, from: out.lfo.pick.from.filter(([v]) => v !== 'filter') } }; return out;
    }
    /* options: blocks: the blocks that a lesson shows, of oscillator, filter, envelope and lfo. The others are out.
       start: settings that differ from the usual ones. open: the block whose knobs show first, or 'amplifier' for the second circuit of the envelope. */
    function synth(host, { blocks, start = {}, open, circuit } = {}) {
        const groups = useful(only(SYNTH, blocks)), away = Object.fromEntries(Object.keys(SYNTH).filter(g => !groups[g] && g !== 'oscillator').map(g => [g, false])), set = { ...START.synth, ...start, ...away }; set.notes = [...set.notes]; if (groups.lfo && !groups.filter && set.target === 'filter') set.target = 'pitch';
        for (const g in groups) for (const k in groups[g].knobs) set[k] = groups[g].knobs[k].value(position(groups[g].knobs[k], set[k]));
        /* The amplifier is the second drawing of the envelope. */
        const holder = open && drawn(open) && CIRCUITS.CIRCUITS[open].of, names = Object.keys(groups), id = host, down = []; let tune = false, me = null;
        const tile = g => `<button type="button" class="sd-tile" data-block="${g}" data-group="${g}" aria-expanded="false">${picture(g)}<span>${groups[g].name}</span></button>`;
        const signal = names.filter(g => g !== 'lfo'), wire = '<svg class="sd-wire" viewBox="0 0 16 12" aria-hidden="true"><path d="M0 6H9"/><path class="sd-tip" d="M8 2L15 6L8 10Z"/></svg>', speaker = '<svg class="sd-out" viewBox="0 0 40 24" role="img" aria-label="to the loudspeaker"><path d="M0 12H12"/><path class="sd-tip" d="M11 8L18 12L11 16Z"/><path class="sd-horn" d="M21 8.5H25L31 3.5V20.5L25 15.5H21Z"/><path d="M34 8Q37 12 34 16"/></svg>';
        const html = `<div class="sd-chain"><div class="sd-tiles">${signal.map(tile).join(wire)}${speaker}${groups.lfo ? tile('lfo') : ''}</div><div class="sd-links"></div></div><div class="sd-panels">${names.map(g => slot(id, groups[g], g, g === 'oscillator' ? '' : toggle(g, groups[g].name))).join('')}</div>` +
            `<!--circuit--><div class="sd-steps" role="group" aria-label="Notes of the tune">${set.notes.map((n, i) => `<div class="sd-step" data-step="${i}"><div><i></i></div><input type="range" id="${id}-step-${i}" min="0" max="11" step="1" value="${n}" aria-label="Note ${i + 1}"><span></span></div>`).join('')}</div><div class="sd-keys" role="group" aria-label="Keyboard"></div>`;

        /* The picture shows the wave as it is before even() lowers it. After it, the wave of the oscillator alone would fill only a quarter of the height. */
        const tall = x => { const by = even(set); return by === 1 ? x : x.map(v => v / by); };
        const voiceOf = () => me.running() && me.running().made.voice;
        /* A key that goes down plays its note, or moves the whole tune while the tune plays. The last key wins, and the one before it comes back when it goes up. */
        function light() { const lit = tune ? [set.root] : down.slice(-1).map(d => d.key); me.$$('[data-key]').forEach(k => k.toggleAttribute('data-down', lit.includes(Number(k.dataset.key)))); }
        /* A note without the tune. The tune starts from the key that was played last, so the key goes into the settings. change() shows it at once in the columns, on the keyboard and in the open circuit. */
        function note(key) { me.change({ root: key }); voiceOf().press(hertzOf(key), me.device().currentTime); }
        function press(by, key) {
            const at = down.findIndex(d => d.by === by); if (at >= 0) { if (down[at].key === key) return; down.splice(at, 1); }
            down.push({ by, key }); if (!me.begin()) return light();
            if (tune) me.change({ root: key }); else note(key); light();
        }
        function release(by) {
            const at = down.findIndex(d => d.by === by); if (at < 0) return; const [gone] = down.splice(at, 1), v = voiceOf(), dev = me.device(); light(); if (!v || tune) return;
            /* The first tap on an iPhone: the device wakes up only now, so the note is played a moment late. */
            if (dev.state !== 'running') { dev.resume().then(() => { if (voiceOf() === v && !tune && !down.length) { v.press(hertzOf(gone.key), dev.currentTime + 0.01); v.release(dev.currentTime + 0.3); } }); return; }
            if (down.length) note(down[down.length - 1].key); else v.release(dev.currentTime);
        }
        const releaseAll = () => { for (const d of [...down]) release(d.by); };

        me = desk(host, {
            kind: 'sd-synth', title: 'Synthesizer', circuit, ready: sounds('synth', groups), back: 'Keys', closes: 'Keys in place of the circuit', groups, set, html, first: holder || open || names[Math.min(1, names.length - 1)], view: holder ? open : '', traces: ['heard'], pickTraces: waves => waves.map(tall), slides: slide(id + '-tempo', 'Tempo', 0, TEMPO.steps),
            hint: 'Drag a knob up or down. Tap Circuit to see the parts behind the knobs. Then it reads Keys and brings back the keyboard and the tune. Its eight columns are notes, and a column at the bottom is a rest. While the tune plays, a key moves it up or down. On a computer, the letters A to L play notes.' + (groups.lfo || groups.envelope && groups.filter ? ' A dashed arrow points from a block to what it moves.' : ''),
            also: name => name === 'width' ? { wave: 'square' } : name === 'sweep' && groups.envelope ? { envelope: true } : {},
            build(ctx, end) { const v = voice(ctx, set), steps = sequence(v, () => set); v.out.connect(end.input); let last = -1; return { voice: v, steps, set: v.set, stop: v.stop, taps: [end.tap], tick: until => { if (tune) steps.plan(until); }, frame(t) { const s = tune && steps.at(t), i = s ? s[1] : -1; if (i !== last) { last = i; me.$$('.sd-step').forEach((e, k) => e.toggleAttribute('data-now', k === i)); } } }; },
            rest: draw => draw([tall(still(set, FFT + 1600, 48000))], 48000),
            play() { const r = me.running(); if (!r) return; down.length = 0; tune = true; r.made.steps.begin(me.device().currentTime + 0.05); light(); },
            stopped() { tune = false; down.length = 0; light(); me.$$('.sd-step').forEach(e => e.removeAttribute('data-now')); },
            input(name, value) { if (name === 'tempo') me.change({ tempo: TEMPO.value(value) }); else if (/^step-/.test(name)) { set.notes[Number(name.slice(5))] = value; me.change({}); } },
            paint() {
                const tempo = me.$(`#${id}-tempo`); tempo.value = position(TEMPO, set.tempo); tempo.setAttribute('aria-valuetext', TEMPO.show(set.tempo)); tempo.parentNode.querySelector('output').textContent = TEMPO.show(set.tempo);
                me.$$('.sd-step').forEach((e, i) => { const n = set.notes[i], text = n ? nameOf(set.root + SCALE[n]) : 'rest'; e.querySelector('i').style.height = (n / 11 * 100).toFixed(1) + '%'; e.querySelector('span').textContent = text; e.querySelector('input').setAttribute('aria-valuetext', text); }); links(); light();
            },
            layout(width, wide) { keyboard(wide); links(); }
        });
        if (!me) return { stop, set() {}, settings: set };
        /* The dashed lines below the blocks: the envelope moves the cutoff, and the slow wave moves its target. */
        function links() {
            const host = me.$('.sd-links'), frame = host.getBoundingClientRect(), of = (g, off) => { const e = me.$(`.sd-tile[data-block="${g}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return r.left - frame.left + r.width / 2 + off; }, lines = [];
            const add = (from, to, deep) => { if (from !== null && to !== null) lines.push(`<path d="M${from} 0V${deep}H${to}V7"/><path class="sd-tip" d="M${to - 4} 8L${to} 1L${to + 4} 8Z"/>`); };
            if (groups.envelope && groups.filter && set.envelope && set.filter && set.sweep) add(of('envelope', -9), of('filter', 9), 11);
            if (groups.lfo && set.lfo && set.depth) { const to = { pitch: 'oscillator', filter: 'filter', loudness: 'envelope' }[set.target]; add(of('lfo', 0), of(to, to === 'envelope' ? 9 : to === 'filter' ? -9 : 0), 17); }
            host.innerHTML = `<svg width="100%" height="20" aria-hidden="true">${lines.join('')}</svg>`;
        }
        /* One row of two octaves, or on a phone two rows of one octave each. The upper row is the higher one. The C between them is on both. */
        function keyboard(wide) {
            const row = (from, to) => { const white = []; for (let k = from; k <= to; k++) if (!black(k)) white.push(k); const w = 100 / white.length; let out = '';
                for (let k = from; k <= to; k++) { const b = black(k), i = white.filter(v => v < k).length, letter = LETTERS[k]; out += `<div role="button" class="${b ? 'sd-black' : 'sd-white'}" data-key="${k}" tabindex="${k === set.root && (wide || from === 0 || k > 12) ? 0 : -1}" aria-label="${nameOf(k)}" style="left:${(b ? i * w - 0.31 * w : i * w).toFixed(3)}%;width:${(b ? 0.62 * w : w).toFixed(3)}%">${b ? '' : `<span>${wide && letter ? letter.slice(3) : k % 12 ? '' : nameOf(k)}</span>`}</div>`; } return `<div class="sd-row">${out}</div>`; };
            const area = me.$('.sd-keys'); if (area.dataset.wide === String(wide)) return; area.dataset.wide = String(wide); area.innerHTML = wide ? row(0, 24) : row(12, 24) + row(0, 12); if (!area.querySelector('[tabindex="0"]')) area.querySelector('.sd-row:last-child [data-key="0"]').tabIndex = 0; light();
        }
        const area = me.$('.sd-keys'), under = e => { const k = document.elementFromPoint(e.clientX, e.clientY), key = k && k.closest && k.closest('[data-key]'); return key && area.contains(key) ? Number(key.dataset.key) : null; };
        area.addEventListener('pointerdown', e => { if (e.button) return; const key = under(e); if (key === null) return; e.preventDefault(); area.setPointerCapture(e.pointerId); const el = e.target.closest('[data-key]'); if (el) focusKey(el); press(e.pointerId, key); });
        area.addEventListener('pointermove', e => { if (!down.some(d => d.by === e.pointerId)) return; const key = under(e); if (key !== null) press(e.pointerId, key); });
        for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(kind, e => release(e.pointerId));
        /* A screen reader taps without a pointer. */
        area.addEventListener('click', e => { const k = e.target.closest('[data-key]'); if (k && e.detail === 0) { press('tap', Number(k.dataset.key)); setTimeout(() => release('tap'), 300); } });
        function focusKey(el) { me.$$('[data-key][tabindex="0"]').forEach(k => { k.tabIndex = -1; }); el.tabIndex = 0; el.focus({ preventScroll: true }); }
        me.box.addEventListener('keydown', e => {
            if (e.ctrlKey || e.metaKey || e.altKey) return; const letter = LETTERS.indexOf(e.code), k = e.target.closest('[data-key]');
            if (letter >= 0) { if (!e.repeat) press(e.code, letter); e.preventDefault(); e.stopPropagation(); }
            else if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) press(e.code, Number(k.dataset.key)); }
            else if (k && /^Arrow/.test(e.key)) { e.preventDefault(); const all = me.$$('[data-key]').sort((a, b) => a.dataset.key - b.dataset.key), next = all[all.indexOf(k) + (/Right|Up/.test(e.key) ? 1 : -1)]; if (next) focusKey(next); }
        });
        me.box.addEventListener('keyup', e => release(e.code)); me.box.addEventListener('focusout', e => { if (!me.box.contains(e.relatedTarget)) releaseAll(); }); if (root.addEventListener) root.addEventListener('blur', releaseAll);
        me.$$('.sd-step').forEach(e => drag(e, e.querySelector('input'), (m, from) => (from.box.bottom - 20 - m.clientY) / (from.box.height - 21) * 11 + 0.4));
        me.ready(); return mount(host, 'synth', groups, me, set);
    }

    // ---------- The pedal board on the page ----------
    /* options: pedals: the pedals that a lesson shows, in the order of the signal. start: settings that differ from the usual ones. open: the pedal whose knobs show first. */
    function pedals(host, { pedals: list, start = {}, open, circuit } = {}) {
        const groups = only(PEDALS, list), away = Object.fromEntries(Object.keys(PEDALS).filter(p => !groups[p]).map(p => [p, false])), set = { drums: true, compare: false, ...START.pedals, ...start, ...away }, names = Object.keys(groups), id = host; let me = null, asked = 0, loud = 1, last = null;
        for (const g in groups) for (const k in groups[g].knobs) set[k] = groups[g].knobs[k].value(position(groups[g].knobs[k], set[k]));
        const html = `<div class="sd-compare">${choice('compare', 'Compare', [['false', 'With pedals'], ['true', 'Guitar alone']])}<button type="button" class="sd-switch" data-switch="drums" data-words="Drums: on|Drums: off"></button></div>` +
            `<div class="sd-board">${names.map(p => `<div class="sd-pedal" data-group="${p}"><button type="button" class="sd-open" data-block="${p}" aria-expanded="false">${picture(p)}<span>${groups[p].name}</span></button><button type="button" class="sd-foot" data-switch="${p}" aria-label="${groups[p].name} on or off"><i class="sd-lamp"></i><i class="sd-button"></i></button></div>`).join('')}</div><div class="sd-panels">${names.map(p => slot(id, groups[p], p, toggle(p, groups[p].name))).join('')}</div><!--circuit-->`;
        me = desk(host, {
            kind: 'sd-pedals', title: 'Pedal board', circuit, ready: sounds('pedals', groups), back: 'Close', closes: 'Close the circuit', groups, set, html, first: open || names.find(p => set[p]) || names[0], traces: ['guitar', 'heard'], pickTraces: ([before, after]) => set.compare ? [null, before] : [before, after],
            hint: 'The round switch turns a pedal on or off. A tap on its name shows its knobs, and the button Circuit shows the parts behind them. The guitar goes through the pedals in reading order. The bright line is what you hear, and the gray one is the guitar without pedals. With pedals and Guitar alone are equally loud, so you compare only the tone.',
            build(ctx, end) { const b = board(ctx, set, phrase()); b.match(loud); b.out.connect(end.input); let on = false; return { board: b, set: b.set, stop: b.stop, taps: [b.before, b.after], tick() { if (!on) { on = true; b.begin(ctx.currentTime + 0.03); } }, frame() {} }; },
            /* One round of the phrase is calculated for the drawing and for the loudness. The factor also goes to the board that plays. */
            rest(draw, live) {
                if (!(root.OfflineAudioContext || root.webkitOfflineAudioContext)) return; const mine = ++asked, key = JSON.stringify({ ...set, compare: 0, drums: 0 });
                const use = r => { loud = r.match; const made = live(); if (made) made.board.match(loud); const from = Math.round(4.9 * r.rate), cut = x => x.subarray(from, from + FFT + 1600), after = cut(r.after).map(v => v * r.match); draw(set.compare ? [null, cut(r.before)] : [cut(r.before), after], r.rate); };
                if (last && last.key === key) return use(last.found); survey(set).then(found => { last = { key, found }; if (mine === asked) use(found); }, e => console.error(e));
            },
            play() { me.begin(); }, stopped() {}, input() {}, paint() {},
            /* On a wide screen the knobs sit on their pedals. On a phone only one pedal shows them, below the board. */
            layout(width, wide) { for (const p of names) { const knobs = me.$(`.sd-panel[data-panel="${p}"] .sd-knobs, .sd-pedal[data-group="${p}"] .sd-knobs`); if (wide) me.$(`.sd-pedal[data-group="${p}"] .sd-foot`).before(knobs); else me.$(`.sd-panel[data-panel="${p}"]`).append(knobs); } }
        });
        if (!me) return { stop, set() {}, settings: set };
        /* The time of a round is measured here, before anybody taps Play. The first picture can come later, because it waits until the board is on the screen. */
        rounds(); me.ready(); return mount(host, 'pedals', groups, me, set);
    }

    if (root.addEventListener) { root.addEventListener('hashchange', stop); root.addEventListener('pagehide', stop); root.addEventListener('pageshow', e => { if (e.persisted) stop(); }); }
    if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', () => { if (root.document.hidden) stop(); });

    const engine = { BUILD, mover, real, start: START, SYNTH, PEDAL: PEDALS, PEDALS: Object.keys(PEDALS), READY, sounds, KEYS, SCALE, LEVELS, DRY, GLIDE, advice, hertz: hertzOf, position, ceiling, envelope, pairs, ladder, voice, guard, sequence, pluck, kick, phrase, board, survey, still, rounds, mounted, pitchOf, even };
    const api = { synth, pedals, stop, engine };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.SynthLab = api;
})(typeof window !== 'undefined' ? window : globalThis);
