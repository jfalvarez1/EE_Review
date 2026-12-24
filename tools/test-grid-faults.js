#!/usr/bin/env node
'use strict';

// Power lessons 27-00, 01, 03, 04 and 05: AC power, per unit, transformers,
// faults and voltage. Every expected value is worked out here from the physics,
// by a different route from the page where there is one, and the page's own
// calculators are run and compared with it. A figure that cannot be found is a
// failure too, so rewording a sentence cannot hide it.
//
// The drawings are read back as well. Lengths and angles are measured on the
// drawing itself, and every circuit is turned into a netlist from where its
// wires and terminals lie and then solved, so a wire drawn to the wrong place
// gives a wrong current here.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { render } = require('./test-diagram-geometry');
const { labels, faults: misdrawn } = require('./test-grid-figures');
const CM = require('../assets/component-models');

process.chdir(path.dirname(__dirname));
const file = n => `lessons/module-27/lesson-0${n}.html`;
const read = n => fs.readFileSync(file(n), 'utf8');
const ENTITIES = { nbsp: ' ', mdash: '—', ndash: '–', times: '×', minus: '−', deg: '°', Omega: 'Ω', amp: '&', lt: '<', gt: '>', middot: '·', radic: '√', asymp: '≈', parallel: '∥', sup2: '²', Phi: 'Φ', rarr: '→', Prime: '″', prime: '′' };
const plain = html => html.replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<(\/?)(sub|sup)>/g, '').replace(/<[^>]+>/g, ' ')
    .replace(/&(\w+);/g, (m, k) => ENTITIES[k] || m).replace(/−/g, '-').replace(/\s+/g, ' ');
const text = (lesson, id) => lesson.document.getElementById(id).textContent;
const number = s => { const m = /-?[\d,]*\.?\d+/.exec(String(s)); assert(m, `no number in "${s}"`); return Number(m[0].replace(/,/g, '')); };
const close = (got, want, tol, what) => { checked++; assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`); };
let checked = 0;

/* Set several controls, then fire the handler of each one. */
function set(lesson, values) {
    for (const [id, v] of Object.entries(values)) lesson.document.getElementById(id).value = String(v);
    for (const id of Object.keys(values)) {
        const el = lesson.document.getElementById(id);
        const listeners = el._listeners.get('input') || el._listeners.get('change') || [];
        assert(listeners.length, `${id} has no handler`);
        for (const fn of listeners) fn();
    }
}
/* Each captured number must equal the calculated one at the precision printed. */
function figures(body, pattern, ...want) {
    const found = pattern.exec(body);
    assert(found, `not found: ${pattern}`);
    assert.strictEqual(found.length - 1, want.length, `captures in ${pattern}`);
    want.forEach((value, i) => {
        const shown = found[i + 1].replace(/,/g, ''), places = (shown.split('.')[1] || '').length;
        checked++;
        assert.strictEqual(Number(shown), Number(value.toFixed(places)), `${pattern} figure ${i + 1}: printed ${shown}, calculated ${value}`);
    });
}
const gone = (body, patterns, where) => patterns.forEach(p => assert.doesNotMatch(body, p, `${where} still says ${p}`));
const deg = Math.PI / 180, ROOT3 = Math.sqrt(3);

// ---------- Complex numbers, [real, imaginary] ----------
const C = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
    mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
    div: (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
    abs: a => Math.hypot(a[0], a[1]), at: (r, degrees) => [r * Math.cos(degrees * deg), r * Math.sin(degrees * deg)],
    angle: a => Math.atan2(a[1], a[0]) / deg
};

// ---------- Reading the drawings ----------
/* Run a lesson with the circuit symbols loaded, and keep what it draws. */
const SYMBOLS = fs.readFileSync('assets/component-models.js', 'utf8');
const SPY = `window.DRAWN = { steps: {}, panels: {}, circuits: [] };
    (() => { const { steps, panels } = GridArt, { diagram } = ComponentModels;
        GridArt.steps = (host, list, o) => { DRAWN.steps[host] = list; return steps(host, list, o); };
        GridArt.panels = (host, list, o) => { DRAWN.panels[host] = list; return panels(host, list, o); };
        ComponentModels.diagram = spec => { DRAWN.circuits.push(spec); return diagram(spec); }; })();`;
/* A canvas that keeps its words, each with its box, its strokes as straight pieces, and its bars and dots. */
const CANVAS = `window.CANVASES = {};
    window.record = (id, width, height) => {
        const el = document.getElementById(id), shown = CANVASES[id] = { width, height, el, redraws: 0 }, saved = []; let at = null, path = [], dot = null, turned = null;
        const wipe = () => Object.assign(shown, { words: [], strokes: [], solids: [], grid: [] }), LOOK = ['font', 'textAlign', 'lineWidth', 'strokeStyle', 'fillStyle']; wipe();
        const own = { font: '10px', textAlign: 'left', lineWidth: 1, strokeStyle: '#000', fillStyle: '#000', clearRect: wipe,
            fillRect(x, y, w, h) { if (w === width && h === height) wipe(); else if (own.fillStyle[0] === '#') shown.solids.push([x, y, x + w, y + h]); },
            beginPath() { path = []; dot = null; }, moveTo(x, y) { at = [x, y]; }, lineTo(x, y) { path.push({ a: at, b: [x, y], width: own.lineWidth }); at = [x, y]; },
            arc(x, y, r) { dot = [x - r, y - r, x + r, y + r]; }, fill() { if (dot) shown.solids.push(dot); }, stroke() { shown[own.strokeStyle === AD.TEK_COLORS.grid ? 'grid' : 'strokes'].push(...path); },
            save() { saved.push(LOOK.map(k => own[k])); }, restore() { saved.pop().forEach((v, i) => { own[LOOK[i]] = v; }); turned = null; }, translate(x, y) { turned = [x, y]; },
            fillText(s, x, y) {
                const size = Number(/([\\d.]+)px/.exec(own.font)[1]), w = (/mono/.test(own.font) ? 0.6 : 0.54) * size * s.length, x1 = x - w * { left: 0, center: 0.5, right: 1 }[own.textAlign];
                // The only turned words are the names of upright axes, which read from the bottom up.
                shown.words.push(turned ? { s, size, x1: turned[0] - 0.8 * size, x2: turned[0] + 0.2 * size, y1: turned[1] - w / 2, y2: turned[1] + w / 2 } : { s, size, x1, x2: x1 + w, y1: y - 0.8 * size, y2: y + 0.2 * size });
            } };
        el.width = el.clientWidth = width; el.height = height; el.getContext = () => new Proxy(own, { get: (t, k) => k in t ? t[k] : () => {} });
    };
    (() => { const { redraw } = GridArt; GridArt.redraw = (canvas, draw) => { const c = Object.values(CANVASES).find(q => q.el === canvas); if (c) { c.redraws++; c.draw = draw; } return redraw(canvas, draw); }; })();`;
/* Words that leave the canvas, lie on each other, on a bar or on a dot, or have a line through them. The edge of the grid counts as a line. */
function unreadable({ width, height, words, strokes: drawn, solids, grid }) {
    const at = k => grid.flatMap(g => [g.a[k], g.b[k]]), rim = [0, 1].map(k => [Math.min(...at(k)), Math.max(...at(k))]), strokes = [...drawn, ...grid.filter(g => [0, 1].some(k => g.a[k] === g.b[k] && rim[k].includes(g.a[k])))];
    const found = words.filter(w => w.x1 < 2 || w.x2 > width - 2 || w.y1 < 2 || w.y2 > height - 2).map(w => `"${w.s}" runs off the canvas`);
    words.forEach((w, i) => words.slice(i + 1).forEach(v => { if (w.x1 < v.x2 && v.x1 < w.x2 && w.y1 < v.y2 && v.y1 < w.y2) found.push(`"${w.s}" lies on "${v.s}"`); }));
    for (const w of words) if (solids.some(([x1, y1, x2, y2]) => x1 < w.x2 && x2 > w.x1 && y1 < w.y2 && y2 > w.y1)) found.push(`a bar or a dot touches "${w.s}"`);
    for (const w of words) if (strokes.some(({ a, b, width: thick }) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1, r = thick / 2; return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]).some(([x, y]) => x > w.x1 - r && x < w.x2 + r && y > w.y1 - r && y < w.y2 + r); })) found.push(`a line runs through "${w.s}"`);
    return found;
}
function open(n) {
    const record = html => [...html.matchAll(/<canvas id="([^"]+)" width="(\d+)" height="(\d+)"/g)].map(m => `record('${m[1]}', ${m[2]}, ${m[3]});`).join('');
    const page = render(file(n), html => `<script>${SYMBOLS}</script><script>${SPY}</script><script>${CANVAS}${record(html)}</script>` + html), { DRAWN } = page.context;
    page.canvas = id => { const c = page.context.CANVASES[id]; assert(c && c.words.length, `27-0${n}: nothing drawn on ${id}`); return { width: c.width, height: c.height, words: [...c.words], strokes: [...c.strokes], solids: [...c.solids], grid: [...c.grid] }; };
    /* Shrink a chart on the screen by this factor, as a phone does, and let it draw itself again. */
    page.shrink = (id, factor) => { const c = page.context.CANVASES[id]; assert.strictEqual(c.redraws, 1, `27-0${n}: ${id} must ask once to be drawn again when its size changes`); c.el.clientWidth = c.width / factor; c.draw(); };
    page.draws = id => { const s = page.document.getElementById(id).innerHTML; assert(/<svg/.test(s), `27-0${n}: nothing drawn in ${id}`); return s; };
    page.panel = (id, i) => { const list = DRAWN.panels[id]; assert(list && list[i], `27-0${n}: no panel ${i} in ${id}`); return list[i]; };
    page.panels = id => { assert(DRAWN.panels[id], `27-0${n}: no panels in ${id}`); return [...DRAWN.panels[id]]; };
    page.steps = id => { assert(DRAWN.steps[id], `27-0${n}: no steps in ${id}`); return [...DRAWN.steps[id]]; };
    page.circuit = title => { const s = [...DRAWN.circuits].reverse().find(c => title.test(c.title)); assert(s, `27-0${n}: no circuit called ${title}`); return s; };
    page.circuits = () => [...DRAWN.circuits];
    return page;
}
/* Every mix of these slider values, as settings for set(). */
const mixes = lists => Object.entries(lists).reduce((all, [id, values]) => all.flatMap(one => values.map(v => Object.assign({}, one, { [id]: v }))), [{}]);
/* A chart on a phone: words of at least 10 px on the screen, and none that touches anything. */
function onPhone(page, id, lists) {
    for (const factor of [1.6, 2]) { page.shrink(id, factor); for (const one of mixes(lists)) {
        set(page, one); const shown = page.canvas(id), where = `${id} shrunk ${factor} times at ${JSON.stringify(one)}`;
        assert.deepStrictEqual(unreadable(shown), [], where); for (const w of shown.words) assert(w.size / factor >= 10 - 1e-9, `${where}: "${w.s}" is ${(w.size / factor).toFixed(1)} px`); checked++;
    } }
    page.shrink(id, 1);
}
const attribute = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); assert(m, `no ${name} in ${tag}`); return m[1]; };
const marked = (svg, name) => { const found = [...svg.matchAll(new RegExp(`<\\w+ [^>]*data-mark="${name}"[^>]*>`, 'g'))].map(m => m[0]); assert(found.length, `nothing marked ${name} in the drawing`); return found; };
const mark = (svg, name, ...names) => { const tags = marked(svg, name); assert.strictEqual(tags.length, 1, `${tags.length} things marked ${name}`); return names.map(k => Number(attribute(tags[0], k))); };
/* A line from its start to its end: length and angle, with up as positive. */
const arrowOf = (svg, name) => { const [x1, y1, x2, y2] = mark(svg, name, 'x1', 'y1', 'x2', 'y2'); return { x1, y1, x2, y2, v: [x2 - x1, y1 - y2], length: Math.hypot(x2 - x1, y2 - y1), angle: Math.atan2(y1 - y2, x2 - x1) / deg }; };
const pointsOf = (svg, name) => [...attribute(marked(svg, name)[0], 'd').matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
const turn = (a, b) => ((a - b + 540) % 360) - 180;          // the angle from b to a, between -180 and 180
const says = (svg, pattern, what) => { checked++; const all = labels(svg).map(l => l.s); assert(all.some(s => pattern.test(s)), `${what}: no label ${pattern} among ${all.join(' | ')}`); };
const caption = p => plain(`${p.title || ''} ${p.text || ''}`);

/* Which terminals a drawn circuit joins. A wire end, or a corner, that touches
   another wire joins it; wires that only cross do not, and are reported. */
function netlist(spec) {
    const parts = [...spec.parts].map(p => ({ p, pins: CM.draw(p.key, p).pins })), wires = [...spec.wires].map(w => [...w].map(q => [...q]));
    const same = (a, b) => Math.abs(a - b) < 0.6, between = (v, a, b) => v > Math.min(a, b) - 0.6 && v < Math.max(a, b) + 0.6;
    const touches = ([x, y], w) => w.some((q, i) => i && (same(w[i - 1][0], q[0]) ? same(x, q[0]) && between(y, w[i - 1][1], q[1]) : same(w[i - 1][1], q[1]) && same(y, q[1]) && between(x, w[i - 1][0], q[0])));
    const net = wires.map((_, i) => i), root = i => { while (net[i] !== i) i = net[i]; return i; }, join = (a, b) => { net[root(a)] = root(b); };
    wires.forEach((w, i) => { w.forEach((q, k) => { if (k) assert(same(w[k - 1][0], q[0]) || same(w[k - 1][1], q[1]), `${spec.title}: a slanted wire`); }); wires.forEach((v, j) => { if (i !== j && w.some(q => touches(q, v))) join(i, j); }); });
    // Two wires that cross with no joint would have to be explained to the reader: none are wanted.
    const runs = wires.flatMap((w, i) => w.slice(1).map((q, k) => ({ i, a: w[k], b: q })));
    for (const s of runs) for (const t of runs) if (s.i < t.i && root(s.i) !== root(t.i)) {
        const flat = [s, t].find(r => same(r.a[1], r.b[1])), tall = [s, t].find(r => r !== flat && same(r.a[0], r.b[0]));
        if (flat && tall) assert(!(between(tall.a[0], flat.a[0], flat.b[0]) && between(flat.a[1], tall.a[1], tall.b[1])), `${spec.title}: two wires cross`);
    }
    // A bar is one conductor along its whole length.
    parts.filter(q => q.p.key === 'busbar').forEach(q => { const bar = [[q.pins.a.x, q.pins.a.y], [q.pins.b.x, q.pins.b.y]], on = wires.map((w, i) => i).filter(i => wires[i].some(pt => touches(pt, bar))); on.forEach(i => join(i, on[0])); q.bar = on[0]; });
    const nodes = new Map();
    for (const q of parts) for (const [name, pin] of Object.entries(q.pins)) {
        let w = q.bar !== undefined ? q.bar : wires.findIndex(v => touches([pin.x, pin.y], v));
        if (w < 0) { const mate = parts.find(o => o !== q && Object.values(o.pins).some(r => same(r.x, pin.x) && same(r.y, pin.y))); w = mate ? `${pin.x},${pin.y}` : -1; }
        (nodes.get(q.p) || nodes.set(q.p, {}).get(q.p))[name] = typeof w === 'number' && w >= 0 ? `n${root(w)}` : w;
    }
    return { parts: parts.map(q => q.p), nodes, of: p => nodes.get(p) };
}
/* Solve a drawn circuit. value(part) gives { z } for an impedance, { v } for a
   source (from its second terminal to its first; a one-terminal part is fed
   from the reference), or nothing for a part that only joins conductors. */
const ONE_PIECE = ['breaker', 'disconnect', 'ct', 'fuse'];
function solve(spec, value) {
    const list = netlist(spec), name = new Map(), zero = [0, 0];
    const alias = {}, real = k => { while (alias[k]) k = alias[k]; return k; };
    for (const p of list.parts) {
        const pins = Object.values(list.of(p)).filter(k => k !== -1);
        if (p.key === 'ground') { const k = real(pins[0]); if (k !== 'earth') alias[k] = 'earth'; }
        else if (ONE_PIECE.includes(p.key) && real(pins[0]) !== real(pins[1])) { const [a, b] = [real(pins[0]), real(pins[1])]; if (a === 'earth') alias[b] = a; else alias[a] = b; }
    }
    const used = list.parts.map(p => ({ p, e: value(p), pins: Object.values(list.of(p)).map(real) })).filter(q => q.e);
    used.forEach(q => { if (q.pins.length === 1) q.pins.push('earth'); });
    // Each separate circuit needs one node to count from: earth, or else any one of its own.
    const island = {}, home = k => { while (island[k] !== undefined) k = island[k]; return k; };
    used.forEach(q => { const [a, b] = q.pins.map(home); if (a !== b) { if (a === 'earth') island[b] = a; else island[a] = b; } });
    const zeroes = new Set(used.flatMap(q => q.pins.slice(0, 2)).map(home));
    used.forEach(q => q.pins.slice(0, 2).forEach(k => { if (!zeroes.has(k) && !name.has(k)) name.set(k, name.size); }));
    const sources = used.filter(q => q.e.v), size = name.size + sources.length, A = Array.from({ length: size }, () => Array.from({ length: size + 1 }, () => zero));
    const bump = (r, c, v) => { if (r !== undefined && c !== undefined) A[r][c] = C.add(A[r][c], v); };
    for (const q of used) {
        const [a, b] = q.pins.map(k => name.get(k));
        if (q.e.z) { const y = C.div([1, 0], q.e.z), n = C.sub(zero, y); bump(a, a, y); bump(b, b, y); bump(a, b, n); bump(b, a, n); }
        else { const s = name.size + sources.indexOf(q); bump(a, s, [1, 0]); bump(b, s, [-1, 0]); bump(s, a, [1, 0]); bump(s, b, [-1, 0]); A[s][size] = q.e.v; }
    }
    for (let i = 0; i < size; i++) {
        const best = A.slice(i).reduce((m, row, k) => C.abs(row[i]) > C.abs(A[m][i]) ? i + k : m, i);
        [A[i], A[best]] = [A[best], A[i]];
        assert(C.abs(A[i][i]) > 1e-12, `${spec.title}: the circuit as drawn cannot be solved`);
        for (let r = 0; r < size; r++) if (r !== i) { const f = C.div(A[r][i], A[i][i]); for (let c = i; c <= size; c++) A[r][c] = C.sub(A[r][c], C.mul(f, A[i][c])); }
    }
    const x = A.map((row, i) => C.div(row[size], row[i])), volts = k => zeroes.has(k) ? zero : x[name.get(k)];
    return new Map(used.map(q => { const v = C.sub(volts(q.pins[0]), volts(q.pins[1])); return [q.p, { v, i: q.e.z ? C.div(v, q.e.z) : C.sub(zero, x[name.size + sources.indexOf(q)]) }]; }));
}
const partOf = (spec, key, label = /./) => { const p = [...spec.parts].filter(q => (Array.isArray(key) ? key : [key]).includes(q.key) && label.test(`${q.label || ''} ${q.value || ''}`)); assert.strictEqual(p.length, 1, `${spec.title}: ${p.length} parts ${key} ${label}`); return p[0]; };
/* Labels must stay clear of the symbols. The shared figure check covers text, wires and edges. */
function clearOfSymbols(page, n) {
    for (const spec of page.circuits()) {
        const words = [...labels(CM.diagram(Object.assign({}, spec, { parts: [] }))), ...[...spec.parts].flatMap(p => labels(/<g class="cm-label">[\s\S]*<\/g>/.exec(CM.draw(p.key, p).markup + '<g class="cm-label"></g>')[0]))];
        for (const p of spec.parts) {
            const b = CM.draw(p.key, p).keepout.bounds;
            if (p.key === 'busbar') continue;
            for (const w of words) assert(!(w.x2 - 1 > b.xMin && w.x1 + 1 < b.xMax && w.y2 - 2 > b.yMin && w.y1 + 2 < b.yMax), `27-0${n}, ${spec.title}: "${w.s}" lies on the ${p.key} ${p.label || ''}`);
        }
        netlist(spec);
        checked++;
    }
}

// ---------- 27-00: AC power ----------
{
    const html = read(0), t = plain(html);
    figures(t, /12\.47 kV distribution feeder reaches ([\d.]+) kV between two phases at the crest, and ([\d.]+) kV from one phase to neutral/,
        12.47 * Math.SQRT2, 12.47 * Math.SQRT2 / ROOT3);

    // An average-responding meter shows the mean rectified value times the sine's form factor.
    const N = 20000, meter = wave => {
        let avg = 0, sq = 0;
        for (let i = 0; i < N; i++) { const v = wave((i + 0.5) / N); avg += Math.abs(v) / N; sq += v * v / N; }
        return 100 * (avg * Math.PI / (2 * Math.SQRT2) / Math.sqrt(sq) - 1);
    };
    close(meter(x => Math.sin(2 * Math.PI * x)), 0, 1e-6, 'meter on a sine');
    const square = meter(x => x < 0.5 ? 1 : -1), triangle = meter(x => 1 - 4 * Math.abs(x - 0.5));
    figures(t, /reads (\d+)% high on the square wave, (\d+)% low on the triangle/, square, -triangle);
    assert(meter(x => x % 0.5 < 0.1 ? Math.sign(0.5 - x) : 0) < -40, 'narrow pulses should read far too low');

    // Copper for the same line-to-line voltage, power and loss.
    const line3 = 1 / ROOT3, area3 = 3 * line3 ** 2 / 2;         // 2·I²·R1 = 3·I3²·R3, area goes as 1/R
    figures(t, /three-phase needs three carrying ([\d.]+)% of it/, 100 * line3);
    figures(t, /that takes ([\d.]+)% of the copper/, 100 * 3 * area3 / 2);
    close(area3, 0.5, 1e-12, 'each three-phase conductor needs half the area');
    assert(/each of the three conductors can have half the area/.test(t));

    figures(t, /releases (\d+) kW of capacity from a transformer/, 1000 * 0.98 - 1000 * 0.80);
    assert(/1000 \\times 0\.80 = 800/.test(t), 'problem 3 must say where the 180 kW starts');
    assert(/5 W threshold for lighting equipment/.test(t) && /cdn\.standards\.iteh\.ai\/samples\/22247/.test(html), 'IEC 61000-3-2 threshold and its source');
    gone(t, [/17\.6 kV line-to-neutral/, /will read low/, /half the copper/, /releases 80 kW/, /75 W/, /is the most common way/], '27-00');

    const page = open(0);
    close(number(text(page, 'pf-s1')), 100 / 0.7, 0.05, 'power triangle: S');
    close(number(text(page, 'pf-loss')), 100 * (0.7 / 0.95) ** 2, 0.5, 'power triangle: loss');

    // The power triangle at every setting: readable, and honest when there is nothing to correct.
    for (let now = 40; now <= 100; now += 3) for (const want of [80, 90, 95, 100]) for (const kW of [10, 100, 500]) {
        set(page, { 'pf-p': kW, 'pf-now': now / 100, 'pf-tgt': want / 100, 'pf-v': 480 });
        const shown = page.canvas('pf-canvas'), where = `power factor ${now}% towards ${want}% at ${kW} kW`, words = shown.words.map(w => w.s).join(' | '), note = text(page, 'pf-note');
        assert.deepStrictEqual(unreadable(shown), [], where); assert.strictEqual(number(text(page, 'pf-tgt-val')), want / 100, `${where}: the target shown is the target chosen`);
        const amps = kW / (now / 100) / (ROOT3 * 0.48), less = kW / (Math.max(now, want) / 100) / (ROOT3 * 0.48);
        close(number(text(page, 'pf-i1')), amps, 0.051, `${where}: current before`); close(number(text(page, 'pf-i2')), less, 0.051, `${where}: current after`);
        if (now >= want) { assert(!/before|after|Qc/.test(words) && !/falls from/.test(note) && /no capacitors are needed/.test(note), `${where}: ${words} / ${note}`); assert.match(text(page, 'pf-qc'), /none/); }
        else { assert(/before .*Qc = .*after /.test(words) && /falls from/.test(note), `${where}: ${words} / ${note}`); assert.doesNotMatch(note, /falls from (\S+) A to \1 A/, where); }
    }
    // v, i and p over a cycle: the words stay clear of all three curves at every angle.
    for (let phi = -90; phi <= 90; phi += 5) { set(page, { 'ac-phi': phi }); const shown = page.canvas('ac-canvas'); assert(shown.words.some(w => /average = P/.test(w.s))); assert.deepStrictEqual(unreadable(shown), [], `waveforms at ${phi} degrees`); checked++; }

    onPhone(page, 'ac-canvas', { 'ac-phi': Array.from({ length: 37 }, (_, i) => 5 * i - 90) });
    onPhone(page, 'pf-canvas', { 'pf-p': [10, 100, 500], 'pf-now': [0.4, 0.5, 0.7, 0.79, 0.94, 0.99, 1], 'pf-tgt': [0.8, 0.95, 1] });

    // The laboratory: what to measure, what counts as Q, and how to stay safe.
    const rows = [.../<table class="lab-table">[\s\S]*?<\/table>/.exec(html)[0].matchAll(/<tr><td>([\s\S]*?)<\/tr>/g)].map(r => r[1].split('</td>')), q = name => { const row = rows.find(r => r[0] === name); assert(row, `no row ${name}`); return row[4]; };
    for (const name of ['Incandescent lamp', 'Fan, lowest speed', 'Fan, highest speed']) assert(/<input/.test(q(name)), `${name}: Q is worth computing`);
    for (const name of ['Laptop charger', 'LED lamp']) assert(!/<input/.test(q(name)), `${name}: the square root is not Q`);
    assert(/Leave out the charger and the LED lamp: .*? is mostly distortion, not Q, and does not add to the fan's Q\./.test(t), 'why those two are left out');
    assert(/Never open the meter, and stay within its rating\./.test(t), 'lab safety'); gone(t, [/running unloaded/, /Fan, unloaded/, /Fan, loaded/], '27-00'); checked += 7;
}

// The drawings of 27-00.
{
    const page = open(0), bar = (svg, name) => mark(svg, name, 'height')[0];
    // RMS: the two loops have to make the same heat, and the square of a sine averages one half.
    const heat = page.circuit(/Same resistor/), now = solve(heat, p => p.key === 'resistor' ? { z: [10, 0] } : { v: [Number(/\d+/.exec(p.label)[0]), 0] });
    const watts = [...heat.parts].filter(p => p.key === 'resistor').map(p => C.abs(now.get(p).i) ** 2 * 10);
    assert.strictEqual(watts.length, 2); close(watts[0], watts[1], 1e-9, 'RMS: heat in the two resistors'); close(watts[0], 1440, 1e-9, 'RMS: 120 V on 10 ohm');
    const square = page.panel('rms-panels', 1).svg, q = pointsOf(square, 'square'), [base] = mark(square, 'zero', 'y1'), [mean] = mark(square, 'mean', 'y1'), crest = Math.min(...q.map(p => p[1]));
    close((base - mean) / (base - crest), 0.5, 0.002, 'mean of the squared wave, as drawn');
    close(q.slice(1).reduce((s, p) => s + base - p[1], 0) / (q.length - 1), base - mean, 0.05, 'area under the squared wave');
    const outlet = page.panel('rms-panels', 2).svg, [zero] = mark(outlet, 'zero', 'y1'), up = y => zero - y, wave = pointsOf(outlet, 'wave');
    close(up(Math.min(...wave.map(p => p[1]))) / up(mark(outlet, 'rms', 'y1')[0]), Math.SQRT2, 0.005, 'outlet: crest over RMS');
    const volts = labels(outlet).map(l => l.s).join(' | '); figures(volts, /([\d.]+) V \| 120 V/, 120 * Math.SQRT2); figures(volts, /0 \| ([\d.]+) V/, 240 * Math.SQRT2);
    figures(caption(page.panel('rms-panels', 2)), /It peaks at ([\d.]+) V, .*? swings ([\d.]+) V from crest to trough\. A 240 V circuit peaks at (?:the same )?([\d.]+) V/, 120 * Math.SQRT2, 240 * Math.SQRT2, 240 * Math.SQRT2);
    says(outlet, /^169\.7 V$/, 'crest of the outlet'); says(outlet, /^339 V$/, 'crest to trough'); assert(/plus and minus 169\.7 volts/.test(outlet) && !/\d\.\d{2,} V/.test(caption(page.panel('rms-panels', 2))), 'the outlet is described with the same numbers'); checked++;

    // What a meter that averages shows, read from the two bars in each picture.
    const N = 20000, both = f => { let a = 0, s = 0; for (let i = 0; i < N; i++) { const v = f((i + 0.5) / N); a += Math.abs(v) / N; s += v * v / N; } return { rms: Math.sqrt(s), shown: a * Math.PI / (2 * Math.SQRT2) }; };
    const shapes = [x => Math.sin(2 * Math.PI * x), x => x < 0.5 ? 1 : -1, x => 1 - 4 * Math.abs(((x + 0.75) % 1) - 0.5)];
    shapes.forEach((f, i) => { const p = page.panel('rms-shapes', i), want = both(f); close(bar(p.svg, 'true') / 90, want.rms, 0.003, `${p.title}: true RMS`); close(bar(p.svg, 'meter') / 90, want.shown, 0.003, `${p.title}: averaging meter`); });
    const spikes = page.panel('rms-shapes', 3).svg; assert(bar(spikes, 'meter') < 0.6 * bar(spikes, 'true'), 'spikes: the meter reads far too low');

    // Phasors: each dot on the wave hangs straight below its arrow tip, and the current is 0, 90 behind or 90 ahead.
    for (const [load, shift] of [['r', 0], ['l', -90], ['c', 90]]) for (const t of [0, 40, 90, 135, 250, 360]) {
        set(page, { 'ph-load': load, 'ph-time': t });
        const svg = page.draws('ph-spin'), V = arrowOf(svg, 'V'), I = arrowOf(svg, 'I'), where = `${load} at ${t} degrees`;
        close(turn(V.angle, t), 0, 0.2, `voltage arrow, ${where}`); close(turn(I.angle, V.angle), shift, 0.3, `current arrow, ${where}`);
        close(mark(svg, 'v-now', 'cx')[0], V.x2, 0.02, `v(t), ${where}`); close(mark(svg, 'i-now', 'cx')[0], I.x2, 0.02, `i(t), ${where}`);
    }
    [0, -90, 90].forEach((shift, i) => {
        const p = page.panel('ph-elements', i), V = arrowOf(p.svg, 'V'), I = arrowOf(p.svg, 'I'), v = pointsOf(p.svg, 'v'), cur = pointsOf(p.svg, 'i');
        close(turn(I.angle, V.angle), shift, 0.2, `${p.title}: phasor`);
        const first = w => w.reduce((m, q) => q[1] < w[m][1] - 1e-6 ? w.indexOf(q) : m, 0) / (w.length - 1) * 360, lag = turn(first(cur), first(v));
        close(lag, -shift, 4, `${p.title}: crest of the current after the crest of the voltage`);
    });

    // The three powers, for the values the calculator opens with: 240 V, 20 A and 36 degrees.
    const P = 4800 * Math.cos(36 * deg), Q = 4800 * Math.sin(36 * deg), [whole, real, idle] = ['p', 'p-real', 'p-reactive'].map((m, i) => { const svg = page.panel('pw-split', i).svg, [y] = mark(svg, 'zero', 'y1'); return pointsOf(svg, m).map(p => y - p[1]); });
    const k = Math.max(...real) / (2 * P);
    whole.forEach((y, i) => { const w = 2 * Math.PI * i / (whole.length - 1); assert(Math.abs(y / k - 4800 * 2 * Math.cos(w) * Math.cos(w - 36 * deg)) < 12, `p(t) as drawn at ${i}`); assert(Math.abs(y - real[i] - idle[i]) < 0.04, `the two parts add up at ${i}`); });
    assert(Math.min(...real) >= -0.01, 'the real part never goes negative'); close(idle.slice(1).reduce((a, b) => a + b, 0) / (idle.length - 1), 0, 0.01, 'the reactive part averages zero');
    close(Math.max(...idle) / k, Q, 15, 'amplitude of the reactive part'); figures(caption(page.panel('pw-split', 1)), /P = ([\d.]+) kW/, P / 1000); figures(caption(page.panel('pw-split', 2)), /Q = ([\d.]+) kVAr/, Q / 1000);
    const tri = page.draws('pw-triangle'), side = Object.fromEntries(['P', 'Q', 'S'].map(n => [n, arrowOf(tri, n)]));
    close(side.Q.length / side.P.length, Math.tan(36 * deg), 0.003, 'triangle: Q over P'); close(side.S.length / side.P.length, 1 / Math.cos(36 * deg), 0.003, 'triangle: S over P'); close(side.S.angle, 36, 0.1, 'triangle: angle');

    // Terms: lagging is below the voltage, leading above, and the spikes drawn have the total power factor printed.
    assert(arrowOf(page.panel('term-pics', 0).svg, 'I').angle < -10 && arrowOf(page.panel('term-pics', 1).svg, 'I').angle > 10, 'lagging and leading'); checked++;
    {
        const p = page.panel('term-pics', 2), [y] = mark(p.svg, 'zero', 'y1'), v = pointsOf(p.svg, 'v').map(q => y - q[1]), spike = pointsOf(p.svg, 'i'), x0 = spike[0][0], span = spike[spike.length - 1][0] - x0;
        const current = x => { const i = spike.findIndex((s, n) => n && s[0] >= x && spike[n - 1][0] <= x && s[0] > spike[n - 1][0]); return y - spike[i][1]; };
        let vi = 0, vv = 0, ii = 0; for (let i = 0; i < 4000; i++) { const f = (i + 0.5) / 4000, a = v[Math.round(f * (v.length - 1))], b = current(x0 + f * span); vi += a * b; vv += a * a; ii += b * b; }
        figures(caption(p), /total power factor of ([\d.]+)/, vi / Math.sqrt(vv * ii));
    }

    // Cost of reactive power: current as a length, loss as an area.
    const amps = page.panel('q-cost', 0).svg, loss = page.panel('q-cost', 1).svg;
    close(mark(amps, 'poor', 'width')[0] / mark(amps, 'unity', 'width')[0], 1 / 0.7, 0.003, 'current at 0.7'); close((mark(loss, 'poor', 'width')[0] / mark(loss, 'unity', 'width')[0]) ** 2, 1 / 0.49, 0.01, 'loss at 0.7');
    says(amps, /143%/, 'current'); says(loss, /2\.04/, 'loss');

    // Correction: solve both circuits. The motor is a 100 kW, 0.70 load at 480 V, and each phase sees 277 V.
    const E = 480 / ROOT3, motorAmps = C.at(1e5 / 0.7 / (ROOT3 * 480), -Math.acos(0.7) / deg), bankVar = 1e5 * (Math.tan(Math.acos(0.7)) - Math.tan(Math.acos(0.95)));
    const amp = (spec, at) => Number(/([\d.]+) A/.exec([...spec.texts].find(t => at.test(t.text)).text)[1]);
    for (const [title, bank, pf] of [[/without the bank/, false, 0.7], [/with the bank/, true, 0.95]]) {
        const spec = page.circuit(title), r = solve(spec, p => ({ acsource: { v: [E, 0] }, motor: { z: C.div([E, 0], motorAmps) }, capacitor: { z: [0, -3 * E * E / bankVar] }, inductor: { z: [0, 1e-9] } })[p.key]);
        close(C.abs(r.get(partOf(spec, 'inductor')).i), 1e5 / pf / (ROOT3 * 480), 0.01, `line current ${title}`);
        figures(String(amp(spec, /^\d+ A$/)), /([\d.]+)/, C.abs(r.get(partOf(spec, 'inductor')).i)); figures(String(amp(spec, /^motor/)), /([\d.]+)/, C.abs(motorAmps));
        assert.strictEqual([...spec.parts].some(p => p.key === 'capacitor'), bank);
        // One phase is drawn, so the capacitor in it makes a third of the bank.
        if (bank) { const c = r.get(partOf(spec, 'capacitor')); figures([...spec.texts].map(t => t.text).join(' '), /([\d.]+) kVAr per phase/, C.abs(c.v) * C.abs(c.i) / 1000); assert(![...spec.texts].some(t => /69\.2/.test(t.text)), 'the total does not belong in the circuit of one phase'); } else assert(/one of its three phases drawn/.test(caption(page.panel('pfc-diagram', 0))), 'the caption says that one phase is drawn');
    }
    {
        const p = page.panel('pfc-diagram', 2), t = p.svg, scale = arrowOf(t, 'P').length / 100;
        close(arrowOf(t, 'before').length / scale, 100 / 0.7, 0.3, 'S before'); close(arrowOf(t, 'after').length / scale, 100 / 0.95, 0.3, 'S after'); close(arrowOf(t, 'bank').length / scale, bankVar / 1000, 0.3, 'capacitor bank');
        says(t, /^143 kVA$/, 'S before'); says(t, /^105 kVA$/, 'S after'); says(t, /^69\.2 kVAr$/, 'bank');
        figures(caption(p), /= ([\d.]+) kVAr for all three phases/, bankVar / 1000);
    }

    // Three phases: steady total, the root of three, the two connections, and the copper.
    const sum = page.panel('tp-why', 0).svg, [floor] = mark(sum, 'zero', 'y1'), parts = ['pa', 'pb', 'pc'].map(n => pointsOf(sum, n).map(p => floor - p[1])), [total] = mark(sum, 'total', 'y1');
    parts[0].forEach((y, i) => assert(Math.abs(y + parts[1][i] + parts[2][i] - (floor - total)) < 0.05, `three-phase total at ${i}`)); checked++;
    // On the axis drawn, one cycle of the voltage, the crests follow each other every 60 degrees.
    const crests = parts.flatMap(p => p.map((y, i) => i && i < p.length - 1 && y >= p[i - 1] && y > p[i + 1] ? 360 * i / (p.length - 1) : -1).filter(d => d >= 0)).sort((a, b) => a - b);
    assert(crests.length >= 5); crests.slice(1).forEach((d, i) => close(d - crests[i], 60, 4, 'from one pulse to the next')); assert(/evenly spaced/.test(caption(page.panel('tp-why', 0))) && !/120° apart/.test(caption(page.panel('tp-why', 0))), 'the pulses are 60 degrees apart on this axis');
    const root = page.panel('tp-why', 1).svg, [a, b, line] = ['Va', 'Vb', 'Vab'].map(n => arrowOf(root, n));
    close(turn(b.angle, a.angle), -120, 0.2, 'phase b behind phase a'); close(line.length / a.length, ROOT3, 0.005, 'line over phase'); close(C.abs(C.sub(C.sub(a.v, b.v), line.v)), 0, 0.05, 'Vab = Va − Vb, with its direction');
    says(root, /^208 V$/, 'line voltage');
    const phase = { a: 0, b: -120, c: 120 };
    for (const [title, perBranch] of [[/wye/, 120], [/delta/, 120 * ROOT3]]) {
        const spec = page.circuit(title), r = solve(spec, p => p.key === 'port' ? { v: C.at(120, phase[p.label]) } : { z: [Number(/(\d+) Ω/.exec(p.label)[1]), 0] });
        for (const p of spec.parts) if (p.key === 'port') close(C.abs(r.get(p).i), 10, 1e-6, `${title}: line current in ${p.label}`);
            else { const [v, i] = /([\d.]+) V, ([\d.]+) A/.exec(p.value).slice(1).map(Number); close(C.abs(r.get(p).v), v, 0.5, `${title}: branch voltage`); close(C.abs(r.get(p).v), perBranch, 1e-6, `${title}: branch voltage by hand`); close(C.abs(r.get(p).i), i, 0.05, `${title}: branch current`); }
    }
    figures(caption(page.panel('tp-connect', 1)), /√3 × 208 × 10 = ([\d.]+) kVA/, 3.6);
    const area = (svg, n) => marked(svg, 'copper').reduce((s, t) => s + Number(attribute(t, 'r')) ** 2, 0) * (marked(svg, 'copper').length === n ? 1 : NaN);
    close(area(page.panel('tp-copper', 1).svg, 3) / area(page.panel('tp-copper', 0).svg, 2), 100 * 3 * 0.5 / 2 / 100, 0.003, 'copper, as drawn');

    // The plant of problem 3, and the laboratory: the ammeter carries the load current and the voltmeter sees the outlet.
    const plant = page.circuit(/plant/); assert(/1000 kVA/.test(partOf(plant, 'xfmr_2w').value) && /900 kW/.test(plant.texts.map(t => t.text).join(' ')) && /0\.80/.test(plant.texts.map(t => t.text).join(' '))); checked++;
    const bench = page.circuit(/plug-in meter/), b1 = solve(bench, p => ({ acsource: { v: [120, 0] }, meter: { z: [1e-6, 0] }, relay_device: { z: [1e7, 0] }, lamp: { z: [240, 0] } })[p.key]);
    close(C.abs(b1.get(partOf(bench, 'meter')).i), 0.5, 1e-4, 'ammeter in series with the lamp'); close(C.abs(b1.get(partOf(bench, 'relay_device')).v), 120, 1e-3, 'voltmeter across the supply');
    // The picture of the bench: the meter covers one half of the outlet, and the lamp cord starts in the meter's own socket.
    {
        const { svg } = page.panel('lab-setup', 0), [ox, oy, ow, oh] = mark(svg, 'outlet', 'x', 'y', 'width', 'height'), [mx, my, mw, mh] = mark(svg, 'meter', 'x', 'y', 'width', 'height'), [sx, sy, sr] = mark(svg, 'socket', 'cx', 'cy', 'r'), [start] = pointsOf(svg, 'cord');
        assert(mx < ox && mx + mw > ox + ow && my < oy + oh / 2 && my + mh > oy + oh / 2 - 1 && my + mh < oy + oh, 'the meter is plugged into the upper half of the outlet'); assert(svg.indexOf('data-mark="meter"') > svg.indexOf('data-mark="outlet"'), 'the meter is in front');
        assert(sx - sr > mx && sx + sr < mx + mw && sy - sr > my && sy + sr < my + mh, 'the socket belongs to the meter'); assert(Math.hypot(start[0] - sx, start[1] - sy) <= sr, 'the cord starts in that socket'); assert(/The meter goes in the outlet and the load in the meter\./.test(caption(page.panel('lab-setup', 0)))); assert(/a fan with an induction motor and more than one speed/.test(plain(read(0))), 'a fan that has two speeds to measure'); checked += 6;
    }
    // The two switching supplies: their square root is far from zero, yet the part of it that is reactive at 60 Hz is nearly nothing.
    {
        const { svg } = page.panel('lab-loads', 2), [y] = mark(svg, 'zero', 'y1'), i = pointsOf(svg, 'i'), x0 = i[0][0], wide = i[i.length - 1][0] - x0, N = 4000; let ii = 0, vi = 0, qi = 0;
        for (let n = 0; n < N; n++) { const f = (n + 0.5) / N, x = x0 + f * wide, k = i.findIndex((p, m) => m && p[0] >= x), [a, b] = [i[k - 1], i[k]], amp = y - (a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); ii += amp * amp / N; vi += amp * Math.sin(2 * Math.PI * f) / N; qi += amp * Math.cos(2 * Math.PI * f) / N; }
        const P = vi, S = Math.sqrt(0.5 * ii), root = Math.sqrt(S * S - P * P); assert(root > 0.8 * P && Math.abs(qi) < 0.02 * root, `square root ${root / P} of P, reactive part ${qi / root} of that`); checked++;
    }
    const add = page.draws('lab-add'), lamp = arrowOf(add, 'lamp'), fan = arrowOf(add, 'fan'), all = arrowOf(add, 'sum');
    close(C.abs(C.sub(C.add(lamp.v, fan.v), all.v)), 0, 0.05, 'VA add as arrows'); close(Math.cos(fan.angle * deg), 0.6, 0.002, 'fan at 0.6');
    const at = lamp.length / 60; close(fan.length / at, 100, 0.2, 'fan VA'); figures(labels(add).map(l => l.s).join(' '), /together ([\d.]+) VA/, Math.hypot(120, 80));
    figures(plain(read(0)), /adding the VA gives (\d+), but the meter would show (\d+)/, 160, Math.hypot(120, 80));
    clearOfSymbols(page, 0);
}

// ---------- Wording that a review found wrong ----------
gone(read(0), [/transformer hums at 120/, /restrict the airflow/], '27-00');
gone(read(1), [/BIL are all sized against/], '27-01');
assert.match(plain(read(1)), /basic insulation level \(BIL\), the surge peak it is rated to withstand, is set by lightning and switching surges/);
gone(read(4), [/Its presence <em>is<\/em>/, /Zero in a healthy system/], '27-04');
assert.match(plain(read(4)), /unbalanced single-phase load/i);

// ---------- 27-01: three phase and per unit ----------
{
    const html = read(1), t = plain(html), page = open(1);
    figures(t, /line peaks at ([\d.]+) kV per conductor/, 345 * Math.SQRT2 / ROOT3);
    const show = (S, V, z) => {
        set(page, { 'pu-sbase': S, 'pu-vbase': V, 'pu-z': z });
        const amps = S * 1e6 / (ROOT3 * V * 1e3) / z;
        close(number(text(page, 'pu-ifault')), amps, 0.51, `fault current ${S} MVA, ${V} kV, ${z} pu`);
        close(number(text(page, 'pu-mva')), S / z, 0.51, 'fault duty');
        assert(/MVA$/.test(text(page, 'pu-mva')) && !/k/.test(text(page, 'pu-mva')), 'fault duty must be in plain MVA');
        // The bar against the breaker ratings: the marks at 40 and 63 kA give its scale.
        const svg = page.draws('pu-breaker'), [x40] = mark(svg, 'r40', 'x1'), [x50] = mark(svg, 'r50', 'x1'), [x63] = mark(svg, 'r63', 'x1'), [x, w] = mark(svg, 'fault', 'x', 'width'), each = (x63 - x40) / 23;
        assert.deepStrictEqual(misdrawn(svg), [], `breaker scale at ${amps} A`);
        close((x50 - x40) / each, 10, 0.01, 'the 50 kA mark'); close((x40 - x) / each, 40, 0.05, 'the scale starts at zero');
        if (amps < 80e3) close(w / each, amps / 1000, 0.05, `fault bar ${S} MVA, ${V} kV`);
        return { kA: amps / 1000, note: text(page, 'pu-note') };
    };
    // The same 20 GVA is a hard duty at 138 kV and an easy one at 765 kV.
    const hard = show(1000, 138, 0.05), easy = show(1000, 765, 0.04), mid = show(1000, 345, 0.03), top = show(1000, 345, 0.04);
    assert(hard.kA > 63 && /above 63 kA/i.test(hard.note), '138 kV, 20 GVA should warn');
    assert(easy.kA < 40 && !/above 63 kA/i.test(easy.note) && /A 40 kA breaker covers it/.test(easy.note), '765 kV, 25 GVA should not warn');
    assert(mid.kA > 50 && mid.kA < 63 && /needs a 63 kA breaker/.test(mid.note));
    assert(top.kA > 40 && top.kA < 50 && /needs a 50 kA breaker/.test(top.note));
    close(show(100, 138, 0.355).kA * 1000, 1179, 1, 'worked example');
    // High-voltage breaker ratings say nothing about a bus below 1 kV.
    for (const [S, V] of [[1, 0.4], [10, 0.48], [100, 0.6], [1, 0.99], [10, 1], [10, 4.16]]) {
        set(page, { 'pu-sbase': S, 'pu-vbase': V, 'pu-z': 0.1 });
        const svg = page.draws('pu-breaker'), note = text(page, 'pu-note'), seen = labels(svg).map(l => l.s).join(' | '), high = V >= 1; assert.deepStrictEqual(misdrawn(svg), [], `breaker scale at ${V} kV`);
        assert.strictEqual(/data-mark="r40"/.test(svg), high, `ratings drawn at ${V} kV`); assert.strictEqual(/breaker ratings, kA/.test(seen), high, seen); assert.strictEqual(/\d kA breaker|63 kA/.test(note), high, note); assert.strictEqual(/below 1 kV/i.test(note), !high, note);
        assert.strictEqual(attribute(marked(svg, 'fault')[0], 'fill') === page.context.GridArt.INK.hot, high && S * 1e3 / (ROOT3 * V) / 0.1 > 63e3, `warning colour at ${V} kV`); assert.strictEqual(/against breakers/.test(svg), high, `description at ${V} kV`);
        close(number(text(page, 'pu-ifault')), S * 1e3 / (ROOT3 * V) / 0.1, 0.51, `fault current at ${V} kV`);
    }
    set(page, { 'pu-sbase': 100, 'pu-vbase': 138, 'pu-z': 0.355 });
    figures(text(page, 'pu-note'), /up to ([\d.]+) pu/, 40000 / (100e6 / (ROOT3 * 138e3)));
    gone(html, [/Above about 20 GVA/, /mva > 20000/, /single most common/, /Every utility short-circuit model/], '27-01');
}

// The drawings of 27-01, on 100 MVA with a 13.8 kV and a 138 kV zone.
{
    const page = open(1), Zb = kv => kv * kv / 100, Ib = kv => 1e5 / (ROOT3 * kv), words = svg => labels(svg).map(l => l.s).join(' | '), width = (svg, name) => mark(svg, name, 'width')[0];
    figures(words(page.panel('pu-idea', 0).svg), /from 13\.8 kV \| ([\d.]+) Ω \| from 138 kV \| ([\d.]+) Ω/, 0.1 * Zb(13.8), 0.1 * Zb(138));
    figures(words(page.panel('pu-idea', 1).svg), /from 13\.8 kV \| ([\d.]+) pu \| from 138 kV \| ([\d.]+) pu/, 0.1, 0.1);

    // Three phases and one phase must carry the same current, which is the one the line formula gives.
    const all = page.circuit(/All three phases/), one = page.circuit(/Only one phase/), phase = { a: 0, b: -120, c: 120 };
    const feed = spec => { const r = solve(spec, p => p.key === 'acsource' ? { v: C.at(13.8 / ROOT3, phase[p.label]) } : { z: [Zb(13.8), 0] }); return [...spec.parts].filter(p => p.key === 'resistor').map(p => C.abs(r.get(p).i) * 1000); };
    assert.strictEqual(feed(all).length, 3); [...feed(all), ...feed(one)].forEach(i => close(i, 1e8 / (ROOT3 * 13800), 0.01, 'current in each phase'));
    [...all.parts, ...one.parts].forEach(p => { if (p.key === 'acsource') figures(p.value, /([\d.]+) kV/, 13.8 / ROOT3); });
    figures(words(page.panel('tp-lines', 1).svg), /([\d,]+) A/, Ib(13.8));
    figures(caption(page.panel('tp-lines', 1)), /3 × ([\d.]+) kV × ([\d,]+) A = (\d+) MVA/, 13.8 / ROOT3, Ib(13.8), 100);

    // A 345 kV line.
    figures(words(page.panel('tp-peak', 0).svg), /([\d.]+) kV between phases.*?([\d.]+) kV to ground/, 345, 345 / ROOT3);
    const wave = page.panel('tp-peak', 1).svg, [zero] = mark(wave, 'zero', 'y1'), [rms] = mark(wave, 'rms', 'y1'), [name] = mark(wave, 'name', 'y1'), top = Math.min(...pointsOf(wave, 'wave').map(p => p[1]));
    close((zero - top) / (zero - rms), Math.SQRT2, 0.005, 'crest to ground over RMS to ground'); close((zero - name) / (zero - rms), ROOT3, 0.005, '345 kV on the same scale');
    figures(words(wave), /crest ([\d.]+) kV/, 345 * Math.SQRT2 / ROOT3);

    // The steps: what is joined to what, where the zones meet, and every base.
    const steps = page.steps('pu-steps'), spec = page.circuit(/generator, its step-up transformer/), nets = netlist(spec), at = key => partOf(spec, key), net = (key, pin) => nets.of(at(key))[pin];
    assert.strictEqual(Object.values(nets.of(at('generator')))[0], net('xfmr_2w', 'lv'), 'the generator feeds the low side'); assert.strictEqual(steps.length, 5);
    assert(new RegExp(`Per unit in ${['no', 'one', 'two', 'three', 'four', 'five', 'six'][steps.length]} steps`).test(plain(read(1))), 'the heading must count the steps'); checked++;
    assert(Object.values(nets.of(at('breaker'))).includes(net('xfmr_2w', 'hv')) && Object.values(nets.of(at('breaker'))).includes(nets.of(at('busbar')).a), 'high side, breaker, line, bus');
    for (const i of [1, 2]) { const [xl, wl] = mark(steps[i].svg, 'zone-low', 'x', 'width'), [xh, wh] = mark(steps[i].svg, 'zone-high', 'x', 'width'); close(xl + wl, at('xfmr_2w').x, 0.01, 'the zones meet in the transformer'); close(xh, xl + wl, 0.01, 'no gap'); assert(at('generator').x > xl && at('generator').x < xl + wl && at('busbar').x > xh && at('busbar').x < xh + wh); }
    figures(words(steps[2].svg), /13\.8 kV \| ([\d.]+) Ω \| ([\d,]+) A \| 138 kV \| ([\d.]+) Ω \| ([\d.]+) A/, Zb(13.8), Ib(13.8), Zb(138), Ib(138));
    figures(words(steps[3].svg), /j([\d.]+) \| j([\d.]+) \| j([\d.]+) \| 20 \/ ([\d.]+)/, 0.15, 0.1, 20 / Zb(138), Zb(138));
    const loop = page.circuit(/one series circuit/), x = p => Number(/j([\d.]+)/.exec(p.value)[1]), coils = [...loop.parts].filter(p => p.key === 'inductor').sort((a, b) => a.x - b.x);
    assert.deepStrictEqual(coils.map(p => `${p.label} ${x(p)}`), ['G1 0.15', 'T1 0.1', 'line 0.105']); const amps = C.abs(solve(loop, p => ({ acsource: { v: [1, 0] }, inductor: { z: [0, p.value ? x(p) : 0] } })[p.key]).get(coils[0]).i);
    figures(words(steps[4].svg), /([\d.]+) pu \| fault current/, amps); close(amps, 1 / (0.25 + 20 / 190.44), 0.001, 'fault through the three reactances');

    // The worked example as lengths and as a chain.
    const chain = page.draws('pu-chain'), [g, t, l] = ['gen', 'trafo', 'line'].map(n => width(chain, n));
    close(t / g, 0.10 / 0.15, 0.005, 'transformer against generator'); close(l / g, 20 / Zb(138) / 0.15, 0.005, 'line against generator');
    figures(words(chain), /0\.355 = ([\d.]+) pu.*?× ([\d.]+) A = ([\d,]+) A.*?× 100 MVA = (\d+) MVA/, amps, Ib(138), amps * Ib(138), amps * 100);

    // Field notes.
    const same = page.panel('pu-notes', 0).svg, duty = page.panel('pu-notes', 1).svg, root = page.panel('pu-notes', 2).svg;
    close(width(same, 'small') / width(same, 'large'), 5, 0.01, '10% of 20 MVA against 10% of 100 MVA'); figures(words(same), /20 MVA: ([\d.]+) pu.*?100 MVA: ([\d.]+) pu/, 0.1 * 100 / 20, 0.1);
    assert(/at the same voltage these two are five times apart in ohms/.test(caption(page.panel('pu-notes', 0))), 'ohms compare only at one voltage'); close(0.1 * Zb(138) * 100 / 20 / (0.1 * Zb(138)), 5, 1e-9, 'ohms of the two at one voltage');
    const [d1, d2] = marked(duty, 'duty').map(tag => Number(attribute(tag, 'width'))); close(d1, d2, 0.01, 'one fault duty on two bases'); figures(words(duty), /([\d.]+) × 100 MVA.*?([\d.]+) × 50 MVA/, amps, 2 * amps);
    close(marked(duty, 'unit').length, Math.floor(amps) + Math.floor(2 * amps), 0, 'one mark for each whole base');
    const [right, none, twice] = ['right', 'none', 'twice'].map(n => width(root, n)); close(none / right, ROOT3, 0.005, 'no root of three'); close(right / twice, ROOT3, 0.005, 'root of three twice');
    figures(words(root), /once: (\d+) A.*?never: (\d+) A.*?twice: (\d+) A/, Ib(138), 1e5 / 138, 1e5 / 138 / 3);
    clearOfSymbols(page, 1);
}

// ---------- 27-03: transformers ----------
{
    const html = read(3), t = plain(html), page = open(3);
    // Vector group from the winding connection. ANSI: each LV phase sits 30 degrees behind its HV phase.
    // Clock hour n puts the LV phasor n × 30 degrees behind the HV one.
    const behind = clock => ((clock * 30 + 180) % 360) - 180;
    close(behind(1), 30, 1e-9, 'Dyn1: LV lags, so HV leads by 30 degrees');
    close(behind(11), -30, 1e-9, 'Dyn11: LV leads');
    assert(/Dyn1 — delta HV, wye-grounded LV, HV leading LV by 30°/.test(t), 'Dyn1 is the group whose HV leads');
    assert(/Dyn11 is the opposite: there the LV leads/.test(t));
    assert(/YNd1/.test(t), 'step-up unit group');
    assert(/device numbers of a breaker and a disconnect; H is for the high side\./.test(t), 'caption');
    assert(/text: 'Dyn1'/.test(html) && /text: 'HV leads LV by 30°'/.test(html), 'drawing label');
    assert.strictEqual((html.match(/Dyn11/g) || []).length, 1, 'Dyn11 may appear once, as the opposite case');
    assert(/Not drawn: the 12\.47 kV main breaker, and the CT on the transformer's neutral/.test(t), 'the caption must not point at a CT that is not drawn');
    assert(/A high X\/R means a large DC offset in the first cycles/.test(t), 'what X/R does'); checked += 2;

    const gap = 2 * Math.sin(15 * deg);
    figures(t, /2 sin 15° = ([\d.]+) pu of voltage .*? two equal (\d+)% units .*? about ([\d.]+) times rated current/, gap, 8, gap / 0.16);

    const faa = dT => Math.exp(15000 / 383 - 15000 / (383 + dT));   // C57.91-2011 ageing equation
    close(faa(14), 4, 0.05, 'ageing rule');
    assert(/hottest spot by 14 °C consumes 22 = 4 hours/.test(t));
    assert(/C57\.91-2025/.test(t) && /March 2026/.test(t), 'current edition');

    const RATINGS = [12.5, 16, 20, 25, 31.5, 40, 50, 63];           // IEEE C37.04-2018 tables 8, 12 and 16
    for (const [mva, z, lv] of [[20, 8, 12.47], [30, 8, 12.47], [40, 8, 12.47], [50, 8, 12.47], [65, 8, 12.47], [80, 8, 12.47], [100, 8, 12.47], [130, 8, 12.47], [400, 5, 12.47]]) {
        set(page, { 'tx-mva': mva, 'tx-z': z, 'tx-lv': lv, 'tx-src': 20000 });
        const kA = 100 / (ROOT3 * lv) / (100 / 20000 + z / 100 * 100 / mva), want = RATINGS.find(r => kA <= r);
        close(number(text(page, 'tx-ifault')), kA * 1000, 0.51, `fault at ${mva} MVA`);
        const said = /covers this: (above )?([\d.]+) kA/.exec(text(page, 'tx-note'));
        assert(said, text(page, 'tx-note'));
        if (want) assert(!said[1] && Number(said[2]) === want, `${kA.toFixed(1)} kA: said ${said[0]}, expected ${want} kA`);
        else assert(said[1], `${kA.toFixed(1)} kA is above every rating in the list`);
        checked++;
        // The two bars under the calculator.
        const svg = page.draws('tx-duty'), wide = name => mark(svg, name, 'width')[0], [x0] = mark(svg, 'fault', 'x');
        assert.deepStrictEqual(misdrawn(svg), [], `duty picture at ${mva} MVA`);
        close(wide('z-src') / (wide('z-src') + wide('z-tx')), (100 / 20000) / (100 / 20000 + z / mva), 0.002, `source share at ${mva} MVA`);
        if (want) { const [xr] = mark(svg, 'rating', 'x1'); close(wide('fault') / (xr - x0), kA / want, 0.005, `fault against the ${want} kA breaker`); says(svg, new RegExp(`${want} kA breaker`), 'breaker'); }
    }
    // The rated current on the high side, which is what that voltage is for.
    assert(/Rated HV current<\/div><div class="v mono" id="tx-irated-hv">/.test(html), 'a box for the rated HV current');
    for (const [mva, hv] of [[20, 138], [50, 69], [500, 345], [1, 4.16]]) { set(page, { 'tx-mva': mva, 'tx-hv': hv }); const amps = mva * 1e3 / (ROOT3 * hv); close(number(text(page, 'tx-irated-hv')), amps, amps < 1000 ? 0.051 : 0.51, `rated HV current of ${mva} MVA at ${hv} kV`); }
    // High-voltage breaker ratings say nothing about a bus below 1 kV.
    for (const lv of [0.208, 0.48, 0.99, 1, 4.16]) {
        set(page, { 'tx-mva': 1, 'tx-z': 5, 'tx-lv': lv, 'tx-hv': 12.47 }); const svg = page.draws('tx-duty'), note = text(page, 'tx-note'), high = lv >= 1; assert.deepStrictEqual(misdrawn(svg), [], `duty picture at ${lv} kV`);
        assert.strictEqual(/data-mark="rating"/.test(svg), high, `rating drawn at ${lv} kV`); assert.strictEqual(/covers this/.test(note), high, note); assert.strictEqual(/below 1 kV/i.test(note), !high, note); checked++;
        assert(attribute(marked(svg, 'fault')[0], 'fill') !== page.context.GridArt.INK.hot, `no warning colour at ${lv} kV`); assert.strictEqual(/against the breaker/.test(svg), high, `description at ${lv} kV`);
    }
    set(page, { 'tx-src': 2000 });
    assert.strictEqual(text(page, 'tx-src-val'), '2,000 MVA');
    figures(t, /\(1\/0\.45\) × 4,630 = ([\d.]+) kA/, 100 / (ROOT3 * 12.47) / 0.45);
    gone(t, [/dead short/, /HV leading LV by 30°\. The near-universal/, /20% overload/], '27-03');
}

// The drawings of 27-03.
/* The phase shift of a drawn winding connection. The netlist says which terminals each
   coil lies between, the polarity marks say which end is which, and the two coils on
   one leg (the same number) have voltages in phase. Returns LV against HV, in degrees. */
const LINES = { A: C.at(1, 90), B: C.at(1, -30), C: C.at(1, 210) };
/* The two ends of every coil, the dotted end first, as [pin name, point]. */
function endsOf(spec, svg) {
    const dots = marked(svg, 'dot').map(t => [Number(attribute(t, 'cx')), Number(attribute(t, 'cy'))]), coils = [...spec.parts].filter(p => p.key === 'inductor');
    assert.strictEqual(dots.length, coils.length, 'one polarity mark for each coil');
    return new Map(coils.map(p => {
        const far = ([, q]) => Math.min(...dots.map(d => Math.hypot(d[0] - q.x, d[1] - q.y))), order = Object.entries(CM.draw(p.key, p).pins).sort((a, b) => far(a) - far(b));
        assert(far(order[0]) < 16 && far(order[1]) > 30, 'each coil needs one clear polarity mark');
        return [p, order];
    }));
}
function shiftOf(spec, svg) {
    const nets = netlist(spec), node = {};
    [...spec.parts].forEach(p => { if (p.key === 'port') node[Object.values(nets.of(p))[0]] = p.label; if (p.key === 'ground') node[Object.values(nets.of(p))[0]] = 'N'; });
    const coils = [...endsOf(spec, svg)].map(([p, order]) => ({ leg: p.label, high: p.y < 160, from: node[nets.of(p)[order[0][0]]], to: node[nets.of(p)[order[1][0]]] }));
    assert.strictEqual(coils.length, 6); coils.forEach(c => assert(c.from && c.to, 'a coil end is joined to nothing'));
    for (const high of [true, false]) assert.deepStrictEqual(coils.filter(c => c.high === high).map(c => c.leg).sort(), ['leg 1', 'leg 2', 'leg 3'], 'one coil of each side on each leg');
    const volts = {}, at = n => n === 'N' ? [0, 0] : LINES[n], drop = low => { const c = coils.find(q => q.high && q.leg === low.leg); return C.sub(at(c.from), at(c.to)); };
    const low = coils.filter(c => !c.high), share = (v, k) => [v[0] * k, v[1] * k];
    for (const c of low) if (c.to === 'N') volts[c.from] = drop(c);
        else { volts[c.from] = C.add(volts[c.from] || [0, 0], share(drop(c), 1 / 3)); volts[c.to] = C.sub(volts[c.to] || [0, 0], share(drop(c), 1 / 3)); }
    const shifts = ['a', 'b', 'c'].map(k => turn(C.angle(volts[k]), C.angle(LINES[k.toUpperCase()])));
    shifts.forEach(s => close(s, shifts[0], 1e-6, 'the same shift in every phase'));
    return shifts[0];
}
{
    const page = open(3), words = svg => labels(svg).map(l => l.s).join(' | '), width = (svg, name) => mark(svg, name, 'width')[0], angle = (svg, name) => arrowOf(svg, name).angle;

    // What %Z decides: fault current goes as its inverse, and the voltage under load falls.
    const inverse = page.panel('tx-curve', 0).svg, [x0, y0] = mark(inverse, 'zero', 'x1', 'y1'), product = pointsOf(inverse, 'multiple').map(([x, y]) => (x - x0) * (y0 - y));
    product.forEach(p => assert(Math.abs(p / product[0] - 1) < 0.02, 'fault multiple times %Z is constant')); checked++;
    const [c5, c10] = [5, 10].map(z => mark(inverse, `z${z}`, 'cx', 'cy')); close((y0 - c5[1]) / (y0 - c10[1]), 2, 0.01, '5% against 10%'); close((c10[0] - x0) / (c5[0] - x0), 2, 0.01, '%Z axis');
    figures(words(inverse), /5%: (\d+)×.*?10%: (\d+)×/, 1 / 0.05, 1 / 0.1);
    const droop = X => { let lo = 0.5, hi = 1; for (let i = 0; i < 60; i++) { const V = (lo + hi) / 2; if (Math.hypot(V + X * 0.6, X * 0.8) > 1) hi = V; else lo = V; } return lo; };   // E = V + jX·I at 0.80 lagging
    const load = page.panel('tx-curve', 1).svg, [y100] = mark(load, 'v100', 'y1'), [y90] = mark(load, 'v90', 'y1');
    for (const z of [5, 10]) close(1 - 0.1 * (mark(load, `z${z}`, 'cy')[0] - y100) / (y90 - y100), droop(z / 100), 0.001, `voltage under load at ${z}%`);
    figures(words(load), /5%: ([\d.]+) pu.*?10%: ([\d.]+) pu/, droop(0.05), droop(0.1));

    // The shift, from the wires and the polarity marks, then from the arrows.
    const steps = page.steps('vg-steps'), dyn = page.circuit(/Dyn1 windings/), gsu = page.circuit(/YNd1 windings/);
    close(shiftOf(dyn, steps[0].svg), -30, 1e-6, 'Dyn1 as wired: LV 30 degrees behind'); close(shiftOf(gsu, page.panel('vg-gsu', 0).svg), -30, 1e-6, 'YNd1 as wired: LV 30 degrees behind');
    const tri = steps[1].svg, [VA, VB, VC, VAC] = ['VA', 'VB', 'VC', 'VAC'].map(n => arrowOf(tri, n));
    close(turn(VB.angle, VA.angle), -120, 0.2, 'B behind A'); close(turn(VC.angle, VA.angle), 120, 0.2, 'C ahead of A'); close(C.abs(C.sub(C.sub(VA.v, VC.v), VAC.v)), 0, 0.05, 'A − C as an arrow');
    close(turn(angle(steps[2].svg, 'va'), angle(steps[2].svg, 'VAC')), 0, 0.2, 'the LV phase follows its winding'); close(turn(angle(steps[2].svg, 'va'), angle(steps[2].svg, 'VA')), -30, 0.2, 'LV behind HV');
    const hour = svg => ((90 - angle(svg, 'lv')) / 30 + 12) % 12; close(angle(steps[3].svg, 'hv'), 90, 0.1, 'HV at 12'); close(hour(steps[3].svg), 1, 0.01, 'LV at 1'); close(hour(page.panel('vg-gsu', 1).svg), 11, 0.01, 'the opposite case: LV at 11');

    // Zero sequence: in at the LV neutral, out of the dots to the fault; into the dots of the delta, where it only goes round.
    const trap = page.panel('zs-trap', 0).svg, ends = endsOf(dyn, trap), arrows = name => marked(trap, name).map(t => ['x1', 'y1', 'x2', 'y2'].map(k => Number(attribute(t, k))));
    assert.strictEqual(arrows('i-hv').length, 3); assert.strictEqual(arrows('i-lv').length, 3); assert(arrows('i-n')[0][3] < arrows('i-n')[0][1], 'up the neutral');
    {
        const used = new Set();
        for (const [name, high] of [['i-hv', true], ['i-lv', false]]) for (const [x1, y1, x2, y2] of arrows(name)) {
            const off = p => Math.hypot(p.x - (x1 + x2) / 2, p.y - (y1 + y2) / 2), coil = [...ends.keys()].filter(p => p.y < 160 === high).sort((a, b) => off(a) - off(b))[0];
            const [[, d], [, o]] = ends.get(coil), along = ((o.x - d.x) * (x2 - x1) + (o.y - d.y) * (y2 - y1)) / (Math.hypot(o.x - d.x, o.y - d.y) * Math.hypot(x2 - x1, y2 - y1));
            assert(off(coil) < 22 && !used.has(coil), 'one arrow beside each coil'); used.add(coil);
            close(along, high ? 1 : -1, 1e-9, high ? 'HV into the dot' : 'LV out of the dot');
        }
    }
    {
        const nets = netlist(dyn), flow = {}; // one unit through every coil: into the dot on the high side, out of the dot on the low side
        for (const [p, order] of ends) order.forEach(([k], i) => { const n = nets.of(p)[k]; flow[n] = (flow[n] || 0) + ((i === 0) === p.y < 160 ? -1 : 1); });
        for (const p of dyn.parts) if (p.key === 'port') close(flow[Object.values(nets.of(p))[0]], /[ABC]/.test(p.label) ? 0 : 1, 0, `zero sequence at ${p.label}`);
        close(flow[Object.values(nets.of(partOf(dyn, 'ground')))[0]], -3, 0, 'three times I0 from the neutral');
        assert(/The zero-sequence part of an LV ground fault/.test(caption(page.panel('zs-trap', 0))) && /the HV lines carry none of it/.test(caption(page.panel('zs-trap', 0))), 'only the zero-sequence part stays away'); checked++;
        // The whole fault: one per unit in LV phase a, so in the delta coil on the same leg and in no other. A line carries √3 coil currents at rating.
        const phaseA = Object.values(nets.of([...dyn.parts].find(q => q.label === 'a')))[0], low = [...ends.keys()].find(p => Object.values(nets.of(p)).includes(phaseA)), coil = [...ends.keys()].find(p => p.y < 160 && p.label === low.label), line = {};
        ends.get(coil).forEach(([k], i) => { line[nets.of(coil)[k]] = (i === 0 ? 1 : -1) / ROOT3; });
        const carries = Object.fromEntries([...dyn.parts].filter(p => /^[ABC]$/.test(p.label)).map(p => [p.label, line[Object.values(nets.of(p))[0]] || 0]));
        figures(plain(read(3)), /HV lines A and C each carry ([\d.]+) of the fault current/, carries.A); close(carries.C, -carries.A, 1e-12, 'out on A and back on C'); close(carries.B, 0, 0, 'nothing in line B');
        close(C.abs(C.add(C.at(1 / 3, 30), C.at(1 / 3, -30))), carries.A, 1e-12, 'the same from positive and negative sequence, each shifted by 30 degrees');
    }

    // Two banks with different shifts on one bus.
    const gap = page.panel('vg-parallel', 0).svg, pair = page.circuit(/Two banks/), angles = { 'bank 1': 0, 'bank 2': -30 };
    close(turn(angle(gap, 'v2'), angle(gap, 'v1')), -30, 0.2, 'mismatch'); close(arrowOf(gap, 'gap').length / arrowOf(gap, 'v1').length, 2 * Math.sin(15 * deg), 0.003, 'voltage left over'); figures(words(gap), /([\d.]+) pu/, 2 * Math.sin(15 * deg));
    const round = solve(pair, p => p.key === 'acsource' ? { v: C.at(1, angles[p.label]) } : p.key === 'inductor' ? { z: [0, Number(/j([\d.]+)/.exec(p.value)[1])] } : null);
    figures(words(page.panel('vg-parallel', 1).svg), /([\d.]+) × rated/, C.abs(round.get([...pair.parts].find(p => p.key === 'inductor')).i));

    // The one-line: breaker between two disconnects, then the CT, then the transformer.
    const sub = page.circuit(/substation one-line/i), nets = netlist(sub), chain = [...sub.parts].sort((a, b) => a.y - b.y);
    assert.deepStrictEqual(chain.map(p => p.key), ['busbar', 'disconnect', 'breaker', 'disconnect', 'ct', 'xfmr_2w', 'busbar']);
    chain.forEach((p, i) => { if (i) assert(Object.values(nets.of(p)).some(n => Object.values(nets.of(chain[i - 1])).includes(n)), `${p.key} is not joined to ${chain[i - 1].key}`); });
    assert.strictEqual(nets.of(chain[5]).hv, Object.entries(CM.draw('ct', chain[4]).pins).filter(([, q]) => q.y > chain[4].y + 10).map(([k]) => nets.of(chain[4])[k])[0], 'the HV winding faces the CT'); checked++;
    // The bus is live, so both disconnects are closed: each blade runs from contact to contact.
    const live = page.panel('tx-diagram', 0).svg, blades = marked(live, 'closed').map(b => ['x1', 'y1', 'x2', 'y2'].map(k => Number(attribute(b, k))).join()); assert.deepStrictEqual(blades, ['0,-12,0,12', '0,-12,0,12']); assert(!/x2="14" y2="8"/.test(live), 'an open disconnect on a live line'); checked++;

    // Worked example: 0.05 + 0.40 pu, and what is left out when the source is ignored.
    const loop = page.circuit(/Per-unit circuit/), amps = C.abs(solve(loop, p => ({ acsource: { v: [1, 0] }, inductor: { z: [0, p.value ? Number(/j([\d.]+)/.exec(p.value)[1]) : 0] } })[p.key]).values().next().value.i), base = 1e5 / (ROOT3 * 12.47);
    close(amps, 1 / (100 / 2000 + 0.08 * 100 / 20), 1e-9, 'fault in per unit'); figures(words(page.panel('fd-panels', 0).svg), /fault ([\d.]+) pu.*?([\d.]+) kA/, amps, amps * base / 1000);
    const stack = page.panel('fd-panels', 1).svg; close(width(stack, 'trafo') / width(stack, 'src'), 8, 0.01, 'transformer against source'); figures(words(stack), /source ([\d.]+).*?T1 ([\d.]+)/, 0.05, 0.4);
    const both = page.panel('fd-panels', 2).svg; close(width(both, 'bus') / width(both, 'fault'), 0.45 / 0.40, 0.003, 'source ignored'); figures(words(both), /([\d.]+) kA.*?([\d.]+) kA/, base / 0.45 / 1000, base / 0.4 / 1000);

    // Offset current, against a step-by-step solution of v = R·i + L·di/dt with X/R = 20, closed at a voltage zero.
    const off = page.panel('fd-asym', 0).svg, [flat] = mark(off, 'zero', 'y1'), [top] = mark(off, 'crest', 'y1'), wave = pointsOf(off, 'i'), phi = Math.atan(20), R = Math.cos(phi), X = Math.sin(phi), span = wave[wave.length - 1][0] - wave[0][0], cycles = Number(/(\d+) cycles/.exec(words(off))[1]), M = 120000;
    let i = 0, worst = 0, crest = 0; const solved = [0];
    for (let n = 0; n < M; n++) { const dw = 2 * Math.PI * cycles / M, v = Math.SQRT2 * Math.sin((n + 0.5) * dw), k1 = (v - R * i) / X, k2 = (v - R * (i + k1 * dw / 2)) / X; i += k2 * dw; solved.push(i); crest = Math.max(crest, i); }
    const perUnit = (flat - top) / Math.SQRT2; for (const [x, y] of wave) worst = Math.max(worst, Math.abs((flat - y) / perUnit - solved[Math.round((x - wave[0][0]) / span * M)]));
    assert(worst < 0.02, `offset current is ${worst} away from the circuit equation`); checked++; figures(words(off), /first crest ([\d.]+)×/, crest);

    // Ageing: each bar against the rule, and the rule against the equation in C57.91-2011.
    const life = page.draws('tx-life'), faa = dT => Math.exp(15000 / 383 - 15000 / (383 + dT)), hours = dT => mark(life, `age${dT}`, 'height')[0] / mark(life, 'age0', 'height')[0];
    for (const dT of [7, 14, 21]) { close(hours(dT), 2 ** (dT / 7), 0.01, `life used at +${dT}`); close(hours(dT) / faa(dT), 1, 0.06, `rule against the equation at +${dT}`); }
    clearOfSymbols(page, 3);
}

// ---------- 27-04: faults ----------
/* Solved in phase quantities, with no sequence network formula: V = E − Z·I with the fault's own conditions. */
function faults(x1, x2, x0, r) {
    const A = [-0.5, ROOT3 / 2], A2 = [-0.5, -ROOT3 / 2], R = [r, 0], third = v => [v[0] / 3, v[1] / 3];
    const j = x => [0, x], sum = (...v) => v.reduce(C.add);
    const self = third(sum(j(x0), j(x1), j(x2)));
    // Current in phase c alone has I1 = a²/3 and I2 = a/3, so its drop in phase b is (Z0 + a·Z1 + a²·Z2)/3.
    const Zbc = third(sum(j(x0), C.mul(A, j(x1)), C.mul(A2, j(x2)))), Zcb = third(sum(j(x0), C.mul(A2, j(x1)), C.mul(A, j(x2))));
    const Ea = [1, 0], Eb = A2, Ec = A;
    const slg = C.abs(C.div(Ea, C.add(self, R)));
    const balanced = C.abs(C.div(Ea, C.add(j(x1), R)));
    // Line to line: Ic = −Ib and Vb − Vc = R·Ib.
    const ll = C.abs(C.div(C.sub(Eb, Ec), C.add(C.sub(C.add(self, self), C.add(Zbc, Zcb)), R)));
    // Double line to ground: Vb = Vc = R·(Ib + Ic).
    const m11 = C.add(self, R), m12 = C.add(Zbc, R), m21 = C.add(Zcb, R), m22 = m11;
    const det = C.sub(C.mul(m11, m22), C.mul(m12, m21));
    const Ib = C.div(C.sub(C.mul(Eb, m22), C.mul(m12, Ec)), det), Ic = C.div(C.sub(C.mul(m11, Ec), C.mul(m21, Eb)), det);
    return { '3p': balanced, slg, ll, dlg: Math.max(C.abs(Ib), C.abs(Ic)), dlgg: C.abs(C.add(Ib, Ic)) };
}
{
    const html = read(4), t = plain(html), page = open(4);
    const bolted = faults(0.25, 0.25, 0.15, 0);
    close(bolted['3p'], 4, 1e-9, 'solver: three-phase'); close(bolted.slg, 3 / 0.65, 1e-9, 'solver: line to ground');
    close(bolted.ll, ROOT3 / 0.5, 1e-9, 'solver: line to line'); close(bolted.dlg, 4.41, 0.005, 'solver: double line, phase'); close(bolted.dlgg, 5.45, 0.005, 'solver: double line, ground');
    close(faults(0.25, 0.25, 0.15, 0.25)['3p'], 2.83, 0.005, 'resistance adds at right angles');

    for (const [z1, z2, z0, zf] of [[0.25, 0.25, 0.15, 0], [0.25, 0.25, 0.15, 0.25], [0.25, 0.5, 0.2, 0], [0.1, 0.3, 1.5, 0.4], [0.02, 0.02, 0.01, 1], [1, 1, 2, 0.05], [0.5, 0.2, 0.7, 0], [0.5, 0.2, 0.7, 0.3], [0.2, 0.2, 0.2, 0.1]]) {
        set(page, { 'sc-z1': z1, 'sc-z2': z2, 'sc-z0': z0, 'sc-zf': zf, 'sc-base': 418 });
        const want = faults(z1, z2, z0, zf), label = JSON.stringify([z1, z2, z0, zf]);
        for (const k of Object.keys(want)) {
            const shown = text(page, 'sc-' + k);
            close(number(shown), want[k], 0.0051, `${k} at ${label}`);
            close(number(/\((.*)\)/.exec(shown)[1]), want[k] * 418, 0.51, `${k} amps at ${label}`);
        }
        // The note must tell the truth about the two faults it compares, with or without resistance.
        const note = text(page, 'sc-note'), gapPu = want.slg - want['3p'];
        const says = /larger than the three-phase/.test(note) ? 1 : /smaller than the three-phase/.test(note) ? -1 : /equal to the three-phase/.test(note) ? 0 : NaN;
        assert.strictEqual(says, Math.abs(gapPu) < 1e-9 ? 0 : Math.sign(gapPu), `${label}: "${note}" but SLG − 3Φ = ${gapPu}`);
        assert.strictEqual(Math.sign(Math.round((2 * z1 - z2 - z0) * 1e9)), says, `Z0 against 2·Z1 − Z2 at ${label}`);
        checked++;
    }
    set(page, { 'sc-z1': 0.25, 'sc-z2': 0.25, 'sc-z0': 0.15, 'sc-zf': 0 });
    figures(t, /I1 = 1\/\(0\.25 \+ 0\.25 ∥ 0\.15\) = ([\d.]+) pu\. The phase current is ([\d.]+) pu, or ([\d,]+) A, and the ground current is ([\d.]+) pu, or ([\d,]+) A/,
        1 / (0.25 + 0.25 * 0.15 / 0.40), bolted.dlg, bolted.dlg * 418, bolted.dlgg, bolted.dlgg * 418);
    figures(t, /= 3\/0\.65 = ([\d.]+) pu → ([\d,]+) A/, 3 / 0.65, 3 / 0.65 * 418);
    assert((t.match(/Z0 < 2Z1 - Z2/g) || []).length >= 2, 'the general condition belongs in the text and in the answer');
    assert(/Z0 \+ 3Zf/.test(t) && /Z2 \|\| \(Z0 \+ 3Zf\)/.test(html), 'ground impedance goes, times three, in the zero-sequence branch');
    // X″d of 0.125 to 0.2 pu gives the 5 to 8 times that the text quotes.
    figures(t, /1\/X″d, or (\d)–(\d) times rated current for a reactance of 0\.125–0\.2 pu/, 1 / 0.2, 1 / 0.125);
    assert(/1\.2–1\.5 times/.test(t) && /osti\.gov\/servlets\/purl\/3011876/.test(html), 'inverter current limit and its source');
    onPhone(page, 'sc-canvas', { 'sc-z1': [0.02, 0.25, 1], 'sc-z2': [0.02, 0.25, 1], 'sc-z0': [0.01, 0.15, 2], 'sc-zf': [0, 0.3, 1] });
    figures(t, /about (\d+) Ω on reinforced concrete/, 95);
    close(12500 / ROOT3 / 95, 75, 2, '95 ohm matches about 75 A at 12.5 kV');
    gone(html, [/z1 \+ zf\b/, /the ground fault beats the three-phase/, /can be tens of ohms/, /1\.1&ndash;1\.2/, /fmt\(pu \* base, 0\)/], '27-04');
    gone(t, [/When Z0 < Z1, which happens/], '27-04');
}

// The drawings of 27-04.
{
    const page = open(4), words = svg => labels(svg).map(l => l.s).join(' | '), angle = (svg, name) => arrowOf(svg, name).angle;

    // A line-to-ground fault as three balanced sets: tip to tail they make 3 in phase a and nothing in b and c.
    const steps = page.steps('fs-sum'), order = { 1: { a: 0, b: -120, c: 120 }, 2: { a: 0, b: 120, c: -120 }, 0: { a: 0, b: 0, c: 0 } };
    assert.strictEqual(steps.length, 4);
    [1, 2, 0].forEach((set, n) => { for (const svg of steps.slice(n + 1).map(s => s.svg)) for (const p of 'abc') {
        const arrow = arrowOf(svg, p + set), unit = arrowOf(svg, 'a1').length; close(arrow.length / unit, 1, 0.002, `sequence ${set}, phase ${p}: length`); close(turn(arrow.angle, angle(svg, 'a1')), turn(order[set][p], 0), 0.2, `sequence ${set}, phase ${p}: angle`);
        if (set !== 1) { const last = arrowOf(svg, p + (set === 2 ? 1 : 2)); close(Math.hypot(arrow.x1 - last.x2, arrow.y1 - last.y2), 0, 0.02, 'tip to tail'); }
    } });
    const whole = steps[3].svg, unit = arrowOf(whole, 'a1').length; for (const p of 'abc') { const s = arrowOf(whole, p + 1), e = arrowOf(whole, p + 0); close(Math.hypot(e.x2 - s.x1, e.y2 - s.y1) / unit, p === 'a' ? 3 : 0, 0.005, `phase ${p} of the sum`); }
    close(arrowOf(steps[0].svg, 'Ia').length / unit, 3, 0.005, 'the fault current that is taken apart');
    ['1', '2', '0'].forEach((set, i) => { const svg = page.panel('seq-sets', i).svg, at = p => angle(svg, p); for (const p of 'bc') close(turn(at(p), at('a')), turn(order[set][p], 0), 0.2, `set ${set}: phase ${p}`); });

    // Residual connection: three CT secondaries meet at the 51N element, whose other end is grounded.
    const residual = page.circuit(/residual/i), nets = netlist(residual), relay = nets.of(partOf(residual, 'relay_device')), cts = [...residual.parts].filter(p => p.key === 'ct');
    assert.strictEqual(cts.length, 3); cts.forEach(c => assert.strictEqual(nets.of(c).secondary, relay.input, 'every CT secondary reaches the relay')); assert.strictEqual(relay.trip, Object.values(nets.of(partOf(residual, 'ground')))[0], 'the relay returns to ground');
    const lines = [...residual.parts].filter(p => p.key === 'port' && p.y < 40).map(p => Object.values(nets.of(p))[0]); assert.strictEqual(new Set([...lines, relay.input]).size, 4, 'three separate phases, none joined to the secondaries'); lines.forEach(l => assert(cts.some(c => Object.entries(nets.of(c)).some(([k, n]) => k !== 'secondary' && n === l)))); checked++;

    // Each fault type: what is joined on the phases, and the network, solved and compared with the solution in phase quantities.
    const joined = { '3p': n => new Set(n.zf.map(z => z.find(x => !n.phase.includes(x)))).size === 1 && n.zf.length === 3 && n.phase.every(p => n.zf.some(z => z.includes(p))), slg: n => n.zf.length === 1 && n.zf[0].includes(n.phase[0]) && n.zf[0].includes(n.earth) && new Set(n.phase).size === 3,
        ll: n => n.zf.length === 1 && n.zf[0].includes(n.phase[1]) && n.zf[0].includes(n.phase[2]) && n.phase[1] !== n.phase[2] && !n.earth, dlg: n => n.phase[1] === n.phase[2] && n.phase[0] !== n.phase[1] && n.zf.length === 1 && n.zf[0].includes(n.phase[1]) && n.zf[0].includes(n.earth) };
    for (const type of ['3p', 'slg', 'll', 'dlg']) {
        set(page, { 'seq-type': type });
        const [where, net] = [0, 1].map(i => page.panel('seq-diagram', i)), shown = [...page.circuits()].slice(), spec = shown.find(c => c.title === attribute(net.svg.match(/<svg[^>]*>/)[0], 'aria-label')), real = shown.find(c => c.title === attribute(where.svg.match(/<svg[^>]*>/)[0], 'aria-label'));
        const list = netlist(real), at = p => Object.values(list.of(p)), ports = name => at([...real.parts].find(p => p.key === 'port' && p.label === name))[0], earth = [...real.parts].find(p => p.key === 'ground');
        assert(joined[type]({ phase: ['a', 'b', 'c'].map(ports), zf: [...real.parts].filter(p => p.key === 'resistor').map(at), earth: earth && at(earth)[0] }), `${type}: the fault is joined to the wrong conductors`); checked++;
        const run = (z1, z2, z0, zf) => { const r = solve(spec, p => ({ E: { v: [1, 0] }, Z1: { z: [0, z1] }, Z2: { z: [0, z2] }, Z0: { z: [0, z0] }, Zf: { z: [zf + 1e-9, 0] }, '3Zf': { z: [3 * zf + 1e-9, 0] } })[p.label]), i = name => { const p = [...spec.parts].find(q => q.label === name); return p ? C.abs(r.get(p).i) : 0; }, v = name => r.get([...spec.parts].find(q => q.label === name)).i; return { i, v }; };
        for (const z of [[0.25, 0.25, 0.15, 0], [0.25, 0.5, 0.2, 0.1], [0.1, 0.3, 1.5, 0.4]]) {
            const want = faults(...z), s = run(...z);
            if (type === '3p') close(s.i('Z1'), want['3p'], 1e-6, `3p network at ${z}`); if (type === 'slg') close(3 * s.i('Z0'), want.slg, 1e-6, `slg network at ${z}`); if (type === 'll') close(ROOT3 * s.i('Z2'), want.ll, 1e-6, `ll network at ${z}`);
            if (type === 'dlg') { close(3 * s.i('Z0'), want.dlgg, 1e-6, `dlg ground current at ${z}`); close(C.abs(C.sub(C.sub([0, 0], s.v('Z1')), [0, 0])), s.i('Z1'), 1e-9, 'I1'); }
        }
        // The numbers printed on the network are those of the worked example.
        const s = run(0.25, 0.25, 0.15, 0), want = faults(0.25, 0.25, 0.15, 0), seen = words(net.svg);
        [...spec.parts].forEach(p => { const x = { Z1: 0.25, Z2: 0.25, Z0: 0.15 }[p.label]; if (x) figures(p.value, /j([\d.]+)/, x); });
        if (type === '3p') figures(seen, /I₁ = ([\d.]+).*?each phase ([\d.]+) pu/, s.i('Z1'), want['3p']); if (type === 'slg') figures(seen, /I₁ = I₂ = I₀ = ([\d.]+).*?phase a ([\d.]+) pu/, s.i('Z1'), want.slg);
        if (type === 'll') figures(seen, /I₁ = −I₂ = ([\d.]+).*?b and c ([\d.]+) pu/, s.i('Z1'), want.ll); if (type === 'dlg') figures(seen, /I₁ ([\d.]+).*?I₂ −([\d.]+).*?I₀ −([\d.]+)/, s.i('Z1'), s.i('Z2'), s.i('Z0'));
        const why = { ll: /Phase a carries nothing, so I₂ cancels I₁ there\./, dlg: /Phase a carries nothing, so the three add to zero\./ }[type]; if (why) assert(why.test(caption(net)), `${type}: the caption gives the reason for the signs`); else assert(!/Phase a carries nothing/.test(caption(net)));
        // The three printed currents, with their signs, must make the phase currents of that fault.
        const n = v => Number(String(v).replace('−', '-')), printed = { '3p': () => [n(/I₁ = ([\d.]+)/.exec(seen)[1]), 0, 0], slg: () => Array(3).fill(n(/I₀ = ([\d.]+)/.exec(seen)[1])), ll: () => { const m = /I₁ = (−?)I₂ = ([\d.]+)/.exec(seen); return [n(m[2]), n(m[1] + m[2]), 0]; }, dlg: () => ['I₁', 'I₂', 'I₀'].map(k => n(new RegExp(k + ' (−?[\\d.]+)').exec(seen)[1])) }[type]();
        const [i1, i2, i0] = printed, phase = [0, -120, 120].map(back => [C.at(i1, back), C.at(i2, -back), [i0, 0]].reduce(C.add)), [a, b, c] = phase.map(C.abs), ground = C.abs(phase.reduce(C.add));
        const expected = { '3p': [want['3p'], want['3p'], want['3p'], 0], slg: [want.slg, 0, 0, want.slg], ll: [0, want.ll, want.ll, 0], dlg: [0, want.dlg, want.dlg, want.dlgg] }[type];
        [a, b, c, ground].forEach((v, k) => close(v, expected[k], 0.005, `${type}: ${['Ia', 'Ib', 'Ic', 'into the ground'][k]} from the printed sequence currents`));
    }

    // Line to ground against three-phase, and the worked example in amps.
    const chart = page.panel('slg-ratio', 0).svg, [zx, zy] = mark(chart, 'zero', 'x1', 'y1'), [one] = mark(chart, 'one', 'y1'), [hx, hy] = mark(chart, 'here', 'cx', 'cy'), [ex, ey] = mark(chart, 'equal', 'cx', 'cy'), kx = (ex - zx) / 0.25;
    close(ey, one, 0.01, 'equal where Z0 = Z1'); close((hx - zx) / kx, 0.15, 0.001, 'the bus of the worked example'); close((zy - hy) / (zy - one), (3 / 0.65) / 4, 0.003, 'line to ground over three-phase');
    for (const [x, y] of pointsOf(chart, 'ratio')) { const z0 = (x - zx) / kx, want = faults(0.25, 0.25, z0, 0); assert(Math.abs((zy - y) / (zy - one) - want.slg / want['3p']) < 0.004, `ratio at Z0 = ${z0}`); } checked++;
    const bars = page.draws('we-bars'), amps = faults(0.25, 0.25, 0.15, 0), long = name => mark(bars, name, 'width')[0];
    for (const [name, pu] of [['slg', amps.slg], ['dlg', amps.dlg], ['dlgg', amps.dlgg]]) close(long(name) / long('3p'), pu / 4, 0.004, `bar ${name}`);
    figures(words(bars), /three-phase: ([\d,]+) A.*?line to ground: ([\d,]+) A.*?double line, phase: ([\d,]+) A.*?double line, ground: ([\d,]+) A/, 4 * 418, amps.slg * 418, amps.dlg * 418, amps.dlgg * 418);

    // Machine against inverter, on one scale.
    const gap = page.panel('fn-panels', 2).svg, [z0] = mark(gap, 'zero', 'x1'), span = name => { const [x, w] = mark(gap, name, 'x', 'width'); return [x - z0, x - z0 + w]; }, m = span('machine'), v = span('inverter'), scale = m[0] / (1 / 0.2);
    close(m[1] / scale, 1 / 0.125, 0.02, 'machine, upper end'); close(v[0] / scale, 1.2, 0.02, 'inverter, lower end'); close(v[1] / scale, 1.5, 0.02, 'inverter, upper end');
    clearOfSymbols(page, 4);
}

// ---------- 27-05: power flow and voltage ----------
{
    const html = read(5), t = plain(html), page = open(5);
    assert(/0\.95–1\.05 pu before a contingency and 0\.90–1\.05 pu after one/.test(t), 'ERCOT limits');
    assert(/NERC TPL-001 ?, does not set the numbers/.test(t) && /AEP plans its ERCOT system to 0\.92 pu/.test(t));
    assert(/more than 8%/.test(t) && /ercot\.com\/files\/docs\/2026\/11\/30\/December-1-2026-Planning-Guide\.pdf/.test(html) && /TPL-001-5\.1\.pdf/.test(html));
    gone(html, [/under NERC TPL-001/, /floor in NERC/, /TPL-001 post-contingency/, /mandatory engineering/, /P <= 8/, /pMax = 8/, /far more margin than this/], '27-05');

    // Nose by a separate route: the power-angle equation with the load's power factor gives V = cos δ − tan φ · sin δ.
    const nose = (X, pf) => {
        const tan = Math.tan(Math.acos(pf)), P = d => (Math.cos(d) - tan * Math.sin(d)) * Math.sin(d) / X;
        let lo = 0, hi = Math.PI / 2;
        for (let i = 0; i < 200; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (P(a) < P(b)) lo = a; else hi = b; }
        return P(lo);
    };
    const volts = (P, X, pf) => {       // upper branch, by bisection on the angle below the nose
        const tan = Math.tan(Math.acos(pf)), V = d => Math.cos(d) - tan * Math.sin(d), top = (Math.PI / 2 - Math.acos(pf)) / 2;
        let lo = 0, hi = top;
        for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (V(m) * Math.sin(m) / X < P) lo = m; else hi = m; }
        return V(lo);
    };
    close(nose(0.25, 0.95), 1.448, 0.0005, 'solver: default nose'); close(nose(0.05, 1), 10, 1e-9, 'solver: shortest line');

    const opened = { v: text(page, 'pv-v'), status: text(page, 'pv-status') };
    assert.notStrictEqual(opened.v, 'no solution', 'the calculator must open on a load the line can carry');
    assert.strictEqual(opened.status, 'stable');

    const seen = new Set();
    for (const X of [0.05, 0.1, 0.11, 0.25, 0.4, 0.8]) for (const pf of [0.8, 0.85, 0.95, 1]) for (const load of [0, 0.1, 0.45, 0.5, 0.75, 1, 1.4, 1.45, 2, 3, 4, 4.9, 5]) {
        set(page, { 'pv-x': X, 'pv-pf': pf, 'pv-load': load });
        const top = nose(X, pf), where = `X ${X}, pf ${pf}, load ${load}`, status = text(page, 'pv-status'), note = text(page, 'pv-note');
        close(number(text(page, 'pv-pmax')), top, 0.0051, `nose at ${where}`);
        seen.add(status);
        if (Math.abs(load - top) < 1e-6) continue;          // exactly on the tip
        if (load > top) { assert.strictEqual(status, 'VOLTAGE COLLAPSE', where); continue; }
        const v = volts(load, X, pf);
        close(number(text(page, 'pv-v')), v, 0.00051, `voltage at ${where}`);
        const want = load * 1.05 >= top ? 'at the nose' : v < 0.90 ? 'voltage below limit' : v < 0.95 ? 'low for normal operation' : 'stable';
        assert.strictEqual(status, want, `${where}: ${v.toFixed(3)} pu`);
        if (want === 'voltage below limit') assert(/below 0\.90 pu/.test(note), note);
        assert.doesNotMatch(note, /0\.92 pu|TPL/);
    }
    assert.strictEqual(seen.size, 5, `every message should be reachable, saw ${[...seen].join(', ')}`);
    assert(/Y\(0\.95\)/.test(html) && /Y\(0\.90\)/.test(html), 'both limits should be drawn');

    // The two lines drawn and the axis must hold every nose the sliders can reach.
    const axis = new Function(`${/function axisFor\(X\) \{[\s\S]*?\n {4}\}/.exec(html)[0]}; return axisFor;`)();
    for (let X = 0.05; X < 0.805; X += 0.01) {
        const a = axis(X);
        assert(a.max >= 1.2 / (2 * X) - 1e-9, `axis ${a.max} is too short for X = ${X.toFixed(2)}`);
        assert.strictEqual(a.max / a.divisions % 0.5, 0, 'round tick labels'); checked++;
    }
    figures(t, /= 5 × 0\.342 = ([\d.]+) pu/, 5 * Math.sin(20 * deg));

    // Power-angle messages: 90 degrees is the limit itself, and the model has no line charging.
    set(page, { 'pa-v1': 1, 'pa-v2': 0.98, 'pa-x': 0.2, 'pa-d': 90 });
    assert.match(text(page, 'pa-note'), /^At 90° .* limit/); assert.doesNotMatch(text(page, 'pa-note'), /past/);
    set(page, { 'pa-v1': 0.9, 'pa-v2': 1.1, 'pa-x': 0.2, 'pa-d': 10 });
    assert(0.9 < 1.1 * Math.cos(10 * deg) && number(text(page, 'pa-q')) < 0, 'sending-end Q should be negative here');
    assert.match(text(page, 'pa-note'), /cos δ is larger than V₁/); checked += 3;
    gone(html, [/lightly loaded line generating/, /At and beyond 90/], '27-05');
    onPhone(page, 'pa-canvas', { 'pa-v1': [0.85, 1.1], 'pa-v2': [0.85, 1.1], 'pa-x': [0.02, 0.2, 0.8], 'pa-d': [0, 20, 45, 70, 85, 90] });
    onPhone(page, 'pv-canvas', { 'pv-x': [0.05, 0.1, 0.11, 0.24, 0.25, 0.8], 'pv-pf': [0.8, 0.95, 1], 'pv-load': [0, 0.45, 1, 1.4, 1.9, 2.4, 4, 5] });
}

// The drawings of 27-05.
{
    const page = open(5), html = read(5), words = svg => labels(svg).map(l => l.s).join(' | ');
    const j = x => [0, x], conj = z => [z[0], -z[1]];

    // The circuit: X joins the two buses, and the capacitor and the load both hang from bus 2 to ground.
    const two = page.circuit(/two-bus/i), nets = netlist(two), at = (key, label) => Object.values(nets.of(partOf(two, key, label))), [near, far] = at('inductor'), earths = [...two.parts].filter(p => p.key === 'ground').map(p => Object.values(nets.of(p))[0]);
    assert(near !== far && at('generator').includes(near) && !at('generator').includes(far), 'X separates the generator from bus 2');
    for (const key of ['capacitor', 'motor']) assert(at(key).includes(far) && at(key).some(n => earths.includes(n)), `${key}: from bus 2 to ground`); checked += 2;

    // What angle does and what magnitude does, from V1, V2 and X in complex numbers.
    for (const [i, v1, v2] of [[0, C.at(1, 20), [1, 0]], [1, [1, 0], [0.9, 0]]]) {
        const { svg } = page.panel('pq-arrows', i), I = C.div(C.sub(v1, v2), j(0.2)), S = C.mul(v1, conj(I)), [one] = [arrowOf(svg, 'V1').length], amp = arrowOf(svg, 'I');
        close(arrowOf(svg, 'V2').length / one, C.abs(v2), 0.002, 'V2 against V1'); close(turn(arrowOf(svg, 'V1').angle, arrowOf(svg, 'V2').angle), i ? 0 : 20, 0.1, 'angle between the voltages');
        close(turn(amp.angle, Math.atan2(I[1], I[0]) / deg), 0, 0.2, 'angle of the current'); close(amp.length / one, C.abs(I) * 45 / 150, 0.003, 'size of the current');
        const drop = arrowOf(svg, 'drop'), v = C.sub(v1, v2); close(drop.length / one, C.abs(v), 0.003, 'the drop across X'); close(turn(drop.angle, Math.atan2(v[1], v[0]) / deg), 0, 0.5, 'direction of the drop');
        close(arrowOf(svg, 'Q').length / 60, S[1], 0.01, 'Q arrow'); if (!i) close(arrowOf(svg, 'P').length / 60, S[0], 0.01, 'P arrow'); else assert(!/data-mark="P"/.test(svg) && Math.abs(S[0]) < 1e-9);
        figures(words(svg), /P ([\d.]+) pu.*?Q sent ([\d.]+) pu/, S[0], S[1]);
        // What reaches the far end, and what X keeps.
        const there = C.mul(v2, conj(I)), kept = 0.2 * C.abs(I) ** 2; close(S[1] - there[1], kept, 1e-9, 'X uses the rest');
        if (i) { figures(words(svg), /([\d.]+) arrives/, there[1]); figures(caption(page.panel('pq-arrows', i)), /([\d.]+) pu of Q is sent and ([\d.]+) arrives/, S[1], there[1]); } else { assert(there[1] < 0 && kept > S[1], 'nothing arrives'); says(svg, /^all used in X$/, 'Q that goes nowhere'); }
    }

    // Three power-angle curves: where the planned range lies, half the reactance, more voltage.
    const curve = (i, name, pmax) => { const { svg } = page.panel('pa-ways', i), [x0, y0, x1] = mark(svg, 'axis', 'x1', 'y1', 'x2'), k = (x1 - x0) / 180, pts = pointsOf(svg, name), top = Math.max(...pts.map(p => y0 - p[1])); for (const [x, y] of pts) assert(Math.abs((y0 - y) / top - Math.sin((x - x0) / k * deg)) < 0.01, `${name} is not a sine`); checked++; return { svg, top, deg: x => (x - x0) / k, pmax }; };
    const plan = curve(0, 'curve'), [gx, gw] = mark(plan.svg, 'planned', 'x', 'width'), [wx, ww] = mark(plan.svg, 'edge', 'x', 'width'); close(plan.deg(gx), 0, 0.1, 'planned range'); close(plan.deg(gx + gw), 35, 0.1, 'planned range'); close(plan.deg(wx), 35, 0.1, 'edge'); close(plan.deg(wx + ww), 45, 0.1, 'edge'); close(plan.deg(mark(plan.svg, 'limit', 'x1')[0]), 90, 0.1, 'limit');
    figures(caption(page.panel('pa-ways', 0)), /At 45° .*? (\d+)% of its limit/, 100 * Math.sin(45 * deg)); close(100 * (1 - Math.sin(45 * deg)), 30, 1, 'a margin of about 30%');
    for (const said of [caption(page.panel('pa-ways', 0)), plain(read(2).replace(/<script>|<\/script>/g, ' '))]) assert(/30–35° across the line, or about 45° counting the systems at both ends/.test(said), 'the same criterion as in lesson 2'); assert(/30% margin/.test(caption(page.panel('pa-ways', 0)))); checked += 2;
    says(plan.svg, /^35°$/, 'end of the first band'); says(plan.svg, /^45°$/, 'end of the second band'); gone(html, [/30&ndash;45/, /30–45/], '27-05');
    close(curve(1, 'after').top / curve(1, 'before').top, 2, 0.01, 'half the reactance'); close(curve(2, 'after').top / curve(2, 'before').top, 1.1, 0.01, 'ten percent more voltage');

    // Equal areas, against the swing equation integrated in small steps of time.
    const steps = page.steps('eq-area'), frame = svg => { const [x0, y0, x1] = mark(svg, 'axis', 'x1', 'y1', 'x2'), peak = Math.max(...pointsOf(svg, 'curve').map(p => y0 - p[1])); return { at: x => (x - x0) / ((x1 - x0) / 180), p: y => (y0 - y) / peak }; };
    const swing = (start, hold) => { let d = start * deg, w = 0, t = 0, top = d; const pm = Math.sin(d), h = 1e-4; while (t < 60) { w += h * (pm - (t < hold ? 0 : Math.sin(d))); d += h * w; t += h; if (d > top) top = d; if (w < 0 || d > 2 * Math.PI) break; } return { top: top / deg, lost: d > 2 * Math.PI }; };
    const hold = Math.sqrt(2 * 30 * deg / 0.5), rides = swing(30, hold), falls = swing(80, hold), x = (svg, name) => frame(svg).at(mark(svg, name, 'cx')[0]);
    assert.strictEqual(steps.length, 4); assert(!rides.lost && falls.lost, 'the machine rides through from 30 degrees and not from 80');
    close(x(steps[2].svg, 'start'), 30, 0.2, 'start'); close(x(steps[2].svg, 'stop'), rides.top, 0.4, 'where the rotor stops'); close(x(steps[3].svg, 'start'), 80, 0.2, 'start of the second case');
    const area = (svg, name) => { const f = frame(svg), p = pointsOf(svg, name).map(q => [f.at(q[0]) * deg, f.p(q[1])]); return Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2); };
    close(area(steps[2].svg, 'slow'), area(steps[2].svg, 'fast'), 0.003, 'equal areas'); close(area(steps[2].svg, 'fast'), 0.5 * 30 * deg, 0.003, 'area while the fault lasts');
    const edge = pointsOf(steps[3].svg, 'fast').map(p => frame(steps[3].svg).at(p[0])), pm = Math.sin(80 * deg); close(Math.max(...edge), 80 + pm * hold * hold / 2 / deg, 0.3, 'how far the rotor gets in the same time from 80 degrees'); close(frame(steps[3].svg).at(mark(steps[3].svg, 'point of no return', 'x1')[0]), 100, 0.2, 'beyond this the curve is below the turbine power');
    // 90 degrees is for steady running. The longest fault that this machine rides through takes it almost to 150.
    let lo = hold, hi = 3 * hold; for (let n = 0; n < 24; n++) { const m = (lo + hi) / 2; if (swing(30, m).lost) hi = m; else lo = m; }
    const turnsBack = frame(steps[2].svg).at(mark(steps[2].svg, 'point of no return', 'x1')[0]); close(swing(30, lo).top, turnsBack, 1.5, 'the last swing that comes back'); figures(caption(steps[2]), /short of (\d+)°/, turnsBack); says(steps[2].svg, /^150°$/, 'the angle it must not reach');
    assert(rides.top > 90 && /steady-state stability limit/.test(plain(html)) && /swing after a fault may pass 90°/.test(plain(html)) && /comes back unchanged/.test(plain(html)), 'a swing is not steady running'); checked++;
    figures(caption(steps[2]), /stops at (\d+)°/, rides.top); says(steps[2].svg, new RegExp(`^${Math.round(rides.top)}°$`), 'the angle where it stops'); figures(caption(steps[3]), /travels (\d+)° .*?Beyond (\d+)°/, pm * hold * hold / 2 / deg, 100);

    // Bus types: the words on each bus are those of the table, and each bus is joined to the network.
    const rows = [.../<tbody>([\s\S]*?)<\/tbody>/.exec(html)[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]).replace(/&delta;|δ/g, 'δ').trim()));
    assert.strictEqual(rows.length, 3); rows.forEach((row, i) => { const p = page.panel('bus-types', i), seen = words(p.svg); assert(seen.includes('known: ' + row[1]) && seen.includes('solved: ' + row[2]), `${row[0]}: ${seen}`); assert(caption(p).includes(row[3]), row[3]); checked++; });
    for (const spec of page.circuits().filter(c => /^(A generator|A load) on a bus/.test(c.title))) { const n = netlist(spec); assert(new Set([...spec.parts].flatMap(p => Object.values(n.of(p)))).size === 1, 'one bus, one net'); checked++; }

    // Newton-Raphson again, with the power equations in complex numbers and slopes by differences.
    const load = [0.45, 0.45 * Math.tan(Math.acos(0.95))], short = ([d, v]) => { const V = [v * Math.cos(d), v * Math.sin(d)], I = C.div(C.sub([1, 0], V), j(0.25)), S = C.mul(V, conj(I)); return [S[0] - load[0], S[1] - load[1]]; };
    const rounds = [[0, 1]]; for (let n = 0; n < 6; n++) { const u = rounds[n], f = short(u), h = 1e-7, a = short([u[0] + h, u[1]]).map((q, i) => (q - short([u[0] - h, u[1]])[i]) / (2 * h)), b = short([u[0], u[1] + h]).map((q, i) => (q - short([u[0], u[1] - h])[i]) / (2 * h)), D = a[0] * b[1] - b[0] * a[1]; rounds.push([u[0] - (f[0] * b[1] - b[0] * f[1]) / D, u[1] - (a[0] * f[1] - f[0] * a[1]) / D]); }
    const nr = page.steps('nr-steps'), last = nr[nr.length - 1].svg, [top] = mark(last, 'one', 'y1'), [low] = mark(last, 'billionth', 'y1'), size = u => Math.max(...short(u).map(Math.abs));
    nr.forEach((s, n) => { const [y] = mark(last, 'dot' + n, 'cy'), want = Math.log10(size(rounds[n])); close((top - y) / (low - top) * 9, want, 0.06, `mismatch after ${n} rounds`); figures(words(s.svg), /V₂ = ([\d.]+) pu, δ = −?([\d.]+)°/, rounds[n][1], Math.abs(rounds[n][0] / deg)); });
    close(number(text(page, 'pv-v')), rounds[6][1], 0.00051, 'the nose calculator finds the same voltage'); figures(words(last), /V₂ = ([\d.]+)/, rounds[6][1]); assert(size(rounds[nr.length - 1]) < 1e-6, 'the last step has converged');

    // Voltage along the line: each end and the middle from V2 = V1 - jX·I*, solved by repetition.
    const far2 = (V1, P, Q, X) => { let v = [V1, 0]; for (let n = 0; n < 400; n++) v = C.sub([V1, 0], C.mul(j(X), conj(C.div([P, Q], v)))); return v; }, along = (i, name) => { const { svg } = page.panel('rx-tools', i), [a] = mark(svg, 'v100', 'y1'), [b] = mark(svg, 'v090', 'y1'); return pointsOf(svg, name).map(p => [p[0], 1 - 0.1 * (p[1] - a) / (b - a)]); };
    const ends = (i, name, V1, P, Q, X) => { const p = along(i, name), v = C.abs(far2(V1, P, Q, X)); close(p[0][1], V1, 0.002, `tool ${i} ${name}: source end`); close(p[p.length - 1][1], v, 0.002, `tool ${i} ${name}: load end`); return v; };
    [[0, [1, 0.9, 0.3, 0.25], [1.05, 0.9, 0.3, 0.25]], [1, [1, 0.9, 0.3, 0.25], [1, 0.9, 0, 0.25]], [2, [1, 0.1, -0.2, 0.25], [1, 0.1, 0, 0.25]], [3, [1, 0.9, 0.3, 0.25], [1, 0.9, 0.3, 0.125]]].forEach(([i, b, a]) => figures(words(page.panel('rx-tools', i).svg), /load: ([\d.]+) → ([\d.]+)/, ends(i, 'before', ...b), ends(i, 'after', ...a)));
    const half = far2(1, 0.9, 0.3, 0.125), I = conj(C.div([0.9, 0.3], half)), reach = along(3, 'after'), mid = reach.filter(p => Math.abs(p[0] - (reach[0][0] + reach[reach.length - 1][0]) / 2) < 0.01); assert.strictEqual(mid.length, 2, 'the series capacitor sits in the middle of the line');
    close(mid[0][1], C.abs(C.sub([1, 0], C.mul(j(0.125), I))), 0.002, 'before the series capacitor'); close(mid[1][1], 1, 0.002, 'after it');

    // The tap changer waits first. Nothing is said about the taps after the first one.
    const taps = page.panel('rx-tools', 4), trace = pointsOf(taps.svg, 'volts'), wait = arrowOf(taps.svg, 'wait'), jumps = trace.slice(1).filter((p, i) => Math.abs(p[0] - trace[i][0]) < 0.01).map(p => p[0]);
    close(wait.x1, jumps[0], 0.01, 'the wait starts when the voltage drops'); close(wait.x2, jumps[1], 0.01, 'and ends at the first tap'); assert(/Transformer load tap changer \(LTC\): waits 30–120 s/.test(caption(taps)) && /one tap at a time until the voltage is back/.test(caption(taps)) && /Not to scale/.test(caption(taps)));
    gone(html, [/120 s per tap/], '27-05'); says(taps.svg, /^waits$/, 'what the arrow marks');
    // Support that fades when it is needed most: a capacitor is an admittance, a STATCOM a current.
    figures(plain(html), /falls with the square of the voltage \((\d+)% at 0\.90 pu\)/, 100 * 0.9 * 0.9); assert(/SVC at its limit/.test(plain(html)) && /STATCOM at its limit falls only in proportion to the voltage/.test(plain(html))); checked++;

    // Voltage limits, on one scale, against the numbers in the paragraph.
    const gauge = page.draws('v-limits'), [g95] = mark(gauge, 'v095', 'x1'), [g105] = mark(gauge, 'v105', 'x1'), volt = x => 0.95 + (x - g95) / (g105 - g95) * 0.1, bar = name => { const [x, w] = mark(gauge, name, 'x', 'width'); return [volt(x), volt(x + w)]; }, read5 = plain(html), limits = /0\.95–1\.05 pu before/.test(read5);
    assert(limits); close(bar('before')[0], 0.95, 5e-4, 'before: floor'); close(bar('before')[1], 1.05, 5e-4, 'before: ceiling'); close(bar('after')[0], 0.90, 5e-4, 'after: floor'); close(bar('after')[1], 1.05, 5e-4, 'after: ceiling'); close(volt(mark(gauge, 'aep', 'x1')[0]), 0.92, 5e-4, 'AEP floor'); const move = arrowOf(gauge, 'move'); close(move.length / (g105 - g95) * 0.1, 0.08, 5e-4, 'a move of 8%');
    clearOfSymbols(page, 5);
}

// ---------- Pictures that explain themselves ----------
/* A reader who opens a lesson cold: each symbol, short name and axis is named in
   the picture, or in the words beside it, where it first appears. */
{
    const pages = Object.fromEntries([0, 1, 3, 4, 5].map(n => [n, open(n)])), prose = n => plain(read(n)).replace(/&phi;/g, 'φ').replace(/&ldquo;|&rdquo;/g, '"');
    const named = (svg, what, ...patterns) => patterns.forEach(q => says(svg, q, what)), told = (s, ...patterns) => patterns.forEach(q => { checked++; assert.match(s, q); }), drawn = svg => labels(svg).map(l => l.s);
    const spelled = (page, id) => page.canvas(id).words.map(w => w.s);
    for (const n of [0, 1, 3, 4, 5]) gone(read(n), [/\b[kM]?VAR\b/], `27-0${n}, where the unit is VAr,`);

    // 27-00: the first sources, lamp, transformer and bus.
    {
        const p = pages[0], t = prose(0);
        named(p.panel('rms-panels', 0).svg, 'sources', /^AC source$/, /^DC source$/);
        for (const shape of p.panels('rms-shapes')) named(shape.svg, 'what the two bars measure', /^RMS$/, /^true$/, /^meter$/); told(t, /Blue bar: the true RMS\. Yellow bar: what a cheap "average-responding" meter shows/);
        told(t, /Solid is already drawn, dashed is still to come\./, /Total harmonic distortion \(THD\)/); assert.strictEqual(t.match(/is not a fudge/g).length, 1, 'said once'); checked++;
        named(p.panel('q-cost', 0).svg, 'percent of what', /^current at power factor 1\.0: 100%$/, /^current at power factor 0\.7: 143%$/);
        named(p.panel('lab-setup', 1).svg, 'the lamp', /^lamp \(the load\)$/); told(caption(p.panel('lab-setup', 1)), /pf is W divided by VA\./);
        for (const load of p.panels('lab-loads')) told(load.title, /power factor/);
        const add = p.draws('lab-add'), at = arrowOf(add, 'lamp').length / 60; named(add, 'sides of the fan', /^60 W$/, /^80 VAr$/, /^100 VA$/); close(arrowOf(add, 'watts').length / at, 60, 0.2, 'watts of the fan'); close(arrowOf(add, 'vars').length / at, 80, 0.2, 'VAr of the fan');
        for (const title of [/without the bank/, /with the bank/]) { const s = CM.diagram(p.circuit(title)); assert.strictEqual(drawn(s).filter(w => /line/.test(w)).length, 1, 'the line is named once'); checked++; }
        const plant = p.panel('ps-plant', 0); named(plant.svg, 'problem 3', /^transformer$/, /^900 kW at 0\.80 pf$/); told(caption(plant), /^Problem 3 as a one-line diagram/, /One line stands for all three phases/, /thick bar is a bus, the conductor that circuits connect to/);
        for (let phi = -90; phi <= 90; phi += 15) { set(p, { 'ac-phi': phi }); assert(spelled(p, 'ac-canvas').includes('time: two cycles'), `time axis at ${phi} degrees`); checked++; }
    }
    // 27-01: generator, breaker, bus, BIL. The angle of the power factor is φ, as in lesson 0.
    {
        const p = pages[1], t = prose(1);
        named(p.panel('tp-lines', 2).svg, 'one-line symbols', /^generator$/, /^breaker$/, /^bus$/); told(t, /box with a slash is a closed circuit breaker, a switch that can interrupt a fault\. The thick bar is a bus, the conductor that circuits connect to\./);
        for (const step of p.steps('pu-steps')) assert(!drawn(step.svg).includes('52'), 'a device number before it is explained'); named(p.steps('pu-steps')[0].svg, 'breaker', /^breaker$/); checked++;
        told(caption(p.panel('pu-idea', 0)), /10% impedance/); told(caption(p.panel('pu-notes', 2)), /Base current for 100 MVA at 138 kV/); gone(read(1), [/theta|θ/], '27-01'); told(t, /cosφ/, /subtransient reactance/, /bolted \(zero-impedance\) secondary fault/);
    }
    // 27-03: disconnect 89, breaker 52, current transformer.
    {
        const p = pages[3], t = prose(3), one = p.panel('tx-diagram', 0);
        named(one.svg, 'substation parts', /^breaker \(52-H\)$/, /^disconnect \(89\)$/, /^current transformer$/, /^\(CT\) 600:5$/); told(caption(one), /the breaker opens first and stops the current/, /5 A for every 600 A/, /both buses are live/); told(t, /52 and 89 are the standard device numbers of a breaker and a disconnect/); gone(t, [/\(51N\)/], '27-03, before lesson 4 explains it,');
        told(t, /AI-made illustration/, /oil conservator is a tank that gives the oil room to expand as it warms\. The neutral bushing is not shown\./, /Zero-sequence current is three equal currents in phase/);
        told(p.panel('tx-curve', 0).title, /^Too low: more fault current, bigger breakers$/); told(p.panel('tx-curve', 1).title, /^Too high: the voltage sags under load$/); named(p.panel('tx-curve', 0).svg, 'both axes', /^fault current$/, /^impedance %Z$/); named(p.panel('tx-curve', 1).svg, 'both axes', /^voltage at the load$/, /^impedance %Z$/);
        told(caption(p.steps('vg-steps')[0]), /high-voltage \(HV\) coils are in delta, the low-voltage \(LV\) coils in wye/, /Coils with the same number sit on the same leg of the core/); named(p.steps('vg-steps')[0].svg, 'the two sides', /^delta$/, /^wye$/); told(caption(p.panel('vg-gsu', 0)), /triplen harmonics \(the 3rd, 9th, 15th and so on\)/);
        figures(caption(p.panel('fd-asym', 0)), /symmetrical fault current, ([\d.]+) kA RMS in the example above/, 100 / (ROOT3 * 12.47) / 0.45);
        for (const src of [100, 2000, 20000]) { set(p, { 'tx-src': src }); named(p.draws('tx-duty'), 'percent of what', /^shares of the impedance to the fault$/, /^source \d+%$/, /^transformer \d+%$/); }
        const life = p.draws('tx-life'); named(life, 'axis', /^hottest spot above its rated temperature$/); assert.strictEqual(new Set([0, 7, 14, 21].map(d => attribute(marked(life, 'age' + d)[0], 'fill'))).size, 1, 'one kind of bar, one colour'); checked++;
    }
    // 27-04: what a relay is, and 51N.
    {
        const p = pages[4], t = prose(4);
        for (const i of [0, 1]) named(p.panel('ct-residual', i).svg, 'the circle', /^51N$/, /^protective$/, /^relay$/); told(t, /A protective relay measures, and tells a breaker to open\. 51 is the device number for time-overcurrent: .*? N means that it watches the neutral \(ground\) current\./); told(caption(p.panel('seq-sets', 2)), /ground time-overcurrent relay \(51N\)/);
        told(t, /Z1, Z2 and Z0 are the positive-, negative- and zero-sequence impedances up to the fault, and Zf is the impedance of the fault itself/);
        named(p.panel('slg-ratio', 0).svg, 'axes and dot', /^multiple of the three-phase fault$/, /^Z₀, pu$/, /^worked example:$/); named(p.draws('we-bars'), 'dashed line', /^three-phase$/, /^value$/);
        for (const type of ['3p', 'slg', 'll', 'dlg']) set(p, { 'seq-type': type });
        for (const spec of p.circuits()) for (const phase of 'abc') assert([...spec.parts].filter(q => q.key === 'port' && q.label === phase).length <= 1, `${spec.title}: phase ${phase} is named twice`); checked++;
        for (const zf of [0, 0.3, 1]) { set(p, { 'sc-zf': zf }); const shown = p.canvas('sc-canvas'); assert.deepStrictEqual(unreadable(shown), [], 'fault chart on a desktop'); for (const name of ['three-phase', 'line to ground', 'line to line', 'double line, phase', 'double line, ground']) assert(shown.words.some(w => w.s === name), name); checked++; }
        p.shrink('sc-canvas', 2); told(spelled(p, 'sc-canvas').join(' '), /line to ground .*line to line .*double line, phase .*double line, ground/); gone(read(4), [/'L-G'|'L-L'|LL-G/], '27-04');
    }
    // 27-05: the tools that hold the voltage, and the dots on the two charts.
    {
        const p = pages[5], t = prose(5), titles = p.panels('rx-tools').map(q => plain(q.title)).join(' | ');
        told(titles, /automatic voltage regulator \(AVR\)/, /Transformer load tap changer \(LTC\): waits 30–120 s/, /Static VAr compensator \(SVC\) or STATCOM: cycles/); told(caption(p.panel('rx-tools', 5)), /Power electronics that supply or absorb VAr/, /STATCOM is a static synchronous compensator/); told(t, /North American Electric Reliability Corporation/, /A contingency is the unexpected loss of a line, a transformer or a generator\./);
        for (const step of p.steps('eq-area')) named(step.svg, 'angle axis', /^rotor angle δ$/); told(caption(p.steps('nr-steps')[0]), /The network: a source, X = 0\.25 pu and a load of 0\.45 pu at power factor 0\.95\./); named(p.draws('v-limits'), 'axis and arrow', /^bus voltage, pu$/, /^a move over 8%: further study$/);
        for (let d = 0; d <= 90; d++) {
            set(p, { 'pa-d': d }); const shown = p.canvas('pa-canvas'), name = shown.words.find(w => w.s === 'operating point'), [x1, y1, x2, y2] = shown.solids[0]; assert.deepStrictEqual(unreadable(shown), [], `power-angle chart at ${d} degrees`);
            assert(name && Math.max(name.x1 - x2, x1 - name.x2, name.y1 - y2, y1 - name.y2) < 20 && shown.words.some(w => w.s === 'unstable if held here'), `the dot is named beside it at ${d} degrees`); checked++;
        }
        for (const one of mixes({ 'pv-x': [0.05, 0.1, 0.11, 0.24, 0.25, 0.8], 'pv-pf': [0.8, 0.95, 1], 'pv-load': [0, 0.1, 0.3, 0.45, 1, 1.4, 1.9, 2.4, 4, 5] })) {
            set(p, one); const shown = p.canvas('pv-canvas'), name = shown.words.find(w => w.s === 'operating load'), where = `nose curve at ${JSON.stringify(one)}`; assert.deepStrictEqual(unreadable(shown).filter(s => /operating load/.test(s)), [], where);
            assert.strictEqual(Boolean(name), text(p, 'pv-status') !== 'VOLTAGE COLLAPSE', where); if (name) { const [x1, , x2] = shown.solids[1], x = (x1 + x2) / 2; assert(Math.min(Math.abs(name.x1 - x), Math.abs(name.x2 - x)) < 15, `${where}: the name stands over the dot`); } checked++;
        }
        for (const id of ['pa-canvas', 'pv-canvas']) { set(p, { 'pv-load': 0.45, 'pv-x': 0.25 }); p.shrink(id, 2); told(spelled(p, id).join(' '), id === 'pa-canvas' ? /operating point/ : /operating load/); }
        told(spelled(p, 'pa-canvas').join(' '), /unstable if held here/);
    }
}

console.log(`PASS - ${checked} figures and calculator results in lessons 27-00, 01, 03, 04 and 05 match separate calculations.`);
