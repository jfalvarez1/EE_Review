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

const BENCH = fs.readFileSync(path.join(ROOT, 'assets', 'scope-bench.js'), 'utf8').replace(/\r\n/g, '\n');
/** Load the panel and the bench of the lessons, with one planted mistake in one of them if a pair of texts is given. */
function load(from, to) {
    let code = SOURCE, more = BENCH;
    if (from !== undefined) {
        assert.equal(code.split(from).length + more.split(from).length, 3, 'the planted mistake does not fit: ' + from);
        code = code.replace(from, () => to); more = more.replace(from, () => to);
    }
    // heard: who listens to clicks on the page. made: the elements that the bench creates.
    const module = { exports: {} }, bench = { exports: {} }, heard = [], made = [], document = { addEventListener: (name, f) => { if (name === 'click') heard.push(f); }, createElement: () => { made.push(element()); return made.at(-1); } };
    vm.runInNewContext(code, { module, window: {}, document });
    vm.runInNewContext(more, { module: bench, window: { ScopePanel: module.exports }, document, setTimeout: () => 0 });
    return Object.assign(module.exports, { Bench: bench.exports, heard, made });
}
/** As much of an element as the panel asks for. It keeps its text and its listeners. tap() is a click on a part of it that fits the selector. */
function element() {
    const found = new Map(), on = {}, nothing = () => {};
    return {
        on, dataset: { hint7: '' }, attributes: [], childNodes: [], nodeName: 'X', nodeType: 1, textContent: '', innerHTML: '', isConnected: true, clientWidth: 600, clientHeight: 400,
        classList: { add: nothing }, setAttribute: nothing, after: nothing, focus: nothing, scrollIntoView: nothing, getClientRects: () => [1], cloneNode: () => element(), querySelectorAll: () => [],
        addEventListener(name, f) { (on[name] = on[name] || []).push(f); }, querySelector(sel) { if (!found.has(sel)) found.set(sel, element()); return found.get(sel); },
        tap(sel, dataset = {}) { for (const f of on.click || []) f({ target: { closest: s => s === sel ? { dataset } : null } }); }
    };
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

/** The signals of the lessons on the same panel: probe, coupling, bandwidth limit, holdoff and measurements. */
function signals(P) {
    const B = P.Bench;
    const bench = over => { const s = B.fresh(over), run = P.fresh(), b = { s, run, get live() { return B.live(s); } }; P.acquire(s, run, b.live); return b; };
    const act = (b, ...ids) => { for (const id of ids) { P.press(id, b.s, b.run, b.live); P.acquire(b.s, b.run, b.live); } };
    const turn = (b, id, n) => { P.turn(id, n, b.s, b.run, b.live); P.acquire(b.s, b.run, b.live); };
    const push = (b, id) => { P.push(id, b.s, b.run, b.live); P.acquire(b.s, b.run, b.live); };
    const again = b => P.acquire(b.s, b.run, b.live);
    const shot = b => P.screen(b.s, b.run, b.live, W, H);
    const lines = b => [...shot(b).svg.matchAll(/<path d="([^"]+)"[^>]*data-ch="1"/g)].map(m => m[1].slice(1).split('L').map(p => p.split(' ').map(Number)));
    const heights = b => { const y = lines(b)[0].map(p => p[1]); return [Math.min(...y), Math.max(...y)]; };
    const read = (b, name) => (P.readings(b.s, b.run, shot(b).clipped).find(r => r[0].startsWith(name)) || [])[1];
    const number = t => { const m = /(−?[\d.]+) (n|µ|m|k|M)?(s|V|Hz)$/.exec(t); assert(m, 'no number in ' + t); return Number(m[1].replace('−', '-')) * ({ n: 1e-9, 'µ': 1e-6, m: 1e-3, k: 1e3, M: 1e6 }[m[2]] || 1); };
    const sig = name => B.KINDS.findIndex(k => k.id === name), freq = f => B.FREQS.indexOf(f), sweepTo = (b, t) => { b.s.time = b.live.seconds.indexOf(t); b.s.ft = 0; again(b); };
    const add = (b, type) => { act(b, 'measure', 'pane-' + B.paneOf(type), 'pick-' + type, 'add'); };

    // 1. Every signal at every frequency: Autoset shows whole waves that hold still, inside the screen.
    for (const kind of B.KINDS) for (const f of B.FREQS) {
        const b = bench({ sig: sig(kind.id), hz: freq(f) }); act(b, 'autoset');
        const [top, low] = heights(b), cycles = 10 * P.sweep(b.s, b.live) * b.live.f, where = kind.id + ' at ' + f + ' Hz';
        assert(P.crosses(b.s, b.live), 'Autoset does not trigger on ' + where);
        assert(top >= -.01 && low <= H + .01 && !shot(b).clipped.length, 'Autoset cuts off ' + where + ': ' + top + ' to ' + low);
        assert(low - top > 2 * H / 10, 'Autoset leaves the trace flat: ' + where);
        assert(cycles >= 2 && cycles <= 5.5, 'Autoset shows ' + cycles + ' patterns: ' + where);
    }
    // 2. The rise time, against a step by step simulation of the same stages.
    const rise = stages => {
        const dt = 1e-12, v = stages.map(() => 0); let t = 0, a = 0;
        for (; ; t += dt) { let u = 1; for (let i = 0; i < v.length; i++) { v[i] += (u - v[i]) * dt / stages[i]; u = v[i]; } if (!a && u >= .1) a = t; if (u >= .9) return t - a; }
    };
    const pole = hz => 1 / (2 * Math.PI * hz), source = 10e-9 / Math.log(9);
    for (const [over, stages, what] of [[{}, [source, pole(100e6)], '100 MHz'], [{ bwl: 1 }, [source, pole(20e6)], 'the 20 MHz limit'], [{ tip: 1, att: 1 }, [source, pole(6e6), pole(100e6)], 'a 1X probe']]) {
        const b = bench({ sig: sig('square'), ...over }); act(b, 'autoset'); add(b, 'rise'); sweepTo(b, 4e-8);
        near(number(read(b, 'Rise Time')) / rise(stages), 1, 'the rise time with ' + what, .01);
        sweepTo(b, 4e-4); assert.match(read(b, 'Rise Time'), /^under /, 'a slow sweep claims to know the rise time');
        sweepTo(b, 4e-8); act(b, 'set-fall-1'); assert.equal(read(b, 'Rise Time'), 'no rising edge');
    }
    // 3. Coupling. DC shows the average, AC takes it away.
    {
        const b = bench({ sig: sig('square'), off: 2 }), middle = () => { const [a, z] = heights(b); return (a + z) / 2; };
        act(b, 'autoset'); b.s.y0 = 0; b.s.v0 = b.live.volts.indexOf(1); again(b);
        near(middle(), H / 2 - 2 * H / 10, 'DC coupling puts the average in the wrong place', .01);
        act(b, 'badge1', 'set-cpl-1'); near(middle(), H / 2, 'AC coupling leaves the average in', .01);
        assert.match(b.run.msg, /average/);
    }
    // 4. The switch on the probe and the setting of the channel. Only the numbers change with the setting.
    {
        const b = bench({ sig: sig('square') }); add(b, 'pkpk');
        const right = number(read(b, 'Peak-to-Peak')), tall = heights(b);
        near(right, 2, 'the amplitude', .01);
        act(b, 'badge1', 'set-att-1'); near(number(read(b, 'Peak-to-Peak')) / .2, 1, 'a 10X probe with the channel at 1X', .01);
        near(heights(b)[0], tall[0], 'the setting changes the height of the trace', .001);
        act(b, 'set-att-0'); b.s.tip = 1; again(b); b.s.v0 = b.live.volts.length - 1; again(b);
        near(number(read(b, 'Peak-to-Peak')), 20, 'a 1X probe with the channel at 10X', .02);
    }
    // 5. The limit takes noise away and hides ringing.
    for (const name of ['noisy', 'ringing']) {
        const b = bench({ sig: sig(name) }); add(b, 'pkpk'); act(b, 'autoset'); if (name === 'ringing') sweepTo(b, 4e-8);
        const wide = number(read(b, 'Peak-to-Peak')); act(b, 'badge1', 'set-bwl-1'); const small = number(read(b, 'Peak-to-Peak'));
        assert(wide > 2.15 && small < wide - .1 && small > 1.95, name + ': ' + wide + ' V becomes ' + small + ' V');
        assert(P.crosses(b.s, b.live));
    }
    // 6. A burst needs holdoff. Its cycles all cross the level.
    {
        const b = bench({ sig: sig('burst') }); sweepTo(b, 1e-3);
        assert(lines(b).length > 1, 'the burst holds still without holdoff'); assert.match(P.note(b.s, b.run, b.live, []), /Holdoff/);
        act(b, 'badget', 'set-hold-1'); assert(lines(b).length > 1); assert.match(b.run.msg, /shorter than the sweep/);
        act(b, 'set-hold-2'); assert.equal(lines(b).length, 1, 'the burst does not hold still with holdoff');
        assert(!/Holdoff/.test(b.run.msg) || /still/.test(b.run.msg));
        act(b, 'set-hold-0', 'single'); assert.equal(lines(b).length, 1, 'Single / Seq draws several sweeps');
    }
    // 7. Level: out of the wave there is no trigger, and the push finds the middle, also with an offset.
    {
        const b = bench({ sig: sig('square'), off: 1.5 }); push(b, 'level'); near(P.levelOf(b.s, b.live), 1.5, 'the push of Level', .11);
        turn(b, 'level', 30); assert(!P.crosses(b.s, b.live)); assert(lines(b).length > 1); push(b, 'level'); assert.equal(lines(b).length, 1);
        act(b, 'set-fall-2'); assert.equal(lines(b).length, 2, 'Either does not show both edges');
    }
    // 8. No dead control, no broken value and no maker on the panel, with each signal and each menu.
    for (const kind of B.KINDS) {
        for (const id of Object.values(P.PANEL).flat()) {
            const b = bench({ sig: sig(kind.id) }), was = JSON.stringify([b.s, b.run.state, b.run.menu, b.run.power]);
            if (P.KNOBS[id]) turn(b, id, 1); else act(b, id);
            assert(b.run.msg || JSON.stringify([b.s, b.run.state, b.run.menu, b.run.power]) !== was, id + ' does nothing for ' + kind.id);
        }
        for (const menu of ['', 'ch', 't', 'h', 'cur', 'file', 'meas']) {
            const b = bench({ sig: sig(kind.id) }); add(b, 'freq'); b.run.menu = menu; if (menu === 'cur') b.s.cur = 1;
            const html = P.front(b.s, b.run, b.live), panel = html.split('<p class="below7">')[0];
            assert(!/undefined|NaN|\[object/.test(html), 'a broken value with ' + kind.id + ' and menu ' + menu);
            assert(!/tektronix|\btek\b|mso|keysight|rigol/i.test(panel), 'the name of a maker is on the instrument');
        }
    }
    // 9. Each task is open at its start and after a wrong step, and done after the right one.
    const RIGHT = { edge: b => { add(b, 'rise'); sweepTo(b, 4e-8); }, average: b => { act(b, 'badge1', 'set-cpl-1'); b.s.v0 = b.live.volts.indexOf(.05); b.s.y0 = 0; push(b, 'level'); }, burst: b => act(b, 'badget', 'set-hold-2'), tenth: b => act(b, 'badge1', 'set-att-0'), noise: b => act(b, 'badge1', 'set-bwl-1'), ring: b => { sweepTo(b, 2e-8); act(b, 'cursors'); b.s.ca = 520; b.s.cb = 645; } };
    const WRONG = { ring: b => { sweepTo(b, 2e-8); act(b, 'cursors'); }, edge: b => add(b, 'rise'), average: b => act(b, 'badge1', 'set-cpl-1'), burst: b => push(b, 'level'), tenth: b => turn(b, 'vscale', 3), noise: b => act(b, 'set-cpl-1') };
    assert.equal(B.TASKS.length, 6);
    for (const task of B.TASKS) {
        const done = b => task.done(b.s, b.run, b.live, shot(b)), start = () => bench(task.start);
        assert(!done(start()), 'task ' + task.id + ' is done before anyone did anything');
        const wrong = start(); WRONG[task.id](wrong); assert(!done(wrong), 'task ' + task.id + ' accepts a wrong step');
        const right = start(); RIGHT[task.id](right); assert(done(right), 'task ' + task.id + ' does not notice the right step');
    }
    // 10. Each task again, on both panels, with the keys and knobs that the panel shows at that moment. One task once accepted only the cursors of panel 1.
    {
        const shows = b => { const p = P.parts(b.s, b.run, b.live, []); return [p.bar, p.results, p.settings, p.menu, p.column, p.strip].join(''); }, on = (b, mark) => assert(shows(b).includes(mark), 'panel ' + (b.s.face + 1) + ' does not show ' + mark);
        const tap = (b, ...ids) => { for (const id of ids) { on(b, 'press7-' + id + '"'); act(b, id); } }, spin = (b, id, n) => { on(b, 'data-knob7="' + id + '"'); turn(b, id, n); }, sink = (b, id) => { on(b, 'push7-' + id + '"'); push(b, id); };
        const same = f => [f, f], WAYS = {
            edge: [b => { tap(b, 'measure', 'pane-time', 'pick-rise', 'add'); spin(b, 'hscale', 13); }, b => { tap(b, 'kmeasure', 'pick-rise', 'add'); spin(b, 'hscale', 13); }],
            average: same(b => { tap(b, 'badge1', 'set-cpl-1', 'close'); sink(b, 'level'); spin(b, 'vscale', 4); }), burst: same(b => tap(b, 'badget', 'set-hold-2')),
            ring: [b => { spin(b, 'hscale', 13); tap(b, 'cursors'); spin(b, 'a', 11); spin(b, 'b', -3); }, b => { spin(b, 'hscale', 13); tap(b, 'markers'); spin(b, 'mx', 22); sink(b, 'mx'); spin(b, 'mx', -5); }],
            tenth: same(b => tap(b, 'badge1', 'set-att-0')), noise: same(b => tap(b, 'badge1', 'set-bwl-1'))
        };
        for (const task of B.TASKS) for (const face of [0, 1]) {
            const b = bench({ ...task.start, face }), done = () => task.done(b.s, b.run, b.live, shot(b)), where = 'task ' + task.id + ' on panel ' + (face + 1);
            assert(!done(), where + ' is done at its start'); WAYS[task.id][face](b); assert(done(), where + ' cannot be solved: ' + P.note(b.s, b.run, b.live, shot(b).clipped));
            if (task.id === 'ring' && !face) { tap(b, 'badgec', 'set-cur-3'); assert(done(), where + ' refuses V&H Bars'); }
        }
    }
    // 11. Autoset names the level that it chose.
    for (const [over, says] of [[{ off: 3 }, / to 3 V,/], [{}, / to 0 V,/], [{ sig: sig('square'), off: -2 }, / to −2 V,/]]) { const b = bench(over); act(b, 'autoset'); assert.match(b.run.msg, says); assert(b.run.msg.includes(P.volts(P.levelOf(b.s, b.live)) + ','), 'Autoset names another level: ' + b.run.msg); }
    // 12. A push of Level finds the wave at each step of the Offset slider, also for the smallest signals.
    {
        const [, , min, max, step] = B.SLIDERS.find(k => k[0] === 'off'); let tried = 0;
        for (const kind of B.KINDS) for (const pp of [0, 1]) for (let k = 0; k <= Math.round((max - min) / step); k++) {
            const b = bench({ sig: sig(kind.id), pp, off: Number((min + k * step).toFixed(9)) }); push(b, 'level'); tried++;
            assert(P.crosses(b.s, b.live), 'a push of Level misses the ' + kind.id + ' of ' + B.PEAKS[pp] + ' V at ' + b.s.off + ' V');
        }
        assert(tried >= 200); for (const task of B.TASKS) { const n = ((task.start.off || 0) - min) / step; near(n, Math.round(n), 'the Offset slider has no step for ' + task.id); }
    }
    // 13. What looks right and is not: a burst that holds still by luck, a wrong probe, and a slower channel.
    for (const face of [0, 1]) {
        const find = id => B.TASKS.find(t => t.id === id) || B.SIX.find(t => t.id === id), open = (id, over = {}) => bench({ ...find(id).start, face, ...over }), done = (id, b) => find(id).done(b.s, b.run, b.live, shot(b)), hint = (id, b) => String(find(id).almost(b.s, b.run, b.live, shot(b)) || '');
        const lucky = open('burst'); assert(!hint('burst', lucky)); turn(lucky, 'hscale', 1); assert.equal(lines(lucky).length, 1); assert(!done('burst', lucky), 'the burst is held still without Holdoff'); assert.match(hint('burst', lucky), /by luck.*Holdoff/);
        const reset = open('burst'); act(reset, 'default'); assert(!done('burst', reset), 'Default Setup solves the burst');
        act(lucky, 'set-hold-1'); assert(done('burst', lucky), 'a Holdoff longer than the sweep does not count');
        const probe = open('volts', { tip: 1 }); assert(!done('volts', probe), 'a wave with wrong numbers is accepted'); assert.match(hint('volts', probe), /have to agree/); probe.s.att = 1; again(probe); assert(done('volts', probe) && !hint('volts', probe));
        const both = open('tenth', { tip: 1 }); assert(!done('tenth', both), 'a wave far above the screen is accepted'); assert.match(hint('tenth', both), /far too tall.*back to 10X/); turn(both, 'vscale', -2); assert(!shot(both).clipped.length && !done('tenth', both)); assert.match(hint('tenth', both), /agree, but a 1X probe slows fast edges down\. .*back to 10X/, 'a wave that fits is called too tall'); const ten = open('tenth'); assert.equal(P.perDiv(ten.s, ten.live, 0), .05); near(heights(ten)[1] - heights(ten)[0], 4 * H / 10, 'the wave of the task is not four divisions tall', .01);
        const wide = open('ring'); act(wide, face ? 'markers' : 'cursors'); sweepTo(wide, 1e-7); assert.match(hint('ring', wide), /further to the right/); sweepTo(wide, 2e-8); assert(!hint('ring', wide));
        for (const id of ['edge', 'rise']) for (const [over, says] of [[{ tip: 1, att: 1 }, /probe.*10X/], [{ bwl: 1 }, /20 MHz.*Full/]]) { const b = open(id, over); add(b, 'rise'); assert(!hint(id, b)); sweepTo(b, 4e-8); if (over.tip) { assert.equal(read(b, 'Rise Time'), 'clipped'); turn(b, 'vscale', -3); } assert(!done(id, b), id + ' is done with a reading of ' + read(b, 'Rise Time')); assert.match(hint(id, b), says); }
    }
    // A band of cycles comes with the way out of it.
    { const b = bench({ hz: freq(1e6) }), says = () => P.note(b.s, b.run, b.live, []); assert.match(says(), /into a band\. Turn Horizontal Scale to the right/); b.s.face = 1; assert.match(says(), /Turn the large Horizontal knob to the right/); b.s.hz = 0; again(b); assert.doesNotMatch(says(), /band/); }
    // 14. The first panel prints Rise Time, as its maker does. A trace saved by mistake leads on to the picture.
    {
        const b = bench({}); b.run.saveType = ''; act(b, 'measure', 'pane-time'); assert(/pick-rise"[^>]*>Rise Time</.test(P.parts(b.s, b.run, b.live, []).menu), 'the Measure menu has no Rise Time');
        act(b, 'close', 'save', 'stype-wave', 'savenow'); assert.match(b.run.msg, /press File, then Save As/); act(b, 'file', 'saveas', 'stype-pic', 'savenow'); assert.equal(b.run.shots, 1, 'File and Save As do not save a picture');
        act(b, 'comp'); assert.match(b.run.msg, /probe compensation in Lesson 10-1/);
    }
}

/** What the panel draws for each signal, frequency and sweep. */
function amount(P) {
    const B = P.Bench, sig = name => B.KINDS.findIndex(k => k.id === name);
    const bench = over => { const s = B.fresh(over), run = P.fresh(), b = { s, run, get live() { return B.live(s); } }; P.acquire(s, run, b.live); return b; };
    const lines = b => [...P.screen(b.s, b.run, b.live, W, H).svg.matchAll(/<path d="([^"]+)"[^>]*data-ch="1"/g)].map(m => m[1].slice(1).split('L').map(p => p.split(' ').map(Number)));
    // The amount of drawing. One move of the Frequency slider once asked for millions of points. The trace keeps its height, and a crowd of cycles is a filled band.
    for (const kind of B.KINDS) for (let hz = 0; hz < B.FREQS.length; hz++) for (let time = 0; time < B.live(B.fresh()).seconds.length; time++) {
        const b = bench({ sig: sig(kind.id), hz, time }), where = kind.id + ' at ' + B.FREQS[hz] + ' Hz and ' + b.live.seconds[time] + ' s per division', cycles = 10 * b.live.seconds[time] * b.live.carrier;
        // Count the rough need first, so that a drawing without a limit fails here and does not fill the memory.
        const all = lines(b), points = all.reduce((n, l) => n + l.length, 0); assert(points <= 20000, points + ' points for ' + where);
        const flat = all.flat(), y = flat.map(p => p[1]), own = b.live.shape[0], up = v => H / 2 - v * H / (10 * P.perDiv(b.s, b.live, 0));
        if (10 * b.live.seconds[time] * b.live.f >= 1 && kind.id !== 'noisy') for (const [got, want, what] of [[Math.min(...y), up(own.high), 'top'], [Math.max(...y), up(own.low), 'bottom']]) assert(Math.abs(got - want) <= 1, 'the ' + what + ' of the trace is at ' + got + ' px instead of ' + want + ', ' + where);
        if (cycles <= 2 * W || kind.id === 'burst') continue;
        const line = all[0], end = line.map(p => p[0]); near(Math.min(...end), 0, 'the band begins late, ' + where, 1); near(Math.max(...end) / W, 1, 'the band ends early, ' + where, .003);
        for (let x = 2; x < W - 2; x += 40) { const near2 = line.filter(p => Math.abs(p[0] - x) <= 1.2).map(p => p[1]); assert(Math.max(...near2) - Math.min(...near2) > .97 * (up(own.low) - up(own.high)), 'a gap in the band at ' + x + ', ' + where); }
    }
    {
        // The start picture: 960 steps, each on the sine of 1 kHz, 2 V from low to high, that rises through 0 V in the center.
        const line = lines(bench({}))[0]; assert.equal(line.length, W * 1.6 + 1, 'the start picture has other points');
        line.forEach(([x, y], j) => { assert(Math.abs(x - j / 1.6) < .006, 'a step of the start picture'); near(y, H / 2 - 2 * H / 10 * Math.sin(2 * Math.PI * 1000 * (j / 960 - .5) * 10 * 4e-4), 'the start picture at ' + x, 1e-4); });
    }
}

/** The second panel: other places, other names, the same instrument behind it. */
function second(P) {
    const B = P.Bench, texts = html => html.replace(/<[^>]*>/g, ' ');
    const lab = (live = rc(), rf = 0) => { const s = { ...P.setup(rf), rf, kind: 0, view: 0, face: 1 }, run = P.fresh(); P.acquire(s, run, live); return { s, run, live }; };
    const bench = over => { const s = B.fresh({ face: 1, ...over }), run = P.fresh(), b = { s, run, get live() { return B.live(s); } }; run.saveType = ''; P.acquire(s, run, b.live); return b; };
    const act = (b, ...ids) => { for (const id of ids) { P.press(id, b.s, b.run, b.live); P.acquire(b.s, b.run, b.live); } };
    const turn = (b, id, n) => { P.turn(id, n, b.s, b.run, b.live); P.acquire(b.s, b.run, b.live); };
    const push = (b, id) => { P.push(id, b.s, b.run, b.live); P.acquire(b.s, b.run, b.live); };
    const shot = b => P.screen(b.s, b.run, b.live, W, H), note = b => P.note(b.s, b.run, b.live, shot(b).clipped), waves = b => [...shot(b).svg.matchAll(/ d="([^"]+)"[^>]*data-ch=/g)].map(m => m[1]).join();
    const all = Object.values(P.PANELS[1]).flat(), state = b => JSON.stringify([b.s, { ...b.run, turns: 0, msg: 0, last: 0 }]);

    // 1. Every control once, with a name. No maker on the housing, one line about it below.
    assert(all.length === 37 && new Set(all).size === 37, 'the second panel has ' + all.length + ' controls');
    for (const make of [() => lab(), () => lab(amp(), 1), () => bench({ sig: 1 })]) for (const menu of ['', 'ch', 't', 'h', 'file', 'meas', 'save']) {
        const b = make(); b.run.menu = menu; b.s.cur = 3;
        const html = P.front(b.s, b.run, b.live), panel = html.split('<p class="below7">')[0], below = html.slice(panel.length), column = P.parts(b.s, b.run, b.live, []), own = column.column + column.strip;
        for (const c of all) assert.equal(own.split(P.KNOBS[c] ? 'data-knob7="' + c + '"' : 'data-action="press7-' + c + '"').length, 2, 'the second panel does not have ' + c + ' once');
        assert(!/tektronix|\btek\b|mso|keysight|rigol|infinii|\bhd3\b/i.test(panel), 'the name of a maker is on the second instrument');
        assert(/follows the Keysight HD3/.test(below) && /not made or endorsed by Keysight/.test(below) && !/Tektronix/.test(below), 'the line about the maker of the second panel is wrong');
        assert(!/undefined|NaN|\[object/.test(html), 'a broken value on the second panel with menu ' + menu);
        for (const m of panel.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)) assert(/aria-label="[^"]+"/.test(m[0]) || texts(m[1]).trim(), 'a key has no name: ' + m[0].slice(0, 120));
        for (const word of ['Run/Stop', 'Single', 'Auto Scale', 'Clear Display', 'Default Setup', 'Slope', 'Mode', 'Force', 'Wave Gen', 'Save Screen', 'Touch', 'Markers', 'Measure', 'Digital', 'Protocol Decode', 'Zoom', 'Entry', 'Level']) assert(texts(own).includes(word), 'the second panel has no ' + word);
        assert(!/Autoset|Single \/ Seq|Touch Off|Aux In|>Math<|>Bus</.test(own), 'a control of the first panel is on the second');
    }
    // 2. The switch changes the panel and nothing else.
    for (const make of [() => lab(), () => bench({ sig: 3 })]) {
        const b = make(); turn(b, 'hscale', 1); act(b, 'measure', 'add'); const kept = state(b), was = waves(b);
        b.s.face = 0; assert.equal(waves(b), was, 'the switch changes the signal'); b.s.face = 1; assert.equal(state(b), kept);
        const colors = [0, 1, 2, 3].map(i => P.tint({ face: 1 })[i]); assert.equal(new Set(colors).size, 4);
        // Yellow, green, blue, red. The largest share of each color says which it is.
        const top = c => { const [r, g, z] = [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)); return z > r && z > g ? 'blue' : g > r ? 'green' : g > 180 ? 'yellow' : 'red'; };
        assert.equal(colors.map(top).join(), 'yellow,green,blue,red', 'the channels have the wrong colors');
    }
    // 3. No dead control, and no name of the first panel in an answer.
    const foreign = /1\/Δt|Run \/ Stop|Single \/ Seq|Autoset|Normal mode|Touch Off|[Cc]ursors?\b|knobs A and B|2 Series|HORIZONTAL|VERTICAL|(?:Horizontal|Vertical) Scale/;
    for (const make of [() => lab(), () => lab(amp(), 1), () => bench({ sig: 1 }), () => bench({ sig: 5 })]) for (const before of [[], ['run'], ['mode'], ['touch'], ['markers'], ['kmeasure'], ['power']]) for (const id of all) {
        const b = make(); act(b, ...before); const was = state(b);
        if (P.KNOBS[id]) turn(b, id, 1); else act(b, id);
        assert(b.run.msg || state(b) !== was, id + ' does nothing after ' + before);
        for (const text of [note(b), shot(b).label]) assert(!foreign.test(text), id + ' answers with a name of the first panel: ' + text);
        if (P.KNOBS[id]) { push(b, id); assert(!foreign.test(note(b)), id + ', pushed: ' + note(b)); }
    }
    // The tasks name only controls that the chosen panel has. Its Trig’d lamp stands for a mode, so no text may call it the sign of a trigger.
    for (const job of [...B.TASKS, ...B.SIX]) for (const text of [job.text, job.why || '']) { const told = P.words({ face: 1 }, text); assert(!foreign.test(told) && !/Trig’d lamp|Ready lamp/.test(told), job.id + ' names a control of the first panel: ' + told); }
    // What the guide of the second instrument says: 1-2-5 steps for time too, the ground terminal below Probe Comp, only channel 1 on after Default Setup, no waiting time.
    {
        const b = bench(); push(b, 'hscale'); assert.match(note(b), /steps of the real knob are 1, 2 and 5/); push(b, 'hscale'); assert.match(note(b), /^Fine is off\./);
        push(b, 'vscale'); assert.doesNotMatch(note(b), /real knob/); act(b, 'power'); assert.doesNotMatch(note(b), /second/); act(b, 'power', 'gnd'); assert.match(note(b), /below Probe Comp/);
        act(b, 'set-bwl-1'); assert.match(note(b), /on the real instrument to 40 MHz/);
        act(b, 'default'); assert.match(note(b), /only channel 1 is on/); act(b, 'markers'); assert.doesNotMatch(note(b), /markers markers/);
        const first = bench({ face: 0 }); push(first, 'hscale'); assert.match(note(first), /the usual 1, 2 and 4/); act(first, 'power'); assert.match(note(first), /ten seconds/);
    }
    // 4. Markers: a push chooses the line, a turn moves it, and both together keep their distance.
    {
        const b = bench(), at = () => [b.s.ca, b.s.cb, b.s.ha, b.s.hb].join();
        turn(b, 'mx', 1); assert.match(note(b), /Press Markers/); act(b, 'markers'); assert.equal(b.s.cur, 3);
        const [a, c] = [b.s.ca, b.s.cb]; turn(b, 'mx', 3); assert(b.s.ca > a && b.s.cb === c && at().endsWith('300,700'), 'the X knob moves the wrong line'); assert.match(note(b), /X1/);
        push(b, 'mx'); turn(b, 'mx', -2); assert(b.s.cb < c); push(b, 'mx'); const gap = b.s.cb - b.s.ca; turn(b, 'mx', 99); assert.equal(b.s.cb - b.s.ca, gap); assert.equal(b.s.cb, 1000);
        const x = [b.s.ca, b.s.cb].join(); turn(b, 'my', 2); assert(b.s.ha > 300 && [b.s.ca, b.s.cb].join() === x, 'the Y knob moves the wrong line');
        for (const word of ['X1', 'X2', 'Y1', 'Y2', 'ΔX', 'ΔY']) assert(shot(b).svg.includes(word), 'the screen does not show ' + word);
    }
    // Single waits for a crossing in Auto mode too, and Force ends the wait. The user's guide says so on pages 32 and 161. The first panel takes a sweep.
    for (const make of [() => bench(), () => lab()]) {
        const b = make(), key = () => /class="([^"]*)" data-action="press7-single"/.exec(P.parts(b.s, b.run, b.live, []).column)[1]; turn(b, 'level', 20); assert.equal(b.s.tmode, 0);
        act(b, 'single'); assert.equal(b.run.state, 'wait', 'Single does not wait in Auto mode'); assert(key().includes('amber7'), 'the Single key is not yellow'); assert.match(note(b), /waits for a crossing in Auto mode too/);
        act(b, 'force'); assert.equal(b.run.state, 'stop', 'Force does nothing while Single waits'); assert(b.run.held && !b.run.held.good); assert.match(note(b), /Force took one sweep/); assert(!key().includes('amber7'));
        act(b, 'single'); push(b, 'level'); assert.equal(b.run.state, 'stop'); assert(b.run.held.good, 'Single does not take the crossing');
        act(b, 'run'); turn(b, 'level', 20); act(b, 'force'); assert.match(note(b), /Auto mode already/);
        const first = make(); first.s.face = 0; turn(first, 'level', 20); act(first, 'single'); assert.equal(first.run.state, 'stop'); assert.match(note(first), /Auto mode took one sweep/);
    }
    // Lights. Each key of a channel that is on is lit, a small light beside it shows the selected one, and no knob has a colored ring. The arrow beside Entry is lit while the knob can be used.
    {
        const b = bench({ on: 5, sel: 0 }), column = () => P.parts(b.s, b.run, b.live, []).column, lit = () => [...column().matchAll(/class="key7 chan7 ([^"]*)" data-action="press7-ch(\d)"[^>]*>\d<\/button><i class="led7( on7)?"/g)].map(m => [m[2], /lit7 chosen7/.test(m[1]), Boolean(m[3])].join());
        assert.deepEqual(lit(), ['1,true,true', '2,false,false', '3,true,false', '4,false,false'], 'the lights of the channel keys'); act(b, 'ch3'); assert.deepEqual(lit(), ['1,true,false', '2,false,false', '3,true,true', '4,false,false']);
        act(b, 'markers', 'kmeasure'); const rings = [...column().matchAll(/<circle r="22" fill="#0a1119" stroke="([^"]+)"/g)].map(m => m[1]); assert.equal(rings.length, 8); assert(rings.every(c => c === '#4a5665'), 'a knob of the second panel has a colored ring: ' + rings);
        const curl = () => /class="curl7( on7)?"/.exec(column()); assert(curl()[1], 'the arrow beside Entry is dark'); act(b, 'close'); assert(!curl()[1], 'the arrow beside Entry is always lit'); turn(b, 'entry', 1); assert.match(note(b), /curved arrow beside it is lit/);
        act(b, 'power'); assert(!/ on7|lit7/.test(column()), 'a light is on in standby');
        const first = { ...bench().s, face: 0 }; assert(/stroke="#ffda39"/.test(P.parts(first, b.run = P.fresh(), rc(), []).column), 'the first panel has lost its rings');
        act(b, 'ksetup'); assert.match(note(b), /horizontal, acquisition and display settings\./);
        const maker = P.parts(b.s, b.run, b.live, []).maker; for (const fact of [/only the Level knob/, /eight divisions from bottom to top/]) assert.match(maker, fact);
    }
    // 5. Slope and Mode with their lamps.
    {
        const b = bench(), lamps = () => [...P.parts(b.s, b.run, b.live, []).column.matchAll(/<span class="(on7)?">(Rising|Falling|Auto|Trig’d)/g)].filter(m => m[1]).map(m => m[2]).join();
        assert.equal(lamps(), 'Rising,Auto'); act(b, 'slope'); assert.equal(lamps(), 'Falling,Auto'); act(b, 'mode'); assert.equal(lamps(), 'Falling,Trig’d'); assert.match(note(b), /Trig’d mode/); act(b, 'slope'); assert.equal(b.s.fall, 0);
    }
    // 6. The six jobs. On both panels each is open at its start and after a wrong step, and done after the steps in the table.
    const same = f => [f, f], RIGHT = {
        level: same(b => push(b, 'level')), volts: same(b => turn(b, 'vscale', 2)), time: same(b => turn(b, 'hscale', 5)),
        rise: [b => { act(b, 'measure', 'src-0', 'pane-time', 'pick-rise', 'add'); turn(b, 'hscale', 13); }, b => { act(b, 'kmeasure', 'pick-rise', 'src-0', 'add'); turn(b, 'hscale', 13); }],
        lines: [b => { act(b, 'cursors'); turn(b, 'a', -2); turn(b, 'b', 3); }, b => { act(b, 'markers'); turn(b, 'mx', -5); push(b, 'mx'); turn(b, 'mx', 5); }],
        save: [b => act(b, 'save', 'stype-pic', 'savenow'), b => act(b, 'savescreen')]
    }, WRONG = { level: b => turn(b, 'level', 2), volts: b => turn(b, 'vscale', -1), time: b => turn(b, 'hscale', 1), rise: b => { act(b, 'measure', 'pick-rise', 'add'); }, lines: b => act(b, 'cursors'), save: b => { b.run.menu = 'save'; act(b, 'stype-wave', 'savenow'); } };
    assert.equal(B.SIX.length, 6);
    for (const job of B.SIX) for (const face of [0, 1]) {
        const start = () => bench({ ...job.start, face }), done = b => job.done(b.s, b.run, b.live, shot(b)), where = job.id + ' on panel ' + (face + 1);
        assert(!done(start()), where + ' is done at its start'); assert(job.why && job.why.length > 30, where + ' ends without an explanation');
        if (job.id === 'level') assert(shot(start()).svg.includes('data-level'), 'the job speaks of a triangle that is not on the screen');
        const wrong = start(); WRONG[job.id](wrong); assert(!done(wrong), where + ' accepts a wrong step');
        const right = start(); RIGHT[job.id][face](right); assert(done(right), where + ' does not notice the right steps: ' + note(right));
        assert(job.way[face].length > 8 && (job.id !== 'rise' || job.way[face].includes('Rise Time')), 'the table does not name the entry Rise Time');
    }
}

/** A link in another lesson can open a task. The lesson behind it has to offer this task. */
function links(P) {
    const folder = path.join(ROOT, 'lessons'), read = file => fs.readFileSync(path.join(folder, file), 'utf8'), from = new Set();
    for (const dir of fs.readdirSync(folder)) for (const file of fs.statSync(path.join(folder, dir)).isDirectory() ? fs.readdirSync(path.join(folder, dir)) : []) for (const [tag, id] of read(dir + '/' + file).matchAll(/<a\b[^>]*data-scope-job="([^"]*)"[^>]*>/g)) {
        const to = /href="#(module-\d+\/lesson-\d+)"/.exec(tag); assert(to, 'a link to a task leads nowhere: ' + tag);
        const one = P.Bench.SIX.some(t => t.id === id); assert(one || P.Bench.TASKS.some(t => t.id === id), 'no task ' + id); assert(new RegExp(one ? 'six: ' : "tasks: \\[[^\\]]*'" + id + "'").test(read(to[1] + '.html')), to[1] + ' does not offer ' + id); from.add(dir + '/' + file);
    }
    assert(from.size >= 3, 'only ' + from.size + ' lessons lead to a task on the panel');
}

/** The panel in its lesson, without a browser: the button for the first scope, the line above the panel and the answer below it. */
function onPage(P) {
    const B = P.Bench, open = file => {
        // This runs the line of the lesson that puts the panel there.
        const call = /^\s*ScopeBench\.mount\(.*\);$/m.exec(fs.readFileSync(path.join(ROOT, 'lessons', file), 'utf8').replace(/\r\n/g, '\n')), parts = {}, at = P.made.length; assert(call, file + ' has no panel');
        new Function('ScopeBench', 'document', call[0])(B, { getElementById: id => parts[id] = parts[id] || element() });
        const host = parts['scope-bench']; return { host, next: P.made[at], line: () => host.querySelector('.job7').textContent, says: () => host.querySelector('.condition5').textContent, tap: (...ids) => { for (const action of ids) host.tap('button[data-action]', { action }); } };
    };
    // The button for the first scope stands before the tasks, only where the six jobs are.
    const ten = open('module-10/lesson-01.html'), debug = open('module-24/lesson-11.html');
    assert.match(ten.host.innerHTML, /^<div class="jobs7"[^>]*><button type="button" data-first7>First scope\? Start here<\/button><button[^>]*data-job7="edge"/, 'Lesson 10-1 has no button for the first scope before its tasks');
    assert(debug.host.innerHTML.includes('data-job7="ring"') && !debug.host.innerHTML.includes('data-first7'), 'Lesson 24-11 offers six jobs that it does not have');
    assert(!P.front(P.setup(0), P.fresh(), rc()).includes('data-first7'), 'the lab offers six jobs that it does not have');
    // From this button through all jobs on both panels. The line above names the place of the control and at the end what happened. The answer below says it too, because on a phone the line above is out of view.
    const many = (n, id) => Array(n).fill(id), STEPS = {
        level: [['push7-level'], ['push7-level']], volts: [many(2, 'turn7-vscale-cw'), many(2, 'turn7-vscale-cw')], time: [many(5, 'turn7-hscale-cw'), many(5, 'turn7-hscale-cw')],
        rise: [['press7-measure', 'press7-src-0', 'press7-pane-time', 'press7-pick-rise', 'press7-add', ...many(13, 'turn7-hscale-cw')], ['press7-kmeasure', 'press7-pick-rise', 'press7-src-0', 'press7-add', ...many(13, 'turn7-hscale-cw')]],
        lines: [['press7-cursors', ...many(2, 'turn7-a-ccw'), ...many(3, 'turn7-b-cw')], ['press7-markers', ...many(5, 'turn7-mx-ccw'), 'push7-mx', ...many(5, 'turn7-mx-cw')]], save: [['press7-save', 'press7-stype-pic', 'press7-savenow'], ['press7-savescreen']]
    };
    ten.host.tap('[data-first7]');
    for (const job of B.SIX) for (const face of [0, 1]) {
        const what = job.id + ' on panel ' + (face + 1); if (job !== B.SIX[0] || face) ten.next.on.click[0]();
        assert.equal(ten.line(), P.words({ face }, job.text) + ' Where: ' + job.way[face], 'the line above the panel does not say where the control is: ' + what);
        assert.doesNotMatch(ten.says(), /Both Vertical knobs/, 'the line below the panel names other knobs: ' + what);
        ten.tap(...STEPS[job.id][face]);
        assert.equal(ten.line(), 'Done. ' + job.why, what + ' ends without its explanation'); assert(ten.says().startsWith('Task done. ' + P.words({ face }, job.why)), 'the answer below the panel does not explain ' + what + ': ' + ten.says());
    }
    assert.match(ten.says(), /All six jobs are done on both panels/);
    // A link with the name of a job opens it where the six jobs are, and nowhere else.
    const follow = scopeJob => { for (const f of P.heard) f({ target: { closest: () => ({ dataset: { scopeJob } }) } }); };
    follow('level'); assert(open('module-10/lesson-01.html').line().startsWith(B.SIX[0].text), 'a link does not open the first job'); follow('level'); assert.equal(open('module-24/lesson-11.html').line(), '');
    // On a phone, an open menu pushes the knobs of the next view down. Only Measure stays, because the Entry knob needs it.
    const s = B.fresh(), run = P.fresh(), drive = P.drive(element(), { s: () => s, run: () => run, live: () => B.live(s) });
    for (const [key, view, left] of [['badge1', 3, ''], ['badge1', 1, 'ch'], ['measure', 3, 'meas']]) { run.menu = ''; drive.control('press7', key); drive.control('view7', view); assert.equal(run.menu, left, 'the menu of ' + key + ' in view ' + view); }
}

/** The numbers and the advice in the text of the lessons. */
function told(swap = t => t) {
    const folder = path.join(ROOT, 'lessons'), plain = t => t.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ');
    const read = file => swap(fs.readFileSync(path.join(folder, file), 'utf8').replace(/\r\n/g, '\n')), ten = plain(read('module-10/lesson-01.html')), debug = plain(read('module-24/lesson-11.html'));
    // The rise times come from the panel, the rule from its formula. Signals and panel are checked above.
    const P = load(), B = P.Bench, reading = over => { const s = B.fresh({ sig: B.KINDS.findIndex(k => k.id === 'square'), time: 1, ...over }), run = P.fresh(); P.acquire(s, run, B.live(s)); return P.measured('rise', 0, s, run, []); };
    const full = reading({}), slow = reading({ bwl: 1 }), one = reading({ tip: 1, att: 1 }), rule = (t, hz) => Number(Math.sqrt(parseFloat(t) ** 2 - (Math.round(3500 / hz * 100) / 1000) ** 2).toPrecision(3));
    assert(ten.includes('The edge that read ' + full + ' now reads ' + one + '.'), 'Lesson 10-1 names other rise times than the panel: ' + full + ', ' + one);
    assert(ten.includes('From the reading of ' + full + ' it gives ' + rule(full, 100) + ' ns instead of 10 ns.') && ten.includes('it turns ' + slow + ' into ' + rule(slow, 20) + ' ns.'), 'the rule with the squares gives ' + rule(full, 100) + ' and ' + rule(slow, 20) + ' ns');
    for (const text of [ten, debug]) assert(/2,000 samples/.test(text) && /[Aa]liasing/.test(text) && /not load the circuit/.test(text), 'a lesson does not say what the panel leaves out');
    for (const fact of [/Scale knobs have small waves/, /words with Push are our help/, /trigger level on the left/]) assert.match(ten, fact);
    // Resonance of a lead with the tip of a probe, in MHz. The tip is the series connection of trimmer and cable.
    const ring = (nH, pF) => Math.round(1e3 / (2 * Math.PI * Math.sqrt(nH * pF * 1e-3)) ), tip = 115 * (115 / 9) / (115 + 115 / 9);
    assert.equal(tip.toFixed(1), '11.5'); assert(debug.includes('the tip has about 11.5 pF, and 100 nH rings near ' + ring(100, tip) + ' MHz'), 'Lesson 24-11 does not say what the cable does: ' + ring(100, tip));
    assert(Math.abs(ring(150, 10) - 130) < 1 && /150 nH and rings near 130 MHz with the 10 pF/.test(B.TASKS.find(t => t.id === 'ring').why), 'the answer about the ringing names another lead');
    // A slower sweep lowers the sample rate. So no lesson may give it as the cure for an alias, and no lesson may call a frequency too high for a scope that passes it.
    let rows = 0;
    for (const dir of fs.readdirSync(folder)) for (const file of fs.statSync(path.join(folder, dir)).isDirectory() ? fs.readdirSync(path.join(folder, dir)) : []) {
        const text = read(dir + '/' + file);
        for (const [part] of text.matchAll(/<(tr|li|p)\b[^>]*>[\s\S]*?<\/\1>/g)) if (/alias/i.test(part)) { rows++; assert(!/\b(increase|raise|more|longer|slower)( the)? (time ?\/ ?div|time per division|time ?base|sweep)/i.test(part), dir + '/' + file + ' cures an alias with a slower sweep: ' + plain(part)); }
        for (const [, scope, rest] of text.matchAll(/On a (\d+)&nbsp;MHz scope([\s\S]*?)<\/script>/g)) for (const [, f] of rest.replace(/' \+\s*'/g, '').matchAll(/(\d+)&nbsp;MHz[^.]{0,30}above the scope/g)) assert(Number(f) > Number(scope), dir + '/' + file + ' says that ' + f + ' MHz is above ' + scope + ' MHz');
    }
    assert(rows > 10, 'only ' + rows + ' passages about aliasing');
}

/** Every class of the panel belongs to it. styles.css once widened the channel keys, because both used the name c2. */
function names(P) {
    const s = { ...P.setup(0), view: 0, kind: 0, rf: 0, math: 1, cur: 1, on: 15 }, run = P.fresh(), live = rc();
    P.acquire(s, run, live);
    const page = [0, 1].map(face => P.front({ ...s, face }, run, live) + ['ch', 'h', 't', 'cur', 'file', 'meas', 'save'].map(menu => P.parts({ ...s, face }, { ...run, menu }, live, []).menu).join('')).join('');
    const used = new Set([...page.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/)).filter(Boolean));
    assert(used.size > 40, 'the panel shows only ' + used.size + ' class names');
    const lessons = fs.readFileSync(path.join(ROOT, 'assets', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const name of used) assert(!new RegExp('\\.' + name + '(?![\\w-])').test(lessons), 'assets/styles.css has a rule for .' + name + ' too');
}

/** The same panel in the lessons: every task can be solved by hand, and the answer is in view on a phone. */
async function inLessons(app, at) {
    const press = id => async page => page.click('.scope7 [data-action="press7-' + id + '"]');
    // On a phone, a control of the panel stands in its own view.
    const spin = (knob, view, n) => async (page, phone) => {
        if (phone) await page.click('.scope7 [data-action="view7-' + view + '"]');
        for (let i = 0; i < Math.abs(n); i++) await page.click('.scope7 [data-action="turn7-' + knob + (n > 0 ? '-cw' : '-ccw') + '"]');
    };
    const hit = (id, view) => async (page, phone) => { if (phone) await page.click('.scope7 [data-action="view7-' + view + '"]'); await page.click('.scope7 [data-action="' + id + '"]'); };
    const S = async (page, phone) => { if (phone) await page.click('.scope7 [data-action="view7-1"]'); };
    const WAY = {
        edge: [press('measure'), press('pane-time'), press('pick-rise'), press('add'), spin('hscale', 4, 12)],
        average: [press('badge1'), press('set-cpl-1'), press('close'), hit('push7-level', 3), spin('vscale', 5, 4)],
        burst: [press('badget'), press('set-hold-2')],
        tenth: [press('badge1'), press('set-att-0')],
        noise: [press('badge1'), press('set-bwl-1')],
        ring: [spin('hscale', 4, 13), S, press('cursors'), hit('push7-a', 2), hit('push7-b', 2), async page => { for (const [id, n] of [['a', 'ArrowRight'], ['b', 'ArrowLeft']]) { const [from, to] = id === 'a' ? [300, 520] : [700, 648]; for (let i = 0; i < Math.abs(to - from) / 2; i++) await page.press('.scope7 [data-knob7="' + id + '"]', n); } }]
    };
    // What a reader cannot see on a phone when the trace stands at the top of the window. Each part has to be there, inside the window and not under something else.
    const lost = (page, want) => page.evaluate(want => {
        document.querySelector('.scope7 #trace5').scrollIntoView({ block: 'start' });
        return want.filter(sel => { const el = document.querySelector('.scope7 ' + sel), r = el && el.getBoundingClientRect(); return !r || !r.width || !r.height || [r.top + 2, (r.top + r.bottom) / 2, r.bottom - 2].some(y => { const hit = document.elementFromPoint(r.left + r.width / 2, y); return !hit || !el.contains(hit); }); });
    }, want);
    // The reader turns the knob until the reading no longer says "under". So the trace, the number and the knob have to be in view together, step by step. When the job is done, the answer may take the place of the knob.
    const readable = async page => {
        const bad = [];
        for (const [face, knobs, menu, steps] of [[0, 4, ['measure', 'src-0', 'pane-time', 'pick-rise', 'add'], 13], [1, 2, ['kmeasure', 'pick-rise', 'src-0', 'add'], 13]]) {
            await page.click('[data-six7="rise' + face + '"]'); await page.click('.scope7 [data-action="view7-' + (face ? 5 : 1) + '"]');
            for (const id of menu) await press(id)(page); await page.click('.scope7 [data-action="view7-' + knobs + '"]');
            for (let i = 0; i <= steps; i++) {
                if (i) await page.click('.scope7 [data-action="turn7-hscale-cw"]');
                const solved = /^Task done\. /.test(await page.textContent('.says7')), gone = await lost(page, ['#trace5', '.meas7'].concat(solved ? [] : ['[data-turn="hscale"]']));
                if (gone.length) bad.push('panel ' + (face + 1) + ', step ' + i + ': ' + gone.join(' and '));
            }
            assert.match(await page.textContent('.says7'), /^Task done\. /, 'the edge is not timed on panel ' + (face + 1));
        }
        return bad;
    };
    for (const [lesson, tasks] of [['module-10/lesson-01', ['edge', 'average', 'burst', 'tenth', 'noise']], ['module-24/lesson-11', ['ring', 'tenth', 'noise']]]) for (const [width, height] of [[1280, 900], [1043, 900], [390, 664]]) {
        const page = await app.newPage({ viewport: { width, height } }), errors = [], phone = width < 700, where = lesson + ' at ' + width + ' px';
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(at + lesson); await page.waitForSelector('.scope-host #trace5 path');
        assert.deepEqual(await page.$$eval('[data-job7]', all => all.map(b => b.dataset.job7)), tasks, 'the tasks of ' + where);
        assert.equal(await page.locator('[data-first7]:visible').count(), lesson === 'module-10/lesson-01' ? 1 : 0, 'the button for the first scope in ' + where);
        const size = () => page.$eval('.scope7', el => el.offsetHeight), tall = await size();
        await page.waitForTimeout(400); assert.equal(await size(), tall, 'the panel keeps growing in ' + where);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, where + ' slides to the side');
        // While the panel goes on below the window, the line with the answer stands at the lower edge and nothing shows below it.
        const foot = () => page.evaluate(() => { document.querySelector('.scope7').scrollIntoView({ block: 'start' }); const r = document.querySelector('.says7').getBoundingClientRect(), free = innerHeight - r.bottom; return document.querySelector('.scope7').getBoundingClientRect().bottom > innerHeight ? free : 0; });
        assert(Math.abs(await foot()) <= 1, 'the line with the answer stands ' + Math.round(await foot()) + ' px above the lower edge in ' + where);
        if (phone) { const old = await page.addStyleTag({ content: '.scope-host .says7{bottom:0 !important}' }); assert(await foot() > 8, 'the check of the lower edge does not notice the old rule in ' + where); await old.evaluate(e => e.remove()); }
        for (const id of tasks) {
            await page.click('[data-job7="' + id + '"]');
            assert(await page.isVisible('.job7') && !await page.$('[data-job7="' + id + '"].done7'), id + ' is done at its start in ' + where);
            for (const step of WAY[id]) await step(page, phone);
            if (phone && id === 'edge') assert(await page.isVisible('.scope7 .meas7'), 'the reading is hidden beside the knob in ' + where);
            assert(await page.$('[data-job7="' + id + '"].done7'), id + ' is not noticed in ' + where + ': ' + await page.textContent('.says7'));
            const line = await page.$eval('.says7', el => { const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { text: el.textContent, inView: r.top >= 0 && r.bottom <= innerHeight + 1, free: el === top || el.contains(top) }; });
            assert.match(line.text, /^Task done\. /);
            if (phone) assert(line.inView && line.free, 'the answer to ' + id + ' is out of sight in ' + where);
        }
        // The signal below the panel: a slider, a list and the switch on the probe change the screen.
        const label = () => page.getAttribute('#trace5', 'aria-label') , path = () => page.getAttribute('#trace5 [data-ch="1"]', 'd');
        for (const [k, v] of [['sig', '1'], ['hz', '1'], ['pp', '2'], ['off', '1'], ['tip', '1']]) {
            const was = [await label(), await path()].join();
            await page.$eval('[data-signal7="' + k + '"]', (el, to) => { el.value = to; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
            assert.notEqual([await label(), await path()].join(), was, k + ' does not change the screen in ' + where);
        }
        // The same six jobs on both panels. The table starts the first one, the button below the panel leads on.
        if (lesson === 'module-10/lesson-01') {
            const steps = (...all) => async (p, small) => { for (const step of all) await step(p, small); };
            const TWICE = {
                level: [hit('push7-level', 3), hit('push7-level', 3)], volts: [spin('vscale', 5, 2), spin('vscale', 4, 2)], time: [spin('hscale', 4, 5), spin('hscale', 2, 5)],
                rise: [steps(S, press('measure'), press('src-0'), press('pane-time'), press('pick-rise'), press('add'), spin('hscale', 4, 13)), steps(hit('press7-kmeasure', 5), press('pick-rise'), press('src-0'), press('add'), spin('hscale', 2, 13))],
                lines: [steps(S, press('cursors'), spin('a', 2, -2), spin('b', 2, 3)), steps(hit('press7-markers', 5), spin('mx', 5, -5), hit('push7-mx', 5), spin('mx', 5, 5))],
                save: [steps(hit('press7-save', 6), press('stype-pic'), press('savenow')), hit('press7-savescreen', 6)]
            };
            assert.equal(await page.textContent('.count7'), '0 of 12 done'); let count = 0;
            for (const id of Object.keys(TWICE)) for (const face of [0, 1]) {
                if (!count) await page.click('[data-six7="level0"]'); else await page.click('.next7');
                const what = id + ' on panel ' + (face + 1) + ' in ' + where, button = '[data-six7="' + id + face + '"]';
                assert.equal(await page.getAttribute('.scope7', 'data-face7'), String(face), what); assert.equal(await page.textContent(button), 'Try it', what + ' is done at its start');
                const top = await page.$eval('.job7', el => el.getBoundingClientRect().top); assert(top >= 0 && top < 300, 'the task is out of view: ' + what + ', ' + top);
                assert(await page.isHidden('.next7'), 'the way on is open too early: ' + what);
                await TWICE[id][face](page, phone);
                assert.equal(await page.textContent(button), 'Done. Again?', what + ' is not noticed: ' + await page.textContent('.says7')); assert.equal(await page.textContent('.count7'), ++count + ' of 12 done');
                const line = await page.$eval('.says7', el => { const r = el.getBoundingClientRect(); return { text: el.textContent, inView: r.top >= 0 && r.bottom <= innerHeight + 1 }; });
                assert.match(line.text, /^Task done\. /); assert(line.inView, 'the answer is out of sight: ' + what);
            }
            assert.match(await page.textContent('.says7'), /All six jobs are done on both panels/); assert(await page.isHidden('.next7'));
            for (const [name, w, h] of await page.$$eval('.six7 button, .faces7 button', all => all.map(e => [e.textContent, e.getBoundingClientRect().width, e.getBoundingClientRect().height]))) assert(w >= 43.9 && h >= 43.9, name + ' is too small: ' + w + ' by ' + h);
            const thin = await page.$$eval('.six7 :is(td,th)', all => all.filter(e => e.getClientRects().length).map(e => [e.textContent.slice(0, 24), Math.round(e.getBoundingClientRect().width), e.scrollWidth - e.clientWidth]).filter(([, w, over]) => w < 110 || over > 1));
            assert.deepEqual(thin, [], 'columns of the table that are too narrow in ' + where);
            const rows = await page.$$eval('.six7 tr', all => all.map(e => e.getBoundingClientRect().height)); assert(Math.max(...rows) < 600, 'a row of the table is ' + Math.max(...rows) + ' pixels high');
        }
        const small = await page.$$eval('.scope-host *', all => all.filter(e => !e.childElementCount && e.textContent.trim() && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 9).map(e => e.textContent));
        assert.deepEqual(small, [], 'letters below 9 pixels in ' + where);
        if (phone) for (const [name, w, h] of await page.$$eval('.jobs7 button, .source7 select, .source7 input', all => all.map(e => [e.textContent.slice(0, 20) || e.dataset.signal7, e.getBoundingClientRect().width, e.getBoundingClientRect().height]))) assert(w >= 43.9 && h >= 43.9, name + ' is too small for a finger: ' + w + ' x ' + h);
        assert.deepEqual(errors, [], where); await page.close();
    }
    // The reading beside the knob on a phone. The same check has to fail without the rule of the style sheet that shows it there.
    const sheet = fs.readFileSync(path.join(ROOT, 'assets', 'study.css'), 'utf8').replace(/\r\n/g, '\n'), rule = /^\.scope-host[^\n]*\.results7:has\(\.meas7\)\{[^\n]*\n/m; assert(rule.test(sheet), 'the planted mistake does not fit: ' + rule);
    for (const planted of [false, true]) {
        const page = await app.newPage({ viewport: { width: 390, height: 664 } }); if (planted) await page.route('**/assets/study.css*', r => r.fulfill({ contentType: 'text/css', body: sheet.replace(rule, '') }));
        await page.goto(at + 'module-10/lesson-01'); await page.waitForSelector('.scope-host #trace5 path'); const bad = await readable(page);
        if (planted) assert(bad.length >= 2 && bad.every(b => b.includes('.meas7')), 'the checks do not notice a reading that is hidden on a phone: ' + bad); else assert.deepEqual(bad, [], 'out of view on a phone while the knob is turned');
        await page.close();
    }
    // A link in another lesson opens the right task, with the panel in view.
    for (const [lesson, id, target] of [['module-24/lesson-10', 'burst', 'module-10/lesson-01'], ['module-10/lesson-14', 'ring', 'module-24/lesson-11'], ['module-01/lesson-01', 'level', 'module-10/lesson-01']]) for (const [width, height] of [[1280, 900], [390, 664]]) {
        const page = await app.newPage({ viewport: { width, height } }), what = id + ' from ' + lesson + ' at ' + width + ' px';
        await page.goto(at + lesson); await page.waitForSelector('[data-scope-job="' + id + '"]', { state: 'attached' });
        await page.$eval('[data-scope-job="' + id + '"]', a => { for (let d = a.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; }); await page.click('[data-scope-job="' + id + '"]');
        await page.waitForSelector('.scope-host #trace5 path'); await page.waitForTimeout(900); assert(page.url().endsWith(target), what + ' leads to ' + page.url());
        if (id === 'level') assert.match(await page.textContent('.job7'), /^You see several pale waves/, what + ' does not start the job'); else assert.equal(await page.getAttribute('[data-job7="' + id + '"]', 'aria-pressed'), 'true', what + ' does not start the task');
        const top = await page.$eval('.job7', el => el.getBoundingClientRect().top); assert(top >= 0 && top < 300, what + ': the task is out of view, ' + top);
        await page.close();
    }
    console.log('PASS - the panel in the lessons: 8 tasks and the six jobs on both panels at three widths, solved with the controls.');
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
    // The second panel, after the figure of the front panel in the user's guide of the HD3 Series.
    const ORDER2 = [
        ['.glass7', '.column7', 'left'], ['.glass7', '.strip7', 'above'], ['.column7', '.strip7', 'above'],
        ['.k7-run', '.k7-hor', 'above'], ['.k7-hor', 'autoset', 'above'], ['autoset', '.k7-trig', 'above'], ['.k7-trig', 'wavegen', 'above'], ['wavegen', '.k7-mark', 'above'], ['.k7-mark', 'kmeasure', 'above'], ['kmeasure', '.k7-vert', 'above'],
        ['run', 'single', 'left'], ['hscale', 'zoomk', 'left'], ['zoomk', 'hpos', 'left'], ['autoset', 'clear', 'left'], ['clear', 'default', 'left'],
        ['slope', 'mode', 'left'], ['slope', 'entry', 'above'], ['mode', 'level', 'above'], ['entry', 'force', 'left'], ['force', 'level', 'left'],
        ['wavegen', 'savescreen', 'left'], ['savescreen', 'touch', 'left'], ['my', 'markers', 'left'], ['markers', 'mx', 'left'], ['kmeasure', 'digital', 'left'], ['digital', 'decode', 'left'],
        ['ch1', 'ch2', 'above'], ['ch2', 'ch3', 'above'], ['ch3', 'ch4', 'above'], ['ch1', 'vscale', 'left'], ['ch4', 'vpos', 'left'], ['vscale', 'vpos', 'above'],
        ['power', 'in1', 'left'], ['in1', 'in2', 'left'], ['in2', 'comp', 'left'], ['comp', 'gnd', 'above'], ['comp', 'in3', 'left'], ['gnd', 'in3', 'left'], ['in3', 'in4', 'left'], ['in4', 'usb1', 'left'], ['usb1', 'usb2', 'left'],
    ];
    const VIEW2 = { 2: 'hscale', 3: 'level', 4: 'ch3', 5: 'mx', 6: 'savescreen', 7: 'usb2' };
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
            // The switch above the instrument brings the second panel. The settings and the traces stay.
            const settings = async () => [await badge('badge1'), await badge('badge2'), await badge('badgeh'), await page.locator('#trace5 [data-ch="1"]').first().getAttribute('d')].join('|');
            if (phone) await page.locator('[data-action="view7-1"]').click();
            const first = (await settings()).split('|').slice(0, 3).join(); await page.locator('[data-action="face7-1"]').click(); assert.equal((await settings()).split('|').slice(0, 3).join(), first, 'the switch changes a setting' + where);
            assert.equal(await page.locator('[data-action="face7-1"]').getAttribute('aria-pressed'), 'true'); await tidy('the second panel');
            assert.doesNotMatch(await page.locator('[data-hint7]').innerText(), /VERTICAL/, 'the hint names a place of the first panel' + where);
            if (!phone) assert(await page.locator('.scope7').evaluate(el => el.offsetHeight) <= 780, 'the second panel is too tall for the answer below it' + where);
            if (!phone) for (const [one, two, how] of ORDER2) {
                const a = await box(one), b = await box(two); assert(a && b, 'not found on the second panel: ' + one + ' or ' + two + where);
                assert(how === 'left' ? a.r <= b.l + 1 : a.b <= b.t + 1, one + ' does not stand ' + how + ' of ' + two + ' on the second panel' + where);
            }
            if (phone) {
                for (let v = 1; v <= 7; v++) {
                    await page.locator('[data-action="view7-' + v + '"]').click(); await tidy('the second panel, view ' + v);
                    for (const [n, id] of Object.entries(VIEW2)) assert.equal(Boolean(await box(id)), Number(n) === v, 'view ' + v + ' and ' + id + ' of the second panel' + where);
                }
                await page.locator('[data-action="view7-0"]').click(); await tidy('the map of the second panel'); await page.locator('[data-zone7="3"]').click();
                assert.equal(await page.locator('[data-action="view7-3"]').getAttribute('aria-pressed'), 'true', 'the map of the second panel leads nowhere' + where);
                await page.locator('[data-action="view7-1"]').click();
            }
            for (const id of ['kmeasure', 'markers']) { await page.locator('[data-part7="column"] [data-action="press7-' + id + '"]').evaluate(k => k.click()); await tidy('the second panel with ' + id); }
            await page.locator('[data-part7="column"] [data-action="press7-markers"]').evaluate(k => k.click());
            await page.locator('[data-action="face7-0"]').click(); assert.equal((await settings()).split('|').slice(0, 3).join(), first, 'the way back changes a setting' + where);
            if (phone) await page.locator('[data-action="view7-4"]').click();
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
        await inLessons(app, at.replace(/#.*/, '#'));
        console.log('PASS - the panel on the page: ' + seen + ' states at four widths, ' + (ORDER.length + ORDER2.length) + ' places as on the two real panels, keyboard, dragging, menus, saved settings.');
    } finally { await app.close(); server.close(); }
}

instrument(load());
names(load());
signals(load());
second(load());
links(load());
onPage(load());
told();
amount(load());
// Each planted mistake has to be found. A name at the end is the only part that is tried, which saves time.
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
    ['s.cpl ? average : 0', '0', 'AC coupling that keeps the average'],
    ['s.bwl ? LIMIT : FULL', 'FULL', 'a bandwidth limit without effect'],
    ['(s.att ? .1 : 1)', '1', 'an attenuation setting without effect'],
    ['tip ? [pole(SLOW)] : []', '[]', 'a 1X probe as fast as a 10X probe'],
    ['Math.max(wide, live.holds[s.hold])', 'wide', 'Holdoff without effect'],
    ["'under ' + ", "'' + ", 'a rise time that the sweep cannot show'],
    ['Math.round(middle(live, s.tsrc) / live.step)', '0', 'a push of Level that forgets the offset'],
    ['lone ? starts.slice(0, 1) : starts', 'starts', 'Single / Seq with several sweeps'],
    ["['#ffda39', '#84dd87', '#7db7ff', '#ff8f8f']", "['#ffda39', '#7db7ff', '#84dd87', '#ff8f8f']", 'channel 2 in blue and channel 3 in green on the second panel'],
    ["my: markerKnob('y'), mx: markerKnob('x')", "my: markerKnob('x'), mx: markerKnob('y')", 'swapped Markers knobs'],
    ["+ key('decode', 'Protocol Decode')", '', 'a missing key on the second panel'],
    ["[/Normal mode/g, 'Trig’d mode']", "[/Normal mode/g, 'Normal mode']", 'a mode with the name of the first panel'],
    ["follows the Keysight HD3", "follows the Tektronix HD3", 'the wrong maker below the second panel'],
    ['Math.max(-Math.min(...at), Math.min(1000 - Math.max(...at), n * 10))', 'n * 10', 'a pair of markers that leaves the screen'],
    ["if (type !== 'pic') ", 'if (false) ', 'a saved trace that counts as a picture'],
    ["'The scope triggers, but the waves overlap.'", "'The Trig’d lamp is lit, but the waves overlap.'", 'a task on the second panel with a lamp of the first'],
    ["'between 1, 2 and 4. The steps of the real knob are 1, 2 and 5.'", "'between the usual 1, 2 and 4.'", 'steps that the second instrument does not have'],
    ["s.cur % 2 === 1 && Boolean(steady(run))", "s.cur === 1 && Boolean(steady(run))", 'a task that refuses the markers of the second panel', signals],
    ["if (s.face) return; // On", "// On", 'Single that does not wait on the second panel', second],
    ["!s.tmode && !(s.face && run.state === 'wait')", "!s.tmode", 'Force that does nothing while Single waits', second],
    ["the trigger level to ' + volts(levelOf(s, live)) + ', about", "the trigger level to 0 V, about", 'Autoset that names another level', signals],
    ["-4, 4, .2, v", "-4, 4, .5, v", 'an offset at which a push of Level misses the wave', signals],
    ["Boolean(steady(run)) && holds(s, now)", "Boolean(steady(run))", 'a burst that is solved without Holdoff', signals],
    ["tall(s, run, now, shot) && s.att === s.tip", "tall(s, run, now, shot)", 'a task that accepts wrong numbers', signals],
    ["timed(s, run, shot) && !s.tip && !s.bwl", "timed(s, run, shot)", 'an answer that does not fit the reading', signals],
    ["rise: ['Rise Time', 'time']", "rise: ['Rising edge', 'time']", 'a measurement without its name', signals],
    ["(s.face || s.sel === i) ? ' chosen7'", "s.sel === i ? ' chosen7'", 'a dark key of a channel that is on', second],
    ["shown(s, i) && s.sel === i ? ' on7'", "shown(s, i) ? ' on7'", 'a light beside each channel that is on', second],
    ["live, '', pushed), lit = run.power", "live, '#7cc0ff', pushed), lit = run.power", 'colored rings on the second panel', second],
    ["on(run.menu === 'meas') ? ' on7'", "lit ? ' on7'", 'an arrow beside Entry that is always lit', second],
    [" To save a picture instead, press File, then Save As.", "", 'a dead end after a trace was saved', signals],
    ["if (DIVS * T * (pic.live.carrier || pic.live.f) * 68 > w * 4) return crowd(pic, angle, value, place);", "", 'a drawing without a limit', amount],
    ["y[n] = place(value(pic, 2 * Math.PI * m * f, n));", "", 'a spike that gets lost between two samples', amount],
    ["most = y.indexOf(Math.max(...y));", "most = least;", 'a band without a height', amount],
    ["start: { level: 10 }", "start: { level: 15 }", 'a first job that speaks of a triangle off the screen', second],
    ["done: s => !s.att && !s.tip,", "done: s => s.att === s.tip,", 'a wave far above the screen that counts as solved', signals],
    ["P.sweep(s, now) > 5e-8 && ", "false && ", 'lines that cannot meet the peaks, without a word', signals],
    [" why: 'The picture keeps the trace together with its scales, so you can still read it later.',", "", 'a job without its explanation', second],
    ["return task.why + ' ' + (", "return '' + (", 'an explanation that a phone does not show', onPage],
    ["(task.way ? ' Where: ' + task.way[s.face || 0] : '')", "''", 'a job that does not say where its control is', onPage],
    ["' Where: ' + task.way[s.face || 0]", "' Where: ' + task.way[0]", 'a job on the second panel with the place of the first', onPage],
    ["return live.shape ? 'Press a key or turn a knob.", "return false ? 'Press a key or turn a knob.", 'a line that names other knobs than the job', onPage],
    ["(six ? '<button type=\"button\" data-first7>", "(false ? '<button type=\"button\" data-first7>", 'Lesson 10-1 without the button for the first scope', onPage],
    ["(six ? '<button type=\"button\" data-first7>", "(true ? '<button type=\"button\" data-first7>", 'Lesson 24-11 with the button for the first scope', onPage],
    ["begin(SIX[0], 0); return;", "begin(SIX[3], 0); return;", 'a button for the first scope that opens another job', onPage],
    [" || six && SIX.find(t => t.id === wanted)", "", 'a link to the first job that opens nothing', onPage],
    ["if (s.view > 1 && run.menu !== 'meas') run.menu = '';", "", 'a menu that covers the next view of a phone', onPage],
    ["id: 'level', name: 'Set the trigger level'", "id: 'height', name: 'Set the trigger level'", 'a link to a job that does not exist', links],
];
// Mistakes in the text of the lessons.
const slips = [
    ['now reads 59.92 ns', 'now reads 58.28 ns', 'a rise time that the panel does not show'], ['into 12.3 ns', 'into 12.0 ns', 'a wrong result of the rule with the squares'], ['near 148 MHz', 'near 411 MHz', 'a resonance without the cable'],
    ['It leaves out aliasing, and its probe', 'Its probe', 'a limit of the panel that the lesson does not name'], ['<td>Turn to less time per division, so', '<td>Aliasing: increase time/div, so', 'a slower sweep against aliasing'],
    ["460&nbsp;MHz. The scope could ' +", "460&nbsp;MHz, above the scope’s bandwidth ' +", 'a frequency that is called too high for the scope']
];
let caught = 0;
for (const [from, to, what, part] of mistakes) {
    let failed = false;
    try { for (const run of part ? [part] : [instrument, names, signals, second]) run(load(from, to)); } catch (e) { if (/planted mistake does not fit/.test(e.message)) throw e; failed = true; }
    assert(failed, 'the checks do not notice ' + what); caught++;
}
for (const [from, to, what] of slips) {
    let seen = 0, failed = false;
    try { told(t => { if (!t.includes(from)) return t; seen++; return t.replace(from, () => to); }); } catch { failed = true; }
    assert(seen, 'the planted mistake does not fit: ' + from); assert(failed, 'the checks do not notice ' + what); caught++;
}
console.log('PASS - the digital oscilloscope: ' + Object.values(load().PANEL).flat().length + ' controls on the first panel and ' + Object.values(load().PANELS[1]).flat().length + ' on the second answer, trigger, Autoset, cursors, Math and Ref are right, and ' + caught + ' planted mistakes are found.');
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + (e.stack || e)); process.exit(1); });
