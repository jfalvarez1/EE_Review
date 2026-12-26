#!/usr/bin/env node
'use strict';

/**
 * Draws the charts of simulated and calculated results from the data in docs/data.
 *
 * Usage: node tools/draw-result-charts.js            write the pictures
 *        node tools/draw-result-charts.js --check    compare them with the data, write nothing
 *
 * The run-*.py scripts and the field solvers write the data. This script draws it. If a
 * manifest.json in docs/data lists a picture, the script also updates its size and hash there.
 * A picture is 360 units wide with letters of 13 units, so that they stay readable on a phone.
 * A value beside a dot comes from the data. Longer notes belong in the lesson text.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { INK, text, line, poly, rect, circle } = require('../assets/grid-art');

const ROOT = path.join(__dirname, '..'), FIGURES = path.join(ROOT, 'assets/figures');
const WIDTH = 360, LEFT = 54, RIGHT = 334, SIZE = 13, GRAY = '#c4d3df';

// ---------- Data ----------
const files = new Map();
function csv(name) {
    if (!files.has(name)) {
        const [head, ...rows] = fs.readFileSync(path.join(ROOT, 'docs/data', name + '.csv'), 'utf8').trim().split(/\r?\n/);
        const keys = head.split(','), table = rows.map(r => r.split(','));
        files.set(name, Object.fromEntries(keys.map((k, i) => [k, table.map(r => isNaN(r[i]) ? r[i] : Number(r[i]))])));
    }
    return files.get(name);
}
// Points of two columns. Each may be scaled or be worked out from the whole row.
function points(name, x, y, xScale = 1, yScale = 1) {
    const d = csv(name), get = (k, scale) => typeof k === 'function' ? d[Object.keys(d)[0]].map((_, i) => k(c => d[c][i])) : d[k].map(v => v * scale);
    const xs = get(x, xScale), ys = get(y, yScale), all = xs.map((v, i) => [v, ys[i]]);
    if (!all.length || all.some(p => !p.every(Number.isFinite))) throw new Error('no numbers in ' + name + ': ' + x + ', ' + y);
    return all;
}
const lowest = list => list.reduce((a, b) => b[1] < a[1] ? b : a);
const highest = list => list.reduce((a, b) => b[1] > a[1] ? b : a);
// The value at x, on a straight line between its neighbors. In a chart with two log axes that line is straight there.
function valueAt(list, x, log) {
    const i = list.findIndex(p => p[0] >= x), f = log ? Math.log : v => v, back = log ? Math.exp : v => v;
    if (i < 0 || (!i && list[0][0] !== x)) throw new Error(x + ' lies outside the data');
    if (list[i][0] === x) return list[i];
    const [a, b] = [list[i - 1], list[i]];
    return [x, back(f(a[1]) + (f(b[1]) - f(a[1])) * (f(x) - f(a[0])) / (f(b[0]) - f(a[0])))];
}
const peaks = list => list.filter((p, i) => i && i < list.length - 1 && p[1] > list[i - 1][1] && p[1] > list[i + 1][1]);
const digits = (v, n) => Number(v.toPrecision(n)).toString();

// ---------- Drawing ----------
// Keeps the shape and drops the points that nobody can see.
function thin(list) {
    const kept = [];
    for (let i = 0; i < list.length;) {
        const column = Math.floor(list[i][0] * 2), group = [];
        while (i < list.length && Math.floor(list[i][0] * 2) === column) group.push(list[i++]);
        kept.push(...new Set([group[0], lowest(group), highest(group), group[group.length - 1]].sort((a, b) => group.indexOf(a) - group.indexOf(b))));
    }
    const keep = new Set([0, kept.length - 1]), todo = [[0, kept.length - 1]];
    while (todo.length) {
        const [a, b] = todo.pop(), [ax, ay] = kept[a], [bx, by] = kept[b], length = Math.hypot(bx - ax, by - ay) || 1;
        let far = 0, at = 0;
        for (let i = a + 1; i < b; i++) {
            const d = Math.abs((bx - ax) * (ay - kept[i][1]) - (ax - kept[i][0]) * (by - ay)) / length;
            if (d > far) { far = d; at = i; }
        }
        if (far > 0.12) { keep.add(at); todo.push([a, at], [at, b]); }
    }
    return kept.filter((_, i) => keep.has(i));
}
const scale = (axis, from, to) => {
    const f = axis.log ? Math.log10 : v => v, [lo, hi] = axis.range || [axis.ticks[0], axis.ticks[axis.ticks.length - 1]];
    return v => from + (to - from) * (f(v) - f(lo)) / (f(hi) - f(lo));
};
const tick = (axis, v) => axis.names ? axis.names[axis.ticks.indexOf(v)] : v >= 1000 ? v.toLocaleString('en-US') : String(v).replace('-', '−');

/**
 * One chart below the next. Each panel has x and y: { name, ticks, range, log, names } and any of
 * traces: [name, points, color, dash], bars: [x0, x1, height, color], lines: { x or y, name, color, dash },
 * dots: { at, says, dx, dy, anchor, color }. Equal names with an equal color share one line in the key.
 * phases: { name, spans: [from, to, name] } writes a row of names above the plot, for example who drives a wire.
 */
function chart(title, panels) {
    const marks = [];
    let top = 10;
    for (const p of panels) {
        if (p.title) { marks.push(text(12, top + 14, p.title, { size: 14, anchor: 'start', bold: true })); top += 24; }
        marks.push(text(12, top + 12, p.y.name, { size: SIZE, anchor: 'start', color: GRAY }));
        top += p.phases ? 46 : 24;
        const bottom = top + (p.height || 150), X = scale(p.x, LEFT, RIGHT), Y = scale(p.y, bottom, top), key = [];
        const inside = ([x, y]) => x >= LEFT - 0.1 && x <= RIGHT + 0.1 && y >= top - 0.1 && y <= bottom + 0.1;
        for (const v of p.x.ticks) {
            if (!p.x.plain) marks.push(line(X(v), top, X(v), bottom, { color: INK.faint, width: 1 }));
            marks.push(text(X(v), bottom + 18, tick(p.x, v), { size: SIZE, color: GRAY }));
        }
        if (p.phases) {
            marks.push(text(12, top - 9, p.phases.name, { size: SIZE, anchor: 'start', color: GRAY }));
            for (const [a, b, name] of p.phases.spans) marks.push(line(X(a) + 2, top - 3, X(b) - 2, top - 3, { color: INK.soft, width: 1.5 }), text((X(a) + X(b)) / 2, top - 9, name, { size: SIZE }));
        }
        for (const v of p.y.ticks) marks.push(line(LEFT, Y(v), RIGHT, Y(v), { color: INK.faint, width: 1 }), text(LEFT - 7, Y(v) + 4.5, tick(p.y, v), { size: SIZE, anchor: 'end', color: GRAY }));
        marks.push(line(LEFT, top, LEFT, bottom, { color: INK.soft, width: 1 }), line(LEFT, bottom, RIGHT, bottom, { color: INK.soft, width: 1 }));
        for (const [a, b, h, color] of p.bars || []) {
            if (!inside([X(a), Y(h)]) || !inside([X(b), Y(h)])) throw new RangeError(title + ': a bar leaves its axes');
            marks.push(rect(X(a) + 0.5, Y(h), X(b) - X(a) - 1, bottom - Y(h), { fill: color, r: 0 }));
        }
        for (const l of p.lines || []) {
            const ends = l.x === undefined ? [[LEFT, Y(l.y)], [RIGHT, Y(l.y)]] : [[X(l.x), top], [X(l.x), bottom]];
            if (!ends.every(inside)) throw new RangeError(title + ': the line ' + l.name + ' leaves its axes');
            marks.push(line(...ends[0], ...ends[1], { color: l.color, width: 1.8, dash: l.dash })); key.push([l.name, l.color, l.dash]);
        }
        for (const [name, list, color, dash] of p.traces || []) {
            const drawn = list.map(([x, y]) => [X(x), Y(y)]);
            if (!drawn.every(inside)) throw new RangeError(title + ': the curve ' + name + ' leaves its axes at ' + list[drawn.findIndex(d => !inside(d))]);
            marks.push(poly(thin(drawn), { color, dash, width: 2 })); key.push([name, color, dash]);
        }
        for (const d of p.dots || []) {
            const [x, y] = [X(d.at[0]), Y(d.at[1])];
            marks.push(d.bare ? '' : circle(x, y, 3.5, { fill: d.color }), text(x + (d.dx || 0), y + (d.dy === undefined ? -9 : d.dy), d.says, { size: SIZE, bold: true, anchor: d.anchor || 'middle', color: d.color }));
        }
        top = bottom + 38;
        marks.push(text((LEFT + RIGHT) / 2, top, p.x.name, { size: SIZE, color: GRAY }));
        top += 8;
        for (const [name, color, dash] of key.filter((k, i) => k[0] && key.findIndex(o => o[0] === k[0] && o[1] === k[1]) === i && !p.quiet)) {
            top += 19;
            marks.push(line(16, top - 4.5, 44, top - 4.5, { color, dash, width: 2.2 }), text(52, top, name, { size: SIZE, anchor: 'start' }));
        }
        top += 22;
    }
    const height = Math.round(top - 8), name = title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family="system-ui, 'Segoe UI', Roboto, Arial, sans-serif">\n`
        + `<title>${name}</title>\n<rect width="${WIDTH}" height="${height}" fill="${INK.bg}"/>\n${marks.flat(9).filter(Boolean).join('\n')}\n</svg>\n`;
}

// ---------- Axes that several charts share ----------
const hertz = (from, to) => { const ticks = []; for (let e = from; e <= to; e++) ticks.push(10 ** e); return { name: 'Frequency (Hz)', log: true, ticks, names: ticks.map(v => v >= 1e9 ? v / 1e9 + 'G' : v >= 1e6 ? v / 1e6 + 'M' : v / 1e3 + 'k') }; };
const ohms = (from, to, name = 'Impedance (Ω)') => { const ticks = []; for (let e = from; e <= to; e++) ticks.push(Number((10 ** e).toPrecision(1))); return { name, log: true, ticks }; };
const BLUE = INK.wire, GOLD = INK.warn, GREEN = INK.ok, RED = INK.hot, VIOLET = INK.violet;

// ---------- The charts ----------
const bank = name => points('pdn/pdn-' + name, 'frequency_Hz', 'Zmag_ohm');
function banks() {
    const b = bank('bank-b'), [first, second] = peaks(b);
    return chart('Impedance of three capacitor banks', [{
        x: hertz(3, 8), y: ohms(-3, 2), height: 190,
        traces: [['A: 3 × 10 µF', bank('bank-a'), BLUE], ['B: 10, 1 and 0.1 µF', b, GOLD], ['C: 3 × 3.7 µF', bank('bank-c'), GREEN, '6 4']],
        dots: [{ at: first, says: digits(first[1] * 1e3, 3) + ' mΩ', dx: -4, dy: -10, color: GOLD }, { at: second, says: digits(second[1] * 1e3, 3) + ' mΩ', color: GOLD }]
    }]);
}
function shared() {
    const most = bank('shared-05'), end = most[most.length - 1];
    return chart('Impedance with inductance that all capacitors share', [{
        x: hertz(3, 8), y: ohms(-3, 1), height: 180,
        traces: [['0.5 nH shared', most, GOLD], ['0.2 nH shared', bank('shared-02'), GREEN, '6 4'], ['No shared inductance', bank('bank-a'), BLUE]],
        dots: [{ at: end, says: digits(end[1], 2) + ' Ω', anchor: 'end', dx: -4, color: GOLD }]
    }]);
}
function steps(title, cases) {
    const list = cases.map(([file, name, color]) => { const v = points('pdn/pdn-' + file, 'time_s', 'load_V', 1e6); return [name + ': lowest ' + lowest(v)[1].toFixed(3) + ' V', v, color]; });
    const time = { name: 'Time (µs)', ticks: [0, 5, 10, 15, 20, 25, 30] };
    return chart(title, [
        { x: time, y: { name: 'Voltage at the load (V)', ticks: [0.6, 0.8, 1, 1.2, 1.4] }, height: 180, traces: list },
        { x: time, y: { name: 'Load current (A)', ticks: [0, 4] }, height: 46, quiet: true, traces: [['', points('pdn/pdn-' + cases[1][0], 'time_s', 'load_current_A', 1e6), GRAY]] }
    ]);
}
function plates() {
    const c = points('pdn/plane-capacitance-calculated', 'separation_mm', 'capacitance_nF'), at = valueAt(c, 0.1);
    return chart('Capacitance of two planes of 50 mm × 50 mm', [{ x: { name: 'Distance between the planes (mm)', ticks: [0, 0.1, 0.2, 0.3] }, y: { name: 'Capacitance (nF)', ticks: [0, 1, 2, 3, 4, 5] },
        quiet: true, traces: [['', c, BLUE]], dots: [{ at, says: digits(at[1], 3) + ' nF', anchor: 'start', dx: 4, dy: -10, color: GOLD }] }]);
}
function stress() {
    const d = csv('pdn/murata-stress-reported');
    return chart('Stress in three sizes of capacitor, reported by Murata', [{ x: { name: 'Size of the capacitor (inch code)', ticks: [0, 1, 2], range: [-0.6, 2.6], names: d.inch_package.map(v => String(v).padStart(4, '0')), plain: true },
        y: { name: 'Stress, 0603 = 100', ticks: [0, 50, 100, 150, 200] },
        bars: d.relative_stress.map((v, i) => [i - 0.32, i + 0.32, v, '#2f7f9c']), dots: d.relative_stress.map((v, i) => ({ at: [i, v], says: String(v), dy: -7, color: INK.text, bare: true })) }]);
}
function inrush() {
    const at = valueAt(points('pdn/inrush-calculated', 'ramp_ms', 'I_100u_A'), 1, true), get = k => points('pdn/inrush-calculated', 'ramp_ms', k);
    return chart('Charging current for a ramp from 0 V to 3.3 V', [{ x: { name: 'Duration of the ramp (ms)', log: true, ticks: [0.01, 0.1, 1, 10] }, y: { name: 'Charging current (A)', log: true, ticks: [0.001, 0.01, 0.1, 1, 10, 100, 1000] }, height: 180,
        traces: [['470 µF', get('I_470u_A'), GOLD], ['100 µF', get('I_100u_A'), GREEN, '6 4'], ['10 µF', get('I_10u_A'), BLUE]], dots: [{ at, says: digits(at[1], 2) + ' A', anchor: 'end', dx: -8, dy: 14, color: GREEN }] }]);
}
function die() {
    const get = n => points('link-power/link-pdn-' + n, 'frequency_Hz', 'Zmag_ohm', 1, 1e3), a = get('board-only'), b = get('package-caps'), top = [a, b].map(l => highest(l));
    return chart('Impedance seen from the die', [{ x: { ...hertz(3, 9) }, y: { name: 'Impedance at the die (mΩ)', log: true, ticks: [1, 10, 100], range: [0.5, 200] }, height: 180,
        traces: [['Board capacitors only', a, GOLD], ['Plus 8 × 1 µF in the package', b, BLUE, '6 4']], lines: [{ y: 4.8, name: 'Target, 4.8 mΩ', color: GRAY, dash: '2 4' }],
        dots: [{ at: top[0], says: top[0][1].toFixed(0) + ' mΩ', color: GOLD }, { at: top[1], says: top[1][1].toFixed(0) + ' mΩ', anchor: 'start', dx: 6, dy: -4, color: BLUE }] }]);
}
function rhythm() {
    const get = n => points('link-power/link-load-' + n, 'time_s', 'die_V', 1e9).filter(p => p[0] <= 300), x = { name: 'Time (ns)', ticks: [0, 100, 200, 300] }, y = { name: 'Voltage at the die (V)', ticks: [0.6, 0.8, 1], range: [0.5, 1.1] };
    const panel = (title, net, quiet) => ({ title, x, y, height: 120, quiet, lines: [{ y: 0.776, name: 'Limit, 24 mV below 0.8 V', color: GRAY, dash: '2 4' }],
        traces: [['Switched at the peak frequency', get('burst-' + net), GOLD], ['One 5 A step', get('step-' + net), GREEN]] });
    return chart('Voltage at the die for one step and for a rhythm', [panel('Board capacitors only', 'board-only', true), panel('Plus 8 × 1 µF in the package', 'package-caps')]);
}
function equalizer() {
    const gain = k => points('link-power/link-ctle-ac', 'frequency_Hz', c => 20 * Math.log10(c(k)), 1e-9), all = csv('link-power/link-ctle-pulse');
    const pulse = k => { const top = Math.max(...all[k]); return [points('link-power/link-ctle-pulse', c => (c('time_s') - 100e-12) / 100e-12, c => c(k) / top).filter(p => p[0] >= 0 && p[0] <= 5), top.toFixed(2)]; };
    const [channel, a] = pulse('channel_V'), [equalized, b] = pulse('equalised_V');
    return chart('Channel and equalizer', [
        { title: 'The gain stays flat to a higher frequency', x: { name: 'Frequency (GHz)', log: true, ticks: [0.01, 0.1, 1, 10, 100] }, y: { name: 'Gain (dB)', ticks: [-40, -30, -20, -10, 0], range: [-45, 3] },
            traces: [['Channel', gain('channel_gain'), GOLD], ['Equalizer', gain('equaliser_gain'), BLUE, '6 4'], ['Both together', gain('total_gain'), INK.text]] },
        { title: 'The pulse ends sooner', x: { name: 'Time (bits)', ticks: [0, 1, 2, 3, 4, 5] }, y: { name: 'Share of its own peak', ticks: [0, 0.5, 1], range: [0, 1.05] }, height: 120,
            traces: [['After the channel, peak ' + a + ' V', channel, GOLD], ['After the equalizer, peak ' + b + ' V', equalized, INK.text]] }]);
}
function tolerance() {
    const v = csv('link-power/link-tolerance-mc').vout_V, from = 3.23, step = 0.005, count = new Array(36).fill(0), nominal = 0.6 * 5.53, s = 45.3 / 55.3, rss = 0.01 * Math.sqrt(1 + 2 * s * s);
    for (const x of v) count[Math.floor((x - from) / step)]++;
    if (count.reduce((a, b) => a + b) !== v.length) throw new Error('a run lies outside the chart');
    const pair = (name, low, high, ...look) => [low, high].map(v => [v, name + ', ' + low.toFixed(3) + ' and ' + high.toFixed(3) + ' V', ...look]);
    const limits = [...pair('Worst case', 0.594 * (1 + 45.3 * 0.99 / 10.1), 0.606 * (1 + 45.3 * 1.01 / 9.9), RED), ...pair('RSS limits', nominal * (1 - rss), nominal * (1 + rss), GOLD, '6 4')];
    return chart(v.length.toLocaleString('en-US') + ' runs with parts of 1%', [{ x: { name: 'Output voltage (V)', ticks: [3.24, 3.28, 3.32, 3.36, 3.4], range: [3.225, 3.415], names: ['3.24', '3.28', '3.32', '3.36', '3.40'] }, y: { name: 'Number of runs', ticks: [0, 20, 40, 60, 80] },
        bars: count.map((n, i) => [from + i * step, from + (i + 1) * step, n, '#2f8f74']).filter(b => b[2]), lines: limits.map(([x, name, color, dash]) => ({ x, name, color, dash })) }]);
}
const LETTER = { short: 'A', detour: 'B', underside: 'C', neck: 'D', wide: 'E' };
function layout(name) {
    const z = n => points('placement-study/' + n + '-ac', 'frequency_Hz', 'Zmag_ohm', 1, 1e3), v = n => points('placement-study/' + n + '-transient', 'time_s', 'Vload_V', 1e6);
    const own = z(name), at = valueAt(own, 1e7, true), volts = v(name), low = lowest(volts), other = name !== 'short';
    const both = (mine, reference) => [...(other ? [['Layout A, for comparison', reference, GRAY, '6 4']] : []), ['Layout ' + LETTER[name], mine, GOLD]];
    return chart('Impedance and load step of layout ' + LETTER[name], [
        { x: hertz(3, 8), y: ohms(1, 4, 'Impedance at the load (mΩ)'), height: 130, quiet: true, traces: both(own, z('short')), dots: [{ at, says: at[1].toFixed(0) + ' mΩ', color: GOLD, ...(name === 'underside' ? { anchor: 'start', dx: 7, dy: 14 } : { anchor: 'end', dx: -7, dy: -4 }) }] },
        { x: { name: 'Time (µs)', ticks: [0, 2, 4, 6, 8, 10, 12] }, y: { name: 'Voltage at the load (V), with 2 A from 2 to 7 µs', ticks: [0.8, 0.9, 1, 1.1], range: [0.75, 1.2] }, height: 130, traces: both(volts, v('short')),
            dots: [{ at: low, says: low[1].toFixed(3) + ' V', anchor: 'start', dx: 7, dy: 12, color: GOLD }] }]);
}
function layouts() {
    const five = [['short', 'A: short pair', GRAY, '6 4'], ['detour', 'B: longer return', GOLD], ['underside', 'C: capacitor on the underside', GREEN], ['neck', 'D: longer, narrow supply', VIOLET], ['wide', 'E: longer, wide supply', BLUE]];
    const traces = (kind, x, y, xScale, yScale, wanted) => five.map(([file, name, color, dash]) => [name, points('placement-study/' + file + '-' + kind, x, y, xScale, yScale).filter(wanted), color, dash]);
    return chart('Impedance and load step of all five layouts', [
        { x: hertz(3, 8), y: ohms(1, 4, 'Impedance at the load (mΩ)'), height: 180, quiet: true, traces: traces('ac', 'frequency_Hz', 'Zmag_ohm', 1, 1e3, () => true) },
        { x: { name: 'Time (µs)', ticks: [2, 2.5, 3, 3.5], range: [1.9, 3.5] }, y: { name: 'Voltage at the load (V), with 2 A from 2 µs', ticks: [0.8, 0.9, 1], range: [0.78, 1.02] }, height: 180, traces: traces('transient', 'time_s', 'Vload_V', 1e6, 1, p => p[0] >= 1.9 && p[0] <= 3.5) }]);
}
const field = name => points('field-solvers/pi-' + name, 'frequency_hz', 'Z_magnitude_ohm');
function boards() {
    const near = field('near_same'), far = field('far_same'), end = l => l[l.length - 1], y = ohms(-3, 0);
    return chart('Impedance from the field solver', [
        { title: 'Same place, different values', x: hertz(5, 8), y, height: 140, traces: [['3 × 1 µF', near, BLUE], ['2.7, 0.27 and 0.03 µF', field('near_mixed'), GOLD], ['The same three, ESR 100 mΩ', field('near_mixed_damped'), GREEN, '6 4']] },
        { title: 'Same values, different place', x: hertz(5, 8), y, height: 140, traces: [['3 × 1 µF, near row', near, BLUE], ['3 × 1 µF, far row', far, VIOLET]],
            dots: [{ at: end(far), says: end(far)[1].toFixed(2) + ' Ω', anchor: 'end', dx: -4, dy: -8, color: VIOLET }, { at: end(near), says: end(near)[1].toFixed(2) + ' Ω', anchor: 'end', dx: 0, dy: 30, color: BLUE }] }]);
}
function mesh() {
    const get = k => points('field-solvers/pi-mesh-change', 'frequency_hz', k);
    return chart('Change of the impedance between the last two meshes', [{ x: hertz(5, 8), y: { name: 'Change of the impedance (%)', ticks: [0, 0.5, 1, 1.5, 2], range: [0, 2.1] }, height: 160,
        lines: [{ y: 2, name: 'Limit chosen for this study, 2%', color: GRAY, dash: '2 4' }],
        traces: [['3 × 1 µF, near', get('near_same_percent'), BLUE], ['3 × 1 µF, far', get('far_same_percent'), VIOLET], ['Mixed values', get('near_mixed_percent'), GOLD], ['Mixed values, ESR 100 mΩ', get('near_mixed_damped_percent'), GREEN]] }]);
}
function stub() {
    const dB = (re, im) => c => 20 * Math.log10(Math.hypot(c(re), c(im))), upTo = list => list.filter(p => p[0] <= 4);
    const energy = k => points('field-solvers/si-energy-decay', 'time_step', 'energy_dB').filter((_, i) => csv('field-solvers/si-energy-decay').padding_cells[i] === k).map(([x, y]) => [x / 1000, y]);
    return chart('Reflection of the stub and energy left in the model', [
        { title: 'Simulation against measurement', x: { name: 'Frequency (GHz)', ticks: [0, 1, 2, 3, 4] }, y: { name: 'Reflection S11 (dB)', ticks: [-60, -50, -40, -30, -20, -10, 0] },
            traces: [['Measured by Antmicro', upTo(points('field-solvers/published-vna', 'Freq (MHz)', dB('re(S11)', 'im(S11)'), 1e-3)), GRAY], ['Simulated', upTo(points('field-solvers/two-port', 'frequency_hz', dB('S11_real', 'S11_imag'), 1e-9)), BLUE]] },
        { title: 'How the energy dies away', x: { name: 'Time step (thousands)', ticks: [0, 50, 100, 150, 200], range: [0, 202] }, y: { name: 'Energy left (dB)', ticks: [-60, -40, -20, 0], range: [-62, 2] }, height: 130,
            lines: [{ y: -60, name: 'Stop at −60 dB', color: GRAY, dash: '2 4' }],
            traces: [['Absorber touches the board', energy(0), GOLD], ['10 empty cells before the absorber', energy(10), BLUE], ['14 empty cells before the absorber', energy(14), GREEN, '6 4']] }]);
}

// ---------- Boards ----------
const POWER = '#f4b65f', GROUND = '#6abcf3', BODY = '#465364', EDGE = '#dbe6ec';
function picture(title, height, ...marks) {
    const name = title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family="system-ui, 'Segoe UI', Roboto, Arial, sans-serif">\n`
        + `<title>${name}</title>\n<rect width="${WIDTH}" height="${height}" fill="${INK.bg}"/>\n${marks.flat(9).filter(Boolean).join('\n')}\n</svg>\n`;
}
const swatch = (y, color, name) => [rect(16, y - 11, 28, 12, { fill: color, r: 2 }), text(52, y, name, { size: SIZE, anchor: 'start' })];
const ruler = (x, y, length, name) => [line(x, y, x + length, y, { color: GRAY, width: 1.6 }), line(x, y - 4, x, y + 4, { color: GRAY, width: 1.6 }), line(x + length, y - 4, x + length, y + 4, { color: GRAY, width: 1.6 }), text(x + length + 8, y + 4.5, name, { size: SIZE, anchor: 'start', color: GRAY })];
// The copper of one layout of the placement study, from the geometry that went into the solver.
function strips(name) {
    const g = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/data/placement-study', name + '-geometry.json'), 'utf8'));
    const deep = g.power.some(p => p[2]), unit = deep ? 82 : 41, all = [...g.power, ...g.ground], x0 = deep ? 74 : 60, y0 = 66;
    const X = x => x0 + x * unit, Y = y => y0 + y * unit, bottom = Y(Math.max(...all.map(p => p[1]))) + g.width_g * unit / 2;
    const copper = (points, width, color) => points.slice(1).map((q, i) => {
        const p = points[i], half = width * unit / 2;
        if (p[0] === q[0] && p[1] === q[1]) return rect(X(p[0]) - 0.125 * unit, Y(p[1]) - 0.125 * unit, 0.25 * unit, 0.25 * unit, { fill: color, r: 0 });
        // At a corner each piece runs on by half its width, so that the corner is filled. A connection through the board is no corner.
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]), [ux, uy] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
        const turns = k => k > 0 && k < points.length - 1 && [points[k - 1], points[k + 1]].every(n => n[0] !== points[k][0] || n[1] !== points[k][1]);
        const from = turns(i) ? half : 0, to = turns(i + 1) ? half : 0, a = [X(p[0]) - ux * from, Y(p[1]) - uy * from], b = [X(q[0]) + ux * to, Y(q[1]) + uy * to];
        return rect(Math.min(a[0], b[0]) - Math.abs(uy) * half, Math.min(a[1], b[1]) - Math.abs(ux) * half, Math.abs(b[0] - a[0]) + 2 * Math.abs(uy) * half, Math.abs(b[1] - a[1]) + 2 * Math.abs(ux) * half, { fill: color, r: 0 });
    });
    const [end] = g.power[g.power.length - 1], marks = [copper(g.ground, g.width_g, GROUND), copper(g.power, g.width_p, POWER)];
    marks.push(rect(X(end) - 0.14 * unit, Y(0.2), 0.28 * unit, 0.6 * unit, { fill: BODY, color: EDGE, r: 2, width: 1.4 }), line(X(end), Y(0), X(end), Y(0.2), { color: EDGE, width: 2 }), line(X(end), Y(0.8), X(end), Y(1), { color: EDGE, width: 2 }));
    marks.push(text(X(end) + 0.14 * unit + 7, Y(0.5) + 4.5, '10 µF', { size: SIZE, anchor: 'start' }));
    // The load sits between the two left ends.
    marks.push([0, 1].map(y => circle(X(0), Y(y), 3.5, { fill: INK.bg, color: EDGE, width: 1.6 })), text(X(0) - (deep ? 0.125 : 0) * unit - 10, Y(0.5) + 4.5, 'Load', { size: SIZE, anchor: 'end' }));
    if (deep) {
        const sx = 238, sy = Y(0), down = unit;
        marks.push(text(12, 24, 'Seen through the board', { size: 14, anchor: 'start', bold: true }), text(198, 24, 'One leg from the side', { size: 14, anchor: 'start', bold: true }));
        marks.push(line(204, sy, 344, sy, { color: INK.soft, width: 1, dash: '3 4' }), line(204, sy + down, 344, sy + down, { color: INK.soft, width: 1, dash: '3 4' }), text(344, sy - 7, 'Top', { size: SIZE, anchor: 'end', color: GRAY }), text(344, sy + down - 7, 'Underside', { size: SIZE, anchor: 'end', color: GRAY }));
        marks.push(rect(sx + 0.46 * unit, sy + down + 3, 0.28 * unit, 24, { fill: BODY, color: EDGE, r: 2, width: 1.4 }), text(sx + 0.74 * unit + 6, sy + down + 20, '10 µF', { size: SIZE, anchor: 'start' }));
        marks.push(poly([[sx, sy], [sx, sy + down], [sx + 0.6 * unit, sy + down]], { color: POWER, width: 6 }), text(sx + 10, sy + down / 2 + 4.5, '1 mm', { size: SIZE, anchor: 'start' }), text(sx - 9, sy + 18, 'Load', { size: SIZE, anchor: 'end' }), circle(sx, sy, 3.5, { fill: INK.bg, color: EDGE, width: 1.6 }));
    }
    let y = Math.max(bottom, deep ? Y(1.25) : 0) + 34;
    marks.push(ruler(16, y, unit, '1 mm'));
    const mm = v => v + ' mm wide';
    marks.push(swatch(y + 28, POWER, 'Supply, ' + mm(g.width_p)), swatch(y + 48, GROUND, 'Return, ' + mm(g.width_g)));
    return picture('Copper of layout ' + LETTER[name], Math.round(y + 62), deep ? '' : text(12, 24, 'From above', { size: 14, anchor: 'start', bold: true }), marks);
}
// Both positions of the capacitor row in one drawing. A simulation has only one of them.
function planes() {
    const d = csv('field-solvers/pi-board'), unit = 9.6, x0 = 36, y0 = 58, X = x => x0 + x * unit, Y = y => y0 + (20 - y) * unit, marks = [rect(X(0), Y(20), 30 * unit, 20 * unit, { fill: '#4a3a1c', color: POWER, r: 0, width: 1.2 })];
    d.part.forEach((part, i) => {
        if (part === 'U1' && d.bank[i] === 'far') return;
        const at = [X(d.supply_x_mm[i]), Y(d.supply_y_mm[i])], ground = [X(d.ground_x_mm[i]), Y(d.ground_y_mm[i])], pad = 0.6 * unit, hole = 1.2 * unit;
        marks.push(rect(at[0] - pad / 2, at[1] - pad / 2, pad, pad, { fill: POWER, r: 0 }), rect(ground[0] - hole / 2, ground[1] - hole / 2, hole, hole, { fill: INK.bg, r: 0 }), rect(ground[0] - pad / 2, ground[1] - pad / 2, pad, pad, { fill: GROUND, r: 0 }), circle(ground[0], ground[1], d.ground_via_drill_mm[i] / 2 * unit, { fill: INK.bg }));
    });
    const span = (from, to, y, name) => [line(X(from), Y(y), X(to), Y(y), { color: INK.text, width: 1.4, arrow: 'both' }), text((X(from) + X(to)) / 2, Y(y) - 6, name, { size: SIZE })];
    marks.push(text(X(3) - 6, Y(10) + 24, 'Load', { size: SIZE }), text(X(6.6), Y(16.4), 'Near row', { size: SIZE, bold: true }), text(X(24.6), Y(16.4), 'Far row', { size: SIZE, bold: true }), span(3, 24, 2.6, '21 mm'), line(X(3), Y(7), X(3), Y(2), { color: INK.soft, width: 1, dash: '3 4' }), line(X(24), Y(5.4), X(24), Y(2), { color: INK.soft, width: 1, dash: '3 4' }));
    marks.push(text(12, 24, 'Test board from above', { size: 14, anchor: 'start', bold: true }), text(X(0), Y(20) - 9, '30 mm × 20 mm', { size: SIZE, anchor: 'start', color: GRAY }));
    const y = Y(0) + 28;
    marks.push(swatch(y, '#4a3a1c', 'Supply plane'), swatch(y + 20, POWER, 'Supply pad'), swatch(y + 40, GROUND, 'Ground pad with a via to the plane below'));
    return picture('Test board of the field study with both positions of the capacitors', Math.round(y + 54), marks);
}
// The field in steps of 5 dB. One path holds all cells of one color.
const HEAT = ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'];
function heat() {
    const rows = fs.readFileSync(path.join(ROOT, 'docs/data/field-solvers/electric-field-map.csv'), 'utf8').trim().split('\n').map(r => r.split(',')), xs = rows[0].slice(1).map(Number), ys = rows.slice(1).map(r => Number(r[0]));
    const edges = list => [list[0], ...list.slice(1).map((v, i) => (v + list[i]) / 2), list[list.length - 1]], ex = edges(xs), ey = edges(ys), paths = HEAT.map(() => []), r3 = v => Number(v.toFixed(3));
    const step = dB => Math.max(0, Math.min(9, Math.floor((Number(dB) + 50) / 5)));
    const [left, right, low, high] = [ex[0], ex[ex.length - 1], ey[0], ey[ey.length - 1]];
    rows.slice(1).forEach((row, j) => {
        for (let i = 1; i < row.length;) {
            const color = step(row[i]), from = i;
            while (i < row.length && step(row[i]) === color) i++;
            if (color) paths[color].push('M' + r3(ex[from - 1]) + ' ' + r3(-ey[j + 1]) + 'H' + r3(ex[i - 1]) + 'V' + r3(-ey[j]) + 'H' + r3(ex[from - 1]) + 'z');
        }
    });
    // Two pieces of copper that touch share an edge, and that is no edge of the copper. So only edges that occur once are drawn.
    const d = csv('field-solvers/electric-field-copper'), corners = [0, 1, 2].map(k => d.shape.flatMap((s, i) => s === k ? [d.x_mm[i] + ' ' + -d.y_mm[i]] : []));
    const sides = corners.flatMap(list => list.slice(1).map((end, i) => [list[i], end])), key = side => [...side].sort().join();
    const outline = sides.filter(a => sides.filter(b => key(b) === key(a)).length === 1).map(side => 'M' + side.join('L')).join('');
    const map = '<g id="map">' + HEAT.map((c, k) => k ? '<path d="' + paths[k].join('') + '" fill="' + c + '" stroke="' + c + '" stroke-width="0.02"/>' : '<rect x="' + left + '" y="' + -high + '" width="' + r3(right - left) + '" height="' + r3(high - low) + '" fill="' + c + '"/>').join('\n') + '<path d="' + outline + '" fill="none" stroke="#fff" stroke-width="1" vector-effect="non-scaling-stroke"/></g>';
    const small = 326 / (right - left), big = 326 / 9.6, view = (x, y, u, x1, y2, w, h, id) => '<clipPath id="' + id + '"><rect x="' + x + '" y="' + y + '" width="' + r3(w) + '" height="' + r3(h) + '"/></clipPath><g clip-path="url(#' + id + ')"><use href="#map" transform="translate(' + r3(x - x1 * u) + ' ' + r3(y + y2 * u) + ') scale(' + r3(u) + ')"/></g>';
    const h1 = (high - low) * small, y1 = 56, y2 = y1 + h1 + 58, h2 = 5.5 * big, bar = y2 + h2 + 68;
    return picture('Electric field under the line and its stub at 3 GHz', Math.round(bar + 44), '<defs>' + map + '</defs>',
        text(12, 22, 'The whole line, 38 mm', { size: 14, anchor: 'start', bold: true }), text(12, 46, 'Driven port', { size: SIZE, anchor: 'start', color: GRAY }), text(346, 46, 'Port with 50 Ω', { size: SIZE, anchor: 'end', color: GRAY }),
        view(17, y1, small, left, high, 326, h1, 'all'), rect(17 + (9.4 - left) * small, y1 + (high - 5.3) * small, 9.6 * small, 5.5 * small, { color: '#fff', r: 0, width: 1.4, dash: '4 3' }),
        text(12, y2 - 12, 'The stub, enlarged', { size: 14, anchor: 'start', bold: true }), view(17, y2, big, 9.4, 5.3, 326, h2, 'stub'), ruler(17, y2 + h2 + 14, 2 * big, '2 mm'),
        text(17, bar - 9, 'Electric field compared with the strongest place', { size: SIZE, anchor: 'start' }), HEAT.map((c, k) => rect(17 + k * 32.6, bar, 32.6, 13, { fill: c, r: 0 })), [-50, -40, -30, -20, -10, 0].map((v, i) => text(17 + i * 65.2, bar + 30, String(v).replace('-', '−') + (i === 5 ? ' dB' : ''), { size: SIZE, color: GRAY, anchor: i === 5 ? 'end' : i ? 'middle' : 'start' })));
}

// ---------- Two outputs on one wire, and a pin below ground ----------
const signal = (name, column, from = 1e6, to = 1) => points('protocol/protocol-' + name, 'time_s', column, from, to);
const part = (list, from, to) => list.filter(p => p[0] >= from && p[0] <= to);
const MICRO = { name: 'Time (µs)', ticks: [0, 2, 4, 6, 8, 10] }, NANO = { name: 'Time (ns)', ticks: [40, 60, 80, 100, 120] };
function conflict() {
    const cases = [['A drives HIGH, B drives LOW, 22 Ω each', 'balanced', BLUE], ['The same, but B has 66 Ω', 'unequal', GOLD]], phases = { name: 'Drives', spans: [[0, 2, 'A'], [2, 6, 'A and B'], [6, 8, 'B'], [8, 10, 'none']] };
    const panel = (y, column, by, says, quiet) => ({ x: MICRO, y, quiet, phases: quiet ? undefined : phases, traces: cases.map(([name, file, color]) => [name, signal(file, column, 1e6, by), color]),
        dots: cases.map(([, file, color]) => { const at = valueAt(signal(file, column, 1e6, by), 4); return { at, says: says(at[1]), color, bare: true, dy: -7 }; }) });
    return chart('Two outputs drive one bus against each other', [panel({ name: 'Voltage on the bus (V)', ticks: [0, 1, 2, 3], range: [0, 3.6] }, 'bus_V', 1, v => +v.toFixed(3) + ' V'),
        panel({ name: 'Current from output A (mA)', ticks: [0, 20, 40, 60, 80], range: [0, 90] }, 'high_driver_A', 1e3, v => +v.toFixed(1) + ' mA', true)]);
}
function together() {
    const cases = [['Open drain with a pullup', 'open-drain', BLUE], ['Fault: a third output drives HIGH', 'wrong-push-pull', GOLD]], phases = { name: 'LOW by', spans: [[0, 2, 'none'], [2, 4, 'A'], [4, 6, 'A and B'], [6, 8, 'B'], [8, 10, 'none']] };
    const volts = file => signal(file, 'bus_V'), current = file => signal(file, 'supply_current_A', 1e6, -1e3), mark = (list, t, says, color, dy = -7) => { const at = valueAt(list, t); return { at, says: says(at[1]), color, bare: true, dy }; };
    return chart('Two LOW outputs on an open-drain bus, and the same bus with a fault', [
        { x: MICRO, y: { name: 'Voltage on the bus (V)', ticks: [0, 1, 2, 3], range: [0, 3.6] }, phases, traces: cases.map(([name, file, color]) => [name, volts(file), color]),
            dots: [mark(volts('wrong-push-pull'), 3, v => v.toFixed(2) + ' V', GOLD), mark(volts('wrong-push-pull'), 5, v => v.toFixed(2) + ' V', GOLD), mark(volts('open-drain'), 5, v => (v * 1e3).toFixed(0) + ' mV', BLUE)] },
        { x: MICRO, y: { name: 'Current from the supply (mA)', ticks: [0, 25, 50, 75, 100], range: [0, 118] }, quiet: true, traces: cases.map(([name, file, color]) => [name, current(file), color]),
            dots: [mark(current('wrong-push-pull'), 3, v => v.toFixed(0) + ' mA', GOLD), mark(current('wrong-push-pull'), 5, v => v.toFixed(0) + ' mA', GOLD), mark(current('open-drain'), 5, v => v.toFixed(1) + ' mA', BLUE)] }]);
}
function released() {
    const middle = signal('released', 'bias_100k_V'), at = valueAt(middle, 12.005);
    return chart('Voltage on three lines after their outputs switch off', [{ x: { name: 'Time (µs)', ticks: [0, 10, 20, 30] }, y: { name: 'Voltage on the line (V)', ticks: [0, 1, 2, 3], range: [0, 3.6] }, height: 170,
        traces: [['1 TΩ to ground', signal('released', 'nearly_floating_V'), BLUE], ['100 kΩ to ground', middle, GOLD], ['10 kΩ to ground', signal('released', 'bias_10k_V'), GREEN]],
        lines: [{ x: 2.005, name: 'The outputs switch off', color: GRAY, dash: '2 4' }], dots: [{ at, says: at[1].toFixed(2) + ' V', anchor: 'start', dx: 8, dy: -17, color: GOLD }, { at, says: '10 µs after the switch-off', anchor: 'start', dx: 8, dy: -2, color: GOLD, bare: true }] }]);
}
function undershoot() {
    const slow = part(signal('ringing', 'pin_V', 1e9), 40, 120), low = lowest(slow);
    return chart('A pin rings below ground after a falling edge', [{ x: NANO, y: { name: 'Voltage at the pin (V)', ticks: [-1, 0, 1, 2, 3], range: [-1.6, 3.6] }, height: 200,
        traces: [['The source falls in 2 ns', part(signal('ringing', 'source_V', 1e9), 40, 120), GRAY, '2 4'], ['Pin with 20 Ω in the path', slow, BLUE], ['Pin with 63.25 Ω in the path', part(signal('damped', 'pin_V', 1e9), 40, 120), GOLD]],
        dots: [{ at: low, says: low[1].toFixed(3).replace('-', '−') + ' V', anchor: 'start', dx: 9, dy: 9, color: BLUE }] }]);
}
function reference() {
    const get = k => part(signal('reference', k, 1e9), 40, 120), mark = (k, color, dy) => { const at = valueAt(get(k), 75); return { at, says: String(Math.round(at[1])).replace('-', '−') + ' V', color, bare: true, dy }; };
    return chart('A scope shows −1 V while the pin stays at 0 V', [{ x: NANO, y: { name: 'Voltage (V)', ticks: [-1, 0, 1, 2, 3], range: [-1.6, 3.6] }, height: 200,
        traces: [['Ground clip of the probe', get('reference_shift_V'), GOLD], ['Pin against its own ground', get('pin_local_V'), BLUE], ['What the scope shows', get('displayed_V'), GREEN, '6 4']],
        dots: [mark('reference_shift_V', GOLD, -7), mark('pin_local_V', BLUE, -7), mark('displayed_V', GREEN, 18)] }]);
}

const CHARTS = {
    'protocol/contention': conflict,
    'protocol/open-drain': together,
    'protocol/released': released,
    'protocol/undershoot': undershoot,
    'protocol/reference': reference,
    'pdn/bank-comparison': banks,
    'pdn/shared-inductance': shared,
    'pdn/local-capacitance': () => steps('Load step with three local capacitors', [['local-1u', '1 µF', BLUE], ['local-10u', '10 µF', GREEN], ['local-100u', '100 µF', GOLD]]),
    'pdn/distribution-inductance': () => steps('Load step with three path inductances', [['path-1n', '1 nH', BLUE], ['local-10u', '10 nH', GREEN], ['path-30n', '30 nH', GOLD]]),
    'pdn/plane-capacitance-calculated': plates,
    'pdn/murata-stress-reported': stress,
    'pdn/inrush-calculated': inrush,
    'link-power/pdn-impedance': die,
    'link-power/pdn-load': rhythm,
    'link-power/passive-ctle': equalizer,
    'link-power/tolerance-mc': tolerance,
    ...Object.fromEntries(['short', 'detour', 'underside', 'neck', 'wide'].map(n => ['placement-study/' + n + '-results', () => layout(n)])),
    'placement-study/comparison': layouts,
    ...Object.fromEntries(['short', 'detour', 'underside', 'neck', 'wide'].map(n => ['placement-study/' + n + '-layout', () => strips(n)])),
    'field-solvers/pi-layout': planes,
    'field-solvers/electric-field': heat,
    'field-solvers/pi-impedance': boards,
    'field-solvers/pi-convergence': mesh,
    'field-solvers/si-boundary-review': stub
};

function renew(names) {
    for (const folder of fs.readdirSync(path.join(ROOT, 'docs/data'))) {
        const file = path.join(ROOT, 'docs/data', folder, 'manifest.json');
        if (!fs.existsSync(file)) continue;
        const before = fs.readFileSync(file, 'utf8');
        let text = before;
        for (const name of names.filter(n => (JSON.parse(before).files || {})[n])) {
            const bytes = fs.readFileSync(path.join(ROOT, name)), hash = crypto.createHash('sha256').update(bytes).digest('hex');
            // Only the two values change. The rest of the file stays as the solver script wrote it.
            text = text.replace(new RegExp('("' + name.replace(/[.]/g, '\\.') + '": \\{)([^}]*)'), (_, key, record) => key + record.replace(/("sha256": ")[0-9a-f]{64}/, '$1' + hash).replace(/("bytes": )\d+/, '$1' + bytes.length));
            const now = JSON.parse(text).files[name];
            if (now.sha256 !== hash || now.bytes !== bytes.length) throw new Error('no record for ' + name + ' in ' + file);
        }
        if (text !== before) fs.writeFileSync(file, text);
    }
}

function main(check) {
    const wrong = [];
    for (const [name, draw] of Object.entries(CHARTS)) {
        const file = path.join(FIGURES, name + '.svg'), picture = draw();
        if (!check) fs.writeFileSync(file, picture);
        else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== picture) wrong.push(name + '.svg is not what the data gives');
    }
    if (!check) renew(Object.keys(CHARTS).map(n => 'assets/figures/' + n + '.svg'));
    for (const w of wrong) console.log('  ' + w);
    console.log((wrong.length ? 'FAIL' : 'PASS') + ' - ' + Object.keys(CHARTS).length + ' charts and drawings of results ' + (check ? 'match their data in docs/data' : 'drawn') + ', ' + wrong.length + ' problems.');
    process.exitCode = wrong.length ? 1 : 0;
}

module.exports = { CHARTS, csv, points };
if (require.main === module) main(process.argv.includes('--check'));
