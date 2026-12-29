/**
 * THE OSCILLOSCOPE IN A LESSON
 *
 * A lesson calls ScopeBench.mount(element) and gets the front panel of the
 * oscilloscope lab (assets/scope-panel.js) with six test signals, a probe with
 * its 1X and 10X switch, and tasks that the page checks.
 *
 * The signals are calculated. An edge passes through the generator, the probe
 * and the channel, and each of them is a first-order low pass. The numbers of
 * these stages are chosen for the lesson and stand in its text:
 *   generator  an edge takes 10 ns from 10% to 90%
 *   probe      6 MHz with the switch at 1X. At 10X it is left out
 *   channel    100 MHz, or 20 MHz with the bandwidth limit
 */
(function (root) {
    'use strict';

    const P = root.ScopePanel;
    const FULL = 100e6, LIMIT = 20e6, SLOW = 6e6, EDGE = 10e-9;
    const KINDS = [
        { id: 'sine', name: 'Sine wave', word: 'sine wave' }, { id: 'square', name: 'Square wave', word: 'square wave' }, { id: 'pulse', name: 'Short pulse', word: 'pulses, high for a tenth of the time' },
        { id: 'ringing', name: 'Ringing edge', word: 'square wave with ringing' }, { id: 'noisy', name: 'Sine with noise', word: 'sine wave with simulated noise' }, { id: 'burst', name: 'Burst', word: 'bursts of five cycles, then a pause of five' }
    ];
    const FREQS = [1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7], PEAKS = [.1, .2, .5, 1, 2, 5];
    const SECONDS = [2e-8, 4e-8, 1e-7, 2e-7, 4e-7, 1e-6, 2e-6, 4e-6, 1e-5, 2e-5, 4e-5, 1e-4, 2e-4, 4e-4, 1e-3, 2e-3, 4e-3, 1e-2], VOLTS = [.01, .02, .05, .1, .2, .5, 1, 2, 5, 10];
    // The settings after Default Setup, and those of the signal and the probe.
    const SETUP = { on: 1, sel: 0, tsrc: 0, time: SECONDS.indexOf(4e-4), v0: VOLTS.indexOf(.5), v1: 5, v2: 5, v3: 5, cpl: 0, att: 0, bwl: 0, hold: 0 };
    const SIGNAL = { sig: 0, hz: 0, pp: PEAKS.indexOf(2), off: 0, tip: 0 };
    const fresh = (over = {}) => ({ ...P.setup(0), kind: 0, rf: 0, view: 1, ...SETUP, ...SIGNAL, ...over });

    // ------------------------------------------------------------ the signals
    const pole = hz => 1 / (2 * Math.PI * hz);
    const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const div = (a, b) => { const n = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / n, (a[1] * b[0] - a[0] * b[1]) / n]; };
    const exp = (p, t) => { const m = Math.exp(p[0] * t); return [m * Math.cos(p[1] * t), m * Math.sin(p[1] * t)]; };
    /** A square wave from 0 to 1 that is high for the first D of each T seconds, after all stages. Each pole adds one exponential to every edge, and the sum over all earlier edges is a geometric series. */
    function edges(poles, T, D) {
        const top = poles.reduce((all, p) => mul(all, [-p[0], -p[1]]), [1, 0]);
        const modes = poles.map((p, k) => ({ p, r: div(div(top, poles.reduce((all, o, j) => j === k ? all : mul(all, [p[0] - o[0], p[1] - o[1]]), p)), (e => [1 - e[0], -e[1]])(exp(p, T))) }));
        return t => {
            t -= Math.floor(t / T) * T;
            const since = t >= D ? t - D : t - D + T;
            return modes.reduce((v, { p, r }) => { const a = exp(p, t), b = exp(p, since); return v + mul(r, [a[0] - b[0], a[1] - b[1]])[0]; }, t < D ? 1 : 0);
        };
    }
    /** Crossings, extremes and the rising edge of a wave, from its value v(t) at the times of grid. */
    function shape(v, grid, T, rms, settled) {
        const at = grid.map(v), high = Math.max(...at), low = Math.min(...at);
        const cross = (level, fall) => {
            const found = [];
            for (let i = 0; i < grid.length; i++) {
                const a = at[i], b = i + 1 < grid.length ? at[i + 1] : at[0], up = a < level && b >= level;
                if (!(up ? fall !== 1 : a > level && b <= level && fall !== 0)) continue;
                let lo = grid[i], hi = i + 1 < grid.length ? grid[i + 1] : T;
                for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if ((v(m) < level) === up) lo = m; else hi = m; }
                found.push(hi >= T ? 0 : hi);
            }
            return found.sort((x, y) => x - y);
        };
        const [base, top] = settled || [low, high], t10 = cross(base + .1 * (top - base), 0)[0], t90 = cross(base + .9 * (top - base), 0).map(t => t < t10 ? t + T : t).sort((x, y) => x - y)[0];
        return { at: angle => v(angle * T / (2 * Math.PI)), low, high, rms, cross, edge: [t10, t90], marks: [grid[at.indexOf(high)], grid[at.indexOf(low)]] };
    }
    const cache = new Map();
    /** Everything the panel has to know about the signal for the settings s. */
    function live(s) {
        const known = ['sig', 'hz', 'pp', 'off', 'tip', 'att', 'cpl', 'bwl'].map(k => s[k]).join();
        if (cache.has(known)) return cache.get(known);
        const kind = KINDS[s.sig].id, f = FREQS[s.hz], pp = PEAKS[s.pp], tip = s.tip === 1, bw = s.bwl ? LIMIT : FULL, stages = (tip ? [pole(SLOW)] : []).concat(pole(bw));
        const scale = (s.att ? .1 : 1), gain = (tip ? 10 : 1) * scale, average = s.off + (kind === 'pulse' ? pp * (.1 - .5) : 0), zero = s.off - (s.cpl ? average : 0);
        const burst = kind === 'burst', T = (burst ? 10 : 1) / f, w = 2 * Math.PI * f;
        let one;
        if (kind === 'square' || kind === 'pulse' || kind === 'ringing') {
            const ring = 2 * Math.PI * 40e6, poles = kind === 'ringing' ? [[-.2 * ring, ring * Math.sqrt(.96)], [-.2 * ring, -ring * Math.sqrt(.96)]] : [[-Math.log(9) / EDGE, 0]];
            const D = T * (kind === 'pulse' ? .1 : .5), u = edges(poles.concat(stages.map(t => [-1 / t, 0])), T, D), offsets = new Set([0]);
            for (let k = 0; k < 500; k++) { offsets.add(6e-7 * k / 500); offsets.add(1e-11 * Math.pow(T / 1e-11, k / 500)); }
            const grid = [...new Set([...offsets].flatMap(t => [t < D ? t : -1, D + t < T ? D + t : -1]))].filter(t => t >= 0).sort((a, b) => a - b);
            one = shape(t => gain * (zero + pp * (u(t) - .5)), grid, T, 0, kind === 'ringing' && T > 1e-6 ? [gain * (zero - pp / 2), gain * (zero + pp / 2)] : null);
        } else {
            const size = stages.reduce((all, t) => all / Math.hypot(1, w * t), pp / 2), late = stages.reduce((all, t) => all + Math.atan(w * t), 0) / w;
            const grid = Array.from({ length: burst ? 2000 : 400 }, (_, k) => T * k / (burst ? 2000 : 400));
            const wave = t => { t -= late; t -= Math.floor(t / T) * T; return burst && t >= 5 / f ? 0 : size * Math.sin(w * t); };
            one = shape(t => gain * (zero + wave(t)), grid, T, kind === 'noisy' ? gain * .035 * Math.sqrt((tip ? SLOW : bw) / FULL) : 0);
        }
        const found = {
            a: [1, 1, 0, 0], phase: [0, 0, 0, 0], f: 1 / T, carrier: f, shape: [one, null, null, null], marks: kind === 'ringing' || kind === 'pulse' ? one.marks : [], name: KINDS[s.sig].word,
            volts: VOLTS.map(v => Number((v * scale).toPrecision(4))), seconds: SECONDS, step: .2 * scale, notches: 40, holds: [0, 6 / f, 15 / f, 45 / f], setup: SETUP
        };
        if (cache.size > 200) cache.clear();
        cache.set(known, found);
        return found;
    }

    // -------------------------------------------------------------- the tasks
    const steady = run => run.state === 'run' && run.held && run.held.good && run.held.theta.length === 1;
    const at = t => SECONDS.indexOf(t), per = v => VOLTS.indexOf(v), kindOf = id => KINDS.findIndex(k => k.id === id);
    // The rise time is on the screen. A 1X probe or the 20 MHz limit makes it longer than the answer of the task says.
    const timed = (s, run, shot) => KINDS[s.sig].id === 'square' && run.meas.some(m => m.i === 0 && m.type === 'rise') && /^[\d.]+ ns$/.test(P.measured('rise', 0, s, run, shot.clipped));
    const slowed = (s, run, now, shot) => timed(s, run, shot) && (s.tip ? 'The probe slows this edge down. Set the switch on the probe to 10X.' : s.bwl && 'The 20 MHz limit slows this edge down. Set Bandwidth to Full in the Ch 1 box.');
    const tall = (s, run, now, shot) => s.on % 2 === 1 && Boolean(run.held) && !shot.clipped.length && (now.shape[0].high - now.shape[0].low) / P.perDiv(s, now, 0) > 3.9;
    // Holdoff works only if it is longer than the sweep.
    const holds = (s, now) => now.holds[s.hold] > 10 * P.sweep(s, now);
    // done tells if a task is solved. almost answers when the picture looks right and is not.
    const TASKS = [
        {
            id: 'edge', name: 'Time an edge', start: { sig: kindOf('square') },
            text: 'How long does the rising edge of this square wave take? Press Measure on the screen, open Time Measurements, pick Rise Time and press Add. The first answer is only an upper limit. Turn the Scale knob under HORIZONTAL to the right until the reading no longer says “under”.',
            done: (s, run, now, shot) => timed(s, run, shot) && !s.tip && !s.bwl, almost: slowed,
            why: 'The reading settles near 11 ns. The edge takes 10 ns, and the channel adds a little. With a slow sweep, the 2,000 samples lie too far apart to time it.'
        },
        {
            id: 'average', name: 'Find a small ripple', start: { sig: 0, pp: PEAKS.indexOf(.1), off: 3, v0: per(1), hz: FREQS.indexOf(1e5), time: at(4e-6), level: 15 },
            text: 'A 3 V supply carries a ripple of 100 mV. It looks like a flat line. Press the Ch 1 box below the trace and set Coupling to AC. Then click Push at the Level knob, so that the trigger finds the wave again. Turn the Scale knob under VERTICAL to the right until the ripple is at least two divisions tall.',
            done: (s, run, now, shot) => s.cpl === 1 && Boolean(steady(run)) && !shot.clipped.length && (now.shape[0].high - now.shape[0].low) / P.perDiv(s, now, 0) > 1.9,
            why: 'AC coupling took the 3 V away. With DC coupling, 50 mV per division would put the trace 60 divisions above the 0 V mark.'
        },
        {
            id: 'burst', name: 'Hold a burst still', start: { sig: kindOf('burst'), time: at(1e-3) },
            text: 'Five cycles, then a pause. The Trig’d lamp is lit, but the waves overlap. The flat line through the wave is the pause in another sweep. Press the Trigger box below the trace. Holdoff is the time after a trigger in which the scope ignores every crossing of the level. Find a Holdoff that puts all sweeps on top of each other.',
            done: (s, run, now) => Boolean(steady(run)) && holds(s, now),
            almost: (s, run, now) => steady(run) && !holds(s, now) && 'The picture holds still only by luck. The scope is busy with each sweep until the last crossing of the burst has passed. Set 1 ms per division again and use Holdoff.',
            why: 'Holdoff now ends in the pause between two bursts. So the next trigger always comes at the same cycle of a burst, and the sweeps lie on top of each other.'
        },
        {
            id: 'ring', name: 'How fast does it ring', start: { sig: kindOf('ringing') },
            text: 'This square wave rings after each edge. Can the 6 inch ground lead of the probe cause that? Turn the Scale knob under HORIZONTAL to the right until you see each swing. Press Cursors and use knobs A and B to put the two lines on neighboring peaks. Push a knob for fine steps. 1/\u2060Δt is the frequency of the ringing.',
            done: (s, run, now) => s.cur % 2 === 1 && Boolean(steady(run)) && ['a', 'b'].every(id => P.cursorAt(s, now, id, false) > 0) && Math.abs(1 / Math.abs(P.cursorAt(s, now, 'b', false) - P.cursorAt(s, now, 'a', false)) / 39.2e6 - 1) < .1,
            almost: (s, run, now) => s.cur % 2 === 1 && P.sweep(s, now) > 5e-8 && 'On this scale, the swings are still too narrow to measure. Turn the Scale knob under HORIZONTAL further to the right.',
            why: 'The ringing is close to 40 MHz. A ground lead of 6 inches has about 150 nH and rings near 130 MHz with the 10 pF of a 10X probe and its cable. So this lead cannot cause it. The ringing is in the signal.'
        },
        {
            id: 'tenth', name: 'Ten times too small', start: { sig: kindOf('square'), att: 1, v0: per(.5) },
            text: 'The generator gives 2 V from low to high. Below the panel, the switch on the probe is set to 10X, so the probe passes on only a tenth of the voltage. At the start, the wave is four divisions tall at 50 mV per division, so the scope shows 200 mV. Press the Ch 1 box below the trace and find the setting that is wrong.',
            done: s => !s.att && !s.tip,
            almost: (s, run, now, shot) => s.att === s.tip && 'Both settings are 1X now. They agree, but ' + (shot.clipped.length ? 'the wave is far too tall for the screen' : 'a 1X probe slows fast edges down') + '. Set the switch on the probe back to 10X and change Attenuation instead.',
            why: 'With Attenuation at 10X, the channel multiplies by ten what the probe divided by ten, so the scope shows 2 V.'
        },
        {
            id: 'noise', name: 'Quiet the trace', start: { sig: kindOf('noisy') },
            text: 'This 1 kHz sine wave carries noise. The noise reaches far above 20 MHz, the signal does not. Press the Ch 1 box below the trace and limit the bandwidth.',
            done: s => s.bwl === 1 && KINDS[s.sig].id === 'noisy',
            why: 'The fuzzy band is less than half as wide. The limit also slows down fast edges, so switch it off before you time one.'
        }
    ];

    // The same six jobs on both panels. way says where each job is done, first on panel 1, then on panel 2.
    const SIX = [
        {
            id: 'level', name: 'Set the trigger level', start: { level: 10 }, way: ['Level knob under TRIGGER. A push sets the level halfway up the wave.', 'Level knob in the Trigger group. A push sets the level halfway up the wave.'],
            text: 'You see several pale waves at once. The trigger level lies above the wave, so each sweep starts at a different point. The small triangle on the right shows the level. Bring it into the wave.', done: (s, run) => Boolean(steady(run)),
            why: 'The wave now crosses the level in every cycle. Each sweep lines up such a crossing with the T, so the picture holds still.'
        },
        {
            id: 'volts', name: 'Volts per division', start: { v0: per(2) }, way: ['Scale under VERTICAL. Keys 1 to 4 select its channel.', 'Large Vertical knob. Keys 1 to 4 select its channel.'],
            text: 'At first, the wave is only one division tall. Make it at least four divisions tall without cutting it off.',
            why: 'One division now stands for fewer volts, so the wave is taller. Its voltage has not changed. Count the divisions from bottom to top and multiply by the volts per division.',
            done: (s, run, now, shot) => tall(s, run, now, shot) && s.att === s.tip,
            almost: (s, run, now, shot) => tall(s, run, now, shot) && s.att !== s.tip && 'The wave is tall enough, but its numbers are wrong. The switch on the probe and Attenuation in the Ch 1 box have to agree.'
        },
        {
            id: 'time', name: 'Time per division', start: { time: at(1e-2) }, way: ['Scale under HORIZONTAL.', 'Large Horizontal knob.'],
            text: 'A hundred cycles are too many to read. Show two to five of them.', why: 'One division now stands for less time, so fewer cycles fit on the screen. The signal has not changed.', done: (s, run, now) => { const n = 10 * P.sweep(s, now) * now.carrier; return n > 1.99 && n < 5.01; }
        },
        {
            id: 'rise', name: 'Time a rising edge', start: { sig: kindOf('square') }, way: ['Measure on the screen, Source Ch 1, Time Measurements, Rise Time, Add.', 'Measure key, Type Rise Time, Source Ch 1, Add.'],
            text: 'Add the measurement Rise Time. Then turn the Scale knob under HORIZONTAL to the right until the reading no longer says “under”. The whole edge has to stay on the screen.', done: TASKS[0].done, almost: slowed, why: TASKS[0].why
        },
        {
            id: 'lines', name: 'Measure with two lines', start: { time: at(2e-4) }, way: ['Cursors on the screen, then knobs A and B.', 'Markers key, then the right Markers knob. A push changes the line.'],
            text: 'The wave has a frequency of 1 kHz. Put the two time lines one cycle apart, so that their distance is 1 ms.',
            why: 'The distance between the lines is the period. One divided by the period is the frequency, so 1 ms gives 1 kHz.',
            done: (s, run, now) => s.cur % 2 === 1 && Math.abs(Math.abs(P.cursorAt(s, now, 'b', false) - P.cursorAt(s, now, 'a', false)) * now.carrier - 1) < .05
        },
        {
            id: 'save', name: 'Save a picture of the screen', start: {}, way: ['Save key. The first time it opens Save As. Choose Screen Capture there and press Save.', 'Save Screen key.'],
            text: 'Save a picture of the screen.', why: 'The picture keeps the trace together with its scales, so you can still read it later.', done: (s, run) => run.shots > 0
        }
    ];

    // --------------------------------------------------------------- the page
    const hz = f => f >= 1e6 ? f / 1e6 + ' MHz' : f / 1e3 + ' kHz';
    const SLIDERS = [['hz', 'Frequency', 0, FREQS.length - 1, 1, v => hz(FREQS[v])], ['pp', 'Low to high', 0, PEAKS.length - 1, 1, v => P.volts(PEAKS[v])], ['off', 'Offset', -4, 4, .2, v => P.volts(Number(v))]]; // Level moves in steps of 0.2 V, so a push finds the middle at each offset.
    /** Put the instrument into host. start holds settings that differ from the usual ones, tasks the ids of the tasks to offer. */
    // A link such as <a href="#module-10/lesson-01" data-scope-job="burst"> opens the lesson with this task.
    let wanted = '';
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => { const link = e.target.closest?.('a[data-scope-job]'); if (link) wanted = link.dataset.scopeJob; }, true);
    const HINT = 'On a phone, first press one of the buttons above the screen, for example Vertical. Then tap an arrow beside the knob.';
    function mount(host, { start = {}, tasks = TASKS.map(t => t.id), hint = HINT, six } = {}) {
        // The first press of Save asks what to save.
        const ready = () => ({ ...P.fresh(), saveType: '', asType: 'wave' });
        let s = fresh(start), run = ready(), task = null, solved = false;
        const both = new Set();
        const offered = TASKS.filter(t => tasks.includes(t.id));
        host.classList.add('scope-host');
        host.setAttribute('data-clear-navigation', '');
        host.innerHTML = (offered.length ? '<div class="jobs7" role="group" aria-label="Tasks">' + (six ? '<button type="button" data-first7>First scope? Start here</button>' : '') + offered.map((t, i) => '<button type="button" data-job7="' + t.id + '" aria-pressed="false">' + (i + 1) + '. ' + t.name + '</button>').join('') + '</div><p class="job7" hidden></p>' : '')
            + P.front(s, run, live(s), hint)
            + '<div class="source7" role="group" aria-label="Signal and probe"><label>Signal <select data-signal7="sig">' + KINDS.map((k, i) => '<option value="' + i + '">' + k.name + '</option>').join('') + '</select></label>'
            + SLIDERS.map(([k, name, min, max, step]) => '<label>' + name + ' <b data-shows7="' + k + '"></b><input type="range" data-signal7="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + s[k] + '"></label>').join('')
            + '<label>Switch on the probe <select data-signal7="tip"><option value="0">10X</option><option value="1">1X</option></select></label></div>';
        const line = host.querySelector('.job7') || document.createElement('p');
        // The button below the panel leads from one of the six jobs to the next.
        const next = document.createElement('button'); next.type = 'button'; next.className = 'next7'; next.hidden = true; host.querySelector('.says7').after(next);
        const open = () => { const all = SIX.flatMap(j => [0, 1].map(f => ({ job: j, face: f }))), from = all.findIndex(a => a.job === task && a.face === (s.face || 0)); return [...all.slice(from + 1), ...all.slice(0, from)].find(a => !both.has(a.job.id + a.face)); };
        next.addEventListener('click', () => { const to = open(); if (!to) return; begin(to.job, to.face); line.scrollIntoView({ block: 'start' }); });
        const again = () => {
            if (!task.way) return task.why;
            const missing = SIX.flatMap(j => [0, 1].filter(f => !both.has(j.id + f)).map(f => j.id + f)).length;
            return task.why + ' ' + (!missing ? 'All six jobs are done on both panels.' : both.has(task.id + (1 - s.face || 0)) ? 'That is done on both panels.' : 'Now do the same job on panel ' + (s.face ? 1 : 2) + '.');
        };
        const begin = (job, face) => {
            task = job; solved = false; s = fresh({ ...task.start, face, view: 1 }); run = ready();
            for (const el of host.querySelectorAll('[data-job7]')) el.setAttribute('aria-pressed', String(el.dataset.job7 === task.id));
            line.hidden = false; next.hidden = true; shows(); bench.paint();
        };
        const bench = P.drive(host, {
            s: () => s, run: () => run, live: () => live(s),
            painted(shot) {
                // A knob that is turned a little further does not wipe the answer away.
                if (solved && run.last && (!run.msg || P.KNOBS[run.last] && !run.msg.startsWith('Task done'))) run.msg = 'Task done. ' + again() + (run.msg ? ' ' + run.msg : '');
                if (task && !solved) line.textContent = P.words(s, task.text) + (task.way ? ' Where: ' + task.way[s.face || 0] : '');
                if (!task || solved) return;
                if (!task.done(s, run, live(s), shot)) {
                    const near = task.almost && task.almost(s, run, live(s), shot);
                    if (near && !(run.msg || '').includes(near)) run.msg = (run.msg && !run.menu ? run.msg + ' ' : '') + near; // With an open menu, only the next step.
                    return;
                }
                solved = true;
                if (task.way) {
                    both.add(task.id + (s.face || 0)); table();
                    const to = open(); next.hidden = !to; if (to) next.textContent = to.job === task ? 'Same job on panel ' + (to.face + 1) : 'Next job: ' + to.job.name + ', panel ' + (to.face + 1);
                }
                run.msg = 'Task done. ' + again();
                host.querySelector('[data-job7="' + task.id + '"]')?.classList.add('done7');
                line.textContent = 'Done. ' + (task.why || '');
            }
        });
        const shows = () => {
            for (const el of host.querySelectorAll('[data-signal7]')) el.value = s[el.dataset.signal7];
            for (const [k, , , , , say] of SLIDERS) { host.querySelector('[data-shows7="' + k + '"]').textContent = say(s[k]); host.querySelector('input[data-signal7="' + k + '"]').setAttribute('aria-valuetext', say(s[k])); }
        };
        host.addEventListener('input', e => {
            const k = e.target.dataset.signal7; if (!k) return;
            s[k] = Number(e.target.value); run.msg = run.last = ''; shows(); bench.paint();
        });
        host.addEventListener('click', e => {
            if (e.target.closest('[data-first7]')) { begin(SIX[0], 0); return; }
            const id = e.target.closest('[data-job7]')?.dataset.job7; if (!id) return;
            begin(TASKS.find(t => t.id === id), s.face || 0);
        });
        const table = () => {
            if (!six) return;
            for (const b of six.querySelectorAll('[data-six7]')) { const is = both.has(b.dataset.six7), job = SIX.find(j => b.dataset.six7.startsWith(j.id)); b.textContent = is ? 'Done. Again?' : 'Try it'; b.setAttribute('aria-label', job.name + ' on panel ' + (Number(b.dataset.six7.slice(-1)) + 1) + (is ? ', done. Try again' : ', try it')); }
            six.querySelector('.count7').textContent = both.size + ' of 12 done';
        };
        if (six) {
            six.classList.add('scope-host');
            six.innerHTML = '<table class="table six7"><tr><th>Job</th><th>Panel 1</th><th>Panel 2</th></tr>' + SIX.map(j => '<tr><td>' + j.name + '</td>' + j.way.map((way, f) => '<td>' + way + '<button type="button" data-six7="' + j.id + f + '"></button></td>').join('') + '</tr>').join('') + '</table><p class="count7" role="status"></p>';
            table();
            six.addEventListener('click', e => {
                const id = e.target.closest('[data-six7]')?.dataset.six7; if (!id) return;
                begin(SIX.find(j => id.startsWith(j.id)), Number(id.slice(-1)));
                line.scrollIntoView({ block: 'start' });
            });
        }
        if (typeof ResizeObserver === 'function') {
            const watch = new ResizeObserver(() => { if (host.isConnected) bench.paint(); else watch.disconnect(); });
            watch.observe(host.querySelector('.wave7'));
        }
        shows(); bench.paint();
        const asked = offered.find(t => t.id === wanted) || six && SIX.find(t => t.id === wanted); wanted = '';
        if (asked) { begin(asked, 0); setTimeout(() => { if (host.isConnected) line.scrollIntoView({ block: 'start' }); }, 300); }
        return bench;
    }

    root.ScopeBench = { KINDS, FREQS, PEAKS, SLIDERS, TASKS, SIX, fresh, live, mount, paneOf: type => P.MEASURES[type][1] };
    if (typeof module !== 'undefined' && module.exports) module.exports = root.ScopeBench;
}(typeof window !== 'undefined' ? window : globalThis));
