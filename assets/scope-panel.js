/**
 * THE DIGITAL OSCILLOSCOPE OF THE OSCILLOSCOPE LAB
 *
 * The panel has every knob, key, light and connector of a real bench
 * oscilloscope in the same arrangement, so a student who has used this one
 * finds the controls of the real one in the same place. The arrangement follows
 * the front panel figure in the quick start manual of the 2 Series MSO. The
 * drawing is our own. It has no logo, no photo and no traced picture.
 *
 * This file holds the list of controls, what each one does, the trigger and the
 * drawing of the screen. assets/study.js puts the result on the page. Nothing in
 * here touches the page, so tools/test-scope-lab.js tries every control without
 * a browser.
 *
 *   s     the settings that are saved with the course (state.scope)
 *   run   what is lost on a reload: running or stopped, the last sweep, a menu
 *   live  the signals of the circuit: a (peaks), phase, f, volts and seconds,
 *         which list the values per division of both Scale knobs
 */
(function (root) {
    'use strict';

    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const COLORS = ['#ffda39', '#67d8ff', '#ff8f8f', '#84dd87'], MATH = '#d9a5ff', REF = '#d5dde7';
    // The screen has ten divisions in each direction.
    const DIVS = 10;

    // Every saved number of the instrument with its range. assets/study.js drops anything else from an old save.
    const BOUNDS = {
        kind: [0, 1], rf: [0, 1], sel: [0, 3], on: [0, 15], time: [0, 6], ft: [0, 9],
        v0: [0, 5], v1: [0, 5], v2: [0, 5], v3: [0, 5], f0: [0, 9], f1: [0, 9], f2: [0, 9], f3: [0, 9],
        y0: [-8, 8], y1: [-8, 8], y2: [-8, 8], y3: [-8, 8], pos: [-4, 4], level: [-6, 6], fall: [0, 1], tmode: [0, 1], tsrc: [0, 4],
        fineH: [0, 1], fineV: [0, 1], fineC: [0, 1], cur: [0, 2], ca: [0, 1000, 2], cb: [0, 1000, 2], ha: [0, 1000, 2], hb: [0, 1000, 2],
        math: [0, 1], view: [0, 7],
        cap: [55, 125, 5], load: [.5, 8, .5], drive: [7, 14, .05], quiz: [-1, 1], task: [-1, 1]
    };
    const SETUP = {
        sel: 0, on: 3, time: 3, ft: 0, v0: 3, v1: 3, v2: 3, v3: 3, f0: 0, f1: 0, f2: 0, f3: 0, y0: 0, y1: 0, y2: 0, y3: 0, pos: 0, level: 0, fall: 0,
        tmode: 0, tsrc: 1, fineH: 0, fineV: 0, fineC: 0, cur: 0, ca: 300, cb: 700, ha: 300, hb: 700, math: 0
    };
    const setup = rf => ({ ...SETUP, ...(rf ? { v1: 0 } : {}) });
    const fresh = () => ({ power: true, touch: true, state: 'run', held: null, menu: '', msg: '', n: 0, turns: {}, ref: null, showRef: false });

    // ---------------------------------------------------------------- numbers
    const four = v => String(Number(v.toPrecision(4))).replace('-', '−');
    const volts = v => !v ? '0 V' : Math.abs(v) >= .9999995 ? four(v) + ' V' : four(v * 1000) + ' mV';
    const time = t => { const a = Math.abs(t); return a >= .9999995 ? four(t) + ' s' : a >= .9999995e-3 ? four(t * 1e3) + ' ms' : a >= .9999995e-6 ? four(t * 1e6) + ' µs' : four(t * 1e9) + ' ns'; };
    const hertz = f => f >= .9999995e6 ? four(f / 1e6) + ' MHz' : f >= .9999995e3 ? four(f / 1e3) + ' kHz' : four(f) + ' Hz';
    const shift = d => (d > 0 ? '+' : '') + four(d) + ' div';
    const step = (list, i, tenth) => tenth && i < list.length - 1 ? list[i] + (list[i + 1] - list[i]) * tenth / 10 : list[i];
    const perDiv = (s, live, i) => step(live.volts, s['v' + i], s['f' + i]);
    const sweep = (s, live) => step(live.seconds, s.time, s.ft);
    const shown = (s, i) => (s.on >> i & 1) === 1;
    const peak = (live, i) => live.a[i] || 0, lag = (live, i) => live.phase[i] || 0;
    /** Lowest and highest voltage of a sine wave in the recorded time. Below one cycle the screen can miss the peak, and each untriggered sweep starts elsewhere. */
    const extremes = (pic, top, shift) => {
        const long = pic.to - pic.from;
        if (long * pic.live.f >= 1 - 1e-9) return [-top, top];
        const v = pic.theta.flatMap(angle => Array.from({ length: 401 }, (_, k) => top * Math.sin(angle + shift + 2 * Math.PI * pic.live.f * (pic.from + long * k / 400))));
        return [Math.min(...v), Math.max(...v)];
    };
    // One notch of Level is a fifth of the input peak.
    const levelOf = (s, live) => s.level * live.a[1] / 5;
    const crosses = (s, live) => Math.abs(levelOf(s, live)) < peak(live, s.tsrc) * (1 - 1e-9);
    const startAngle = (s, live) => {
        const a = Math.asin(levelOf(s, live) / peak(live, s.tsrc));
        return (s.fall ? Math.PI - a : a) - lag(live, s.tsrc);
    };
    const degrees = (live, i, j) => { const d = lag(live, i) - lag(live, j); return Math.round(Math.atan2(Math.sin(d), Math.cos(d)) * 1800 / Math.PI) / 10; };

    // ------------------------------------------------------------ acquisition
    const anywhere = run => 2 * Math.PI * ((.21 + .618034 * ++run.n) % 1);
    const keep = (s, live, theta, good) => ({
        live: { ...live, a: [...live.a], phase: [...live.phase] }, theta, good,
        from: -(5 + s.pos) * sweep(s, live), to: (5 - s.pos) * sweep(s, live),
        range: [0, 1, 2, 3].map(i => [-5.05, 5.05].map(d => (d - s['y' + i] / 2) * perDiv(s, live, i)))
    });
    // The voltage that the recording holds. Outside the screen of that moment it is cut off.
    const recorded = (pic, i, angle) => clamp(peak(pic.live, i) * Math.sin(angle + lag(pic.live, i)), ...pic.range[i]);
    const mathScale = (s, live) => Math.max(perDiv(s, live, 0), perDiv(s, live, 1));
    /** Take new sweeps, as far as Run / Stop, Single / Seq, Mode and Level allow. */
    function acquire(s, run, live) {
        if (!run.power || run.state === 'stop') return;
        if (crosses(s, live)) {
            run.held = keep(s, live, [startAngle(s, live)], true);
            if (run.state === 'wait') { run.state = 'stop'; run.msg = 'Single / Seq took one sweep and stopped. Press Run / Stop to run again.'; }
        } else if (s.tmode === 0) {
            if (run.state === 'wait') {
                run.held = keep(s, live, [anywhere(run)], false);
                run.state = 'stop';
                run.msg = 'Nothing crossed the trigger level, so Auto mode took one sweep at a random point of the wave. Normal mode waits for a crossing.';
            } else run.held = keep(s, live, [0, 1, 2, 3, 4].map(k => .6 + k * 2 * Math.PI / 5), false);
        }
    }
    /** Autoset looks for a few cycles, the tallest trace that still fits, and a level in the middle. */
    function autoset(s, live) {
        const cycles = i => DIVS * live.seconds[i] * live.f, off = i => Math.abs(Math.log(cycles(i) / 3.5));
        const best = live.seconds.map((_, i) => i).sort((a, b) => off(a) - off(b))[0];
        if (!(s.on & 15)) s.on |= 1;
        if (!shown(s, s.sel)) s.sel = [0, 1, 2, 3].find(k => shown(s, k));
        Object.assign(s, { time: best, ft: 0, pos: 0, level: 0, fall: 0, fineH: 0, fineV: 0 });
        if (!peak(live, s.tsrc)) s.tsrc = shown(s, 0) ? 0 : 1;
        for (const i of [0, 1, 2, 3]) {
            const fits = live.volts.findIndex(v => peak(live, i) <= 4 * v);
            s['y' + i] = 0; s['f' + i] = 0;
            if (peak(live, i)) s['v' + i] = fits < 0 ? live.volts.length - 1 : fits;
        }
    }

    // ------------------------------------------------------------------ knobs
    const notches = (p, n, fine, top) => {
        for (let k = Math.abs(n); k > 0; k--) p = fine ? p - Math.sign(n) : n > 0 ? (Math.ceil(p / 10) - 1) * 10 : (Math.floor(p / 10) + 1) * 10;
        return clamp(p, 0, top);
    };
    // Clockwise shows less time or less voltage in each division, so the trace grows.
    const turnScale = (s, step5, tenth, n, fine, top) => {
        const p = notches(s[step5] * 10 + s[tenth], n, fine, top * 10);
        s[step5] = Math.floor(p / 10); s[tenth] = p % 10;
    };
    const cursorKey = (s, id) => (s.cur === 2 ? 'h' : 'c') + id;
    // Cursors are stored in hundredths of a division, from the left edge or from the bottom.
    const cursorAt = (s, live, id) => {
        const at = s[cursorKey(s, id)] / 100 - 5;
        return s.cur === 2 ? (at - s['y' + s.sel] / 2) * perDiv(s, live, s.sel) : (at - s.pos) * sweep(s, live);
    };
    const cursorKnob = id => ({
        name: 'Multipurpose knob ' + id.toUpperCase(), push: 'Fine',
        range: s => s.cur ? [0, 1000, s[cursorKey(s, id)]] : [0, 1000, 500],
        text: (s, live) => s.cur ? 'cursor ' + id.toUpperCase() + ' at ' + (s.cur === 2 ? volts : time)(cursorAt(s, live, id)) : 'not in use',
        turn(s, run, live, n) {
            if (!s.cur) { run.msg = 'Knobs A and B move the cursor lines, so press Cursors on the screen first. Without cursors, knob ' + id.toUpperCase() + ' opens the zoom on the 2 Series.'; return; }
            const k = cursorKey(s, id);
            s[k] = clamp(s[k] + n * (s.fineC ? 2 : 20), 0, 1000);
        },
        press(s, run) { s.fineC = 1 - s.fineC; run.msg = s.fineC ? 'Fine is on. Each step of knobs A and B is now a tenth as large.' : 'Fine is off.'; }
    });
    const anyOn = (s, run) => {
        if (shown(s, s.sel)) return true;
        run.msg = 'No channel is selected. Press 1 or 2 first.';
        return false;
    };
    const KNOBS = {
        a: cursorKnob('a'), b: cursorKnob('b'),
        level: {
            name: 'Trigger level', push: 'Set to 50%', range: s => [-6, 6, s.level], text: (s, live) => volts(levelOf(s, live)),
            turn(s, run, live, n) { s.level = clamp(s.level + n, -6, 6); },
            press(s, run) { s.level = 0; run.msg = s.tsrc > 1 ? 'The trigger level is 0 V. There is no wave on this input.' : 'The trigger level is 0 V, halfway between the lowest and the highest point of the wave.'; }
        },
        hpos: {
            name: 'Horizontal position', push: 'to Center', range: s => [-4, 4, s.pos], text: s => shift(s.pos),
            turn(s, run, live, n) { s.pos = clamp(s.pos + n, -4, 4); },
            press(s, run) { s.pos = 0; run.msg = 'The T mark is in the center of the screen.'; }
        },
        hscale: {
            name: 'Horizontal scale', push: 'Fine', range: s => [0, 60, 60 - s.time * 10 - s.ft], text: (s, live) => time(sweep(s, live)) + ' per division',
            turn(s, run, live, n) { turnScale(s, 'time', 'ft', n, s.fineH, 6); },
            press(s, run) { s.fineH = 1 - s.fineH; run.msg = s.fineH ? 'Fine is on. Horizontal Scale now moves in small steps between the usual 1, 2 and 4.' : 'Fine is off. The next turn goes back to the 1, 2 and 4 steps.'; }
        },
        vpos: {
            name: 'Vertical position', push: 'to Center', range: s => [-8, 8, s['y' + s.sel]], text: s => 'channel ' + (s.sel + 1) + ', ' + shift(s['y' + s.sel] / 2),
            turn(s, run, live, n) { if (anyOn(s, run)) s['y' + s.sel] = clamp(s['y' + s.sel] + n, -8, 8); },
            press(s, run) { if (anyOn(s, run)) { s['y' + s.sel] = 0; run.msg = 'The 0 V mark of channel ' + (s.sel + 1) + ' is in the center.'; } }
        },
        vscale: {
            name: 'Vertical scale', push: 'Fine', range: s => [0, 50, 50 - s['v' + s.sel] * 10 - s['f' + s.sel]], text: (s, live) => 'channel ' + (s.sel + 1) + ', ' + volts(perDiv(s, live, s.sel)) + ' per division',
            turn(s, run, live, n) { if (anyOn(s, run)) turnScale(s, 'v' + s.sel, 'f' + s.sel, n, s.fineV, 5); },
            press(s, run) { s.fineV = 1 - s.fineV; run.msg = s.fineV ? 'Fine is on. Vertical Scale now moves in small steps between the usual 1, 2 and 5.' : 'Fine is off. The next turn goes back to the 1, 2 and 5 steps.'; }
        }
    };

    // ------------------------------------------------------------------- keys
    const NO_PROBE = 'No probe is connected to this input, so the channel shows a flat line at 0 V.';
    const NO_PROBE_IN = 'No probe is connected to this input. With its channel on, the screen shows a flat line at 0 V.';
    // Controls that a real instrument has and this lab has no use for. Each answers with what it is for.
    const SAYS = {
        bus: 'Bus turns the pulses of an SPI or I2C line into readable values. There is no data in a sine wave.',
        digital: 'Digital channels show only high and low. Their signals come from a separate logic probe.',
        in3: NO_PROBE_IN, in4: NO_PROBE_IN,
        auxin: 'An extra trigger signal goes in here, for example the clock of a circuit. It can start a sweep, but the screen cannot show it.',
        comp: 'To adjust a probe, you connect it to this square wave output. Lesson 24.11 shows how.',
        pg: 'Four digital test signals come out of these pins if the instrument has the optional pattern generator.',
        afg: 'This output carries a trigger signal or the signal of the optional arbitrary function generator (AFG). The circuit in this lab has its own source.',
        edit: 'Undo and Redo are in this menu. To get the starting settings again, press Default Setup.',
        utility: 'Utility is for display and network settings and for the self test.',
        help: 'Press any control and read this line. On a real instrument, Help opens the manual.',
        callout: 'A callout is a text note on the screen, with or without an arrow. You cannot add one in this lab.',
        badgem: 'Math shows channel 1 minus channel 2, at the scale in this box. The Math key switches it off.',
        badger: 'This is the trace you saved, at the scale it had then. The Ref key hides it.',
        search: 'In a long recording, Search marks every event of one kind, for example each pulse that is too short.',
        measure: 'This key normally adds readings such as frequency or rise time. This lab has a fixed set, the maximum of each channel and the phase.',
        zoom: 'Draw a box on a real screen, and that part is enlarged. In this lab, turn Horizontal Scale to the right.',
        more: 'Zoom and Mask are behind this key. A mask is an area of the screen that a good signal must not enter.'
    };
    const MODES = ['Auto mode. If nothing crosses the trigger level, the scope draws sweeps anyway, and the waves overlap.', 'Normal mode. The screen changes only when the signal crosses the trigger level.'];
    const ON_SCREEN = /^(?:file|edit|utility|help|cursors|callout|search|measure|zoom|more|ac|badge\d|badgeh|badget|badgem|badger|status|close|set-|zero|center|half|off\d|on\d|menu-)/;
    function press(id, s, run, live) {
        run.msg = run.last = '';
        if (id === 'power') {
            run.power = !run.power; run.menu = '';
            if (run.power) Object.assign(run, { state: 'run', touch: true });
            return;
        }
        if (!run.power) { run.msg = 'The oscilloscope is in standby. Press its power button first.'; return; }
        if (!run.touch && ON_SCREEN.test(id)) { run.msg = 'Touch is off, so the keys on the screen do nothing. Press Touch Off again to use them.'; return; }
        if (SAYS[id]) { run.msg = SAYS[id]; return; }
        const channel = /^ch([1-4])$/.exec(id), badge = /^badge([1-4])$/.exec(id), input = /^in([12])$/.exec(id), set = /^set-(fall|tsrc|tmode|cur)-(\d)$/.exec(id);
        if (channel) {
            const i = channel[1] - 1;
            if (!shown(s, i)) { s.on |= 1 << i; s.sel = i; if (i > 1) run.msg = NO_PROBE; }
            else if (s.sel !== i) { s.sel = i; run.msg = 'Channel ' + (i + 1) + ' is selected, so both Vertical knobs act on it. Press ' + (i + 1) + ' again to switch it off.'; }
            else {
                s.on &= ~(1 << i);
                const next = [0, 1, 2, 3].find(k => shown(s, k));
                if (next !== undefined) s.sel = next;
                run.msg = 'Channel ' + (i + 1) + ' is off. Press ' + (i + 1) + ' again to bring it back.';
            }
            if (run.menu === 'ch') run.menu = '';
            return;
        }
        if (badge) {
            const i = badge[1] - 1;
            if (s.sel !== i) run.msg = 'Channel ' + (i + 1) + ' is selected. Press its box again to open its menu.';
            if (s.sel === i && run.menu !== 'ch') run.menu = 'ch'; else run.menu = '';
            s.sel = i; return;
        }
        if (input) { run.msg = 'The probe on connector ' + input[1] + ' measures the ' + (input[1] === '1' ? (s.rf ? 'drain' : 'output') : (s.rf ? 'gate' : 'input')) + ' of the circuit. On most bench instruments its ground clip is connected to earth. Attach it only to a point that may be connected to earth, such as the ground of this circuit.'; return; }
        if (set) {
            const v = Number(set[2]);
            if (v >= BOUNDS[set[1]][0] && v <= BOUNDS[set[1]][1]) s[set[1]] = v;
            if (set[1] === 'tsrc' && v > 1) run.msg = 'Nothing is connected to that input, so no signal can trigger the scope. Choose Ch 1 or Ch 2.';
            if (set[1] === 'cur') run.msg = v === 2 ? 'H Bars are two horizontal lines. They measure the voltage of channel ' + (s.sel + 1) + '.' : 'V Bars are two vertical lines. They measure time from the T mark.';
            if (set[1] === 'tmode') run.msg = MODES[s.tmode];
            if (set[1] === 'fall' && run.state === 'run' && crosses(s, live)) run.msg = 'The T mark is now where ' + NAMES[s.tsrc] + (s.fall ? ' falls' : ' rises') + ' through ' + volts(levelOf(s, live)) + '.';
            if (set[1] === 'tsrc' && run.state === 'run' && crosses(s, live)) run.msg = NAMES[s.tsrc] + ' is now the trigger source. It crosses the level at the T mark.';
            return;
        }
        switch (id) {
            case 'run': case 'status':
                if (run.state === 'run') {
                    run.state = 'stop';
                    if (run.held) run.held = { ...run.held, theta: run.held.theta.slice(0, 1) };
                } else run.state = 'run';
                return;
            case 'single': run.state = 'wait'; return;
            case 'clear':
                run.held = null;
                run.msg = run.state === 'run' && (crosses(s, live) || !s.tmode) ? 'Cleared, but the scope is running, so a new sweep is already on the screen. Press Run / Stop first to see it empty.' : 'Cleared. The screen stays empty until the next sweep.';
                return;
            case 'force':
                if (run.state === 'stop') run.msg = 'The scope is stopped. Press Run / Stop or Single / Seq first, then Force.';
                else if (crosses(s, live)) run.msg = 'The signal crosses the level, so the scope triggers without Force. To try Force, ' + (6 * live.a[1] / 5 > peak(live, s.tsrc) ? (s.tmode ? '' : 'choose Normal mode and ') + 'turn Level above the wave.' : 'choose Ch 2 as the trigger source first.');
                else if (!s.tmode) run.msg = 'Auto mode already forces sweeps when nothing crosses the level. Try Force in Normal mode.';
                else {
                    run.held = keep(s, live, [anywhere(run)], false);
                    if (run.state === 'wait') run.state = 'stop';
                    run.msg = 'Force took one sweep that starts at a random point of the wave.';
                }
                return;
            case 'mode':
                s.tmode = 1 - s.tmode;
                run.msg = MODES[s.tmode];
                return;
            case 'math':
                s.math = 1 - s.math;
                run.msg = s.math ? 'The violet trace is Ch 1 − Ch 2, at the larger scale of the two channels.' : 'Math is off.';
                return;
            case 'save': {
                if (!run.held || !shown(s, s.sel)) { run.msg = run.held ? 'All channels are off. Press 1 or 2, then Save.' : 'The screen is empty, so there is no trace to save.'; return; }
                run.ref = { ...run.held, theta: run.held.theta.slice(0, 1), i: s.sel, per: perDiv(s, live, s.sel), y: s['y' + s.sel] };
                run.menu = '';
                run.msg = 'Saved the trace of channel ' + (s.sel + 1) + '. Press Ref to show it together with the new one. The real Save key writes a file. For a trace, its type has to be Waveform.';
                return;
            }
            case 'ref':
                if (!run.ref) { run.msg = 'Ref shows a trace that you saved before. Press Save first. The real Ref key asks for the file.'; return; }
                run.showRef = !run.showRef;
                run.msg = run.showRef ? 'The saved trace of channel ' + (run.ref.i + 1) + ' is dotted. If you do not see it, it lies under the new one. Let the scope run and move a circuit slider.' : 'The saved trace is hidden.';
                return;
            case 'autoset': autoset(s, live); run.state = 'run'; run.menu = ''; run.msg = 'Autoset chose scales that show a few cycles and moved the trigger level to 0 V.'; return;
            case 'default': Object.assign(s, setup(s.rf)); Object.assign(run, { state: 'run', menu: '', showRef: false }); run.msg = 'Default Setup restored the starting settings of this lab. After the real key, add your channels again and set the scales, or press Autoset.'; return;
            case 'touch': run.touch = !run.touch; run.menu = ''; run.msg = run.touch ? 'Touch is on again.' : 'Touch is off. The keys on the screen do nothing now. Press Touch Off again to use them.'; return;
            case 'cursors': s.cur = s.cur ? 0 : 1; run.menu = ''; run.msg = s.cur ? 'Turn knobs A and B to move the two lines. Set them one cycle apart, and 1/Δt shows the frequency.' : 'The cursors are off. On the 2 Series, you do this in the Cursors menu.'; return;
            case 'badgec': run.menu = run.menu === 'cur' ? '' : 'cur'; return;
            case 'badgeh': run.menu = run.menu === 'h' ? '' : 'h'; return;
            case 'badget':
                run.menu = run.menu === 't' ? '' : 't';
                if (run.menu && run.state === 'run' && crosses(s, live)) run.msg = 'The arrow means that ' + NAMES[s.tsrc] + (s.fall ? ' falls' : ' rises') + ' through ' + volts(levelOf(s, live)) + ' at the T mark. The small triangle on the right shows this level.';
                return;
            case 'file': run.menu = run.menu === 'file' ? '' : 'file'; return;
            case 'close': run.menu = ''; return;
            case 'zero': KNOBS.vpos.press(s, run); return;
            case 'center': KNOBS.hpos.press(s, run); return;
            case 'half': KNOBS.level.press(s, run); return;
            case 'ac': run.msg = 'AC coupling removes the steady part of a signal. ' + (s.rf ? 'The drain rests at the 5 V supply, so this lab uses AC here.' : 'These two signals have none, so nothing changes.'); return;
            case 'dc': run.msg = 'DC coupling shows the whole signal, with its steady part.' + (s.rf ? ' The drain rests at the 5 V supply, and that would push its trace far off the screen.' : ''); return;
            default: throw Error('The oscilloscope has no control "' + id + '".');
        }
    }
    function turn(id, n, s, run, live) {
        run.msg = '';
        if (!run.power) { run.msg = 'The oscilloscope is in standby. Press its power button first.'; return; }
        run.turns[id] = (run.turns[id] || 0) + n;
        run.last = id;
        KNOBS[id].turn(s, run, live, n);
    }
    function push(id, s, run) {
        run.msg = run.last = '';
        if (!run.power) { run.msg = 'The oscilloscope is in standby. Press its power button first.'; return; }
        KNOBS[id].press(s, run);
    }

    // ------------------------------------------------------------- the screen
    const path = (d, color, width, more = '') => '<path d="' + d + '" stroke="' + color + '" stroke-width="' + width + '" fill="none" stroke-linejoin="round" stroke-linecap="round" ' + more + '/>';
    const word = (x, y, t, color, anchor = 'start') => '<text x="' + x + '" y="' + y + '" fill="' + color + '" text-anchor="' + anchor + '" font-size="12" font-weight="600">' + t + '</text>';
    const NAMES = ['Ch 1', 'Ch 2', 'Ch 3', 'Ch 4', 'Aux In'];
    /** The picture on the screen, w by h pixels. clipped names the channels that leave it. */
    function screen(s, run, live, w, h) {
        if (!run.power) return { svg: '', clipped: [], label: 'The screen is dark. The oscilloscope is in standby.' };
        const T = sweep(s, live), x0 = (5 + s.pos) / DIVS, zeroOf = half => h * (5 - half / 2) / DIVS, zero = i => zeroOf(s['y' + i]);
        const y = (v, i) => zero(i) - v * h / (DIVS * perDiv(s, live, i));
        let g = '', ticks = '';
        for (let i = 0; i <= DIVS; i++) g += path('M' + w * i / DIVS + ' 0V' + h + 'M0 ' + h * i / DIVS + 'H' + w, i === 5 ? 'var(--crossline)' : 'var(--raster)', i === 5 ? 1.25 : 1);
        for (let i = 1; i < 50; i++) if (i % 5) ticks += 'M' + w * i / 50 + ' ' + (h / 2 - 2.7) + 'v5.4M' + (w / 2 - 2.7) + ' ' + h * i / 50 + 'h5.4';
        g += path(ticks, 'var(--crossline)', 1);
        const held = run.held, clipped = [], order = [2, 3, 1, 0].filter(i => shown(s, i));
        const curve = (pic, angle, value, place) => {
            const count = Math.ceil(Math.max(w * 1.6, DIVS * T * pic.live.f * 68));
            let d = '';
            for (let j = 0; j <= count; j++) {
                const t = (j / count - x0) * T * DIVS;
                if (t < pic.from - 1e-6 * T || t > pic.to + 1e-6 * T) continue;
                d += (d ? 'L' : 'M') + (j / count * w).toFixed(2) + ' ' + place(value(pic, angle + 2 * Math.PI * pic.live.f * t)).toFixed(2);
            }
            return d;
        };
        const wave = i => (pic, angle) => recorded(pic, i, angle);
        if (run.showRef && run.ref) {
            const r = run.ref;
            g += path(curve(r, r.theta[0], wave(r.i), v => zeroOf(r.y) - v * h / (DIVS * r.per)), REF, 1.6, 'data-ref stroke-dasharray="1 5"');
        }
        // The numbered handles on the left mark 0 V. Two at the same height stand side by side.
        const handles = [];
        for (const i of [0, 1, 2, 3].filter(k => shown(s, k))) {
            const at = clamp(zero(i), 9, h - 9);
            let slot = 0;
            while (handles.some(o => o.slot === slot && Math.abs(o.at - at) < 16)) slot++;
            handles.push({ i, at, slot });
        }
        for (const i of order) {
            if (held) {
                const [low, top] = extremes(held, peak(held.live, i), lag(held.live, i));
                if (y(top, i) < -.001 || y(low, i) > h + .001 || low < held.range[i][0] || top > held.range[i][1]) clipped.push(NAMES[i]);
                for (const angle of held.theta) g += path(curve(held, angle, wave(i), v => y(v, i)), COLORS[i], 2.05, 'data-ch="' + (i + 1) + '"' + (i === 1 ? ' stroke-dasharray="6 4"' : '') + (held.theta.length > 1 ? ' opacity=".5"' : ''));
            }
        }
        for (const { i, at, slot } of handles) {
            g += '<path data-zero="' + (i + 1) + '" d="M' + (1 + slot * 18) + ' ' + (at - 8) + 'h11l6 8 -6 8h-11Z" fill="' + (i === s.sel ? COLORS[i] : '#07101b') + '" stroke="' + COLORS[i] + '" stroke-width="1.3"/><text x="' + (7.5 + slot * 18) + '" y="' + (at + 4) + '" fill="' + (i === s.sel ? '#07101b' : COLORS[i]) + '" text-anchor="middle" font-size="11.5" font-weight="700">' + (i + 1) + '</text>';
        }
        if (s.math && held) {
            const l = held.live, a = peak(l, 0) * Math.cos(lag(l, 0)) - peak(l, 1) * Math.cos(lag(l, 1)), b = peak(l, 0) * Math.sin(lag(l, 0)) - peak(l, 1) * Math.sin(lag(l, 1));
            const [low, top] = extremes(held, Math.hypot(a, b), Math.atan2(b, a));
            if (Math.max(-low, top) > 5 * mathScale(s, live)) clipped.push('Math');
            // Math uses the recorded voltages, so a hidden channel that is cut off makes it wrong.
            for (const i of [0, 1].filter(k => !shown(s, k))) {
                const [least, most] = extremes(held, peak(l, i), lag(l, i));
                if (least < held.range[i][0] || most > held.range[i][1]) clipped.push('Hidden ' + (i + 1));
            }
        }
        if (s.math && held) for (const angle of held.theta) g += path(curve(held, angle, (l, a) => wave(0)(l, a) - wave(1)(l, a), v => h / 2 - v * h / (DIVS * mathScale(s, live))), MATH, 1.9, 'data-math stroke-dasharray="10 3 2 3"' + (held.theta.length > 1 ? ' opacity=".5"' : ''));
        // Trigger point on top, trigger level on the right.
        const tx = x0 * w;
        g += path('M' + tx + ' 1V' + h, '#eca943', 1, 'opacity=".48" stroke-dasharray="3 5"') + '<path d="M' + (tx - 7) + ' 0h14v9l-7 6 -7 -6Z" fill="#ffbd56"/><text x="' + tx + '" y="10" fill="#07101b" text-anchor="middle" font-size="10" font-weight="700">T</text>';
        if (s.tsrc < 4 && shown(s, s.tsrc)) {
            const ty = y(levelOf(s, live), s.tsrc);
            if (ty >= 0 && ty <= h) g += path('M0 ' + ty + 'H' + w, '#ff9e77', 1, 'opacity=".76" stroke-dasharray="2 6"') + '<path d="M' + (w - 1) + ' ' + (ty - 6) + 'v12l-10 -6Z" fill="' + COLORS[s.tsrc] + '" data-level/>';
        }
        if (s.cur) {
            const flat = s.cur === 2, both = ['a', 'b'].map(id => s[cursorKey(s, id)] / 1000), color = '#f4f7fb';
            both.forEach((p, k) => {
                const at = flat ? h * (1 - p) : w * p, side = p > .9 ? -5 : 5;
                g += path(flat ? 'M0 ' + at + 'H' + w : 'M' + at + ' 0V' + h, color, 1.3, 'data-cursor="' + 'ab'[k] + '" stroke-dasharray="' + (k ? '2 3' : '7 4') + '"')
                    + (flat ? word(w - 20, at + (p > .93 ? 14 : -5), 'AB'[k], color, 'end') : word(at + side, h - 8, 'AB'[k], color, side > 0 ? 'start' : 'end'));
            });
            const [a, b] = ['a', 'b'].map(id => cursorAt(s, live, id)), d = b - a;
            const lines = flat ? ['A ' + volts(a) + ' · B ' + volts(b), 'ΔV ' + volts(d) + ' on ' + NAMES[s.sel]] : ['A ' + time(a) + ' · B ' + time(b), 'Δt ' + time(d) + (Math.abs(d) > 0 ? ' · 1/Δt ' + hertz(1 / Math.abs(d)) : '')];
            g += '<rect x="24" y="' + (h - 66) + '" width="' + Math.min(w - 48, 218) + '" height="38" rx="4" fill="#07101b" fill-opacity=".86"/>' + lines.map((t, k) => word(32, h - 50 + k * 16, t, color)).join('');
        }
        const parts = order.slice().reverse().map(i => NAMES[i] + ' at ' + volts(perDiv(s, live, i)) + ' per division');
        const label = !order.length ? 'All channels are off.' : (!held ? 'The screen is empty. ' : held.theta.length > 1 ? 'Overlapping sweeps without a trigger. ' : 'Calculated sine waves. ')
            + parts.join(', ') + ', ' + time(T) + ' per division.' + (held && held.theta.length === 1 ? ' ' + readings(s, run, clipped).map(r => r.join(' ')).join(', ') + '.' : '');
        return { svg: g, clipped, label };
    }
    /** The three measurements on the right of the screen. They belong to the sweep that is shown. */
    function readings(s, run, clipped) {
        const held = run.held, whole = held && (held.to - held.from) * held.live.f >= 1 - 1e-9;
        const max = i => !held || !shown(s, i) ? '—' : clipped.includes(NAMES[i]) ? 'clipped' : volts(extremes(held, peak(held.live, i), lag(held.live, i))[1]);
        return [['Maximum Ch 1', max(0)], ['Maximum Ch 2', max(1)], ['Phase of Ch 1', held && shown(s, 0) && shown(s, 1) ? !whole ? 'no full cycle' : four(degrees(held.live, 0, 1)) + '°' : '—']];
    }
    const fromCenter = (d, plus, minus) => d ? four(Math.abs(d)) + ' div ' + (d > 0 ? plus : minus) + ' the center' : 'in the center';
    const cursorSays = (id, s, live) => s.cur && 'Cursor ' + id.toUpperCase() + ' is at ' + (s.cur === 2 ? volts(cursorAt(s, live, id)) + ', measured from the 0 V mark of channel ' + (s.sel + 1) : time(cursorAt(s, live, id)) + ', measured from the T mark') + '.';
    // What the knob that was turned last has set.
    const TURNED = {
        a: (s, live) => cursorSays('a', s, live), b: (s, live) => cursorSays('b', s, live),
        vscale: (s, live) => 'One division of channel ' + (s.sel + 1) + ' is ' + volts(perDiv(s, live, s.sel)) + '. The height on the screen changes, but the voltage of the wave does not.',
        level: (s, live) => 'The trigger level is ' + volts(levelOf(s, live)) + '. ' + NAMES[s.tsrc] + ' crosses it at the T mark.',
        hpos: s => 'The T mark is ' + fromCenter(s.pos, 'to the right of', 'to the left of') + '.',
        hscale: (s, live) => 'One division is ' + time(sweep(s, live)) + ', so the ten divisions show ' + time(DIVS * sweep(s, live)) + '.' + (DIVS * sweep(s, live) * live.f < 1 - 1e-9 ? ' That is less than one cycle, so there is no phase, and the maximum can be too low.' : ''),
        vpos: s => 'The 0 V mark of channel ' + (s.sel + 1) + ' is ' + fromCenter(s['y' + s.sel] / 2, 'above', 'below') + '.'
    };
    /** The line below the instrument. The answer of the last control comes first. */
    function note(s, run, live, clipped) {
        if (run.msg) return run.msg;
        if (!run.power) return 'Standby. The screen is off. Press the round power button at the bottom of the panel. With real hardware, wait ten seconds before that.';
        const dead = s.tsrc > 1 && 'Nothing is connected to ' + NAMES[s.tsrc] + '. Press the Trigger box on the screen and choose Ch 1 or Ch 2.';
        if (run.state === 'wait') return 'Waiting for a trigger. ' + (dead || 'Push Level or press Force.');
        if (run.state === 'stop') return run.held ? 'Stopped. The screen keeps the part of the wave that was recorded. The circuit sliders change only the four values below the panel.' : 'Stopped, and the screen is empty. Press Run / Stop.';
        if (!(s.on & 15)) return 'All channels are off. Press 1 or 2.';
        if (!crosses(s, live)) return s.tmode ? 'Waiting for a trigger. ' + (dead || (run.held ? 'Normal mode keeps the last sweep' : 'The screen stays empty') + ' until the wave crosses the level. Push Level or press Force.') : 'No trigger. ' + (dead || 'The sweeps start at different points of the wave, so they overlap. Push Level' + (shown(s, s.tsrc) ? ', or turn it until the triangle on the right meets the wave.' : '.'));
        if (clipped.length) {
            const hidden = clipped.find(c => c.startsWith('Hidden '));
            if (hidden) return 'Channel ' + hidden.slice(7) + ' is hidden and too large for its scale, so Math is wrong. Press ' + hidden.slice(7) + ', then turn Vertical Scale to the left.';
            clipped = [...clipped].sort();
            if (clipped[0] === 'Math') return 'Part of the Math trace is off the screen. It uses the larger scale of the two channels. Select the channel with more volts per division and turn Vertical Scale to the left.';
            const own = clipped.includes(NAMES[s.sel]);
            return (clipped.length > 1 ? 'Parts of ' : 'Part of ') + clipped.join(', ').replace(/, (?=[^,]*$)/, ' and ') + (clipped.length > 1 ? ' are' : ' is') + ' off the screen. ' + (own ? 'Turn' : 'Press ' + clipped[0].slice(3) + ', then turn') + ' Vertical Scale to the left.';
        }
        const set = TURNED[run.last] && TURNED[run.last](s, live);
        if (set) return set;
        if ((s.on & 3) === 3) return perDiv(s, live, 0) === perDiv(s, live, 1) ? 'Both channels have the same scale, so the taller wave has the larger voltage. Measure from the numbered 0 V marks on the left.' : 'The channels have different scales. Count the divisions from the 0 V mark to the peak and multiply by the volts per division of that channel.';
        return 'Channel ' + (s.sel + 1) + ' is selected. Both Vertical knobs act on it.';
    }

    // ------------------------------------------------------------- the panel
    const key = (id, label, cls = '', attrs = '') => '<button type="button" class="key7 ' + cls + '" data-action="press7-' + id + '" ' + attrs + '>' + label + '</button>';
    const pressed = on => 'aria-pressed="' + Boolean(on) + '"';
    const ARC = side => '<svg viewBox="-10 -9 20 18" aria-hidden="true"><path transform="scale(' + side + ' 1)" d="M-5 2.8A5.73 5.73 0 1 1 5 2.8M9 1.1L5 2.8L4 -1.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    function knob(id, label, size, s, run, live, ring) {
        const k = KNOBS[id], [lo, hi, now] = k.range(s), text = k.text(s, live), fine = (id === 'a' || id === 'b') ? s.fineC : id === 'hscale' ? s.fineH : id === 'vscale' ? s.fineV : 0;
        const legend = k.push, angle = (run.turns[id] || 0) * 24 % 360;
        return '<div class="dial7 ' + size + '">' + (label ? '<span class="name7">' + label + '</span>' : '')
            + '<div class="turn7" data-turn="' + id + '"><button type="button" class="half7" data-action="turn7-' + id + '-ccw" tabindex="-1" aria-label="Turn ' + k.name + ' counterclockwise">' + ARC(-1) + '</button>'
            + '<div class="knob7" role="slider" tabindex="0" data-knob7="' + id + '" aria-label="' + k.name + '" aria-valuemin="' + lo + '" aria-valuemax="' + hi + '" aria-valuenow="' + now + '" aria-valuetext="' + text + '">'
            + '<svg viewBox="-24 -24 48 48" aria-hidden="true"><circle r="22" fill="#0a1119" stroke="' + (run.power && ring || '#4a5665') + '" stroke-width="2.4"/><circle r="19" fill="url(#silver6)"/><g transform="rotate(' + angle + ')"><circle r="16.6" fill="url(#porcelain6)" stroke="#a9b3bf" stroke-width=".8"/><circle cy="-10.6" r="2.7" fill="#8d99a8"/></g><path d="M-20.6 -2.6l-2 2.6 2 2.6M20.6 -2.6l2 2.6 -2 2.6" fill="none" stroke="#dfe7f0" stroke-width="1.3"/></svg></div>'
            + '<button type="button" class="half7" data-action="turn7-' + id + '-cw" tabindex="-1" aria-label="Turn ' + k.name + ' clockwise">' + ARC(1) + '</button></div>'
            + '<button type="button" class="push7" data-action="push7-' + id + '" aria-label="Push ' + k.name + ': ' + legend + '"' + (legend === 'Fine' ? ' ' + pressed(fine) : '') + '><b>Push</b> ' + legend + '</button></div>';
    }
    const VIEWS = ['Full panel', 'Screen', 'Knobs A, B, Run', 'Trigger', 'Horizontal', 'Vertical', 'Autoset, Save', 'Inputs, Power'];
    const GROUPS = { multi: 2, trigger: 3, horizontal: 4, vertical: 5, setup: 6, inputs: 7 };
    const group = (id, name, band, body) => '<div class="group7 g7-' + id + '" role="group" aria-label="' + name + '" data-group7="' + GROUPS[id] + '">' + (band ? '<div class="band7">' + band + '</div>' : '') + body + '</div>';
    function column(s, run, live) {
        const K = (id, label, size, ring) => knob(id, label, size, s, run, live, ring), stateWord = { run: 'running', wait: 'waiting for a trigger', stop: 'stopped' }[run.state];
        const lit = run.power, ready = lit && run.state !== 'stop' && !crosses(s, live), trigd = lit && run.state === 'run' && crosses(s, live), blue = s.cur ? '#7cc0ff' : '';
        const channels = [0, 1, 2, 3].map(i => key('ch' + (i + 1), String(i + 1), 'chan7 tone' + i + (lit && shown(s, i) ? ' lit7' : '') + (lit && shown(s, i) && s.sel === i ? ' chosen7' : ''), pressed(shown(s, i)) + ' aria-label="Channel ' + (i + 1) + (shown(s, i) ? s.sel === i ? ', on and selected' : ', on' : ', off') + '"')).join('');
        return group('multi', 'Multipurpose knobs and acquisition', '',
            K('a', '<b class="tag7">A</b>', 'mid7', blue) + K('b', '<b class="tag7">B</b>', 'mid7', blue)
            + '<div class="acq7">' + key('run', 'Run / Stop', lit ? run.state === 'stop' ? 'red7' : run.state === 'run' ? 'green7' : '' : '', 'aria-label="Run / Stop, ' + stateWord + '"')
            + key('single', 'Single / Seq', lit && run.state === 'wait' ? 'green7' : '') + key('clear', 'Clear') + '</div>')
            + group('trigger', 'Trigger', 'TRIGGER', K('level', 'Level', 'small7', s.tsrc < 4 ? COLORS[s.tsrc] : '#b9c4d1')
                + '<div class="lights7"><span class="' + (ready ? 'on7' : '') + '">Ready<i></i></span><span class="' + (trigd ? 'on7' : '') + '">Trig’d<i></i></span></div>' + key('force', 'Force') + key('mode', 'Mode', '', 'aria-label="Mode, now ' + (s.tmode ? 'Normal' : 'Auto') + '"'))
            + group('horizontal', 'Horizontal', 'HORIZONTAL', K('hpos', 'Position', 'small7') + K('hscale', 'Scale', 'big7'))
            + group('vertical', 'Vertical', 'VERTICAL', '<div class="pair7">' + K('vpos', 'Position', 'small7', shown(s, s.sel) ? COLORS[s.sel] : '') + K('vscale', 'Scale', 'big7', shown(s, s.sel) ? COLORS[s.sel] : '') + '</div><div class="chans7">' + channels + '</div><div class="adds7">'
                + key('math', 'Math', lit && s.math ? 'lit7' : '', pressed(s.math)) + key('ref', 'Ref', lit && run.showRef ? 'lit7' : '', pressed(run.showRef)) + key('bus', 'Bus') + key('digital', 'Digital') + '</div>')
            + group('setup', 'Setup', '', key('autoset', 'Autoset') + key('default', 'Default Setup') + key('touch', 'Touch Off', lit && !run.touch ? 'lit7' : '', pressed(!run.touch)) + key('save', 'Save'));
    }
    const plug = (i, wire) => '<svg viewBox="-22 -22 44 44" aria-hidden="true"><circle r="19.4" fill="#0a1119" stroke="#5b6878" stroke-width="1.4"/><use href="#' + (wire ? 'lead5' : 'socket6') + '"/>' + (wire ? '<use href="#wire6" transform="scale(' + (i ? 1 : -1) + ' 1)"/>' : '') + '</svg>';
    function strip(s, run) {
        const jack = (id, label, svg, name, cls = '') => key(id, '<span>' + label + '</span>' + svg, 'jack7 ' + cls, 'aria-label="' + name + '"');
        return group('inputs', 'Connectors and power', '',
            '<div class="inputs7">' + [0, 1, 2, 3].map(i => jack('in' + (i + 1), '<b>' + (i + 1) + '</b><i class="bar7 tone' + i + '"></i>', plug(i, i < 2), 'Input ' + (i + 1), 'tone' + i)).join('') + jack('auxin', 'Aux In', plug(0, false), 'Aux In') + '<span class="under7"><b>INPUTS</b></span></div>'
            + '<div class="small-jacks7">' + jack('comp', 'Probe Comp', '<svg viewBox="0 0 40 26" aria-hidden="true"><path d="M10 3v13M28 3v13" stroke="#cdd6e0" stroke-width="4" stroke-linecap="round"/><path d="M10 17v3M5 20h10M7 22.5h6M9 25h2M21 24h3.5v-5h5v5h5v-5" stroke="#aab6c4" stroke-width="1.2" fill="none"/></svg>', 'Probe Comp')
            + jack('pg', 'PG [0:3]', '<svg viewBox="0 0 40 26" aria-hidden="true"><rect x="4" y="3" width="32" height="18" rx="2" fill="#0a1119" stroke="#8795a6"/>' + [0, 1, 2, 3].map(k => '<path d="M' + (10 + k * 6.6) + ' 8.5h.1M' + (10 + k * 6.6) + ' 15.5h.1" stroke="#d6dde6" stroke-width="3" stroke-linecap="round"/>').join('') + '</svg>', 'Pattern generator output') + '</div>'
            + jack('afg', 'AFG / Aux Out', plug(0, false), 'Generator or trigger output', 'afg7')
            + key('power', '<svg viewBox="-14 -14 28 28" aria-hidden="true"><circle r="12.4" fill="#0a1119" stroke="currentColor" stroke-width="1.6"/><path d="M0 -7.4V-1M-4.4 -4.4A6.2 6.2 0 1 0 4.4 -4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', 'power7 ' + (run.power ? 'on7' : 'standby7'), 'aria-label="Power, ' + (run.power ? 'on' : 'standby') + '"'));
    }
    const badge = (id, name, lines, cls = '', attrs = '') => key(id, '<b>' + name + '</b>' + lines.map(l => '<span>' + l + '</span>').join(''), 'badge7 ' + cls, attrs);
    function menubar(s, run) {
        return ['file', 'edit', 'utility', 'help'].map(id => key(id, id[0].toUpperCase() + id.slice(1), 'touch7', id === 'file' ? 'aria-expanded="' + (run.menu === 'file') + '"' : '')).join('') + '<span class="acqword7">' + (run.state === 'stop' ? 'Stopped' : run.state === 'wait' ? 'Single' : 'Trigger: ' + (s.tmode ? 'Normal' : 'Auto')) + '</span>';
    }
    function results(s, run, clipped) {
        return '<div class="tools7">' + key('cursors', 'Cursors', 'touch7', pressed(s.cur)) + key('callout', 'Callout', 'touch7') + key('measure', 'Measure', 'touch7') + key('search', 'Search', 'touch7')
            + key('zoom', '<svg viewBox="0 0 20 16" aria-hidden="true"><rect x="1.5" y="1.5" width="12" height="9" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2.4 1.8"/><path d="M12 9l5.5 5M12 9v4.4M12 9h4.6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>', 'touch7', 'aria-label="Zoom box"') + key('more', 'More…', 'touch7') + '</div>'
            + readings(s, run, clipped).map(([name, v], i) => '<div class="meas7 ' + (i < 2 ? 'tone' + i : '') + '"><span>' + name + '</span><b>' + v + '</b></div>').join('')
            + (s.cur ? badge('badgec', 'Cursors', [s.cur === 2 ? 'H Bars' : 'V Bars'], 'curs7', 'aria-expanded="' + (run.menu === 'cur') + '"') : '');
    }
    function settings(s, run, live) {
        const word = !run.power ? '' : run.state === 'stop' ? 'Stopped' : run.state === 'wait' ? 'Waiting' : crosses(s, live) ? 'Triggered' : s.tmode ? 'Waiting' : 'No trigger';
        return [0, 1, 2, 3].filter(i => shown(s, i)).map(i => badge('badge' + (i + 1), NAMES[i], [volts(perDiv(s, live, i)) + '/div'].concat(i < 2 ? '10 X' : []), 'tone' + i + (s.sel === i ? ' chosen7' : ''), 'aria-expanded="' + (run.menu === 'ch' && s.sel === i) + '"')).join('')
            + (s.math ? badge('badgem', 'Math', ['Ch 1 − Ch 2', volts(mathScale(s, live)) + '/div'], 'mathtone') : '') + (run.showRef && run.ref ? badge('badger', 'Ref', [volts(run.ref.per) + '/div'], 'reftone') : '')
            + '<i class="gap7"></i>' + badge('badgeh', 'Horizontal', [time(sweep(s, live)) + '/div'], '', 'aria-expanded="' + (run.menu === 'h') + '"')
            + badge('badget', 'Trigger', [NAMES[s.tsrc] + (s.fall ? ' ↘ ' : ' ↗ ') + volts(levelOf(s, live))], '', 'aria-expanded="' + (run.menu === 't') + '" aria-label="Trigger, ' + NAMES[s.tsrc] + (s.fall ? ', falling, ' : ', rising, ') + volts(levelOf(s, live)) + '"')
            + key('status', word, 'word7 ' + (word === 'Triggered' ? 'green7' : word === 'Stopped' ? 'red7' : ''), 'aria-label="' + word + '. Run or stop"');
    }
    const row = (name, body) => '<div class="row7"><span>' + name + '</span><div>' + body + '</div></div>';
    const pick = (k, now, list) => list.map(([v, t]) => key('set-' + k + '-' + v, t, 'touch7', pressed(now === v))).join('');
    function menu(s, run, live) {
        const box = (title, body) => '<div class="menu7" role="dialog" aria-label="' + title + '"><header><b>' + title + '</b>' + key('close', 'Close', 'touch7') + '</header>' + body + '</div>';
        if (!run.power || !run.menu) return '';
        if (run.menu === 't') return box('Trigger', row('Type', '<b>Edge</b>') + row('Source', pick('tsrc', s.tsrc, [[0, 'Ch 1'], [1, 'Ch 2'], [2, 'Ch 3'], [3, 'Ch 4'], [4, 'Aux In']])) + row('Slope', pick('fall', s.fall, [[0, 'Rising'], [1, 'Falling']])) + row('Level', '<b>' + volts(levelOf(s, live)) + '</b>' + key('half', 'Set to 50%', 'touch7')) + row('Mode', pick('tmode', s.tmode, [[0, 'Auto'], [1, 'Normal']])));
        if (run.menu === 'h') return box('Horizontal', row('Scale', '<b>' + time(sweep(s, live)) + '/div</b>') + row('Position', '<b>' + shift(s.pos) + '</b>' + key('center', 'Set to center', 'touch7')));
        if (run.menu === 'cur') return box('Cursors', row('Type', pick('cur', s.cur, [[1, 'V Bars'], [2, 'H Bars']])) + row('Display', key('cursors', 'Off', 'touch7')));
        if (run.menu === 'file') return box('File', row('Setup', key('autoset', 'Autoset', 'touch7') + key('default', 'Default Setup', 'touch7')) + row('Trace', key('save', 'Save', 'touch7')));
        const i = s.sel;
        return box('Channel ' + (i + 1), row('Display', key('ch' + (i + 1), 'Off', 'touch7')) + row('Scale', '<b>' + volts(perDiv(s, live, i)) + '/div</b>') + row('Position', '<b>' + shift(s['y' + i] / 2) + '</b>' + key('zero', 'Set to 0', 'touch7')) + row('Coupling', key('dc', 'DC', 'touch7', pressed(!s.rf)) + key('ac', 'AC', 'touch7', pressed(s.rf))) + row('Probe', '<b>' + (i < 2 ? '10 X' : 'none') + '</b>'));
    }
    // The small picture of the whole panel on a phone. Each region leads to its own view.
    function map(s) {
        const c = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#c9d1db"/>', r = (x, y, w, h, col = '#8c99a9') => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.6" fill="none" stroke="' + col + '" stroke-width="1.4"/>';
        const zone = (n, x, y, w, h, body) => '<g class="zone7" data-zone7="' + n + '"><rect class="edge7" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4" fill="#151d27" stroke="#465364" stroke-width="1.2"/>' + body + '</g>';
        return '<svg class="map7" viewBox="0 0 342 206" role="img" aria-label="The whole front panel. The screen is on the left. On its right, from top to bottom: knobs A and B with Run / Stop, Single / Seq and Clear, then the trigger controls, then horizontal beside vertical, then Autoset, Default Setup, Touch Off and Save. The connectors and the power button are at the bottom.">'
            + '<rect x="1" y="1" width="340" height="204" rx="9" fill="#202933" stroke="#8d9bac" stroke-width="1.4"/>'
            + zone(1, 8, 8, 226, 144, '<text x="121" y="85" fill="#d3dce7" font-size="16" text-anchor="middle">Screen</text>') + zone(2, 240, 8, 96, 32, c(254, 24, 8) + c(276, 24, 8) + r(292, 12, 38, 6.5) + r(292, 21, 38, 6.5) + r(292, 30, 38, 6.5))
            + zone(3, 240, 43, 96, 24, c(254, 55, 7) + r(294, 50, 15, 10) + r(314, 50, 15, 10)) + zone(4, 240, 70, 34, 62, c(257, 84, 7) + c(257, 112, 10))
            + zone(5, 277, 70, 59, 62, c(290, 84, 7) + c(290, 112, 10) + [0, 1, 2, 3].map(k => r(304, 76 + k * 14, 11, 9, COLORS[k]) + r(319, 76 + k * 14, 13, 9)).join(''))
            + zone(6, 240, 135, 96, 17, r(244, 139, 26, 9) + r(273, 139, 26, 9) + r(302, 139, 14, 9) + r(319, 139, 14, 9))
            + zone(7, 8, 157, 328, 42, [0, 1, 2, 3].map(k => c(32 + k * 36, 180, 10) + '<path d="M' + (22 + k * 36) + ' 165h20" stroke="' + COLORS[k] + '" stroke-width="3"/>').join('') + c(180, 180, 10) + r(202, 173, 30, 13) + c(256, 180, 10) + c(314, 180, 8)) + '</svg>';
    }
    const tabs = s => VIEWS.map((name, i) => '<button type="button" class="tab7" data-action="view7-' + i + '" ' + pressed(s.view === i) + '>' + name + '</button>').join('');
    /** The parts of the instrument that change. assets/study.js writes each into the element with the same data-part7. */
    const parts = (s, run, live, clipped) => ({ tabs: tabs(s), bar: menubar(s, run), results: results(s, run, clipped), settings: settings(s, run, live), menu: menu(s, run, live), column: column(s, run, live), strip: strip(s, run), map: map(s) + '<p>This drawing shows the whole panel. Tap a part of it to see its controls.</p>' });
    function front(s, run, live) {
        const p = parts(s, run, live, []), part = (id, cls) => '<div class="' + cls + '" data-part7="' + id + '">' + p[id] + '</div>';
        return '<div class="machine5 scope7" data-view7="' + (s.view || 0) + '" data-power7="' + (run.power ? 'on' : 'off') + '" data-clear-navigation><p class="tabsay7">These eight buttons choose which part of the panel you see. A real oscilloscope does not have them.</p>' + part('tabs', 'tabs7')
            + '<div class="bezel7"><b>Learner</b><span>Digital oscilloscope</span></div><div class="glass7">' + part('bar', 'bar7-top') + '<div class="wave7"><svg id="trace5" role="img" aria-label="Screen"></svg>' + part('menu', 'menus7') + '</div>' + part('results', 'results7') + part('settings', 'settings7') + '</div>'
            + part('map', 'maps7') + part('column', 'column7') + part('strip', 'strip7') + '</div>'
            + '<p class="condition5 says7" role="status"></p><p class="below7">Start with the Scale knob under VERTICAL. Click its right side and watch the yellow wave grow. On a phone, first press Vertical above the screen, then tap the arrow to the right of the knob. After each step, read the line above this text.</p>'
            + '<p class="below7 more7">To turn a knob, click its right or left side, or drag it. To push it, click the word Push. The marks and lamps are explained further down.</p>'
            + '<p class="below7 more7">The control layout follows the Tektronix 2 Series MSO, a mixed signal oscilloscope. The drawing is our own and is not made or endorsed by Tektronix.</p>';
    }

    // Every control of the front panel with the view that shows it on a phone. The test compares the page with this list.
    const PANEL = {
        2: ['a', 'b', 'run', 'single', 'clear'], 3: ['level', 'force', 'mode'], 4: ['hpos', 'hscale'],
        5: ['vpos', 'vscale', 'ch1', 'ch2', 'ch3', 'ch4', 'math', 'ref', 'bus', 'digital'], 6: ['autoset', 'default', 'touch', 'save'],
        7: ['in1', 'in2', 'in3', 'in4', 'auxin', 'comp', 'pg', 'afg', 'power']
    };
    root.ScopePanel = { BOUNDS, PANEL, KNOBS, VIEWS, COLORS, setup, fresh, volts, time, hertz, perDiv, sweep, levelOf, crosses, acquire, autoset, press, turn, push, screen, readings, note, parts, front, cursorAt };
    if (typeof module !== 'undefined' && module.exports) module.exports = root.ScopePanel;
}(typeof window !== 'undefined' ? window : globalThis));
