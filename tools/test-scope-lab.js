#!/usr/bin/env node
'use strict';
/**
 * THE DIGITAL OSCILLOSCOPE OF THE OSCILLOSCOPE LAB
 *
 * node tools/test-scope-lab.js             every control, the trigger, Autoset, the cursors and the drawing
 * node tools/test-scope-lab.js --browser   the panel on the page: arrangement, sizes, phone views, keyboard, saved settings
 *
 * The panel copies the arrangement of a real instrument. So every control of the
 * list has to be on it, in the right place, and has to answer. The checks work
 * out the expected voltages and times from the settings and do not take them
 * from the panel itself.
 */
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'assets', 'scope-panel.js');
const SOURCE = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n'); // a Windows checkout has CRLF

/** Load the panel, with one planted mistake if a pair of texts is given. */
function load(from, to) {
    let code = SOURCE;
    if (from !== undefined) {
        assert.equal(code.split(from).length, 2, 'the planted mistake does not fit: ' + from);
        code = code.replace(from, () => to);
    }
    const module = { exports: {} };
    vm.runInNewContext(code, { module, window: {} });
    return module.exports;
}

const ms = 1e-3, us = 1e-6;
// The RC filter: 1 V at the input, first-order low pass.
const rc = (f = 1000, r = 10, c = 22) => { const x = 2 * Math.PI * f * r * c * 1e-6; return { a: [1 / Math.hypot(1, x), 1], phase: [-Math.atan(x), 0], f, volts: [.05, .1, .2, .5, 1, 2], seconds: [20, 40, 100, 200, 400, 1000, 2000].map(n => n * us) }; };
// The tuned amplifier at resonance: 10 mV at the gate, a gain of 8, inverted.
const amp = (f = 1e7, g = 8) => ({ a: [.01 * g, .01], phase: [-Math.PI, 0], f, volts: [.005, .01, .02, .05, .1, .2], seconds: [2, 4, 10, 20, 40, 100, 200].map(n => n * 1e-9) });
const near = (got, want, what, tol = 1e-6) => assert(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), what + ': ' + got + ' instead of ' + want);
const W = 600, H = 400;

/** Every rule of the instrument, tried on one copy of the panel. */
function instrument(P) {
    const bench = (live = rc(), rf = 0) => { const s = P.setup(rf), run = P.fresh(); P.acquire(s, run, live); return { s, run, live }; };
    const act = (b, id) => { P.press(id, b.s, b.run, b.live); P.acquire(b.s, b.run, b.live); };
    const turn = (b, id, n) => { P.turn(id, n, b.s, b.run, b.live); P.acquire(b.s, b.run, b.live); };
    const push = (b, id) => { P.push(id, b.s, b.run); P.acquire(b.s, b.run, b.live); };
    const shot = b => P.screen(b.s, b.run, b.live, W, H);
    const traces = (b, attr) => [...shot(b).svg.matchAll(/<path d="([^"]+)"[^>]*>/g)].filter(m => m[0].includes(attr)).map(m => m[1]);
    const points = d => d.slice(1).split('L').map(p => p.split(' ').map(Number));
    const note = b => P.note(b.s, b.run, b.live, shot(b).clipped);
    const picture = b => JSON.stringify([b.s, { ...b.run, turns: 0, msg: 0 }]);

    // 1. The start picture. Channel 2 rises through 0 V in the center, 2 divisions tall, 200 µs in each division.
    {
        const b = bench(), two = points(traces(b, 'data-ch="2"')[0]);
        const at = x => two.reduce((best, p) => Math.abs(p[0] - x) < Math.abs(best[0] - x) ? p : best);
        near(at(W / 2)[1], H / 2, 'channel 2 does not cross 0 V at the trigger point', .02);
        assert(at(W / 2 + 12)[1] < H / 2 - 5, 'channel 2 does not rise at the trigger point');
        // A quarter period is 250 µs, which is 1.25 divisions. The peak of 1 V is 2 divisions at 500 mV.
        near(at(W / 2 + 1.25 * W / 10)[1], H / 2 - 2 * H / 10, 'the peak of channel 2 is in the wrong place', .01);
        const top = Math.min(...points(traces(b, 'data-ch="1"')[0]).map(p => p[1]));
        near(top, H / 2 - b.live.a[0] / .5 * H / 10, 'channel 1 has the wrong height', .01);
        assert.equal(traces(b, 'data-ch="1"').length, 1);
        assert(!/data-ch="3"/.test(shot(b).svg), 'channel 3 is drawn before anyone turned it on');
    }
    // 2. No control is dead. Every key and every notch changes the settings, the sweep or the line of text.
    for (const id of Object.values(P.PANEL).flat()) {
        const b = bench(), before = picture(b);
        if (P.KNOBS[id]) {
            turn(b, id, 1);
            assert(picture(b) !== before || b.run.msg, 'knob ' + id + ' does nothing');
            const c = bench(), was = picture(c); push(c, id);
            assert(picture(c) !== was || c.run.msg, 'pushing knob ' + id + ' does nothing');
        } else {
            act(b, id);
            assert(picture(b) !== before || b.run.msg, 'key ' + id + ' does nothing');
        }
        assert(note(b).length > 15, id + ' leaves the line below the instrument empty');
    }
    assert.throws(() => act(bench(), 'nonsense'), /no control/);
    // 3. Scales. Clockwise shows less in each division. The steps are 1, 2, 5, and Fine goes in tenths between them.
    {
        const b = bench();
        near(P.perDiv(b.s, b.live, 0), .5, 'start scale'); turn(b, 'vscale', 1); near(P.perDiv(b.s, b.live, 0), .2, 'one notch clockwise');
        turn(b, 'vscale', -2); near(P.perDiv(b.s, b.live, 0), 1, 'two notches back'); near(P.perDiv(b.s, b.live, 1), .5, 'channel 2 moved with channel 1');
        push(b, 'vscale'); turn(b, 'vscale', 1); near(P.perDiv(b.s, b.live, 0), .95, 'one fine notch');
        push(b, 'vscale'); turn(b, 'vscale', 1); near(P.perDiv(b.s, b.live, 0), .5, 'back to the 1, 2, 5 steps');
        turn(b, 'hscale', 1); near(P.sweep(b.s, b.live) / us, 100, 'one notch of Horizontal Scale');
        turn(b, 'hscale', 99); near(P.sweep(b.s, b.live) / us, 20, 'the fast end'); turn(b, 'hscale', -99); near(P.sweep(b.s, b.live) / ms, 2, 'the slow end');
        push(b, 'hscale'); turn(b, 'hscale', 1); near(P.sweep(b.s, b.live) / ms, 1.9, 'one fine notch of the time base');
    }
    // 4. A slider of the circuit never changes a scale, and a larger signal draws a taller trace.
    {
        let last = 0;
        for (const c of [47, 33, 22, 10, 1]) {
            const b = bench(rc(1000, 10, c)), was = JSON.stringify(P.setup(0));
            assert.equal(JSON.stringify(b.s), was, 'the circuit changed a setting of the scope');
            const y = points(traces(b, 'data-ch="1"')[0]).map(p => p[1]), tall = Math.max(...y) - Math.min(...y);
            assert(tall > last, 'a larger output does not look larger'); last = tall;
        }
    }
    // 5. The trigger. Level 0.4 V, falling, on channel 2.
    {
        const b = bench(); turn(b, 'level', 2); act(b, 'set-fall-1');
        near(P.levelOf(b.s, b.live), .4, 'two notches of Level');
        const two = points(traces(b, 'data-ch="2"')[0]), k = two.findIndex(p => p[0] >= W / 2);
        near(two[k][1], H / 2 - .4 / .5 * H / 10, 'the wave does not cross the level at the trigger point', .02);
        assert(two[k + 6][1] > two[k][1], 'a falling edge has to fall');
        act(b, 'set-tsrc-0'); const one = points(traces(b, 'data-ch="1"')[0]), j = one.findIndex(p => p[0] >= W / 2);
        near(one[j][1], H / 2 - .4 / .5 * H / 10, 'channel 1 is the source and does not cross the level at the trigger point', .02);
        push(b, 'level'); assert.equal(b.s.level, 0);
    }
    // 6. Without a crossing, Auto shows sweeps on top of each other, and Normal keeps the last one.
    {
        const b = bench(); turn(b, 'level', 6);
        assert.equal(traces(b, 'data-ch="1"').length, 5, 'Auto has to show an unsteady picture'); assert.match(note(b), /No trigger/);
        const c = bench(); act(c, 'mode'); const kept = traces(c, 'data-ch="1"')[0]; turn(c, 'level', 6);
        assert.deepEqual(traces(c, 'data-ch="1"'), [kept], 'Normal has to keep the last sweep'); assert.match(note(c), /Waiting/);
        act(c, 'force'); assert.notEqual(traces(c, 'data-ch="1"')[0], kept, 'Force takes no sweep'); assert.equal(traces(c, 'data-ch="1"').length, 1);
        // An unconnected source gives no trigger.
        for (const n of [2, 3, 4]) { const d = bench(); act(d, 'set-tsrc-' + n); assert.equal(traces(d, 'data-ch="1"').length, 5, 'a source without a signal triggers'); }
    }
    // 7. Run / Stop. The trace stays when the circuit changes, and the scales still work.
    {
        const b = bench(); act(b, 'run'); const kept = traces(b, 'data-ch="1"')[0];
        b.live = rc(1500, 22, 47); P.acquire(b.s, b.run, b.live);
        assert.equal(traces(b, 'data-ch="1"')[0], kept, 'the stopped trace moved with the circuit'); assert.match(note(b), /Stopped/);
        assert.equal(P.readings(b.s, b.run, [])[0][1], '586.1 mV', 'the readings of a stopped trace moved');
        turn(b, 'hscale', 1); assert.notEqual(traces(b, 'data-ch="1"')[0], kept, 'the scale does not stretch a stopped trace');
        act(b, 'clear'); assert.equal(traces(b, 'data-ch="1"').length, 0, 'Clear leaves the trace'); assert.equal(P.readings(b.s, b.run, [])[0][1], '—');
        act(b, 'run'); assert.equal(traces(b, 'data-ch="1"').length, 1);
    }
    // 7a. A stopped trace has only the time and the voltages that were on the screen.
    {
        const across = d => { const x = d.match(/[ML][\d.]+/g).map(t => Number(t.slice(1))); return Math.max(...x) - Math.min(...x); };
        const b = bench(); act(b, 'run'); const full = across(traces(b, 'data-ch="1"')[0]); turn(b, 'hscale', -3);
        assert.equal(P.time(P.sweep(b.s, b.live)), '2 ms'); assert(Math.abs(across(traces(b, 'data-ch="1"')[0]) / full - .1) < .01, 'a stopped trace shows more time than was recorded');
        const c = bench(); turn(c, 'vscale', 3); assert.deepEqual([...shot(c).clipped], ['Ch 1']); act(c, 'run'); turn(c, 'vscale', -5);
        assert.deepEqual([...shot(c).clipped], ['Ch 1'], 'a trace that was cut off becomes whole again');
    }
    // 7b. Below one cycle there is no phase, and the maximum is the highest recorded point.
    {
        const b = bench(rc(200)), [top, , phase] = P.readings(b.s, b.run, []).map(r => r[1]);
        assert.equal(phase, 'no full cycle'); assert.equal(top, P.volts(b.live.a[0] * Math.sin(2 * Math.PI * 200 * 1e-3 + b.live.phase[0])), 'the maximum is a point that the screen does not show');
        assert.equal(P.readings(bench().s, bench().run, [])[2][1], '−54.1°');
    }
    {
        // Five overlapping sweeps: the highest point of all of them counts.
        const b = bench(); turn(b, 'hscale', 3); turn(b, 'level', 200); assert.equal(P.time(P.sweep(b.s, b.live)), '20 µs'); assert(b.run.held.theta.length > 1, 'no overlapping sweeps');
        const tops = b.run.held.theta.map(a => Math.max(...points(traces(b, 'data-ch="1"')[b.run.held.theta.indexOf(a)]).map(p => (H / 2 - p[1]) / H * 10 * P.perDiv(b.s, b.live, 0))));
        near(parseFloat(P.readings(b.s, b.run, [])[0][1]) / 1000, Math.max(...tops), 'the maximum of the drawn sweeps', .003); assert(Math.max(...tops) - tops[0] > .05, 'the first sweep has the highest point, so this case shows nothing');
        // A wave whose peak is not in the recorded time is not cut off.
        const c = bench(); act(c, 'ch2'); turn(c, 'hscale', 3); turn(c, 'vscale', 1); turn(c, 'vpos', 1);
        assert(points(traces(c, 'data-ch="2"')[0]).every(p => p[1] > 1 && p[1] < H - 1) && P.perDiv(c.s, c.live, 1) * 5 < 1.2, 'the case does not fit'); assert.deepEqual([...shot(c).clipped], [], 'a visible trace is called off the screen');
    }
    // 7c. Advice that works: an input without a signal, a trace of another channel, the drain at its supply.
    {
        for (const [n, name] of [[2, 'Ch 3'], [3, 'Ch 4'], [4, 'Aux In']]) for (const mode of [0, 1]) {
            const b = bench(); act(b, 'set-tsrc-' + n); if (mode) act(b, 'mode'); act(b, 'badgeh'); act(b, 'close');
            assert(note(b).includes('Nothing is connected to ' + name), 'no word about the empty input'); assert.doesNotMatch(note(b), /Push Level|turn it/, 'Level cannot help here');
        }
        const b = bench(); act(b, 'ch2'); turn(b, 'vscale', 3); act(b, 'ch1'); act(b, 'badgeh'); act(b, 'close'); assert.match(note(b), /Part of Ch 2 is off the screen\. Press 2, then turn/);
        const c = bench(amp(), 1); c.s.rf = 1; act(c, 'ac'); assert.match(note(c), /5 V supply/); act(b, 'ac'); assert.doesNotMatch(note(b), /supply/);
        const d = bench(); turn(d, 'hscale', -1); assert.match(note(d), /One division is 400 µs, so the ten divisions show 4 ms/);
        const e = bench(); act(e, 'mode'); turn(e, 'level', 6); act(e, 'clear'); act(e, 'badgeh'); act(e, 'close'); assert.match(note(e), /stays empty/);
    }
    // A hidden channel that is cut off makes Math wrong, and Force needs a level that Level can reach.
    {
        const b = bench(); turn(b, 'vscale', 3); act(b, 'math'); act(b, 'ch1'); act(b, 'badgeh'); act(b, 'close');
        assert(!(b.s.on & 1) && Math.max(...points(traces(b, 'data-math')[0]).map(p => Math.abs(H / 2 - p[1]) / H * 10 * P.perDiv(b.s, b.live, 1))) < 1.3, 'the case does not fit'); assert.match(note(b), /^Channel 1 is hidden and too large for its scale, so Math is wrong\. Press 1/);
        const c = bench(); act(c, 'math'); act(c, 'ch1'); act(c, 'badgeh'); act(c, 'close'); assert.doesNotMatch(note(c), /Math is wrong/);
        const d = bench(amp(), 1); act(d, 'force'); assert.match(note(d), /turn Level above the wave/); act(d, 'set-tsrc-0'); act(d, 'force'); assert.match(note(d), /choose Ch 2 as the trigger source first/);
        turn(d, 'level', 12); assert(P.crosses(d.s, d.live), 'Level can rise above the wave of the drain after all');
    }
    // 7d. Math uses the larger scale, and Autoset leaves it on the screen.
    for (const live of [rc(), rc(1000, 22, 22), rc(2000, 22, 47), rc(300, 1, 1)]) {
        const b = bench(live); act(b, 'math'); act(b, 'autoset'); assert(![...shot(b).clipped].includes('Math'), 'Math leaves the screen after Autoset');
        assert(P.parts(b.s, b.run, b.live, []).settings.includes('<span>' + P.volts(Math.max(P.perDiv(b.s, live, 0), P.perDiv(b.s, live, 1))) + '/div</span></button><i'), 'the Math box shows no scale');
    }
    // 7e. The page gives the digital instrument the 1-2-4 steps of the real one.
    assert.match(fs.readFileSync(path.join(ROOT, 'assets/study.js'), 'utf8'), /seconds:\(s\.kind\?\[20,50,100,200,500,1000,2000\]:\[20,40,100,200,400,1000,2000\]\)/);
    // 8. Single takes one sweep and stops. In Normal mode it waits for a crossing or for Force.
    {
        const b = bench(); act(b, 'single'); assert.equal(b.run.state, 'stop'); assert.equal(traces(b, 'data-ch="1"').length, 1);
        const c = bench(); act(c, 'mode'); turn(c, 'level', 6); act(c, 'single'); assert.equal(c.run.state, 'wait'); assert.match(note(c), /Waiting/);
        turn(c, 'level', -4); assert.equal(c.run.state, 'stop', 'Single does not stop after the crossing');
        const d = bench(); act(d, 'mode'); turn(d, 'level', 6); act(d, 'single'); act(d, 'force'); assert.equal(d.run.state, 'stop');
    }
    // 9. Channel keys: on, select, off. A channel without a probe is a flat line at 0 V.
    {
        const b = bench(); act(b, 'ch3'); assert.equal(b.s.sel, 2); assert(b.s.on & 4);
        const flat = points(traces(b, 'data-ch="3"')[0]).map(p => p[1]); near(Math.max(...flat) - Math.min(...flat), 0, 'channel 3 is not flat');
        act(b, 'ch1'); assert.equal(b.s.sel, 0); assert(b.s.on & 1, 'the first press only selects'); act(b, 'ch1'); assert(!(b.s.on & 1)); assert.notEqual(b.s.sel, 0);
        turn(b, 'vpos', 2); assert.equal(b.s.y1, 2, 'Vertical Position has to move the selected channel'); push(b, 'vpos'); assert.equal(b.s.y1, 0);
        act(b, 'ch2'); assert.equal(b.s.sel, 2, 'channel 3 is the only one left'); act(b, 'ch3'); assert.equal(b.s.on & 15, 0); turn(b, 'vscale', 1); assert.match(b.run.msg, /No channel/);
    }
    // 10. Autoset shows 2.2 to 5.6 cycles and cuts no trace off.
    for (const [rf, live] of [[0, rc(200)], [0, rc(350, 1, 1)], [0, rc(1000)], [0, rc(2000, 22, 47)], [1, amp()], [1, amp(7e6, .4)], [1, amp(1.4e7, .6)], [1, amp(1e7, 20)]]) {
        const b = bench(live, rf); turn(b, 'hscale', -9); turn(b, 'vscale', 9); turn(b, 'level', 6); turn(b, 'vpos', 7); turn(b, 'hpos', 3);
        act(b, 'autoset');
        const cycles = 10 * P.sweep(b.s, live) * live.f;
        assert(cycles >= 2.2 && cycles <= 5.6, 'Autoset shows ' + cycles + ' cycles');
        assert.deepEqual([...shot(b).clipped], [], 'Autoset cuts a trace off');
        assert.equal(traces(b, 'data-ch="1"').length, 1, 'Autoset leaves the scope without a trigger');
        for (const i of [0, 1]) { const k = b.s['v' + i]; assert(!k || live.a[i] > 4 * live.volts[k - 1], 'Autoset could show channel ' + (i + 1) + ' taller'); }
    }
    // 11. The cursors. 1.5 divisions left and 3.5 right of the trigger point are −300 µs and 700 µs at 200 µs in each division.
    {
        const b = bench(); act(b, 'cursors'); Object.assign(b.s, { ca: 350, cb: 850 });
        near(P.cursorAt(b.s, b.live, 'a') / us, -300, 'cursor A'); near(P.cursorAt(b.s, b.live, 'b') / us, 700, 'cursor B');
        assert.match(shot(b).svg, /Δt 1 ms · 1\/Δt 1 kHz/); assert.equal(traces(b, 'data-cursor').length, 2);
        turn(b, 'a', 1); near(P.cursorAt(b.s, b.live, 'a') / us, -260, 'one notch of knob A'); push(b, 'a'); turn(b, 'b', -1); near(P.cursorAt(b.s, b.live, 'b') / us, 696, 'one fine notch of knob B');
        turn(b, 'hpos', 2); near(P.cursorAt(b.s, b.live, 'a') / us, -660, 'the time of a cursor counts from the trigger point'); push(b, 'hpos');
        // H Bars: 2 divisions above and 2 below the center are 1 V and −1 V at 500 mV. The zero of the channel counts.
        act(b, 'set-cur-2'); Object.assign(b.s, { ha: 700, hb: 300 }); near(P.cursorAt(b.s, b.live, 'a'), 1, 'upper bar'); near(P.cursorAt(b.s, b.live, 'b'), -1, 'lower bar');
        b.s.y0 = 2; near(P.cursorAt(b.s, b.live, 'a'), .5, 'the bar does not follow the zero mark of its channel');
        const bar = points(traces({ ...b, s: { ...b.s, y0: 0 } }, 'data-cursor="a"')[0].replace('H', 'L'))[0][1];
        near(bar, H / 2 - 2 * H / 10, 'the bar is drawn at another height than its voltage', .001);
    }
    // 12. Math is the voltage across the resistor. Save and Ref keep an old trace for comparison.
    {
        const b = bench(); act(b, 'math'); const y = points(traces(b, 'data-math')[0]).map(p => p[1]), a = b.live.a[0], x = 2 * Math.PI * .22;
        near((Math.max(...y) - Math.min(...y)) / 2, x * a / .5 * H / 10, 'Ch 1 − Ch 2 has the wrong height', .01);
        const c = bench(), old = traces(c, 'data-ch="1"')[0]; act(c, 'ref'); assert.match(c.run.msg, /Press Save first/); act(c, 'save'); act(c, 'ref');
        c.live = rc(1000, 22, 47); P.acquire(c.s, c.run, c.live);
        assert.equal(traces(c, 'data-ref')[0], old, 'the saved trace moved with the circuit'); assert.notEqual(traces(c, 'data-ch="1"')[0], old);
    }
    // 13. Touch Off stops the screen and not the panel. Standby stops everything but the power key.
    {
        const b = bench(); act(b, 'touch'); const was = JSON.stringify(b.s); act(b, 'cursors'); act(b, 'badgeh'); assert.equal(JSON.stringify(b.s) + b.run.menu, was); assert.match(note(b), /Touch is off/);
        act(b, 'mode'); assert.equal(b.s.tmode, 1);
        act(b, 'power'); const dark = JSON.stringify(b.s); assert.equal(shot(b).svg, ''); act(b, 'autoset'); turn(b, 'level', 1); push(b, 'vscale'); assert.equal(JSON.stringify(b.s), dark, 'a control works in standby');
        act(b, 'power'); assert.equal(traces(b, 'data-ch="1"').length, 1); act(b, 'default'); assert.equal(JSON.stringify(b.s), JSON.stringify(P.setup(0)));
    }
    // 14. The markup: every control of the list once, a name for each, and no maker or model on the instrument.
    {
        for (const [id, rf] of [['', 0], ['t', 0], ['ch', 1], ['h', 0], ['file', 0], ['cur', 0]]) {
            const b = bench(rf ? amp() : rc(), rf); b.run.menu = id; if (id === 'cur') b.s.cur = 1;
            const html = P.front(b.s, b.run, b.live), [panel, below] = html.split('<p class="below7">');
            for (const c of Object.values(P.PANEL).flat()) {
                const found = P.KNOBS[c] ? panel.split('data-knob7="' + c + '"').length - 1 : panel.split('data-action="press7-' + c + '"').length - 1;
                assert(found >= 1, 'the panel has no ' + c);
            }
            const words = panel.replace(/<[^>]*>/g, ' ');
            assert(!/tektronix|\btek\b|mso|keysight|rigol/i.test(panel), 'the name of a maker is on the instrument');
            assert(/not made or endorsed by Tektronix/.test(below), 'the line about the maker is missing');
            assert(!/undefined|NaN|\[object/.test(html), 'a broken value is on the panel');
            for (const m of panel.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)) assert(/aria-label="[^"]+"/.test(m[0]) || m[1].replace(/<[^>]*>/g, '').trim(), 'a key has no name: ' + m[0].slice(0, 120));
            assert(words.includes('TRIGGER') && words.includes('HORIZONTAL') && words.includes('VERTICAL'));
        }
        assert.match(P.front(...(b => [b.s, b.run, b.live])(bench())), /Run \/ Stop, running/); const b = bench(); act(b, 'run'); assert.match(P.front(b.s, b.run, b.live), /Run \/ Stop, stopped/);
    }
    // 15. Numbers have at most four digits and a space before the unit.
    for (const [got, want] of [[P.volts(.58613), '586.1 mV'], [P.volts(1), '1 V'], [P.volts(-.3), '−300 mV'], [P.time(2e-4), '200 µs'], [P.time(1e-3), '1 ms'], [P.time(5e-8), '50 ns'], [P.hertz(1000), '1 kHz'], [P.hertz(1e7), '10 MHz'], [P.volts(10 * 5e-3), '50 mV']]) assert.equal(got, want);
}

/** Every class of the panel belongs to it. styles.css once widened the channel keys, because both used the name c2. */
function names(P) {
    const s = { ...P.setup(0), view: 0, kind: 0, rf: 0, math: 1, cur: 1, on: 15 }, run = P.fresh(), live = rc();
    P.acquire(s, run, live);
    const page = P.front(s, run, live) + ['ch', 'h', 't', 'cur', 'file'].map(menu => P.parts(s, { ...run, menu }, live, []).menu).join('');
    const used = new Set([...page.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/)).filter(Boolean));
    assert(used.size > 40, 'the panel shows only ' + used.size + ' class names');
    const lessons = fs.readFileSync(path.join(ROOT, 'assets', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const name of used) assert(!new RegExp('\\.' + name + '(?![\\w-])').test(lessons), 'assets/styles.css has a rule for .' + name + ' too');
}

async function browser() {
    const { chromium } = require('playwright'), http = require('http');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => {
        const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
        if (!f.startsWith(ROOT) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; }
        a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); a.end(fs.readFileSync(f));
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }), at = 'http://127.0.0.1:' + server.address().port + '/index.html#study/scope';
    // [first, second, how]: the first control stands left of or above the second one, as on the real panel.
    const ORDER = [
        ['.glass7', '.column7', 'left'], ['.glass7', '.strip7', 'above'], ['.column7', '.strip7', 'above'],
        ['.g7-multi', '.g7-trigger', 'above'], ['.g7-trigger', '.g7-horizontal', 'above'], ['.g7-trigger', '.g7-vertical', 'above'], ['.g7-horizontal', '.g7-vertical', 'left'], ['.g7-horizontal', '.g7-setup', 'above'], ['.g7-vertical', '.g7-setup', 'above'],
        ['a', 'b', 'left'], ['b', 'run', 'left'], ['run', 'single', 'above'], ['single', 'clear', 'above'],
        ['level', '.lights7', 'left'], ['.lights7', 'force', 'left'], ['force', 'mode', 'left'],
        ['hpos', 'hscale', 'above'], ['vpos', 'vscale', 'above'], ['vpos', 'ch1', 'left'], ['ch1', 'ch2', 'above'], ['ch2', 'ch3', 'above'], ['ch3', 'ch4', 'above'],
        ['ch1', 'math', 'left'], ['math', 'ref', 'above'], ['ref', 'bus', 'above'], ['bus', 'digital', 'above'],
        ['autoset', 'default', 'left'], ['default', 'touch', 'left'], ['touch', 'save', 'left'],
        ['in1', 'in2', 'left'], ['in2', 'in3', 'left'], ['in3', 'in4', 'left'], ['in4', 'auxin', 'left'], ['auxin', 'comp', 'left'], ['comp', 'pg', 'left'], ['pg', 'afg', 'left'], ['afg', 'power', 'left'],
    ];
    const VIEW_OF = { 2: 'run', 3: 'level', 4: 'hscale', 5: 'ch3', 6: 'autoset', 7: 'power' };
    let seen = 0;
    try {
        for (const width of [1280, 1043, 390, 340]) {
            const phone = width < 700, page = await app.newPage({ viewport: { width, height: 900 } }), errors = [], where = ' at ' + width + ' px';
            page.on('pageerror', e => errors.push(e.message));
            await page.goto(at); await page.waitForSelector('.scope7 #trace5 path');
            const box = sel => page.evaluate(q => {
                const el = document.querySelector(/^[.#]/.test(q) ? q : '[data-turn="' + q + '"]') || document.querySelector('.scope7 [data-part7="column"] [data-action="press7-' + q + '"], .scope7 [data-part7="strip"] [data-action="press7-' + q + '"]');
                const r = el?.getBoundingClientRect(); return r && r.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null;
            }, sel);
            const press = id => page.locator('[data-action="press7-' + id + '"]:visible').first().click();
            const badge = id => page.locator('[data-action="press7-' + id + '"] span').first().innerText();
            // What holds for every state of the panel: nothing cut, nothing on top of something else, letters and keys big enough.
            const tidy = async what => {
                const bad = await page.evaluate(phone => {
                    const out = [], scope = document.querySelector('.scope7'), live = el => el.getClientRects().length > 0;
                    const wide = document.documentElement.scrollWidth - innerWidth; if (wide > 0) out.push('the page scrolls sideways by ' + wide + ' px');
                    for (const el of scope.querySelectorAll('*')) {
                        const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.data.trim()); if (!own.length || !live(el)) continue;
                        const px = parseFloat(getComputedStyle(el).fontSize); if (px < 9.5) out.push('letters of ' + px + ' px: ' + own[0].data);
                        for (const n of own) for (const m of n.data.matchAll(/[\p{L}\d]+/gu)) {
                            const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
                            if (new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 1) out.push('a break inside the word ' + m[0]);
                        }
                    }
                    const keys = [...scope.querySelectorAll('.key7,.push7,.knob7,.tab7')].filter(live).filter(el => !el.closest('.menu7')), box = keys.map(k => k.getBoundingClientRect());
                    keys.forEach((k, i) => {
                        const r = box[i], name = k.getAttribute('aria-label') || k.textContent, least = phone ? 44 : 24;
                        if (r.height < least - .5 || r.width < (phone ? 43.5 : 24)) out.push(name + ' is only ' + Math.round(r.width) + ' by ' + Math.round(r.height));
                        if (k.scrollWidth > k.clientWidth + 1 && !k.classList.contains('jack7')) out.push('the text leaves its key: ' + name);
                        for (let j = i + 1; j < keys.length; j++) {
                            const o = box[j], x = Math.min(r.right, o.right) - Math.max(r.left, o.left), y = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top);
                            if (x > 1 && y > 1 && !k.contains(keys[j]) && !scope.querySelector('.menu7')) out.push(name + ' and ' + (keys[j].getAttribute('aria-label') || keys[j].textContent) + ' overlap');
                        }
                    });
                    const screen = document.querySelector('.wave7').getBoundingClientRect(); if (screen.width < (phone ? 270 : 320) || screen.height < 199) out.push('the screen is only ' + Math.round(screen.width) + ' by ' + Math.round(screen.height));
                    return out;
                }, phone);
                assert.deepEqual(bad, [], what + where); seen++;
            };
            await tidy('at the start');
            if (!phone) for (const [first, second, how] of ORDER) {
                const a = await box(first), b = await box(second); assert(a && b, 'not found: ' + first + ' or ' + second + where);
                assert(how === 'left' ? a.r <= b.l + 1 : a.b <= b.t + 1, first + ' does not stand ' + how + ' of ' + second + where);
            }
            if (phone) for (let v = 1; v <= 7; v++) {
                await page.locator('[data-action="view7-' + v + '"]').click(); await tidy('view ' + v);
                assert.equal(await page.locator('[data-action="view7-' + v + '"]').getAttribute('aria-pressed'), 'true');
                if (VIEW_OF[v]) assert(await box(VIEW_OF[v]), 'view ' + v + ' hides ' + VIEW_OF[v] + where);
                for (const [n, id] of Object.entries(VIEW_OF)) if (Number(n) !== v) assert(!await box(id), 'view ' + v + ' also shows ' + id + where);
            }
            // The small panel of the phone leads to the same views.
            if (phone) {
                await page.locator('[data-action="view7-0"]').click(); await page.locator('[data-zone7="4"]').click();
                assert.equal(await page.locator('[data-action="view7-4"]').getAttribute('aria-pressed'), 'true', 'the picture of the panel leads nowhere' + where);
            }
            // A knob turns with a click on its sides, with the keyboard and by dragging.
            const start = await badge('badgeh'); assert.equal(start.replace(/\s/g, ' '), '200 µs/div');
            const side = page.locator('[data-action="turn7-hscale-cw"]');
            if (phone) await side.click(); else { const b = await side.boundingBox(); await page.mouse.click(b.x + b.width - 5, b.y + b.height / 2); }
            assert.equal((await badge('badgeh')).replace(/\s/g, ' '), '100 µs/div', 'the right side of the knob' + where);
            const knob = page.locator('[data-knob7="hscale"]'); await knob.focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
            assert.equal((await badge('badgeh')).replace(/\s/g, ' '), '400 µs/div', 'the arrow keys' + where);
            assert(await knob.evaluate(k => k === document.activeElement), 'the knob loses the focus' + where);
            await page.keyboard.press('Enter'); await page.keyboard.press('ArrowUp');
            assert.equal((await badge('badgeh')).replace(/\s/g, ' '), '380 µs/div', 'Enter for Fine' + where);
            const b = await knob.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 34, b.y + b.height / 2, { steps: 4 }); await page.mouse.up();
            assert.equal((await badge('badgeh')).replace(/\s/g, ' '), '320 µs/div', 'dragging' + where);
            // A menu takes the focus, and Escape gives it back.
            const opener = page.locator('[data-action="press7-badget"]'); await opener.click(); await page.waitForSelector('.menu7');
            assert(await page.evaluate(() => !!document.activeElement.closest('.menu7')), 'the menu does not take the focus' + where); await tidy('with a menu');
            await page.locator('[data-action="press7-set-fall-1"]').click(); assert.match(await badge('badget'), /↘/);
            await page.keyboard.press('Escape'); assert.equal(await page.locator('.menu7').count(), 0);
            assert(await opener.evaluate(k => k === document.activeElement), 'the focus is lost after a menu' + where);
            // The sliders of the circuit move the trace and leave both scales alone.
            const scales = async () => [await badge('badge1'), await badge('badge2'), await badge('badgeh')].join('|'), before = await scales(), trace = () => page.locator('#trace5 [data-ch="1"]').first().getAttribute('d'), old = await trace();
            await page.locator('[data-action="press7-help"]').evaluate(k => k.click()); assert.match(await page.locator('.says7').innerText(), /Help opens the manual/);
            for (const [name, value] of [['r', 22], ['c', 47], ['f', 2000]]) await page.locator('[data-stim="' + name + '"]').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, value);
            assert.equal(await scales(), before, 'a circuit slider moves a scale' + where); assert.notEqual(await trace(), old, 'the trace does not follow the circuit' + where);
            assert.doesNotMatch(await page.locator('.says7').innerText(), /Help opens the manual/, 'an old answer stays after a slider' + where);
            // In standby nothing on the screen is lit.
            const power = () => page.locator('[data-action="press7-power"]').evaluate(k => k.click()), lit = () => page.evaluate(() => [...document.querySelectorAll('.glass7 button,.glass7 .meas7')].filter(k => getComputedStyle(k).visibility === 'visible').length);
            const before7 = await lit(); assert(before7 > 4, 'only ' + before7 + ' lit parts' + where); await power(); assert.equal(await lit(), 0, 'the screen shows something in standby' + where); await power(); assert.equal(await lit(), before7);
            // Settings last over a reload. A sweep and a stopped state do not.
            await page.reload(); await page.waitForSelector('.scope7 #trace5 path'); assert.equal(await scales(), before, 'the settings are lost' + where); assert.match(await badge('badget'), /↘/);
            await page.locator('[data-action="restore5"]').click(); assert.equal((await badge('badgeh')).replace(/\s/g, ' '), '200 µs/div', 'Reset all' + where);
            assert.deepEqual(errors, [], 'script errors' + where);
            await page.close();
        }
        // Settings saved by the older panel had no version, no channels 3 and 4 and no trigger mode.
        const context = await app.newContext({ viewport: { width: 1280, height: 900 } }), page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
        await page.goto(at); await page.waitForSelector('.scope7 #trace5 path'); await page.locator('[data-action="turn7-vscale-cw"]').evaluate(k => k.click());
        // The page saves once more when it closes, so the old settings go in from a plain file of the same address.
        await page.goto(at.replace('index.html#study/scope', 'assets/study.css'));
        const kept = await page.evaluate(() => {
            const old = { kind: 0, rf: 0, sel: 1, time: 5, v0: 1, v1: 4, y0: 2, y1: -2, pos: 1, level: 0, fall: 1, cap: 85, load: 2, drive: 10, quiz: -1, task: -1, source: 10 };
            let n = 0; const swap = o => { for (const k in o) if (k === 'scope' && o[k] && typeof o[k] === 'object') { o[k] = { analog: o[k].analog, ...old }; n++; } else if (o[k] && typeof o[k] === 'object') swap(o[k]); };
            for (const key of Object.keys(localStorage)) { let data; try { data = JSON.parse(localStorage[key]); } catch { continue; } if (data && typeof data === 'object') { swap(data); localStorage[key] = JSON.stringify(data); } }
            return n;
        });
        assert(kept > 0, 'no saved scope found');
        await page.goto(at); await page.waitForSelector('.scope7 #trace5 path');
        const text = async id => (await page.locator('[data-action="press7-' + id + '"] span').first().innerText()).replace(/\s/g, ' ');
        assert.deepEqual([await text('badge1'), await text('badge2'), await text('badgeh')], ['100 mV/div', '1 V/div', '1 ms/div'], 'older settings'); assert.deepEqual(errors, []);
        console.log('PASS - the panel on the page: ' + seen + ' states at four widths, ' + ORDER.length + ' places as on the real panel, keyboard, dragging, menus, saved settings.');
    } finally { await app.close(); server.close(); }
}

instrument(load());
names(load());
// Each planted mistake has to be found.
const mistakes = [
    ["afg: 'This", "agf: 'This", 'a connector without an answer'],
    ["if (run.state === 'wait') { run.state = 'stop'; run.msg = 'Single / Seq took one sweep and stopped. Press Run / Stop to run again.'; }\n        } else if", '} else if', 'Single that never stops'],
    ['if (t < pic.from - 1e-6 * T || t > pic.to + 1e-6 * T) continue;', '', 'a stopped trace that shows more time than was recorded'],
    [" || low < held.range[i][0] || top > held.range[i][1]", '', 'a cut-off trace that becomes whole again'],
    ["clipped.push('Hidden ' + (i + 1));", ';', 'Math that is wrong without a word'],
    ['pic.theta.flatMap(', '[pic.theta[0]].flatMap(', 'a maximum from the first of several sweeps'],
    ['if (long * pic.live.f >= 1 - 1e-9) return', 'if (long > 0) return', 'a visible trace that is called off the screen'],
    ["dead = s.tsrc > 1 && ", "dead = false && ", 'advice to turn Level for an empty input'],
    ['const mathScale = (s, live) => Math.max(', 'const mathScale = (s, live) => Math.min(', 'Math at the smaller scale'],
    ["!whole ? 'no full cycle' : ", '', 'a phase from less than one cycle'],
    ['(s.fall ? Math.PI - a : a)', 'a', 'a slope key without effect'],
    ['return (s.fall ? Math.PI - a : a) - lag(live, s.tsrc);', 'return s.fall ? Math.PI - a : a;', 'a trigger that ignores the phase of its source'],
    ["if (!run.power || run.state === 'stop') return;", 'if (!run.power) return;', 'a stopped scope that goes on'],
    ['n > 0 ? (Math.ceil(p / 10) - 1) * 10 : (Math.floor(p / 10) + 1) * 10', 'n < 0 ? (Math.ceil(p / 10) - 1) * 10 : (Math.floor(p / 10) + 1) * 10', 'a Scale knob that turns the wrong way'],
    ['} else if (s.tmode === 0) {', '} else {', 'Normal mode that draws without a crossing'],
    ['peak(live, i) <= 4 * v', 'peak(live, i) <= 7 * v', 'Autoset that cuts the trace off'],
    ['h * (1 - p)', 'h * p', 'an H bar upside down'],
    ["(at - s.pos) * sweep(s, live)", 'at * sweep(s, live)', 'a cursor that ignores the trigger point'],
    ['<b>Learner</b>', '<b>Tektronix</b>', 'the name of the maker on the housing'],
    ["key('bus', 'Bus') + ", '', 'a missing key'],
    ["if (!run.touch && ON_SCREEN.test(id))", 'if (false)', 'Touch Off without effect'],
    ["s['v' + i], s['f' + i]", "s.v0, s.f0", 'one scale for all channels'],
    ["'chan7 tone' + i +", "'chan7 c' + i +", 'a class name that the lessons use too'],
];
let caught = 0;
for (const [from, to, what] of mistakes) {
    let failed = false;
    try { instrument(load(from, to)); names(load(from, to)); } catch (e) { if (/planted mistake does not fit/.test(e.message)) throw e; failed = true; }
    assert(failed, 'the checks do not notice ' + what); caught++;
}
console.log('PASS - the digital oscilloscope: ' + Object.values(load().PANEL).flat().length + ' controls answer, trigger, Autoset, cursors, Math and Ref are right, and ' + caught + ' planted mistakes are found.');
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + (e.stack || e)); process.exit(1); });
