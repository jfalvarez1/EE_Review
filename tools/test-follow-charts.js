#!/usr/bin/env node
'use strict';
// Reads the charts that follow the sliders of Lessons 6-7, 6-9 and 1-6 back from the drawing.
// It moves every slider to both ends, together and alone, and works each curve, dot and gap out a second time.
// The second way is another one than in the lesson, for example a complex sum where the lesson has a formula for the size.
// At the end it plants mistakes in the lessons, and each of them has to fail.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
process.chdir(path.join(__dirname, '..'));
const { render } = require('./test-diagram-geometry.js');
let checked = 0;
const close = (got, want, slack, text) => { checked++; assert.ok(Math.abs(got - want) <= slack, `${text}: ${got} instead of ${want}`); };
const equal = (got, want, text) => { checked++; assert.deepEqual(got, want, text); };
const number = s => parseFloat(String(s).replace('−', '-'));

function open(file, mutate) {
    const page = render(file, mutate), html = mutate(fs.readFileSync(file, 'utf8')), el = id => page.document.getElementById(id);
    const fire = (id, value) => { el(id).value = String(value); (el(id)._listeners.get('input') || []).forEach(fn => fn()); if (/\boninput="calcPsrr/.test(tag(id))) page.context.calcPsrr(); };
    const tag = id => { const t = new RegExp('<input\\b[^>]*\\bid="' + id + '"[^>]*>').exec(html); assert.ok(t, 'no slider ' + id); return t[0]; };
    const range = id => ['min', 'max', 'value'].map(name => +new RegExp('\\b' + name + '="([-\\d.]+)"').exec(tag(id))[1]);
    return { el, fire, range, html, click: id => (el(id)._listeners.get('click') || []).forEach(fn => fn()) };
}
// The chart in the units of its axes, whose ends are given. The numbers beside the axes have to agree with them.
function read(svg, [x0, x1], [y0, y1], names) {
    const words = [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, a, text]) => ({ text, x: +/\bx="([-\d.]+)"/.exec(a)[1], y: +/\by="([-\d.]+)"/.exec(a)[1], mark: (/data-mark="([^"]*)"/.exec(a) || [])[1] }));
    const X = px => x0 + (px - 48) / 244 * (x1 - x0), Y = py => y0 + (174 - py) / 134 * (y1 - y0);
    const row = words.filter(w => w.y === 194), column = words.filter(w => w.x === 39);
    equal(row.map(w => w.text), names || row.map(w => String(+X(w.x).toFixed(3))), 'numbers below the axis');
    equal(column.map(w => number(w.text)), column.map(w => +Y(w.y - 5).toFixed(3)), 'numbers beside the axis');
    equal([number(column[0].text), number(column.at(-1).text)], [y0, y1], 'ends of the axis');
    const traces = [...svg.matchAll(/<path d="([^"]*)"[^>]*data-mark="trace-\d"/g)].map(([, d]) => [...d.matchAll(/[ML] ?([-\d.]+)[ ,]([-\d.]+)/g)].map(m => [X(+m[1]), Y(+m[2])]));
    const part = (kind, mark) => (new RegExp('<' + kind + '\\b[^>]*data-mark="' + mark + '"[^>]*>').exec(svg) || [])[0];
    const at = (s, ...keys) => keys.map(k => +new RegExp('\\b' + k + '="([-\\d.]+)"').exec(s)[1]);
    const dot = part('circle', 'dot'), gap = part('line', 'gap'), place = part('line', 'place');
    return { traces, legend: words.filter(w => w.x === 64).map(w => w.text), said: mark => (words.find(w => w.mark === mark) || {}).text,
        dot: dot && (([x, y]) => [X(x), Y(y)])(at(dot, 'cx', 'cy')), gap: gap && (([a, b]) => [Y(a), Y(b)].sort((p, q) => p - q))(at(gap, 'y1', 'y2')), place: place && X(at(place, 'x1')[0]) };
}
const follows = (trace, f, slack, text) => { assert.ok(trace.length > 1, text + ' is missing'); trace.filter((_, i) => i % 8 === 0 || i === trace.length - 1).forEach(([x, y]) => close(y, f(x), slack, `${text} at ${x.toFixed(2)}`)); };
// The start, each slider alone at both ends, and all of them at their ends together.
function* states(page, ids) {
    const all = ids.map(page.range), start = all.map(r => r[2]);
    yield start;
    for (let i = 0; i < ids.length; i++) for (const end of [0, 1]) yield start.map((v, j) => j === i ? all[i][end] : v);
    for (let mask = 0; mask < 1 << ids.length; mask++) yield all.map((r, i) => r[mask >> i & 1]);
}
const put = (page, ids, values) => ids.forEach((id, i) => page.fire(id, values[i]));
const complete = (c, text) => c.traces.forEach((t, i) => equal(t.length, 241, `${text}: a part of curve ${i} is outside the chart`));

const LESSONS = {
    '6-7': { file: 'lessons/module-06/lesson-07.html', check(page) {
        const ids = ['m5l8-gamma', 'm5l8-vsb', 'm5l8-vth0', 'm5l8-2phi', 'm5l8-vgs'];
        const boxes = Object.fromEntries(['vth', 'dvth', 'ratio', 'vov'].map(k => [k, new RegExp('id="m5l8-' + k + '">([^<]*)<').exec(page.html)[1]]));
        for (const [k, text] of Object.entries(boxes)) equal(page.el('m5l8-' + k).textContent, text, '6-7: the page starts with another ' + k);
        for (const v of states(page, ids)) {
            put(page, ids, v);
            const [gamma, vsb, vth0, phi] = v, c = read(page.el('m5l8-curve').innerHTML, [0, 2], [0, 2]), name = '6-7 with ' + v;
            // Backwards: from the threshold to the body voltage that belongs to it.
            const back = (g, v0, p) => ([x, y]) => close(((y - v0) / g + Math.sqrt(p)) ** 2 - p, x, 0.012 / g * 4, name + ' threshold');
            complete(c, name); equal(c.legend, ['Vth now', 'Vth at the start', 'Vth0, without the body effect'], name);
            c.traces[0].forEach(back(gamma, vth0, phi)); c.traces[1].forEach(back(0.4, 0.7, 0.8)); follows(c.traces[2], () => vth0, 0.001, name + ' Vth0');
            close(c.dot[0], vsb, 0.001, name + ' dot'); back(gamma, vth0, phi)(c.dot);
            const shift = gamma * vsb / (Math.sqrt(phi + vsb) + Math.sqrt(phi));
            close(c.gap[0], vth0, 0.001, name + ' foot of the gap'); close(c.gap[1] - c.gap[0], shift, 0.002, name + ' gap');
            close(number(c.said('gap-name').split('= +')[1]), shift, 0.0006, name + ' words of the gap'); close(number(page.el('m5l8-vth').textContent), vth0 + shift, 0.0006, name + ' box');
        }
    }, wrong: [
        ['the curve bends the wrong way', '(Math.sqrt(twoPhi + vsb) - Math.sqrt(twoPhi));', '(twoPhi + vsb - twoPhi) / 2;'],
        ['the start moves along', 'const atStart = threshold(0.70, 0.40, 0.80);', 'const atStart = v => threshold(0.70, +gammaEl.value, 0.80)(v);'],
        ['the start has another gamma', 'threshold(0.70, 0.40, 0.80)', 'threshold(0.70, 0.45, 0.80)'],
        ['Vth0 stands still', '() => vth0], at: vsb', '() => 0.7], at: vsb'],
        ['the dot stands beside its place', 'at: vsb, gap: shift', 'at: vsb / 2, gap: shift'],
        ['the axis grows with the curve', "'Vth (V)', [0, 0.5, 1, 1.5, 2],", "'Vth (V)', vth > 1 ? [0, 1, 2, 3, 4] : [0, 0.5, 1, 1.5, 2],"],
        ['the words name the threshold', "'ΔVth = +' + dvth.toFixed(3)", "'ΔVth = +' + vth.toFixed(3)"],
        ['a box starts with an old result', '>0.816 V<', '>0.818 V<']
    ] },
    '6-9': { file: 'lessons/module-06/lesson-09.html', check(page) {
        const ids = ['m5l7-lam', 'm5l7-vdsout', 'm5l7-vdsref', 'm5l7-vov', 'm5l7-id'];
        for (const k of ['ro', 'ratio', 'err', 'comp']) equal(page.el('m5l7-' + k).textContent.replace(/\s/g, ' '), new RegExp('id="m5l7-' + k + '">([^<]*)<').exec(page.html)[1].replace('&Omega;', 'Ω'), '6-9: the page starts with another ' + k);
        // The square law in amperes, in saturation and below it, for a transistor of 1 mA/V².
        const amps = (lam, v, vov) => 1e-3 * (v < vov ? vov * v - v * v / 2 : vov * vov / 2) * (1 + lam * v), part = (lam, ref, vov) => v => amps(lam, v, vov) / (1e-3 * vov * vov / 2 * (1 + lam * ref));
        for (const v of states(page, ids)) {
            put(page, ids, v);
            const [lam, out, ref, vov] = v, c = read(page.el('m5l7-curve').innerHTML, [0, 5], [0, 2]), name = '6-9 with ' + v, want = part(lam, ref, vov)(out);
            complete(c, name); equal(c.legend, ['Iout now', 'Iout at the start', 'Equal to Iref'], name);
            follows(c.traces[0], part(lam, ref, vov), 0.004, name + ' current'); follows(c.traces[1], part(0.02, 1.5, 0.2), 0.004, name + ' start'); follows(c.traces[2], () => 1, 0.001, name + ' line of Iref');
            close(c.dot[0], out, 0.003, name + ' dot'); close(c.dot[1], want, 0.002, name + ' dot'); close(c.gap[1] - c.gap[0], Math.abs(want - 1), 0.002, name + ' gap'); close(c.place, vov, 0.003, name + ' Vov');
            close(number(c.said('gap-name').replace('Error ', '')), (want - 1) * 100, 0.006, name + ' words of the gap'); close(number(page.el('m5l7-ratio').textContent), want, 0.00006, name + ' box');
        }
        // M1 is wired as a diode, so its voltage is VGS. It is never below Vov, and two equal transistors with equal voltages carry equal currents.
        const [least, , ref] = page.range('m5l7-vdsref'), most = page.range('m5l7-vov')[1];
        checked++; assert.ok(least > most, `6-9: VDS,ref goes down to ${least} V, but Vov goes up to ${most} V`);
        for (const lam of [0.005, 0.1, 0.2]) for (const v of [least, ref, 5]) { put(page, ids, [lam, v, v, most, 200]); close(number(page.el('m5l7-ratio').textContent), 1, 1e-9, '6-9: two equal transistors at ' + v); }
        // The closed answer, for the values that a reader has set at that point: lambda 0.100, and the rest as at the start.
        const answer = /<summary>Check your answer<\/summary><p>([\s\S]*?)<\/p>/.exec(page.html)[1].replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&Omega;/g, 'Ω'), ampere = v => 200e-6 * part(0.1, ref, 0.2)(v);
        close(number(/that is ([\d.]+) V/.exec(answer)[1]), ref, 1e-9, '6-9: the crossing');
        close(number(/resistor of about ([\d.]+) kΩ/.exec(answer)[1]), 2e-4 / (ampere(0.1001) - ampere(0.0999)) / 1e3, 0.05, '6-9: the resistance at 0.1 V');
        put(page, ids, [0.1, 0.1, ref, 0.2, 200]); close(number(/not like the ([\d.]+) kΩ in the ro box/.exec(answer)[1]), number(page.el('m5l7-ro').textContent), 1e-9, '6-9: ro in the box');
        equal(ids.map(id => page.html.indexOf('id="' + id + '"')).every((k, i, all) => !i || k > all[i - 1]), true, '6-9: the order of the sliders');
    }, wrong: [
        ['the reference leaves saturation', 'id="m5l7-vdsref" min="0.7"', 'id="m5l7-vdsref" min="0.1"'],
        ['the answer is for the start', 'about 1.1&nbsp;k&Omega;', 'about 1.0&nbsp;k&Omega;'],
        ['no triode region', '(v < vov ? (2 - v / vov) * v / vov : 1)', '1'],
        ['a triode region with a jump', '(2 - v / vov)', '(1 - v / vov)'],
        ['the reference is left out', '/ Math.max(1 + lam * vdsRef, 1e-9)', '/ 1'],
        ['the start belongs to other values', 'share(0.020, 1.5, 0.20)', 'share(0.020, 1.0, 0.20)'],
        ['the line of Iref is too high', '() => 1], at: vdsOut', '() => 1.05], at: vdsOut'],
        ['Vov stands still', "mark: [vov, 'Vov']", "mark: [0.2, 'Vov']"],
        ['the error has no sign', "(errPct < 0 ? '−' : '+')", "'+'"],
        ['a box starts empty', 'id="m5l7-err">0.97%<', 'id="m5l7-err">-<']
    ] },
    '1-6': { file: 'lessons/module-01/lesson-06.html', check(page) {
        const ids = ['noise-gain', 'psrr-f', 'psrr-gbw', 'supply-ripple'], slides = ids.map(id => id + '-slide'), log = [true, true, true, false];
        slides.forEach((id, i) => close(log[i] ? 10 ** page.range(id)[2] : page.range(id)[2], number(page.el(ids[i]).value), 1e-9, '1-6: the slider starts beside its field, ' + id));
        // Volts at the output for one volt at the input of an op-amp whose gain is GBW / (jf). The feedback returns 1 / noise gain.
        // A data sheet measures PSRR with a follower, so the noise gain is the ratio to a follower with the same op-amp.
        const volts = (ng, gbw, f) => { const re = 1 / ng, im = f / gbw; return 1 / Math.sqrt(re * re + im * im); }, gain = (ng, gbw, f) => volts(ng, gbw, f) / volts(1, gbw, f);
        const alone = (psrr, f) => x => 20 * Math.log10(10 ** (psrr / 20) * f / 10 ** x), circuit = (psrr, f, ng, gbw) => x => alone(psrr, f)(x) - 20 * Math.log10(gain(ng, gbw, 10 ** x));
        const ticks = ['10', '100', '1k', '10k', '100k', '1M', '10M'];
        for (const v of states(page, slides)) {
            put(page, slides, v);
            v.forEach((x, i) => close(number(page.el(ids[i]).value) / (log[i] ? 10 ** x : x), 1, 0.05, '1-6: the field does not follow ' + slides[i]));
            const [ng, khz, mhz, ripple, psrr] = [...ids, 'psrr-ol'].map(id => number(page.el(id).value)), f = khz * 1e3, gbw = mhz * 1e6, x = Math.log10(f), name = '1-6 with ' + [ng, khz, mhz, ripple, psrr];
            const c = read(page.el('psrr-curve').innerHTML, [1, 7], [0, 160], ticks), loss = 20 * Math.log10(gain(ng, gbw, f)), corner = Math.log10(gbw / ng);
            // The op-amp stays the same one while the frequency moves: 100 dB at 1 kHz.
            close(psrr, alone(100, 1e3)(x), 0.06, name + ' PSRR field'); complete(c, name);
            equal(c.legend, ['The circuit now', 'The circuit at the start', 'The op-amp alone'], name);
            follows(c.traces[0], circuit(psrr, f, ng, gbw), 0.35, name + ' circuit'); follows(c.traces[1], circuit(100, 1e3, 10, 1e7), 0.35, name + ' start'); follows(c.traces[2], alone(psrr, f), 0.35, name + ' op-amp');
            close(c.dot[0], x, 0.002, name + ' dot'); close(c.dot[1], psrr - loss, 0.15, name + ' dot'); close(c.gap[1] - c.gap[0], Math.abs(loss), 0.2, name + ' gap');
            close(number(c.said('gap-name').replace('Noise gain ', '')), loss, 0.06, name + ' words of the gap');
            if (corner <= 7) { close(c.place, corner, 0.003, name + ' corner'); equal(c.said('place-name'), 'corner', name); } else equal([c.place, c.said('place-name')], [undefined, 'corner →'], name);
            // The two waves. Their height is read at a quarter of a period.
            const output = ripple * gain(ng, gbw, f) / 10 ** (psrr / 20), waves = page.el('psrr-waves').innerHTML;
            const w = read(waves, [0, 2], [-50, 50]), top = t => t.reduce((a, b) => Math.abs(b[0] - 0.25) < Math.abs(a[0] - 0.25) ? b : a)[1];
            close(top(w.traces[0]), ripple / 2, 0.1, name + ' supply'); close(top(w.traces[1]), output / 2, 0.1, name + ' output'); equal(w.legend[0], `Supply: ${ripple} mVpp`, name); equal(w.legend[2], 'on the same scale', name);
        }
        // With a noise gain of 1, the circuit is the follower of the data sheet, at every frequency.
        put(page, slides, slides.map(id => page.range(id)[2])); page.fire('noise-gain-slide', 0);
        for (const f of [-2, 1, 4]) { page.fire('psrr-f-slide', f); const c = read(page.el('psrr-curve').innerHTML, [1, 7], [0, 160], ticks); c.traces[0].forEach(([, y], i) => close(y, c.traces[2][i][1], 1e-9, '1-6: a follower')); equal(c.said('gap-name'), 'Noise gain 0.0 dB', '1-6: a follower'); }
        // Enlarge the output, then sweep the noise gain from 1 to 100 and back. One number for the whole sweep, and a larger output is drawn larger.
        put(page, slides, slides.map(id => page.range(id)[2])); page.click('psrr-enlarge');
        const times = () => { const w = read(page.el('psrr-waves').innerHTML, [0, 2], [-50, 50]), said = /^drawn ([\d,]+) times larger$/.exec(w.legend[2]), t = said ? +said[1].replaceAll(',', '') : 1; return [t, Math.max(...w.traces[1].map(p => p[1])), w.legend.slice(1).join(' ')]; };
        const first = times(); equal(first[2].replace(/\s/g, ' '), 'Output: 2 µVpp, drawn 5,000 times larger', '1-6: the words of the output'); close(first[1], 5, 0.05, '1-6: drawn height of the output');
        const drawn = []; for (let s = 0; s <= 20; s++) { page.fire('noise-gain-slide', (s / 10).toFixed(1)); const [t, height] = times(); close(t, 5000, 0, '1-6: another scale at step ' + s); assert.ok(!s || height > drawn[s - 1] * 1.1, '1-6: a larger output is not drawn larger at step ' + s); checked++; drawn.push(height); }
        close(drawn[20], 50, 0.1, '1-6: drawn height at a noise gain of 100');
        for (let s = 20; s >= 0; s--) { page.fire('noise-gain-slide', (s / 10).toFixed(1)); close(times()[1], drawn[s], 1e-9, '1-6: another picture on the way back'); }
        // Another slider can drive the wave out of the chart. Then the next smaller number of the row 1, 2, 5, 10 has to do, and no smaller one.
        page.fire('noise-gain-slide', 2);
        for (const [ripple, t] of [[21, 2000], [50, 2000], [51, 1000], [100, 1000], [20, 5000]]) { page.fire('supply-ripple-slide', ripple); close(times()[0], t, 0, '1-6: enlarged with a ripple of ' + ripple); }
        page.fire('noise-gain-slide', 1); page.click('psrr-enlarge'); equal(times()[2].replace(/\s/g, ' '), 'Output: 2 µVpp, on the same scale', '1-6: back to one scale');
        page.click('psrr-enlarge'); close(times()[0], 5000, 0, '1-6: enlarged again'); page.click('psrr-enlarge');
        // The field moves the slider too, and values that make no sense draw nothing wrong.
        page.fire('psrr-f', 100); close(number(page.el('psrr-f-slide').value), 2, 1e-9, '1-6: the slider does not follow its field');
        page.fire('psrr-ol', 80); page.fire('psrr-f-slide', 3); close(number(page.el('psrr-ol').value), 60, 0.06, '1-6: another op-amp, a decade higher');
        page.fire('supply-ripple', 5000); checked++; assert.ok(/up to 100/.test(page.el('psrr-waves').innerHTML) && !page.el('psrr-waves').innerHTML.includes('<svg'), '1-6: a ripple that leaves the chart is drawn'); page.fire('supply-ripple', 20);
        for (const [id, value] of [['psrr-f', 0.0001], ['psrr-ol', 500], ['psrr-ol', -5], ['supply-ripple', 0], ['supply-ripple', 5000], ['noise-gain', '']]) { const before = page.el(id).value; page.fire(id, value); checked++; page.fire(id, before); }
    }, wrong: [
        ['the op-amp falls twice as fast', 'psrr - 20 * (x - Math.log10(f))', 'psrr - 40 * (x - Math.log10(f))'],
        ['no corner in the curve', '20 * Math.log10(gainAt(ng, gbw, 10 ** x))', '20 * Math.log10(ng)'],
        ['a noise gain far below 1', 'ng * Math.hypot(1, f / gbw) / Math', 'ng / Math'],
        ['the start moves along', 'whole(100, 1e3, 10, 1e7)', 'whole(100, 1e3, ng, 1e7)'],
        ['the corner is the GBW', "mark: [Math.log10(fcl), 'corner']", "mark: [Math.log10(fcl * ng), 'corner']"],
        ['the frequencies are shifted', "names: ['10', '100', '1k', '10k', '100k', '1M', '10M']", "names: ['1', '10', '100', '1k', '10k', '100k', '1M']"],
        ['the slider is not logarithmic', '+(10 ** +slide.value).toPrecision(2)', '+slide.value'],
        ['the wave is twice as high', 'size / 2 * Math.sin', 'size * Math.sin'],
        ['the enlarged wave leaves the chart', 'while (factor > 0 && !fits(output * row(factor))) factor--;', ''],
        ['the enlargement does not come back with the slider', 'while (factor > 0 && !fits(output * row(factor))) factor--;', 'while (factor > 0 && !fits(output * row(factor))) factor--; enlarged = factor;'],
        ['a sweep that needs two scales', 'gainAt(100, gbw, f) / 10', 'gainAt(10, gbw, f) / 10'],
        ['a row with gaps', 'const row = k => [1, 2, 5][k % 3]', 'const row = k => [1, 1, 5][k % 3]'],
        ['the wave is enlarged without a word', ', undefined, { note: drawn });', ');'],
        ['the curve of the op-amp slides with the frequency', 'if (field === kHz) rejection.value', 'if (false) rejection.value'],
        ['the field forgets its slider','slide.value = log ? Math.log10(+field.value) : field.value;', ''],
        ['a slider starts beside its field', 'max="2" step="0.1" value="1" aria-label="Noise gain"', 'max="2" step="0.1" value="1.2" aria-label="Noise gain"']
    ] }
};
for (const { file, check } of Object.values(LESSONS)) check(open(file, s => s));
const real = checked; let planted = 0;
for (const [lesson, { file, check, wrong }] of Object.entries(LESSONS)) for (const [name, from, to] of wrong) {
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(text.split(from).length, 2, `${lesson}, planted mistake "${name}": its text is not there once`);
    assert.throws(() => check(open(file, s => s.replace(from, () => to))), e => e instanceof assert.AssertionError || e.name === 'RangeError', `${lesson}: the planted mistake "${name}" passed`);
    planted++;
}
console.log(`Charts that follow sliders: ${Object.keys(LESSONS).join(', ')}, ${real} values worked out again. ${planted} planted mistakes failed as they should`);
