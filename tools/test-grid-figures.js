#!/usr/bin/env node
'use strict';

// Every picture that Module 27 draws with assets/grid-art.js, at every setting
// of its controls. The pages are run as they stand, each menu option and both
// ends of each slider are tried, and every figure that comes out is measured:
//
//   - a label must lie inside the drawing and not on top of another label;
//   - a label must still be readable when the drawing is 330 px wide (a phone);
//   - a drawn line must not run through a label;
//   - a wire must hang from an insulator, not end on the top of a steel mast;
//   - a figure must say what it shows, for a screen reader;
//   - there must be no NaN or undefined in the markup.
//
// What the numbers in a figure should BE is checked by the lesson's own test
// (test-grid-safety, -faults, -protection, -lines, -texas).
//
//   node tools/test-grid-figures.js            all lessons
//   node tools/test-grid-figures.js 16 19      some lessons
const fs = require('fs'), path = require('path'), vm = require('vm');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const DIR = path.join(path.dirname(__dirname), 'lessons', 'module-27');
const SYMBOLS = fs.readFileSync(path.join(path.dirname(__dirname), 'assets', 'component-models.js'), 'utf8');
const PHONE = 330, MIN_PHONE_TEXT = 9;

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const num = (tag, name) => Number(attr(tag, name));
const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
// Close to the width of the system sans-serif fonts the site uses.
const widthOf = (s, size, bold) => [...s].reduce((w, c) => w + (/[ilj.,:;'|!()]/.test(c) ? 0.3 : /[mwMW%@]/.test(c) ? 0.86 : /[A-Z]/.test(c) ? 0.66 : / /.test(c) ? 0.28 : 0.54), 0) * size * (bold ? 1.06 : 1);

/* Placement of a group: translate, rotate and scale, as [a b c d e f]. Circuit
   symbols from ComponentModels are drawn at the origin and placed this way. */
const times = (m, k) => [m[0] * k[0] + m[2] * k[1], m[1] * k[0] + m[3] * k[1], m[0] * k[2] + m[2] * k[3], m[1] * k[2] + m[3] * k[3], m[0] * k[4] + m[2] * k[5] + m[4], m[1] * k[4] + m[3] * k[5] + m[5]];
const placed = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
function matrix(tag) {
    let m = [1, 0, 0, 1, 0, 0];
    for (const t of (attr(tag, 'transform') || '').matchAll(/(\w+)\(([^)]*)\)/g)) {
        const v = t[2].trim().split(/[\s,]+/).map(Number), r = v[0] * Math.PI / 180;
        if (t[1] === 'translate') m = times(m, [1, 0, 0, 1, v[0], v[1] || 0]);
        else if (t[1] === 'scale') m = times(m, [v[0], 0, 0, v.length > 1 ? v[1] : v[0], 0, 0]);
        else if (t[1] === 'rotate' && v.length === 1) m = times(m, [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]);
        else throw new Error('cannot read the placement ' + t[0]);
    }
    return m;
}
/* Every label and every straight stroke, in the drawing's own coordinates.
   Strokes inside pictures of things (data-art) are left out; labels never are. */
function read(svg) {
    const texts = [], lines = [], stack = [{ m: [1, 0, 0, 1, 0, 0], art: false }];
    for (const t of svg.matchAll(/<g\b[^>]*>|<\/g>|(<text\b[^>]*>)([^<]*)<\/text>|<line\b[^>]*>|<path\b[^>]*>/g)) {
        const tag = t[0], top = stack[stack.length - 1];
        if (tag === '</g>') stack.pop();
        else if (/^<g\b/.test(tag)) stack.push({ m: times(top.m, matrix(tag)), art: top.art || /\sdata-art=/.test(tag) });
        else if (t[1]) {
            const size = num(t[1], 'font-size'), s = decode(t[2]), w = widthOf(s, size, /font-weight/.test(t[1]));
            const x = num(t[1], 'x'), y = num(t[1], 'y'), a = attr(t[1], 'text-anchor'), left = a === 'end' ? x - w : a === 'middle' ? x - w / 2 : x;
            const c = [[left, y - size * 0.74], [left + w, y - size * 0.74], [left, y + size * 0.2], [left + w, y + size * 0.2]].map(p => placed(top.m, ...p));
            const xs = c.map(p => p[0]), ys = c.map(p => p[1]);
            texts.push({ s, size: size * Math.hypot(top.m[0], top.m[1]), x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) });
        } else if (!top.art) {
            const dash = /dasharray/.test(tag);
            let pts = [];
            if (/^<line/.test(tag)) pts = [[num(tag, 'x1'), num(tag, 'y1')], [num(tag, 'x2'), num(tag, 'y2')]];
            else {
                const d = attr(tag, 'd'), q = /^M ([-\d.]+) ([-\d.]+) Q ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)$/.exec(d);
                if (q) { const v = q.slice(1).map(Number); for (let i = 0; i <= 24; i++) { const u = i / 24, e = (1 - u) ** 2, f = 2 * u * (1 - u), g = u * u; pts.push([e * v[0] + f * v[2] + g * v[4], e * v[1] + f * v[3] + g * v[5]]); } }
                else if (!/[a-zA-KN-Y]/.test(d)) pts = [...d.matchAll(/([-\d.]+) ([-\d.]+)/g)].map(p => [Number(p[1]), Number(p[2])]);
            }
            pts = pts.map(p => placed(top.m, ...p));
            for (let i = 1; i < pts.length; i++) lines.push({ x1: pts[i - 1][0], y1: pts[i - 1][1], x2: pts[i][0], y2: pts[i][1], dash });
        }
    }
    return { texts, lines };
}
/* Wires that end on the top of a mast with no insulator between: on a steel
   tower that is a short to ground. */
function bareWires(svg) {
    const tops = [...svg.matchAll(/<g data-art="mast"(?: data-mark="[^"]*")?><path d="M [-\d.]+ [-\d.]+ L ([-\d.]+) ([-\d.]+) L ([-\d.]+)/g)].map(m => [(Number(m[1]) + Number(m[3])) / 2, Number(m[2])]);
    const ends = [...svg.matchAll(/<path d="M ([-\d.]+) ([-\d.]+) Q [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+)"/g)].flatMap(m => [[Number(m[1]), Number(m[2])], [Number(m[3]), Number(m[4])]]);
    return ends.filter(e => tops.some(t => Math.hypot(e[0] - t[0], e[1] - t[1]) < 3)).length;
}
const labels = svg => read(svg).texts, strokes = svg => read(svg).lines;
function crosses(l, b) {                                   // does segment l pass through box b?
    let t0 = 0, t1 = 1;
    const dx = l.x2 - l.x1, dy = l.y2 - l.y1;
    for (const [p, q] of [[-dx, l.x1 - b.x1], [dx, b.x2 - l.x1], [-dy, l.y1 - b.y1], [dy, b.y2 - l.y1]]) {
        if (p === 0) { if (q < 0) return false; continue; }
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    }
    return t0 < t1;
}
function faults(svg) {
    const found = [], box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
    if (!box) return ['no viewBox'];
    const [W, H] = [Number(box[1]), Number(box[2])], L = labels(svg), S = strokes(svg), title = attr(svg.match(/<svg\b[^>]*>/)[0], 'aria-label');
    if (/NaN|undefined|Infinity/.test(svg)) found.push('NaN or undefined in the markup');
    if (!title || title.length < 12) found.push('no description for a screen reader');
    if (bareWires(svg)) found.push('a wire ends on bare steel: hang it with A.mast(x, y, h, { hang: 12 })');
    L.forEach((a, i) => {
        if (a.x1 < -1 || a.x2 > W + 1 || a.y1 < -1 || a.y2 > H + 1) found.push(`"${a.s}" runs outside the drawing`);
        if (a.size * Math.min(1, PHONE / W) < MIN_PHONE_TEXT - 0.05) found.push(`"${a.s}" is ${(a.size * PHONE / W).toFixed(1)} px high on a phone`);
        L.slice(i + 1).forEach(b => {
            const over = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1), down = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
            if (over > 1.5 && down > 1.5) found.push(`"${a.s}" lies on "${b.s}"`);
        });
        const inner = { x1: a.x1 + 2, x2: a.x2 - 2, y1: a.y1 + 2, y2: a.y2 - 2 };
        if (S.some(l => !l.dash && crosses(l, inner))) found.push(`a line runs through "${a.s}"`);
    });
    return [...new Set(found)];
}

/* Run a lesson and collect what it draws, at each setting of each control. */
function drawings(file) {
    const html = fs.readFileSync(file, 'utf8'), { context, document, runQueuedTasks } = createLessonContext(html);
    const seen = new Map(), bad = [], said = [];
    let setting = 'as opened';
    new vm.Script(SYMBOLS).runInContext(context);          // the shared harness leaves the circuit symbols out
    const keep = s => { if (!seen.has(s)) seen.set(s, setting); return s; };
    if (context.GridArt) {
        const { svg, steps, panels } = context.GridArt;
        context.GridArt.svg = (...a) => keep(svg(...a));
        // Circuits from ComponentModels.diagram() shown in a panel or a step are measured as well.
        const circuit = s => { if (/class="circuit-diagram"/.test(s || '')) keep(s); };
        context.GridArt.steps = (host, list, o) => { list.forEach((s, i) => { said.push(s.title, s.text); circuit(s.svg); if (!s.title || !s.svg) bad.push(`step ${i + 1} has no title or picture`); }); return steps(host, list, o); };
        context.GridArt.panels = (host, list, o) => { list.forEach(p => { said.push(p.title, p.text); circuit(p.svg); if (!p.svg) bad.push(`panel "${p.title}" has no picture`); }); return panels(host, list, o); };
    }
    const controls = [];
    for (const m of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) controls.push([attr(m[0], 'id'), attr(m[0], 'value'), [attr(m[0], 'min'), attr(m[0], 'max')]]);
    for (const m of html.matchAll(/(<select\b[^>]*>)([\s\S]*?)<\/select>/g)) {
        const options = [...m[2].matchAll(/<option\b[^>]*>/g)], values = options.map(o => attr(o[0], 'value')).filter(v => v !== null);
        const start = options.find(o => /\sselected\b/.test(o[0]));
        if (values.length) controls.push([attr(m[1], 'id'), start ? attr(start[0], 'value') : values[0], values]);
    }
    controls.filter(c => c[0]).forEach(([id, value]) => { const el = document.getElementById(id); el.value = value; });
    for (const script of extractScripts(html)) { new vm.Script(script, { filename: file }).runInContext(context); runQueuedTasks(); }
    const set = (id, value) => { const el = document.getElementById(id); el.value = value; ['input', 'change'].forEach(type => (el._listeners.get(type) || []).forEach(f => f({ type, target: el }))); runQueuedTasks(); };
    for (const [id, value, tries] of controls.filter(c => c[0])) { for (const v of tries) { setting = `${id} = ${v}`; set(id, v); } set(id, value); }
    return { seen, bad, said: said.filter(Boolean) };
}

module.exports = { drawings, faults, labels, strokes };
if (require.main === module) {
    // The measuring itself, on a circuit that is right and the same one with a label on a wire.
    {
        const CM = require('../assets/component-models.js'), spec = label => ({ width: 320, height: 130, title: 'A generator, a breaker and its relay',
            parts: [{ key: 'generator', x: 50, y: 70, rotate: 270, label: 'G1' }, { key: 'breaker', x: 150, y: 70, rotate: 90, label: '52', labelPos: 'top' }, { key: 'relay_device', x: 250, y: 70, device: '51' }],
            wires: [[[75, 70], [125, 70]], [[175, 70], [220, 70]]], texts: [label] });
        const good = faults(CM.diagram(spec({ x: 100, y: 115, text: 'line' }))), bad = faults(CM.diagram(spec({ x: 100, y: 74, text: 'line' })));
        if (good.length || !bad.some(f => /runs through "line"/.test(f))) { console.error('FAIL - circuit symbols are measured wrongly: ' + JSON.stringify({ good, bad })); process.exit(1); }
    }
    const wanted = process.argv.slice(2).map(s => s.padStart(2, '0'));
    const available = fs.readdirSync(DIR).flatMap(file => /^lesson-(\d+)\.html$/.exec(file)?.slice(1) || []).sort((a,b)=>Number(a)-Number(b));
    for (const id of wanted) if (!available.includes(id)) throw Error('Missing lesson 27-'+id);
    const all = available.filter(id => !wanted.length || wanted.includes(id));
    let figures = 0, wrong = 0, pictures = 0;
    for (const id of all) {
        let result;
        try { result = drawings(path.join(DIR, `lesson-${id}.html`)); } catch (e) { console.error(`27-${id}: ${e.message}`); wrong++; continue; }
        result.bad.forEach(b => { wrong++; console.error(`27-${id}: ${b}`); });
        for (const [svg, when] of result.seen) {
            figures++;
            faults(svg).forEach(f => { wrong++; console.error(`27-${id}, ${when}, "${(attr(svg.match(/<svg\b[^>]*>/)[0], 'aria-label') || '').slice(0, 50)}": ${f}`); });
            for (const m of svg.matchAll(/<image\b[^>]*>/g)) {
                const src = attr(m[0], 'href') || '', file = path.join(path.dirname(__dirname), src), add = f => { wrong++; console.error(`27-${id}, picture ${src}: ${f}`); };
                pictures++;
                if (!/^assets\/figures\/grid\/[a-z0-9-]+\.jpg$/.test(src)) add('is not a file in assets/figures/grid');   // the offline build packs only those
                else if (!fs.existsSync(file)) add('is missing');
                else if (fs.statSync(file).size > 250 * 1024) add(`is ${Math.round(fs.statSync(file).size / 1024)} KB, over 250`);
                if (labels(svg).length < 3) add('names fewer than three of its parts');
                if (!/AI-made illustration/.test(fs.readFileSync(path.join(DIR, `lesson-${id}.html`), 'utf8'))) add('is not marked as an AI-made illustration');
            }
        }
        if (wanted.length) console.log(`27-${id}: ${result.seen.size} figures`);
    }
    // The kit has to be loaded by the site, the offline build and the test harness.
    // A chart 720 wide shown 340 wide shrinks its text to less than half: the kit says how much larger to draw it.
    const { textScale } = require('../assets/grid-art.js');
    for (const [width, clientWidth, want] of [[720, 720, 1], [720, 900, 1], [720, 0, 1], [720, 480, 1.5], [720, 340, 2], [900, 300, 2]])
        if (textScale({ width, clientWidth }) !== want) { wrong++; console.error(`chart text scale at ${width} shown ${clientWidth}: ${textScale({ width, clientWidth })}, not ${want}`); }
    for (const [file, what] of [['index.html', /assets\/grid-art\.js\?v=/], ['tools/build-standalone.js', /'assets\/grid-art\.js'/], ['tools/validate-schematics.js', /'grid-art\.js'/]])
        if (!what.test(fs.readFileSync(path.join(path.dirname(__dirname), file), 'utf8'))) { wrong++; console.error(`${file} does not load assets/grid-art.js`); }
    if (pictures && !/pdn\|protocol\|grid/.test(fs.readFileSync(path.join(__dirname, 'build-standalone.js'), 'utf8'))) { wrong++; console.error('tools/build-standalone.js does not pack assets/figures/grid'); }
    if (wrong) { console.error(`FAIL - ${wrong} faults in ${figures} figures.`); process.exit(1); }
    if (!figures) { console.error('FAIL - no figures found.'); process.exit(1); }
    console.log(`PASS - ${figures} grid figures: labels inside, apart, clear of lines and readable on a phone.`);
}
