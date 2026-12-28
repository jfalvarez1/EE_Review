#!/usr/bin/env node
'use strict';

// Module 27, lessons 06, 11, 12 and 13: generator frequency, the ERCOT market,
// ERCOT operations and AEP. Printed figures are recalculated here from source
// inputs, the page's own calculators are run and compared with separate sums,
// and the values that a source check found wrong must stay gone. Figures drawn
// with assets/grid-art.js are read back from their markup: bars, marks and lines
// are measured on the picture's own scale and compared with the source's numbers.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.dirname(__dirname);
const { faults } = require('./test-grid-figures'), symbols = require('../assets/component-models.js');
const framework = fs.readFileSync(path.join(root, 'assets', 'ad-framework.js'), 'utf8');
const ART = fs.readFileSync(path.join(root, 'assets', 'grid-art.js'), 'utf8');
const MAP = { ndash: '-', minus: '-', mdash: '—', times: '×', middot: '·', nbsp: ' ', ge: '≥', le: '≤', lt: '<', gt: '>', amp: '&', sect: '§', plusmn: '±', deg: '°', asymp: '≈', Delta: 'Δ', sup2: '²', ldquo: '"', rdquo: '"', rarr: '→' };
const plain = html => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&(\w+);/g, (all, name) => MAP[name] || all).replace(/−|–/g, '-').replace(/\s+/g, ' ').replace(/ ([,.;:)])/g, '$1');
const n = s => Number(String(s).replace(/,/g, ''));
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want}`);
const wrong = [];
let checked = 0;
const run = (name, fn) => { try { fn(); } catch (e) { wrong.push(`${name}: ${e.message.split('\n')[0]}`); } };

/* Every captured number must equal the calculated one at the precision printed. */
function figures(text, pattern, ...want) {
    const found = pattern.exec(text);
    assert(found, `not found: ${pattern}`);
    assert.strictEqual(found.length - 1, want.length, `captures in ${pattern}`);
    want.forEach((value, i) => {
        const places = (found[i + 1].split('.')[1] || '').length;
        checked++;
        assert.strictEqual(n(found[i + 1]), Number(value.toFixed(places)), `${pattern} figure ${i + 1}, calculated ${value}`);
    });
}
const has = (text, ...patterns) => patterns.forEach(p => { checked++; assert(p.test(text), `missing: ${p}`); });
const gone = (text, ...patterns) => patterns.forEach(p => { checked++; const m = p.exec(text); assert(!m, `still there: "${m && m[0]}"`); });

/* Keeps what a canvas shows: labels with their size, side and turn, lines with their colour, and boxes. */
function see(el, pen, k, a) {
    if (k === 'beginPath') el.path = [];
    else if (k === 'moveTo' || k === 'lineTo') el.path.push([a[0], a[1], k === 'moveTo']);
    else if (k === 'stroke') el.lines.push({ color: pen.strokeStyle, pts: el.path });
    else if (k === 'fillRect' || k === 'strokeRect') el.boxes.push({ x: a[0], y: a[1], w: a[2], h: a[3] });
    else if (k === 'translate') el.turned = a;
    else if (k === 'restore') el.turned = null;
    else if (k === 'fillText') el.words.push({ text: String(a[0]), x: a[1], y: a[2], size: parseFloat(pen.font), align: pen.textAlign, turned: el.turned });
}
/* Run a lesson's scripts with its own controls, the real AD helpers and a canvas that records. */
function page(name) {
    const html = fs.readFileSync(path.join(root, 'lessons', 'module-27', name + '.html'), 'utf8');
    const els = {}, specs = [];
    const attr = (tag, key) => { const m = new RegExp(`\\b${key}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
    for (const m of html.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
        const tag = m[0], el = { id: m[2], textContent: '', innerHTML: '', style: {}, on: {}, ops: [], words: [], lines: [], boxes: [] };
        el.getAttribute = key => attr(tag, key);
        el.appendChild = () => {};
        el.setAttribute = () => {};
        el.addEventListener = (type, fn) => { (el.on[type] = el.on[type] || []).push(fn); };
        el.value = attr(tag, 'value') || '';
        if (m[1] === 'select') {
            const body = html.slice(m.index, html.indexOf('</select>', m.index));
            el.value = (/<option value="([^"]*)" selected/.exec(body) || /<option value="([^"]*)"/.exec(body))[1];
        }
        if (attr(tag, 'type') === 'range') {
            // A browser moves a range input to the nearest step, so a default off the step never shows.
            const lo = Number(attr(tag, 'min')), step = Number(attr(tag, 'step') || 1), v = Number(el.value);
            el.onStep = Math.abs((v - lo) / step - Math.round((v - lo) / step)) < 1e-6;
        }
        if (m[1] === 'canvas') {
            el.width = Number(attr(tag, 'width')); el.height = Number(attr(tag, 'height'));
            const state = {};
            const ctx = new Proxy(state, { get: (o, k) => (k in o ? o[k] : (...a) => { el.ops.push([k, ...a]); see(el, o, k, a); return k === 'measureText' ? { width: String(a[0]).length * 6 } : undefined; }), set: (o, k, v) => { o[k] = v; return true; } });
            el.getContext = () => ctx;
        }
        els[m[2]] = el;
    }
    const box = { console, els };
    box.window = box;
    box.document = { getElementById: id => els[id] || null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {}, addEventListener() {}, appendChild() {} }) };
    box.addEventListener = () => {};
    box.ComponentModels = { diagram: spec => { specs.push(spec); return ''; } };
    vm.createContext(box);
    vm.runInContext(framework, box);
    vm.runInContext(ART, box);
    const shown = { steps: {}, panels: {} }, options = {};
    for (const kind of ['steps', 'panels']) {
        const draw = box.GridArt[kind];
        box.GridArt[kind] = (host, items, o) => { assert(els[host], `no element for the ${kind} "${host}"`); shown[kind][host] = items; options[host] = o || {}; return draw(host, items, o); };
    }
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(m[1], box);
    const pictures = () => Object.values(els).map(el => el.innerHTML).concat(...Object.values(shown.steps).map(s => s.map(x => x.svg))).join(' ');
    return {
        html, steps: shown.steps, panels: shown.panels, options,
        svg: id => { assert(els[id] && /<svg/.test(els[id].innerHTML), `nothing is drawn in "${id}"`); return els[id].innerHTML; },
        // Everything the reader can read: the page, the captions and the words inside the drawings.
        said: () => plain(html) + ' ' + plain(Object.values(shown.steps).concat(Object.values(shown.panels)).flat().map(x => `${x.title} ${x.text || ''}`).join(' ')) + ' ' + wordsOf(pictures()).join(' ').replace(/−|–/g, '-'),
        text: plain(html), code: [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n'), els, specs,
        out: id => els[id].textContent,
        labels: id => els[id].ops.filter(o => o[0] === 'fillText').map(o => o[1]),
        set(values) {
            for (const el of Object.values(els)) for (const list of [el.ops, el.words, el.lines, el.boxes]) list.length = 0;
            for (const [id, v] of Object.entries(values)) els[id].value = String(v);
            const id = Object.keys(values)[0];
            els[id].on.input.forEach(fn => fn());
        }
    };
}
const rowsOf = (html, after) => {
    const at = html.indexOf(after);
    assert(at > 0, `heading not found: ${after}`);
    const table = html.slice(html.indexOf('<tbody>', at), html.indexOf('</tbody>', at));
    return [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]).trim()));
};

// ---------- reading a drawing ----------
const wordsOf = svg => [...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(m => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
/* The marked elements, with their numbers. Finding none, or another number than expected, is a failure. */
function marked(svg, name, count) {
    const found = [...svg.matchAll(new RegExp(`<\\w+\\b[^>]*\\sdata-mark="${name}"[^>]*>`, 'g'))].map(m => {
        const a = {};
        for (const k of m[0].matchAll(/\s([\w-]+)="([^"]*)"/g)) a[k[1]] = /^-?[\d.]+$/.test(k[2]) ? Number(k[2]) : k[2];
        if (a.d) a.pts = [...a.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(p => [Number(p[1]), Number(p[2])]);
        return a;
    });
    checked++;
    assert(found.length > 0 && (count === undefined || found.length === count), `${found.length} elements marked "${name}", expected ${count === undefined ? 'some' : count}`);
    return found;
}
const one = (svg, name) => marked(svg, name, 1)[0];
/* A scale from the drawing's own tick lines: they must stand evenly at the values given. Returns pixels to value. */
function scaleOf(svg, name, values, along = 'x1') {
    const at = marked(svg, name, values.length).map(t => t[along]), k = (values[values.length - 1] - values[0]) / (at[at.length - 1] - at[0]);
    const value = px => values[0] + (px - at[0]) * k;
    values.forEach((v, i) => close(value(at[i]), v, Math.abs(k) * 0.6, `tick ${v} of "${name}"`));
    return value;
}
/* The words of the marked labels. */
const wordsAt = (svg, name) => [...svg.matchAll(new RegExp(`<text\\b[^>]*\\sdata-mark="${name}"[^>]*>([^<]*)<`, 'g'))].map(m => m[1]);
/* The same for a logarithmic scale. */
function logScaleOf(svg, name, values) {
    const at = marked(svg, name, values.length).map(t => t.x1), k = Math.log(values[values.length - 1] / values[0]) / (at[at.length - 1] - at[0]);
    const value = px => values[0] * Math.exp((px - at[0]) * k);
    values.forEach((v, i) => close(value(at[i]) / v, 1, 0.02, `tick ${v} of "${name}"`));
    return value;
}
/* Bars on a scale: each must start at zero and be as long as its number says. */
function bars(svg, name, value, want, zero, along = ['x', 'width']) {
    marked(svg, name, want.length).forEach((b, i) => {
        if (zero !== undefined) close(value(b[along[0]]), zero, Math.abs(want[i]) * 0.01 + Math.abs(value(1) - value(0)), `${name} ${i + 1} starts`);
        close(value(b[along[0]] + b[along[1]]) - value(b[along[0]]), want[i], Math.abs(value(1) - value(0)) * 0.6, `${name} ${i + 1} length`);
    });
}
/* Every label with the place it stands. */
const labelsOf = svg => [...svg.matchAll(/<text\b[^>]*?\sx="([\d.-]+)" y="([\d.-]+)"[^>]*>([^<]*)</g)].map(m => ({ x: Number(m[1]), y: Number(m[2]), text: m[3] }));
/* The box a chart label fills: left, top, right, bottom. Letter widths are those of a plain sans-serif. */
function boxOf(w) {
    const wide = w.size * [...w.text].reduce((s, c) => s + (/[ .,:;·'()]/.test(c) ? 0.26 : /[ijlt]/.test(c) ? 0.3 : c === '—' ? 1 : /[%mwMW]/.test(c) ? 0.85 : /[A-Z]/.test(c) ? 0.63 : 0.54), 0);
    const up = 0.74 * w.size, down = /[gjpqy,(]/.test(w.text) ? 0.2 * w.size : 0;
    if (w.turned) return [w.turned[0] - up, w.turned[1] - wide / 2, w.turned[0] + down, w.turned[1] + wide / 2];
    const left = w.align === 'right' ? w.x - wide : w.align === 'center' ? w.x - wide / 2 : w.x;
    return [left, w.y - up, left + wide, w.y + down];
}
const apart = (a, b) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
/* Does the line from a to b enter the box? Checked every half pixel. */
const enters = (a, b, box) => { const n = Math.ceil(2 * Math.hypot(b[0] - a[0], b[1] - a[1])) || 1; for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if (x > box[0] && x < box[2] && y > box[1] && y < box[3]) return true; } return false; };
const PHONE = 330, CURVE = '#6ee7ff';
/* A chart, on a phone 330 pixels wide unless told otherwise: every label is at least 9 pixels high and clear of the edge, of the others and of the curve. */
function readsOnPhone(p, id, cases, width = PHONE) {
    const el = p.els[id]; el.clientWidth = width;
    try {
        for (const values of cases) {
            p.set(values);
            const what = JSON.stringify(values), list = el.words.map(w => [w.text, boxOf(w)]); assert(list.length > 4, 'the chart has no labels');
            el.words.forEach(w => assert(w.size * width / el.width >= 9, `"${w.text}" is ${(w.size * width / el.width).toFixed(1)} px high at ${width} px`));
            list.forEach(([s, b], i) => {
                assert(b[0] >= 0 && b[1] >= 0 && b[2] <= el.width && b[3] <= el.height, `"${s}" runs off the chart at ${what}`);
                list.slice(i + 1).forEach(([o, c]) => assert(apart(b, c), `"${s}" touches "${o}" at ${what}`));
                el.lines.filter(l => l.color === CURVE).forEach(l => l.pts.forEach((q, j) => assert(q[2] || !enters(l.pts[j - 1], q, b), `the curve runs through "${s}" at ${what}`)));
            });
            checked += list.length;
        }
    } finally { delete el.clientWidth; }
}
/* Every mix of the values given for each control. */
const mixes = all => Object.entries(all).reduce((list, [id, values]) => list.flatMap(x => values.map(v => Object.assign({}, x, { [id]: v }))), [{}]);
const areaOf = pts => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const lengthOf = l => Math.hypot(l.x2 - l.x1, l.y2 - l.y1);

const UFLS = [[59.3, 5], [59.1, 10], [58.9, 15], [58.7, 20], [58.5, 25]];
// Three standard stages until 1 November 2026 (market notice M-A093026-01; Operating Guide of February 2026).
const UFLS_2021 = [[59.3, 5], [58.9, 15], [58.5, 25]];
const CONTINGENCY = 2805, PEAK = 91155;
const pages = {};
for (const id of ['06', '11', '12', '13']) run(`lesson ${id} loads`, () => { pages[id] = page('lesson-' + id); });

// ---------- rules that hold for all four ----------
const TITLES = {
    '06': 'Generators, Inertia and the Swing Equation', '11': 'ERCOT &mdash; An Islanded Grid and Its Market',
    '12': 'ERCOT Operations &mdash; Reserves, EEA Levels and Winter Storm Uri', '13': 'AEP &mdash; 765 kV and the Texas TDU Model'
};
for (const [id, p] of Object.entries(pages)) {
    run(`27-${id} title`, () => assert(p.html.includes(`<h2>${TITLES[id]}</h2>`), 'title changed'));
    // Windows checkouts use CRLF and the publishing machine LF; a mixture means an edit went wrong.
    run(`27-${id} line endings`, () => assert(!(/\r\n/.test(p.html) && /(^|[^\r])\n/.test(p.html)), 'CRLF and LF endings are mixed'));
    run(`27-${id} rounding`, () => gone(p.code, /AD\.fmt\([^;]*?, 0\)/));
    run(`27-${id} sources`, () => {
        const card = /<div class="sources">([\s\S]*?)<\/div>/.exec(p.html);
        assert(card, 'no Sources card');
        const links = [...card[1].matchAll(/<a ([^>]*)>/g)].map(m => m[1]);
        assert(links.length >= 5, `only ${links.length} source links`);
        links.forEach(a => assert(/href="https:\/\/[^"]+"/.test(a) && /target="_blank"/.test(a) && /rel="noopener"/.test(a), `bad link: ${a}`));
        gone(p.html, /wikipedia|wikimedia|altium\.com/i);
    });
    run(`27-${id} dollars`, () => {
        // MathJax reads $...$ as a formula, so two prices in one paragraph garble the text between them.
        const open = p.html.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<(p|ul)\b[^>]*\bno-mathjax\b[^>]*>[\s\S]*?<\/\1>/g, '');
        for (const block of open.split(/<\/?(?:p|li|td|th|div|h\d|summary)\b[^>]*>/)) {
            assert((block.match(/\$/g) || []).length < 2, `needs class no-mathjax: ${plain(block).trim().slice(0, 70)}`);
        }
        // The same for a caption, which a script puts into its host element.
        for (const [host, items] of Object.entries(p.steps).concat(Object.entries(p.panels))) for (const x of items) {
            const prices = Math.max(...`${x.text || ''}`.split(/<[^>]+>/).map(s => (s.match(/\$/g) || []).length));
            assert(prices < 2 || /\bno-mathjax\b/.test(p.els[host].getAttribute('class') || ''), `the host "${host}" needs class no-mathjax`);
        }
        for (const el of Object.values(p.els)) wordsOf(el.innerHTML).forEach(s => assert((s.match(/\$/g) || []).length < 2, `two prices in one label: ${s}`));
    });
    // Circuit drawings that a script puts straight into the page: labels inside, apart and clear of the wires.
    run(`27-${id} circuits`, () => p.specs.forEach(spec => { checked++; assert.deepStrictEqual(faults(symbols.diagram(spec)), [], spec.title); }));
    // A caption is a few lines, not a paragraph: about 80 letters make a line on a desktop, 45 under one of three pictures side by side.
    run(`27-${id} captions`, () => {
        const notes = [...p.html.replace(/<script>[\s\S]*?<\/script>|<details[\s\S]*?<\/details>/g, '').matchAll(/<p class="fig-note[^>]*>([\s\S]*?)<\/p>/g)].map(m => m[1]);
        for (const s of notes.concat(Object.values(p.steps).flat().map(x => x.text || '')).map(h => plain(h).trim())) { checked++; assert(s.length <= 245, `${s.length} letters: ${s.slice(0, 70)}`); }
    });
    run(`27-${id} defaults`, () => Object.values(p.els).forEach(el => assert(el.onStep !== false, `#${el.id} default ${el.value} is off its step, so a browser shows another number`)));
}

// ---------- 27-06 ----------
/* The swing equation again, on its own: fourth-order Runge-Kutta, 1 ms steps, working in hertz below 60. */
function swing(mva, H, loss, resp, seconds = 400) {
    const droop = 0.05, band = 0.017, lag = 3, h = 0.001;
    const rate = (t, x, g) => {
        const push = x > band ? x - band : x < -band ? x + band : 0;
        return [(30 / H) * (loss / mva - (Math.min(resp, loss) / mva) * Math.min(1, t / 0.25) - g), (push / (60 * droop) - g) / lag];
    };
    let x = 0, g = 0, low = 0, at = 0;
    for (let i = 0; i < seconds / h; i++) {
        const t = i * h, a = rate(t, x, g), b = rate(t + h / 2, x + a[0] * h / 2, g + a[1] * h / 2);
        const c = rate(t + h / 2, x + b[0] * h / 2, g + b[1] * h / 2), d = rate(t + h, x + c[0] * h, g + c[1] * h);
        x += h * (a[0] + 2 * b[0] + 2 * c[0] + d[0]) / 6; g += h * (a[1] + 2 * b[1] + 2 * c[1] + d[1]) / 6;
        if (x > low + 1e-12) { low = x; at = t + h; } else if (t > 15 && at < t - 10) break;
    }
    return { nadir: 60 - low, at };
}
/* With no fast reserve the deadband only delays the governor, so the low point has a closed form. */
function closedForm(mva, H, loss) {
    const droop = 0.05, band = 0.017, lag = 3, p = loss / mva, slope = 30 * p / H, settle = p * droop * 60;
    const s = 1 / (2 * lag), w = Math.sqrt(1 / (2 * H * droop * lag) - s * s), B = (slope - s * settle) / w;
    const t = ((Math.atan((s * settle + w * B) / (s * B - w * settle)) + Math.PI) % Math.PI) / w;
    const x = settle + Math.exp(-s * t) * (B * Math.sin(w * t) - settle * Math.cos(w * t));
    return { nadir: 60 - band - x, at: band / slope + t };
}
if (pages['06']) {
    const p = pages['06'], t = p.said();
    run('27-06 worked example', () => {
        const pu = CONTINGENCY / 45000, rate = 60 * pu / (2 * 2.89);
        figures(t, /2,805\/45,000 = ([\d.]+) pu/, pu);
        figures(t, /60 × ([\d.]+)\/\(2 × 2\.89\) = ([\d.]+) Hz\/s/, pu, rate);
        figures(t, /at 59\.3 Hz in about ([\d.]+) seconds/, 0.7 / rate);
        close(45000 * 2.89 / 1000, 130, 0.1, 'stored energy in the example');
        const now = 60 * CONTINGENCY / (2 * 109000);
        figures(t, /lowest on record in that paper is (\d+) GW·s, on 22 March 2021/, 109);
        has(t, /April 2026 slide gives 114\.64 GW·s/);
        figures(t, /the same loss gives ([\d.]+) Hz\/s, and 59\.3 Hz arrives in ([\d.]+) s/, now, 0.7 / now);
    });
    run('27-06 answers', () => {
        figures(t, /60 × 0\.2\/\(2 × 5\) = ([\d.]+) Hz\/s/, 60 * 0.2 / 10);
        figures(t, /60\(0\.025\)\/\(2×6\) = ([\d.]+) Hz\/s versus 60\(0\.025\)\/\(2×3\) = ([\d.]+) Hz\/s/, 0.125, 0.25);
    });
    run('27-06 wording', () => {
        has(t, /rule of thumb/, /1 April 2026/, /operators act below 105/, /Load shedding is not simulated/);
        gone(p.html, /2,?750/, /0\.0611/, /0\.634/, /Dyn11/, /moving toward/, /2&ndash;9 s/, /all three UFLS/, /4&ndash;6 s/);
    });
    run('27-06 step-up transformer', () => {
        const parts = p.specs[0].parts, at = key => parts.find(x => x.key === key).y, gsu = parts.find(x => x.key === 'xfmr_2w');
        assert(/\bYNd1\b/.test(gsu.value), 'vector group of the step-up transformer');
        // A symbol that is new here says what it is and what it does, beside the symbol.
        const words = parts.flatMap(x => [x.label, x.value]).concat(p.specs[0].texts.map(x => x.text)).filter(Boolean).join(' ');
        has(words, /generator step-up/, /potential transformer/, /small copy of the voltage, for meters and relays/, /surge arrester/, /passes a surge to ground/, /breaker/);
        gone(words, /PT1|LA1|\bG1\b/); has(p.text, /PT: potential transformer/, /GSU: generator step-up transformer/);
        // The high-voltage terminal of the symbol is its upper one, so the bus has to be above and the machine below.
        assert(!gsu.rotate && at('busbar') < at('breaker') && at('breaker') < at('xfmr_2w') && at('xfmr_2w') < at('generator'), 'order from the bus down: breaker, transformer, machine');
    });
    run('27-06 inertia by plant type', () => {
        // ERCOT, Inertia: Basic Concepts, 2024 edition, Table 1: seconds.
        const svg = p.svg('gen-h'), sec = scaleOf(svg, 'h-tick', [0, 2, 4, 6, 8, 10]), want = [[3.79, 5.09], [2.43, 5.2], [1.2, 9.3], [2, 3]], words = wordsOf(svg).join('|');
        marked(svg, 'h-bar', 4).forEach((b, i) => { close(sec(b.x), want[i][0], 0.03, `bar ${i + 1} start`); close(sec(b.x + b.width), want[i][1], 0.03, `bar ${i + 1} end`); has(words, new RegExp(`${want[i][0]}–${want[i][1]} s`)); });
        close(sec(one(svg, 'h-zero').cx), 0, 0.03, 'inverters');
        assert(/Nuclear\|.*Coal\|.*Combined-cycle gas\|.*Hydro\|.*Wind and solar\|inverters/.test(words), 'order of the rows: ' + words);
    });
    run('27-06 power in, power out', () => {
        const cards = p.panels['swing-balance'], net = cards.map(c => lengthOf(one(c.svg, 'pm')) - lengthOf(one(c.svg, 'pe')));
        assert.strictEqual(cards.length, 3); close(net[0], 0, 0.01, 'balanced');
        assert(net[1] < -10 && /slows/.test(wordsOf(cards[1].svg).join()) && /falls/.test(wordsOf(cards[1].svg).join()), 'more out than in must slow the rotor');
        assert(net[2] > 10 && /speeds/.test(wordsOf(cards[2].svg).join()) && /rises/.test(wordsOf(cards[2].svg).join()), 'more in than out must speed it up');
    });
    run('27-06 equal areas', () => {
        // Pm is half the peak of the curve, so the rotor starts at 30 degrees and cannot pass 150. Nothing gets out during the fault.
        const s = p.steps['swing-fault'], rad = Math.PI / 180, critical = Math.acos(0.5 * 120 * rad + Math.cos(150 * rad)) / rad;
        assert.strictEqual(s.length, 5);
        const areas = s.slice(2).map(x => [areaOf(one(x.svg, 'gain').pts), areaOf(one(x.svg, 'give').pts)]);
        const deg = scaleOf(s[0].svg, 'deg-tick', [0, 180]), far = i => Math.max(...one(s[i].svg, 'give').pts.map(q => deg(q[0]))), cleared = i => deg(one(s[i].svg, 'cleared').x1);
        close(areas[0][0] / areas[0][1], 1, 0.01, 'cleared in time: energy gained against energy given back'); assert(far(2) < 149, 'the swing stops short of the limit');
        close(areas[1][0] / areas[1][1], 1, 0.01, 'cleared at the last moment'); close(far(3), 150, 0.5, 'largest swing'); close(cleared(3), critical, 0.5, 'critical clearing angle');
        assert(cleared(4) > critical && areas[2][1] < 0.8 * areas[2][0], 'cleared too late: the area left must be too small');
        close(one(s[1].svg, 'fault-power').y1, one(s[1].svg, 'zero').y1, 0.01, 'output during the fault');
        has(p.said(), /critical clearing time/, /equal-area criterion/);
    });
    run('27-06 clearing time', () => {
        const svg = p.svg('clearing-budget'), cyc = scaleOf(svg, 'cycle-tick', [0, 2, 4, 6, 8, 10]);
        for (const [name, a, b] of [['relay', 0, 1], ['breaker', 1, 3], ['breaker-slow', 3, 4], ['target', 4, 5], ['critical', 6, 10]]) { const r = one(svg, name); close(cyc(r.x), a, 0.02, name + ' from'); close(cyc(r.x + r.width), b, 0.02, name + ' to'); }
        has(t, /about 1 cycle/, /2-3 cycles/, /6-10 cycles/, /4-5 cycle/, /stability study/);
        const slow = one(svg, 'breaker-slow'), named = labelsOf(svg).find(w => w.text === 'slower breaker');
        assert(named && named.x > slow.x + slow.width && named.y > slow.y && named.y < slow.y + slow.height, 'the dashed box has its name beside it');
    });
    run('27-06 design contingency on the trace', () => {
        const s = p.steps['trip-steps'], T = scaleOf(s[0].svg, 't-tick', [0, 1, 2, 3]), F = scaleOf(s[0].svg, 'hz-tick', [60, 59.8, 59.6, 59.4, 59.2, 59], 'y1');
        const slope = i => { const l = one(s[i].svg, 'slope'); return (F(l.y1) - F(l.y2)) / (T(l.x2) - T(l.x1)); }, hit = i => T(one(s[i].svg, 'cross').cx);
        const low = i => { const f = one(s[i].svg, 'trace').pts.map(q => F(q[1])); return Math.min(...f); };
        close(slope(0), 60 * CONTINGENCY / (2 * 130050), 0.006, 'initial slope'); close(hit(1), 0.7 / (60 * CONTINGENCY / (2 * 130050)), 0.01, 'time to 59.3 Hz');
        close(F(one(s[1].svg, 'stage').y1), 59.3, 0.003, 'first stage');
        const cases = [[2, 2.89, 0], [3, 2.89, 1800], [4, 109 / 45, 0]];
        for (const [i, H, resp] of cases) { const want = swing(45000, H, CONTINGENCY, resp).nadir; close(low(i), want, 0.006, `low point in step ${i + 1}`); figures(plain(s[i].text), /([\d.]+) Hz(?= low point|\.|, below| in the model)/, want); }
        close(slope(4), 60 * CONTINGENCY / (2 * 109000), 0.006, 'slope at 109 GW·s'); close(hit(4), 0.7 / (60 * CONTINGENCY / (2 * 109000)), 0.01, 'time to 59.3 Hz at 109 GW·s');
        assert(low(2) > 59.3 && low(4) < 59.3, 'governors alone hold at 130 GW·s and not at 109');
        s.forEach(x => has(wordsOf(x.svg).join('|'), /frequency, Hz/));
    });
    run('27-06 what the fast response is', () => {
        const step = plain(p.steps['trip-steps'][3].text);
        has(step, /1,800 MW of fast response of all kinds/, /illustration/, /FFR itself is capped at 450 MW/, /at the trip/, /15 cycles \(0\.25 s\)/, /At 59\.85 Hz, batteries on Fast Frequency Response \(FFR\) must act within/);
        has(p.text, /starts at the trip/, /reaches full output in 0\.25 s/); gone(step, /1,800 MW of it/);
    });
    run('27-06 inertia gauge', () => {
        const svg = p.svg('inertia-gauge'), g = scaleOf(svg, 'gws-tick', [100, 110, 120, 130]);
        for (const [name, v] of [['low-2017', 130], ['low-slide', 114.64], ['low-2021', 109], ['act', 105], ['floor', 100]]) close(g(one(svg, name).x1), v, 0.1, name);
        const band = name => { const r = one(svg, name); return [g(r.x), g(r.x + r.width)].map(v => Math.round(v)); };
        assert.deepStrictEqual([band('orange'), band('yellow')], [[100, 110], [110, 120]]); assert.strictEqual(band('green')[0], 120); assert.strictEqual(band('red')[1], 100);
        has(wordsOf(svg).join('|'), /114\.64/, /109/, /105/, /record lows of\|system inertia, GW·s/);
    });
    run('27-06 capability curve', () => {
        // Armature limit: a circle about zero power. Field limit: a circle about a point on the MVAr axis below zero. They meet at the rated point.
        const svg = p.svg('cap-curve'), o = one(svg, 'origin'), c = one(svg, 'field-centre'), far = (a, q) => Math.hypot(q[0] - a.cx, q[1] - a.cy);
        const arm = one(svg, 'armature').pts, field = one(svg, 'field').pts, end = one(svg, 'end-core').pts, rated = one(svg, 'rated');
        assert(c.cx === o.cx && c.cy > o.cy, 'centre of the field circle');
        arm.forEach(q => close(far(o, q), far(o, arm[0]), 0.3, 'armature circle')); field.forEach(q => close(far(c, q), far(c, field[0]), 0.3, 'field circle'));
        close(Math.hypot(field[field.length - 1][0] - rated.cx, field[field.length - 1][1] - rated.cy), 0, 0.3, 'field arc ends at the rated point'); close(Math.hypot(arm[0][0] - rated.cx, arm[0][1] - rated.cy), 0, 0.3, 'armature arc starts there');
        assert(field.every(q => far(o, q) <= far(o, arm[0]) + 0.3), 'the field limit must lie inside the armature circle'); assert(end.every(q => q[1] > o.cy), 'the under-excited limit lies on the absorbing side');
        has(t, /prime mover/, /under-excited absorbs/i, /Relay 40 \(loss of field\) trips it/, /slips poles/);
    });
    run('27-06 low point', () => {
        const cases = [[45000, 3.5, 2805, 1800], [45000, 3.5, 2805, 0], [45000, 2.5, 2805, 0], [30000, 2, 2805, 500], [90000, 8, 100, 0], [20000, 3, 5000, 1000], [45000, 3.5, 2805, 2800], [5000, 1, 5000, 0], [60000, 4, 500, 3000]];
        for (const [mva, H, loss, resp] of cases) {
            p.set({ 'sw-mva': mva, 'sw-h': H, 'sw-loss': loss, 'sw-resp': resp });
            const m = /^(-?[\d.]+) Hz at ([\d.]+) s$/.exec(p.out('sw-nadir')), want = swing(mva, H, loss, resp), what = `${mva} MVA, H ${H}, ${loss} MW lost, ${resp} MW fast`;
            // Below 57.5 Hz generators may trip at once, so the model has nothing to say there.
            const lost = want.nadir < 57.5; assert.strictEqual(!m, lost, `low point text: ${p.out('sw-nadir')}`);
            if (lost) { assert.strictEqual(p.out('sw-nadir'), 'below 57.5 Hz: outside this model'); has(p.out('sw-note'), /generators may trip at once/); }
            else close(Number(m[1]), want.nadir, 0.002 + 0.003 * (60 - want.nadir), `${what}: low point`);
            if (!lost && want.nadir < 59.99) close(Number(m[2]), want.at, 0.11, `${what}: time of the low point`);
            close(parseFloat(p.out('sw-rocof')), 60 * loss / mva / (2 * H), 0.0006, `${what}: initial rate`);
            const passed = UFLS.filter(s => want.nadir <= s[0]);
            if (passed.length) has(p.out('sw-note'), new RegExp(`at least ${passed[passed.length - 1][1]}% of load`));
            else has(p.out('sw-note'), /no automatic load-shed stage operates/);
            assert.strictEqual(/below first stage/.test(p.out('sw-margin')), want.nadir < 59.3, `${what}: margin wording ${p.out('sw-margin')}`);
            if (resp === 0) { const exact = closedForm(mva, H, loss); close(want.nadir, exact.nadir, 0.0005, `${what}: the two separate calculations`); close(want.at, exact.at, 0.005, `${what}: their times`); }
            checked += 4;
        }
    });
    run('27-06 more response than loss', () => {
        // A reserve stops once it has replaced what was lost, so the extra must change nothing.
        for (const [mva, H, loss, resp] of [[20000, 1, 100, 3000], [45000, 3.5, 500, 2000], [20000, 2, 1000, 1001]]) {
            p.set({ 'sw-mva': mva, 'sw-h': H, 'sw-loss': loss, 'sw-resp': loss }); const even = p.out('sw-nadir');
            p.set({ 'sw-mva': mva, 'sw-h': H, 'sw-loss': loss, 'sw-resp': resp }); checked += 2;
            assert.strictEqual(p.out('sw-nadir'), even, `${resp} MW against ${loss} MW lost`); has(p.out('sw-note'), /no automatic load-shed stage operates/, new RegExp(`Only ${loss.toLocaleString('en-US')} MW of the fast response is used`));
            const high = Math.max(...p.els['sw-canvas'].ops.filter(o => o[0] === 'lineTo').map(o => -o[2])); assert(Number.isFinite(high));
        }
    });
    run('27-06 line at the edge of the chart', () => {
        const el = p.els['sw-canvas'], rim = hz => el.words.find(w => w.text === hz).y - 4;
        for (const [mva, H, loss, resp] of [[5000, 1, 5000, 0], [5000, 8, 5000, 0], [10000, 2, 5000, 0], [10000, 3, 5000, 1000], [20000, 3, 5000, 0], [45000, 3.5, 2805, 1800]]) {
            p.set({ 'sw-mva': mva, 'sw-h': H, 'sw-loss': loss, 'sw-resp': resp });
            const line = el.lines.find(l => l.color === CURVE).pts, top = rim('60.2'), foot = rim('58.2'), low = swing(mva, H, loss, resp).nadir, what = `${mva} MVA, H ${H}`, last = line[line.length - 1];
            line.forEach((q, i) => { assert(q[1] >= top - 0.01 && q[1] <= foot + 0.01, `${what}: the line leaves the chart`); assert(!i || i === line.length - 1 || q[1] < foot - 0.01, `${what}: the line runs along the edge`); });
            assert.strictEqual(Math.abs(last[1] - foot) < 0.01, low < 58.2, `${what}: where the line stops`); checked += line.length;
            const said = el.words.map(w => w.text).join('|'); assert.strictEqual(/outside this model/.test(said), low < 57.5, `${what}: ${said}`); assert.strictEqual(/low point [\d.]+ Hz/.test(said), low >= 57.5 && low < 58.2, `${what}: ${said}`);
        }
    });
    run('27-06 chart on a phone', () => readsOnPhone(p, 'sw-canvas', mixes({ 'sw-mva': [5000, 45000, 90000], 'sw-h': [1, 3.5, 8], 'sw-loss': [100, 2805, 5000], 'sw-resp': [0, 1800, 5000] })));
    run('27-06 chart on a desktop', () => readsOnPhone(p, 'sw-canvas', mixes({ 'sw-mva': [5000, 10000, 20000, 45000, 90000], 'sw-h': [1, 2, 3.5, 8], 'sw-loss': [100, 1500, 2805, 5000], 'sw-resp': [0, 1800, 5000] }), 720));
    run('27-06 stages are running totals', () => {
        has(p.text, /The percentages are running totals/, /relays switch customers off automatically/);
        has(p.html, /Initial rate of change \(RoCoF\)</, /Lowest frequency \(nadir\)</, /Margin to load shedding</); gone(p.html, /UFLS margin/);
        const el = p.els['sw-canvas'];
        for (const width of [720, PHONE]) {
            el.clientWidth = width; p.set({ 'sw-mva': 45000, 'sw-h': 3.5, 'sw-loss': 2805, 'sw-resp': 1800 }); delete el.clientWidth;
            const at = s => el.words.find(w => w.text === s) || {}, first = el.words.find(w => /^59\.3\b.*5%$/.test(w.text));
            assert(first && at('so far').y < first.y && at('load shed').y < at('so far').y, `at ${width} px the totals have no heading: ${el.words.map(w => w.text).join('|')}`);
            gone(el.words.map(w => w.text).join('|'), /shed \d+%/, /sheds/); assert(at('low point').y < at('load shed').y, 'the yellow dot is named'); checked++;
        }
    });
    run('27-06 governor matters', () => {
        p.set({ 'sw-mva': 45000, 'sw-h': 3.5, 'sw-loss': 2805, 'sw-resp': 1800 });
        const shown = parseFloat(p.out('sw-nadir'));
        assert(shown > 59.7 && shown < 59.9, `default low point ${shown} is not near the reference 59.78 Hz`);
        UFLS.forEach(([hz, pct]) => assert(p.labels('sw-canvas').some(x => x.startsWith(hz.toFixed(1)) && x.includes(pct + '%')), `chart has no ${hz} Hz line`));
    });
}

// ---------- 27-11 ----------
const FLEET = { gas: 60559, solar: 42630, wind: 40932, storage: 22645, coal: 14058, nuclear: 5268, other: 727 };
const COUNTED = { wind: 1829 + 1641 + 4716, solar: 1839 + 1971 + 6122, storage: 9262 };
const FIRM = 65431 + 534 + (3678 - 2184) + 3431 + 412;
if (pages['11']) {
    const p = pages['11'], t = p.said();
    run('27-11 ties', () => {
        const ties = rowsOf(p.html, 'The four ties'), total = ties.reduce((a, r) => a + n(r[2].replace(' MW', '')), 0);
        assert.deepStrictEqual(ties.map(r => r[2]), ['220 MW', '600 MW', '300 MW', '100 MW']);
        figures(t, /Total import capability is ([\d,]+) MW — about ([\d.]+)% of peak/, total, 100 * total / PEAK);
        has(t, /three DC ties and one variable-frequency transformer \(VFT\), 1,220 MW in all/); gone(t, /four DC/);
        assert.strictEqual(p.specs[0].blocks.filter(b => /transformer/.test(String(b.sub))).map(b => b.label).join(), 'Laredo VFT', 'only Laredo is a transformer'); checked++;
        const ports = p.specs[0].parts.filter(x => x.key === 'port'), drawn = p.specs[0].texts.map(x => x.text);
        assert.strictEqual(ports.length, 4, 'ties drawn'); assert.strictEqual(drawn.slice().sort().join(), ties.map(r => r[2]).sort().join());
        assert(p.specs[0].parts.every(x => x.y < p.specs[0].height), 'a part is outside the drawing');
        // Two ties go to the Eastern side and two to Mexico, each through a converter and not through a plain switch.
        assert.strictEqual(ports.map(x => `${x.label} ${x.value}`).join(), 'SPP Eastern grid,SPP Eastern grid,CFE Mexico,CFE Mexico'); assert.strictEqual(p.specs[0].blocks.length, 4, 'converters drawn');
        assert(!p.specs[0].parts.some(x => x.key === 'breaker'), 'a tie is drawn as a breaker');
    });
    run('27-11 names spelled out', () => {
        has(t, /ERCOT, the grid run by the Electric Reliability Council of Texas/, /balancing authority \(the body that keeps supply and demand equal\)/, /independent system operator \(ISO\)/, /SPP is the Southwest Power Pool/, /CFE is the Comisión Federal de Electricidad/,
            /Public Utility Commission of Texas \(PUCT\)/, /Federal Energy Regulatory Commission \(FERC\)/, /automatic generation control/, /Winter Storm Uri \(February 2021, next lesson\)/, /Nameplate, the rating on the machine/, /firm load \(demand that has not agreed to be cut\)/,
            /ancillary services \(/, /interconnection means joining a new plant to the grid/, /curtailment \(/);
        gone(t, /FPA/);
    });
    run('27-11 map of the ties', () => {
        const s = p.svg('ercot-map'), links = marked(s, 'tie', 4), shape = one(s, 'texas').pts;
        // Read as north, east, Railroad, Laredo: the first two leave towards the Eastern side, the others towards Mexico.
        const [north, east, railroad, laredo] = links, inside = ([x, y]) => shape.reduce((hit, a, i) => { const b = shape[(i + 1) % shape.length]; return (a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !hit : hit; }, false);
        for (const l of links) assert(inside([l.x1, l.y1]) && !inside([l.x2, l.y2]), 'a tie does not cross the edge of Texas');
        // Parts of Texas lie outside ERCOT, so the whole state must not carry ERCOT's colour.
        assert(!/110, ?231, ?255|6ee7ff/i.test(one(s, 'texas').fill + one(s, 'texas').stroke), 'all of Texas is drawn in the colour of ERCOT'); checked++;
        assert(north.y2 < north.y1 && east.x2 > east.x1 && railroad.y2 > railroad.y1 && laredo.x2 < laredo.x1, 'a tie leaves the wrong way');
        assert(east.x1 > north.x1 && laredo.y1 < railroad.y1 && laredo.x1 < railroad.x1, 'the ties are in the wrong order');
        has(wordsOf(s).join(' '), /Western/, /Eastern/, /Mexico/, /Laredo/, /Railroad/, /North/, /East/); has(t, /Schematic, not to scale/, /214 of its 254/);
    });
    run('27-11 size of the ties', () => {
        const s = p.svg('import-scale'), v = scaleOf(s, 'gw-tick', [0, 20000, 40000, 60000, 80000]);
        bars(s, 'peak', v, [PEAK], 0); bars(s, 'ties', v, [220 + 600 + 300 + 100], 0);
    });
    run('27-11 frequency on each side of a tie', () => {
        const [ac, dc] = p.panels['dc-tie-inside'].map(x => x.svg);
        // Crossings of the middle line give the period of each drawn wave.
        const period = w => { const mid = w.pts[0][1], at = w.pts.filter((q, i) => i && (q[1] - mid) * (w.pts[i - 1][1] - mid) < 0 || (i && q[1] === mid)).map(q => q[0]); return 2 * (at[at.length - 1] - at[0]) / (at.length - 1); };
        close(period(one(ac, 'left-wave')) / period(one(ac, 'right-wave')), 1, 0.06, 'one frequency on an ordinary line');
        assert(Math.abs(period(one(dc, 'left-wave')) / period(one(dc, 'right-wave')) - 1) > 0.15, 'a DC tie must show two frequencies');
        const flat = one(dc, 'dc-link'), hall = one(dc, 'station'); assert(flat.y1 === flat.y2, 'the DC link is not level'); checked += 4;
        assert(hall.x < flat.x1 && flat.x2 < hall.x + hall.width && lengthOf(flat) < 20, 'the link must be short and inside one station'); has(wordsOf(dc).join(' '), /one station/, /each side keeps its own frequency/);
    });
    run('27-11 who regulates', () => {
        const [inside, across, rules] = p.panels['who-regulates'], border = s => one(s, 'border').x1, at = (s, name) => one(s, name).cx;
        assert((at(inside.svg, 'seller') - border(inside.svg)) * (at(inside.svg, 'buyer') - border(inside.svg)) > 0, 'the sale inside Texas crosses the border');
        assert((at(across.svg, 'seller') - border(across.svg)) * (at(across.svg, 'buyer') - border(across.svg)) < 0, 'the interstate sale does not cross the border');
        for (const s of [inside.svg, across.svg]) has(wordsOf(s).join('|'), /\|seller\|buyer\|/);
        has(inside.text, /PUCT oversees/, /largely fall/); has(across.text, /201\(b\)\(1\)/, /consumed outside it/); has(rules.text, /215/); has(t, /state lines, not about synchronism/);
        checked += 2;
    });
    run('27-11 mix chart', () => {
        const s = p.svg('mix-chart'); bars(s, 'fuel', scaleOf(s, 'mw-tick', [0, 20000, 40000, 60000]), Object.values(FLEET), 0);
        const labels = wordsAt(s, 'fuel-mw').map(x => n(x.replace(' MW', ''))); assert.deepStrictEqual(labels, Object.values(FLEET)); checked++;
    });
    run('27-11 battery growth', () => {
        const s = p.svg('battery-growth'), mw = scaleOf(s, 'mw-tick', [0, 5000, 10000, 15000, 20000], 'y1'), fleet = [1307, 5090, 16656, 22600];
        marked(s, 'fleet', 4).forEach((b, i) => { close(mw(b.y), fleet[i], 60, `bar ${i + 1}`); close(mw(b.y + b.height), 0, 60, `foot of bar ${i + 1}`); });
        close(mw(one(s, 'counted').y1), 9262, 60, 'counted for summer 2026');
        // The bars stand at their dates: ends of 2021, 2023 and 2025, and 30 November 2026.
        const at = marked(s, 'fleet', 4).map(b => b.x + b.width / 2); close((at[3] - at[2]) / (at[1] - at[0]), 11 / 24, 0.02, 'spacing of the dates'); close(at[2] - at[1], at[1] - at[0], 0.5, 'spacing of the year ends');
        figures(wordsAt(s, 'share').join(' '), /(\d+)% (\d+)%/, 100 * 9262 / 16656, 100 * 9262 / 22645);
        // Two ERCOT reports give 22,599.76 MW and 22,645 MW for this fleet, so the chart must say that its number is rounded.
        assert.deepStrictEqual(wordsOf(s).filter(w => /22,6/.test(w)), ['about 22,600']); assert(wordsOf(s).includes('MW'), 'the axis has no unit'); checked += 2;
    });
    run('27-11 two hours', () => {
        // December 2025 report, summer 2026, hour ending 5 p.m. and hour ending 9 p.m.
        const s = p.svg('peak-hours'), v = scaleOf(s, 'mw-tick', [0, 20000, 40000, 60000, 80000, 100000], 'y1');
        const five = [FIRM, COUNTED.solar, COUNTED.storage, COUNTED.wind, 817 + 5352], nine = [65431 + 530 + (3678 - 2184) + 3539 + 412, 297 + 318 + 988, 9262, 988 + 886 + 2547, 817 + 4365];
        for (const [name, parts, load, total] of [['five', five, 88639, 104850], ['nine', nine, 75971, 91875]]) {
            const stack = marked(s, name, 5); let top = 0;
            stack.forEach((b, i) => { close(v(b.y + b.height), top, 300, `${name} part ${i + 1} starts`); top += parts[i]; close(v(b.y), top, 300, `${name} part ${i + 1} ends`); });
            close(top, total, 2, 'total of the report'); close(v(one(s, name + '-load').y1), load, 300, 'firm peak load');
            figures(wordsAt(s, name + '-margin').join(' '), /\+([\d.]+)%/, 100 * (total / load - 1));
        }
        assert.deepStrictEqual(wordsAt(s, 'mw').map(x => n(/[\d,]+$/.exec(x)[0])), five.concat(nine)); checked++;
        // "Firm" must not name both the plants and the demand.
        const words = wordsOf(s); gone(words.join('|'), /firm/i); has(words.join('|'), /gas, coal,\|nuclear, other\|/, /demand\|to serve\|88,639/, /demand\|to serve\|75,971/, /18\.3% margin/, /20\.9% margin/, /all in MW/);
    });
    run('27-11 price at each bus', () => {
        // The cheapest dispatch by trying every one: three equal lines, A offers at 20, B at 60, at most 400 MW on line A-C.
        // Flows come from solving the network, with C as the reference: two equations for the angles at A and B.
        const flows = (a, b) => { const ta = (2 * a + b) / 3, tb = (a + 2 * b) / 3; return { ac: ta, bc: tb, ab: ta - tb }; };
        const cost = (load, extraA = 0, extraB = 0) => { let best = Infinity, use; for (let a = 0; a <= load + extraA + extraB + 1e-9; a += 0.5) { const b = load + extraA + extraB - a, f = flows(a - extraA, b - extraB); if (f.ac <= 400 + 1e-9 && 20 * a + 60 * b < best - 1e-9) { best = 20 * a + 60 * b; use = { a, b, f }; } } return { best, use }; };
        for (const load of [200, 450, 600, 650, 700, 850, 1000]) {
            p.set({ 'nodal-load': load });
            const s = p.svg('nodal-lab'), { best, use } = cost(load), step = 3, price = [cost(load, step).best, cost(load, 0, step).best, cost(load + step).best].map(c => (c - best) / step);
            if (load !== 600) assert.deepStrictEqual(wordsAt(s, 'price').map(x => Number(/\$(\d+)/.exec(x)[1])), price.map(Math.round), `prices at ${load} MW`);
            assert(wordsAt(s, 'price').every(x => /\/MWh$/.test(x)), 'a price has no unit');
            assert.deepStrictEqual(wordsAt(s, 'sells').map(x => Number(/(\d+) MW/.exec(x)[1])), [use.a, use.b], `output at ${load} MW`);
            assert.deepStrictEqual(wordsAt(s, 'flow').map(x => Number(/(\d+)/.exec(x)[1])), [use.f.ac, use.f.bc, Math.abs(use.f.ab)].map(Math.round), `flows at ${load} MW`);
            // Energy plus congestion must give the price at each bus.
            const note = plain(p.els['nodal-note'].innerHTML).replace(/\$/g, ''); checked += 4;
            [...note.matchAll(/([ABC]): (\d+) = (\d+) \+ \(?(-?\d+)\)?/g)].forEach((m, i) => { assert.strictEqual(Number(m[2]), Number(m[3]) + Number(m[4])); if (load !== 600) assert.strictEqual(Number(m[3]), Math.round(price[2]), 'energy part'); if (i === 2) checked++; });
            assert.strictEqual((note.match(/[ABC]: \d+ = /g) || []).length, 3, `price parts in "${note}"`);
        }
        // At exactly 600 MW the line is just full and the price has two fair values, so only output and flows are compared there.
        p.set({ 'nodal-load': 700 }); has(t, /An illustration, not ERCOT data/);
    });
    run('27-11 market clock', () => {
        const [ahead, real] = p.panels['market-clock'].map(x => x.svg), hour = scaleOf(ahead, 'hour-tick', [0, 6, 12, 18, 24]);
        close(hour(one(ahead, 'offers-close').x1), 10, 0.05, 'offers close'); close(hour(one(ahead, 'results').x1), 13.5, 0.05, 'results'); marked(ahead, 'hour', 24);
        const runs = marked(real, 'sced', 3), foot = runs[0].y + runs[0].height, mean = runs.reduce((a, b) => a + b.height, 0) / 3;
        close(foot - one(real, 'settled').y1, mean, 0.1, 'settlement price'); assert(new Set(runs.map(b => b.width)).size === 1, 'the runs are not equally long'); checked += 4;
        has(wordsOf(real).join('|'), /\|price\|/); has(t, /base point, the output it is told to make/);
        has(t, /5 December 2025/, /1 December 2010/, /HB_BUSAVG/, /LZ_WEST/, /same at every bus/, /co-optimizing all 24 hours/);
    });
    run('27-11 scarcity curve', () => {
        const s = p.svg('scarcity'), price = scaleOf(s, 'price-tick', [0, 5000], 'y1'), curve = one(s, 'curve').pts, floor = one(s, 'minimum').x1;
        curve.forEach((q, i) => { if (q[0] <= floor + 0.01) close(price(q[1]), 5000, 1, 'price at or below the minimum'); if (i) assert(q[1] >= curve[i - 1][1] - 1e-9, 'the price rises with more reserve'); });
        assert(price(curve[curve.length - 1][1]) < 50, 'the curve does not reach zero'); checked += curve.length; has(wordsOf(s).join('|'), /price of reserve, \$\/MW per hour/, /\|reserve, MW\|/); has(t, /3,000 MW minimum/, /Shape only/);
    });
    run('27-11 price limits', () => {
        const s = p.svg('price-caps'), v = scaleOf(s, 'usd-tick', [0, 3000, 6000, 9000], 'y1'), want = [9000, 9000, 9000, 5000, 5000, 5000, 5000, 5000, 2000, 2000, 2000, 2000], bar = marked(s, 'cap', 12);
        // Four periods of three limits each: VOLL, day-ahead cap, real-time cap.
        bar.forEach((b, i) => { close(v(b.y), want[i], 30, `limit ${i + 1}`); close(v(b.y + b.height), 0, 30, 'foot'); });
        assert.deepStrictEqual(wordsAt(s, 'cap-usd').map(x => n(x.replace('$', ''))), [9000, 5000, 5000, 2000, 2000]); checked++; has(wordsOf(s).join(' '), /to the end of 2021.*2022 to Dec 2025.*since RTC\+B.*over the threshold/); has(t, /1 January 2022/, /once scarcity revenue passes a threshold/);
        // Each number is about 34 wide at this size, and clear of every bar.
        labelsOf(s).filter(w => /^\d,000$/.test(w.text)).forEach(w => bar.forEach(b => { checked++; assert(apart([w.x - 18, w.y - 11, w.x + 18, w.y], [b.x, b.y, b.x + b.width, b.y + b.height]), `the number ${w.text} touches a bar`); }));
    });
    run('27-11 reserve times', () => {
        const s = p.svg('reserve-clock'), sec = logScaleOf(s, 's-tick', [0.1, 1, 10, 60, 600, 3600]), start = marked(s, 'start', 3).map(c => sec(c.cx)), hold = one(s, 'ecrs-hold');
        [15 / 60, 600, 1800].forEach((v, i) => close(start[i] / v, 1, 0.03, `response time ${i + 1}`));
        has(wordsOf(s).join('|'), /Fast Frequency Response: /, /Responsive Reserve: /, /ERCOT Contingency Reserve Service: /, /Non-Spinning Reserve: /); has(t, /Net load is demand less wind and solar/);
        close(sec(hold.x1) / 600, 1, 0.03, 'contingency reserve starts'); close(sec(hold.x2) / (600 + 3600), 1, 0.03, 'contingency reserve lasts an hour');
        const rows = rowsOf(p.html, 'how scarcity is priced'); assert.strictEqual(rows.length, 5); has(rows[1].join(' '), /15 cycles \(0\.25 s\)/, /450 MW of RRS/); has(rows[2][2], /at least 2,300 MW/); has(rows[3].join(' '), /June 2023/); has(rows[4][1], /30 minutes/);
    });
    run('27-11 interconnection steps', () => {
        const s = p.svg('ic-flow'), at = marked(s, 'stage', 4), words = wordsOf(s).join(' '); assert(at.every((b, i) => !i || b.y >= at[i - 1].y + at[i - 1].height), 'the steps are out of order'); assert(at.every(b => b.x === at[0].x), 'the steps are not in one column'); checked += 2;
        has(words, /Screening study.*Full Interconnection Study.*steady-state.*stability.*short-circuit.*facility.*Agreement/i); has(t, /is not intended to determine the deliverability of power/, /connect-and-manage/, /Order 2023/, /Planning Guide/);
    });
    run('27-11 queue bars', () => {
        const s = p.svg('queue-bars'), v = scaleOf(s, 'mw-tick', [0, 50000, 100000, 150000]);
        has(wordsOf(s).join('|'), /160,098 MW\|asked to connect\|/);
        { const bar = marked(s, 'asked', 4)[0], label = labelsOf(s).find(x => x.text === 'asked to connect'); checked++; assert(label.x > bar.x && label.x + 16 * 14 * 0.6 < bar.x + bar.width && label.y > bar.y && label.y < bar.y + bar.height, 'the name of the purple bars does not stand in the first one'); } bars(s, 'asked', v, [160098, 155782, 94431, 50813], 0); bars(s, 'running', v, [FLEET.storage, FLEET.solar, FLEET.gas, FLEET.wind], 0);
    });
    run('27-11 large loads', () => {
        const s = p.svg('load-queue'), v = scaleOf(s, 'mw-tick', [0, 100000, 200000, 300000, 400000]); bars(s, 'load', v, [474000, 180072, PEAK], 0);
        figures(wordsOf(s).join('|'), /all-time peak demand, ([\d,]+) MW/, PEAK);
        has(t, /about 474,000 MW/, /after 31 December 2025 curtailable during firm load shed unless designated critical/);
    });
    run('27-11 fleet', () => {
        const total = Object.values(FLEET).reduce((a, b) => a + b, 0), rows = rowsOf(p.html, '<h3>Generation mix');
        close(total, 186820, 1, 'fleet total');
        Object.values(FLEET).forEach((mw, i) => { assert.strictEqual(n(rows[i][2].replace(' MW', '')), mw, rows[i][0]); assert.strictEqual(rows[i][1], (100 * mw / total).toFixed(1) + '%', rows[i][0]); checked += 2; });
        figures(t, /all sources together come to ([\d,]+) MW/, 186820);
        figures(t, /that is (\d+)% of the wind, (\d+)% of the solar and (\d+)% of the batteries/, ...['wind', 'solar', 'storage'].map(k => 100 * COUNTED[k] / FLEET[k]));
        figures(t, /(\d+)% of the 16,656 MW in place at the end of 2025, and (\d+)% of today's fleet/, 100 * 9262 / 16656, 100 * 9262 / FLEET.storage);
        figures(t, /about ([\d,]+) MW from wind, ([\d,]+) MW from solar and ([\d,]+) MW from batteries/, COUNTED.wind, COUNTED.solar, COUNTED.storage);
        figures(t, /Batteries: (\d+)-fold in under five years/, 22600 / 1307);
        has(t, /214 of 254/, /91,155 MW/, /four large interconnections/);
    });
    run('27-11 market', () => {
        has(t, /LMP = energy \+ congestion(?! \+)/, /Ancillary Service Demand Curve/, /at least 1 h/, /real-time offer cap is \$2,000/, /1:30 p\.m\./, /57 hours/);
        gone(p.html, /congestion \+ loss/, /ORDC does this/, /2,800 MW/, /2 h duration/, /around 10 a\.m\./);
    });
    run('27-11 queues', () => {
        has(t, /1,855 active requests totaling 465,774 MW/, /30 November 2026/, /4\.7% of wind/, /ERCOT studies large loads in groups\. On 10 December 2026, the first group study included 344 large\s+loads with 180,072 MW/, /withdraw or reduce their loads until 29 January 2027, so these numbers may still fall/, /For new plants, ERCOT's Planning Guide still\s+describes a study for each project/);
        // ERCOT, report of 10 December 2026, table 1: 51 loads connected before March 2022 with 9,022 MW and 59 by July 2026 with 15,496 MW needed no check.
        figures(t, /first group study included ([\d,]+) large\s+loads with ([\d,]+) MW/, 234 + 51 + 59, 180072);
        figures(t, /Of these, (\d+) were connected by July 2026, and ERCOT did not check them\. It\s+checked (\d+) others/, 51 + 59, 252);
        figures(t, /accepted (\d+)\s+of them with ([\d,]+) MW and turned down the other (\d+), so they are not among the (\d+)/, 344 - 110, 155555, 252 - 234, 344);
        close(180072 - 9022 - 15496, 155555, 1.5, 'the loads that ERCOT checked');
        assert(160098 + 155782 + 94431 + 50813 <= 465774, 'fuel split is larger than the queue');
        for (const mw of ['160,098', '155,782', '94,431', '50,813']) has(t, new RegExp(mw));
    });
    run('27-11 old values', () => gone(p.html, /213 of 254/, /91,?134/, /one of the three/, /Eagle Pass<\/td>/, /150 MW/, /five (DC links|ties)/, /41,?034/, /41,?035/, /21,?177/, /5,?029/, /31%/, /48000/,
        /historically treated/, /889 MW/, /8\.5 GW/, /8 TWh/, /22%\)/, /2,008/, /453,562/, /410 GW/, /does not cross state lines synchronously/, /in the relevant sense/, /unusually high/, /few hundred hours/, /highest renewable curtailment/));
    run('27-11 evening hour', () => {
        // December 2025 report, summer 2026: solar counted at the peak-load hour and at the peak net-load hour, three regions.
        const evening = 297 + 318 + 988;
        figures(t, /solar falls from ([\d,]+) MW to ([\d,]+) MW/, COUNTED.solar, evening); has(t, /hour ending 9 p\.m\./, /20\.9%/); gone(t, /at the hours when the system is at risk/);
    });
    run('27-11 calculator', () => {
        figures(t, /The firm part is fixed at ([\d,]+) MW/, FIRM);
        const own = FIRM + COUNTED.wind + COUNTED.solar + COUNTED.storage + 817 + 5352;
        figures(t, /ERCOT's own margin for that hour is ([\d.]+)%/, 100 * (own / 88639 - 1));
        const try1 = (w, s, b, peak) => {
            p.set({ 'elcc-wind': w, 'elcc-solar': s, 'elcc-batt': b, 'elcc-peak': peak });
            const counted = w * COUNTED.wind / FLEET.wind + s * COUNTED.solar / FLEET.solar + b * COUNTED.storage / FLEET.storage, have = FIRM + counted, margin = 100 * (have / peak - 1);
            close(n(p.out('elcc-count').replace(' MW', '')), counted, 1, 'counted MW');
            // Round axis values: equal steps of 1, 2 or 5 times a power of ten.
            const axis = p.labels('elcc-canvas').filter(x => /^[\d,]+$/.test(x)).map(n).sort((a, b) => a - b), gap = axis[1] - axis[0]; checked++;
            assert(axis.length >= 4 && axis[0] === 0 && axis.every((v, i) => v === i * gap) && /^[125]0*$/.test(String(gap)), `axis values ${axis}`);
            const m = /([\d,]+) MW\s+\(([+-][\d.]+)%\)/.exec(p.out('elcc-margin'));
            assert(m, `margin text ${p.out('elcc-margin')}`);
            close(n(m[1]), have, 1, 'firm plus counted'); close(Number(m[2]), margin, 0.06, 'margin');
            assert.strictEqual(/BELOW/.test(p.out('elcc-note')), margin < 0, 'shortage message'); checked += 4;
            if (margin >= 0) has(p.out('elcc-note'), /former planning target was 13\.75%/, /16 TAC 25\.508/);
            else has(p.out('elcc-note'), /Energy Emergency Alert \(EEA, next lesson\)/);
            // The chart draws no firm plants, so the note gives them; each share says what it is a share of.
            figures(p.out('elcc-note'), /firm plants, ([\d,]+) MW/, FIRM);
            [[w, 'wind'], [s, 'solar'], [b, 'storage']].forEach(([mw, k]) => { checked++; const want = mw ? `${Math.round(100 * COUNTED[k] / FLEET[k])}% counts` : 'none'; assert(p.labels('elcc-canvas').includes(want), `no label "${want}"`); });
            return margin;
        };
        const value = id => Number(/value="(\d+)"/.exec(new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(p.html)[0])[1]);
        const start = try1(...['elcc-wind', 'elcc-solar', 'elcc-batt', 'elcc-peak'].map(value));
        assert(start > 7 && start < 9, `default margin ${start}`);
        close(value('elcc-wind'), FLEET.wind, 50, 'wind default'); close(value('elcc-solar'), FLEET.solar, 50, 'solar default'); close(value('elcc-batt'), FLEET.storage, 50, 'storage default'); close(value('elcc-peak'), PEAK, 50, 'peak default');
        try1(0, 0, 0, 91200); try1(80000, 80000, 60000, 120000); try1(20000, 10000, 5000, 60000);
    });
    run('27-11 peak label clear of the bars', () => {
        const el = p.els['elcc-canvas'], cases = mixes({ 'elcc-wind': [0, 80000], 'elcc-solar': [0, 80000], 'elcc-batt': [0, 60000], 'elcc-peak': [60000, 91200, 98000, 120000] });
        for (const width of [undefined, PHONE]) for (const values of cases) {
            el.clientWidth = width; p.set(values); const label = boxOf(el.words.find(w => w.text === 'peak demand'));
            // The first box is the background.
            el.boxes.slice(1).forEach(b => { checked++; assert(apart(label, [b.x, b.y, b.x + b.w, b.y + b.h]), `"peak demand" crosses a bar at ${JSON.stringify(values)}`); });
        }
        delete el.clientWidth; readsOnPhone(p, 'elcc-canvas', cases);
    });
}

// ---------- 27-12 ----------
if (pages['12']) {
    const p = pages['12'], t = p.said();
    /* An upright or level bar from one value to another, on a scale read off the drawing. */
    const spans = (bar, value, from, to, tol, what, along = ['x', 'width']) => { close(value(bar[along[0]]), from, tol, what + ' starts'); close(value(bar[along[0]] + bar[along[1]]), to, tol, what + ' ends'); checked += 2; };
    run('27-12 frequency bands', () => {
        const s = p.svg('freq-band'), hz = scaleOf(s, 'hz-tick', [59.9, 59.95, 60, 60.05, 60.1]), eps = 0.030;
        spans(one(s, 'trigger'), hz, 60 - 3 * eps, 60 + 3 * eps, 0.0005, 'trigger limits');
        spans(one(s, 'mechanical'), hz, 60 - 0.034, 60 + 0.034, 0.0005, 'mechanical deadband'); spans(one(s, 'electronic'), hz, 60 - 0.017, 60 + 0.017, 0.0005, 'electronic deadband');
        marked(s, 'epsilon', 3).forEach((l, i) => { close(hz(l.x1), 60 + i * eps, 0.0005, 'epsilon starts'); close(hz(l.x2), 60 + (i + 1) * eps, 0.0005, 'epsilon ends'); });
        assert.deepStrictEqual(wordsOf(s).filter(w => /0\.030|ε/.test(w)), ['3 × ε₁, 0.030 Hz each']);
        has(t, /Control Performance Standard 1/, /area control error/, /North American Electric Reliability Corporation/);
        has(t, /0\.030 Hz for ERCOT/, /59\.91-60\.09 Hz/, /not to be exceeded for more than 30 minutes in a row/, /0\.034 Hz for mechanical/, /0\.017 Hz for electronic/);
    });
    run('27-12 epsilon and droop', () => {
        has(p.panels['freq-control'][0].title, /frequency may stray the most/); has(p.panels['freq-control'][0].text, /target bound, in hertz, on each grid’s frequency error/);
        const [eps, droop] = p.panels['freq-control'].map(x => x.svg), bar = marked(eps, 'eps', 4).map(b => b.width);
        [0.030, 0.0228, 0.021, 0.018].forEach((v, i) => close(bar[i] / bar[0], v / 0.030, 0.005, `frequency bound ${i + 1}`));
        const hz = scaleOf(droop, 'hz-tick', [60, 59, 58, 57], 'y1'), pct = scaleOf(droop, 'pct-tick', [0, 50, 100]);
        // Droop is the change of frequency, as a share of 60 Hz, that moves a machine through its full output.
        for (const [name, d] of [['droop-4', 0.04], ['droop-5', 0.05]]) { const l = one(droop, name); close(pct(l.x1), 0, 0.5, name); close(hz(l.y1), 60, 0.02, name); close(pct(l.x2), 100, 0.5, name); close(hz(l.y2), 60 * (1 - d), 0.02, name); }
    });
    run('27-12 alert steps', () => {
        const steps = p.steps['eea-steps'], limits = [3000, 2500, 2000, 1500]; assert.strictEqual(steps.length, 5, 'steps');
        // The counter under the picture counts steps. "Level 3 of 5" under EEA1 would contradict the alert level.
        assert(/^(Step|undefined)$/.test(String(p.options['eea-steps'].word)), `the counter says ${p.options['eea-steps'].word}`); checked++;
        p.set({ 'ee-prc': 2600, 'ee-f': 59.98, 'ee-dur': 0, 'ee-load': 65000 });
        marked(p.svg('ee-gauge'), 'zone', 5).forEach((z, i) => { checked++; if (i) assert.strictEqual(one(steps[i].svg, 'prc').fill, z.fill, `colour of level ${i} here and in the calculator`); else assert.notStrictEqual(one(steps[1].svg, 'prc').fill, z.fill, 'Watch has the colour of normal operations'); });
        has(wordsOf(steps[4].svg).join('|'), /firm load shed: customers cut off/); has(steps[1].text, /Emergency Response Service: customers under contract to cut their use/);
        steps.forEach((s, i) => {
            const mw = scaleOf(s.svg, 'mw-tick', [0, 1000, 2000, 3000], 'y1'), tank = one(s.svg, 'prc'), level = mw(tank.y);
            marked(s.svg, 'limit', 4).forEach((l, k) => close(mw(l.y1), limits[k], 15, `limit ${k + 1}`)); close(mw(tank.y + tank.height), 0, 15, 'foot');
            // Each step shows the reserve between its own limit and the next one.
            assert((i === 0 || level < limits[i - 1]) && (i === 4 || level > limits[i]), `step ${i + 1} shows ${level} MW`); checked++;
        });
        // Operating Guide 4.5.3(4), 4.5.3.1(2) and 4.5.3.3: what ERCOT will declare, and what it may.
        const rows = rowsOf(p.html, 'Energy Emergency Alert levels').map(r => r.join(' ')), quiz = /What are the current EEA1\/2\/3 PRC thresholds\?(.*?)Why did ERCOT shed load/.exec(p.text)[1];
        has(steps[1].title, /Watch/); has(plain(steps[2].text), /DC ties/, /most storage must stop charging/); has(plain(steps[3].text), /voltage reduction/, /ECRS and RRS/); has(plain(steps[4].text), /100 MW blocks/);
        for (const x of [plain(steps[1].text), rows[0]]) has(x, /Non-Spin/, /above 3,000 MW/, /30 min/, /may/);
        for (const x of [plain(steps[2].text), rows[1], quiz]) has(x, /2,500 MW/, /no recovery expected within 30 min|no recovery is expected within 30 min/);
        for (const x of [plain(steps[3].text), rows[2], quiz]) has(x, /2,000 MW/, /no recovery (is )?expected within 30 min/, /may[^.;]*15 min[^.;]*in a row/i);
        for (const x of [plain(steps[4].text), rows[3], quiz]) { has(x, /cannot be held above 1,500 MW/, /25 min[^.;]*in a row/, /at once[^.;]*59\.5 Hz/i, /may[^.;]*20 min/i, /may[^;]*59\.8 Hz/i); gone(x, /20-25/); }
    });
    run('27-12 frequency ladder', () => {
        const s = p.svg('freq-ladder'), hz = scaleOf(s, 'hz-tick', [60, 59.5, 59, 58.5], 'y1'), stage = marked(s, 'stage', 5), up = ['y', 'height'];
        stage.forEach((b, i) => { close(hz(b.y), UFLS[i][0], 0.005, `stage ${i + 1}`); close(b.width / stage[0].width, UFLS[i][1] / UFLS[0][1], 0.01, `share of stage ${i + 1}`); has(wordsOf(s).join(' | '), new RegExp(`${UFLS[i][0]} Hz: shed ≥${UFLS[i][1]}%`)); });
        has(p.text, /relays disconnect at least this share of the load, as running totals/, /slow stages act only if frequency stays low/, /PRC here stands for Protection and Control/);
        const nine = one(s, 'nine'), band = one(s, 'normal'); close(hz(nine[up[0]]), 59.4, 0.005, 'nine-minute band, top'); close(hz(nine.y + nine.height), 58.4, 0.005, 'nine-minute band, foot');
        close(hz(band.y), 60.09, 0.005, 'trigger limit, top'); close(hz(band.y + band.height), 59.91, 0.005, 'trigger limit, foot'); close(hz(one(s, 'anti-stall').y1), 59.5, 0.005, 'anti-stall'); close(hz(one(s, 'eea3').y1), 59.8, 0.005, 'EEA3');
        has(wordsOf(s).join(' | '), /59\.8 Hz: EEA3 may be declared/, /below it, EEA3 is declared at once/);
        has(t, /no automatic trip above 59\.4 Hz/, /at least a 9-minute delay in the 58\.4-59\.4 Hz band/, /6-30 cycles/);
    });
    run('27-12 live gauge', () => {
        for (const [prc, f] of [[2600, 59.98], [1400, 59.3], [6000, 58.2], [500, 60.1], [2000, 59.91]]) {
            p.set({ 'ee-prc': prc, 'ee-f': f, 'ee-dur': 0, 'ee-load': 65000 });
            const s = p.svg('ee-gauge'), mw = scaleOf(s, 'gauge-mw', [0, 2000, 4000, 6000], 'y1'), hz = scaleOf(s, 'gauge-hz', [60, 59.5, 59, 58.5], 'y1');
            close(mw(one(s, 'at-mw').y1), prc, 30, 'reserve pointer'); close(hz(one(s, 'at-hz').y1), f, 0.01, 'frequency pointer');
            for (const [name, words] of [['at-mw', '4,000'], ['at-hz', '59.5']]) { checked++; assert(one(s, name).x1 - labelsOf(s).find(w => w.text === words).x >= 8, `the pointer ${name} touches the numbers`); }
            // Every tick of both scales carries its number, at its own height and left of its tick.
            for (const [name, values] of [['gauge-mw', ['0', '2,000', '4,000', '6,000']], ['gauge-hz', ['60', '59.5', '59', '58.5']]]) marked(s, name, 4).forEach((k, i) => { checked++; assert(labelsOf(s).some(w => w.text === values[i] && Math.abs(w.y - 5 - k.y1) < 1 && w.x < k.x1), `the tick ${values[i]} has no number`); });
            has(wordsOf(s).join(' '), /red: below 59\.4 Hz, the 9-minute trip clock runs/, /white arrows: the values set above/);
            const zones = marked(s, 'zone', 5), tops = [6000, 3000, 2500, 2000, 1500]; zones.forEach((z, i) => { close(mw(z.y), tops[i], 30, `zone ${i + 1}`); close(mw(z.y + z.height), tops[i + 1] || 0, 30, `zone ${i + 1}`); });
        }
    });
    run('27-12 night in steps', () => {
        const steps = p.steps['uri-night'], first = steps[0].svg, mw = scaleOf(first, 'mw-tick', [0, 1000, 2000], 'y1'), min = scaleOf(first, 'min-tick', [0, 30, 60, 90]);
        marked(first, 'alert', 3).forEach((c, i) => { close(min(c.cx), [9, 15, 67][i], 0.5, 'time of the alert'); close(mw(c.cy), [2500, 2300, 1761][i], 15, 'reserve at the alert'); }); has(wordsOf(first).join('|'), /01:07 EEA2: frequency under 59\.91 Hz/); gone(wordsOf(first).join('|'), /below 1,750/); close(min(one(first, 'eea3').x1), 80, 0.5, 'EEA3');
        // Minutes after midnight that each picture reaches, and the running total of load shed.
        const at = [[83, 1000], [111.2, 5000], [114.5, 5000], [115.083, 8500], [119.6, 10500]]; assert.strictEqual(steps.length, 7, 'steps');
        at.forEach(([end, shed], i) => {
            const s = steps[i + 1].svg, time = scaleOf(s, 'min-tick', [80, 90, 100, 110, 120]), hz = scaleOf(s, 'hz-tick', [60, 59.8, 59.6, 59.4, 59.2], 'y1'), load = scaleOf(s, 'shed-tick', [0, 10000, 20000], 'y1'), b = one(s, 'shed'), now = one(s, 'now');
            close(time(now.cx), end, 0.15, `end of step ${i + 2}`); close(load(b.y), shed, 80, `load shed in step ${i + 2}`); close(load(b.y + b.height), 0, 80, 'foot');
            close(hz(now.cy), [59.94, 59.337, 59.302, 59.4, 59.88][i], 0.003, `frequency in step ${i + 2}`); close(hz(one(s, 'clock').y1), 59.4, 0.003, 'clock line'); close(hz(one(s, 'relay').y1), 59.3, 0.003, 'relay line');
            // A bar of 5,000 MW on a scale in thousands would read a thousand times too much.
            marked(s, 'shed-tick', 3).forEach((k, j) => { checked++; assert(labelsOf(s).some(w => w.text === ['0', '10,000', '20,000'][j] && Math.abs(w.y - 5 - k.y1) < 1 && w.x < k.x1), `the shed scale has no ${['0', '10,000', '20,000'][j]}`); });
            has(wordsOf(s).join('|'), /load shed,\|MW/, /frequency, Hz/); gone(wordsOf(s).join('|'), /thousand/); if (!i) has(wordsOf(s).join('|'), /frequency now: 59\.94 Hz/);
            if (i) { const line = one(s, 'trace').pts; close(time(line[line.length - 1][0]), end, 0.15, 'trace ends'); close(Math.min(...line.map(q => hz(q[1]))), i < 2 ? 59.337 : 59.302, 0.003, 'lowest so far'); }
        });
        const days = steps[6].svg, hour = scaleOf(days, 'day-tick', [0, 24, 48, 72, 96, 120]), bar = one(days, 'outage');
        spans(bar, hour, 1 + 20 / 60, 1 + 20 / 60 + 70.5, 0.3, 'load shedding'); close(hour(one(days, 'peak').x1), 19, 0.3, 'peak'); close(hour(one(days, 'normal').x1), 96 + 10 + 35 / 60, 0.3, 'normal operations');
        assert(hour(bar.x + bar.width) < 72 && hour(bar.x + bar.width) > 66, 'shedding must end just before midnight on 17 February'); checked++;
        has(wordsOf(first).join('|'), /PRC, MW/, /00:09 Watch.*00:15 EEA1.*01:07 EEA2.*01:20 EEA3/); has(p.text, /US Central Standard Time \(CST\)/);
        has(steps.map(x => x.title + ' ' + plain(x.text) + ' ' + wordsOf(x.svg).join(' ')).join(' '), /00:09.*00:15.*01:07.*01:20.*01:51.*01:54.*01:55.*02:00.*19:00.*around midnight on 17-18 February.*70\.5 hours.*19 February at 10:35/);
        // 70.5 hours from 01:20; ERCOT's presentation has the last orders cancelled just after midnight.
        close((1 + 20 / 60 + 70.5) / 24, 3, 0.01, 'end of the shedding, in days after 15 February'); has(rowsOf(p.html, 'Winter Storm Uri, February 2021</h3>')[9][0], /around midnight, 17-18 Feb/); gone(p.html, /late Feb 17/, /late on 17 February/);
        assert.strictEqual(rowsOf(p.html, 'Winter Storm Uri, February 2021</h3>').length, 10, 'rows in the folded table');
    });
    run('27-12 nine-minute clock', () => {
        const s = p.svg('uri-clock'), m = scaleOf(s, 'min-tick', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); spans(one(s, 'used'), m, 0, 4 + 23 / 60, 0.02, 'time used'); spans(one(s, 'left'), m, 4 + 23 / 60, 9, 0.02, 'time left'); has(wordsOf(s).join('|'), /minutes below 59\.4 Hz/);
    });
    run('27-12 causes drawn', () => {
        const out = p.svg('uri-out'); bars(out, 'out', scaleOf(out, 'mw-tick', [0, 10000, 20000, 30000, 40000, 50000]), [52277, 14702], 0);
        const [fuel, cause] = p.panels['uri-why'].map(x => x.svg), unit = marked(fuel, 'fuel', 5).map(b => b.width); [58, 27, 7, 6, 2].forEach((v, i) => close(unit[i] / unit[0], v / 58, 0.006, `fuel ${i + 1}`));
        assert(one(fuel, 'nuclear').width <= unit[0] / 58 + 0.01, 'nuclear is under 1%');
        const part = marked(cause, 'cause', 3).map(b => b.width); [44.2, 31.4, 100 - 44.2 - 31.4].forEach((v, i) => close(part[i] / part[0], v / 44.2, 0.006, `cause ${i + 1}`)); close(one(cause, 'gas').width / part[1], 27.3 / 31.4, 0.006, 'natural gas supply'); checked += 10;
        has(wordsOf(fuel).join(' '), /gas 58% wind 27% other 7% coal 6% solar 2% nuclear under 1%/); has(p.panels['uri-why'][0].text, /whole event area/);
        has(t, /75% of outages were freezing \(44\.2%\) or fuel supply \(31\.4%\)/, /27\.3% of everything/);
    });
    run('27-12 feedback loop', () => {
        const s = p.svg('uri-loop'), box = marked(s, 'link', 4).map(b => [b.x + b.width / 2, b.y + b.height / 2]), arrow = marked(s, 'loop', 4), near = (x, y) => box.map((c, i) => [Math.hypot(c[0] - x, c[1] - y), i]).sort((a, b) => a[0] - b[0])[0][1];
        // less gas -> plants short of fuel -> load shed -> gas sites lose power -> less gas
        arrow.forEach((l, i) => { checked++; assert.strictEqual(near(l.x1, l.y1), i); assert.strictEqual(near(l.x2, l.y2), (i + 1) % 4, `arrow ${i + 1} points to the wrong box`); });
        has(wordsOf(s).join(' '), /less gas.*short of fuel.*sheds load.*lose power/i, /freezing, shut-ins: 43\.3% of the drop/, /power cuts: 21\.5% of the drop/, /70\.1%/); has(t, /storm damage to power lines/, /one system/);
    });
    run('27-12 cost ranges', () => {
        const s = p.svg('uri-cost'), b = scaleOf(s, 'usd-tick', [0, 100, 200, 300]), cost = marked(s, 'cost', 3);
        [[0, 4.3], [86, 129], [197, 296]].forEach(([from, to], i) => spans(cost[i], b, from, to, 0.6, `cost ${i + 1}`)); close(b(one(s, 'over').x1), 100, 0.6, 'whole storm');
    });
    run('27-12 changes drawn', () => {
        const list = p.panels['uri-changes']; assert.strictEqual(list.length, 6, 'changes');
        const size = (svg, name, want, side) => { const b = marked(svg, name, want.length).map(x => x[side]); want.forEach((v, i) => close(b[i] / b[0], v / want[0], 0.01, `${name} ${i + 1}`)); };
        size(list[1].svg, 'cap', [9000, 5000, 2000], 'height'); size(list[2].svg, 'hold', [2, 1], 'width'); size(list[3].svg, 'fund', [5, 38.9], 'width');
        has(wordsOf(list[0].svg).join(' '), /25\.55/, /transmission/); has(list[0].text, /Railroad Commission, which regulates oil and gas/); has(list[2].text, /June 2023/); has(list[3].text, /can be told when to run/); has(list[4].text, /5 December 2025/); has(list[5].text, /commit to supply power when the grid is tight/);
        has(p.text, /16 TAC\) §25\.55/, /12 hours in a rolling 24/, /3% 20-year loans/, /up to 60%/, /December 2024/, /\$1B a year/);
        has(wordsOf(list[1].svg).join('|'), /now, day ahead/, /now, real time/); has(wordsOf(list[2].svg).join('|'), /must last 2 h/, /must last 1 h/);
        // Under pictures three abreast a line holds about 45 letters.
        list.forEach(x => { checked++; assert(plain(x.text).trim().length <= 160, `${plain(x.text).trim().length} letters under "${x.title}"`); });
    });
    run('27-12 tables', () => {
        const stages = rowsOf(p.html, 'under-frequency load shedding');
        assert.deepStrictEqual(stages.map(r => [parseFloat(r[0]), parseFloat(r[1].replace('≥', ''))]), UFLS);
        stages.forEach(r => has(r[2], /6-30 cycles/));
        has(t, /1\.5% of load after 90 s, 3\.0% after 120 s and 4\.5% after 150 s/);
        const levels = rowsOf(p.html, 'Energy Emergency Alert levels');
        assert.strictEqual(levels[0][0], 'Watch'); has(levels[1][2], /storage/);
        has(t, /2,805 MW/, /4% droop for combustion turbines in combined-cycle plants, except single-shaft ones, and 5% for/, /PRC-024-4/, /limit in MW/);
    });
    run('27-12 storm', () => {
        figures(t, /below 59\.4 Hz for (\d+) minutes (\d+) seconds, not 4:37/, 4, 23);
        const left = 9 * 60 - (4 * 60 + 23);
        figures(t, /9:00 - 4:23 = (\d+):(\d+)/, Math.floor(left / 60), left % 60);
        // ERCOT's chart says 59.302 Hz, the final FERC/NERC report 59.304 Hz (p. 137).
        has(t, /low point was 59\.302 Hz on ERCOT's chart \(59\.304 Hz in the FERC\/NERC report\), a few thousandths of a hertz above/, /EEA2 declared — frequency could not be held above 59\.91 Hz for more than 7 minutes; reserves were 1,761 MW/);
        gone(t, /0\.002 Hz above|reserves below 1,750 MW/);
        figures(t, /14,702 MW in the comparable 2011 cold event — ([\d.]+) times/, 52277 / 14702);
        has(t, /At the worst moment 52,277 MW/, /\$86-129B of lost output/, /\$197-296B, is total spending/);
        close(58 + 27 + 6 + 2 + 7, 100, 1, 'failed units by fuel');
        figures(t, /shut-ins explain ([\d.]+)% .*? explains ([\d.]+)%/, 18.0 + 25.3, 21.5);
        has(t, /246/, /77 counties/, /64%/, /\$4\.3B/, /70\.5 hours/, /19 February/);
        // Figures from the final FERC/NERC report that the lesson does not print. 59.304 Hz is printed
        // beside ERCOT's 59.302 since the report was read, p. 137.
        gone(p.html, /17,000/, /65,622/, /more than four times/, /59\.958/, /2,269/, /1,044/, /59\.401/, /00:42/, /At least 210/, /\$195/, /52\.2%/, /18\.1%/, /misquoted/, /1,430/);
    });
    run('27-12 what changed', () => {
        has(t, /up to \$1,000,000/, /transmission service providers/, /at least one hour/, /real-time cap is now \$2,000/, /100 MW/);
        has(t, /125 notices of intent for \$38\.9B and 55,908 MW/); figures(t, /about ([\d.]+) times the initial \$5B/, 38.9 / 5);
        gone(p.html, /\$5,000 to/, /T&amp;D entities/, /2-hour ancillary/, /oversubscribed/, /11×/, /Advisory/, /2,750/, /4% droop on steam/);
    });
    run('27-12 arming', () => has(t, /except while that load is needed for manual shedding/));
    run('27-12 history', () => { has(t, /worst of the four times/); gone(t, /the one time the sequence/); });
    run('27-12 alert calculator', () => {
        const why = () => p.out('ee-note');
        for (const [f, dur] of [[59.80, 14], [60.10, 0], [59.90, 5]]) {
            const p3 = { 'ee-prc': 6000, 'ee-f': f, 'ee-dur': dur, 'ee-load': 65000 }; p.set(p3); checked++;
            assert(/^No EEA level/.test(p.out('ee-level')) && !/in band/.test(why()) && /outside 59\.91 to 60\.09 Hz/.test(why()), `at ${f} Hz: ${p.out('ee-level')} / ${why()}`);
        }
        p.set({ 'ee-prc': 3000, 'ee-f': 60, 'ee-dur': 0, 'ee-load': 65000 }); has(why(), /PRC at or above 3,000 MW and frequency in band/);
        const at = (prc, f, dur = 0, load = 65000) => { p.set({ 'ee-prc': prc, 'ee-f': f, 'ee-dur': dur, 'ee-load': load }); return p.out('ee-level'); };
        has(at(2900, 59.98), /^Watch/); has(at(2400, 59.98), /^EEA1/); has(at(1900, 59.98), /^EEA2/); has(at(1400, 59.98), /^EEA3/); has(at(5000, 59.98), /^Normal/);
        // What ERCOT may declare is not yet declared. At 25 minutes, and below 59.5 Hz, it must be.
        for (const [prc, f, dur, want] of [[4000, 59.9, 15, /^EEA2 may be declared$/], [4000, 59.9, 20, /^EEA3 may be declared$/], [4000, 59.9, 24, /^EEA3 may be declared$/], [4000, 59.7, 0, /^EEA3 may be declared$/], [4000, 59.5, 0, /^EEA3 may be declared$/], [2400, 59.9, 15, /^EEA2 may be declared; EEA1 on reserve$/], [1900, 59.9, 15, /^EEA2 — /], [1900, 59.7, 0, /^EEA3 may be declared; EEA2 on reserve$/]]) { has(at(prc, f, dur), want); if (/may/.test(p.out('ee-level'))) { has(why(), /ERCOT decides/); gone(why(), /triggered/); } }
        for (const [prc, f, dur] of [[4000, 59.9, 25], [4000, 59.495, 0], [1400, 59.98, 0]]) { has(at(prc, f, dur), /^EEA3 — firm load shed$/); gone(why(), /may be declared/); }
        has(at(4000, 59.95, 30), /^Normal/);
        for (const [hz, pct] of UFLS) {
            at(5000, hz);
            assert(p.out('ee-ufls').startsWith(hz.toFixed(1)), `at ${hz} Hz: ${p.out('ee-ufls')}`);
            assert.strictEqual(p.out('ee-shed'), Math.round(65000 * pct / 100).toLocaleString('en-US') + ` MW (${pct}%)`); checked += 2;
        }
        for (const [f, want] of [[59.45, /not running/], [59.4, /9 min/], [58.45, /9 min/], [58.4, /30 s/], [58.2, /30 s/]]) { at(5000, f); has(p.out('ee-gen'), want); }
        at(5000, 59.45); has(p.out('ee-ufls'), /anti-stall/);
    });
    run('27-11 demand curves and large loads', () => {
        has(pages['11'].text, /All of them except Regulation Down are cut from one curve/, /roughly 90% of the projects/);
    });
    run('27-12 storm chart', () => {
        const at = (shed, delay) => { p.set({ 'uri-shed': shed, 'uri-delay': delay }); return ['uri-below', 'uri-margin', 'uri-nadir', 'uri-outcome'].map(p.out); };
        assert.deepStrictEqual(at(8500, 0).slice(0, 3), ['4 min 23 s', '4 min 37 s', '59.302 Hz']);
        has(p.out('uri-outcome'), /arrested by manual shed/); has(p.out('uri-note'), /^As recorded: .*about 276 MW .*under-frequency relays/); gone(p.out('uri-note'), /before the automatic relays operated/);
        for (const d of [0.5, 2, 4.5]) { const s = 263 + d * 60; assert.strictEqual(at(8500, d)[0], `${Math.floor(s / 60)} min ${s % 60} s`, `delay ${d}`); has(p.out('uri-outcome'), /arrested/); }
        for (const d of [5, 9]) { at(8500, d); has(p.out('uri-margin'), /EXCEEDED/); has(p.out('uri-outcome'), /LIMIT PASSED/); }
        for (const shed of [0, 2500, 4500]) { at(shed, 0); has(p.out('uri-outcome'), /UFLS/); }
        at(8500, 0);
        // The chart shows the night of 2021, so it shows the stages of 2021.
        assert.deepStrictEqual(p.labels('uri-canvas').map(x => /^([\d.]+) Hz — .*stage \d, (\d+)%$/.exec(x)).filter(Boolean).map(m => [Number(m[1]), Number(m[2])]), UFLS_2021); checked++;
        has(t, /three stages of 2021/, /five since 1 November 2026/);
        has(p.labels('uri-canvas').join('|'), /59\.302/, /10,500 MW/); gone(p.labels('uri-canvas').join('|'), /60\.0 Hz/);
        // Recorded dots and labels belong to the recorded night. A what-if keeps only the load shed before the low point, and not more than the slider allows.
        const shown = () => p.labels('uri-canvas').filter(x => / MW( shed)?$|^low/.test(x)), dots = () => p.els['uri-canvas'].ops.filter(o => o[0] === 'arc' && o[3] === 3.5).length;
        for (const [shed, delay, want] of [[8500, 0, ['EEA3 · 1,000 MW shed', '2,000 MW', '5,000 MW', 'low 59.302', '8,500 MW', '10,500 MW']], [8500, 0.5, ['EEA3 · 1,000 MW shed', '2,000 MW', '5,000 MW']], [16000, 0, ['EEA3 · 1,000 MW shed', '2,000 MW', '5,000 MW']], [2500, 0, ['EEA3 · 1,000 MW shed', '2,000 MW']], [0, 0, []], [0, 9, []]]) {
            at(shed, delay); checked += 2; assert.strictEqual(shown().join('|'), want.join('|'), `labels at ${shed} MW and ${delay} min`); assert.strictEqual(dots(), want.length, `dots at ${shed} MW and ${delay} min`);
        }
        readsOnPhone(p, 'uri-canvas', mixes({ 'uri-shed': [0, 2500, 5250, 8500, 16000], 'uri-delay': [0, 4.5, 9] }));
        at(8500, 0);
        // No upright line may be drawn after the first label, or it runs through the words.
        const ops = p.els['uri-canvas'].ops, words = ops.findIndex(o => o[0] === 'fillText'); checked++;
        assert(words > 0, 'the chart has no labels');
        ops.forEach((o, i) => assert(!(i > words && o[0] === 'lineTo' && ops[i - 1][0] === 'moveTo' && ops[i - 1][1] === o[1] && Math.abs(o[2] - ops[i - 1][2]) > 100), `an upright line at x ${o[1]} crosses the labels`));
        for (const id of ['uri-below', 'uri-margin']) for (let d = 0; d <= 9; d += 0.5) { at(9000, d); gone(p.out(id), / 60 s/); }
    });
}

// ---------- 27-13 ----------
// Fall runs from the equinox in late September to the solstice in late December.
const spansYears = (year, bar) => { close(year(bar.x), 2030 + 265 / 365, 0.02, 'fall starts'); close(year(bar.x + bar.width), 2030 + 355 / 365, 0.02, 'fall ends'); checked += 2; };
const MILES = { '765': 2125, '500': 113, '345': 6082, '230': 141, '161': 364, '138': 17355, '115': 41, '69': 10515, '46': 1670 };
if (pages['13']) {
    const p = pages['13'], t = p.said();
    const load = mi => { const c = [[50, 3], [100, 2], [150, 1.6], [200, 1.3], [250, 1.15], [300, 1], [400, 0.85]]; if (mi <= 50) return 3; const i = c.findIndex(x => mi <= x[0]); return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * (mi - c[i - 1][0]) / (c[i][0] - c[i - 1][0]); };
    const SIL = { 345: 345 ** 2 / 297, 765: 765 ** 2 / 255 }, PHASE = 0.00202;
    /* Bars in one drawing must be as long as their numbers, against the first bar. */
    const sized = (svg, name, want, side = 'width') => marked(svg, name, want.length).forEach((b, i, all) => { checked++; close(b[side] / all[0][side], want[i] / want[0], 0.006, `${name} ${i + 1}`); });
    // AEP's Transmission Facts: tower height on flat ground and right-of-way width, in feet.
    const TOWER = { one765: [150, 200], two345: [175, 150], one345: [125, 150] };
    run('27-13 names spelled out', () => has(t, /three regional transmission organizations \(RTOs\)/, /PJM in the east, the Southwest Power Pool \(SPP\) and ERCOT/, /return on equity \(ROE\)/, /rate base is the value of the property/, /Southwestern Electric Power Company \(SWEPCO\)/,
        /counts as two circuit-miles/, /right-of-way, the strip of land/, /Public Utility Commission of Texas \(PUCT\)/, /Corona \(the air at the wire breaking down\)/));
    run('27-13 who works for ETT and who sells the power', () => has(t, /ETT has no employees of its own/, /Transmission-only utility: ETT Owns high-voltage lines and stations and sells no electricity\. It bills utilities such as AEP Texas at rates set by the PUCT/,
        /Power generation company Sells its electricity at wholesale\. It owns no lines except its connection/, /Retail electric provider \(REP\) Buys at wholesale, sells to customers and sends the bill\. It may not own power plants/, /Qualified scheduling entity \(QSE\) Represents power plants and REPs in the ERCOT market\. It submits their bids and offers, and it settles the payments with ERCOT/, /The transmission-only utility ETT and the qualified scheduling entity \(QSE\) are only in the table/, /ERCOT Operates the grid and the market\. The wires belong to the utilities/,
        /Who sells the electricity that flows over an ETT line\?\s*Neither ETT nor AEP Texas/, /50\/50 joint venture/));
    // Two long cells in one row push a table past the edge of a phone. The page gives a cell with more than 70 characters a wider column.
    run('27-13 table of the companies fits a phone', () => { const rows = rowsOf(p.html, 'The Texas TDU model').filter(r => r.length === 2); assert.strictEqual(rows.length, 6, 'six kinds of companies'); rows.forEach(r => { checked++; assert(r[0].length <= 70, r[0]); }); });
    run('27-13 mileage drawn', () => {
        const s = p.svg('aep-miles'), order = ['765', '500', '345', '230', '161', '138', '115', '69', '46']; sized(s, 'miles', order.map(k => MILES[k]));
        has(wordsOf(s).join(' | '), ...order.map(k => new RegExp(MILES[k].toLocaleString('en-US') + '( |$)')));
    });
    run('27-13 towers to scale', () => {
        const s = p.svg('aep-towers'), ft = scaleOf(s, 'ft-tick', [0, 50, 100, 150], 'y1'), want = [TOWER.one765, TOWER.two345, TOWER.one345].map(x => x[0]);
        marked(s, 'height', 3).forEach((l, i) => { close(Math.max(ft(l.y1), ft(l.y2)), want[i], 1, 'height'); close(Math.min(ft(l.y1), ft(l.y2)), 0, 1, 'foot'); });
        marked(s, 'peak', 6).forEach((c, i) => close(ft(c.cy), want[Math.floor(i / 2)], 1.5, 'top of the steel')); checked += 12;
        has(p.text, /The heights are to scale; the arms, insulator strings and wire spacing are not/, /Arms and insulators are not to scale/);
        assert(want[1] > want[0], 'the double-circuit tower is the taller one'); has(wordsOf(s).join(' '), /150 ft/, /175 ft/, /125 ft/);
    });
    run('27-13 six circuits for one', () => {
        const s = p.svg('one-for-six'), ft = scaleOf(s, 'ft-tick', [0, 300, 600, 900]), strips = marked(s, 'strip', 10), peaks = marked(s, 'peak', 20), per = ft(1) - ft(0);
        const rows = [[0, 1, TOWER.one765], [1, 4, TOWER.two345], [4, 10, TOWER.one345]];
        for (const [from, to, [tall, wide]] of rows) for (let i = from; i < to; i++) {
            close(ft(strips[i].x), (i - from) * wide, 1.5, 'strip starts'); close(strips[i].width * per, wide, 1.5, 'strip width');
            close((strips[i].y - peaks[2 * i].cy) * per, tall, 2, 'tower height on the same scale'); checked += 3;
        }
        // Circuits in each row carry the same power: six single 345 kV circuits, or three lines of two, for one at 765 kV.
        assert.strictEqual(Math.ceil(SIL[765] / SIL[345]), 6); has(wordsOf(s).join(' '), /200 ft/, /450 ft/, /900 ft/);
    });
    run('27-13 why 765 kV', () => {
        const [natural, far] = p.panels['why-765'].map(x => x.svg), bar = marked(natural, 'sil', 2), volts = one(natural, 'by-volts'), rest = one(natural, 'by-zc');
        close(bar[1].width / bar[0].width, SIL[765] / SIL[345], 0.02, 'natural loading'); close(volts.width / bar[0].width, (765 / 345) ** 2, 0.02, 'part from the voltage');
        close(volts.width + rest.width, bar[1].width, 0.05, 'both parts'); close((volts.width + rest.width) / volts.width, 297 / 255, 0.005, 'part from the surge impedance'); checked += 4;
        sized(far, 'load', [2200, 900, 800, 400]); close(one(far, 'upto').width / marked(far, 'load', 4)[0].width, 200 / 2200, 0.005, 'range at 765 kV');
        const rows = rowsOf(p.html, 'Loadability at 300 miles').map(r => r[1]).join('|'); has(rows, /2,200-2,400 MW/, /~900 MW/, /~800 MW/, /~400 MW/);
    });
    run('27-13 limits at 765 kV', () => {
        const [gap, bundles, reactors] = p.panels['ehv-limits'];
        for (const [name, count] of [['six', 6], ['two', 2]]) {
            const w = marked(bundles.svg, name, count), mid = ['cx', 'cy'].map(k => w.reduce((a, c) => a + c[k], 0) / count), r = w.map(c => Math.hypot(c.cx - mid[0], c.cy - mid[1]));
            assert(Math.max(...r) - Math.min(...r) < 0.1, `the ${name} wires must lie on one circle`); checked++;
        }
        has(plain(gap.text), /common design rule/, /rather than lightning/); has(wordsOf(gap.svg).join('|'), /insulators/, /tower steel/); has(bundles.text, /makes noise and loss\. Bundling limits it/); has(plain(reactors.text), /4\.5-4\.8 MVAr per mile/);
        const spec = p.specs.find(x => /shunt reactor/i.test(x.title)), kinds = spec.parts.map(x => x.key); checked += 3;
        assert.strictEqual(spec.texts.filter(x => x.text === 'reactor').length, 1, 'the word reactor stands once');
        assert.strictEqual(kinds.filter(k => k === 'inductor').length, 2, 'a reactor at each end'); assert.strictEqual(kinds.filter(k => k === 'ground').length, 2, 'reactors go to ground'); assert.strictEqual(kinds.filter(k => k === 'breaker').length, 4, 'breakers');
    });
    run('27-13 loadability curve', () => {
        for (const mi of [10, 50, 100, 220, 300, 350, 400]) {
            p.set({ 'ae-v': 345, 'ae-mw': 2000, 'ae-mi': mi });
            const s = p.svg('ae-curve'), x = scaleOf(s, 'mi-tick', [0, 100, 200, 300, 400]), y = scaleOf(s, 'sil-tick', [0, 1, 2, 3], 'y1'), dot = one(s, 'here');
            close(x(dot.cx), mi, 1, 'distance'); close(y(dot.cy), load(mi), 0.01, 'loadability'); one(s, 'curve').pts.forEach(q => close(y(q[1]), load(x(q[0])), 0.02, 'curve')); checked += 2;
            has(wordsOf(s).join(' '), new RegExp(`${load(mi).toFixed(2)} × SIL`)); assert(wordsOf(s).includes('3 × SIL'), 'the upright axis has no unit');
        }
    });
    run('27-13 map of the states', () => {
        // Rough middle of each state, degrees north and east. Only which one lies north or west of which is tested.
        const AT = { MI: [44.3, -85.4], IN: [39.9, -86.3], OH: [40.3, -82.8], KY: [37.5, -85.3], WV: [38.6, -80.6], VA: [37.5, -78.9], TN: [35.9, -86.4], OK: [35.6, -97.5], AR: [34.9, -92.4], LA: [31.1, -92], TX: [31.5, -99.3] };
        const s = p.svg('aep-map'), tiles = {}, MARKET = { pjm: ['OH', 'VA', 'WV', 'TN', 'IN', 'MI', 'KY'], spp: ['OK', 'TX', 'LA', 'AR'], ercot: ['TX'] };
        for (const [market, states] of Object.entries(MARKET)) for (const r of marked(s, market, states.length)) {
            const word = labelsOf(s).find(w => w.x > r.x && w.x < r.x + r.width && w.y > r.y && w.y < r.y + r.height); checked++;
            assert(word && states.includes(word.text), `${word && word.text} is drawn in ${market}`); tiles[word.text] = [r.x + r.width / 2, r.y + r.height / 2];
        }
        assert.strictEqual(Object.keys(tiles).sort().join(), Object.keys(AT).sort().join(), 'the 11 states'); has(p.html, /States served<\/div><div class="v">11</);
        for (const a in AT) for (const b in AT) {
            if (AT[a][0] - AT[b][0] > 3) { checked++; assert(tiles[a][1] < tiles[b][1], `${a} is north of ${b}`); }
            if (AT[b][1] - AT[a][1] > 5) { checked++; assert(tiles[a][0] < tiles[b][0], `${a} is west of ${b}`); }
        }
        // The states each company serves, from the folded table, must be the states of its market.
        for (const r of rowsOf(p.html, 'Seven operating companies, three RTOs')) r[1].split(', ').forEach(x => { checked++; assert(MARKET[r[4].toLowerCase()].includes(x), `${r[0]}: ${x} in ${r[4]}`); });
        const whole = marked(s, 'whole', 3), part = marked(s, 'part', 3); [25, 11, 19].forEach((v, i) => { checked++; close(100 * part[i].width / whole[i].width, v, 0.3, 'share of the market'); });
    });
    run('27-13 miles in each market', () => {
        const words = wordsOf(p.svg('aep-map')).join('|');
        for (const [name, miles, share] of [['PJM', 21980, 25], ['SPP', 8304, 11], ['ERCOT', 10718, 19]]) figures(words, new RegExp(`AEP in ${name}: ([\\d,]+) miles, (\\d+)%(?:\\||$)`), miles, share); has(t, /Each percentage is AEP's share of the line-miles in that market/);
        assert(21980 + 8304 + 10718 > 38406); has(t, /include joint-venture lines/, /Texas appears twice/);
    });
    run('27-13 companies drawn', () => {
        const s = p.svg('aep-companies'), rows = rowsOf(p.html, 'Seven operating companies, three RTOs'), num = x => n(/[\d,]+/.exec(x)[0]);
        sized(s, 'people', rows.map(r => num(r[2]))); const power = rows.filter(r => !/None/.test(r[3])).map(r => num(r[3])); assert.strictEqual(power.length, 5, 'companies that own plants');
        sized(s, 'plants', power); close(one(s, 'cook').width / marked(s, 'plants', 5)[1].width, 2296 / 4850, 0.005, 'Cook Nuclear'); assert.strictEqual(wordsOf(s).filter(w => w === 'none').length, 2, 'two companies own no plants');
    });
    run('27-13 who owns what in Texas', () => {
        const s = p.svg('tdu-roles'), BOX = ['ercot', 'rep', 'gen', 'tdu', 'user'], at = Object.fromEntries(BOX.map(k => [k, one(s, k)]));
        const near = (x, y) => BOX.map(k => { const b = at[k], dx = Math.max(b.x - x, 0, x - b.x - b.width), dy = Math.max(b.y - y, 0, y - b.y - b.height); return [Math.hypot(dx, dy), k]; }).sort((a, b) => a[0] - b[0])[0][1];
        const flows = name => marked(s, name).map(l => { const q = l.pts || [[l.x1, l.y1], [l.x2, l.y2]], z = q[q.length - 1]; return near(...q[0]) + '>' + near(...z); }).sort().join(); checked += 2;
        assert.strictEqual(flows('power'), 'gen>tdu,tdu>user', 'power'); assert.strictEqual(flows('money'), 'ercot>gen,rep>ercot,rep>tdu,user>rep', 'money');
        has(t, /TDU stands for transmission and distribution utility/, /It owns no power plants and may not sell electricity/, /AEP Texas, Oncor, CenterPoint, Texas-New Mexico Power/, /The PUCT approves its delivery charge, and every REP passes this charge on to the customer/, /wires belong to the utilities/, /Blue arrows: power\. Yellow arrows: money\./);
        assert(wordsOf(s).includes('pays') && !wordsOf(s).includes('is paid'), 'ERCOT pays the generators, it is not paid'); checked++;
        const bill = p.svg('tdu-bill'), d = marked(bill, 'delivery', 2), e = marked(bill, 'energy', 2); checked += 2;
        assert(d[0].width === d[1].width, 'the delivery charge is the same'); assert(e[0].width !== e[1].width, 'the energy charge is not');
    });
    run('27-13 ownership and plan', () => {
        const [, money] = p.panels['tx-companies'].map(x => x.svg), [base, plan] = marked(money, 'usd', 2).map(b => b.width);
        close(base / plan, 13.6 / 16.9, 0.005, 'rate base against plan'); close(one(money, 'grid').width / plan, 0.57, 0.005, 'transmission in the plan'); checked += 2;
        has(t, /Arrows show who owns whom/, /50\/50 joint venture/, /Berkshire Hathaway Energy/);
        const said = wordsOf(money).join('|'); has(said, /rate base, end of 2025: \$13\.6B/, /2031: \$16\.9B/); figures(said, /(\d+)% transmission/, 100 * 9.7 / 16.9); has(t, /9\.76%/);
    });
    run('27-13 Texas timeline', () => {
        const s = p.svg('tx765'), year = scaleOf(s, 'year-tick', [2025, 2026, 2027, 2028, 2029, 2030, 2031]), [apr, dec, aug, sep, nov] = marked(s, 'event', 5).map(c => year(c.cx));
        // Each dot lies inside its own month.
        [[apr, 2025, 4], [dec, 2025, 12], [aug, 2026, 8], [sep, 2026, 9], [nov, 2026, 11]].forEach(([at, y, m]) => { checked++; assert(at >= y + (m - 1) / 12 - 0.005 && at <= y + m / 12 + 0.005, `${at} is not in month ${m} of ${y}`); });
        spansYears(year, one(s, 'fall')); has(wordsOf(s).join(' '), /Apr 2025/, /Dec 2025/, /Aug and Sep 2026: first two routes approved/, /late Nov 2026/, /fall 2030/, /Dec 2025: ERCOT’s board/);
        for (const y of [2025, 2026, 2027, 2028, 2029, 2030]) { checked++; const w = labelsOf(s).find(x => x.text === String(y)); assert(w && Math.abs(year(w.x) - y - 0.5) < 0.05, `the year ${y} is not marked in its middle`); }
    });
    run('27-13 mileage', () => {
        const rows = rowsOf(p.html, 'Transmission by voltage class'), total = Object.values(MILES).reduce((a, b) => a + b, 0);
        assert.strictEqual(total, 38406, 'source mileage');
        assert.deepStrictEqual(rows.map(r => n(r[1])).sort(), Object.values(MILES).sort());
        figures(t, /nearly three quarters of the mileage \((\d+)%\) is 138 kV and 69 kV/, 100 * (MILES['138'] + MILES['69']) / total);
        has(t, /38,406 circuit-miles/, /253,044 circuit-miles/, /2,559 miles/);
        figures(t, /\(765\/345\)\s?² = ([\d.]+)/, (765 / 345) ** 2);
    });
    run('27-13 companies', () => {
        const rows = rowsOf(p.html, 'Seven operating companies, three RTOs'), by = (name, i) => n(/[\d,]+/.exec(rows.find(r => r[0].startsWith(name))[i])[0]);
        for (const [name, people, mw] of [['AEP Ohio', 1550000], ['Appalachian', 1062000, 7843], ['Indiana', 621000, 4850], ['Kentucky', 161000, 1075], ['Public Service', 591000, 6089], ['SWEPCO', 561000, 5812], ['AEP Texas', 1149000]]) {
            assert.strictEqual(by(name, 2), people, name); if (mw) assert.strictEqual(by(name, 3), mw, name); checked += 2;
        }
        close(rows.reduce((a, r) => a + n(r[2]), 0) / 1e6, 5.6, 0.1, 'customers in all');
        has(t, /at auction/, /2007 law/, /12% of PJM's peak load/, /more than 50%/);
    });
    run('27-13 765 kV', () => {
        has(t, /six single 345 kV circuits/, /three double-circuit lines/, /Aug and Sep 2026/, /fall 2030/, /Apr 2025/);
        figures(t, /([\d,]+) MW against ([\d,]+) MW is ([\d.]+)/, SIL[765], SIL[345], SIL[765] / SIL[345]);
        assert.strictEqual(Math.ceil(SIL[765] / SIL[345]), 6, 'circuits replaced');
        // Published surge impedance at 765 kV runs from 265 down to 245 ohm.
        const per = [265, 245].map(z => 765 ** 2 / z * PHASE);
        figures(t, /charging is around ([\d.]+)-([\d.]+) MVAr per mile/, ...per);
        figures(t, /roughly ([\d.]+)-([\d.]+) MVAr\/mile at 765 kV versus ([\d.]+) at 138 kV/, ...per, 138 ** 2 / 380 * PHASE);
        const span = /A 200-mile 765 kV line generates (\d+)-(\d+) MVAr/.exec(t);
        [1, 2].forEach(i => close(Number(span[i]), per[i - 1] * 200, 15, '200-mile line'));
        // The phase constant twice more: at the speed of light (186,282 mi/s), and from the
        // susceptance of a twin-Drake line with 28 ft phase spacing and an 18 in bundle.
        close(2 * Math.PI * 60 / 186282, PHASE, 0.00001, 'phase constant at the speed of light');
        const gmd = 28 * Math.cbrt(2), r = Math.sqrt((1.108 / 2) * 18) / 12, b = 14.66e-6 / Math.log10(gmd / r);
        close(345 ** 2 * b / SIL[345], PHASE, 0.00004, 'phase constant of a real line');
        const loss = (345 / 765) ** 2;
        figures(t, /\(345\/765\)\s?² ≈ ([\d.]+)/, loss);
    });
    run('27-13 old values', () => gone(p.html, /38,305/, /225,984/, /two thirds/, /three to four 345/, /quarter of the circuits/, /beats four/, /mine-mouth/, /now studying/, /under PPA/, /did not\s+restructure/, /7,497/, /3,662/, /4,488/,
        /5,009/, /21,818/, /8,342/, /10,553/, /10\.7B/, /9\.3B/, /54% of it/, /55% of its/, /14% of PJM/, /1,000 MVAr/, /around 5 MVAr/, /Factbook \(EEI Financial Conference, November\s+2024/));
    run('27-13 calculators', () => {
        for (const [mw, mi] of [[2000, 300], [2200, 300], [5000, 400], [100, 10], [3000, 150], [5000, 60]]) {
            for (const v of [345, 765]) {
                p.set({ 'ae-v': v, 'ae-mw': mw, 'ae-mi': mi });
                const cap = SIL[v] * load(mi), count = Math.ceil(mw / cap);
                close(n(p.out('ae-sil').replace(' MW', '')), SIL[v], 1, 'SIL'); close(n(p.out('ae-cap').replace(' MW', '')), cap, 1, 'loadability');
                assert.strictEqual(parseInt(p.out('ae-n'), 10), count, 'circuits'); close(n(p.out('ae-charge').replace(' MVAr', '')), SIL[v] * PHASE * mi * count, 1, 'charging'); checked += 4;
            }
            const c345 = Math.ceil(mw / (SIL[345] * load(mi))), c765 = Math.ceil(mw / (SIL[765] * load(mi))), lines = Math.ceil(c345 / 2), saved = 100 * (1 - c765 * 200 / (lines * 150));
            assert.strictEqual(parseInt(p.out('corr-765'), 10), c765); assert.strictEqual(parseInt(p.out('corr-345'), 10), c345);
            has(p.out('corr-345'), new RegExp(`on ${lines} double-circuit line`));
            // The same wire in every bundle: six per phase at 765 kV, two at 345 kV. Loss goes as I squared over the number of wires.
            const share = (345 / 765) ** 2 * (c345 * 2) / (c765 * 6);
            figures(p.out('corr-loss'), /^([\d.]+)× +\((\d+)% lower\)/, share, 100 * (1 - share));
            assert.strictEqual(p.out('corr-row'), saved > 0 ? saved.toFixed(0) + '% less' : saved < 0 ? (-saved).toFixed(0) + '% more' : 'the same', `right of way for ${mw} MW over ${mi} miles`);
            // As many phases as there are circuits: three bundles each, six wires at 765 kV and two at 345 kV. Two shield wires on every tower.
            const arcs = (r, left) => p.els['corr-canvas'].ops.filter(o => o[0] === 'arc' && o[3] === r && (o[1] < p.els['corr-canvas'].width / 2) === left).length; checked += 4;
            assert.strictEqual(arcs(1.7, true), c765 * 18, 'wires at 765 kV'); assert.strictEqual(arcs(1.7, false), c345 * 6, `wires for ${c345} circuits at 345 kV`);
            has(p.labels('corr-canvas').join(' '), /twin bundles, up to two circuits, about 175 ft tall/);
            assert.strictEqual(arcs(1.6, true), c765 * 2, 'shield wires at 765 kV'); assert.strictEqual(arcs(1.6, false), lines * 2, 'shield wires at 345 kV');
            figures(p.out('corr-note'), /Right-of-way ([\d,]+) ft versus ([\d,]+) ft/, c765 * 200, lines * 150);
            assert(!p.els['corr-canvas'].ops.some(o => o[0] === 'setLineDash' && o[1].length), 'a dashed line that nothing explains'); checked++;
            const xs = p.els['corr-canvas'].ops.filter(o => o[0] === 'lineTo' || o[0] === 'moveTo').map(o => o[1]);
            assert(Math.min(...xs) >= 0 && Math.max(...xs) <= p.els['corr-canvas'].width, `towers run off the drawing at ${mw} MW over ${mi} miles`);
        }
    });
    run('27-13 rise at an open far end', () => {
        // A lossless line of length L rises by 1/cos(phase shift of L) - 1, whatever its voltage.
        const rise = mi => 100 * (1 / Math.cos(PHASE * mi) - 1);
        [[100, 2], [200, 9], [300, 22], [400, 45]].forEach(([mi, pct]) => assert.strictEqual(Math.round(rise(mi)), pct));
        for (const v of [138, 230, 345, 500, 765]) for (const mi of [10, 60, 100, 150, 160, 200, 300, 400]) {
            p.set({ 'ae-v': v, 'ae-mw': 2000, 'ae-mi': mi }); const note = p.out('ae-note');
            if (rise(mi) < 1) has(note, /less than 1% above/); else figures(note, /about (\d+)% above/, rise(mi));
            checked++; assert.strictEqual(/shunt reactors are normally needed/.test(note), rise(mi) > 5, `reactor message at ${v} kV over ${mi} miles`); has(note, /length/);
        }
        figures(t, /rise depends on length, about (\d+)% at 200 miles/, rise(200));
    });
    run('27-13 corridor drawing on a phone', () => readsOnPhone(p, 'corr-canvas', mixes({ 'ae-v': [345], 'ae-mw': [100, 2000, 5000], 'ae-mi': [10, 100, 300, 400] })));
    run('27-13 age of the AEP figures', () => has(t, /31 December 2007/, /2008 dollars/));
    run('27-13 charging and loss wording', () => {
        p.set({ 'ae-v': 138, 'ae-mw': 500, 'ae-mi': 400 });
        gone(p.out('ae-note'), /capacitor/); has(p.out('ae-note'), /4\d MVAr/);
        gone(p.html, /mandatory/, /five-fold/, /shunt capacitors and reactors/); has(t, /same resistance/, /Howard–Solstice|Howard-Solstice/);
        close((345 / 765) ** 2 * 10 / 6, 0.339, 0.001, 'loss of the lines drawn at 2,000 MW over 300 miles');
    });
    run('27-13 tower heights', () => {
        p.set({ 'ae-v': 345, 'ae-mw': 2000, 'ae-mi': 300 });
        const c = p.els['corr-canvas'], pts = c.ops.filter(o => o[0] === 'arc' || o[0] === 'lineTo' || o[0] === 'moveTo').filter(o => Math.abs(o[1] - c.width / 2) > 2);
        const ground = c.height - 84, tall = side => ground - Math.min(...pts.filter(o => side(o[1])).map(o => o[2]));
        close(tall(x => x < c.width / 2) / tall(x => x > c.width / 2), 150 / 175, 0.03, 'drawn height of 765 kV against 345 kV');
        has(c.ops.filter(o => o[0] === 'fillText').map(o => o[1]).join('|'), /150 ft/, /175 ft/);
    });
}

if (wrong.length) {
    console.error(`FAIL: ${wrong.length} problem(s) in Module 27 lessons 06, 11, 12 and 13`);
    wrong.forEach(w => console.error('  - ' + w));
    process.exit(1);
}
console.log(`PASS: ${checked} figures and statements in Module 27 lessons 06, 11, 12 and 13 match their sources and separate calculations`);
