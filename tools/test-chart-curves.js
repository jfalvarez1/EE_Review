#!/usr/bin/env node
'use strict';
// Reads the charts back the way a person does.
// Part 1 looks at every canvas of the course, at the start, with each slider at both ends and with every choice of a menu.
//   - The numbers of an axis stand where their values belong, evenly or by factors of ten.
//   - An axis of the shared code has at least two numbers. A vertical one without a name, as in a timing diagram, needs none.
//   - No curve is pressed flat against the edge of its chart. It leaves the chart there instead.
//   - The level part of a curve does not lie above the top of its chart, where nobody sees it.
//   - No curve goes on beyond the left or right edge of the picture, and no number of an axis stands there.
//   - No coordinate is "not a number".
//   - Zero, a tiny and a huge number typed into a field neither stop the page nor keep it busy for a second.
//     A machine that is slower than the one this was written on gets more time, in proportion to a fixed calculation.
// Part 1 compares the numbers of an axis only with each other. A curve at the wrong height passes it.
// Part 2 calculates the curves of the charts named there again and compares them with what is drawn.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
process.chdir(path.join(__dirname, '..'));
const { render } = require('./test-diagram-geometry.js'), { createLessonContext } = require('./validate-schematics.js'), vm = require('vm');
const took = work => { const start = process.hrtime.bigint(); work(); return Number(process.hrtime.bigint() - start) / 1e6; };
// How many times slower this machine is right now. The calculation takes 55 ms on the reference machine.
const slower = () => { const runs = [1, 2, 3].map(() => { const { context } = createLessonContext('<p></p>'), sum = new vm.Script('(() => { let s = 0; for (let i = 1; i < 4e5; i++) s += Math.sin(i) * Math.sqrt(i); return s; })()'); return took(() => sum.runInContext(context)); }); return Math.max(1, runs.sort((a, b) => a - b)[1] / 55); };
let checked = 0;
const ok = (yes, text) => { checked++; assert.ok(yes, text); };
const close = (got, want, slack, text) => { checked++; assert.ok(Math.abs(got - want) <= slack, `${text}: ${got} instead of ${want}, allowed ±${slack}`); };

// ---- What a canvas shows since its last cleaning ----
const PREFIX = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, 'μ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
const number = text => {
    const m = /^([−+–-]?[\d,]*\.?\d+)\s*([pnuµμmkKMG]?)(Hz|V|A|Ω|s|dB|%|°C|°|W|C|S|F|H)?$/.exec(text.replace(/\s/g, ' ').trim());
    return m && { value: parseFloat(m[1].replace(/[−–]/, '-').replace(/,/g, '')) * (PREFIX[m[2]] || 1), unit: m[3] || '' };
};
const read = operations => {
    let paths = [], words = [], frames = [], path = null, shift = [0, 0], turned = false, dash = false, rect = null, box = null; const stack = [], bad = [];
    for (const [n, op] of operations.entries()) {
        const m = /^(\w+)\((.*)\)$/s.exec(op), name = m ? m[1] : op, a = m ? m[2].split(',') : [], at = () => [+a[0] + shift[0], +a[1] + shift[1]];
        if (/^(moveTo|lineTo|arc|rect|fillRect|strokeRect)$/.test(name) && a.some(v => !Number.isFinite(+v))) bad.push(op);
        if (name === 'save') stack.push([shift, turned, box]);
        else if (name === 'restore') [shift, turned, box] = stack.pop() || [[0, 0], false, null];
        else if (name === 'rect') rect = [...at(), +a[2], +a[3]];
        else if (name === 'clip') box = rect;
        else if (name === 'translate') shift = at();
        else if (name === 'rotate') turned = +a[0] !== 0;
        else if (name === 'setLineDash') dash = a[0] !== '[]' && a[0] !== '';
        else if (name === 'clearRect' && shift.some(v => v)) {
            // The second panel of a chart clears its own part only.
            const [x, y] = at(), inside = p => p[0] >= x && p[0] <= x + +a[2] && p[1] >= y && p[1] <= y + +a[3];
            paths = paths.filter(p => !p.points.every(inside)); words = words.filter(w => !inside([w.x, w.y])); frames = frames.filter(f => !inside([f.left, f.top])); path = null;
        }
        else if (name === 'clearRect' || name === 'fillRect' && +a[0] === 0 && +a[1] === 0 && +a[2] > 300) { paths = []; words = []; frames = []; path = null; }
        // The shared axis code clears the canvas, saves the pen and paints the plot area.
        else if (name === 'fillRect' && operations[n - 1] === 'save' && operations[n + 1] === 'beginPath' && /^clearRect\(/.test(operations[n - 2])) { const [left, top] = at(); frames.push({ left, top, right: left + +a[2], bottom: top + +a[3] }); }
        else if (name === 'beginPath') path = null;
        else if (name === 'moveTo') { path = { points: [at()], dash, box }; paths.push(path); }
        else if (name === 'lineTo' && path) path.points.push(at());
        else if (name === 'arc') { paths.push({ points: [at()], dot: +a[2] }); path = null; }
        else if (name === 'fillText') {
            if (!Number.isFinite(+a.at(-1)) || !Number.isFinite(+a.at(-2))) bad.push(op);
            words.push({ text: a.slice(0, -2).join(',').trim(), x: +a.at(-2) + shift[0], y: +a.at(-1) + shift[1], turned });
        }
    }
    return { paths, words, frames, bad, unclosed: stack.length, curves: paths.filter(p => p.points.length > 12), dots: paths.filter(p => p.dot).map(p => p.points[0]) };
};
// The largest distance in pixels between numbers and their even (or logarithmic) places.
const distance = (run, scale) => {
    const v = run.map(q => scale(q.value)), at = run.map(q => q.at), n = run.length; if (!v.every(Number.isFinite)) return Infinity;
    const mv = v.reduce((a, b) => a + b) / n, ma = at.reduce((a, b) => a + b) / n, k = v.reduce((s, x, i) => s + (x - mv) * (at[i] - ma), 0) / v.reduce((s, x) => s + (x - mv) ** 2, 0);
    return Math.max(...v.map((x, i) => Math.abs(ma + k * (x - mv) - at[i])));
};
// Numbers that stand in one row or column. A new panel starts where the unit or the direction changes.
const runsOf = words => {
    const runs = [];
    for (const [same, along] of [['x', 'y'], ['y', 'x']]) {
        const lines = new Map();
        for (const w of words) { const n = !w.turned && number(w.text); if (n) { const key = Math.round(w[same] * 2) / 2; lines.set(key, [...(lines.get(key) || []), { ...n, at: w[along], text: w.text }]); } }
        for (const [key, all] of lines) {
            let run = [];
            const keep = () => { if (run.length > 2) runs.push({ along, key, run }); };
            for (const q of all.sort((a, b) => a.at - b.at)) {
                const last = run.at(-1), before = run.at(-2);
                if (last && last.value === q.value && last.unit === q.unit && Math.abs(last.at - q.at) < 0.5) continue;
                if (last && (last.unit !== q.unit || last.value === q.value || before && Math.sign(q.value - last.value) !== Math.sign(last.value - before.value))) { keep(); run = []; }
                run.push(q);
            }
            keep();
        }
    }
    return runs;
};
// The longest piece of a curve that lies exactly at its highest or lowest point, as a share of its width.
const flat = ({ points, box }) => {
    if (points.length < 40) return 0;
    const ys = points.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys), width = Math.max(...points.map(p => p[0])) - Math.min(...points.map(p => p[0]));
    if (hi - lo < 8 || width < 20 || new Set(ys.map(y => y.toFixed(2))).size < 8) return 0;
    let most = 0;
    // A level part that the clipping cuts away is not seen here. Above the chart it is the business of hidden().
    for (const edge of [lo, hi].filter(y => !box || y > box[1] - 1 && y < box[1] + box[3] + 1)) for (let i = 0, start = -1; i <= points.length; i++) {
        const on = i < points.length && Math.abs(ys[i] - edge) < 1e-6;
        if (on && start < 0) start = i;
        if (!on && start >= 0) { if (i - start >= 5) most = Math.max(most, Math.abs(points[i - 1][0] - points[start][0]) / width); start = -1; }
    }
    return most;
};

// The share of a curve that is level and lies above the area it is cut to, or above the picture if nothing cuts it.
const hidden = ({ points, box }, width) => {
    box = box || [0, 0, width];
    const [x, y, w] = box, seen = points.filter(p => p[0] >= x - 1 && p[0] <= x + w + 1); if (seen.length < 13) return 0;
    let out = 0;
    for (let i = 1; i < seen.length; i++) { const [a, b] = [seen[i - 1], seen[i]], dx = Math.abs(b[0] - a[0]); if (a[1] < y - 1 && b[1] < y - 1 && Math.abs(b[1] - a[1]) < 0.05 * dx) out += dx; }
    return out / w;
};

// A level line of two points, such as a limit, that lies above or below the plot area of the shared axis code.
const lost = ({ paths, frames }) => frames.length !== 1 ? [] : paths.filter(({ points: p }) => p.length === 2 && Math.abs(p[0][1] - p[1][1]) < 0.01 && Math.abs(p[1][0] - p[0][0]) > 0.9 * (frames[0].right - frames[0].left) && (p[0][1] < frames[0].top - 1 || p[0][1] > frames[0].bottom + 1));

// ---- Part 1: every canvas ----
// Rows of numbers that are no axis, or whose last number had to move.
const NO_AXIS = {
    '1-1 ia-canvas': 'three CMRR results', '1-3 bode-canvas': 'the top number is moved down into the picture', '1-7 ds-canvas': 'values at the ends of two bars', '2-16 nb-canvas': 'values under bars', '5-4 ml-canvas': 'capacitances beside a stacked bar',
    '5-39 cm-canvas': 'errors beside bars', '12-3 mosfet-iv-canvas': 'gate voltages beside their curves', '14-4 boost-canvas': 'peak, average and zero of a current', '14-9 cl-canvas': 'a table of powers',
    '17-17 arch-deep-dive-canvas': 'values under bars', '30-4 eq-ffepulse': 'values under samples',
    '30-4 eq-ctlepulse': 'values under samples'
};
// Level parts above the chart that belong there.
const ABOVE = { '5-5 loadline-canvas': 'a saturated transistor: its curve would need more current than the load line has' };
// Curves that are level in the circuit as well.
const LEVEL = {
    'constant on one side of a corner frequency': ['1-4 bw-canvas', '2-1 tia-canvas', '2-2 cmrr-freq-canvas', '2-3 filt-canvas', '3-3 bd-canvas', '3-5 dominant-pole-canvas', '3-5 compensation-canvas', '3-10 zero-effect-canvas',
        '5-3 hf-bode', '5-4 cs-canvas', '5-4 ml-canvas', '5-6 miller-canvas', '5-7 zout-freq-canvas', '5-8 freq-response-canvas', '5-15 ft-canvas', '5-23 ef-zout', '5-24 wb-bode', '11-1 gbw-canvas', '12-2 gbw-canvas', '12-10 filter-atten-canvas', '12-13 opamp-canvas', '28-6 cd-canvas'],
    'no current or no signal there': ['2-5 pk-canvas', '4-1 pn-canvas', '4-2 rc-canvas', '6-1 mos-canvas', '6-3 cs-canvas', '7-2 classab-canvas', '9-4 555-canvas', '10-1 rt-canvas', '10-1 gnd-canvas', '14-6 fb-canvas', '30-4 eq-pulse'],
    'held at a rail, a limit, a plateau or the final value': ['1-3 int-canvas', '1-4 sr-canvas', '5-6 ce-canvas', '5-36 bt-canvas', '6-1 iv-family-canvas', '6-10 m5l10-vtc', '6-12 sw-canvas', '6-12 qg-curve-canvas', '7-4 prot-canvas', '12-3 mosfet-iv-canvas', '12-12 mos-canvas',
        '14-8 ss-canvas', '14-10 seq-canvas', '17-2 adc-canvas', '17-3 sh-canvas', '19-11 gd-canvas', '27-2 tl-canvas', '28-7 hp-canvas']
};
// Curves that go on beyond the sides of the picture for a reason.
const LEAVES = {
    '3-9 nyquist-canvas': 'the loop gain has no limit toward 0 Hz', '3-9 nyquist-margins-canvas': 'the loop gain has no limit toward 0 Hz', '3-10 zero-effect-canvas': 'one root goes toward minus infinity',
    '16-4 pwd-canvas': 'the end of the time window cuts the last pulse'
};
// How far a curve or a number of an axis goes on beyond the sides of the picture, in pixels. Text is centered on its place.
const beyond = (shown, width) => Math.max(0, ...[...shown.curves.flatMap(c => c.points.map(p => p[0])), ...runsOf(shown.words).filter(r => r.along === 'x').flatMap(r => r.run.map(q => q.at))].flatMap(x => [-x, x - width]));
const level = new Set(Object.values(LEVEL).flat()), used = { axis: new Set(), level: new Set(), leaves: new Set(), above: new Set() }, count = { lessons: 0, looks: 0, axes: 0, curves: 0, frames: 0, typed: 0 };
// Numbers beside and below the plot area of the shared axis code.
const bare = ({ words, frames }) => frames.flatMap(f => {
    const digits = words.filter(w => !w.turned && /\d/.test(w.text)), beside = digits.filter(w => w.x < f.left && w.x > f.left - 30 && w.y > f.top - 2 && w.y < f.bottom + 10), below = digits.filter(w => Math.abs(w.y - f.bottom - 15) < 4 && w.x > f.left - 2 && w.x < f.right + 2);
    const named = words.some(w => w.turned && w.text && w.x < f.left && w.x > f.left - 120 && w.y > f.top && w.y < f.bottom);
    return [...named && beside.length < 2 ? ['the vertical axis has fewer than two numbers'] : [], ...below.length < 2 ? ['the horizontal axis has fewer than two numbers'] : []];
});
const put = (el, value) => { el.value = value; for (const type of ['input', 'change']) for (const fn of el._listeners.get(type) || []) fn({ target: el }); };
const problems = new Map();
const judge = (name, shown, state, width) => {
    const wrong = [], over = beyond(shown, width);
    if (over > 1 && LEAVES[name]) used.leaves.add(name);
    else if (over > 1) wrong.push(`a curve or a number stands ${over.toFixed(0)} px beyond the side of the picture`);
    if (shown.unclosed) wrong.push(`save() without restore(), ${shown.unclosed} times, so the next picture is painted in the wrong place`);
    if (shown.bad.length) wrong.push('a coordinate is not a number: ' + shown.bad[0]);
    count.frames += shown.frames.length; wrong.push(...bare(shown));
    for (const { along, run } of runsOf(shown.words)) {
        count.axes++;
        const off = Math.min(distance(run, v => v), distance(run, Math.log10));
        if (off <= 2) continue;
        if (NO_AXIS[name]) used.axis.add(name); else wrong.push(`the numbers along ${along} stand up to ${off.toFixed(1)} px from their places: ${run.map(q => q.text).join(' ')}`);
    }
    if (lost(shown).length) wrong.push('a level line lies outside the plot area');
    for (const curve of shown.curves) {
        count.curves++;
        const gone = hidden(curve, width);
        if (gone > 0.05 && ABOVE[name]) used.above.add(name);
        else if (gone > 0.05) wrong.push(`the level part of a curve lies above the chart for ${(100 * gone).toFixed(0)}% of its width`);
        const share = flat(curve);
        if (share <= 0.03) continue;
        if (level.has(name)) used.level.add(name); else wrong.push(`a curve is flat at its edge for ${(100 * share).toFixed(0)}% of its width`);
    }
    if (wrong.length && !problems.has(name)) problems.set(name, `${state}: ${wrong[0]}`);
};
const only = process.argv[2];
for (const mod of fs.readdirSync('lessons').filter(d => /^module-\d+$/.test(d))) for (const file of fs.readdirSync('lessons/' + mod).filter(f => /^lesson-\d+\.html$/.test(f))) {
    const lesson = +mod.slice(7) + '-' + +file.slice(7, -5); if (only && only !== lesson) continue;
    const html = fs.readFileSync(`lessons/${mod}/${file}`, 'utf8'), ids = [...html.matchAll(/<canvas\b[^>]*\bid="([^"]+)"/g)].map(m => m[1]); if (!ids.length) continue;
    const page = render(`lessons/${mod}/${file}`), seen = {}; count.lessons++;
    const look = state => { for (const id of ids) { const all = page.document.getElementById(id).getContext('2d').operations, fresh = all.slice(seen[id] || 0); seen[id] = all.length; if (fresh.length) { count.looks++; judge(`${lesson} ${id}`, read(fresh), state, page.document.getElementById(id).width); } } };
    look('at the start');
    for (const [tag] of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) {
        const get = key => (new RegExp('\\b' + key + '="([^"]*)"').exec(tag) || [])[1], id = get('id'); if (!id) continue;
        const el = page.document.getElementById(id), home = el.value;
        for (const value of [get('min'), get('max')]) if (value !== undefined) { put(el, value); look(`${id} at ${value}`); }
        put(el, home); look(`${id} back at ${home}`);
    }
    // Two sliders at their ends at once.
    const ranges = [...html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)].map(([tag]) => ['id', 'min', 'max'].map(key => (new RegExp('\\b' + key + '="([^"]*)"').exec(tag) || [])[1])).filter(r => r.every(v => v !== undefined));
    for (const [i, [a, ...ends]] of ranges.entries()) for (const [b, ...others] of ranges.slice(i + 1)) {
        const one = page.document.getElementById(a), two = page.document.getElementById(b), home = [one.value, two.value];
        for (const v of ends) { put(one, v); for (const w of others) { put(two, w); look(`${a} at ${v} and ${b} at ${w}`); } }
        put(one, home[0]); put(two, home[1]); for (const canvas of ids) seen[canvas] = page.document.getElementById(canvas).getContext('2d').operations.length;
    }
    for (const [, attributes, inner] of html.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/g)) {
        const id = (/\bid="([^"]+)"/.exec(attributes) || [])[1], choices = [...inner.matchAll(/<option\b[^>]*\bvalue="([^"]*)"/g)].map(m => m[1]); if (!id || choices.length < 2) continue;
        const el = page.document.getElementById(id), home = el.value;
        for (const value of choices) { put(el, value); look(`${id} at ${value}`); }
        put(el, home); look(`${id} back at ${home}`);
    }
    // Typed values. A picture of nonsense is allowed here, a page that stops or hangs is not.
    for (const [tag] of html.matchAll(/<input\b[^>]*type="(?:text|number)"[^>]*>/g)) {
        const id = (/\bid="([^"]+)"/.exec(tag) || [])[1]; if (!id) continue;
        const el = page.document.getElementById(id), home = el.value;
        for (const value of ['0', '1e-12', '1e12', '', home]) {
            let fault = '', ms = 0; count.typed++;
            try { ms = took(() => put(el, value)); if (ms > 1000) ms = Math.min(ms, took(() => put(el, value))); } catch (e) { fault = 'stops with ' + e.message; }
            if (!fault && ms > 1000) { const times = slower(); if (ms > 1000 * times) fault = `takes ${ms.toFixed(0)} ms on a machine ${times.toFixed(1)} times slower than the reference`; }
            if (fault && !problems.has(`${lesson} ${id}`)) problems.set(`${lesson} ${id}`, `"${value}" typed: the page ${fault}`);
        }
        for (const canvas of ids) seen[canvas] = page.document.getElementById(canvas).getContext('2d').operations.length;
    }
}
checked += count.axes + count.curves + count.frames + count.typed;
assert.deepEqual([...problems].map(([k, v]) => k + ' · ' + v), [], 'charts that do not show what they plot');
if (only) { console.log(`Lesson ${only}: ${count.looks} looks, ${count.axes} axes, ${count.curves} curves.`); process.exit(0); }
assert.deepEqual(Object.keys(NO_AXIS).filter(n => !used.axis.has(n)), [], 'listed as no axis, but nothing there needs it');
assert.deepEqual([...level].filter(n => !used.level.has(n)), [], 'listed as level, but no curve there is');
assert.deepEqual(Object.keys(LEAVES).filter(n => !used.leaves.has(n)), [], 'listed as leaving the picture, but no curve there does');
assert.deepEqual(Object.keys(ABOVE).filter(n => !used.above.has(n)), [], 'listed as level above the chart, but nothing there is');
ok(count.lessons > 150 && count.axes > 1900 && count.curves > 4000 && count.frames > 400 && count.typed > 900, `too little was read: ${JSON.stringify(count)}`);

// The checks above have to notice the faults they are for.
{
    const line = (values, place) => ['clearRect(0,0,600,300)', ...values.map((t, i) => `fillText(${t},${place(i)},280)`)], even = i => 50 + 100 * i;
    const off = words => Math.max(0, ...runsOf(read(words).words).map(({ run }) => Math.min(distance(run, v => v), distance(run, Math.log10))));
    ok(off(line(['100', '10k', '1M', '100M', '10G'], even)) < 0.1 && off(line(['100', '10k', '1M', '100M', '1G'], even)) > 2, 'a wrong last number of a logarithmic axis');
    ok(off(line(['0', '5', '10', '15'], even)) < 0.1 && off(line(['0', '5', '10', '20'], even)) > 2, 'a wrong last number of an even axis');
    ok(off(line(['0', '0.05', '0.09', '0.14', '0.19'], i => 50 + 144 * i)) > 2, 'numbers rounded away from their places');
    const trace = step => beyond(read(['clearRect(0,0,600,300)', 'moveTo(60,20)', ...Array.from({ length: 20 }, (_, i) => `lineTo(${60 + step * (i + 1)},40)`)]), 600);
    ok(trace(27) === 0 && trace(40) === 260 && trace(-5) === 40 && beyond(read(line(['0', '5', '10', '15'], i => 50 + 200 * i)), 600) === 50, 'a curve or a number beyond the side of the picture');
    const curve = clamp => ({ points: Array.from({ length: 200 }, (_, i) => [i * 3, clamp ? Math.max(40, 200 - 1.2 * i) : 200 - 1.2 * i]) });
    ok(flat(curve(false)) === 0 && flat(curve(true)) > 0.2, 'a curve pressed against the top');
    const shelf = top => read(['clearRect(0,0,600,300)', 'save', 'beginPath', 'rect(60,20,500,240)', 'clip', 'moveTo(60,' + top + ')', ...Array.from({ length: 50 }, (_, i) => `lineTo(${70 + 10 * i},${top + Math.max(0, i - 25) * 12})`), 'restore']).curves.map(hidden)[0];
    ok(shelf(30) === 0 && shelf(5) > 0.4 && shelf(5) < 0.6, 'the level part of a curve above the chart');
    const frame = (numbers, side = ['1', '2'], name = 'VBE (V)') => read(['clearRect(0,0,600,300)', 'save', 'fillRect(60,20,500,240)', 'beginPath', ...numbers.map((t, i) => `fillText(${t},${60 + 100 * i},275)`), ...side.map((t, i) => `fillText(${t},52,${264 - 100 * i})`), 'save', 'translate(15,140)', 'rotate(-1.57)', `fillText(${name},0,0)`, 'restore']);
    ok(bare(frame(['0', '1', '2'])).length === 0 && bare(frame([])).length === 1 && bare(frame(['0'])).length === 1, 'a horizontal axis without numbers');
    ok(bare(frame(['0', '1'], ['5'])).length === 1 && bare(frame(['0', '1'], [])).length === 1 && bare(frame(['0', '1'], [], '')).length === 0, 'a vertical axis without numbers');
    const pair = read(['clearRect(0,0,600,300)', 'fillText(left,10,10)', 'save', 'translate(300,0)', 'clearRect(0,0,300,300)', 'fillText(right,10,10)', 'restore']);
    assert.deepEqual(pair.words.map(w => w.text + ' ' + w.x), ['left 10', 'right 310'], 'the second panel leaves the first one alone');
    ok(read(['save', 'translate(9,9)', 'save', 'restore']).unclosed === 1 && read(['save', 'restore']).unclosed === 0, 'a drawing state that is never closed');
    ok(read(['moveTo(1,NaN)']).bad.length === 1 && read(['lineTo(Infinity,1)']).bad.length === 1, 'coordinates that are no numbers');
}

// ---- Part 2: single charts, calculated again ----
const open = (m, l, set = {}, mutate) => { const page = render(`lessons/module-${m}/lesson-${l}.html`, mutate); return Object.assign(page, { set(values) { for (const [id, v] of Object.entries(values)) put(page.document.getElementById(id), String(v)); }, text: id => page.document.getElementById(id).textContent.replace(/\u00a0/g, ' '), chart(id) { return chart(page, id); } }, page.context && Object.keys(set).length ? (() => { for (const [id, v] of Object.entries(set)) put(page.document.getElementById(id), String(v)); return {}; })() : {}); };
// A chart with its axes: x(px) and y(px) turn places into values. The panel of a column is chosen by its unit or its number.
const chart = (page, id) => {
    const shown = read(page.document.getElementById(id).getContext('2d').operations), runs = runsOf(shown.words);
    const scale = (run, drop) => {
        const log = distance(run, Math.log10) < distance(run, v => v), f = log ? Math.log10 : v => v, a = run[0], b = run.at(-1);
        return px => { const v = f(a.value) + (px + drop - a.at) / (b.at - a.at) * (f(b.value) - f(a.value)); return log ? 10 ** v : v; };
    };
    // Numbers of a vertical axis stand a few pixels below their grid line, those of a horizontal one centered on it.
    const columns = runs.filter(r => r.along === 'y'), rows = runs.filter(r => r.along === 'x');
    return { ...shown, columns, rows, x: scale((rows.find(r => r.run.length > 3) || rows[0] || { run: [{ value: 0, at: 0 }, { value: 1, at: 1 }] }).run, 0), y: (n = 0, drop = 4) => scale(columns[n].run, drop), says: re => shown.words.some(w => re.test(w.text)) };
};
// Seconds for each unit of the time axis, from its name.
const seconds = c => { const w = c.words.map(q => /^Time \(([mµn]?)s\)$/.exec(q.text)).find(Boolean); ok(w, 'the time axis has a name with a unit'); return { '': 1, m: 1e-3, 'µ': 1e-6, n: 1e-9 }[w[1]]; };
// The value of a curve at x, between its points.
const at = (points, x) => { const i = points.findIndex((p, k) => k && (points[k - 1][0] - x) * (p[0] - x) <= 0); if (i < 0) return NaN; const [a, b] = [points[i - 1], points[i]]; return b[0] === a[0] ? a[1] : a[1] + (x - a[0]) / (b[0] - a[0]) * (b[1] - a[1]); };
const solve = (f, lo, hi) => { const up = f(lo) < 0; for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (f(mid) < 0 === up) lo = mid; else hi = mid; } return (lo + hi) / 2; };
const dB = v => 20 * Math.log10(v), deg = 180 / Math.PI;

// 02-10. The output changes at half the hysteresis below each threshold for a falling input, and above it for a rising one.
{
    const page = open('02', '10');
    for (const [low, high, width, vin] of [[2, 4, 0.1, 3], [1, 2.5, 0.4, 5], [2, 3, 0, 0]]) {
        page.set({ 'win-vlo': low, 'win-vhi': high, 'win-hyst': width, 'win-vin': vin }); const c = page.chart('win-canvas'), steps = c.paths.filter(p => p.points.length === 6), what = `02-10 ${low} V to ${high} V, hysteresis ${width} V: `;
        ok(steps.length === (width ? 2 : 1), what + steps.length + ' curves'); steps.forEach((s, i) => [low, high].forEach((v, k) => close(c.x(s.points[1 + 2 * k][0]), v + (i ? 1 : -1) * width / 2, 0.006, `${what}step ${k + 1} of curve ${i + 1}`)));
        close(c.x(c.dots[0][0]), vin, 0.006, what + 'dot'); ok(c.says(new RegExp(`^Vin = ${vin.toFixed(2)} V$`)), what + 'the input is not in the key');
    }
}

// 02-13. The product divided by 10 V. A squarer gets the same voltage at both inputs, so its dot follows the slider for Vy.
// The chart is an animation. The test asks for each picture itself.
{
    let draws = 0; const page = open('02', '13', {}, s => s.replace(/update\(\);(\s+)animate\(\);/, (_, gap) => { draws++; return `update();${gap}document.getElementById('mult-canvas').again = animate;${gap}animate();`; })); ok(draws === 1, '02-13 has no animate()');
    for (const [mode, vx, vy] of [['multiply', 2, 3], ['multiply', -4, 5], ['multiply', 5, -5], ['square', 2, 3], ['square', 2, -4]]) {
        page.set({ 'mult-mode': mode, 'mult-vx': vx, 'mult-vy': vy }); page.document.getElementById('mult-canvas').again();
        const c = page.chart('mult-canvas'), y = c.y(), f = x => x * (mode === 'square' ? x : vy) / 10, input = mode === 'square' ? vy : vx, what = `02-13 ${mode} ${vx} V, ${vy} V: `;
        for (const [px, py] of c.curves[0].points.filter((_, i) => i % 90 === 0)) close(y(py), f(c.x(px)), 0.03, what + 'curve at ' + c.x(px).toFixed(2) + ' V');
        close(c.x(c.dots.at(-1)[0]), input, 0.02, what + 'dot'); close(y(c.dots.at(-1)[1]), f(input), 0.03, what + 'height of the dot'); close(parseFloat(page.text('mult-vout')), f(input), 0.006, what + 'printed output');
        ok(c.says(mode === 'square' ? /^Blue dot: Vx = Vy, set by the Vy slider$/ : /^Blue dot: your Vx$/), what + 'name of the dot');
    }
}

// 03-04. Three poles: gain, phase and both margins of the example, then the crossover of the calculator.
{
    const poles = [10, 1e5, 1e6], gain = f => 80 - poles.reduce((s, p) => s + dB(Math.hypot(1, f / p)), 0), phase = f => -poles.reduce((s, p) => s + Math.atan(f / p) * deg, 0);
    const page = open('03', '04'), c = page.chart('margins-canvas'), [g, p] = c.curves, yg = c.y(0, 3), yp = c.y(1, 3);
    for (const [px, py] of g.points.filter((_, i) => i % 9 === 0)) if (gain(c.x(px)) > -40) close(yg(py), gain(c.x(px)), 0.6, `03-04 gain at ${c.x(px).toPrecision(3)} Hz`);
    for (const [px, py] of p.points.filter((_, i) => i % 9 === 0)) close(yp(py), phase(c.x(px)), 1, `03-04 phase at ${c.x(px).toPrecision(3)} Hz`);
    const fc = solve(gain, 1, 1e7), f180 = solve(f => phase(f) + 180, 1, 1e7);
    ok(c.says(new RegExp(`^Phase margin ${(180 + phase(fc)).toFixed(0)}° at ${(fc / 1e3).toFixed(0)} kHz$`)) && c.says(new RegExp(`^Gain margin ${(-gain(f180)).toFixed(0)} dB at ${(f180 / 1e3).toFixed(0)} kHz$`)), '03-04 margins in the key');
    const words = fs.readFileSync('lessons/module-03/lesson-04.html', 'utf8').replace(/&minus;/g, '−').replace(/&deg;/g, '°');
    for (const s of [`Its gain falls to 0 dB at ${(fc / 1e3).toFixed(0)} kHz.`, `The phase there is −${(-phase(fc)).toFixed(0)}°, so it can fall by another ${(180 + phase(fc)).toFixed(0)}° before it reaches −180°.`, `The phase reaches −180° at ${(f180 / 1e3).toFixed(0)} kHz. The gain there is −${(-gain(f180)).toFixed(0)} dB, so it can rise by ${(-gain(f180)).toFixed(0)} dB before it reaches 0 dB.`]) ok(words.includes(s), '03-04 does not say: ' + s);
    for (const set of [{}, { 'dc-gain': 60 }, { 'dc-gain': 140, 'beta-stab': 0.01 }, { pole2: 1e8, 'dc-gain': 120 }]) {
        page.set(set); const s = page.chart('stability-bode-canvas'), [mag, ph] = s.curves, zero = s.paths.filter(q => q.dash && q.points.length === 2 && q.points[0][1] === q.points[1][1])[0].points[0][1], cross = s.paths.find(q => q.dash && q.points.length === 2 && q.points[0][0] === q.points[1][0]).points[0][0];
        close(at(mag.points, cross), zero, 1.5, '03-04 the crossover line meets the curve at 0 dB'); close(s.y(0, 3)(zero), 0, 0.5, '03-04 0 dB line');
        const said = s.words.map(w => /^Phase margin (−?-?[\d.]+)° at ([\d.]+) (MHz|kHz|Hz)$/.exec(w.text)).find(Boolean); ok(said, '03-04 the phase margin in the key'); close(180 + s.y(1, 3)(at(ph.points, cross)), parseFloat(said[1].replace('−', '-')), 2, '03-04 phase margin read from the curve');
        close(s.x(cross) / (said[2] * { MHz: 1e6, kHz: 1e3, Hz: 1 }[said[3]]), 1, 0.05, '03-04 crossover frequency in the key'); ok(s.paths.some(q => !q.dash && q.points.length === 2 && q.points.every(v => Math.abs(v[0] - cross) < 0.01)), '03-04 the margin bar stands at the crossover');
    }
}

// 04-02. The curve and the printed numbers against a stepped simulation: the load empties the capacitor, the input fills it.
{
    const page = open('04', '02');
    for (const [i, uF, topo] of [[1, 4700, 2], [2, 4700, 2], [0.5, 1000, 2], [3, 20000, 2], [5, 4700, 2], [5, 100, 2], [2, 2200, 1], [1, 10000, 1]]) {
        page.set({ 'rc-i': i, 'rc-c': uF, 'rc-topo': topo }); const what = `04-02 at ${i} A, ${uF} µF, ${topo === 1 ? 'half-wave' : 'bridge'}: `, c = page.chart('rc-canvas'), [input, cap] = c.curves.map(q => q.points), y = c.y(0, 3);
        const fr = parseFloat(page.text('rc-fr')), line = fr / topo, peak = 17, C = uF * 1e-6, steps = 40000, dt = 1 / line / steps, sim = [], on = [], flow = []; let v = peak, worst = 0;
        for (let k = 0; k < 4 * steps; k++) { const wave = Math.cos(2 * Math.PI * k / steps), vin = peak * (topo === 2 ? Math.abs(wave) : Math.max(0, wave)), next = Math.max(vin, v - i / C * dt); flow.push(C * (next - v) / dt); on.push(next === vin && vin > 0); sim.push(next); v = next; }
        const from = steps, to = steps + steps / topo, share = (list, f) => list.slice(from, to).reduce((s, q) => s + f(q), 0) / (to - from), angle = 360 / steps;
        let first = to; while (to - first < steps / 4 && on[first - 1]) first--; // a half-wave begins 90° before its peak
        const print = id => parseFloat(page.text(id)), slack = q => Math.max(0.02 * q, 0.06);
        const least = Math.min(...sim.slice(from, to)), crest = Math.max(...flow.slice(from, to).filter((_, k) => on[from + k])) + i, rms = Math.sqrt(share(flow, q => q * q));
        close(print('rc-vr'), peak - least, 0.02, what + 'ripple'); close(print('rc-ang'), (to - first) * angle, 0.3, what + 'angle where the diodes switch on');
        close(print('rc-ipk'), crest, slack(crest), what + 'peak current'); close(print('rc-irms'), rms, slack(rms), what + 'RMS current'); close(print('rc-ratio'), crest / i, 0.02 * crest / i + 0.06, what + 'peak ÷ load current');
        ok(seconds(c) === 1e-3 && c.rows.length === 1, what + 'time axis in ms');
        cap.forEach(([px, py], k) => { const cycles = c.x(px) / 1e3 * line, s = Math.round((cycles + 0.75) * steps); if (sim[s] !== undefined) worst = Math.max(worst, Math.abs(y(py) - sim[s])); ok(py <= input[k][1] + 0.01, what + 'the capacitor is never below the rectified input'); });
        close(c.x(cap.at(-1)[0]) / 1e3 * line, 2.5, 0.02, what + 'two and a half cycles are drawn'); close(worst, 0, 0.16, what + 'capacitor voltage');
    }
    page.set({ 'rc-i': 1, 'rc-c': 4700, 'rc-topo': 2 }); const words = fs.readFileSync('lessons/module-04/lesson-02.html', 'utf8');
    ok(words.includes(`a 1 A load needs ${Math.round(parseFloat(page.text('rc-ipk')))} A peaks`) && words.includes(`at a ${Math.round(parseFloat(page.text('rc-ratio')))}:1 peak ratio`), '04-02 text of the peak current');
}

// 05-02. The dashed line touches the exponential in the operating point and has its slope there.
{
    const c = open('05', '02').chart('ds-canvas'), curve = c.curves[0].points, [x0, y0] = c.dots[0], line = c.paths.find(p => p.dash && p.points.length === 2).points, slope = (line[1][1] - line[0][1]) / (line[1][0] - line[0][0]);
    close(line[0][1] + slope * (x0 - line[0][0]), y0, 0.3, '05-02 the tangent goes through the operating point'); close((at(curve, x0 + 2) - at(curve, x0 - 2)) / 4, slope, 0.03 * Math.abs(slope), '05-02 slope of the tangent');
    ok(curve.every(([x, y]) => y <= line[0][1] + slope * (x - line[0][0]) + 0.3), '05-02 the exponential is never below its tangent');
    const y = c.y(), x = px => { const row = c.rows.find(r => r.run.some(q => q.value < 0)).run, [a, b] = [row[0], row.at(-1)]; return a.value + (px - a.at) / (b.at - a.at) * (b.value - a.value); };
    for (const [px, py] of curve.filter((_, i) => i % 10 === 0)) if (y(py) < 4) close(y(py), Math.exp(x(px) / 25.9), 0.04, `05-02 collector current at ${x(px).toFixed(0)} mV`);
}

// 05-08. The target dot lies on the curve of re = VT / IE.
{
    const page = open('05', '08');
    for (const ohm of [25, 50, 100, 200]) { page.set({ 'target-zin': ohm }); const c = page.chart('zin-match-canvas'), dot = c.dots.at(-1), curve = c.curves[0].points; close(dot[1], at(curve, dot[0]), 6, `05-08 target ${ohm} Ω`); }
}

// 05-35. Heat made 10 W at 25 °C, e times as much every 80 °C, against a heatsink path of 2.7 °C/W.
{
    const made = t => 10 * Math.exp((t - 25) / 80), lost = (t, r = 2.7) => (t - 25) / r, page = open('05', '35'), c = page.chart('runaway-canvas'), y = c.y();
    const stable = solve(t => made(t) - lost(t), 40, 100), away = solve(t => made(t) - lost(t), 110, 200);
    for (const [curve, f] of [[c.curves[0], made], [c.curves[1], lost]]) for (const [px, py] of curve.points.filter((_, i) => i % 10 === 0)) if (f(c.x(px)) < 50) close(y(py), f(c.x(px)), 0.4, '05-35 heat');
    [stable, away].forEach((t, i) => { close(c.x(c.dots[i][0]), t, 0.6, '05-35 place of the dot'); close(y(c.dots[i][1]), made(t), 0.4, '05-35 height of the dot'); });
    ok(c.says(new RegExp(`Stable point, ${stable.toFixed(0)} °C`)) && c.says(new RegExp(`Runaway starts here, ${away.toFixed(0)} °C`)), '05-35 temperatures in the key');
    const words = fs.readFileSync('lessons/module-05/lesson-35.html', 'utf8'); ok(words.includes(`The two lines meet at ${stable.toFixed(0)} °C and at ${away.toFixed(0)} °C.`) && words.includes(`cools back to ${stable.toFixed(0)} °C. Above ${away.toFixed(0)} °C it makes more heat`), '05-35 text'); ok(words.includes(`so the heat doubles every ${(80 * Math.log(2)).toFixed(0)} °C`), '05-35 doubling');
    let least = Infinity; for (let t = 25; t < 300; t += 0.1) least = Math.min(least, made(t) - lost(t, 3)); ok(least > 0 && words.includes('With 3 °C/W the lines never meet'), '05-35 with 3 °C/W the lines never meet');
}

// 05-36. The derating lines fall by 1 W for every RθJA degrees and end at the highest junction temperature.
// 357, 200 and 125 °C/W: Fairchild 2N3904 / MMBT3904 / PZT3904, Rev. 1.1.0, p. 2. 62.5 °C/W: onsemi TIP31, Rev. 17, p. 1. The 10 °C/W is a target that the page calls one.
{
    const page = open('05', '36');
    for (const tj of [150, 175, 125]) {
        page.set({ 'th-tj': tj }); const c = page.chart('th-canvas'), y = c.y(0, 3), names = c.words.map(w => /, ([\d.]+) °C\/W$/.exec(w.text)).filter(Boolean).map(m => +m[1]);
        assert.deepEqual(names, [357, 200, 125, 62.5, 10]);
        for (const r of names) { const hit = c.paths.some(p => !p.dot && p.points.length >= 2 && (() => { const [a, b] = [p.points[0], p.points.at(-1)]; const t = [c.x(a[0]), c.x(b[0])], w = [y(a[1]), y(b[1])]; return Math.abs((t[1] - t[0]) / (w[0] - w[1]) / r - 1) < 0.03 && Math.abs(t[1] + w[1] * r - tj) < 1.5; })()); ok(hit, `05-36 no line with ${r} °C/W that ends at ${tj} °C`); }
    }
    const caption = /The SOT-23 is about 3 mm long[^']*/.exec(fs.readFileSync('lessons/module-05/lesson-36.html', 'utf8'))[0];
    for (const [r, where] of [[357, ' in the SOT-23'], [200, ' in the TO-92'], [62.5, ' in the bare TO-220'], [10, '.']]) ok(caption.includes(' ' + +((150 - 25) / r).toPrecision(3) + ' W' + where), `05-36 the picture gives another power than ${r} °C/W does`);
}

// 06-10. The square-law inverter: transfer curve, switching point and the numbers in the text.
{
    const K = (over, across) => over <= 0 || across <= 0 ? 0 : (across < over ? over * across - across * across / 2 : over * over / 2) * (1 + 0.05 * across);
    const out = (vin, vdd, vn, vp, ratio) => solve(v => ratio * K(vin - vn, v) - K(vdd - vin - vp, vdd - v), 0, vdd), middle = (vdd, vn, vp, ratio) => solve(v => out(v, vdd, vn, vp, ratio) - v, vn, vdd - vp);
    const page = open('06', '10');
    for (const [vdd, vn, vp, ratio] of [[3.3, 0.7, 0.7, 1], [3.3, 0.7, 0.7, 4], [5, 0.5, 1.2, 0.5], [2.5, 0.4, 0.6, 2]]) {
        page.set({ 'm5l10-vdd': vdd, 'm5l10-vthn': vn, 'm5l10-vthp': vp, 'm5l10-ratio': ratio }); const c = page.chart('m5l10-vtc'), y = c.y(), vm = middle(vdd, vn, vp, ratio), what = `06-10 at ${[vdd, vn, vp, ratio].join(' ')}`;
        close(parseFloat(page.text('m5l10-vm')), vm, 0.002, what + ': switching point');
        for (const [px, py] of c.curves.at(-1).points.filter((_, i) => i % 20 === 0)) { const vin = c.x(px); if (vin > vn + 0.05 && vin < vdd - vp - 0.05 && Math.abs(vin - vm) > 0.05) close(y(py), out(vin, vdd, vn, vp, ratio), 0.05, `${what}, input ${vin.toFixed(2)} V`); }
    }
    const words = fs.readFileSync('lessons/module-06/lesson-10.html', 'utf8').replace(/&nbsp;/g, ' '), v = (vin, r = 1) => out(vin, 3.3, 0.7, 0.7, r).toFixed(2);
    ok(words.includes(`from 1.6 V to 1.7 V. The output falls from ${v(1.6)} V to ${v(1.7)} V.`), '06-10 text of the steep part'); ok(words.includes(`from ${middle(3.3, 0.7, 0.7, 1).toFixed(2)} V down to ${middle(3.3, 0.7, 0.7, 4).toFixed(2)} V`), '06-10 text of the ratio');
    ok(words.includes(`An input of 1.0 V still gives ${v(1.0)} V at the output.`), '06-10 text of the flat part'); const vm = middle(3.3, 0.7, 0.7, 4); ok(words.includes(`${(3.3 - vm - 0.7).toFixed(2)} V against ${(vm - 0.7).toFixed(2)} V`), '06-10 voltages above the thresholds');
    page.set({ 'm5l10-vdd': 1.2, 'm5l10-vthn': 0.8, 'm5l10-vthp': 0.8 }); ok(page.chart('m5l10-vtc').says(/there is no Vm$/), '06-10 no switching point when both transistors are off in between');
}

// 06-12. The gate voltage rises with 15 nC, waits for 35 nC and rises on.
{
    const c = open('06', '12').chart('qg-curve-canvas'), y = c.y(), gate = c.paths.filter(p => !p.dash && !p.dot && p.points.length > 2 && p.points.length < 12).map(p => p.points).find(p => p.length >= 4), flatPart = gate && gate.findIndex((p, i) => i && Math.abs(p[1] - gate[i - 1][1]) < 0.01);
    ok(gate && flatPart > 0, '06-12 the gate curve has a plateau'); close(c.x(gate[flatPart - 1][0]), 15, 0.3, '06-12 start of the plateau'); close(c.x(gate[flatPart][0]), 50, 0.3, '06-12 end of the plateau'); close(y(gate[0][1]), 0, 0.05, '06-12 gate voltage at the start');
    ok(c.says(/Qgd = 35 nC/) && c.says(/Qgs = 15 nC/), '06-12 charges in the key');
    const right = c.columns.findIndex(r => r.run.some(q => q.value === 40)), drain = c.curves.find(p => p.dash).points; ok(right > 0, '06-12 scale of VDS'); for (const [nC, volts] of [[5, 40], [14, 40], [32.5, 20], [43.75, 7.14], [55, 0.1]]) close(c.y(right)(at(drain, solve(px => c.x(px) - nC, 0, 2000))), volts, 0.6, `06-12 VDS at ${nC} nC`);
}

// 09-03. The load capacitance decides where the crystal works: its reactance there is that of CL.
{
    const page = open('09', '03');
    for (const [f, pF, c0] of [[10e6, 18, 5], [8e6, 12, 3], [25e6, 8, 5]]) {
        page.set({ 'xtal-freq': String(f), 'xtal-cl': pF + 'p', 'xtal-co': c0 + 'p' }); const c = page.chart('xtal-canvas'), y = c.y(), dot = c.dots[0], want = 1 / (2 * Math.PI * f * pF * 1e-12) / 1e3;
        const kilo = c.words.some(w => /\(kΩ\)/.test(w.text)) ? 1 : 1e-3; close(y(dot[1]) * kilo, want, 0.02 * want + 0.02, `09-03 reactance at ${f / 1e6} MHz with ${pF} pF`);
        close(at(c.curves[0].points, dot[0]), dot[1], 1.5, '09-03 the dot lies on the curve');
    }
}

// 09-04. The capacitor of a 555 charges and discharges between ⅓ and ⅔ of the supply, without a jump.
{
    const page = open('09', '04'), c = page.chart('555-canvas'), y = c.y(), ramp = c.curves.find(q => q.points.length > 100).points.map(([px, py]) => [c.x(px) / 1e3, y(py)]);
    const v = ramp.map(p => p[1]); ok(Math.min(...v) > 32.8 && Math.max(...v) < 67.2, '09-04 the capacitor stays between ⅓ and ⅔'); ok(ramp.every((p, i) => !i || Math.abs(p[1] - ramp[i - 1][1]) < 1), '09-04 the capacitor voltage does not jump');
    const rising = ramp.find((p, i) => i > 2 && p[1] > 50 && ramp[i - 1][1] <= 50), start = ramp.filter(p => p[0] < rising[0] && p[1] < 33.6).at(-1), R = 20e3, C = 100e-9;
    close((rising[0] - start[0]) * 1e3, R * C * Math.log((1 - 1 / 3) / (1 - 1 / 2)) * 1e3, 0.05, '09-04 time from ⅓ to ½ of the supply, in ms');
}

// 10-01. Aliasing, rise time, ringing and trigger.
{
    const page = open('10', '01');
    for (const [f, sr] of [['7k', '10k'], ['3k', '10k'], ['11k', '10k'], ['19k', '8k']]) { page.set({ 'alias-freq': f, 'alias-sr': sr }); const c = page.chart('alias-canvas'), all = c.curves.map(q => q.points); ok(c.dots.length > 5, '10-01 samples'); for (const [x, y] of c.dots) for (const curve of all) { const h = at(curve, x); if (!Number.isNaN(h)) close(h, y, 3, `10-01 ${f} at ${sr}: both waves go through every sample`); } const s = seconds(c), hertz = parseFloat(f) * 1e3, rate = parseFloat(sr) * 1e3; all.sort((a, b) => b.length - a.length); c.dots.forEach(([x], k) => close(c.x(x) * s * rate, k, 0.02, `10-01 ${f} at ${sr}: sample ${k} in time`)); const slow = Math.abs(hertz - Math.round(hertz / rate) * rate), turns = all.map(curve => curve.reduce((n, p, i) => n + (i > 1 && (p[1] - curve[i - 1][1]) * (curve[i - 1][1] - curve[i - 2][1]) < 0 ? 1 : 0), 0) / 2 / (c.x(curve.at(-1)[0]) * s)); close(Math.max(...turns) / hertz, 1, 0.12, `10-01 ${f} at ${sr}: frequency of the signal`); if (hertz > rate / 2) close(Math.min(...turns) / slow, 1, 0.25, `10-01 ${f} at ${sr}: frequency of the alias`); }
    for (const f of [1e3, 1e4]) { page.set({ 'coupling-freq': f }); const c = page.chart('coupling-canvas'), s = seconds(c), wave = c.curves[0].points, tops = wave.filter((p, i) => i && i < wave.length - 1 && p[1] < wave[i - 1][1] && p[1] <= wave[i + 1][1]).map(p => c.x(p[0]) * s); ok(tops.length > 1, '10-01 coupling: more than one period'); close((tops.at(-1) - tops[0]) / (tops.length - 1) * f, 1, 0.03, `10-01 coupling: period at ${f} Hz`); }
    page.set({ 'rt-bw': '100M', 'rt-meas': '5n' }); close(parseFloat(page.text('rt-actual')), Math.sqrt(5 ** 2 - 3.5 ** 2), 0.002, '10-01 rise time');
    page.set({ 'rt-meas': '2n' }); ok(/^The measured time is too short\. This scope shows 3\.5 ns or more\.$/.test(page.text('rt-actual')), '10-01 a scope with 3.5 ns shows no 2 ns edge'); page.set({ 'rt-meas': '3.5n' }); ok(/^Too fast to measure\. The measured time is the rise time of the scope itself\.$/.test(page.text('rt-actual')), '10-01 a reading equal to the rise time of the scope');
    const over = edge => { page.set({ 'gnd-edge': edge }); const c = page.chart('gnd-canvas'), y = c.y(); return Math.max(...c.curves[0].points.map(p => y(p[1]))); }; const fast = over('1n'), slow = over('100n'); ok(fast > 1.3 && slow < 1.05, `10-01 ringing: a fast edge rises to ${fast.toFixed(2)} V, a slow one to ${slow.toFixed(2)} V`);
    { const lead = fs.readFileSync('lessons/module-10/lesson-01.html', 'utf8'), percent = edge => Math.round((over(edge) - 1) * 100); ok(lead.includes(`With the 6-inch lead, a 1 ns edge overshoots by ${percent('1n')}% and a 20 ns edge by ${percent('20n')}%.`), `10-01 text of the ringing: ${percent('1n')}% and ${percent('20n')}%`); }
    for (const pos of [20, 50, 80]) { page.set({ 'trig-pos': pos }); const c = page.chart('trigger-canvas'), y = c.y(), curve = c.curves[0].points, zero = curve.findIndex(p => c.x(p[0]) >= 0); close(y(curve[zero][1]), 0, 0.12, '10-01 level at the trigger'); ok(Math.abs(y(curve[zero - 2][1])) < 0.02 && y(curve[zero + 1][1]) > 0.3, '10-01 the signal rises at the trigger'); }
}

// 10-02. The drift band is centered on the reference temperature and grows on both sides.
{
    const page = open('10', '02');
    for (const ref of [25, 60]) { page.set({ 'tempco-ref': ref }); const c = page.chart('tempco-canvas'), y = c.y(); for (const t of [-20, 0, 80, 120]) { const px = c.paths[0] && solve(x => c.x(x) - t, 40, 700), two = c.curves.slice(-2).map(q => y(at(q.points, px))).sort((a, b) => a - b), want = 50e-6 * Math.abs(t - ref) * 100; close(two[0], -want, 0.012, `10-02 lower edge at ${t} °C`); close(two[1], want, 0.012, `10-02 upper edge at ${t} °C`); } }
}

// 11-01, 16-01 and 17-04. Curves against their formulas.
{
    const same = (c, curve, f, slack, what) => { const y = c.y(); let n = 0; for (const [px, py] of curve.points.filter((_, i) => i % 10 === 0)) { const want = f(c.x(px)); if (want < c.columns[0].run.at(0).value + 1 && want > c.columns[0].run.at(-1).value - 1) { n++; close(y(py), want, slack, `${what} at ${c.x(px).toPrecision(3)} Hz`); } } ok(n > 5, what + ': curve is on the chart'); };
    const amp = open('11', '01'); for (const [mhz, gain] of [[10, 10], [100, 1], [1, 100]]) { amp.set({ 'gbw-gbw': mhz, 'gbw-gain': gain }); const c = amp.chart('gbw-canvas'); same(c, c.curves[0], f => dB(mhz * 1e6 / f), 0.6, '11-01 open loop'); same(c, c.curves[1], f => dB(gain) - 10 * Math.log10(1 + (f * gain / mhz / 1e6) ** 2), 0.6, '11-01 closed loop'); }
    const audio = open('16', '01'); for (const [lo, hi, g] of [[20, 50, 21], [100, 10, 60], [1, 100, 0]]) { audio.set({ 'audio-fc-low': lo, 'audio-fc-high': hi, 'audio-gain': g }); const c = audio.chart('audio-canvas'); same(c, c.curves.at(-1), f => g - 10 * Math.log10((1 + (lo / f) ** 2) * (1 + (f / hi / 1e3) ** 2)), 0.6, '16-01 gain'); ok(c.curves.length === (g === 21 ? 1 : 2) && c.says(/^Dashed: the starting settings, 21 dB/) === (g !== 21), '16-01 the dashed curve appears once a setting differs'); }
    const sd = open('17', '04'); for (const [osr, order, khz] of [[64, 2, 20], [256, 4, 20], [16, 1, 5]]) { sd.set({ 'sd-osr': osr, 'sd-order': order, 'sd-bw': khz }); const c = sd.chart('sd-canvas'), rate = 2e3 * khz * osr; same(c, c.curves.at(-1), f => order * dB(2 * Math.abs(Math.sin(Math.PI * f / rate))), 1, '17-04 noise'); close(c.x(c.curves.at(-1).points.at(-1)[0]) / (rate / 2), 1, 0.02, '17-04 the curve ends at half the sample rate'); const edge = c.paths.find(p => !p.dash && p.points.length === 2 && p.points[0][0] === p.points[1][0] && Math.abs(c.x(p.points[0][0]) / khz / 1e3 - 1) < 0.02); ok(edge, '17-04 end of the signal band'); }
}

// 14-09. Voltage goes to the right and current up: the load line has the resistance the slider shows.
{
    const page = open('14', '09');
    for (const mode of ['constant', 'foldback', 'hiccup']) for (const [limit, volts, ohm, fold] of [[3, 12, 4, 0.3], [3, 12, 2, 0.3], [5, 5, 0.5, 0.5], [2, 12, 10, 0.2], [10, 14, 0.4, 0.75]]) {
        page.set({ 'cl-mode': mode, 'cl-ilim': limit, 'cl-vout': volts, 'cl-rload': ohm, 'cl-foldback': fold }); const what = `14-09 ${mode}, ${limit} A, ${volts} V, ${ohm} Ω: `, c = page.chart('cl-canvas');
        ok(c.says(/^Output Voltage \(V\)$/) && c.words.some(w => w.turned && /^Output Current \(A\)$/.test(w.text)), what + 'names of the axes'); ok(c.dots.length === 1, what + 'one operating point');
        const word = text => { const w = c.words.find(q => q.text === text); ok(w, what + 'no number ' + text); return w; }, left = word('0 V').x, right = word(volts + ' V').x, low = word('0 A').y, high = word(limit.toFixed(1) + ' A').y - 4, x = px => (px - left) / (right - left) * volts, y = py => (low - py) / (low - high) * limit;
        // The limit falls towards 0 V in foldback mode and is level otherwise. The load takes V ÷ R below it.
        const short = mode === 'foldback' ? limit * fold : limit, most = v => short + (limit - short) * v / volts, amps = volts / ohm <= limit ? volts / ohm : solve(i => most(Math.min(volts, i * ohm)) - i, 0, limit), dot = c.dots[0];
        close(x(dot[0]), amps * ohm, 0.02 * volts, what + 'voltage of the dot'); close(y(dot[1]), amps, 0.02 * limit, what + 'current of the dot');
        const said = /^([\d.]+)\sV, ([\d.]+)\sA/.exec(page.text('cl-op')); close(+said[1], amps * ohm, 0.051, what + 'printed voltage'); close(+said[2], amps, 0.0051, what + 'printed current');
        for (const [px, py] of c.curves[0].points.filter((_, k) => k % 40 === 0)) close(y(py), most(x(px)), 0.02 * limit, what + 'current limit');
        const load = c.paths.find(p => p.dash && p.points.length === 2).points; close(x(load[0][0]), 0, 0.01, what + 'load line starts at 0 V'); close(y(load[0][1]), 0, 0.01, what + 'load line starts at 0 A'); close(x(load[1][0]) / y(load[1][1]) / ohm, 1, 0.01, what + 'resistance of the load line');
    }
}

// 02-11. The wave is cut off at the dashed limits, and what is left of its fundamental makes the loop gain 1.
{
    for (const gain of [3.1, 3.5, 4, 4.5, 5]) {
        const slider = 'step="0.1" value="3"', page = render('lessons/module-02/lesson-11.html', html => { assert.equal(html.split(slider).length, 2); return html.replace(slider, 'step="0.1" value="' + gain + '"'); }); const what = `02-11 with a gain of ${gain}: `, c = chart(page, 'wien-canvas'), limits = c.paths.filter(p => p.dash && p.points.length === 2).map(p => p.points[0][1]).sort((a, b) => a - b);
        ok(limits.length === 2 && limits[0] === 40 && limits[1] === 240, what + 'limits at ' + limits.join(' and ')); const wave = c.curves.at(-1).points.map(p => 140 - p[1]); close(Math.max(...wave), 100, 0.01, what + 'top of the wave'); close(Math.min(...wave), -100, 0.01, what + 'bottom of the wave');
        // One period is 2π of the ten units across the picture. Its fundamental, divided by the unclipped peak, is what the clipping leaves of the gain.
        const step = 10 / wave.length, period = Math.round(2 * Math.PI / step); let s = 0, q = 0; for (let i = 0; i < period; i++) { s += wave[i] * Math.sin(i * step); q += wave[i] * Math.cos(i * step); } const first = 2 / period * Math.hypot(s, q);
        const steep = Math.max(...wave.slice(1).map((v, i) => Math.abs(v - wave[i]))) / step; close(first / steep * gain / 3, 1, 0.01, what + 'loop gain with clipping');
    }
}

// 02-11 says how far a clipped oscillator runs below f₀. Worked out in time steps, with R = C = 1 and an output limit of 1.
{
    const ratio = gain => {
        const slope = ([v, p]) => { const i = Math.max(-1, Math.min(1, gain * p)) - v - p; return [i, i - p]; }, add = (a, b, k) => [a[0] + k * b[0], a[1] + k * b[1]], ups = []; let s = [0, 0.01], t = 0; const step = 0.01;
        while (ups.length < 80) { const a = slope(s), b = slope(add(s, a, step / 2)), c = slope(add(s, b, step / 2)), d = slope(add(s, c, step)), old = s[1]; s = s.map((x, i) => x + step / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i])); t += step; if (old < 0 && s[1] >= 0) ups.push(t - step * s[1] / (s[1] - old)); }
        return 2 * Math.PI * 30 / (ups[79] - ups[49]);
    };
    close(ratio(3.01), 1, 0.001, '02-11 frequency just above a gain of 3'); const below = Math.round((1 - ratio(4)) * 100);
    ok(fs.readFileSync('lessons/module-02/lesson-11.html', 'utf8').includes(`At a gain of 4, its frequency is about ${below}% below f₀`), '02-11 text of the frequency, ' + below + '%');
}

// 05-06. The light blue curve is the one that runs through Q. Colors are not part of the recorded operations, so this chart writes them down.
{
    const page = open('05', '06'), ctx = page.document.getElementById('loadline-canvas').getContext('2d'), stroke = ctx.stroke; ctx.stroke = function (...a) { this.operations.push('color ' + this.strokeStyle); return stroke.apply(this, a); };
    for (const gain of [4, 10, 20]) {
        page.set({ 'ce-gain': String(gain) }); const all = ctx.operations, ops = all.slice(all.map(o => /^clearRect\(0,0,/.test(o)).lastIndexOf(true)), at = ops.indexOf('color #6ee7ff'), what = `05-06 with a gain of ${gain}: `;
        ok(at > 0 && ops.lastIndexOf('color #6ee7ff') === at, what + 'one light blue curve'); const curve = []; for (let i = at - 1; !/^beginPath/.test(ops[i]); i--) { const m = /^(?:moveTo|lineTo)\(([^,]+),([^)]+)\)$/.exec(ops[i]); if (m) curve.unshift([+m[1], +m[2]]); }
        const dot = ops.map(o => /^arc\(([^,]+),([^,]+),/.exec(o)).filter(Boolean).map(m => [+m[1], +m[2]]); ok(dot.length === 1 && curve.length > 20, what + dot.length + ' dots, ' + curve.length + ' points');
        const n = curve.findIndex(p => p[0] >= dot[0][0]), [a, b] = [curve[n - 1], curve[n]]; close(a[1] + (b[1] - a[1]) * (dot[0][0] - a[0]) / (b[0] - a[0]), dot[0][1], 0.5, what + 'height of the light blue curve at Q');
    }
}

// 17-17. The tallest bar is the DNL that the page prints beside it, for every architecture and resolution.
{
    const page = open('17', '17'), base = { sar: 0.3, r2r: 0.4, segmented: 0.2, pipeline: 0.25 }, weight = { sar: 2048, r2r: 4096, segmented: 256, pipeline: 512 };
    for (const type of ['sar', 'sigma-delta', 'r2r', 'segmented', 'pipeline']) for (const bits of [8, 10, 12, 14, 16]) for (const [level, percent] of [['excellent', 0.01], ['good', 0.1], ['moderate', 0.5], ['poor', 1]]) {
        page.set({ 'arch-type': type, 'arch-bits': bits, 'arch-matching': level }); const what = `17-17 ${type}, ${bits} bits, ${level}: `, c = page.chart('arch-canvas');
        const all = page.document.getElementById('arch-canvas').getContext('2d').operations, ops = all.slice(all.lastIndexOf('fillRect(0,0,980,360)')), zero = c.words.find(w => w.text === '0').y - 4;
        const top = +c.words.find(w => /^\+\d/.test(w.text)).text, high = c.words.find(w => /^\+\d/.test(w.text)).y - 10, bars = ops.map(o => /^fillRect\(([^)]*)\)$/.exec(o)).filter(Boolean).map(m => m[1].split(',').map(Number)).filter(r => Math.abs(r[1] - zero) < 0.01);
        const limits = c.paths.filter(p => p.dash && p.points.length === 2).map(p => (zero - p.points[0][1]) / (zero - high) * top).sort((a, b) => a - b); ok(limits.length === 2, what + limits.length + ' limits'); close(limits[0], -1, 0.02, what + 'lower limit'); close(limits[1], 1, 0.02, what + 'upper limit');
        ok(bars.length === 128, what + bars.length + ' bars'); const tallest = Math.max(...bars.map(r => Math.abs(r[3]))) / (zero - high) * top;
        const want = type === 'sigma-delta' ? 0.05 * (1 + percent * 0.1) : base[type] + percent / 100 * weight[type] * 2 ** (bits - 12), printed = parseFloat(page.text('arch-dnl'));
        close(printed, want, 0.0051, what + 'printed DNL'); if (type === 'sigma-delta') ok(tallest <= want * 1.05 && tallest > want * 0.8, what + 'noise up to ' + tallest); else close(tallest, want, 0.03 + 0.05 * want / top + 0.03 * want, what + 'tallest bar');
    }
}

// 02-09. Current for each input voltage, and the voltage that the loop resistance leaves.
{
    const page = open('02', '09');
    for (const [vmax, rset, rl, vloop] of [[5, 250, 250, 24], [5, 250, 850, 24], [5, 250, 860, 24], [5, 250, 900, 24], [10, 500, 400, 36], [1, 50, 100, 12]]) {
        page.set({ 'v2i-vmax': String(vmax), 'v2i-rset': String(rset), 'v2i-rl': rl, 'v2i-vloop': String(vloop) }); const what = `02-09 at ${[vmax, rset, rl, vloop].join(' ')}: `, c = page.chart('v2i-canvas'); ok(c.rows.length === 2 && c.columns.length === 2, what + 'two panels with numbers');
        const place = n => { const [row, column] = [c.rows, c.columns].map(r => r[n].run), of = (run, px, drop) => run[0].value + (px + drop - run[0].at) / (run.at(-1).at - run[0].at) * (run.at(-1).value - run[0].value); return ([px, py]) => [of(row, px, 0), of(column, py, 4)]; };
        const has = (n, from, to, dash) => c.paths.some(p => !!p.dash === dash && p.points.length === 2 && [from, to].every((want, i) => { const got = place(n)(p.points[i]); return Math.abs(got[0] - want[0]) < 0.02 * Math.max(1, vloop) && Math.abs(got[1] - want[1]) < 0.3; }));
        ok(has(0, [0, 0], [vmax, vmax / rset * 1e3], false), what + 'output current'); const top = Math.max(25, 1250 * vmax / rset), needs = 2 + vmax;
        ok(has(1, [vloop, 0], [vloop - top / 1e3 * rl, top], false), what + 'voltage left'); ok(has(1, [needs, 0], [needs, top], true), what + 'voltage that the transmitter needs'); ok(page.text('v2i-status') === (vloop - vmax / rset * rl >= needs - 1e-9 ? 'OK' : 'OVERLOAD') && (rl !== 850 || page.text('v2i-status') === 'OK'), what + 'status');
    }
    ok(fs.readFileSync('lessons/module-02/lesson-09.html', 'utf8').includes(`above ${(24 - 7) / 0.02}&nbsp;Ω`), '02-09 text of the largest loop resistance');
}

// 05-01 and 05-18. Current gain against current, and VBE against temperature.
{
    const c = open('05', '01').chart('beta-ic-canvas'), curve = c.curves[0].points, y = c.y(), gain = mA => y(at(curve, solve(px => Math.log(c.x(px) / mA * 1e3), 60, 460))), peak = Math.max(...curve.map(p => y(p[1])));
    ok(gain(0.1) >= 60 && gain(0.1) <= 150, `05-01 the text gives 60 to 150 at 0.1 mA, the chart ${gain(0.1).toFixed(0)}`); for (const mA of [0.1, 60]) close(gain(mA) / peak, 0.5, 0.03, `05-01 half of the peak at ${mA} mA`);
    const t = open('05', '18').chart('vbe-temp-canvas'), volts = t.y(); for (const [px, py] of t.curves[0].points.filter((_, i) => i % 15 === 0)) close(volts(py), 0.65 - 0.0021 * (t.x(px) - 25), 0.004, `05-18 VBE at ${t.x(px).toFixed(0)} °C`); close(t.x(t.dots[0][0]), 25, 0.5, '05-18 dot at 25 °C'); close(volts(t.dots[0][1]), 0.65, 0.003, '05-18 dot at 0.65 V');
}

// 15-07. The pack under a constant power: V² − V·Voc + P·R = 0.
{
    const page = open('15', '07');
    for (const [s, p, ohm, watts] of [[13, 4, 25, 500], [4, 2, 40, 60], [20, 10, 10, 1500]]) {
        page.set({ 'pk-chem': 'liion', 'pk-s': s, 'pk-p': p, 'pk-r': ohm, 'pk-w': watts }); const what = `15-07 ${s}S${p}P at ${watts} W: `, c = page.chart('pk-canvas'), y = c.y(), [free, loaded] = c.curves.map(q => q.points), slack = 0.006 * s * 4.2, R = ohm * 1e-3 * s / p;
        const cell = [[0, 4.2], [10, 4.06], [20, 3.95], [40, 3.8], [60, 3.68], [80, 3.55], [100, 3]]; for (const [used, volts] of cell) close(y(at(free, solve(px => c.x(px) - used, 0, 900))), s * volts, slack, `${what}voltage without load at ${used}%`);
        for (const [px, py] of loaded.slice(0, -2).filter((_, i) => i % 40 === 0)) { const open = y(at(free, px)); close(y(py), (open + Math.sqrt(open * open - 4 * watts * R)) / 2, slack, `${what}voltage under load at ${c.x(px).toFixed(0)}%`); }
    }
}

// 28-05. A class B stage: heat in the transistors and power in the load for each peak output.
{
    const page = open('28', '05');
    for (const [watts, ohm] of [[50, 8], [200, 4], [20, 16]]) {
        page.set({ 'pa-p': watts, 'pa-rl': ohm }); const what = `28-05 ${watts} W into ${ohm} Ω: `, c = page.chart('pa-canvas'), y = c.y(), rail = parseFloat(page.text('pa-rails').slice(1)), out = d => (d * rail) ** 2 / 2 / ohm, heat = d => 2 * rail * d * rail / Math.PI / ohm - out(d), worst = heat(2 / Math.PI), slack = 0.012 * Math.max(worst, out(1));
        [heat, out].forEach((f, n) => { for (const [px, py] of c.curves[n].points.filter((_, i) => i % 20 === 0)) close(y(py), f(c.x(px) / 100), slack, `${what}${n ? 'load' : 'heat'} at ${c.x(px).toFixed(0)}%`); });
        close(c.x(c.dots[0][0]), 200 / Math.PI, 0.6, what + 'place of the worst heat'); close(y(c.dots[0][1]), worst, slack, what + 'worst heat'); close(parseFloat(page.text('pa-pd')), worst, 0.06, what + 'printed heat');
    }
}

// 29-03. Impedances of the drawn curves at 1 oz copper: the rules the text gives.
{
    const page = open('29', '03');
    for (const [slider, type, rule] of [[10, 'microstrip', 1.96], [20, 'microstrip', 1.96], [10, 'stripline', 0.56], [15, 'stripline', 0.66], [20, 'stripline', 0.72], [30, 'stripline', 0.78]]) { page.set({ 'im-h': slider }); const c = page.chart('im-canvas'), y = c.y(), curve = c.curves[type === 'microstrip' ? 0 : 1].points, h = slider / 100, px = curve.find((p, i) => i && y(p[1]) <= 50 && y(curve[i - 1][1]) > 50); ok(px, '29-03 the curve reaches 50 Ω'); close(c.x(px[0]) / h, rule, 0.06, `29-03 width for 50 Ω, ${type}, in units of h`); }
    page.set({ 'im-type': 'strip', 'im-h': 5, 'im-t': 2, 'im-w': 10 }); const none = /^none, even 0\.01 mm has only (\d+) Ω$/.exec(page.text('im-w50')); ok(none && +none[1] < 50, '29-03 no width gives 50 Ω in thin laminate'); ok(page.text('im-note').includes('and no width reaches 50 Ω.') && page.text('im-rot').endsWith('(formula: none)'), '29-03 the note and the rule of thumb say so too');
    for (const [oz, copper] of [[0.5, 0.0175], [1, 0.035], [2, 0.07]]) for (let h = 3; h <= 60; h++) if (h / 100 >= 4 * copper) { page.set({ 'im-type': 'strip', 'im-h': h, 'im-t': oz }); const width = parseFloat(page.text('im-w50')); page.set({ 'im-w': Math.max(3, Math.round(width * 100)) }); ok(!/rule of thumb is \d+% off/.test(page.text('im-note')), `29-03 the rule for a stripline fits with h = ${h / 100} mm and ${oz} oz`); }
}

// 05-25. The gain curve follows the β scale, the dashed start stays, and the red area ends at ten times the leakage.
{
    const page = open('05', '25'), model = (ua, top) => top / (1 + (8 / ua) ** 0.38) / (1 + ua / 50000);
    for (const [top, ua, warm] of [[200, 1, 25], [50, 0.01, -20], [500, 100, 125], [290, 10, 85]]) {
        page.set({ 'lc-beta-peak': top, 'lc-ic': ua, 'lc-temp': warm }); const c = page.chart('lc-beta-curve'), y = c.y(), what = `05-25 β scale ${top}, ${ua} µA, ${warm} °C: `;
        ok(c.curves.length === 2 && !c.curves[0].dash && c.curves[1].dash, what + 'a solid and a dashed curve');
        for (const [curve, scale] of [[c.curves[0], top], [c.curves[1], 200]]) for (const [px, py] of curve.points.filter((_, i) => i % 8 === 0)) close(y(py) / model(c.x(px) * 1e6, scale), 1, 0.02, what + 'gain at ' + c.x(px).toPrecision(2) + ' A');
        close(c.x(c.dots[0][0]) * 1e6 / ua, 1, 0.02, what + 'place of the dot'); close(y(c.dots[0][1]) / model(ua, top), 1, 0.02, what + 'height of the dot'); close(parseFloat(page.text('lc-beta')), model(ua, top), 0.06, what + 'printed gain');
        const area = page.document.getElementById('lc-beta-curve').getContext('2d').operations.map(o => /^fillRect\((.*)\)$/.exec(o)).filter(Boolean).at(-1)[1].split(',').map(Number);
        close(c.x(area[0] + area[2]) / Math.min(0.1, 10 * 15e-9 * 2 ** ((warm - 25) / 10)), 1, 0.03, what + 'end of the red area');
    }
    // The answer in the text: at 1 µA the area passes the middle of the dot at 55 °C and not at 50 °C.
    for (const [warm, over] of [[50, false], [55, true]]) { page.set({ 'lc-beta-peak': 200, 'lc-ic': 1, 'lc-temp': warm }); ok(parseFloat(page.text('lc-leak-ratio')) > 10 === over, `05-25 leakage at ${warm} °C`); }
}

// 12-09. The limit is 150 °C with air at 25 °C. The dot, the ring and the line stay inside the axes at both ends of both sliders.
{
    const page = open('12', '09');
    for (const [watts, theta] of [[10, 25], [1, 5], [1, 100], [50, 5], [50, 100], [10, 12], [10, 13], [2, 70]]) {
        page.set({ 'power-slider': watts, 'theta-slider': theta }); const c = page.chart('thermal-canvas'), y = c.y(), [box] = c.frames, what = `12-09 ${watts} W, ${theta} °C/W: `;
        ok(c.curves.length >= 1 && c.dots.length === 2, what + 'a line, a ring and a dot'); for (const [px, py] of c.curves.at(-1).points) close(y(py) * c.x(px) / 125, 1, 0.02, what + 'limit at ' + c.x(px).toFixed(0) + ' °C/W');
        for (const [x, h] of [...c.curves.at(-1).points, ...c.dots]) ok(x >= box.left - 0.5 && x <= box.right + 0.5 && h >= box.top - 0.5 && h <= box.bottom + 0.5, what + 'something leaves the axes');
        const [ring, dot] = c.dots; for (const p of [ring, dot]) close(c.x(p[0]) / theta, 1, 0.02, what + 'place'); close(y(ring[1]) / (125 / theta), 1, 0.02, what + 'height of the ring'); close(y(dot[1]) / watts, 1, 0.02, what + 'height of the dot');
        close(parseFloat(page.text('tj-display')), 25 + watts * theta, 0.51, what + 'junction'); ok(page.text('margin-display').endsWith(25 + watts * theta > 150 ? 'too hot' : 'of margin'), what + 'side of the limit');
        // Two decimals, never more than the limit itself.
        const most = parseFloat(page.text('pmax-display')); ok(/^\d+\.\d\d W$/.test(page.text('pmax-display').replace(/\u00a0/g, ' ')) && most <= 125 / theta + 1e-9 && most > 125 / theta - 0.01, what + 'highest power ' + most);
    }
}

// ---- The axis tools themselves ----
{
    const { AD } = open('14', '08').context, round = v => { const m = Math.abs(v) / 10 ** Math.floor(Math.log10(Math.abs(v)) + 1e-9); return [1, 2, 2.5, 5, 10].some(r => Math.abs(m / r - 1) < 1e-6); };
    for (const lo of [0, -1, -40, 3, 0.02, -1.5e-3]) for (const width of [1e-9, 3e-6, 0.07, 1, 7.3, 48, 160, 999, 2.2e5, 8e9]) for (const most of [3, 5, 6, 8]) {
        const hi = lo + width, t = [...AD.axisTicks(lo, hi, most)], what = `ticks from ${lo} to ${hi}, at most ${most}`; if (Math.abs(lo) > 1e4 * width) continue;
        ok(t.length >= 1 && t.length <= most + 1 && t.every(v => v >= lo - 1e-6 * width && v <= hi + 1e-6 * width), what + ': ' + t.join(' ')); if (t.length > 1) { const step = t[1] - t[0]; ok(round(Number(step.toPrecision(6))) && t.every((v, i) => !i || Math.abs(v - t[i - 1] - step) < 1e-4 * step), what + ': even round steps, ' + t.join(' ')); }
    }
    for (const range of [[0, 1e6, true], [0, 0, false], [5, 5, true], [NaN, 1, false], [3, 1, false]]) assert.deepEqual([...AD.axisTicks(range[0], range[1], 5, range[2])], [], 'no ticks from ' + range.join(' to '));
    ok(AD.axisTicks(1.05, 1.9, 5, true).length > 1, 'a log axis shorter than one step still has numbers');
    assert.deepEqual([...AD.axisTicks(1, 1e6, 5, true)], [1, 10, 100, 1e3, 1e4, 1e5, 1e6]); assert.deepEqual([...AD.axisTicks(20, 900, 5, true)], [20, 50, 100, 200, 500]);
    const label = (lo, hi, unit, v, log) => { const s = AD.axisScale(lo, hi, unit, log); return `${s.label(v)} ${s.unit}`; };
    for (const [got, want] of [[label(0, 0.012, 'A', 0.005), '5 mA'], [label(0, 0.2, 'V', 0.15), '0.15 V'], [label(0, 0.02, 'V', 0.015), '15 mV'], [label(-12, 12, 'V', -5), '−5 V'], [label(1, 1e10, 'Hz', 1e10, true), '10G Hz'], [label(0, 80, '%', 20), '20 %'], [label(0, 2.5e6, 'Hz', 5e5), '0.5 MHz']]) { checked++; assert.equal(got, want); }
}
console.log(`${count.lessons} lessons, ${count.looks} looks: ${count.axes} axes and ${count.curves} curves read back, ${checked} checks.`);
