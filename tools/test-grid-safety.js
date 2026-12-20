#!/usr/bin/env node
'use strict';

// Lessons 27-14 and 27-19 print distances, ratings and an order of work that
// people could act on. This recalculates OSHA's approach distances from the
// formula in 29 CFR 1910.269 Table R-3, runs the pages' own constants and
// functions, and fails if a retired distance or statement comes back.
// The pictures are read back as well: lengths are measured off the drawing,
// steps are followed as a sequence of switch positions, and every circuit is
// rebuilt from its parts and wires and solved.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const { render } = require('./test-diagram-geometry');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const SYMBOLS = require('../assets/component-models.js');
const root = path.dirname(__dirname);
const read = n => fs.readFileSync(path.join(root, 'lessons', 'module-27', `lesson-${n}.html`), 'utf8').replace(/\r\n/g, '\n');
const plain = html => html.replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&ndash;/g, '-').replace(/&nbsp;/g, ' ').replace(/&sup2;/g, '²').replace(/&Omega;/g, 'Ω').replace(/&deg;/g, '°').replace(/&micro;/g, 'µ')
    .replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');
const rows = (html, id) => {
    const table = new RegExp(`<table[^>]*id="${id}"[^>]*>([\\s\\S]*?)</table>`).exec(html);
    assert(table, `table ${id} is missing`);
    return [...table[1].matchAll(/<tr>(<td[\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]).trim()));
};
const region = (html, name) => {
    const found = new RegExp(`/\\* ${name}:start \\*/([\\s\\S]*?)/\\* ${name}:end \\*/`).exec(html);
    assert(found, `script region ${name} is missing`);
    return found[1];
};
const near = (got, want, tol, what) => { checked++; assert(Math.abs(got - want) <= tol, `${what}: printed ${got}, expected ${want}`); };
const gone = (text, patterns, where) => patterns.forEach(p => { checked++; assert(!p.test(text), `${where} still says ${p}`); });
const has = (text, patterns, where) => patterns.forEach(p => { checked++; assert(p.test(text), `${where} should say ${p}`); });
let checked = 0;

// ---------- Reading pictures back ----------
/* Set every control to the value it has when the page opens. */
function openingValues(html, document) {
    for (const m of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
        const o = [...m[2].matchAll(/<option\b([^>]*)>/g)], pick = o.find(x => /\bselected\b/.test(x[1])) || o[0];
        document.getElementById(m[1]).value = /value="([^"]*)"/.exec(pick[1])[1];
    }
    for (const m of html.matchAll(/<input\b[^>]*>/g)) document.getElementById(/id="([^"]+)"/.exec(m[0])[1]).value = /value="([^"]*)"/.exec(m[0])[1];
}
/* Run a lesson as it stands and keep what each figure host was given: the list
   of steps or panels, or the one drawing. words is every caption and label. */
function pictures(n) {
    const html = read(n), { context, document, runQueuedTasks } = createLessonContext(html), hosts = {};
    new vm.Script(fs.readFileSync(path.join(root, 'assets/component-models.js'), 'utf8')).runInContext(context);
    openingValues(html, document);
    for (const kind of ['panels', 'steps']) { const draw = context.GridArt[kind]; context.GridArt[kind] = (host, list, o) => { hosts[host] = list; return draw(host, list, o); }; }
    for (const s of extractScripts(html)) { new vm.Script(s, { filename: `27-${n}` }).runInContext(context); runQueuedTasks(); }
    for (const m of html.matchAll(/<div class="ga-figure" id="([\w-]+)"/g)) { const svg = document.getElementById(m[1]).innerHTML; assert(/<svg/.test(svg), `27-${n}: nothing drawn in ${m[1]}`); hosts[m[1]] = [{ svg }]; }
    const words = plain(Object.values(hosts).flat().map(p => `${p.title || ''} ${p.text || ''} ${p.svg}`).join(' '));
    return { hosts, words, ink: context.GridArt.INK, find: (host, title) => { const p = (hosts[host] || []).find(x => title.test(x.title || '')); assert(p, `27-${n}: no picture ${title} in ${host}`); return p; } };
}
/* Elements carrying data-mark="name", as objects of their numbers. */
const marks = (svg, name) => [...svg.matchAll(new RegExp(`<(line|rect|circle|path)\\b[^>]*data-mark="${name}"[^>]*>`, 'g'))].map(m => {
    const o = {}; for (const a of m[0].matchAll(/\s([\w-]+)="([^"]*)"/g)) o[a[1]] = a[2] !== '' && isFinite(a[2]) ? Number(a[2]) : a[2];
    return o;
});
const one = (svg, name, where) => { const m = marks(svg, name); assert.strictEqual(m.length, 1, `${where}: ${m.length} things marked ${name}`); return m[0]; };
const wide = m => m.width !== undefined ? m.width : Math.hypot(m.x2 - m.x1, m.y2 - m.y1);
/* Text labels with where they stand, the people with where their feet are, and the points of a straight-sided path. */
const labels = svg => [...svg.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"[^>]*>([^<]*)</g)].map(m => ({ x: +m[1], y: +m[2], s: m[3] }));
const people = svg => [...svg.matchAll(/data-art="person" data-height="([\d.]+)" transform="translate\(([-\d.]+) ([-\d.]+)\)/g)].map(m => ({ h: +m[1], x: +m[2], y: +m[3] }));
const corners = d => [...d.matchAll(/[ML] ?([-\d.]+)[ ,]([-\d.]+)/g)].map(m => [+m[1], +m[2]]);
const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
/* Distance from a point to a segment, and to a rectangle. */
const off = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return apart(p, [a[0] + k * dx, a[1] + k * dy]); };
const offBox = (p, r) => Math.hypot(Math.max(r.x - p[0], 0, p[0] - r.x - r.width), Math.max(r.y - p[1], 0, p[1] - r.y - r.height));
const ok = (test, what) => { checked++; assert(test, what); };
/* A picture that a screen reader is told is not to scale has to say so to everybody. */
const saysScale = (page, n) => Object.entries(page.hosts).forEach(([host, list]) => list.forEach((p, i) => { if (/not to scale/i.test((/aria-label="([^"]*)"/.exec(p.svg) || [])[1])) ok(labels(p.svg).some(t => /not to scale/i.test(t.s)), `27-${n} ${host} ${i + 1}: "not to scale" is not printed on the picture`); }));
const words = svg => plain(svg.replace(/<\/text>/g, ' ')).replace(/–/g, '-');

/* The circuits of a lesson, read from its ComponentModels.diagram() calls, by title. */
function circuits(html) {
    const out = {};
    for (const m of html.matchAll(/ComponentModels\.diagram\((\{[\s\S]*?\n\s*\})\)/g)) { const d = new Function(`return (${m[1]});`)(); assert(d.title && !out[d.title], `circuit without a title of its own: ${d.title}`); out[d.title] = d; }
    return out;
}
/* Breakers as lessons 7 to 10 draw them: a closed one is a box with a slash, an open one is an empty box with the word "open" in its
   label. Each symbol is read together with the breaker label nearest to it; a label without a state is a breaker in service. */
function breakers(page, n, count) {
    const seen = Object.entries(page.hosts).flatMap(([host, list]) => list.flatMap((p, i) => [...p.svg.matchAll(/<g class="cm-symbol cm-breaker" transform="translate\(([\d.]+) ([\d.]+)\)[^"]*" stroke="([^"]*)"[\s\S]*?<\/g>/g)].map(m => {
        const all = labels(p.svg), where = `27-${n} ${host} ${i + 1}, breaker at ${m[1]}, ${m[2]}`, at = t => apart([t.x, t.y], [+m[1], +m[2]]);
        const name = all.filter(t => /breaker/.test(t.s)).sort((a, b) => at(a) - at(b))[0]; assert(name && at(name) < 60, `${where}: no label`);
        const label = all.filter(t => t.x === name.x && Math.abs(t.y - name.y) < 20).map(t => t.s).join(' '), open = /\bopen\b/.test(label), box = /<rect[^>]*width="24" height="24"[^>]*>/.exec(m[0]);
        ok(/<line[^>]*x1="-12" y1="-12" x2="12" y2="12"/.test(m[0]) === !open, `${where}: labelled "${label}" and drawn ${open ? 'with' : 'without'} a slash`);
        ok(box && /fill="none"/.test(box[0]), `${where}: the box is filled`); ok(open || m[3] === page.ink.hot, `${where}: closed, and not in the live colour`);
        return open;
    })));
    checked++; assert.deepStrictEqual([seen.filter(open => open).length, seen.filter(open => !open).length], count, `27-${n}: open and closed breakers`);
}
/* A chart on a canvas, drawn at a chosen width on the screen. The returned function takes that width and the settings of the controls,
   and lists every label as a box, every line and edge as a segment and every bar, with the lines of a background grid apart. */
function chart(n, id) {
    const html = read(n), { context, document, runQueuedTasks } = createLessonContext(html), canvas = document.getElementById(id), again = [];
    let out, path_, quiet = false;
    const wide_ = (s, font) => /monospace/.test(font) ? 0.6 * s.length : [...s].reduce((w, c) => w + (/[ilj.,:;'′″()| ]/.test(c) ? 0.3 : /[frt-]/.test(c) ? 0.4 : /[mwMWΩ—]/.test(c) ? 0.9 : /[A-Z]/.test(c) ? 0.68 : 0.57), 0);
    const trace = () => path_.forEach(p => p.slice(1).forEach((b, i) => out[quiet ? 'grid' : 'lines'].push([p[i], b]))), edges = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
    const pen = {
        beginPath() { path_ = []; }, moveTo(x, y) { path_.push([[x, y]]); }, lineTo(x, y) { path_[path_.length - 1].push([x, y]); }, closePath() { const p = path_[path_.length - 1]; p.push(p[0]); },
        arc(x, y, r) { path_.push(Array.from({ length: 17 }, (_, i) => [x + r * Math.cos(i * Math.PI / 8), y + r * Math.sin(i * Math.PI / 8)])); }, stroke: trace, fill: trace,
        fillRect(x, y, w, h) { if (!quiet && (w < canvas.width || h < canvas.height)) out.bars.push({ x, y, width: w, height: h }); }, strokeRect(x, y, w, h) { path_ = [edges(x, y, w, h)]; trace(); }, setLineDash(d) { if (d.length) out.dashed++; },
        fillText(s, x, y) { if (quiet) return; const size = Number(/([\d.]+)px/.exec(pen.font)[1]), w = wide_(s, pen.font) * size, at = x - (pen.textAlign === 'center' ? w / 2 : pen.textAlign === 'right' ? w : 0); out.labels.push({ s, size, x: at, y: y - 0.74 * size, width: w, height: 0.94 * size }); }
    };
    canvas.getContext = () => new Proxy(pen, { get: (o, key) => key in o ? o[key] : /translate|rotate|scale|transform/i.test(key) ? () => { throw new Error('the checks do not follow a turned canvas'); } : () => {} });
    openingValues(html, document);
    new vm.Script(fs.readFileSync(path.join(root, 'assets/component-models.js'), 'utf8')).runInContext(context);
    const grid = context.AD.drawGrid; context.AD.drawGrid = (...a) => { quiet = true; try { grid(...a); } finally { quiet = false; } };
    context.GridArt.redraw = (c, f) => { if (c === canvas) again.push(f); };
    canvas.clientWidth = canvas.width; out = { labels: [], lines: [], bars: [], grid: [], dashed: 0 };
    for (const script of extractScripts(html)) { new vm.Script(script, { filename: `27-${n}` }).runInContext(context); runQueuedTasks(); }
    ok(again.length === 1, `27-${n} ${id}: handed to GridArt.redraw ${again.length} times`);
    return (shown, set) => { Object.entries(set).forEach(([key, v]) => { const e = document.getElementById(key); assert(e, `27-${n}: no control ${key}`); e.value = String(v); }); canvas.clientWidth = shown; out = { labels: [], lines: [], bars: [], grid: [], dashed: 0 }; again[0](); return { ...out, W: canvas.width, H: canvas.height, shown }; };
}
/* Does a segment touch a box? (The part of the segment inside each pair of sides.) */
const touches = ([a, b], r) => { let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[a[0], b[0] - a[0], r.x, r.x + r.width], [a[1], b[1] - a[1], r.y, r.y + r.height]]) { if (!d) { if (p < lo || p > hi) return false; continue; } const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t0 <= t1; };
/* At every setting and every width from a desktop to a phone: labels inside the frame and clear of each other, of lines and of bars. On a phone they are large enough to read. */
function readable(n, id, settings) {
    const at = chart(n, id), width = at(1, {}).W, cross = (a, b, m) => a.x < b.x + b.width + m && b.x < a.x + a.width + m && a.y < b.y + b.height + m && b.y < a.y + a.height + m;
    for (const set of settings) for (const k of [0.8, 1, 1.1, 1.19, 1.21, 1.4, 1.6, 1.8, 2, 2.12, 2.65, 3]) {
        const c = at(width / k, set), where = `27-${n} ${id} at 1/${k} with ${JSON.stringify(set)}`, gap = k > 1.2 ? 1.5 : 0; assert(c.labels.length > 3, `${where}: nothing drawn`);
        c.labels.forEach((t, i) => {
            const near_ = { x: t.x - gap, y: t.y - gap, width: t.width + 2 * gap, height: t.height + 2 * gap };
            if (t.x < 4 || t.y < 4 || t.x + t.width > c.W - 4 || t.y + t.height > c.H - 4) assert.fail(`${where}: "${t.s}" runs into the frame`);
            c.labels.slice(i + 1).forEach(u => { if (cross(t, u, gap)) assert.fail(`${where}: "${t.s}" touches "${u.s}"`); });
            if ((k > 1.2 ? [...c.lines, ...c.grid] : c.lines).some(l => touches(l, near_)) || c.bars.some(b => cross(t, b, gap))) assert.fail(`${where}: a line or bar touches "${t.s}"`);
            if (Math.abs(c.shown - 340) < 1 && t.size * c.shown / c.W < 10) assert.fail(`${where}: "${t.s}" is ${(t.size * c.shown / c.W).toFixed(1)} px high on a phone`);
        });
        checked++;
    }
    return at;
}
const every = (...lists) => lists.reduce((all, [key, values]) => all.flatMap(set => values.map(v => ({ ...set, [key]: v }))), [{}]);
/* Every meter symbol in these two lessons reads a voltage, so it carries a V: asked
   for in the circuit, drawn once, and upright although the symbol is turned. */
function voltmeters(html, page, n, titles) {
    const asked = Object.entries(circuits(html)).flatMap(([title, d]) => d.parts.filter(p => p.key === 'meter').map(p => [title, p]));
    checked++; assert.deepStrictEqual(asked.map(a => a[0]).sort(), [...titles].sort(), `27-${n}: circuits with a meter`);
    asked.forEach(([title, p]) => ok(p.letter === 'V', `27-${n} ${title}: a voltage measurement is drawn with the letter ${p.letter || 'A'}`));
    const drawn = Object.values(page.hosts).flat().flatMap(p => [...p.svg.matchAll(/<g class="cm-symbol cm-meter"[^>]*rotate\(90\)[^>]*>[\s\S]*?<\/g>/g)].map(m => /(<text[^>]*>)([^<]*)</.exec(m[0])));
    ok(drawn.length === titles.length && drawn.every(t => t[2] === 'V' && /rotate\(-90\)/.test(t[1]) && t[1].split(' transform=').length === 2), `27-${n}: meter letters as drawn: ${drawn.map(t => t[1] + t[2]).join(' ')}`);
}
/* Solve a drawn circuit. Nets come from the geometry alone: a pin is joined to
   whatever wire or pin it touches, earth symbols are all one node, and a block
   named in metal is a conducting case that joins the wires landing on its edge.
   value(part) gives [kind, number]: 'R' ohms, 'L' henries, 'C' farads, 'V' volts,
   'T' the turns ratio of an ideal transformer, secondary over primary.
   Returns the voltage between the pins of each labelled part, and its current. */
function solve(d, value, { f = 60, metal = [], drop = [] } = {}) {
    const net = new Map(), find = k => { while (net.get(k) !== k) k = net.get(k); return k; }, add = k => { if (!net.has(k)) net.set(k, k); return k; };
    const join = (a, b) => net.set(find(add(a)), find(add(b))), key = p => `${Math.round(p[0])},${Math.round(p[1])}`;
    const on = (p, a, b) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1 && (p[0] - a[0]) * (p[0] - b[0]) <= 0.5 && (p[1] - a[1]) * (p[1] - b[1]) <= 0.5;
    const parts = d.parts.filter(p => !drop.includes(p.label)).map(p => ({ p, pins: SYMBOLS.MODELS[p.key].pins.map(q => { const r = SYMBOLS.place(q.x, q.y, p); return [r.x, r.y]; }) }));
    const points = [...parts.flatMap(x => x.pins), ...d.wires.flat()];
    points.forEach(p => add(key(p)));
    for (const w of d.wires) for (let i = 1; i < w.length; i++) for (const p of points) if (on(p, w[i - 1], w[i])) join(key(p), key(w[0]));
    for (const b of d.blocks || []) if (metal.includes(b.label)) for (const p of points) if (Math.abs(p[0] - b.x) <= b.w / 2 + 1 && Math.abs(p[1] - b.y) <= b.h / 2 + 1) join(key(p), 'block ' + b.label);
    add('earth');
    parts.filter(x => x.p.key === 'ground').forEach(x => join(key(x.pins[0]), 'earth'));
    parts.filter(x => x.p.key === 'busbar').forEach(x => points.forEach(p => { if (on(p, ...x.pins)) join(key(p), key(x.pins[0])); }));
    const names = [...new Set([...net.keys()].map(find))].filter(k => k !== find('earth')), at = k => names.indexOf(find(k));
    const els = parts.filter(x => x.pins.length === 2 && x.p.key !== 'busbar').map(x => ({ x, v: value(x.p) })).filter(e => e.v), src = els.filter(e => e.v[0] === 'V'), cores = parts.filter(x => x.p.key === 'transformer');
    const N = names.length + src.length + cores.length, C = (re, im = 0) => ({ re, im }), w = 2 * Math.PI * f;
    const plus = (a, b) => C(a.re + b.re, a.im + b.im), by = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re), over = (a, b) => { const m = b.re ** 2 + b.im ** 2; return C((a.re * b.re + a.im * b.im) / m, (a.im * b.re - a.re * b.im) / m); };
    const M = Array.from({ length: N }, () => Array.from({ length: N + 1 }, () => C(0))), put = (i, j, v) => { if (i >= 0 && j >= 0) M[i][j] = plus(M[i][j], v); };
    for (let i = 0; i < names.length; i++) M[i][i] = C(1e-12);          // a node left floating stays solvable
    els.forEach(e => { e.ends = e.x.pins.map(p => at(key(p))); if (e.v[0] === 'V') return; e.y = e.v[0] === 'R' ? C(1 / e.v[1]) : e.v[0] === 'C' ? C(0, w * e.v[1]) : C(0, -1 / (w * e.v[1])); const [a, b] = e.ends, y = e.y, no = C(-y.re, -y.im); put(a, a, y); put(b, b, y); put(a, b, no); put(b, a, no); });
    src.forEach((e, i) => { const r = names.length + i, [a, b] = e.ends; put(a, r, C(1)); put(b, r, C(-1)); put(r, a, C(1)); put(r, b, C(-1)); M[r][N] = C(e.v[1]); });
    cores.forEach((x, i) => { const r = names.length + src.length + i, turns = value(x.p)[1], [p1, p2, s1, s2] = x.pins.map(p => at(key(p))); [[s1, 1], [s2, -1], [p1, -turns], [p2, turns]].forEach(([node, k]) => { put(node, r, C(k)); put(r, node, C(k)); }); });
    for (let c = 0; c < N; c++) {
        let p = c; for (let r = c + 1; r < N; r++) if (Math.hypot(M[r][c].re, M[r][c].im) > Math.hypot(M[p][c].re, M[p][c].im)) p = r;
        [M[c], M[p]] = [M[p], M[c]];
        for (let r = 0; r < N; r++) if (r !== c) { const k = over(M[r][c], M[c][c]); for (let j = c; j <= N; j++) M[r][j] = plus(M[r][j], by(k, C(-M[c][j].re, -M[c][j].im))); }
    }
    const volts = i => i < 0 ? C(0) : over(M[i][N], M[i][i]), result = {}, size = z => Math.hypot(z.re, z.im), turn = z => Math.atan2(z.im, z.re) * 180 / Math.PI;
    els.forEach(e => { const [a, b] = e.ends.map(volts), v = C(a.re - b.re, a.im - b.im), i = e.y ? by(v, e.y) : volts(names.length + src.indexOf(e)); result[e.x.p.label] = { volts: size(v), amps: size(i), angle: turn(e.y ? i : C(-i.re, -i.im)) }; });
    return result;
}
/* Values by label, so a test says what it assumes: { 'worker': ['R', 1000] }. */
const by = table => p => { const v = table[p.label]; assert(v || !['resistor', 'vsource', 'acsource', 'capacitor', 'inductor', 'fuse'].includes(p.key), `no value for ${p.label || p.key}`); return v; };
const bigger = (a, b, what) => { checked++; assert(a > b, `${what}: ${a} should be more than ${b}`); };


// ---------- OSHA 1910.269 Table R-3, above 72.5 kV, metres, rounded up to a centimetre ----------
const surge = kv => kv <= 420 ? 3.5 : kv <= 550 ? 3.0 : 2.5;
const saturationGround = v => v <= 635 ? 0 : v <= 915 ? (v - 635) / 140000 : v <= 1050 ? (v - 645) / 135000 : (v - 675) / 125000;
const saturationPhase = v => v <= 630 ? 0 : v <= 848 ? (v - 630) / 155000 : v <= 1131 ? (v - 633.6) / 152207 : v <= 1485 ? (v - 628) / 153846 : (v - 350.5) / 203666;
const osha = (kv, phase) => {
    const vg = kv / Math.sqrt(3), t = phase ? 1.35 * surge(kv) + 0.45 : surge(kv), peak = t * vg * Math.SQRT2;
    const metres = 0.3048 * ((phase ? 0.010 : 0.011) + (phase ? saturationPhase : saturationGround)(peak)) * vg * t + 0.31;
    return Math.ceil(metres * 100 - 1e-6) / 100;
};
// Table R-6, 72.5 kV and below, as printed by OSHA: [top of range, ground m, ground ft, phase m, phase ft].
const R6 = [[0.75, 0.33, 1.09, 0.33, 1.09], [5, 0.63, 2.07, 0.63, 2.07], [15, 0.65, 2.14, 0.68, 2.24], [36, 0.77, 2.53, 0.89, 2.92], [46, 0.84, 2.76, 0.98, 3.22], [72.5, 1.00, 3.29, 1.20, 3.94]];

// ---------- 27-14 ----------
{
    const html = read('14'), page14 = pictures('14'), t = plain(html) + ' ' + page14.words, table = rows(html, 'mad-table');
    assert.strictEqual(table.length, 15, '27-14: approach-distance rows');
    assert(/Avoid contact/.test(table[0][1]) && /0\.050-0\.300/.test(table[0][0]), '27-14: first row');
    const byTop = {};
    table.slice(1).forEach(r => {
        const top = Number(/-([\d.]+) kV/.exec(r[0])[1]);
        const [ground, phase] = [r[1], r[2]].map(c => /([\d.]+) ft \(([\d.]+) m\)/.exec(c).slice(1).map(Number));
        byTop[top] = [ground[0], phase[0]];
        const low = R6.find(x => x[0] === top);
        near(ground[1], low ? low[1] : osha(top, false), 1e-9, `27-14 ${r[0]} to ground, m`);
        near(phase[1], low ? low[3] : osha(top, true), 1e-9, `27-14 ${r[0]} phase to phase, m`);
        near(ground[0], ground[1] / 0.3048, 0.0101, `27-14 ${r[0]} to ground, ft`);
        near(phase[0], phase[1] / 0.3048, 0.0101, `27-14 ${r[0]} phase to phase, ft`);
        if (low) { near(ground[0], low[2], 1e-9, `27-14 ${r[0]} ft`); near(phase[0], low[4], 1e-9, `27-14 ${r[0]} phase ft`); }
    });
    assert.deepStrictEqual(Object.keys(byTop).map(Number).sort((a, b) => a - b), [0.75, 5, 15, 36, 46, 72.5, 121, 145, 169, 242, 362, 420, 550, 800], '27-14: ranges');

    const page = new Function(region(html, 'distances') + '\nreturn { MAD, unqualified, crane, feet };')();
    const tops = { 15: 15, 46: 46, 69: 72.5, 138: 145, 230: 242, 345: 362, 500: 550, 765: 800 };
    const options = [...html.matchAll(/<option value="(\d+)"[^>]*>\d+ kV/g)].map(m => Number(m[1]));
    assert.deepStrictEqual(options, Object.keys(tops).map(Number), '27-14: voltage menu');
    for (const kv of options) {
        assert.deepStrictEqual(page.MAD[kv], byTop[tops[kv]], `27-14: the ${kv} kV drawing must match the table`);
        const steps = Math.ceil(Math.max(0, kv / Math.sqrt(3) - 50) / 10);
        near(page.unqualified(kv), 10 + steps / 3, 1e-9, `27-14 unqualified ${kv} kV`);
        near(page.crane(kv), kv <= 50 ? 10 : kv <= 200 ? 15 : kv <= 350 ? 20 : kv <= 500 ? 25 : kv <= 750 ? 35 : 45, 1e-9, `27-14 crane ${kv} kV`);
        assert(page.unqualified(kv) > page.MAD[kv][0], `27-14: untrained people must be told to stay further away at ${kv} kV`);
    }
    // Inches carry into feet, and always round up, away from the hazard.
    assert.deepStrictEqual([page.feet(11), page.feet(3.99), page.feet(4.27)], ['11′ 0″', '4′ 0″', '4′ 4″'], '27-14: feet and inches');

    const arc = new Function(region(html, 'arcflash') + '\nreturn { EXPONENT, WORKING, boundary, rating, feet };')();
    const want = { air: 2, panel: 1.641, switchgear: 1.473 };
    assert.deepStrictEqual(arc.EXPONENT, want, '27-14: distance exponents');
    // OSHA 1910.269 Appendix E, Table 4: 24 in for low-voltage switchgear, 18 in for panelboards.
    assert.deepStrictEqual(arc.WORKING, { air: 18, panel: 18, switchgear: 24 }, '27-14: working distances');
    for (const [k, x] of Object.entries(want)) for (const e of [1.2, 3.5, 17.5, 40]) near(arc.boundary(e, k), arc.WORKING[k] * Math.pow(e / 1.2, 1 / x), 1e-9, `27-14 boundary ${k} ${e}`);
    assert(/17\.5/.test(arc.rating(17.5)) && !/[Cc]ategory/.test([0.5, 3, 17.5, 60].map(arc.rating).join()), '27-14: a calculated energy must not become a category');
    assert(/De-energise/.test(arc.rating(41)) && /At least 40\.0/.test(arc.rating(40)) && /None.*melt/.test(arc.rating(1.2)), '27-14: clothing advice at the limits');
    const printed = /boundary about ([\d.]+) ft from low-voltage switchgear.*?about ([\d.]+) ft/.exec(t);
    assert(printed, '27-14: comparison of the two distances');
    // Both results are rounded up, away from the hazard, by less than a tenth. A value already on a tenth stays there.
    const exact = arc.boundary(17.5, 'switchgear') / 12, above = (said, v) => said >= v - 1e-6 && said < v + 0.1;
    assert(above(Number(printed[1]), exact), `27-14: boundary printed as ${printed[1]} ft, calculated ${exact.toFixed(3)} ft`); assert(above(Number(/boundary ([\d.]+) ft/.exec(page14.words)[1]), exact), '27-14: boundary on the drawing');
    for (const base of [0.1, 0.7, 1.3, 2.57, 3.3, 3.5, 8, 11.9, 25, 40]) for (const t0 of [1, 3, 6, 7, 11, 30, 60]) for (let t1 = 1; t1 <= 120; t1++) {
        const e = base * (t1 / t0), m = /At least ([\d.]+) cal/.exec(arc.rating(e)); if (m && !above(Number(m[1]), e)) assert.fail(`27-14: ${e} cal/cm² needs at least that rating, page says ${m[1]}`);
        for (const k of Object.keys(want)) { const ft = arc.boundary(e, k) / 12, said = /^([\d.]+) ft$/.exec(arc.feet(ft * 12)); if (said && !above(Number(said[1]), ft)) assert.fail(`27-14: boundary ${ft} ft is printed as ${said[1]}`); }
    }
    for (let n = 13; n <= 400; n++) for (const e of [n / 10, n * 0.1, (n / 7) * 0.7, n / 60 * 6]) if (!arc.rating(e).includes(`At least ${(n / 10).toFixed(1)} `)) assert.fail(`27-14: ${e} is ${n / 10}, page says ${arc.rating(e)}`);
    checked += 3;
    near(Number(printed[2]), 1.09, 1e-9, '27-14 approach distance at 480 V');
    // Glove classes are chosen on the voltage between phases (note to 1910.137 Table I-4).
    has(t, [/Highest system voltage, phase to phase/, /choose the glove for 12\.47 kV, not for the 7\.2 kV to ground/], '27-14');
    gone(html, [/Maximum use voltage, AC/, /energy at 18 in/, /stays? much\s+further/], '27-14');

    const ratio = /voltage by a factor of (\d\.\d) and the distance by a factor of (\d\.\d)/.exec(t);
    assert(ratio, '27-14: growth from 242 to 362 kV');
    near(Number(ratio[1]), 362 / 242, 0.05, '27-14 voltage ratio'); near(Number(ratio[2]), osha(362) / osha(242), 0.05, '27-14 distance ratio');
    const worked = /145 kV between phases is ([\d.]+) kV to ground.*?= ([\d.]+) m.*?round up: ([\d.]+) m/.exec(t);
    assert(worked, '27-14: worked approach distance');
    near(Number(worked[1]), 145 / Math.sqrt(3), 0.05, '27-14 kV to ground');
    near(Number(worked[2]), 0.3048 * 0.011 * 145 / Math.sqrt(3) * 3.5, 0.005, '27-14 gap term');
    near(Number(worked[3]), osha(145), 1e-9, '27-14 worked distance');

    // Order of work: open, lock and tag, test, ground.
    const order = /<ol id="deenergise">([\s\S]*?)<\/ol>/.exec(html);
    assert(order, '27-14: de-energising steps');
    const steps = [...order[1].matchAll(/<li><strong>([^<]+)<\/strong>/g)].map(m => m[1].toLowerCase());
    const at = word => { const i = steps.findIndex(s => s.includes(word)); assert(i >= 0, `27-14: no step for ${word}`); return i; };
    assert(at('open') < at('lock') && at('lock') < at('test') && at('test') < at('ground'), `27-14: wrong order of work: ${steps.join(' > ')}`);
    checked++;

    rows(html, 'glove-table').forEach((r, i) => {
        assert.strictEqual(r[0], ['00', '0', '1', '2', '3', '4'][i], '27-14: glove class');
        near(Number(r[1].replace(/[^\d]/g, '')), [500, 1000, 7500, 17000, 26500, 36000][i], 0, `27-14 glove class ${r[0]}`);
    });
    has(t, [/qualified/i, /3,000 ft/, /42\.8%/, /70%/, /single-point/i, /different potential/], '27-14');
    gone(html, [/legacy simplified/i, /common field reference/, /2 ft 1 in|3 ft 7 in|5 ft 3 in|8 ft 6 in|14 ft 11 in/, /138: 43/, /safe standing/i, /actually have to stand/,
        /no PPE is rated/, /requiring Category/, /single most common/, /more common, not less/, /only has to\s+withstand/, /two PPE categories/,
        /Bracket grounding creates/, /classes 0 through 4/], '27-14');
    ['1910/1910.269', '1910/1910.333', '1910/1910.137', '1926/1926.1408', 'protective-grounding-bonding', 'esfi.org'].forEach(s => { checked++; assert(html.includes(s), `27-14: no link to ${s}`); });


    // ---------- The pictures of 27-14 ----------
    const draw = (host, title) => title ? page14.find(host, title).svg : page14.hosts[host][0].svg;
    {   // Every bar is as long as its row of the table, on one scale.
        const svg = draw('mad-bars'), ground = marks(svg, 'ground-bar'), phase = marks(svg, 'phase-bar'), scale = one(svg, 'ten-feet', '27-14 bars');
        const k = (scale.x1 - ground[0].x) / 10;
        assert(ground.length === 14 && phase.length === 14, '27-14: fourteen bars of each kind');
        table.slice(1).forEach((r, i) => {
            const top = Number(/-([\d.]+) kV/.exec(r[0])[1]);
            near(ground[i].width / k, byTop[top][0], 0.01, `27-14 bar to ground, ${r[0]}`);
            near(phase[i].width / k, byTop[top][1], 0.01, `27-14 bar phase to phase, ${r[0]}`);
            has(words(svg), [new RegExp(`${r[0].replace(/\./g, '\\.')}.*?${byTop[top][0].toFixed(2)} / ${byTop[top][1].toFixed(2)}`)], '27-14 bars');
        });
        has(words(svg), [/0\.050.0\.300 kV avoid contact/], '27-14 bars');
        near(Number(/data-height="([\d.]+)"/.exec(svg)[1]) / k, 6, 0.01, '27-14: person beside the bars, ft');
    }
    {   // The old table gave 14.90 ft at 765 kV (Appendix B, Table 6); today's figure is 22.57 ft.
        const svg = draw('mad-conditions', /Old tables/), now = one(svg, 'today', '27-14 old table').width, missing = one(svg, 'missing', '27-14 old table').width;
        near(missing / now * byTop[800][0], byTop[800][0] - 14.90, 0.01, '27-14: shortfall drawn, ft'); near(one(svg, 'retired', '27-14 old table').width / now * byTop[800][0], 14.90, 0.01, '27-14: old distance drawn, ft');
        bigger(byTop[800][0] - 14.90, 7, '27-14: the old table is more than 7 ft short'); has(words(svg), [/older table: 14\.90 ft, not allowed now/], '27-14 old table');
        has(page14.words, [/multiplied by the factor in OSHA Table R-5/, /no insulated tool spans the gap/, /no large conductive object/, /Above 72\.5 kV/, /31 March 2015/, /more than 7 ft too short/], '27-14 conditions');
    }
    {   // Assumed surges: Table R-9. The gap: Table R-3 at 145 kV. The curve: Table R-3, with the dots from the table.
        const s = marks(draw('mad-why', /surge/i), 'surge'), unit = one(draw('mad-why', /surge/i), 'one', '27-14 surge').y1;
        assert.strictEqual(s.length, 3, '27-14: three surge levels');
        [400, 550, 800].forEach((kv, i) => near(wide(s[i]) / (s[i].y1 - unit), surge(kv), 0.01, `27-14 surge at ${kv} kV`));
        const g = draw('mad-why', /room to move/), gap = wide(one(g, 'gap', '27-14 gap')), move = wide(one(g, 'move', '27-14 gap')), all = wide(one(g, 'total', '27-14 gap'));
        near(gap / all, 0.3048 * 0.011 * 145 / Math.sqrt(3) * 3.5 / osha(145), 0.003, '27-14 gap as drawn'); near(move / all, 0.31 / osha(145), 0.003, '27-14 movement as drawn');
        const c = draw('mad-why', /weaker/), dots = marks(c, 'row'), axis = one(c, 'axis', '27-14 curve'), x = v => (v - axis.x1), list = [121, 145, 169, 242, 362, 420, 550, 800];
        assert.strictEqual(dots.length, list.length, '27-14: one dot for each row above 72.5 kV');
        const kx = x(dots[7].cx) / (surge(800) * 800 * Math.SQRT2 / Math.sqrt(3)), ky = (axis.y1 - dots[7].cy) / ((osha(800) - 0.31) / 0.3048);
        list.forEach((kv, i) => {
            near(x(dots[i].cx) / kx, surge(kv) * kv * Math.SQRT2 / Math.sqrt(3), 3, `27-14 surge peak of the ${kv} kV dot`);
            near((axis.y1 - dots[i].cy) / ky, (osha(kv) - 0.31) / 0.3048, 0.06, `27-14 gap of the ${kv} kV dot`);
        });
        const curve = [...one(c, 'curve', '27-14 curve').d.matchAll(/([-\d.]+) ([-\d.]+)/g)].map(p => [x(p[1]) / kx, (axis.y1 - p[2]) / ky]);
        curve.filter(p => p[0] > 5).forEach(([v, ft]) => near(ft, (0.011 + saturationGround(v)) * v / Math.SQRT2, 0.12, `27-14 curve at ${v.toFixed(0)} kV`));
        near(x(one(c, 'bend', '27-14 curve').x1) / kx, 635, 3, '27-14: where the curve bends');
    }
    {   // NFPA 70E look-up method: minimum arc ratings 4, 8, 25 and 40.
        const bars = marks(draw('af-ways', /Look it up/), 'category');
        assert.strictEqual(bars.length, 4, '27-14: four categories');
        [4, 8, 25, 40].forEach((e, i) => near(bars[i].height / bars[3].height * 40, e, 0.05, `27-14 category ${i + 1}`));
        has(words(draw('af-ways', /Look it up/)), [/category 1 category 2 category 3 category 4|4 cal.*8 cal.*25 cal.*40 cal/], '27-14 categories');
        checked++; assert(!/categor/i.test(page14.find('af-ways', /Calculate/).text.replace(/not a PPE \(personal protective equipment\) category/, '')) && !/categor/i.test(words(draw('af-ways', /Calculate/))), '27-14: the calculated path must not lead to a category');
        // Energy follows time: both bursts on one time scale.
        const b = marks(draw('af-time'), 'burst').map(wide), e = [...words(draw('af-time')).matchAll(/(\d+) cycles: ([\d.]+) cal/g)].map(m => m.slice(1).map(Number));
        near(b[1] / b[0], 30 / 6, 1e-6, '27-14: lengths of the two arcs'); assert.deepStrictEqual(e, [[6, 3.5], [30, 17.5]], '27-14: energies beside the arcs'); near(e[1][1] / e[0][1], b[1] / b[0], 1e-9, '27-14: energy against time');
        // The two distances, to one scale, against the person (6 ft).
        const two = draw('af-two'), ft = Number(/data-height="([\d.]+)"/.exec(two)[1]) / 6;
        near(wide(one(two, 'boundary', '27-14 two')) / ft, 24 * Math.pow(17.5 / 1.2, 1 / 1.473) / 12, 0.02, '27-14: boundary as drawn, ft');
        near(wide(one(two, 'working', '27-14 two')) / ft, 2, 0.01, '27-14: working distance as drawn, ft'); near(wide(one(two, 'approach', '27-14 two')) / ft, 1.09, 0.01, '27-14: approach distance as drawn, ft');
    }
    {   // De-energising, followed as a sequence of positions (1910.269(m)(3), (n)(5) and (n)(6)).
        const HOT = page14.ink.hot, LINE = 245, steps = page14.hosts['deenergise-steps'], state = steps.map(s => {
            const open = name => marks(s.svg, name + '-open').length, shut = name => marks(s.svg, name + '-closed').length, clamp = name => marks(s.svg, 'clamp-' + name)[0];
            return { title: s.title, svg: s.svg, breakers: open('breaker'), disconnects: open('disconnect'), shut: shut('breaker') + shut('disconnect'), locks: marks(s.svg, 'lock').length, control: /off, tagged/.test(words(s.svg)), tester: (/data-mark="tester-([a-z]+)"/.exec(s.svg) || [])[1],
                earth: clamp('earth') ? 1 : 0, line: clamp('line') && clamp('line').x > 70 && clamp('line').x < 260 && offBox([clamp('line').x, LINE], clamp('line')) < 1 ? 1 : 0, clearance: /clearance/.test(words(s.svg)) ? 1 : 0, text: plain(s.text) };
        });
        const first = test => { const i = state.findIndex(test); assert(i >= 0, `27-14: a step is missing: ${test}`); return i; };
        const order = [first(s => /Switching order/.test(s.title)), first(s => s.breakers === 2), first(s => s.disconnects === 4), first(s => s.locks === 6), first(s => s.tester === 'source'), first(s => s.tester === 'line'), state.findIndex((s, i) => i > state.findIndex(x => x.tester === 'line') && s.tester === 'source'), first(s => s.earth), first(s => s.line)];
        checked++; assert.deepStrictEqual(order, [0, 1, 2, 3, 4, 5, 6, 7, 8], `27-14: order of the steps: ${order}`);
        assert.strictEqual(steps.length, 10, '27-14: ten steps');
        state.forEach((s, i) => {
            const where = `27-14 step ${i + 1}`;
            ok(!s.disconnects || s.breakers === 2, `${where}: a disconnect is open while a breaker is closed`);
            ok(!s.locks || (s.locks === 6 && s.shut === 0 && s.control), `${where}: locked before everything was open, or the remote control was left on`);
            // No disconnect opens while a remote signal could still close its breaker (BPA Operating Bulletin No. 2, Example 1).
            ok(!s.disconnects || s.control || /breakers on local control/.test(words(s.svg)), `${where}: a disconnect is open while the breakers can still be closed remotely`);
            ok(!(s.tester || s.earth) || s.locks === 6, `${where}: tested or grounded before the locks were on`);
            ok(s.clearance === (s.locks ? 1 : 0), `${where}: the clearance is given after the tags, and is held from then on`);
            ok(!s.line || s.earth, `${where}: line end on before the earth end`);
            ok(i === 0 || ['breakers', 'disconnects', 'locks', 'earth', 'line'].every(k => s[k] >= state[i - 1][k]), `${where}: something was undone`);
            ok(/energised/.test(words(s.svg)) === (i === 0), `${where}: label on the line`);
            ok(/not to scale/.test(words(s.svg)), `${where}: not to scale`);
            // (m)(3)(viii): de-energised only once tested and grounded.
            ok(s.line || !/\bdead\b|de-energi[sz]ed/i.test(`${s.title} ${s.text} ${words(s.svg)}`), `${where}: called dead before it was tested and grounded`);
            // What is still joined to a live busbar is drawn live, and nothing else is.
            const symbols = kind => [...s.svg.matchAll(new RegExp(`<g class="cm-symbol cm-${kind}" transform="translate\\((\\d+) (\\d+)\\)" stroke="([^"]*)"[\\s\\S]*?</g>`, 'g'))].map(m => {
                const part = (re, own) => { const e = re.exec(m[0]); assert(e, `${where}: ${kind} has no ${re}`); return (own.exec(e[0]) || [0, m[3]])[1]; }, stroke = /\sstroke="([^"]*)"/, fill = /fill="([^"]*)"/;
                return { y: +m[2], top: [part(/<line[^>]*y1="-25"[^>]*>/, stroke)].concat(kind === 'disconnect' ? [part(/<circle[^>]*cy="-12"[^>]*>/, fill), part(/<line[^>]*y1="-12"[^>]*>/, stroke)] : []), bottom: [part(/<line[^>]*y1="12"[^>]*>/, stroke)].concat(kind === 'disconnect' ? [part(/<circle[^>]*cy="12"[^>]*>/, fill)] : []) };
            });
            const bus = symbols('disconnect').filter(d => d.y < 145), far = symbols('disconnect').filter(d => d.y > 145), middle = symbols('breaker');
            assert(bus.length === 2 && far.length === 2 && middle.length === 2, `${where}: six switches`);
            [[bus, 'top', true], [bus, 'bottom', !s.disconnects], [middle, 'top', !s.disconnects], [middle, 'bottom', !s.breakers], [far, 'top', !s.breakers], [far, 'bottom', !s.breakers]].forEach(([set, end, live], k) =>
                ok(set.every(d => d[end].every(color => (color === HOT) === live)), `${where}: switch part ${k + 1} from the busbar should be drawn ${live ? 'live' : 'not live'}`));
            // Nobody stands near a line that has not been tested and grounded. Feet, at the person's own scale of 6 ft.
            const p = people(s.svg)[0], ft = p.h / 6, head = [p.x, p.y - p.h], arms = marks(s.svg, 'arm').map(a => [a.x2, a.y2]);
            if (!s.line || marks(s.svg, 'stick').length) ok([[[70, LINE], [260, LINE]], [[70, 220], [70, LINE]], [[260, 220], [260, LINE]]].every(([a, b]) => off(head, a, b) / ft > 10), `${where}: somebody is ${(off(head, [70, LINE], [260, LINE]) / ft).toFixed(1)} ft from the line`);
            if (i < 4) ok(p.x < 70 || p.x > 260, `${where}: the crew stands under the line`);
            // Tester and line clamp are reached with an insulated stick only.
            const tool = s.tester ? marks(s.svg, 'tester-' + s.tester)[0] : s.line && i === 8 ? marks(s.svg, 'clamp-line')[0] : null;
            if (tool) {
                const stick = one(s.svg, 'stick', where), [near_, far_] = [[stick.x1, stick.y1], [stick.x2, stick.y2]].sort((a, b) => offBox(a, tool) - offBox(b, tool));
                ok(offBox(near_, tool) < 3 && arms.length && arms.every(a => apart(a, far_) < 3 && offBox(a, tool) / ft > 4), `${where}: the tool has to be held by a stick, not by hand`);
            }
        });
        const says = (i, ...p) => has(state[i].text, p, `27-14 step ${i + 1}`), label = (i, p) => has(words(steps[i].svg), [p], `27-14 step ${i + 1}`);
        says(0, /written, reviewed, sequenced/, /authorised switching operator/, /Not improvised/); says(1, /interrupt/, /nothing keeps it off and nobody has tested it/); says(2, /breakers on local control, so no remote signal can close them\. Only then open the disconnects/, /visible break/, /not built to interrupt load current/, /sustained arc/);
        says(3, /before anyone tests or touches/, /inoperable/, /recloser/, /unless its design does not allow/, /system operator then gives the clearance to one named person in charge/); says(5, /rated tester/, /Test every phase conductor, with the tester on an insulated stick/); [7, 8].forEach(i => says(i, /Ground and short all three phases/, /Treat any conductor not grounded here as live/)); state.forEach((s, i) => ok(/one line stands for three phases/.test(words(s.svg)), `27-14 step ${i + 1}: the picture does not say that one line stands for three phases`)); label(6, /tested: no voltage/);
        says(7, /earth end first/i, /no dangerous voltage difference/, /available fault current for the full clearing time/); says(8, /live-line tool/, /tested and grounded/);
        // The earth end goes to the steel where the work is; its other end hangs free, well away from the line.
        const free = marks(state[7].svg, 'clamp-line')[0]; ok(free && free.y - LINE > 25, '27-14: in the first grounding step the line end has to hang free');
        // Undoing: people, grounds, clearance, tags, switch (1910.269(m)(3)(x) to (xiii)); line end of the ground first (1910.269(n)(6)(ii)).
        const undo = /tell the crew, people clear, grounds off.*?line end first.*?then the earth end.*?person in charge releases the clearance, tags and locks off, close the disconnects, then the breakers last/; gone(html, [/then switch\b/], '27-14');
        says(9, undo, /Stand on the bonded structure or mat, not on the soil/);
        // At work, the hand and the feet are on one net: line, lead, bond, structure, platform (Appendix C, III.C).
        // The ground is one short cable between the line and the steel beside the worker (1910.269(n)(3), Appendix C, III.D.2), not one that starts at the foot of the tower.
        const s = state[9].svg, tower = corners(/data-art="mast"><path d="([^"]*)"/.exec(s)[1]), man = people(s)[0], soil = one(s, 'ground', '27-14 work').y1, reach = marks(s, 'arm');
        const steel = (x, y) => { const k = (tower[0][1] - y) / (tower[0][1] - tower[1][1]), at = (a, b) => a + (b - a) * k; return x > at(tower[0][0], tower[1][0]) - 1.5 && x < at(tower[3][0], tower[2][0]) + 1.5; };
        state.slice(7).forEach((step, i) => {
            const where = `27-14 step ${i + 8}`, who = people(step.svg)[0], ft = who.h / 6, deck = one(step.svg, 'platform', where), box = one(step.svg, 'clamp-earth', where), at = [box.x + box.width / 2, box.y + box.height / 2];
            ok(steel(...at), `${where}: the earth end is not on the steel of the tower`); bigger((soil - at[1]) / ft, 12, `${where}: the earth end is down at the tower foot, ft`); ok(Math.abs(at[1] - who.y) / ft < 6, `${where}: the earth end is not beside the worker`);
            ok(Math.abs(who.y - deck.y1) < 1 && who.x > deck.x1 && who.x < deck.x2 && steel(deck.x2, deck.y2), `${where}: the worker does not stand on something joined to the structure`); bigger((soil - who.y) / ft, 10, `${where}: feet off the soil, ft`);
            if (!i) return;
            const line = one(step.svg, 'clamp-line', where), ends = (/<path[^>]*data-mark="cable"[^>]*>/.exec(step.svg) || [''])[0].match(/[-\d.]+ [-\d.]+(?=[ "])/g).map(p => p.split(' ').map(Number)), a = ends[0], b = ends[ends.length - 1];
            ok(offBox(a, box) < 1 && offBox(b, line) < 1, `${where}: the cable does not join the steel to the line`); ok(apart(a, b) / ft < 12, `${where}: the ground cable is ${(apart(a, b) / ft).toFixed(1)} ft long, not short`);
            has(words(step.svg), [/short cable at the work/], where);
        });
        says(7, /short cable to the earthed tower steel, at the height of the work/); says(8, /stand on the bonded tower, not on the soil/); ok(reach.length && reach.every(a => Math.abs(a.y2 - LINE) < 4 && a.x2 > 70 && a.x2 < 260), '27-14: the hand is on the line');
        // The folded list says the same, and is the only place for the exception at 600 V or less.
        const list = plain(/<ol id="deenergise">[\s\S]*?<\/details>/.exec(html)[0]);
        has(list, [/Test every phase conductor, with the tester on an insulated stick/, /Ground and short all three phases\. Treat any conductor not grounded here as live/, /earth end first, to the structure where the work is, then the line end with a live-line tool/, /next put it on local control, so that no remote signal can close it; only then the disconnect switch/, /People on the ground stay far enough from the tower/, /600 V or less/, /system operator then gives the clearance to one named person in charge/, undo], '27-14 folded list');
        ok(!/600 V/.test(state.map(x => x.text).join()), '27-14: the 600 V exception belongs in the folded list'); has(list, [/Only that person may release the clearance, unless it has been formally handed over/], '27-14 folded list'); gone(html, [/confirmed-dead/, /Nobody else may release/], '27-14'); breakers(page14, '14', [19, 3]); voltmeters(html, page14, '14', ['Coupling by the magnetic field']);
        // A line that carries an induced voltage is switched off, not dead.
        page14.hosts.induced.forEach(p => gone(`${p.title} ${p.text} ${p.svg}`, [/\bdead\b/i, /de-energised/i], `27-14 ${p.title}`)); gone(html, [/dead (line|conductor)/i, /(no|without( a| any)?|zero) burden/i], '27-14'); ok(page14.hosts.induced.slice(1).every(p => /switched-off line/.test(words(p.svg))), '27-14 induced: the switched-off line has its name');
        // The two charts, for every choice in their menus and the ends and the middle of their sliders.
        const lift = readable('14', 'mad-canvas', every(['mad-v', [15, 46, 69, 138, 230, 345, 500, 765]], ['mad-who', ['qualified', 'other', 'crane']]));
        for (const shown of [720, 340]) for (const who of ['qualified', 'other', 'crane']) ok(['crane', 'load'].every(s => lift(shown, { 'mad-v': 138, 'mad-who': who }).labels.some(t => t.s === s) === (who === 'crane')), `27-14 mad-canvas, ${who}: the crane and its load need their names`);
        for (const shown of [720, 340]) ok(lift(shown, { 'mad-v': 138, 'mad-who': 'other' }).dashed >= 1, `27-14 mad-canvas at ${shown}: the line from the conductor to the ground is drawn as a solid post`);
        has(html, [/The distance counts in every direction/, /1910\.333 Table S-5 applies: 4 ft 6 in at 138 kV/], '27-14 mad-canvas');
        const arcs = readable('14', 'af-canvas', every(['af-base', [0.1, 3.5, 40]], ['af-t0', [1, 6, 60]], ['af-t1', [1, 30, 120]], ['af-eq', ['air', 'panel', 'switchgear']]));
        has(arcs(340, { 'af-base': 3.5, 'af-t0': 6, 'af-t1': 30, 'af-eq': 'switchgear' }).labels.map(t => t.s).join(' '), [/12\.4 ft/, /24 in for switchgear, else 18 in/, /17\.5 cal/, /Low-voltage example/], '27-14 af-canvas on a phone'); has(arcs(720, { 'af-base': 3.5, 'af-t0': 6, 'af-t1': 30, 'af-eq': 'switchgear' }).labels.map(t => t.s).join(' '), [/Low-voltage example/], '27-14 af-canvas');
        gone(html, [/crew holds the clearance/, /line is dead now/, /proved dead/], '27-14');
        saysScale(page14, '14'); ok(/not to scale/.test(words(draw('mad-conditions', /3,000 ft/))), '27-14: altitude panel, not to scale');
    }
    {   // The grounds: solve both circuits for the voltage across the worker. The worker is 1,000 ohm (1910.269 Appendix C).
        const c = circuits(html), bracket = c['Bracket grounds'], single = c['Single-point grounding'];
        assert(bracket && single, '27-14: both grounding circuits');
        for (const [cable, earth] of [[0.001, 1], [0.002, 10], [0.01, 50]]) {
            const v = { 'accidental supply': ['V', 8000], 'line': ['R', 2], 'worker': ['R', 1000], 'ground cable': ['R', cable], 'ground cable 2': ['R', cable], 'earth': ['R', earth], 'earth 2': ['R', earth] };
            const a = solve(bracket, by(v)).worker.volts, b = solve(single, by(v)).worker.volts;
            near(a, 8000 * (earth / 2) / (2 + earth / 2), 60, `27-14 bracket grounds, earth ${earth} ohm`); near(b, 8000 / (2 + earth) * cable, 0.5, `27-14 single point, earth ${earth} ohm`);
            bigger(a, 100 * b, '27-14: bracket grounds leave far more across the worker');
        }
        has(page14.words, [/current × earth/, /current × cable/], '27-14 grounds');
        // What each node is. The one between cable and earth path is the structure, under the worker's feet; the symbol is earth some way off.
        const at_work = draw('ground-where', /at the work/), apart_ = draw('ground-where', /each side/), node = single.dots[2], close = (svg, text, p, d) => ok(labels(svg).some(t => text.test(t.s) && apart([t.x, t.y], p) < d), `27-14 grounds: no label ${text} near ${p}`);
        close(at_work, /^structure/, node, 60); close(at_work, /earth, far away/, [125, 225], 40); const feet = people(at_work)[0]; near(feet.y, node[1], 1.5, '27-14 grounds: the worker stands on the structure');
        ok(bracket.dots.some(d => d[0] === 265 && d[1] === 50), '27-14 grounds: the second set needs its junction dot'); close(apart_, /second set/, [265, 50], 45); close(apart_, /earth/, [265, 225], 40); close(apart_, /earth/, [95, 225], 40);
        // Induced voltage: a divider of two capacitances, gone when the line is grounded.
        const field = c['Coupling by the electric field'], at = solve(field, by({ 'live line': ['V', 80000], 'between lines': ['C', 2e-9], 'to ground': ['C', 8e-9] }));
        near(at['to ground'].volts, 16000, 1, '27-14: capacitive divider');
        // Backfeed: the generator reaches the line through the transformer, with the station breaker open.
        const back = c['Backfeed from a customer generator'], kinds = back.parts.map(p => p.key);
        checked++; assert(kinds.includes('generator') && kinds.includes('xfmr_2w') && kinds.includes('breaker'), '27-14: backfeed parts');
        assert.deepStrictEqual(page14.find('goes-wrong', /Backfeed/).svg.match(/data-mark="(breaker-open|breaker-closed)"/g), ['data-mark="breaker-open"'], '27-14: the station breaker stands open while the line is live');
    }
    {   // Gloves: 1910.137 Table I-4, and the class picked for 12.47 kV.
        const svg = draw('glove-bars'), bars = marks(svg, 'glove'), right = one(svg, 'phases', '27-14 gloves').x1 - bars[0].x, wrong = one(svg, 'to-ground', '27-14 gloves').x1 - bars[0].x, limit = [500, 1000, 7500, 17000, 26500, 36000], k = bars[5].width / 36000;
        assert.strictEqual(bars.length, 6, '27-14: six glove classes'); limit.forEach((v, i) => near(bars[i].width / k, v, 5, `27-14 glove bar ${i}`));
        near(right / k, 12470, 10, '27-14: line at 12.47 kV'); near(wrong / k, 12470 / Math.sqrt(3), 10, '27-14: line at 7.2 kV');
        checked++; assert.strictEqual(limit.findIndex(v => v >= right / k), 3, '27-14: 12.47 kV asks for Class 2'); assert.strictEqual(limit.findIndex(v => v >= wrong / k), 2, '27-14: the voltage to ground would pick Class 1');
        const share = draw('goes-wrong', /Overhead lines first/), whole = one(share, 'all', '27-14 share').width;
        near(one(share, 'overhead', '27-14 share').width / whole * 100, 42.8, 0.05, '27-14: share drawn, overhead lines'); near(one(share, 'others', '27-14 share').width / whole * 100, 70, 0.05, '27-14: share drawn, other occupations');
        // Rubber gloves: sleeves as well, with both conditions of the exception (1910.269(l)(4)(i)).
        const worn = draw('energised-ways', /Rubber gloves/), arms = marks(worn, 'arm'), sleeves = marks(worn, 'sleeve'); ok(arms.length === 2 && sleeves.length === 2 && sleeves.every((s, i) => wide(s) / wide(arms[i]) > 0.6), '27-14: a sleeve on each arm');
        const cuffs = marks(worn, 'cuff'), under = (p, m) => off(p, [m.x1, m.y1], [m.x2, m.y2]) <= 0.5; ok(cuffs.length === 2, `27-14 gloves: ${cuffs.length} cuffs`);
        arms.forEach((a, i) => { for (let t = 0.1; t <= 1; t += 0.02) { const p = [a.x1 + (a.x2 - a.x1) * t, a.y1 + (a.y2 - a.y1) * t]; ok([...sleeves, ...cuffs].some(m => under(p, m)), `27-14 gloves: arm ${i + 1} is bare ${Math.round(100 * t)} % of the way to the hand`); } });
        sleeves.forEach((s, i) => { const c = cuffs[i], end = [s.x2, s.y2]; ok(under(end, c) && Math.min(apart(end, [c.x1, c.y1]), apart(end, [c.x2, c.y2])) > 4 && c['stroke-width'] > s['stroke-width'] && worn.lastIndexOf('data-mark="sleeve"') < worn.indexOf('data-mark="cuff"'), `27-14 gloves: sleeve ${i + 1} does not run under its cuff`); });
        has(plain(page14.find('energised-ways', /Rubber gloves/).text), [/sleeves are worn too, unless the other exposed live parts have been insulated from the worker/, /upper arms clear/], '27-14 sleeves'); has(words(worn), [/rubber gloves and sleeves/, /leather over the gloves/], '27-14 sleeves'); has(plain(page14.find('energised-ways', /Rubber gloves/).text), [/Leather protectors go over it, with few exceptions/], '27-14 gloves, 1910.137(c)(2)(vii)');
        // Bare hand: the steel overhead is nearer than the tower leg, so it is marked too.
        const bare = draw('energised-ways', /Bare hand/), up = one(bare, 'to-crossarm', '27-14 bare hand'), leg = one(bare, 'to-leg', '27-14 bare hand'), bar = one(bare, 'crossarm', '27-14 bare hand'), hands = marks(bare, 'arm').map(a => a.y2);
        near(Math.min(up.y1, up.y2), bar.y1, 3, '27-14: up to the crossarm'); near(Math.max(up.y1, up.y2), Math.min(...hands), 5, '27-14: from the hands'); bigger(wide(leg), wide(up), '27-14: the crossarm is nearer than the leg'); has(words(bare), [/crossarm/], '27-14 bare hand'); has(plain(page14.find('energised-ways', /Bare hand/).text), [/nearest steel here is the crossarm overhead/, /Before the boom goes up, the truck body is grounded, or barricaded and treated as live/], '27-14 bare hand, 1910.269(q)(3)(xii)'); has(words(bare), [/truck body grounded/], '27-14 bare hand');
        // Downed conductor: no distance is given, so the arrow is broken and says so.
        const down = draw('goes-wrong', /Downed/); ok(marks(down, 'away').length === 2 && marks(down, 'break').length === 2, '27-14: the stay-away arrow has to be broken'); has(words(down), [/not to scale/], '27-14 downed'); ok(!/\d+ ?(ft|m)\b/.test(words(down)), '27-14: no source for a distance to a downed conductor');
        // The backfed line is live up to the open breaker.
        ok(/cm-breaker"[^>]*>(?:(?!<\/g>)[\s\S])*<line[^>]*stroke="#fb7185"[^>]*y1="12"/.test(page14.find('goes-wrong', /Backfeed/).svg), '27-14: the line side of the station breaker is live');
        has(page14.words, [/grounded objects/, /next phase/, /certified to shut down/, /test and ground all the same/, /call the utility/, /improperly interlocked/], '27-14 pictures');
    }
    {   // Each picture has to make sense by itself: who and what a distance is for, what a mark means, and nothing that could be read as safe.
        const note = id => plain((new RegExp(`id="${id}"></div>\\s*<p class="fig-note">([\\s\\S]*?)</p>`).exec(html) || [])[1] || ''), beside = (host, title, text, p, d) => ok(labels(draw(host, title)).some(t => text.test(t.s) && apart([t.x, t.y], p) < d), `27-14 ${host} ${title}: no label ${text} near ${p}`);
        const said = words(draw('af-two')), [, shock, volts] = /shock: approach distance ([\d.]+) ft for a qualified worker at (\d+) V/.exec(said) || [], kv = volts / 1000;
        const band = table.find(r => { const m = /^([\d.]+)-([\d.]+) kV/.exec(r[0]); return m && +m[1] <= kv && kv <= +m[2]; }); ok(band && parseFloat(band[1]) === Number(shock) && parseFloat(band[2]) === Number(shock), `27-14 af-two: ${shock} ft at ${volts} V, for a qualified worker, is not what the table says`);
        has(said, [/open 480 V switchgear/, /worker in arc-rated clothing/, /everyone else/], '27-14 af-two'); has(note('af-two'), [/open 480 V switchgear, to scale/, /Inside the red zone an arc can burn you, even where you are too far away for a shock/], '27-14 af-two, caption');
        has(words(draw('glove-bars')), [/example: 12\.47 kV \(between phases\)/, /not 7\.2 kV \(to ground\)/], '27-14 gloves'); has(note('glove-bars'), [/highest voltage between phases that the glove class may be used on/, /Example: a 12\.47 kV line needs Class 2 or higher/], '27-14 gloves, caption');
        const enough = Number((/Above (\d+) kV, Class 2 is no longer enough/.exec(note('glove-bars')) || [])[1]), class2 = rows(html, 'glove-table').find(r => r[0] === '2'); ok(enough * 1000 === Number(class2[1].replace(/\D/g, '')), `27-14 gloves: Class 2 ends at ${class2[1]}, the caption says ${enough} kV`);
        has(plain(page14.find('goes-wrong', /Downed/).text), [/can still be live, or become live again without warning, and the ground around it can be live too/, /Stay well away and call the utility/], '27-14 downed'); beside('goes-wrong', /Downed/, /the ground here can be live too/, [150, 158], 45); ok(html.includes('https://www.osha.gov/sites/default/files/publications/downed_electrical_wires.pdf'), '27-14: no source for the live ground');
        const gaps = draw('mad-why', /weaker/), dots = marks(gaps, 'row'); [[242, 3], [362, 4], [800, 7]].forEach(([line, i]) => beside('mad-why', /weaker/, new RegExp(`^${line} kV line$`), [dots[i].cx, dots[i].cy], 30)); ok(!labels(gaps).some(t => /^\d+ kV$/.test(t.s) && t.s !== '635 kV'), '27-14 mad-why 3: a kV label that does not say which voltage'); has(words(gaps), [/air gap, without the 0\.31 m to move/, /surge peak to ground, kV/], '27-14 mad-why 3'); has(note('mad-why'), [/[Ee]ach dot is one row of the table, placed at the surge peak that it must survive/], '27-14 mad-why 3');
        has(words(draw('mad-bars')), [/qualified workers only/, /line voltage, phase to phase/, /distance, ft to ground \/ between phases/], '27-14 bars'); has(words(draw('mad-conditions', /gap between phases/)), [/two live phases/, /the printed distance does not cover these/], '27-14 conditions');
        has(words(draw('mad-why', /surge/i)), [/red: the surge/, /dashed: normal peak voltage/], '27-14 mad-why 1'); has(words(draw('mad-why', /room to move/)), [/\blive\b/, /0\.31 m to move/, /0\.982 m gap/], '27-14 mad-why 2'); { const sum = /= ([\d.]+) m of air\. Add ([\d.]+) m .*?: ([\d.]+) m/.exec(plain(page14.find('mad-why', /room to move/).text)); ok(sum && Math.ceil(Math.round((+sum[1] + +sum[2]) * 1e6) / 1e4) / 100 === +sum[3], `27-14 mad-why 2: the printed numbers do not add up: ${sum && sum.slice(1)}`); } has(plain(page14.find('mad-why', /weaker/).text), [/distance by a factor of 1\.7, the 0\.31 m included/], '27-14 mad-why 3'); has(note('mad-why'), [/0\.011 is feet of air per kilovolt to ground, before the surge factor/, /0\.3048 turns feet into metres/], '27-14 mad-why 2');
        has(plain(page14.find('af-ways', /Calculate/).text), [/PPE \(personal protective equipment\)/], '27-14 af-ways'); has(t, [/National Electrical Safety Code \(NESC\)/], '27-14');
        // Live-line work: reclosing off and tagged, OSHA 1910.269(q)(3)(v) and Appendix B IV.F.
        has(t, [/automatic reclosing on the breakers that protect it is switched off and tagged/, /OSHA 1910\.269\(q\)\(3\)\(v\)/], '27-14 live work'); has(note('af-time'), [/The same arc, cleared after 6 cycles and after 30\. The longer it burns, the more heat reaches the worker/], '27-14 af-time');
        page14.hosts['deenergise-steps'].slice(4, 7).forEach((s, i) => ok(labels(s.svg).some(t => t.s === 'tester'), `27-14 step ${i + 5}: the tester has no name`)); has(plain(page14.hosts['deenergise-steps'][2].text), [/Built-in locks, called interlocks, enforce this order/], '27-14 step 3');
        has(words(draw('ground-where', /at the work/)), [/voltage across the worker: current × cable, small/], '27-14 grounds'); has(words(draw('ground-where', /each side/)), [/voltage across the worker: current × earth path/], '27-14 grounds'); [/at the work/, /each side/].forEach(p => beside('ground-where', p, /^line$/, [60, 50], 25)); gone(html, [/the worker sees/i, /remote earth/], '27-14 grounds');
        has(words(draw('induced', /side by side/)), [/\bfields\b/], '27-14 induced'); beside('induced', /magnetic/, /^load$/, [275, 75], 40); has(words(draw('energised-ways', /Bare hand/)), [/worker at line voltage/], '27-14 bare hand'); beside('goes-wrong', /out of order/, /^load current$/, [125, 70], 30); has(words(draw('goes-wrong', /Backfeed/)), [/house generator: nothing keeps it off the grid/], '27-14 backfeed');
    }
}

// ---------- 27-19 ----------
{
    const html = read('19'), page19 = pictures('19'), t = plain(html) + ' ' + page19.words;
    // 1910.335(a)(1)(iv): nonconductive head protection. Gloves and protectors are 1910.137, not 1910.335.
    has(t, [/a nonconductive hard hat \(OSHA 1910\.335\)/, /leather protectors, a nonconductive hard hat, insulated tools/, /nonconductive head protection, eye and face protection/, /protector gloves worn over rubber insulating gloves/], '27-19 1910.335');
    gone(t, [/Gloves, face protection and insulated tools\./, /insulated tools,? rated for the voltage/], '27-19 1910.335');
    const page = new Function(region(html, 'meter') + '\nreturn { IMPULSE: IMPULSE, ZSRC: ZSRC, testPower: testPower };')();
    const volts = { 600: [4000, 6000, 8000], 1000: [6000, 8000, 12000] }, ohms = [12, 2, 2];
    const table = rows(html, 'cat-table');
    assert.strictEqual(table.length, 3, '27-19: only the confirmed 600 V and 1000 V rows, and the impedance');
    [600, 1000].forEach((v, i) => table[i].slice(1).forEach((c, j) => {
        near(Number(c.replace(/[^\d]/g, '')), volts[v][j], 0, `27-19 CAT ${j + 2} ${v} V`);
        near(page.IMPULSE[j + 2][v], volts[v][j], 0, `27-19 script CAT ${j + 2} ${v} V`);
    }));
    ohms.forEach((z, j) => { near(Number(/\d+/.exec(table[2][j + 1])[0]), z, 0, '27-19 impedance'); near(page.ZSRC[j + 2], z, 0, '27-19 script impedance'); });
    near(page.testPower(3, 600) / page.testPower(2, 1000), 6, 1e-9, '27-19: CAT III 600 V against CAT II 1000 V');
    near(page.testPower(4, 1000), 12000 * 12000 / 2, 1e-6, '27-19 available power');
    gone(html, [/thirty-six/, /adopted by reference/, /20&nbsp;kA|20 kA/, /fatalit|killed people/, /all of them agree/, /zero risk/, /single most common/,
        /commonest cause/, /most common way/, /<th>CAT I<\/th>/, /option value="1">/, /CAT I territory|Everything is CAT I\b/, /hasI \* hasI/], '27-19');
    // The R-L load in Circuit Toy: 10 ohm and 26.5 mH at 60 Hz, corrected with 120 uF.
    const w = 2 * Math.PI * 60, xl = w * 26.5e-3, z2 = 100 + xl * xl;
    const lag = /lag shrink from 45° to about (\d+)°/.exec(t), exact = /exact value is (\d+) µF/.exec(t);
    assert(lag && exact, '27-19: what the capacitor leaves behind');
    near(Number(lag[1]), Math.atan((xl / z2 - w * 120e-6) / (10 / z2)) * 180 / Math.PI, 0.5, '27-19 remaining lag');
    near(Number(exact[1]), xl / z2 / w * 1e6, 0.5, '27-19 exact capacitor');
    has(t, [/one tenth of the current/, /440 mA fuse rated to interrupt 10 kA and an 11 A fuse rated for 17 kA/], '27-19');
    gone(html, [/scaled by 10/, /lag collapse/], '27-19');
    // Things a reader could build or touch.
    has(html, [/non-polarised capacitor rated for AC/, /rated 15 W or more/, /ready-made line splitter/, /most modern adapters/], '27-19');
    gone(html, [/split extension lead/, /touching both is exactly as bad/, /500 A through the instrument/], '27-19');
    checked++; assert.strictEqual((html.match(/earthed again/g) || []).length, 2, '27-19: clipping on an earthed scope undoes the isolation');
    has(t, [/more than 10 m \(30 ft\) from/], '27-19');
    // The meter check, run with every meter at every location.
    const run = render(path.join(root, 'lessons/module-27/lesson-19.html'));
    const el = id => run.document.getElementById(id), fire = id => { for (const type of ['input', 'change']) for (const fn of el(id)._listeners.get(type) || []) fn(); };
    const meters = [...html.matchAll(/<option value="([1-4])-(600|1000)"/g)].map(m => [Number(m[1]), Number(m[2])]);
    assert(meters.length >= 6, '27-19: meters to choose from');
    for (const cat of [2, 3, 4]) for (const volts of [600, 1000]) for (const [mCat, mV] of meters) {
        el('ms-cat').value = String(cat); el('ms-v').value = String(volts); el('ms-meter').value = `${mCat}-${mV}`; fire('ms-meter');
        const fits = mCat >= cat && mV >= volts, where = `CAT ${mCat} ${mV} V at CAT ${cat} ${volts} V`;
        const verdict = el('ms-verdict').textContent, power = el('ms-e').textContent, note = el('ms-note').textContent;
        checked += 3;
        assert.strictEqual(verdict, fits ? 'ADEQUATE' : 'DO NOT USE', where);
        assert(fits || /TOO WEAK|not rated/.test(power), `${where}: "${power}" reads like approval`);
        assert(!/[:,] and this|\. [a-z]/.test(note), `${where}: broken sentence: ${note}`);
        const same = /through (\d+) Ω where.*through (\d+) Ω/.exec(note);
        assert(!same || same[1] !== same[2], `${where}: the note contrasts two equal impedances`);
    }
    has(t, [/six times the current/, /six times the available power/, /no longer/i, /1910\.333/], '27-19');
    ['standardinterpretations/2006-10-18', '1910/1910.333', 'IEC-61010-2-030-2017.pdf', '1910/1910.269'].forEach(s => { checked++; assert(html.includes(s), `27-19: no link to ${s}`); });


    // ---------- The pictures of 27-19 ----------
    const c = circuits(html), draw = (host, title) => title ? page19.find(host, title).svg : page19.hosts[host][0].svg;
    {   // The same 6,000 V impulse through 12 and through 2 ohm, with the meter flashed over (a short).
        const amps = [['CAT II 1000 V test', /CAT II 1000/, 12], ['CAT III 600 V test', /CAT III 600/, 2]].map(([title, panel, ohms]) => {
            const d = c[title]; assert(d, `27-19: no circuit ${title}`);
            const label = words(draw('cat-test', panel)), volts = Number(/([\d,]+) V/.exec(label)[1].replace(',', '')), z = Number(/(\d+) Ω/.exec(label)[1]), shown = Number(/([\d,]+) A\b/.exec(label)[1].replace(',', ''));
            near(z, ohms, 0, `27-19 ${title}, ohms`); near(volts, page.IMPULSE[ohms === 12 ? 2 : 3][ohms === 12 ? 1000 : 600], 0, `27-19 ${title}, volts`);
            const i = solve(d, by({ impulse: ['V', volts], 'test source': ['R', z], meter: ['R', 1e-6] }))['test source'].amps;
            near(shown, i, 1, `27-19 ${title}, amps printed`);
            return { i, bar: one(draw('cat-test', panel), 'power', '27-19 power').width };
        });
        near(amps[1].i / amps[0].i, 6, 0.001, '27-19: current ratio'); near(amps[1].bar / amps[0].bar, 6, 0.001, '27-19: power bars');
    }
    {   // Where each category lies, from the pole to the plug (Fluke, Table 1).
        const svg = draw('cat-map'), zone = n => { const z = one(svg, 'zone-' + n, '27-19 map'); return [z.x, z.x + z.width]; }, spot = n => one(svg, 'spot-' + n, '27-19 map').cx;
        const inside = (thing, n) => { checked++; const [a, b] = zone(n), x = spot(thing); assert(x > a && x < b, `27-19: ${thing} is not drawn in zone ${n}`); };
        [['drop', '4'], ['meter', '4'], ['run', '4'], ['main', '4'], ['panel', '3'], ['motor', '3'], ['wiring', '3'], ['socket', '2'], ['appliance', '2'], ['bench', '0']].forEach(x => inside(...x));
        checked++; assert(['4', '3', '2', '0'].every((n, i, all) => i === 0 || Math.abs(zone(n)[0] - zone(all[i - 1])[1]) < 1), '27-19: zones must meet, in order');
        has(words(svg), [/CAT IV.*CAT III.*CAT II/, /from CAT III.*over 10 m \(30 ft\)/, /from CAT IV.*over 20 m \(60 ft\)/, /not to scale/, /main breaker/], '27-19 map');
        for (const [mark, from, label] of [['from-cat3', 'panel', /^over 10 m \(30 ft\)$/], ['from-cat4', 'breaker', /^over 20 m \(60 ft\)$/]]) {
            const d = one(svg, mark, '27-19 map'), box = one(svg, 'main-breaker', '27-19 map'), start = from === 'panel' ? spot('panel') : box.x + box.width / 2, said = labels(svg).filter(t => label.test(t.s));
            near(d.x1, start, 1, `27-19 map, ${mark}: start`); near(d.x2, spot('socket'), 1, `27-19 map, ${mark}: end`); ok(said.length === 1 && said[0].y > d.y1 && said[0].y - d.y1 < 25 && said[0].x > d.x1 && said[0].x < d.x2, `27-19 map, ${mark}: its length is not written at it`);
        }
        has(plain(html), [/more than 10 m \(30 ft\) from a CAT III source/, /more than 20 m \(60 ft\) from a CAT IV source/], '27-19 map');
        // The main breaker and what feeds it belong to CAT IV, so the line falls inside the panel, behind the breaker.
        const cabinet = one(svg, 'panel', '27-19 map'), main = one(svg, 'main-breaker', '27-19 map'), edge = zone('4')[1]; ok(edge > cabinet.x && edge < cabinet.x + cabinet.width && main.x >= cabinet.x && main.x + main.width <= edge, '27-19: CAT IV runs up to and through the main breaker');
        const slash = one(svg, 'main-breaker-closed', '27-19 map'), dot = one(svg, 'spot-main', '27-19 map'); ok(main.stroke === page19.ink.hot && main.fill === page19.ink.bg && slash.stroke === page19.ink.hot, '27-19 map: the main breaker is a filled block');
        near(slash.x1, main.x, 0.1, '27-19 slash'); near(slash.y1, main.y, 0.1, '27-19 slash'); near(slash.x2, main.x + main.width, 0.1, '27-19 slash'); near(slash.y2, main.y + main.height, 0.1, '27-19 slash'); ok(offBox([dot.cx, dot.cy], main) > dot.r && dot.cx > cabinet.x, '27-19 map: the dot hides the main breaker');
        has(plain(html), [/main breaker and its incoming terminals are still CAT IV/], '27-19 map');
        saysScale(page19, '19'); ok(/not to scale/.test(words(draw('kit-parts', /leads/i))), '27-19: probe tip, not to scale');
        // Same volts: the fault current leaves the 600 V bus, and the bus has its name on it.
        const bus = c['600 V bus at a service entrance'].parts.find(p => p.label === '600 V bus'), heavy = draw('same-volts', /service entrance/), out = corners(one(heavy, 'bus-current', '27-19 same volts').d); ok(bus && bus.key === 'busbar', '27-19: no 600 V bus in the circuit');
        ok(Math.abs(out[0][0] - bus.x) < 8 && Math.max(...out.map(p => p[0])) > bus.x + 30, '27-19: the current arrow starts at the 600 V bus'); ok(labels(heavy).some(t => /600 V bus/.test(t.s) && Math.abs(t.x - bus.x) < 30 && Math.abs(t.y - bus.y) < 75), '27-19: label on the 600 V bus');
    }
    {   // Meter jacks: 240 V behind 0.05 ohm, a 10 ohm load, a milliohm shunt.
        const v = { '240 V': ['V', 240], 'source and leads': ['R', 0.05], load: ['R', 10], fuse: ['R', 1e-3], shunt: ['R', 5e-3], 'high resistance': ['R', 1e7], 'low resistance': ['R', 1e4] };
        const volts = solve(c['Volts jack across the circuit'], by(v)), right = solve(c['Amps jack in series with the load'], by(v)), wrong = solve(c['Amps jack across the supply'], by(v));
        bigger(1e-3, volts['high resistance'].amps, '27-19: volts jack takes next to nothing'); near(volts.load.volts, 240, 2, '27-19: the load still gets its voltage');
        near(right.shunt.amps, right.load.amps, 1e-6, '27-19: the shunt carries the load current'); near(right.shunt.amps, 23.9, 0.1, '27-19: and the load limits it');
        bigger(wrong.shunt.amps, 4000, '27-19: across the supply it is a short circuit'); bigger(wrong.shunt.amps, 100 * right.shunt.amps, '27-19: short against load current');
    }
    {   // The oscilloscope. The case is metal, so it joins whatever touches it. The person is 1,000 ohm.
        const v = { mains: ['V', 120], wiring: ['R', 0.05], load: ['R', 50], person: ['R', 1000] }, metal = { metal: ['scope'] };
        bigger(solve(c['Scope earthed, clip on the live conductor'], by(v), metal).wiring.amps, 1000, '27-19: clip on live is a short circuit');
        // The earth pin is a conductor from the case to earth, not a resistor, and the wiring that is live looks the same in every picture.
        const earthedScope = c['Scope earthed, clip on the live conductor'], pin_ = one(draw('scope-wrong', /in place/), 'earth-pin', '27-19 scope'); assert.deepStrictEqual(earthedScope.parts.filter(p => p.key === 'resistor').map(p => p.label).sort(), ['load', 'wiring'], '27-19 scope: only the wiring and the load are resistances'); ok(earthedScope.parts.some(p => p.key === 'ground' && p.x === pin_.x2 && p.y - pin_.y2 <= 10) && earthedScope.blocks[0].y + earthedScope.blocks[0].h / 2 === pin_.y1, '27-19 scope: the earth pin joins the case to earth');
        ['Scope earthed, clip on the live conductor', 'Earth pin lifted', 'Differential probe'].forEach(k => ok(c[k].parts.find(p => p.label === 'wiring').color === page19.ink.hot, `27-19 ${k}: the live wiring is not red`));
        { const open_ = draw('scope-wrong', /lifted/i), flow_ = one(open_, 'through-person', '27-19 scope'), body_ = c['Earth pin lifted'].parts.find(p => p.label === 'person'); ok(flow_.y2 - flow_.y1 > 25 && Math.abs(flow_.x1 - body_.x) < 25 && /marker|<polygon/.test(open_), '27-19 scope: no arrow for the current through the person'); has(words(open_), [/current through person/], '27-19 scope'); }
        const lifted = solve(c['Earth pin lifted'], by(v), metal); near(lifted.person.volts, 120, 1, '27-19: lifted pin puts the mains across the person'); near(lifted.wiring.amps - lifted.load.amps, 0.12, 0.02, '27-19: and nothing large flows to trip a breaker');
        const open = draw('scope-wrong', /lifted/i), ends = k => [...(new RegExp(`<path[^>]*data-mark="${k}"[^>]*>`).exec(open) || [''])[0].matchAll(/[ML] ([\d.]+) ([\d.]+)/g)].map(m => [+m[1], +m[2]]);
        const stub = ends('pin-stub'), earth = ends('pin-earth'); checked++; assert(stub.length === 2 && earth.length === 2 && stub[0][0] === earth[0][0] && earth[0][1] - stub[1][1] >= 12, '27-19: the lifted earth pin is drawn as an open gap');
        const iso = solve(c['Isolation transformer, nothing earthed'], by({ mains: ['V', 120], 'isolation transformer': ['T', 1], load: ['R', 50], person: ['R', 1000] })); near(iso.load.volts, 120, 0.1, '27-19: the isolated load still works'); near(iso.person.volts, 120, 0.1, '27-19: both hands on an isolated circuit still get the full voltage');
        const bare = c['Isolation transformer, nothing earthed'], probed = { ...bare, parts: [...bare.parts, { key: 'resistor', x: 160, y: 200, rotate: 90, label: 'probe ground' }, { key: 'ground', x: 160, y: 235 }], wires: [...bare.wires, [[160, 160], [160, 175]]] };
        near(solve(probed, by({ mains: ['V', 120], 'isolation transformer': ['T', 1], load: ['R', 50], person: ['R', 1000], 'probe ground': ['R', 0.01] }))['probe ground'].amps, 0, 1e-6, '27-19: an earthed probe ground on the isolated side makes no fault path');
        const clipped = solve(c['Isolation transformer, earthed scope clipped on'], by({ mains: ['V', 120], 'isolation transformer': ['T', 1], load: ['R', 50], person: ['R', 1000] }), metal); near(clipped.person.volts, 120, 1, '27-19: the clip brings the hazard back');
        const diff = solve(c['Differential probe'], by(v), metal); near(diff.wiring.amps, diff.load.amps, 1e-9, '27-19: a differential probe adds no path');
        breakers(page19, '19', [0, 1]); voltmeters(html, page19, '19', ['CAT II 1000 V test', 'CAT III 600 V test']);
        const tested = readable('19', 'ms-canvas', every(['ms-cat', [2, 3, 4]], ['ms-v', [600, 1000]], ['ms-meter', ['1-600', '2-600', '2-1000', '3-600', '3-1000', '4-600']]));
        has(tested(340, { 'ms-cat': 3, 'ms-v': 600, 'ms-meter': '2-1000' }).labels.map(t => t.s).join(' '), [/NOT adequate for CAT III, up to 600 V/, /6,000 V through 2 Ω/, /3,000 A/, /6,000 V through 12 Ω/, /500 A/, /impulse voltage ÷ source impedance/], '27-19 ms-canvas on a phone');
        // Battery scope: insulation is what makes it safe. USB scope: both leads end on the laptop.
        has(plain(page19.find('scope-right', /Battery/).text), [/case and inputs are insulated/, /no earth wire is not enough by itself/, /Only if it is rated for the category/, /ground clips of its channels are often joined inside, so put them all on the same point/], '27-19 battery scope'); has(plain(html), [/Battery-powered scope Genuinely floating, with an insulated case, insulated inputs and a category rating\. Having no earth wire is not enough by itself/, /ground clips of its channels are often joined inside/], '27-19 battery scope, table'); has(html, [/BATTERY-POWERED scope with an insulated case, insulated inputs and a CAT rating\. Limitation: having no earth wire is not enough by itself/], '27-19 battery scope, answer'); has(words(draw('scope-right', /Battery/)), [/insulated case and inputs/], '27-19 battery scope');
        // USB scope: earthed through the charger, or live with the laptop. One picture for each, and neither is green.
        const usb = draw('scope-right', /USB/); [['laptop', 'usb-wire', 2], ['laptop-battery', 'usb-battery', 1]].forEach(([name, lead_, n]) => { const base = corners(one(usb, name, '27-19 USB').d), cords = marks(usb, lead_); assert.strictEqual(base.length, 4, '27-19: laptop outline'); ok(cords.length === n && cords.every(w => [[w.x1, w.y1], [w.x2, w.y2]].some(p => base.some((a, i) => off(p, a, base[(i + 1) % 4]) < 1))), `27-19 USB: the leads of the ${name} do not end on it`); });
        ok(!usb.includes(page19.ink.ok), '27-19 USB: a part of the picture looks safe'); has(words(usb), [/charger with an earth pin: a short to earth/, /on battery, or with a two-pin charger: the laptop is live/], '27-19 USB'); has(plain(page19.find('scope-right', /USB/).text), [/Its ground clip is joined to the laptop/, /earth pin.*?short to earth/, /battery, or with a two-pin charger.*?metal parts and ports.*?live/, /Keep it off the mains/], '27-19 USB');
        has(plain(html), [/A USB scope on a laptop is no substitute: an earthed charger makes a short to earth, and on battery or a two-pin charger the laptop itself is live/], '27-19 USB, table'); has(html, [/on battery or with a two-pin charger the laptop itself becomes live/], '27-19 USB, answer'); gone(html, [/is earthed through the laptop/, /because the laptop is earthed through its charger/], '27-19 USB');
        has(page19.words, [/where you might probe/, /around one conductor only/, /isolates the device, not you/, /Touching both conductors is as dangerous as before/], '27-19 scope');
    }
    {   // Current transformer, 1910.269(w)(2): which of the three leaves the secondary with no way round.
        const loop = title => solve(c[title], by({ secondary: ['V', 1], burden: ['R', 1], 'shorting link': ['R', 1e-3] })).secondary.amps;
        bigger(loop('CT with its burden'), 0.9, '27-19: secondary current through the burden'); near(loop('CT secondary opened'), 0, 1e-9, '27-19: opened secondary'); bigger(loop('CT shorted before it is opened'), 900, '27-19: shorted secondary');
        // The winding lies along the primary at the top of the loop. Current to the right in the return wire below is current to the left in the winding, against the primary.
        const loopDrawn = draw('ct-secondary', /burden/), tip = (y0, y1) => [...loopDrawn.matchAll(/<polygon points="([\d.]+),([\d.]+) ([\d.]+),/g)].map(m => m.slice(1).map(Number)).filter(p => p[1] > y0 && p[1] < y1).map(p => Math.sign(p[0] - p[2]));
        checked++; assert.deepStrictEqual([tip(30, 50), tip(76, 94), tip(140, 170)], [[1], [-1], [1]], '27-19: the secondary current has to oppose the primary');
        has(plain(page19.find('ct-secondary', /Opened/).text), [/With the secondary open, the core can drive its voltage up until the insulation flashes over/], '27-19 CT'); gone(html, [/(no|without( a| any)?|zero) burden/i], '27-19 CT: no burden is a short circuit, the safe state'); has(plain(page19.find('ct-secondary', /Shorted/).text), [/Close the secondary circuit again before the shorting link comes off/], '27-19 CT');
    }
    {   // The bench circuit and the one for Circuit Toy, solved at 60 Hz.
        const parts = { Vac: ['V', 170], Rsense: ['R', 0.1], Rload: ['R', 10], Lload: ['L', 26.5e-3], Cpfc: ['C', 120e-6] }, toy = c['Power factor circuit for Circuit Toy'];
        toy.parts.filter(p => p.value).forEach(p => { const want = { Vac: '170 V peak, 60 Hz', Rsense: '0.1 Ω', Rload: '10 Ω', Lload: '26.5 mH', Cpfc: '120 µF' }[p.label]; checked++; assert.strictEqual(p.value, want, `27-19: value drawn for ${p.label}`); });
        const without = solve(toy, by(parts), { drop: ['Cpfc'] }).Rsense, with_ = solve(toy, by(parts)).Rsense;
        near(-without.angle, 45, 0.5, '27-19: lag without the capacitor'); near(-with_.angle, Number(lag[1]), 0.5, '27-19: lag with it');
        const shift = title => { const svg = draw('toy-waves', title), v0 = one(svg, 'v-zero', '27-19 waves').x1, i0 = one(svg, 'i-zero', '27-19 waves').x1, cycle = wide(one(svg, 'cycle', '27-19 waves')); return (i0 - v0) / cycle * 360; };
        near(shift(/Without/), -without.angle, 0.6, '27-19: lag as drawn, without'); near(shift(/With Cpfc/), -with_.angle, 0.6, '27-19: lag as drawn, with');
        const bench = solve(c['Low-voltage model'], by({ '12 V AC': ['V', 12], '10 Ω': ['R', 10], '26.5 mH': ['L', 26.5e-3], C: ['C', 133e-6] }), { drop: ['C'] }); near(bench['10 Ω'].amps, 0.849, 0.002, '27-19: current of the 12 V model');
        { const said = plain(page19.find('six-ways', /low-voltage/).text), amps = bench['10 Ω'].amps, heat = amps * amps * 10, [, a, w, r, part] = /draws ([\d.]+) A and the resistor turns (\d+) W into heat: use a resistor rated (\d+) W or more, and an inductor and a source rated above ([\d.]+) A/.exec(said) || [], [, a2, w2] = /24 V would mean ([\d.]+) A and (\d+) W/.exec(plain(html)) || [];
            near(Number(a), amps, 0.005, '27-19 model: current at 12 V'); near(Number(w), heat, 0.5, '27-19 model: heat at 12 V'); bigger(Number(r), 1.9 * heat, '27-19 model: rating of the resistor'); bigger(Number(part), 1.15 * amps, '27-19 model: rating of the inductor and the source'); near(Number(a2), 2 * amps, 0.05, '27-19 model: current at 24 V'); near(Number(w2), 4 * heat, 0.5, '27-19 model: heat at 24 V'); }
    }
    {   // Live-dead-live, the checks and the pictures of the kit.
        const s = page19.hosts['live-dead-live'].map(x => [x.title, words(x.svg)]), reads = s.map(x => /(\d+) V/.exec(x[1])[1]), where = [...page19.hosts['live-dead-live']].map(x => /data-mark="lead-(source|target)"/.exec(x.svg)[1]);
        checked++; assert.deepStrictEqual(where.slice(0, 3), ['source', 'target', 'source'], '27-19: prove, test, prove'); assert(reads[0] === reads[2] && Number(reads[0]) > 0 && reads[1] === '0', '27-19: readings');
        // The proof only counts if the leads stay in the same jacks, and each lead has to end in one.
        const plugs = page19.hosts['live-dead-live'].map(x => ['lead', 'com'].map(k => (new RegExp(`<path[^>]*data-mark="${k}-[^>]*>`).exec(x.svg) || [''])[0]).map(p => (/\bd="M ([\d.]+) ([\d.]+)/.exec(p) || []).slice(1).join()));
        plugs.forEach((p, i) => { checked++; assert(p[0] && p[1] && p[0] !== p[1] && p.join() === plugs[0].join(), `27-19: step ${i + 1} has the leads in jacks ${p.join(' and ')}, step 1 in ${plugs[0].join(' and ')}`);
            p.forEach(at => { const [x, y] = at.split(','); checked++; assert(new RegExp(`<circle[^>]*cx="${x}" cy="${y}" r="3.5"`).test(page19.hosts['live-dead-live'][i].svg), `27-19: step ${i + 1}, a lead ends at ${at}, not in a jack`); }); });
        // The abuse pictures: leads end in jacks, and the selector is not where it stands for volts.
        const turn = svg => { const k = one(svg, 'knob', '27-19 selector'); return Math.atan2(k.x2 - k.x1, k.y1 - k.y2) * 180 / Math.PI; }, forVolts = turn(page19.hosts['live-dead-live'][0].svg);
        const abused = page19.hosts.abuse.map(x => [x, ['red', 'com'].map(k => (new RegExp(`<path[^>]*data-mark="${k}"[^>]*>`).exec(x.svg) || [''])[0]).map(p => (/\bd="M ([\d.]+) ([\d.]+)/.exec(p) || []).slice(1).map(Number))]).filter(x => x[1][0].length); assert.strictEqual(abused.length, 3, '27-19: three abuse pictures with leads');
        abused.forEach(([x, at]) => { const jack = [...x.svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="3.5"/g)].map(m => [+m[1], +m[2]]).sort((a, b) => a[0] - b[0]), amps = />AMPS</.test(x.svg);
            checked++; assert.deepStrictEqual(at, amps ? [jack[0], jack[1]] : [jack[2], jack[1]], `27-19 ${x.title}: a lead is not in its jack`); ok(amps === (Math.abs(turn(x.svg) - forVolts) > 20), `27-19 ${x.title}: position of the selector`); });
        has(plain(page19.find('abuse', /480 V panel/).text), [/transient can make it flash over/], '27-19 abuse'); ok(!/\bflashes over/.test(plain(page19.find('abuse', /480 V panel/).text + ' ' + words(page19.find('abuse', /480 V panel/).svg))), '27-19: a flashover is possible, not certain');
        // The status line of live-dead-live stands clear below the lowest point of both leads.
        page19.hosts['live-dead-live'].forEach((s, i) => {
            const ropes = [...s.svg.matchAll(/<path[^>]*\sd="M ([^"]*)"[^>]*data-mark="(?:lead|com)-/g)].map(m => m[1].match(/[-\d.]+/g).map(Number)); assert(ropes.length === 2 && ropes.every(r => r.length === 8), '27-19 live-dead-live: two leads');
            const low = Math.max(...ropes.flatMap(r => Array.from({ length: 41 }, (_, k) => { const t = k / 40, u = 1 - t; return u * u * u * r[1] + 3 * u * u * t * r[3] + 3 * u * t * t * r[5] + t * t * t * r[7]; }))), note = labels(s.svg).sort((a, b) => b.y - a.y)[0];
            ok(note.y - 10 - low > 6, `27-19 live-dead-live ${i + 1}: "${note.s}" is ${(note.y - 10 - low).toFixed(1)} below the lead`); ok(note.y + 5 < Number(/viewBox="0 0 [\d.]+ ([\d.]+)"/.exec(s.svg)[1]), '27-19 live-dead-live: status line inside the picture');
        });
        const flow = words(draw('before-flow')); has(flow, [/de-energised.*Protection.*Category.*Leads.*Selector and jack.*Live, dead, live/, /boundaries known, rated protection on/, /same category and voltage, undamaged, shrouded/, /volts, AC or DC to suit, not amps or ohms/, /known source reads right, before and after/], '27-19 checks');
        has(words(draw('kit-parts', /leads/i)), [/4 mm/], '27-19 leads'); has(page19.words, [/finger guards/, /shrouded/, /no more than 4 mm/, /second person/, /sand/], '27-19 kit');
        assert.strictEqual(page19.hosts['six-ways'].length, 6, '27-19: six ways');
        has(words(draw('standards-map')), [/IEC 61010/, /NFPA 70E/, /IEEE 1584/, /NFPA 70 \(NEC\)/, /OSHA 1910\.269/, /OSHA 1910\.333/, /IEC 60364/, /60664-1/], '27-19 standards');
        const rule = words(draw('rule-flow')); has(rule, [/Turn it off.*Release stored energy.*Lock it out.*Test it dead.*Then measure/], '27-19 rule, in the order of 1910.333(b)(2)(ii) to (iv)'); has(plain(html), [/turn it off, release stored energy, lock it out, test it dead, and then measure/, /[Dd]ischarge capacitors/, /try to restart the equipment/, /induced.*?or fed back from another source/], '27-19 rule');
    }
    {   // Each picture has to make sense by itself: what is drawn, what a mark means, and nothing that could be read as safe.
        const INK = page19.ink, tone = (svg, s) => (new RegExp(`<text[^>]*fill="([^"]*)"[^>]*>${s}<`).exec(svg) || [])[1], text = (host, title) => plain(page19.find(host, title).text), beside = (host, title, what, p, d) => ok(labels(draw(host, title)).some(t => what.test(t.s) && apart([t.x, t.y], p) < d), `27-19 ${host} ${title}: no label ${what} near ${p}`);
        // The module writes the unit of reactive power as VAr.
        for (const n of ['14', '19']) gone(read(n), [/\b[kM]?VAR\b/], `27-${n}, where the unit is VAr`); has(html, [/7\.2 VAr\. Apparent/, /must supply 7\.2 VAr at 12 V/], '27-19 sample answer');
        // Equal height is equal voltage. Only the ball, which stands for the current the source can deliver, may differ.
        const [light, heavy] = [/electronics/, /service entrance/].map(p => draw('same-volts', p)), ball = [light, heavy].map(s => one(s, 'ball', '27-19 same volts')), high = [light, heavy].map(s => one(s, 'height', '27-19 same volts'));
        near(wide(high[0]), wide(high[1]), 0, '27-19 same volts: the two heights'); near(ball[0].cy, ball[1].cy, 0, '27-19 same volts: where the balls are'); bigger(ball[1].r, 2 * ball[0].r, '27-19 same volts: the heavier ball'); has(words(light), [/tennis ball/, /600 V.*600 V/], '27-19 same volts'); has(words(heavy), [/cannonball/, /600 V.*600 V/], '27-19 same volts'); beside('same-volts', /electronics/, /^600 V$/, [130, 100], 30);
        has(text('same-volts', /electronics/), [/^Like a tennis ball dropped from this height: the height is the voltage\./], '27-19 same volts'); has(text('same-volts', /service entrance/), [/^Like a cannonball dropped from the same height/], '27-19 same volts'); has(html, [/dropped from the same height are/, /Height &mdash; voltage &mdash; is only half/, /available current is the mass/], '27-19 analogy'); gone(html, [/at the same speed/, /Speed &mdash; voltage/, /energy is the mass/], '27-19 analogy');
        // No category is a statement about the mains, not a promise of safety.
        const map = draw('cat-map'), none = one(map, 'zone-0', '27-19 map'); ok(!/52,\s*211,\s*153/.test(none.fill) && [tone(map, 'no CAT'), tone(map, 'not on')].every(c => c && c !== INK.ok), '27-19 map: the zone without a category must not be green'); has(words(map), [/no CAT/, /not on mains/, /transformer/], '27-19 map'); ok(!labels(map).some(t => /^none$/.test(t.s)), '27-19 map: "none" can be read as no danger'); has(t, [/No category does not mean no danger/, /three categories \(CAT for short\), II, III and IV/], '27-19 map');
        // The right fuse limits a mistake. It does not make it an acceptable one.
        const right = draw('abuse', /right fuse/); ok(!right.includes(INK.ok) && !/it is over/.test(words(right)) && tone(right, 'the fuse limited the damage') === INK.warn, '27-19 abuse 4: the picture must not look like a safe result'); has(text('abuse', /right fuse/), [/Only the fuse, the leads and the source limit the fault current/, /arc stays inside it/, /It is still a mistake: never rely on the fuse\.\s*$/], '27-19 abuse 4'); gone(`${html} ${page19.words}`, [/loud (bang|report)/, /intact operator/, /operator is unharmed/], '27-19: a fuse that clears as it should is not a bang, and nobody can promise the operator');
        // The lifted scope is live because its ground clip is on something live.
        { const live_ = draw('abuse', /Earth pin/), clip_ = (/<path[^>]*data-mark="clip"[^>]*>/.exec(live_) || [''])[0].match(/[-\d.]+ [-\d.]+(?=[ "])/g) || [], [from, to] = [clip_[0], clip_[clip_.length - 1]].map(p => (p || '0 0').split(' ').map(Number)), wire_ = one(live_, 'live-wire', '27-19 abuse 3'); ok([...live_.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="6"/g)].some(m => apart(from, [+m[1], +m[2]]) <= 7) && off(to, [wire_.x1, wire_.y1], [wire_.x2, wire_.y2]) < 1, '27-19 abuse 3: nothing joins the scope to a live conductor'); has(words(live_), [/live conductor/, /ground clip/], '27-19 abuse 3'); }
        const low = draw('abuse', /CAT II 1000 V meter/), shown = labels(low).filter(t => offBox([t.x, t.y], { x: 182, y: 32, width: 60, height: 30 }) === 0).map(t => t.s); assert.deepStrictEqual(shown, ['480 V'], '27-19 abuse 1: the display'); has(words(low), [/marked CAT II 1000 V/], '27-19 abuse 1');
        // The scope is earthed, the two inputs are not: the labels must not read as one phrase.
        const probe = labels(draw('scope-right', /Differential/)), stays = probe.find(t => /^scope stays/.test(t.s)), inputs = probe.find(t => /^two inputs$/.test(t.s)); ok(stays && Math.abs(stays.x - 265) < 20 && stays.y > 137 && stays.y < 200 && Math.abs(inputs.y - stays.y) > 60 && inputs.y < 100, '27-19 differential probe: "two inputs" and "scope stays earthed" stand too close'); gone(page19.words, [/still earthed/], '27-19 differential probe');
        for (const [host, title] of [['scope-right', /Current clamp/], ['six-ways', /current clamp/]]) { const s = labels(draw(host, title)).map(t => t.s); ok(s.includes('line splitter') && s.includes('clamp'), `27-19 ${host}: the line splitter and the clamp have no names`); has(text(host, title), [/Never cut a cord open to do this/], `27-19 ${host}`); }
        // Before measuring: the key comes first, and the table keeps the order of the picture.
        const flow = draw('before-flow'), marks_ = labels(flow).filter(t => /^[✓✗] (go to the next check|stop)$/.test(t.s)), first = labels(flow).find(t => /^Can it be done/.test(t.s)); ok(marks_.length === 2 && marks_.every(t => t.y < first.y - 15), '27-19 before-flow: the tick and the cross are not explained first'); has(words(flow), [/✓ it cannot, and there is a real reason/, /✗ stop, and get the right meter/, /✗ stop, and keep out/], '27-19 before-flow'); has(plain(html), [/at most 4 mm of bare tip for CAT III\/IV work/, /Volts selected, AC or DC to suit the circuit/, /case undamaged/, /Testing whether a circuit is dead is live work until the test has proved it/], '27-19 checks, table');
        const listed = [.../<thead><tr><th>Check<\/th>[\s\S]*?<\/table>/.exec(html)[0].matchAll(/<tr><td><span[^>]*>Pass<\/span> ([^<]*)<\/td>/g)].map(m => plain(m[1]).replace(/–/g, '-')); checked++; assert.deepStrictEqual(listed, ['Justification', 'Protection', 'Category', 'Leads', 'Function and range', 'Live-dead-live'], '27-19: the table of checks is not in the order of the picture');
        [['CAT II 1000', 12], ['CAT III 600', 2]].forEach(([meter, z]) => has(words(draw('cat-test', new RegExp(meter))), [new RegExp(`${z} Ω, inside the test source`)], '27-19 cat-test')); gone(html, [/\d(?:&nbsp;|[\u00a0 ])000(?:&nbsp;|[\u00a0 ])V/], '27-19: one way to write thousands');
        has(words(draw('kit-parts', /right fuse/)), [/HRC \(high rupturing capacity\) fuse/], '27-19 kit'); has(words(draw('kit-parts', /Protection/)), [/open live panel/, /arc-rated clothing, chosen by energy/, /rubber gloves, chosen by voltage/], '27-19 kit'); has(text('kit-parts', /Protection/), [/Shock: rubber gloves and insulated tools are chosen by the voltage/, /Burns: arc-rated clothing and a face shield are chosen by the incident energy/, /second person stands outside the arc-flash boundary/], '27-19 kit'); gone(`${html} ${plain(html)}`, [/not the voltage\.(?! )/, /face and hands, not the voltage/], '27-19 kit: gloves are chosen by voltage (1910.137, Table I-4)'); has(plain(html), [/Rubber insulating gloves of a class rated for the voltage, with leather protectors over them \(OSHA 1910\.137\)/, /Table I-4/], '27-19 kit, table'); page19.hosts['meter-jacks'].forEach((p, i) => { has(words(p.svg), [/inside the meter/], '27-19 meter jacks'); const jack = marks(p.svg, 'jack'), tags = labels(p.svg); ok(jack.length === 2, `27-19 meter jacks ${i + 1}: ${jack.length} jacks`); [i ? 'A' : 'V', 'COM'].forEach((s, k) => ok(tags.some(t => t.s === s && apart([t.x, t.y], [jack[k].cx, jack[k].cy]) < 22), `27-19 meter jacks ${i + 1}: the ${s} jack has no name`)); });
        [/in place/, /lifted/].forEach(p => beside('scope-wrong', p, /^wiring$/, [75, 50], 25)); has(text('scope-wrong', /lifted/), [/metal rings of the probe sockets \(BNC shells\)/], '27-19 scope'); has(words(draw('scope-right', /Isolation/)), [/person touching both wires/], '27-19 scope');
        has(text('six-ways', /scaled probe/), [/on 120 V mains, a roughly 10:1/], '27-19 six ways'); has(words(draw('six-ways', /scaled probe/)), [/120 V mains/], '27-19 six ways'); has(text('six-ways', /current clamp/), [/voltage copy from method 3/, /the phase between them/], '27-19 six ways'); gone(t, [/method 1 you have V, I and phase/], '27-19 six ways: an energy monitor shows no waveform');
        has(words(draw('six-ways', /Simulate/)), [/\bvoltage\b/, /\bcurrent\b/], '27-19 six ways'); has(words(draw('six-ways', /real grid data/)), [/\bfrequency\b/, /\btime\b/], '27-19 six ways'); { const map_ = draw('standards-map'), tiles = marks(map_, 'tile'); ok(tiles.length === 4, '27-19 standards: four tiles'); labels(map_).forEach(t => { const in_ = tiles.filter(r => t.x > r.x && t.x < r.x + r.width && t.y > r.y && t.y < r.y + r.height); ok(in_.length === 1 && in_[0].y + in_[0].height - t.y > 8, `27-19 standards: "${t.s}" runs into the frame of its tile`); }); }
        has(words(draw('standards-map')), [/NFPA 70E: a standard, not law/, /CAT ratings: IEC 61010-2-030/, /OSHA 1910\.333: law, general industry/, /insulation: IEC 60664-1/], '27-19 standards'); has(plain(html), [/equivalent installations of industrial establishments/, /construction has its own rules, in part 1926/, /IEC 61010-2-033 covers hand-held multimeters/], '27-19 standards, table');
        has(plain(page19.hosts['live-dead-live'][0].text), [/known live source of the same kind, AC or DC/, /[Kk]eep the protection on until the circuit is proved dead/], '27-19 live-dead-live'); has(plain(page19.hosts['live-dead-live'][1].text), [/every conductor to earth and to every other conductor/, /Zero is not proof yet: go on to step 3/], '27-19 live-dead-live'); ok(page19.hosts['live-dead-live'][3].title === 'If step 3 reads zero, stop', '27-19 live-dead-live: which zero');
        has(words(draw('abuse', /Counterfeit/)), [/no MOV\b/, /MOV: clamps voltage spikes/, /no PTC\b/, /PTC: limits the current when it heats up/, /too little creepage/, /creepage: the distance along a surface between live parts/], '27-19 counterfeit'); has(t, [/metal-oxide varistors/], '27-19 counterfeit'); has(text('ct-secondary', /burden/), [/the meter or relay that it feeds/], '27-19 CT');
        has(t, [/Amber: the node names used in the simulation\. Cpfc is the capacitor that corrects the power factor\./, /Rsense sits on the live side, which is fine only in a simulation: on a real bench, the ground clip of an earthed scope there is a short circuit/], '27-19 toy circuit');
        // The chart keeps its heading, its verdict and its values. The grid had no scale and the line under the bars only repeated the heading.
        const chart_ = chart('19', 'ms-canvas')(900, { 'ms-cat': 3, 'ms-v': 600, 'ms-meter': '2-1000' }), read_ = chart_.labels.map(t => t.s).join(' '); ok(!chart_.grid.length && !/most current/.test(read_), '27-19 ms-canvas: grid and repeated line'); has(read_, [/NOT adequate for CAT III/, /up to 600 V/, /3,000 A/, /500 A/, /Bar length is the TEST FAULT CURRENT/], '27-19 ms-canvas');
    }
}
console.log(`PASS - ${checked} checks: approach distances, order of work, arc-flash boundary and meter ratings match their sources.`);
