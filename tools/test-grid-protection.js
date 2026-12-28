#!/usr/bin/env node
'use strict';

// Module 27, lessons 7 to 10: overcurrent, distance and differential, the
// substation, and distribution. The figures are typed by hand or come from the
// page's calculators. Each one is worked out again here from its own formula,
// so a lesson and its test cannot be wrong together. Statements that a source
// check found wrong are listed too, so they cannot come back.
//
// The drawings are checked the same way: a value, a position or an order of
// steps is read back off the picture, through its data-mark names, its grid
// lines and its labels, and compared with a calculation made here.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { labels, strokes, faults } = require('./test-grid-figures');

const ROOT = path.dirname(__dirname);
const file = n => `lessons/module-27/lesson-${n}.html`;
const raw = n => fs.readFileSync(path.join(ROOT, file(n)), 'utf8');
const plain = html => html.replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&minus;|−/g, '-').replace(/&ndash;|–/g, '-').replace(/&times;/g, '×').replace(/&asymp;/g, '≈')
    .replace(/&Omega;/g, 'Ω').replace(/&radic;/g, '√').replace(/&sup2;/g, '²').replace(/&deg;/g, '°').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const SYMBOLS = fs.readFileSync(path.join(ROOT, 'assets/component-models.js'), 'utf8');
/* Run a lesson with its own controls. drawn holds the panels and steps it makes,
   by place on the page, and their captions are added to the lesson's text.
   shown: the width of the charts on the screen, in pixels, or 0 for no charts. */
function page(n, shown = 720) {
    const html = raw(n), { context, document } = createLessonContext(html), drawn = {}, charts = {};
    vm.runInContext(SYMBOLS, context);
    for (const m of html.matchAll(/<canvas\b[^>]*\bid="([\w-]+)"/g)) charts[m[1]] = record(document.getElementById(m[1]), shown);
    for (const kind of ['panels', 'steps']) {
        const make = context.GridArt[kind];
        context.GridArt[kind] = (host, list, o) => { drawn[host] = list; return make(host, list, o); };
    }
    for (const m of html.matchAll(/<input\b[^>]*\bid="([\w-]+)"[^>]*\bvalue="([^"]*)"/g)) document.getElementById(m[1]).value = m[2];
    for (const m of html.matchAll(/<select\b[^>]*\bid="([\w-]+)"[^>]*>([\s\S]*?)<\/select>/g))
        document.getElementById(m[1]).value = (/<option value="([^"]*)" selected/.exec(m[2]) || /<option value="([^"]*)"/.exec(m[2]))[1];
    for (const script of extractScripts(html)) new vm.Script(script, { filename: file(n) }).runInContext(context);
    const captions = Object.values(drawn).flat().map(x => `${x.title}. ${x.text || ''}`).join(' ');
    return { n, html, drawn, charts, run: { context, document }, text: plain(html + ' ' + captions.replace(/&rsquo;/g, '’')) };
}
let checked = 0;

/* Keep the words of a chart, each with its box, and its lines as short pieces.
   Widths are estimated at 0.6 of the font size per letter, which is generous. */
function record(canvas, shown) {
    const kept = { words: [], lines: [], width: canvas.width, height: canvas.height, shown };
    let path = [], at = null, place = { x: 0, y: 0, turned: false }, stack = [];
    const piece = (x, y) => { if (at) path.push([at, [x, y]]); at = [x, y]; };
    const own = {
        font: '10px', textAlign: 'left', lineWidth: 1, strokeStyle: '', fillStyle: '',
        fillRect(x, y, w, h) { if (w >= canvas.width && h >= canvas.height) kept.words.length = kept.lines.length = 0; },
        save() { stack.push([{ ...place }, own.font, own.textAlign, own.strokeStyle, own.lineWidth]); },
        restore() { [place, own.font, own.textAlign, own.strokeStyle, own.lineWidth] = stack.pop(); },
        translate(x, y) { place = { x, y, turned: false }; }, rotate(a) { assert(Math.abs(a + Math.PI / 2) < 1e-9, 'only text reading upward is expected'); place.turned = true; },
        beginPath() { path = []; at = null; }, moveTo(x, y) { at = [x, y]; }, lineTo: piece,
        arc(x, y, r) { for (let i = 0; i <= 180; i++) { const a = i * Math.PI / 90; i ? piece(x + r * Math.cos(a), y + r * Math.sin(a)) : at = [x + r, y]; } },
        stroke() { kept.lines.push(...path.map(([a, b]) => ({ a, b, color: own.strokeStyle, thick: own.lineWidth }))); },
        fill() { kept.lines.push(...path.map(([a, b]) => ({ a, b, color: own.fillStyle, thick: 0 }))); },
        measureText: s => ({ width: 0.6 * Number(/([\d.]+)px/.exec(own.font)[1]) * s.length }),
        fillText(s, x, y) {
            const size = Number(/([\d.]+)px/.exec(own.font)[1]), w = 0.6 * size * s.length, x1 = x - w * { left: 0, center: 0.5, right: 1 }[own.textAlign], box = [x1, y - 0.8 * size, x1 + w, y + 0.2 * size];
            const [a, b, c, d] = place.turned ? [box[1], -box[2], box[3], -box[0]] : box;
            kept.words.push({ s, size, x1: a + place.x, y1: b + place.y, x2: c + place.x, y2: d + place.y });
        }
    };
    canvas.clientWidth = shown;
    canvas.getContext = () => shown === 0 ? null : new Proxy(own, { get: (t, k) => k in t ? t[k] : () => {} });
    return kept;
}
/* What is wrong with the words of a chart: too small on the screen, off the
   chart, on each other, or with a line other than the grid through them. */
function unreadable(p, id) {
    const { words, lines, width, height, shown } = p.charts[id], grid = p.run.context.AD.TEK_COLORS.grid;
    assert(words.length > 4, 'nothing is written on the chart'); assert(lines.some(l => l.color === grid), 'the chart has no grid');
    const found = [];
    words.forEach((w, i) => {
        if (w.size * shown / width < 9) found.push(`"${w.s}" is ${(w.size * shown / width).toFixed(1)} px high on the screen`);
        if (w.x1 < 1 || w.y1 < 1 || w.x2 > width - 1 || w.y2 > height - 1) found.push(`"${w.s}" leaves the chart`);
        words.slice(i + 1).forEach(v => { if (w.x1 < v.x2 && v.x1 < w.x2 && w.y1 < v.y2 && v.y1 < w.y2) found.push(`"${w.s}" lies on "${v.s}"`); });
        const hit = lines.find(({ a, b, color, thick }) => {
            if (color === grid) return false;
            const r = thick / 2, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1;
            return Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]).some(([x, y]) => x > w.x1 - r && x < w.x2 + r && y > w.y1 - r && y < w.y2 + r);
        });
        if (hit) found.push(`a ${hit.color} line runs through "${w.s}"`);
    });
    return found;
}

// ---------- Reading a drawing ----------
/* The picture at a place on the page: a panel or step by number, or a single figure. */
const picture = (p, id, i) => {
    const svg = i === undefined ? p.run.document.getElementById(id).innerHTML : (p.drawn[id] || [])[i] && p.drawn[id][i].svg;
    assert(svg && /<svg/.test(svg), `${p.n}: no picture ${id}${i === undefined ? '' : ' ' + i}`);
    return svg;
};
const ATTR = /([\w-]+)="([^"]*)"/g;
/* Every element carrying a data-mark, with its attributes as numbers where they are numbers. */
const marked = svg => [...svg.matchAll(/<(rect|line|circle|path|text)\b([^>]*)>/g)].map(m => Object.fromEntries([['tag', m[1]], ...[...m[2].matchAll(ATTR)].map(a => [a[1], a[2] !== '' && !isNaN(a[2]) ? Number(a[2]) : a[2]])])).filter(m => m['data-mark'] !== undefined);
const marks = (svg, name) => marked(svg).filter(m => String(m['data-mark']) === name);
const mark = (svg, name) => { const m = marks(svg, name); assert.strictEqual(m.length, 1, `expected one "${name}", found ${m.length}`); return m[0]; };
const points = m => [...m.d.matchAll(/([-\d.]+) ([-\d.]+)/g)].map(q => [Number(q[1]), Number(q[2])]);
const said = svg => labels(svg).map(l => l.s);
/* The scale of one axis, worked out from its grid lines (marks such as x=100). */
function scale(svg, axis, log) {
    const at = marked(svg).filter(m => String(m['data-mark']).startsWith(axis + '=')).map(m => [Number(m['data-mark'].slice(axis.length + 1)), axis === 'y' ? m.y1 : m.x1]);
    assert(at.length >= 2, `no ${axis} grid`);
    const f = v => log ? Math.log(v) : v, [a, b] = [at[0], at[at.length - 1]], k = (f(b[0]) - f(a[0])) / (b[1] - a[1]);
    at.forEach(([v, q]) => { checked++; assert(Math.abs(f(a[0]) + k * (q - a[1]) - f(v)) < 1e-2 * Math.abs(f(b[0]) - f(a[0])), `the ${axis} grid is not even at ${v}`); });
    return q => { const v = f(a[0]) + k * (q - a[1]); return log ? Math.exp(v) : v; };
}
/* A drawn curve as [x value, y value] pairs. */
const curve = (svg, name, logX, logY) => { const X = scale(svg, 'x', logX), Y = scale(svg, 'y', logY); return points(mark(svg, name)).map(q => [X(q[0]), Y(q[1])]); };
const follows = (pairs, f, tol, what) => { assert(pairs.length > 20, `${what}: only ${pairs.length} points`); pairs.forEach(([x, y]) => close(y, f(x), tol(f(x)), `${what} at ${x.toPrecision(4)}`)); };
// Lists made by a lesson belong to another JavaScript context, so they are copied before comparing.
const same = (got, want, what) => { checked++; assert.deepStrictEqual(JSON.parse(JSON.stringify(got)), want, what); };

const out = (p, id) => p.run.document.getElementById(id).textContent;
const num = s => parseFloat(String(s).replace(/,/g, '').replace('−', '-'));
function set(p, id, value) {
    const el = p.run.document.getElementById(id);
    el.value = String(value);
    const handlers = el._listeners.get('input') || [];
    assert(handlers.length, `${p.n}: ${id} has no input handler`);
    for (const fn of handlers) fn();
}
function close(got, want, tol, what) {
    checked++;
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want}`);
}
/* Every captured number must equal the calculated one at the precision printed. */
function figures(p, pattern, ...want) {
    const found = pattern.exec(p.text);
    assert(found, `${p.n}: not found: ${pattern}`);
    assert.strictEqual(found.length - 1, want.length, `${p.n}: captures in ${pattern}`);
    want.forEach((value, i) => {
        const shown = found[i + 1].replace(/,/g, '').replace(/\.$/, ''), places = (shown.split('.')[1] || '').length;
        checked++;
        assert.strictEqual(Number(shown), Number(value.toFixed(places)), `${p.n}: ${pattern} prints ${shown}, calculated ${value}`);
    });
}
const says = (p, ...patterns) => patterns.forEach(x => { checked++; assert.match(p.text, x, `${p.n}: missing ${x}`); });
const gone = (p, ...patterns) => patterns.forEach(x => {
    checked++;
    assert.doesNotMatch(p.html, x, `${p.n}: old text is back: ${x}`);
    assert.doesNotMatch(p.text, x, `${p.n}: old text is back: ${x}`);
});
const links = (p, ...urls) => urls.forEach(u => { checked++; assert(p.html.includes(`href="${u}" target="_blank" rel="noopener"`), `${p.n}: no link to ${u}`); });
const rad = Math.PI / 180, root3 = Math.sqrt(3);

/* The page in reading order: one entry for each paragraph, heading or cell, and
   one for each panel, step or single figure, with the words a reader sees there.
   Descriptions for a screen reader are left out. */
function reading(p) {
    const shown = svg => labels(svg).map(l => l.s).join(' '), clean = s => plain(s).replace(/&rsquo;/g, '’').trim();
    return p.html.replace(/<script>[\s\S]*?<\/script>/g, '').split(/(?<=<\/(?:p|h\d|td|th|li|div|summary|label|option)>)/).flatMap(part => {
        const id = (/id="([\w-]+)"[^>]*><\/div>$/.exec(part) || [])[1], own = [clean(part)];
        if (p.drawn[id]) return own.concat(p.drawn[id].map(x => clean(`${x.title} ${shown(x.svg)} ${x.text || ''}`)));
        const inside = id ? p.run.document.getElementById(id).innerHTML : '';
        return /<svg/.test(inside) ? own.concat(shown(inside)) : own;
    }).filter(Boolean);
}
/* Each term has to be explained in the very place where the lesson first uses it. */
function explained(p, terms) {
    const all = reading(p);
    for (const [term, meaning] of Object.entries(terms)) {
        const at = all.findIndex(s => new RegExp(`(?<![\\w-])${term}s?(?![\\w])`).test(s)); checked++;
        assert(at >= 0, `${p.n}: ${term} is not used`); assert.match(all[at], meaning, `${p.n}: ${term} is not explained where it is first used`);
    }
}
/* Words that a picture has to carry: an axis name, or the name of a line or a dot. */
const named = (p, id, i, ...words) => { const t = said(picture(p, id, i)).join(' '); words.forEach(w => { checked++; assert(t.includes(w), `${p.n} ${id}${i === undefined ? '' : ' ' + i}: no "${w}"`); }); };

// ---------- 27-07 overcurrent ----------
{
    const p = page('07');
    // IEEE C37.112 equation with the printed constants.
    const trip = (m, td, A, B, e) => td * (A / (m ** e - 1) + B);
    const very = (i, pickup, td) => trip(i / pickup, td, 19.61, 0.491, 2);
    figures(p, /pickup 200 A, TD = 2, fault 2,000 A\..*?\[0\.198 \+ 0\.491\] = ([\d.]+) s/, very(2000, 200, 2));
    figures(p, /0\.25 \+ 0\.30 = ([\d.]+) s/, 0.25 + 0.30);
    close(num(out(p, 'oc-t1')), very(3000, 200, 1), 0.0006, '07 downstream time');
    close(num(out(p, 'oc-t2')), very(3000, 400, 1.5), 0.0006, '07 upstream time');
    close(num(out(p, 'oc-cti')), very(3000, 400, 1.5) - very(3000, 200, 1), 0.0011, '07 margin');
    close(num(out(p, 'oc-worst')), very(20000, 400, 1.5) - very(20000, 200, 1), 0.002, '07 worst margin');
    for (let i = 420; i <= 20000; i += 20) { checked++; assert(very(i, 400, 1.5) - very(i, 200, 1) >= 0.25, `07: the default margin is too short at ${i} A`); }
    assert.match(out(p, 'oc-note'), /^Coordinated across the range/, '07: the defaults must coordinate'); checked++;
    assert.match(out(p, 'oc-note'), /at 19,\d{3} A/, `07: the note rounds the current away: ${out(p, 'oc-note')}`);

    // The calculator's defaults must follow the lesson's own pickup rule.
    figures(p, /A and \d+ A defaults in the calculator above are (\d+)% of a 100 A and a 200 A peak load/, 100 * 200 / 100);
    // An upstream relay that picks up first is never coordinated, whatever the margin above both pickups.
    const start = ['oc-pu1', 'oc-td1', 'oc-pu2', 'oc-td2'].map(id => [id, p.run.document.getElementById(id).value]);
    for (const [pu1, pu2] of [[800, 500], [400, 400]]) {
        set(p, 'oc-pu1', pu1); set(p, 'oc-td1', 0.5); set(p, 'oc-pu2', pu2); set(p, 'oc-td2', 10);
        checked++; assert.match(out(p, 'oc-note'), /^MISCOORDINATED/, `07: pickups ${pu1} A and ${pu2} A`);
    }
    start.forEach(([id, v]) => set(p, id, v));
    assert.strictEqual(num(p.run.document.getElementById('oc-pu1').value), 200);
    assert.strictEqual(num(p.run.document.getElementById('oc-pu2').value), 400);
    says(p, /200-400% of full load/, /50% of load current/, /no breaker to wait for/, /0\.1-0\.3 s of safety margin, plus 0\.1 s/,
        /It contains no breaker time/, /Lesson 14/, /even this may trip after an outage/, /25% is hard to reach/, /Instantaneous overcurrent/, /Ground \(residual\) versions/,
        /outage of 20 minutes or more/, /more than one battery system/, /incorrect settings and relay failures/, /polarizing reference/, /about 0\.25-0\.40 s/);

    // Curves: every point drawn lies on the IEEE C37.112 equation, and the label has the colour of its curve.
    const K = { 'Moderately inverse': [0.0515, 0.114, 0.02], 'Very inverse': [19.61, 0.491, 2], 'Extremely inverse': [28.2, 0.1217, 2] };
    [['TD 1', 'TD 2', 'TD 4'], ['pickup 200 A', 'pickup 400 A', 'pickup 800 A'], Object.keys(K)].forEach((names, i) => {
        const svg = picture(p, 'oc-shapes', i), lines = marked(svg).filter(m => /inverse/.test(m['data-mark']));
        same(lines.length, 3, '07 three curves in each picture');
        for (const m of lines) {
            const [, kind, pu, td] = /^(.*) (\d+) ([\d.]+)$/.exec(m['data-mark']), [A0, B0, e] = K[kind];
            follows(curve(svg, m['data-mark'], true, true), I => trip(I / pu, td, A0, B0, e), t => 0.02 * t, `07 ${m['data-mark']}`);
            const label = [`TD ${td}`, `pickup ${pu} A`, kind][i];
            assert(names.includes(label)); checked++;
            assert.match(svg, new RegExp(`fill="${m.stroke}"[^>]*>${label}<`), `07: the label ${label} has another colour than its curve`);
        }
    });
    {   // Pickup: above normal load, 200 to 400% of it, and below the lowest fault current.
        const svg = picture(p, 'oc-pickup'), X = scale(svg, 'pct'), ends = n => { const r = mark(svg, n); return [X(r.x), X(r.x + r.width)]; };
        for (const [n, a, b] of [['load', 0, 100], ['cold', 0, 400], ['pickup', 200, 400]]) { close(ends(n)[0], a, 0.5, `07 ${n} from`); close(ends(n)[1], b, 0.5, `07 ${n} to`); }
        checked++; assert(ends('fault')[0] > ends('pickup')[1], '07: the lowest fault must be drawn above the pickup');
        checked++; assert(said(svg).includes('Cold restart, at first'), '07: four times normal is the first moment of a cold restart');
        // Below its pickup a relay never trips, whatever its curve.
        for (const i of [0, 1]) { checked++; const words = said(picture(p, 'oc-devices', i)); assert(words.includes('no trip') && !words.includes('waits'), `07 device picture ${i}: below pickup`); }
        {   // Those words stand between the axis and the pickup, and the curve lies wholly beyond it.
            const pic = picture(p, 'oc-devices', 1), at = mark(pic, 'pickup').x1, word = labels(pic).find(l => l.s === 'no trip'); checked += 2;
            assert(word.x1 > 44 && word.x2 < at, '07 device 51: no trip is left of the pickup'); assert(points(mark(pic, 'curve')).every(q => q[0] > at), '07 device 51: the curve is right of the pickup');
        }
    }
    {   // The margin: what comes after what, from the bottom up.
        const order = (i, names) => names.map(n => mark(picture(p, 'oc-margin', i), n)).every((r, k, all) => !k || Math.abs(r.y + r.height + 1 - (all[k - 1].y - 1)) < 1.5);
        checked += 2; assert(order(0, ['lower', 'breaker', 'overtravel', 'error']), '07 margin above a relay'); assert(order(1, ['fuse', 'safety', 'overtravel']), '07 margin above a fuse');
        same(marks(picture(p, 'oc-margin', 1), 'breaker').length, 0, '07: there is no breaker in the margin above a fuse');
        same(said(picture(p, 'oc-margin', 1)).filter(s => /0\.1/.test(s)), ['0.1–0.3 s', 'Overtravel 0.1 s,'], '07 margin above a fuse, figures');
    }
    {   // 0.3 s apart at 2,000 A, crossed at 8,000 A.
        figures(p, /Pickups (\d+) A and (\d+) A, time dials ([\d.]+) and ([\d.]+)/, 200, 400, 0.57, 0.53);
        const gap = I => very(I, 400, 0.53) - very(I, 200, 0.57);
        close(gap(2000), 0.3, 0.005, '07 margin at 2,000 A'); checked++; assert(gap(7500) > 0 && gap(8000) < 0, '07: the curves must cross just below 8,000 A');
        follows(curve(picture(p, 'oc-cross', 0), 'upper', true), I => very(I, 400, 0.53), () => 0.006, '07 upper curve');
        follows(curve(picture(p, 'oc-cross', 0), 'lower', true), I => very(I, 200, 0.57), () => 0.006, '07 lower curve');
        follows(curve(picture(p, 'oc-cross', 1), 'gap', true), gap, () => 0.003, '07 margin curve');
    }
    {   // The feeder: the nearest device on the source side opens, and everyone beyond it is dark.
        const where = { breaker: [90, 70], recloser: [90, 210], fuse: [160, 280] };
        const dark = { breaker: ['Near homes', 'Far homes', 'Lateral'], recloser: ['Far homes', 'Lateral'], fuse: ['Lateral'] };
        const nearest = ([x, y]) => x > 180 ? 'fuse' : y > 235 ? 'recloser' : 'breaker';
        const seen = p.drawn['oc-diagram'].map(s => {
            const at = marks(s.svg, 'fault'), open = marks(s.svg, 'open').map(r => Object.keys(where).find(k => Math.hypot(r.x + r.width / 2 - where[k][0], r.y + r.height / 2 - where[k][1]) < 2));
            const out = labels(s.svg).map((l, i, all) => l.s === 'DARK' ? all[i - 1].s : null).filter(Boolean);
            if (!at.length) { same([open, out], [[], []], '07 feeder in service'); return 'none'; }
            const f = points(at[0]).reduce((a, q) => [a[0] + q[0] / 6, a[1] + q[1] / 6], [0, 0]), want = nearest(f);
            same(open, [want], '07 feeder: which device opens'); same(out, dark[want], `07 feeder: who is dark when the ${want} opens`);
            const path = points(mark(s.svg, 'current')), end = path[path.length - 1];
            checked++; assert(mark(s.svg, 'current')['stroke-dasharray'] && said(s.svg).some(w => /before it opened/.test(w)), '07 feeder: the current is drawn as the one before the device opened');
            same(path[0], [90, 45], '07 feeder: the fault current comes from the bus'); checked++; assert(Math.hypot(end[0] - f[0], end[1] - f[1]) < 22, '07 feeder: the fault current must reach the fault');
            return want;
        });
        same(seen, ['none', 'fuse', 'recloser', 'breaker'], '07 feeder steps');
    }
    {   // The two bars under the calculator, and the margin between them.
        const start2 = ['oc-pu1', 'oc-td1', 'oc-pu2', 'oc-td2', 'oc-if'].map(id => [id, p.run.document.getElementById(id).value]);
        for (const [pu1, td1, pu2, td2, i] of [[200, 1, 400, 3, 3000], [200, 1, 400, 1, 1000], [200, 5, 400, 0.5, 9000], [200, 1, 400, 3, 300], [400, 1, 200, 3, 300], [400, 1, 500, 3, 300]]) {
            set(p, 'oc-pu1', pu1); set(p, 'oc-td1', td1); set(p, 'oc-pu2', pu2); set(p, 'oc-td2', td2); set(p, 'oc-if', i);
            const svg = picture(p, 'oc-race'), t1 = i > pu1 ? very(i, pu1, td1) : Infinity, t2 = i > pu2 ? very(i, pu2, td2) : Infinity, [d, u] = ['down', 'up'].map(n => mark(svg, n)), text = said(svg).join(' | ');
            if (isFinite(t1) && isFinite(t2)) {
                close(u.width / d.width, t2 / t1, 0.02 * t2 / t1, '07 race: lengths of the bars'); const m = mark(svg, 'margin');
                close((m.x2 - m.x1) / d.width, Math.abs(t2 - t1) / t1, 0.03 * Math.max(1, t2 / t1), '07 race: length of the margin');
            }
            checked++; assert.match(text, !isFinite(t1) && !isFinite(t2) ? /Neither relay trips/ : !isFinite(t2) ? /Only the downstream/ : !isFinite(t1) ? /Only the upstream relay trips: no selectivity/ : t2 < t1 ? /Upstream trips first/ : t2 - t1 < 0.25 ? /too short/ : /time to clear/, `07 race at ${i} A`);
        }
        start2.forEach(([id, v]) => set(p, id, v));
    }
    {   // Field notes: the guide's two cold-load points, the 50% ground pickup, and energy in proportion to time.
        const svg = picture(p, 'oc-notes', 0), X = scale(svg, 'x'), Y = scale(svg, 'y'), at = marks(svg, 'guide').map(c => [X(c.cx), Y(c.cy)]);
        [[0, 4], [3.5, 1.5]].forEach((q, i) => { close(at[i][0], q[0], 0.05, '07 cold load, seconds'); close(at[i][1], q[1], 0.03, '07 cold load, times normal'); });
        const g = picture(p, 'oc-notes', 1), [no, yes, line] = ['unseen', 'seen', 'usual'].map(n => mark(g, n));
        close((line.x1 - no.x) / (no.width + yes.width), 0.5, 0.005, '07 usual ground pickup'); close(no.x + no.width, line.x1, 0.1, '07: below the pickup a fault is not seen');
        const e = picture(p, 'oc-notes', 2), [one, five] = ['energy1', 'energy5'].map(n => mark(e, n).height); close(five / one, 0.5 / 0.1, 0.01, '07 arc energy');
    }
    {   // Trip circuit. Current flows only while both contacts are closed; 52a breaks it and the relay contact opens last.
        const state = p.drawn['trip-diagram'].map(s => { const on = marks(s.svg, 'closed').map(m => Math.round((m.x1 + m.x2) / 2)); return { relay: on.includes(115), aux: on.includes(205), coil: marks(s.svg, 'current').length, watch: marks(s.svg, 'trickle').length }; });
        same(state.map(s => [s.relay, s.aux]), [[false, true], [true, true], [true, false], [false, false]], '07 trip circuit: order of the contacts');
        state.forEach(s => { same(s.coil > 0, s.relay && s.aux, '07: the coil current needs both contacts'); same(s.watch > 0, !s.relay && s.aux, '07: the monitor current flows while waiting'); });
        same(marks(picture(p, 'trip-notes', 1), 'failure').length, 4, '07 four ways to fail'); same(marks(picture(p, 'trip-notes', 2), 'open').length, 3, '07: the lockout opens every breaker');
    }
    says(p, /here the recloser is on its slow curve; Lesson 10 shows the other choice/i, /loads that normally take turns all switch on at once/);
    for (const shown of [720, 500, 326]) {          // the chart on a desktop, a tablet and a phone, at the ends of every control
        const q = page('07', shown), bad = new Set();
        for (const kind of ['mi', 'vi', 'ei']) for (const pu1 of [50, 800]) for (const td1 of [0.5, 10]) for (const pu2 of [50, 1600]) for (const td2 of [0.5, 10]) for (const i of [200, 20000]) {
            Object.entries({ 'oc-curve': kind, 'oc-pu1': pu1, 'oc-td1': td1, 'oc-pu2': pu2, 'oc-td2': td2 }).forEach(([id, v]) => { q.run.document.getElementById(id).value = String(v); });
            set(q, 'oc-if', i); unreadable(q, 'oc-canvas').forEach(x => bad.add(x));
        }
        same([...bad], [], `07 chart shown ${shown} px wide`);
    }
    // For a reader who sees a picture alone: names at first use, axes, and one name for each relay.
    explained(p, { CT: /CT = current transformer/, PT: /PT = potential transformer/, recloser: /A recloser is a breaker that/, lateral: /called a lateral/, '52a': /small switch that moves with it/, '87': /differential, next lesson/ });
    says(p, /52 is the breaker itself/, /Upstream is nearer the source, downstream nearer the fault/, /the current surge after a long outage/);
    gone(p, /\b(upper|lower) (relay|device|curve)/i, /for cold-load pickup\. All/);
    named(p, 'oc-pickup', undefined, 'current, % of full load'); [0, 1].forEach(i => named(p, 'oc-margin', i, 'time runs upward')); named(p, 'oc-devices', 3, 'CT: current', 'voltage', 'trip'); named(p, 'trip-notes', 2, 'trips all three');
    for (const shown of [720, 326]) {               // the fault line on the chart carries its value, wherever the slider puts it
        const q = page('07', shown), bad = new Set(), chart = q.charts['oc-canvas'], k = q.run.context.GridArt.textScale(q.run.document.getElementById('oc-canvas'));
        for (const i of [200, 500, 1000, 3000, 8000, 14000, 20000]) {
            set(q, 'oc-if', i); unreadable(q, 'oc-canvas').forEach(x => bad.add(x));
            const word = chart.words.find(w => w.s === `fault ${i.toLocaleString('en-US')} A`), line = chart.lines.find(l => l.color === 'rgba(251,113,133,0.8)'); checked++;
            assert(word && line, `07 chart: the fault line at ${i} A has no name`); if (word) assert(Math.min(Math.abs(word.x1 - line.a[0]), Math.abs(word.x2 - line.a[0])) < 10 * k, `07 chart: the name at ${i} A is far from its line`);
        }
        same([...bad], [], `07 chart with the fault line named, shown ${shown} px wide`);
    }
    gone(p, /125(&ndash;|-)150%/, /10(&ndash;|-)20% of the phase/, /Load is balanced/, /2(&ndash;|-)3(&times;|×)\s+normal/, /more outages are caused/,
        /most common cause of a breaker/, /entire\s+reason breaker-failure/, /most common and most consequential/, /fuse melt-time scatter/);
    links(p, 'https://store.gegridsolutions.com/faq/Documents/735_737/GET-6450.pdf', 'https://selinc.com/api/download/6387',
        'https://www.nerc.com/globalassets/programs/rapa/pa/nerc_sor_2026_technical_assessment.pdf');
    // NERC, 2026 State of Reliability, page 48: the four parts of the misoperations that people caused in 2025.
    figures(p, /In\s+2025, people caused (\d+)% of\s+them/, 22 + 11 + 5 + 4);
    figures(p, /(\d+)% came from incorrect settings, (\d+)% from errors left behind after\s+work, (\d+)% from logic\s+errors and (\d+)% from design errors/, 22, 11, 5, 4);
    // The same report, figure 3.9 on page 37, column 2025.
    figures(p, /Another (\d+)% came from relays that failed or\s+malfunctioned/, 15);
}

// ---------- 27-08 distance, differential, breaker failure ----------
{
    const p = page('08');
    const reach = 0.85 * Math.hypot(15, 45);
    figures(p, /0\.85\(15 \+ j45\) = ([\d.]+) \+ j([\d.]+) Ω primary, magnitude ([\d.]+) Ω/, 0.85 * 15, 0.85 * 45, reach);
    figures(p, /\(120\/1200\) = ([\d.]+) Ω secondary/, reach * (600 / 5) / 1200);
    close(num(out(p, 'd-r1s')), 47.4 * 0.85 * 120 / 1200, 0.001, '08 secondary setting');
    // ---- Drawings ----
    // The same fault behind two sources: V and I change, V/I stays at the impedance of the line up to the fault.
    for (const [i, zs] of [[0, 10], [1, 50]]) {
        const t = said(picture(p, 'ln-why', i)).join(' | '), E = 138 / root3, want = [zs, 30, E * 30 / (zs + 30), E / (zs + 30), 30];
        const got = /source ([\d.]+) Ω \| line to fault ([\d.]+) Ω.*V = ([\d.]+) kV \| I = ([\d.]+) kA \| V\/I = ([\d.]+) Ω/.exec(t);
        assert(got, `08: labels of the source picture: ${t}`); want.forEach((w, k) => close(num(got[k + 1]), w, 0.051, `08 source picture, value ${k}`));
    }
    {   // Zones, measured along the drawn line: 85, 130 and 185% of the way from the CT to bus B, each with its delay.
        const zones = p.drawn['zone-diagram']; same(zones.length, 3, '08 zone steps');
        zones.forEach((s, i) => {
            const bars = [1, 2, 3].map(k => marked(s.svg).filter(m => new RegExp(`^zone${k}`).test(m['data-mark']))[0]), [b, c] = ['busB', 'busC'].map(n => mark(s.svg, n).x1);
            [0.85, 1.3, 1.85].forEach((r, k) => close(bars[k].width / (b - bars[k].x), r, 0.002, `08 reach of zone ${k + 1}`));
            checked += 2; assert(bars[0].x + bars[0].width < b && bars[1].x + bars[1].width > b && bars[1].x + bars[1].width < c, '08: zone 1 stops short of bus B and zone 2 ends inside the next line'); assert(bars[2].x + bars[2].width > c, '08: zone 3 reaches past the next line');
            same(bars.map(m => / on$/.test(m['data-mark'])), [0, 1, 2].map(k => k === i), '08: one zone is lit in each step');
        });
        same(said(zones[0].svg).filter(t => /once| s$/.test(t)), ['at once', '~0.3 s', '~1 s'], '08 zone delays');
    }
    {   // Pilot schemes against their logic. inside: the fault is on the line, beyond the Zone 1 reach of end A; otherwise it lies beyond bus B.
        const cases = [['POTT', true, true], ['POTT', false, true], ['DCB', true, false], ['DCB', false, false]];
        cases.forEach(([scheme, channel, inside], i) => {
            const aheadB = inside, permit = channel && aheadB, block = channel && !aheadB;             // A always sees the fault ahead
            const tripA = scheme === 'POTT' ? permit : !block, tripB = aheadB;                         // near bus B, its own Zone 1 trips without a channel
            const svg = picture(p, 'pilot', i), open = marks(svg, 'open').map(r => r.x + r.width / 2), at = points(mark(svg, 'fault')).reduce((a, q) => a + q[0] / 6, 0);
            const [bA, bB] = [...svg.matchAll(/cm-breaker" transform="translate\(([\d.]+) /g)].map(m => Number(m[1])).sort((a, b) => a - b);
            same([open.includes(bA), open.includes(bB)], [tripA, tripB], `08 ${scheme}, channel ${channel ? 'working' : 'lost'}: which ends trip`);
            const [ctA, ctB] = [...svg.matchAll(/cm-ct" transform="translate\(([\d.]+) /g)].map(m => Number(m[1])).sort((a, b) => a - b), words = said(svg).join(' ');
            checked++; assert(marks(svg, 'fault').length && [...svg.matchAll(/cm-port" transform="translate\(([\d.]+) /g)].every(m => Number(m[1]) <= 322), `08 pilot ${i}: the far terminal is inside the drawing`);
            checked++; assert(inside ? at > mark(svg, 'zone1 end').x1 + 5 && at < ctB : at > ctB + 60, `08 pilot ${i}: place of the fault`);
            if (inside) { checked++; assert(mark(svg, 'zone1 end').x1 > (ctA + ctB) / 2 - 10, `08 pilot ${i}: Zone 1 covers most of the line`); }
            checked++; assert.match(words, [/trips at once .*trips at once/, /waits: Zone 2 .*Zone 1: at once/, /held by the block/, /trips after a short wait/][i], `08 pilot ${i}: what the ends do`);
            same([marks(svg, 'signal').length, marks(svg, 'lost').length], channel ? [1, 0] : [0, 1], `08 pilot ${i}: the channel`); assert(p.drawn.pilot[i].title.startsWith(scheme));
        });
    }
    {   // Differential: the labels, the arrows, the plotted point and the breakers have to agree with the formula in the lesson.
        const points2 = p.drawn['df-zone'].map(s => {
            const [i1, i2] = ['i1', 'i2'].map(n => { const m = new RegExp(`data-mark="${n}"[^>]*>I\\d = ([+−]\\d+)<`).exec(s.svg); assert(m, `08: no label ${n}`); return Number(m[1].replace('−', '-')); });
            const diff = Math.abs(i1 + i2), rest = (Math.abs(i1) + Math.abs(i2)) / 2, sl = mark(s.svg, 'slope'), line = [[sl.x1, sl.y1], [sl.x2, sl.y2]], pt = mark(s.svg, 'point'), [x0, y0] = line[0], slope = (y0 - line[1][1]) / (line[1][0] - x0);
            const kx = (line[1][0] - x0) / 12, ky = slope * kx / 0.25;                                  // pixels per unit, taking the line as 25%
            close((pt.cx - x0) / kx, rest, 0.02, '08 restraint plotted'); close((y0 - pt.cy) / ky, diff, 0.02, '08 difference plotted');
            const trips = diff > 0.25 * rest; same(marks(s.svg, 'open').length, trips ? 2 : 0, `08: breakers with ${i1} and ${i2}`);
            const dir = marks(s.svg, 'flow').map(m => Math.sign(m.x2 - m.x1)); same(dir, [Math.sign(i1), -Math.sign(i2)], '08: direction of the currents');
            same(marks(s.svg, 'polarity').map(c => c.cx < 110 ? 'left' : c.cx > 220 ? 'right' : 'inside'), ['left', 'right'], '08: polarity dots face away from the zone');
            const f = marks(s.svg, 'fault').map(m => points(m).reduce((a, q) => a + q[0] / 6, 0)); if (f.length) same(f[0] > 110 && f[0] < 220, trips, '08: it trips for a fault inside the zone and no other');
            return trips;
        });
        same(points2, [false, false, false, true], '08 differential cases');
    }
    {   // Inrush: the second harmonic, worked out from the drawn wave itself.
        [[0, false], [24.7, true], [6, false]].forEach(([want, blocked], i) => {
            const svg = picture(p, 'df-inrush', i), w = points(mark(svg, 'wave')).slice(0, 60).map(q => 66 - q[1]), part = k => { let c = 0, s = 0; w.forEach((v, j) => { const t = 2 * Math.PI * k * j / 60; c += v * Math.cos(t); s += v * Math.sin(t); }); return Math.hypot(c, s); };
            const share = 100 * part(2) / part(1), th = mark(svg, 'threshold'), bar = mark(svg, 'second'), unit = th.width / 5;
            close(share, want, 0.6, `08 second harmonic of wave ${i}`); close(bar.width / unit, share, 0.6, `08 second harmonic bar ${i}`); close((th.x - bar.x) / unit, 15, 0.05, '08 blocking threshold');
            same([share > 20, share < 15], [blocked, !blocked], `08: wave ${i} and the threshold`); assert(said(svg).includes(blocked ? 'blocked: no trip' : 'not blocked: trips')); checked++;
        });
    }
    {   // Breaker failure: the bars add up to the cited example, and only the last step opens the other breakers.
        const s = p.drawn['bf-steps'].map(x => x.svg), last = s[3], cur = mark(last, 'current'), px = cur.width / 13.47, len = n => marks(last, n).reduce((a, m) => a + m.width, 0) / px;
        for (const [n, want] of [['start', 1.5 + 0.36 + 0.5 + 0.25], ['timer', 6.5], ['lockout', 0.36 + 1], ['backup', 3]]) close(len(n), want, 0.01, `08 breaker failure: ${n}`);
        same(marks(last, 'timer').map(m => Number((m.width / px).toFixed(2))), [3, 1.5, 2], '08 parts of the timer');
        const order = ['start', 'timer', 'lockout', 'backup'].flatMap(n => marks(last, n)); order.slice(1).forEach((m, i) => close(m.x, order[i].x + order[i].width, 0.05, '08: each bar starts where the last one ends'));
        close(cur.x + cur.width, order[5].x + order[5].width, 0.05, '08: the fault current lasts until the other breakers open'); same(said(last).includes('13.47'), true, '08 total printed');
        same(s.map(x => marks(x, 'open').length), [0, 0, 0, 2], '08: which breakers open'); const until = s.map(x => mark(x, 'current').width / px); [2.61, 4.86, 9.11, 13.47].forEach((c, i) => close(until[i], c, 0.02, `08 fault current at step ${i + 1}`));
    }
    {   // Reclosing: one interval on transmission, longer and longer ones on distribution, which ends open.
        const down = i => { const t = points(mark(picture(p, 'rc-shots', i), 'breaker')), low = Math.max(...t.map(q => q[1])), gaps = []; for (let k = 1; k < t.length; k++) if (t[k][1] === low && t[k - 1][1] === low) gaps.push(t[k][0] - t[k - 1][0]); return { gaps, open: t[t.length - 1][1] === low }; };
        same([down(1).gaps.length, down(1).open], [1, false], '08 transmission reclosing'); const d = down(2);
        checked += 2; assert(d.open && d.gaps.length === 4, '08: distribution ends in lockout'); assert(d.gaps[0] < d.gaps[1] && d.gaps[1] < d.gaps[2], '08: the waits grow');
        figures({ n: p.n, text: said(picture(p, 'rc-shots', 1)).join(' ').replace(/–/g, '-') }, /15-30 cycles ([\d.]+)-([\d.]+) s/, 15 / 60, 30 / 60);
        const lag = i => { const h = marks(picture(p, 'rc-shots', 3), 'hand').slice(i, i + 2).map(m => Math.atan2(m.y1 - m.y2, m.x2 - m.x1) / rad); return Math.abs(h[0] - h[1]); }; checked++; assert(lag(0) < 20 && lag(2) > 60, '08: in step and apart');
    }
    {   // The load point of the second picture lies inside the zone 3 circle and inside the wedge; the line does not touch the wedge.
        const svg = picture(p, 'rx-load-pics', 1), z = mark(svg, 'zone3'), l = mark(svg, 'load'), ln = mark(svg, 'line'), k = 2 * z.r / (50 * 1.85), w = points(mark(svg, 'wedge'));
        close(Math.hypot(l.cx - ln.x1, l.cy - ln.y1) / k, 50 * 1.9 / 1.6, 0.05, '08 load impedance at 160%'); close(Math.hypot(ln.x2 - ln.x1, ln.y2 - ln.y1) / k, 50, 0.05, '08 line impedance');
        const inside = (x, y) => w.reduce((c, a, i) => { const b = w[(i + 1) % w.length]; return (a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
        same([Math.hypot(l.cx - z.cx, l.cy - z.cy) < z.r, inside(l.cx, l.cy), inside(ln.x2, ln.y2)], [true, true, false], '08 load blinder');
    }
    for (const [reach1, at] of [[85, 60], [70, 100], [95, 94], [85, 131], [85, 0], [85, 160]]) {       // the staircase under the first tool
        set(p, 'd-z1', reach1); set(p, 'd-fault', at); const svg = picture(p, 'd-picture'), X = scale(svg, 'pct'), hit = mark(svg, 'hit'), where = at <= reach1 ? [0, reach1] : at <= 130 ? [reach1, 130] : [130, 185];
        close(X(mark(svg, 'at').x1), at, 0.1, '08 staircase: the fault'); close(X(hit.x1), where[0], 0.1, '08 staircase: zone from'); close(X(hit.x2), where[1], 0.1, '08 staircase: zone to');
    }
    set(p, 'd-z1', 85); set(p, 'd-fault', 94); checked++; assert.match(out(p, 'd-note'), /DCB after a short wait for a possible block/, '08: a blocking scheme waits before it trips');
    set(p, 'd-z1', 85); set(p, 'd-fault', 60);
    says(p, /no high-speed trip at the far end/, /for a fault in the last part of the line/, /Interactive: distance zones, primary and secondary ohms/, /remote end of the faulted line/, /between a CT and its breaker/, /minimum pickup/);
    gone(p, /clears it instantly/, /trips immediately/, /channel lost: no trip/, /instantaneously by a pilot/, /distance zones and differential restraint/);
    {   // An AC source, in the picture that is about impedance. (The DC symbol has a plus and a minus in it.)
        const wave = /M -8 0 Q -4 -8 0 0 Q 4 8 8 0/, flat = /x1="-5" y1="-7" x2="5" y2="-7"/;
        [0, 1].forEach(i => { const svg = picture(p, 'ln-why', i); same([wave.test(svg), flat.test(svg)], [true, false], `08 source picture ${i}: the source is AC`); });
    }
    {   // The note under the R-X chart against the decision above it, at every setting of the four sliders.
        // With a fault on the line the load slider changes nothing, which is checked too, so it is swept only without one.
        const q = page('08', 0), el = id => q.run.document.getElementById(id), [fault, rf, load, angle, box, note] = ['rx-fault', 'rx-rf', 'rx-load', 'rx-angle', 'rx-zone', 'rx-note'].map(el), run = fault._listeners.get('input')[0];
        const read = (f, r, l, a) => { fault.value = String(f); rf.value = String(r); load.value = String(l); angle.value = String(a); run(); return [Number((/Zone (\d)/.exec(box.textContent) || [0, 0])[1]), note.textContent]; };
        // What each note claims: [zone in the box, per cent of the line, ohms] must bear it out.
        const reaches = [85, 130, 185], claims = [[/^Inside Zone 1/, z => z === 1], [/^Fault is past the remote bus\. Zone 2 sees it/, (z, f) => z === 2 && f > 100], [/^LOAD ENCROACHMENT/, (z, f) => z > 0 && f < 2],
            [/^Fault resistance has pushed .* out of Zone (\d)/, (z, f, r, m) => r > 0 && f <= reaches[m[1] - 1] && (m[1] === '1' || f > reaches[m[1] - 2]) && (z === 0 || z > Number(m[1]))], [/^Drag the fault location/, (z, f, r) => z !== 1 && (f < 2 || !r || reaches.findIndex(x => f <= x) + 1 === z)]];
        const wrong = {}; let n = 0;
        const look = (f, r, l, a) => {
            const [zone, text] = read(f, r, l, a), hits = claims.map(([x, ok]) => [x.exec(text), ok]).filter(h => h[0]); n++;
            if (hits.length !== 1 || !hits[0][1](zone, f, r, hits[0][0])) (wrong[text.slice(0, 44) + ' | zone ' + zone] = wrong[text.slice(0, 44) + ' | zone ' + zone] || []).push(`${f}% ${r} ohm, load ${l}, ${a} degrees`);
        };
        for (let a = 45; a <= 88; a++) for (let r = 0; r <= 40; r += 0.5) { for (let f = 2; f <= 200; f++) look(f, r, 0, a); for (const f of [0, 1]) for (let l = 0; l <= 180; l += 5) look(f, r, l, a); }
        same(Object.entries(wrong).map(([k, list]) => `${k}: ${list.length} settings, first ${list[0]}`), [], `08: the note under the chart against the decision box, ${n} settings`);
        for (let i = 0; i < 4000; i++) { const s = [2 + i % 199, (i * 7 % 81) / 2, 5 * (1 + i % 36), 45 + i % 44]; assert.deepStrictEqual(read(...s), read(s[0], s[1], 0, s[3]), '08: load changes the point of a fault'); }
        checked++; assert.match(read(110, 20, 0, 72)[1], /out of Zone 2/, '08: 110% with 20 ohm is out of Zone 2');
    }
    // The staircase: the dashed arrow of the fault never runs through a word.
    for (const reach of [70, 95, 85]) for (let at = 0; at <= 160; at++) {
        set(p, 'd-z1', reach); set(p, 'd-fault', at); const svg = picture(p, 'd-picture'), a = mark(svg, 'at'), [top, low] = [Math.min(a.y1, a.y2), Math.max(a.y1, a.y2)];
        same(labels(svg).filter(l => a.x1 > l.x1 - 1.5 && a.x1 < l.x2 + 1.5 && low > l.y1 + 1 && top < l.y2 - 1).map(l => l.s), [], `08 staircase, Zone 1 to ${reach}%, fault at ${at}%: words under the arrow`);
        if (at % 40 === 0 || at === 110) same(faults(svg), [], `08 staircase, fault at ${at}%: labels`);
    }
    set(p, 'd-fault', 60);
    explained(p, { CT: /CT \(current transformer\)/, PT: /PT \(potential transformer\)/, POTT: /Permissive overreaching transfer trip/, DCB: /Directional comparison blocking/, shot: /Each try is called a shot/, carrier: /signal sent over the line/ });
    says(p, /see past bus B, the remote bus/, /no false trip/, /the breaker stays open/);
    named(p, 'd-picture', undefined, 'height: time before the relay trips'); named(p, 'zone-diagram', 0, 'breaker'); named(p, 'df-zone', 0, 'trip limit: 25%', 'this case', 'current in here is plus');
    [0, 1, 2].forEach(i => named(p, 'df-inrush', i, 'blocks above 15–20%')); [1, 2].forEach(i => named(p, 'rc-shots', i, 'breaker closed'));
    for (const shown of [720, 326]) { const words = page('08', shown).charts['rx-canvas'].words.map(w => w.s); for (const w of ['Relay zones Z1, Z2 and Z3', 'dot: V/I, red = trip']) { checked++; assert(words.includes(w), `08 chart: no "${w}"`); } }
    for (const shown of [720, 500, 326]) {
        const q = page('08', shown), bad = new Set(), chart = q.charts['rx-canvas'];
        for (const angle of [45, 55, 62, 65, 66, 72, 80, 88]) for (const [at, rf, load] of [[0, 0, 0], [60, 0, 0], [100, 0, 0], [130, 0, 0], [200, 0, 0], [0, 40, 0], [60, 40, 0], [200, 40, 0], [0, 0, 180], [0, 0, 60], [0, 0, 5]]) {
            Object.entries({ 'rx-angle': angle, 'rx-fault': at, 'rx-rf': rf }).forEach(([id, v]) => { q.run.document.getElementById(id).value = String(v); });
            set(q, 'rx-load', load); unreadable(q, 'rx-canvas').forEach(x => bad.add(`${x} at ${angle} degrees`));
        }
        same([...bad], [], `08 chart shown ${shown} px wide`);
        const numbers = chart.words.map(w => w.s).filter(s => /^[−\d]+$/.test(s)); same(['40', '80'].map(n => numbers.filter(s => s === n).length), [2, 2], '08: both axes of the chart are numbered');
    }
    says(p, /independent of source strength/, /CT and PT errors, line impedance uncertainty and fault resistance/, /past the longest adjacent line/i, /fall back to Zone 2 timing/, /It suits power-line carrier/, /tap changers move/, /synchronism-check/, /PRC-023/, /more margin is usual/, /25% on one relay can equal 50%/);
    // Load alone enters the zone 3 circle at 160%, as the "try this" box says.
    const inCircle = load => {
        const z = 50 * 1.9 / load, d = 50 * 1.85;
        return z <= d * Math.cos((72 - 25) * rad);
    };
    assert(inCircle(1.6) && !inCircle(1), '08: the load encroachment demonstration');
    set(p, 'rx-fault', 0); set(p, 'rx-load', 160);
    assert.match(out(p, 'rx-note'), /LOAD ENCROACHMENT/, '08: load at 160% should enter a zone');
    // Breaker failure: worked example for a three-cycle breaker.
    figures(p, /3 cycles \+ 1\.5 cycles \+ 2 cycles = ([\d.]+) cycles/, 3 + 1.5 + 2);
    figures(p, /about ([\d.]+) cycles, or ([\d.]+) s at 60 Hz/, 13.47, 13.47 / 60);
    figures(p, /18-24 cycles at 60 Hz, or ([\d.]+)-([\d.]+) s/, 18 / 60, 24 / 60);
    says(p, /Relay operating time/, /plus 2-3 cycles for the breaker/, /moves in toward the origin/);
    gone(p, /Clearing time/, /clears in one to two cycles/, /cleared instantaneously/, /walks out along/, /guarantees it never/, /8(&ndash;|-)10 cycles/);
    // Both tools and the drawing use one set of reaches: 85, 130 and 185% of the line.
    for (const [at, zone] of [[60, /Zone 1/], [100, /Zone 2/], [130, /Zone 2/], [140, /Zone 3/], [160, /Zone 3/]]) {
        set(p, 'd-fault', at); checked++; assert.match(out(p, 'd-resp'), zone, `08: first tool at ${at}%`);
        set(p, 'rx-load', 0); set(p, 'rx-rf', 0); set(p, 'rx-fault', at); checked++; assert.match(out(p, 'rx-zone'), zone, `08: R-X plane at ${at}%`);
    }
    set(p, 'rx-fault', 0); set(p, 'rx-load', 100); set(p, 'rx-rf', 10);
    checked++; assert.doesNotMatch(out(p, 'rx-note'), /Fault resistance has/, '08: load alone is not a resistive fault');
    says(p, /traditional blocking threshold is 15-20%/, /commonly 25-40%/, /temporary/);
    gone(p, /Most transmission faults are/, /&asymp; 3 cycles \+ 5 cycles/, /typically 25(&ndash;|-)40%/, /typically &gt;15/);
    links(p, 'https://selinc.com/api/download/6387', 'https://selinc.com/api/download/106192', 'https://selinc.com/api/download/102558',
        'https://selinc.com/api/download/102550', 'https://selinc.com/api/download/8484');
}

// ---------- 27-09 substations ----------
{
    const p = page('09');
    figures(p, /relay decision \(~1 cycle\) \+ breaker interruption \(2-3 cycles\) ≈ (\d+)-(\d+) cycles/, 1 + 2, 1 + 3);
    const continuous = 145 / root3, fault = 1.4 * continuous;
    figures(p, /145\/√3 = ([\d.]+) kV/, continuous);
    says(p, /breaker maintenance drops its own circuit/, /does not chop fault current/, /part of the fault current that returns through the earth/);
    gone(p, /any breaker maintenance takes the whole station/, /I<sub>f<\/sub> &times;/);
    figures(p, /X\/R = 20, 8\/\(1 \+ 20\) leaves about ([\d.]+) Ω/, 8 / 21);
    figures(p, /98 kV, below the roughly (\d+) kV/, fault);
    assert(98 > continuous && 98 < fault, '09: the arrester example no longer separates the two checks');
    figures(p, /138,000\/√3 = ([\d,]+) V, and a 1,200:1 transformer turns that into ([\d.]+) V, a (\d+) V base/, 138000 / root3, 138000 / root3 / 1200, 138000 / 1200);
    figures(p, /800\/100 = (\d+) Ω/, 800 / 100);
    figures(p, /by about (\d+)%, which can be/, 100 * (Math.SQRT2 - 1));
    close(num(out(p, 'ic-margin')), 100 * (650 / 330 - 1), 0.5, '09 protective margin');
    close(num(out(p, 'ic-vlg')), continuous, 0.05, '09 highest normal voltage');
    close(num(out(p, 'ic-tov')), fault, 0.05, '09 fault overvoltage');
    assert.match(out(p, 'ic-mcheck'), /≥ 83\.7 kV — OK/);
    assert.match(out(p, 'ic-note'), new RegExp(`${(fault / 84).toFixed(2)} times the MCOV`));
    // 80 kV covers the nominal 79.7 kV but not the highest running voltage.
    set(p, 'ic-mcov', 80);
    assert.match(out(p, 'ic-mcheck'), /TOO LOW/, '09: 80 kV must fail on a 138 kV system');
    set(p, 'ic-mcov', 98);
    assert.match(out(p, 'ic-mcheck'), /OK/, '09: 98 kV must pass');
    // Highest running voltages in PJM's design criteria, and its arresters.
    for (const [nominal, highest, mcov] of [[115, 121, 84], [138, 145, 98], [230, 242, 144], [345, 362, 209], [500, 550, 318]]) {
        set(p, 'ic-sys', nominal); set(p, 'ic-mcov', mcov);
        close(num(out(p, 'ic-vlg')), highest / root3, 0.05, `09 highest voltage at ${nominal} kV`);
        assert.match(out(p, 'ic-mcheck'), /OK/, `09: the ${nominal} kV arrester should pass`);
    }
    set(p, 'ic-sys', 12.47);
    close(num(out(p, 'ic-vlg')), 12.47 * 1.05 / root3, 0.05, '09 highest voltage at 12.47 kV');
    const bil = /<td>345 kV<\/td><td>(\d+)&ndash;(\d+)<\/td>/.exec(p.html);
    assert(bil && +bil[1] === 1050 && +bil[2] === 1300, '09: 345 kV BIL');
    says(p, /145 kV/, /report their yearly emissions/, /IEEE C62\.82\.2-2022/, /3 to 6/, /Lesson 19 covers the work rule/, /With the secondary open, the core drives/, /with remote earth taken 300 m away/);
    links(p, ...['US4440996A', 'US3335245A', 'US4757166A'].map(n => `https://patents.google.com/patent/${n}/en`));
    gone(p, /With no burden/, /Lesson\s+14/, /4(&ndash;|-)5 cycles/, /1313\.1/, /\(IEEE 1313\)/, /leak monitoring is mandatory/, /every relay setting/, /now reaching 72/, /1175/,
        /<em>including<\/em> the temporary/, /765, 500 and 345/, /one of the few/);
    links(p, 'https://standards.ieee.org/ieee/C62.82.2/5038/', 'https://www.pjm.com/-/media/planning/design-engineering/maac-standards/section-iii-sub-bus-config.ashx',
        'https://www.ecfr.gov/current/title-40/chapter-I/subchapter-C/part-98/subpart-DD',
        'https://www.cai-engr.com/about/blog/1337/dead-tank-or-live-tank-breakers-which-is-better-for-new-projects');
}
{
    const p = page('09');
    // Who is lost, worked out by hand for each layout: [breakers drawn, breaker out, bus fault, stuck breaker].
    const all = [1, 2, 3, 4], lost = { single: [4, [1], all, all], transfer: [5, [], all, all], ring: [4, [], [1], [1, 2]], half: [6, [], [], [1, 2]], double: [8, [], [], [1]] };
    for (const [layout, [breakers, out1, bus, stuck]] of Object.entries(lost)) {
        set(p, 'bus-layout', layout);
        for (const [event, want] of [['normal', []], ['out', out1], ['bus', bus], ['stuck', stuck]]) {
            set(p, 'bus-event', event);
            const svg = picture(p, 'bus-picture'), where = `09 ${layout}, ${event}`, words = said(svg);
            same(all.filter(n => words[words.indexOf('Line ' + n) + 1] === 'LOST'), want, where + ': lines lost');
            same(marks(svg, 'lost').length, 2 * want.length, where + ': marked lines');
            same(faults(svg), [], where + ': labels');
            same((svg.match(/cm-breaker/g) || []).length, breakers, where + ': breakers drawn');
            same(marks(svg, 'fault').length, event === 'bus' || event === 'stuck' ? 1 : 0, where + ': fault mark');
            same(marks(svg, 'stuck').length, event === 'stuck' ? 1 : 0, where + ': stuck breaker');
            assert.match(p.run.document.getElementById('bus-note').innerHTML, want.length === 0 ? /all four lines are on/ : want.length === 4 ? /every line is lost/ : new RegExp(`${want.join(' and ')} (is|are) lost`), where);
        }
    }
    // Breaker-and-a-half: the note names the breaker, and says what a stuck bus-side breaker costs. Worked out here: the fault is on line 1.
    set(p, 'bus-layout', 'half'); set(p, 'bus-event', 'stuck');
    {
        const joins = [['B', 1], [1, 2], [2, 'C'], ['B', 3], [3, 4], [4, 'C']], after = stuck => { const dead = new Set([1, ...joins[stuck].filter(n => n !== 1)]); return all.filter(n => dead.has(n)); };
        same([after(1), after(0)], [[1, 2], [1]], '09 breaker-and-a-half: lines lost with the middle and with a bus-side breaker stuck');
        assert.match(p.run.document.getElementById('bus-note').innerHTML, /With the middle breaker stuck.*If a bus-side breaker sticks instead, its bus is cleared and one line is lost/); checked++;
    }
    // A breaker out on the main-and-transfer station: line 1 goes to the transfer bus through its own switch.
    set(p, 'bus-layout', 'transfer'); set(p, 'bus-event', 'normal');
    const closed = svg => strokes(svg).filter(l => l.x1 === 40 && l.y1 === 153 && l.x2 === 40 && l.y2 === 177).length;
    same([closed(picture(p, 'bus-picture')), marks(picture(p, 'bus-picture'), 'open').length], [0, 1], '09 transfer bus in normal service');
    set(p, 'bus-event', 'out');
    same([closed(picture(p, 'bus-picture')), marks(picture(p, 'bus-picture'), 'open').length], [1, 1], '09 line 1 on transfer');

    const count = picture(p, 'bus-count'), box = marks(count, 'count');
    for (const [name, a, b] of [['at least a ring', 3, 6], ['at least breaker-and-a-half', 7, 10]]) {
        const m = mark(count, name);
        same([m.x1 >= box[a - 1].x, m.x1 < box[a - 1].x + 10, m.x2 <= box[b - 1].x + box[b - 1].width, m.x2 > box[b - 1].x + 30], [true, true, true, true], `09 ${name}: ${a} to ${b}`);
    }
    // The diameter: disconnects closed, breakers open, and the paths that feed the two lines.
    [[6, 0, 3], [4, 1, 2], [4, 1, 2]].forEach(([shut, open, feeds], i) => {
        const svg = picture(p, 'sub-diagram', i);
        same([marks(svg, 'closed').length, marks(svg, 'open').length, marks(svg, 'feed').length], [shut, open, feeds], `09 diameter, step ${i + 1}`);
        same(said(svg).filter(s => /^Line . ?: on$/.test(s)).length, 2, `09 diameter, step ${i + 1}: both lines on`);
    });
    says(p, /Either bus de-energi[sz]ed/, /Any single breaker removed/, /Both circuits are still in service/);

    // Inside the breakers. Live tank: an insulator with a metal cap at each end, a wire to each cap, and an open gap between the contacts.
    {
        const [, live, vacuum, oil] = [0, 1, 2, 3].map(i => picture(p, 'cb-types', i)), box = m => [m.x, m.y, m.x + m.width, m.y + m.height];
        const caps = marks(live, 'cap').map(box).sort((a, b) => a[1] - b[1]); same(caps.length, 2, '09 live tank: two caps');
        const wires = marks(live, 'conductor').map(points), onCap = ([x, y]) => caps.findIndex(c => x >= c[0] - 1 && x <= c[2] + 1 && y >= c[1] - 1 && y <= c[3] + 1);
        same([wires[0][1], wires[1][0]].map(onCap), [0, 1], '09 live tank: the line comes in at one cap and leaves at the other');
        const rods = marks(live, 'contact'); same(rods.length, 2, '09 live tank: two contacts'); const [upper, lower] = rods.map(r => [Math.min(r.y1, r.y2), Math.max(r.y1, r.y2)]).sort((a, b) => a[0] - b[0]);
        checked += 2; assert(lower[0] - upper[1] > 8, '09 live tank: the contacts are open'); assert(!marks(live, 'tank').length && mark(live, 'chamber').tag === 'path', '09 live tank: no metal across the gap');
        assert(said(live).join(' ').includes('interrupter at line voltage')); checked++;
        // Vacuum: metal plates close both ends, and a bellows seals the moving stem to the lower one.
        const plates = marks(vacuum, 'end plate').sort((a, b) => a.y1 - b.y1), stem = mark(vacuum, 'moving stem'), folds = marks(vacuum, 'bellows').map(points);
        same([plates.length, folds.length, marks(vacuum, 'shield').length], [2, 2, 2], '09 vacuum: plates, bellows, shield');
        folds.forEach(f => { close(f[0][1], plates[1].y1, 3, '09 vacuum: the bellows starts on the lower plate'); close(Math.abs(f[f.length - 1][0] - stem.x1), stem['stroke-width'] / 2, 1, '09 vacuum: the bellows ends on the stem'); });
        checked++; assert(stem.y2 > plates[1].y1 + 10, '09 vacuum: the stem passes out through the lower plate');
        // Oil: the rod that moves the contacts goes up between the bushings, and the tank is grounded.
        const rod = mark(oil, 'lift rod'), bar = mark(oil, 'crosshead'), tank = mark(oil, 'tank'), pipes = marks(oil, 'conductor').map(points);
        close(Math.max(rod.y1, rod.y2), bar.y1, 1, '09 oil: the rod holds the crosshead'); checked += 2; assert(Math.min(rod.y1, rod.y2) < tank.y - 20, '09 oil: the rod leaves the tank at the top');
        assert(rod.x1 > pipes[0][2][0] && rod.x1 < pipes[1][2][0], '09 oil: the rod stands between the bushings'); same([marks(oil, 'tank ground').length, said(oil).join(' ').includes('tank is grounded')], [1, true], '09 oil: the tank is grounded');
    }
    const range = picture(p, 'cb-range'), volts = scale(range, 'x', true);
    for (const [name, lo, hi] of [['sf6', 69, 765], ['vacuum old', 10, 38], ['vacuum new', 38, 145]]) {
        const m = mark(range, name);
        close(volts(m.x), lo, 0.01 * lo, `09 ${name}, low end`); close(volts(m.x + m.width), hi, 0.01 * hi, `09 ${name}, high end`);
    }
    // The arc lasts until a current zero: relay 1 cycle, breaker 2, so 3 cycles in all.
    [0, 1, 2, 3].forEach(i => {
        const svg = picture(p, 'cb-arc', i), X = scale(svg, 'x'), relay = mark(svg, 'relay'), i0 = points(mark(svg, 'current')), axis = i0[0][1];
        close(X(relay.x), 0, 0.01, '09 relay starts'); close(X(relay.x + relay.width), 1, 0.01, '09 relay ends');
        same(marks(svg, 'arc').length, i === 1 ? 1 : 0, `09 arc in step ${i + 1}`);
        if (!i) return;
        const breaker = mark(svg, 'breaker'), arcing = points(mark(svg, 'arcing'));
        checked++; assert(said(svg).includes('2-cycle breaker'), '09: the bar names its breaker');
        close(X(breaker.x), 1, 0.01, '09 breaker starts'); close(X(breaker.x + breaker.width), 3, 0.01, '09 breaker ends');
        assert(X(arcing[0][0]) > 1 && X(arcing[0][0]) < 3, '09: the contacts part while the breaker works');
        if (i < 2) return;
        const zero = mark(svg, 'zero'), end = i0[i0.length - 1];
        close(X(zero.cx), 3, 0.01, '09 clearing time'); close(end[0], zero.cx, 0.2, '09 current ends at the zero'); close(end[1], axis, 0.2, '09 current is zero there');
        if (i === 3) { const r = points(mark(svg, 'recovery')); close(X(r[0][0]), 3, 0.01, '09 recovery voltage starts at the zero'); close(r[0][1], axis, 0.5, '09 recovery voltage starts from nothing'); }
    });

    // CT: the conductor passes in front of the far side of the ring and behind the near side. Both leads end on the winding, and one point is grounded.
    {
        const ct = picture(p, 'it-pictures', 0), at = n => { const i = ct.indexOf(`data-mark="${n}"`); assert(i > 0, `09 CT: no ${n}`); return i; };
        checked++; assert(at('core far') < at('primary') && at('primary') < at('core near'), '09 CT: the conductor goes through the ring');
        const ring = ['core far', 'core near'].flatMap(n => points(mark(ct, n))), wire = mark(ct, 'primary'), ys = ring.map(q => q[1]); assert(Math.min(...ys) < wire.y1 - 20 && Math.max(...ys) > wire.y1 + 20, '09 CT: the ring surrounds the conductor');
        const turns = marks(ct, 'turn').flatMap(t => [[t.x1, t.y1], [t.x2, t.y2]]), leads = marks(ct, 'lead').map(points); same(leads.length, 2, '09 CT: two leads');
        const starts = leads.map(l => turns.findIndex(t => Math.hypot(t[0] - l[0][0], t[1] - l[0][1]) < 1)); checked++; assert(starts.every(i => i >= 0) && Math.floor(starts[0] / 2) !== Math.floor(starts[1] / 2), `09 CT: each lead starts on its own end of the winding: ${starts}`);
        const relay = mark(ct, 'relay'); leads.forEach(l => { const [x, y] = l[l.length - 1]; checked++; assert(x >= relay.x - 1 && x <= relay.x + relay.width + 1 && y >= relay.y - 1 && y <= relay.y + relay.height + 1, '09 CT: each lead ends on the relay'); });
        same(marks(ct, 'ground').length, 1, '09 CT: one point of the secondary is grounded');
        [0, 1, 2, 3].forEach(i => same((picture(p, 'ct-short', i).match(/cm-ground/g) || []).length, 1, `09 CT switch, step ${i + 1}: one ground`));
    }
    // CT and PT: burden, secondary voltages, and the order of the shorting switch.
    assert(said(picture(p, 'it-pictures', 1)).includes(`all three: ${800 / (20 * 5)} Ω at most`), '09 C800 burden'); checked++;
    // C57.13 relaying class: the voltage at 20 times rated current without exceeding 10% ratio error.
    says(p, /secondary voltage it can deliver into its rated burden at 20\s*(×|&times;) rated current without exceeding 10% ratio error/); gone(p, /without saturating\./);
    assert(said(picture(p, 'it-pictures', 2)).includes((138000 / root3 / 1200).toFixed(1)), '09 PT secondary'); checked++;
    const star = picture(p, 'it-pictures', 3);
    for (const side of [115, 120]) {
        const t = points(mark(star, 'side ' + side)), spokes = marks(star, 'spoke ' + side);
        close(Math.hypot(t[1][0] - t[0][0], t[1][1] - t[0][1]), side, 0.2, `09 ${side} V side`);
        same(spokes.length, 3, `09 ${side} V spokes`);
        spokes.forEach(s => close(Math.hypot(s.x2 - s.x1, s.y2 - s.y1), side / root3, 0.2, `09 ${side} V to ground`));
        assert(said(star).includes(`${(side / root3).toFixed(1)} V to ground`), `09 ${side} V label`); checked++;
    }
    [[1, 'through relay'], [2, 'through short'], [1, 'through short'], [0, null]].forEach(([shut, way], i) => {
        const svg = picture(p, 'ct-short', i);
        same([marks(svg, 'closed').length, marks(svg, 'through relay').length, marks(svg, 'through short').length, marks(svg, 'fault').length], [shut, way === 'through relay' ? 1 : 0, way === 'through short' ? 1 : 0, way ? 0 : 1], `09 CT switch, step ${i + 1}`);
    });

    // Ground grid: the same buried wires solved here by repeated correction instead of elimination.
    const surface = gap => {
        const xs = [], part = (dx, dy) => Math.log(300 / Math.hypot(dx, dy));
        for (let x = 0; x <= 36; x += gap) xs.push(x);
        const amps = xs.map(() => 0), self = part(0.005, 0) + part(0, 1);
        for (let n = 0; n < 4000; n++) xs.forEach((a, i) => { amps[i] = (100 - xs.reduce((s, b, j) => i === j ? s : s + amps[j] * (part(a - b, 0) + part(a - b, 1)), 0)) / self; });
        return x => xs.reduce((s, b, i) => s + 2 * amps[i] * part(x - b, 0.5), 0);
    };
    const touch = [];
    [[12, 12], [3, 12], [6, 32]].forEach(([gap, from], i) => {
        const svg = picture(p, 'gr-profile', i), Y = scale(svg, 'y'), want = surface(gap), wires = marks(svg, 'wire').map(w => w.cx);
        const first = Math.ceil(from / gap) * gap, perMetre = wires.length > 1 ? (wires[1] - wires[0]) / gap : 22, metre = x => first + (x - wires[0]) / perMetre;
        follows(points(mark(svg, 'surface')).map(([x, y]) => [metre(x), Y(y)]), want, () => 0.15, `09 surface voltage, wires ${gap} m apart`);
        if (i < 2) {
            const t = mark(svg, 'touch'), v = 100 - want(metre(t.x1));
            close(Y(Math.min(t.y1, t.y2)) - Y(Math.max(t.y1, t.y2)), v, 0.15, '09 touch voltage'); touch.push(v);
            assert(said(svg).includes(`touch: ${v.toFixed(0)}%`), `09 touch label ${v}`); checked++;
        } else {
            const feet = marks(svg, 'foot').map(f => metre(f.cx)), v = want(feet[0]) - want(feet[1]);
            close(feet[1] - feet[0], 1, 0.01, '09 one step is 1 m'); assert(feet[0] > 36, '09: the walker is outside the grid');
            assert(said(svg).includes(`step: ${v.toFixed(1)}%`), `09 step label ${v}`); checked++;
        }
    });
    assert(touch[1] < touch[0] / 3, '09: a finer mesh must lower the touch voltage');
    const time = picture(p, 'gr-profile', 3);
    follows(curve(time, 'limit'), t => 1 / Math.sqrt(2 * t), () => 0.01, '09 tolerable voltage');
    assert(said(time).includes(`half the time: +${(100 * (Math.SQRT2 - 1)).toFixed(0)}%`), '09 half the time'); checked++;

    // Arrester panels: the clipped wave, and the two bars of the MCOV check.
    const clip = picture(p, 'ic-parts', 1), level = n => mark(clip, n).y1, top = n => Math.min(...points(mark(clip, n)).map(q => q[1])), floor = points(mark(clip, 'surge'))[0][1];
    close((floor - level('bil')) / (floor - level('vp')), 650 / 330, 0.01, '09 BIL over the arrester level');
    close(top('clipped'), level('vp'), 0.1, '09 the arrester holds its level'); assert(top('surge') < level('bil'), '09: the bare surge must pass the BIL');
    const bars = picture(p, 'ic-parts', 2);
    close(mark(bars, 'mcov').height / mark(bars, 'normal').height, 98 / (145 / root3), 0.01, '09 MCOV against normal voltage');
    // BIL chart against the table under it.
    const chart = picture(p, 'ic-bil-chart'), B = scale(chart, 'x'), rows = [...p.html.matchAll(/<tr><td>([\d.]+ kV)<\/td><td>(\d+)(?:&ndash;(\d+))?/g)];
    same(rows.length, 8, '09 BIL rows');
    rows.forEach(([, kv, lo, hi]) => { const m = mark(chart, 'bil ' + kv); close(B(m.x), +lo, 1, `09 BIL ${kv}, low`); if (hi) close(B(m.x + m.width), +hi, 1, `09 BIL ${kv}, high`); });
    // The picture about a lethal mistake says which switch is which, and in what state, in every step.
    [[false, true], [true, true], [true, false], [false, false]].forEach(([short, relay], i) => {
        const svg = picture(p, 'ct-short', i), lever = (x, y) => { const at = svg.indexOf(`translate(${x} ${y})`); assert(at > 0, '09 CT switch: no switch'); return /data-mark="closed"/.test(svg.slice(at, svg.indexOf('</g>', at))); };
        same([lever(135, 115), lever(205, 55)], [short, relay], `09 CT switch, step ${i + 1}: the blades as drawn`);
        named(p, 'ct-short', i, `shorting switch: ${short ? 'closed' : 'open'}`, `relay side: ${relay ? 'closed' : 'open'}`);
    });
    explained(p, { CT: /CT \(current transformer\)/, PT: /PT \(potential transformer\)/, CCVT: /CCVT \(coupling-capacitor voltage transformer\)/, BIL: /BIL \(basic insulation level, the crest of the surge/, EHV: /extra-high-voltage \(EHV\)/, MCOV: /maximum continuous operating voltage/, TOV: /Temporary overvoltage/,
        PJM: /PJM, the grid operator for/, 'N-1': /keep running after losing any one element/, Burden: /the relay plus the leads/, interrupter: /the part that breaks the current/ });
    gone(p, /0\.3B0\.5/, /'short: open'/); says(p, /all drawn open/);
    set(p, 'bus-layout', 'transfer'); set(p, 'bus-event', 'out');
    { const svg = picture(p, 'bus-picture'), near = labels(svg).filter(l => Math.hypot((l.x1 + l.x2) / 2 - 300, (l.y1 + l.y2) / 2 - 90) < 50).map(l => l.s); checked++; same(near, ['shared', 'breaker'], '09 transfer bus: the name beside the shared breaker'); assert.match(p.run.document.getElementById('bus-note').innerHTML, /Line 1 now runs through its own switch, the transfer bus and the shared breaker/); named(p, 'bus-picture', undefined, 'switch'); }
    set(p, 'bus-layout', 'single'); set(p, 'bus-event', 'bus');
    ['closed', 'closed', 'open'].forEach((s, i) => named(p, 'sub-diagram', i, `disconnect: ${s}`));
    [12, 3, 6].forEach((gap, i) => { named(p, 'gr-profile', i, 'voltage of the ground surface'); if (i < 2) named(p, 'gr-profile', i, `buried wires ${gap} m apart`); });
    [0, 1].forEach(i => { const svg = picture(p, 'cb-arc', i), l = labels(svg).find(x => x.s === 'fault current'); checked++; assert(l && l.y2 < Math.min(...points(mark(svg, 'current')).map(q => q[1])), `09 arc, step ${i + 1}: "fault current" stands by the wave, not by the bar of the relay`); });
    named(p, 'ic-parts', 1, 'voltage', 'what gets through'); named(p, 'ic-bil-chart', undefined, 'basic insulation level (BIL), kV crest'); named(p, 'ic-parts', 0, 'protected'); same(said(picture(p, 'ic-parts', 0)).filter(s => /ground|former/.test(s)), [], '09 arrester: no names for symbols everyone knows');
    // The ladder: every rung at its own voltage, at the opening values and at the ends of the controls.
    for (const [bil, vp, sys, mcov] of [[650, 330, 138, 98], [650, 330, 138, 84], [2050, 40, 765, 600], [95, 1600, 4, 2], [350, 330, 69, 42], [1050, 900, 345, 209], [350, 300, 69, 600]]) {
        set(p, 'ic-bil', bil); set(p, 'ic-vp', vp); set(p, 'ic-sys', sys); set(p, 'ic-mcov', mcov);
        const svg = picture(p, 'ic-ladder'), zero = mark(svg, 'zero').y1, normal = num(out(p, 'ic-vlg')), at = n => zero - mark(svg, n).y1, unit = at('bil') / bil, where = `09 ladder ${bil}/${vp}/${sys}/${mcov}`;
        for (const [name, want] of [['vp', vp], ['need', 1.2 * vp], ['mcov', mcov * Math.SQRT2], ['vlg', normal * Math.SQRT2], ['tov', 1.4 * normal * Math.SQRT2]]) close(at(name), unit * want, 0.3, `${where}, ${name}`);
        close(mark(svg, 'margin').height, unit * Math.abs(bil - vp), 0.3, where + ', margin'); named(p, 'ic-ladder', undefined, `margin ${out(p, 'ic-margin').replace(' ', '').replace('-', '−')}`);
        for (const name of ['bil', 'vp', 'need', 'mcov', 'vlg', 'tov']) { checked++; assert(mark(svg, name).y1 > 5, `${where}: the rung ${name} leaves the drawing`); }
        same(faults(svg), [], where + ': labels');
    }
}

// ---------- 27-10 distribution ----------
{
    const p = page('10');
    const R = 0.127, X = 0.594;             // ohm per mile: Drake at 50 °C, phases 5 ft apart
    close(X, 0.2794 * Math.log10(5 / 0.0375), 0.0005, '10 reactance at 5 ft spacing');
    const feeder = (kv, mw, pf, miles) => {
        // Constant-power load: repeat V = Vs - Z conj(S/V) until the far-end voltage settles.
        const s = Math.sqrt(1 - pf * pf), vs = kv * 1e3 / root3, P = mw * 1e6 / 3, Q = P * s / pf, r = R * miles, x = X * miles;
        const fed = vs * vs >= 2 * (r * P + x * Q + Math.hypot(r, x) * Math.hypot(P, Q));
        let a = vs, b = 0;
        for (let i = 0; fed && i < 4000; i++) {
            const m = a * a + b * b, ia = (P * a + Q * b) / m, ib = (P * b - Q * a) / m;
            [a, b] = [vs - (r * ia - x * ib), -(r * ib + x * ia)];
        }
        const far = Math.hypot(a, b), amps = P / pf / far, volts = vs - far, pct = 100 * volts / vs;
        // Voltage a fraction k of the way out, on the 120 V base: the sending end less the drop so far.
        const ia = (P * a + Q * b) / far ** 2, ib = (P * b - Q * a) / far ** 2, at = k => 120 * Math.hypot(vs - k * (r * ia - x * ib), k * (r * ib + x * ia)) / vs;
        return { fed, at, amps, volts, pct, end: 120 * (1 - pct / 100), share: 100 * X * s / (R * pf + X * s) };
    };
    const tan = pf => Math.sqrt(1 - pf * pf) / pf;
    const caps = (kw, pf) => kw * (tan(pf) - tan(0.95));
    const shown = p.run.document, def = ['ds-v', 'ds-p', 'ds-pf', 'ds-len'].map(id => num(shown.getElementById(id).value));
    const low = feeder(...def), fixed = feeder(def[0], def[1], 0.95, def[3]);
    const agrees = (want, what) => {
        close(num(out(p, 'ds-i')), want.amps, 0.51, `10 current, ${what}`);
        close(num(out(p, 'ds-vd')), want.volts, 0.51, `10 drop in volts, ${what}`);
        close(num(/\(([\d.]+)%\)/.exec(out(p, 'ds-vd'))[1]), want.pct, 0.006, `10 drop in percent, ${what}`);
        close(num(out(p, 'ds-v120')), want.end, 0.051, `10 end voltage, ${what}`);
    };
    agrees(low, 'defaults');
    close(num(out(p, 'ds-cap')), caps(3000, 0.9), 0.51, '10 capacitors');
    // The default has to show a feeder that fails, and that capacitors rescue.
    assert(low.end < 114 && low.pct > 5 && fixed.end > 114 && fixed.pct < 5, '10: the default case no longer teaches the fix');
    assert.match(out(p, 'ds-note'), /below ANSI C84\.1 Range A/);
    assert.match(out(p, 'ds-note'), new RegExp(`${low.share.toFixed(0)}% of the drop is I·X`));
    figures(p, /drops ([\d.]+)% and ends at ([\d.]+) V.*?takes (\d+) kVAr.*?falls to ([\d.]+)% and the end voltage rises to ([\d.]+) V/,
        low.pct, low.end, caps(3000, 0.9), fixed.pct, fixed.end);
    set(p, 'ds-pf', 0.95); agrees(fixed, 'corrected');
    set(p, 'ds-pf', 1); agrees(feeder(def[0], def[1], 1, def[3]), 'unity power factor');
    assert.doesNotMatch(out(p, 'ds-note'), /VArs help more/, '10: at unity power factor capacitors are no help');
    // Sweep the controls: a real answer or a plain statement that there is none, never a negative voltage.
    const classes = [.../<select id="ds-v">([\s\S]*?)<\/select>/.exec(p.html)[1].matchAll(/value="([\d.]+)"/g)].map(m => Number(m[1]));
    assert(classes.length >= 3, '10: primary voltages'); let stuck = 0, solved = 0;
    for (const kv of classes) for (const mw of [0.5, 3, 8, 15]) for (const pf of [0.7, 0.9, 1]) for (const miles of [0.5, 7, 25]) {
        set(p, 'ds-v', kv); set(p, 'ds-p', mw); set(p, 'ds-pf', pf); set(p, 'ds-len', miles);
        const want = feeder(kv, mw, pf, miles), where = `${kv} kV, ${mw} MW, pf ${pf}, ${miles} mi`;
        if (!want.fed) { stuck++; checked++; assert.match(out(p, 'ds-note'), /cannot deliver this load/, where); assert.strictEqual(out(p, 'ds-v120'), 'no solution', where); }
        else if (want.end > 75) { solved++; agrees(want, where); }
        else { solved++; checked++; assert(num(out(p, 'ds-v120')) > 0, where); }
    }
    assert(stuck > 10 && solved > 40, `10: sweep saw ${stuck} without and ${solved} with a solution`);
    set(p, 'ds-v', def[0]); set(p, 'ds-len', def[3]);
    // Large values must not collapse to "2k".
    set(p, 'ds-pf', 0.8); set(p, 'ds-p', 4);
    assert.strictEqual(out(p, 'ds-cap'), '1,685 kVAr');
    figures(p, /= ([\d,]+) kVAr ?, so a standard/, caps(4000, 0.8));
    // Conductor: the table value, and the phase spacing the reactance implies.
    figures(p, /([\d.]+) Ω\/mi at a 50 °C/, 5.28 * (0.0219 + 0.0262) / 2);
    const perMile = 2 * Math.PI * 60 * 2e-7 * 1609.344;
    figures(p, /phases about (\d+) ft apart/, 0.0372 * Math.exp(X / perMile));

    const customers = [[50000, 120], [10000, 360], [200000, 30]], served = 500000;
    const hit = customers.reduce((a, [n]) => a + n, 0), minutes = customers.reduce((a, [n, t]) => a + n * t, 0);
    figures(p, /SAIFI = ([\d.]+) ?\./, hit / served);
    figures(p, /SAIDI = ([\d.]+) min/, minutes / served);
    figures(p, /CAIDI = 31\.2\/0\.52 = (\d+) min/, minutes / hit);
    assert(customers.every(([, t]) => t > 5), '10: the examples must be sustained interruptions');
    const ratio = 12.47 / 4.16;
    figures(p, /\(12\.47\/4\.16\)² = ([\d.]+)/, ratio ** 2);
    assert(Math.round(ratio) === 3 && Math.round(ratio ** 2) === 9, '10: one third and one ninth');
    says(p, /volts dropped fall only to one third/, /108-126 V/, /104-127 V/, /longer than (five|5) minutes/, /up to 45%/, /up to 51%/,
        /Everyone beyond the recloser/, /from the source to the bank/, /over 90 percent/);
    gone(p, /0\.259/, /0\.734/, /16 ft/, /110(&ndash;|-)125 V/, /106(&ndash;|-)127 V/, /SAIFI barely moves/, /rather than a SAIFI/, /drifted toward/, /raising voltage upstream/,
        /one ninth the voltage/, /1,684/, /vegetation management first/, /converted almost everywhere/, /almost all outages/, /Every distribution voltage/);
    links(p, 'https://www.energy.gov/sites/prod/files/2016/10/f33/Fault_Location_Impact_Duration_Dec_2014.pdf',
        'https://www.pacificpower.net/content/dam/pcorp/documents/en/pp-rmp/power-quality-standards/1C_2_1_PF.pdf',
        'https://www.osti.gov/servlets/purl/1844061');

    // ----- the drawings
    explained(p, { LTC: /load tap changer \(LTC\)/, SAIFI: /SAIFI \(system average interruption frequency index\)/, SAIDI: /SAIDI \(system average interruption duration index\)/, CAIDI: /CAIDI \(customer average interruption duration index\)/ });
    assert(reading(p).some(s => /a momentary interruption, which another index counts/.test(s)), '10: momentary interruptions are counted apart'); checked++;
    says(p, /480Y\/277 means 480 V between phases and 277 V from a phase to neutral/, /tree branch touches/, /no crew visit/, /its ratio can be changed while it carries load/, /statistical threshold/); gone(p, /[>'"]A branch /, /'branch on the line'/, /truck roll/, /SCADA/);
    gone(p, /class="eq">[SC]AI[FD]I \(/);       // an equation box does not wrap, so a long name there would push the formula off a phone
    named(p, 'ri-year', 1, 'outage minutes per day'); named(p, 'ds-profile', undefined, 'volts, 120 V base'); [0, 1, 2].forEach(i => { named(p, 'fs-save', i, 'on'); named(p, 'fs-blow', i, 'on'); }); [0, 1].forEach(i => named(p, 'tp-pics', i, 'customers'));
    [0, 1].forEach(i => same(said(picture(p, 'tp-pics', i)).filter(s => /^(fault|transformer)$/.test(s)), [], `10 topology picture ${i}: no names for symbols everyone knows`));
    [0, 1, 2, 3].forEach(i => {       // each feeder's name has the colour of its band, or no colour while it feeds nobody, and the two switches are named with their state
        const svg = picture(p, 'tp-loop', i), ink = n => (new RegExp(`fill="([^"]+)"[^>]*>feeder ${n}<`).exec(svg) || [])[1];
        [1, 2].forEach(n => { const band = marks(svg, 'feed ' + n); checked++; assert(band.length ? ink(n) === band[0].stroke : ink(n) && ink(n) !== marks(svg, 'feed 2')[0].stroke && ink(n) !== marks(picture(p, 'tp-loop', 0), 'feed 1')[0].stroke, `10 loop, move ${i + 1}: colour of the name of feeder ${n}`); });
        const shut = strokes(svg).some(l => l.y1 === 50 && l.y2 === 50 && l.x1 === 148 && l.x2 === 172); named(p, 'tp-loop', i, `switches: ${shut ? 'closed' : 'open'}`);
    });
    const customer = svg => Object.fromEntries(said(svg).map(s => /^([A-E]) ?: (on|LOST)$/.exec(s)).filter(Boolean).map(m => [m[1], m[2] === 'on']));
    const openAt = svg => marks(svg, 'open').map(m => [m.x + m.width / 2, m.y + m.height / 2]);
    same(customer(picture(p, 'tp-pics', 0)), { A: true, B: false, C: false }, '10 radial: only what is above the fault stays on');
    same(customer(picture(p, 'tp-pics', 1)), { A: true, B: true }, '10 network: everyone stays on');
    same(openAt(picture(p, 'tp-pics', 1)), [[180, 60], [180, 210]], '10 network: the faulted primary is open at both ends');
    /* The loop: read which breakers and switches are closed off the drawing, then
       see who still reaches a substation without touching a fault. */
    [1, 2, 3, 4].forEach(n => {
        const svg = picture(p, 'tp-loop', n - 1), open = openAt(svg).map(String), fault = marks(svg, 'fault').length;
        const closed = (x, y, up) => strokes(svg).some(l => up ? Math.abs(l.x1 - x) < 0.1 && Math.abs(l.x2 - x) < 0.1 && Math.abs(Math.abs(l.y1 - l.y2) - 24) < 0.1 && Math.abs((l.y1 + l.y2) / 2 - y) < 0.1 : l.y1 === y && l.y2 === y && l.x1 === x - 12 && l.x2 === x + 12);
        const ways = [['S1', 'A', !open.includes('65,50')], ['A', 'B', closed(160, 50)], ['B', 'C', closed(250, 50)], ['C', 'D', closed(310, 130, true)], ['D', 'E', true], ['D', 'S2', !open.includes('65,190')]].filter(w => w[2]);
        const reach = from => { const seen = new Set([from]); for (let i = 0; i < 9; i++) ways.forEach(([a, b]) => { if (seen.has(a) || seen.has(b)) { seen.add(a); seen.add(b); } }); return seen; };
        const want = Object.fromEntries(['A', 'B', 'C', 'D', 'E'].map(c => { const r = reach(c); return [c, (r.has('S1') || r.has('S2')) && !(fault && r.has('B'))]; }));
        same(customer(svg), want, `10 loop, move ${n}`);
        same(fault, n === 1 ? 0 : 1, `10 loop, move ${n}: fault`);
    });
    same(customer(picture(p, 'tp-loop', 3)), { A: true, B: false, C: true, D: true, E: true }, '10 loop: only the faulted section waits');

    // ANSI ranges: the bars against the table under them.
    const ranges = picture(p, 'vr-bands', 1), V = scale(ranges, 'x');
    for (const range of ['A', 'B']) {
        const t = new RegExp(`<td>Range ${range}[^<]*</td><td>(\\d+)&ndash;(\\d+) V</td><td>(\\d+)&ndash;(\\d+) V`).exec(p.html);
        assert(t, `10: no table row for Range ${range}`);
        [['service', t[1], t[2]], ['utilization', t[3], t[4]]].forEach(([where, lo, hi]) => { const m = mark(ranges, `Range ${range} ${where}`); close(V(m.x), +lo, 0.1, `10 Range ${range} ${where}, low`); close(V(m.x + m.width), +hi, 0.1, `10 Range ${range} ${where}, high`); });
    }
    // Tap changer: a dip shorter than the delay is left alone, a longer one gets one tap of 0.625%.
    const ltc = picture(p, 'vr-tools', 0), trace = curve(ltc, 'volts'), outside = [];
    trace.forEach(([t, v], i) => { if (v < 118.5 && i && trace[i - 1][1] >= 118.5) outside.push([t]); else if (v >= 118.5 && outside.length && outside[outside.length - 1].length === 1) outside[outside.length - 1].push(trace[i - 1][0]); });
    same(outside.length, 2, '10 LTC: two low spells'); assert(outside[0][1] - outside[0][0] < 60, '10: the dip must be shorter than the delay');
    close(outside[1][1] - outside[1][0], 60, 0.1, '10 LTC delay'); close(trace[trace.length - 1][1] / trace[trace.length - 2 - 1][1], 1.00625, 1e-4, '10 LTC one tap'); assert(trace[trace.length - 1][1] > 118.5, '10: the tap must bring it back into the band');
    const stairs = curve(picture(p, 'vr-tools', 1), 'stairs'), levels = [...new Set(stairs.map(q => q[1].toFixed(2)))].map(Number);
    same(levels.length, 33, '10 regulator: 32 steps'); close(levels[0], -10, 0.02, '10 regulator, bottom'); close(levels[32], 10, 0.02, '10 regulator, top'); levels.slice(1).forEach((v, i) => close(v - levels[i], 0.625, 0.02, '10 regulator step'));
    // Capacitor: reactive current times the reactance between the source and the bank.
    follows(curve(picture(p, 'vr-tools', 2), 'gain'), m => 120 * (1200e3 / (root3 * 12470)) * X * Math.min(m, 4) / (12470 / root3), () => 0.01, '10 capacitor gain');
    const ldc = picture(p, 'vr-tools', 3);
    for (const load of ['heavy', 'light']) { const c = curve(ldc, load), i = c.findIndex(q => Math.abs(q[0] - 4) < 0.01); assert(i > 0 && c[0][1] > 120, `10 LDC ${load}`); close(c[i][1], 120, 0.02, `10 LDC, ${load} load at the point`); }

    const whole = picture(p, 'dist-diagram'), parts = key => (whole.match(new RegExp(`cm-${key}"`, 'g')) || []).length;
    same([parts('breaker'), parts('xfmr_2w'), parts('capacitor'), parts('fuse'), parts('switch_spst'), marks(whole, 'ltc').length, marks(whole, 'regulator').length], [2, 3, 1, 1, 1, 1, 1], '10 feeder one-line: every part its caption names');

    // Fuse saving and blowing: who is off, and in which order the devices act.
    const last = id => picture(p, id, 2), spell = (svg, name) => marks(svg, name + ' off').map(m => [m.x1, m.x2]);
    same(spell(last('fs-save'), 'rest'), spell(last('fs-save'), 'lateral'), '10 fuse saving: everyone shares one blink');
    same([spell(last('fs-save'), 'rest').length, spell(last('fs-blow'), 'rest').length, spell(last('fs-blow'), 'lateral').length], [1, 0, 1], '10 outages in each scheme');
    const end = svg => Math.max(...marks(svg, 'rest on').map(m => m.x + m.width));
    assert(spell(last('fs-blow'), 'lateral')[0][1] > end(last('fs-blow')) - 5, '10: the lateral is still off at the end'); assert(spell(last('fs-save'), 'lateral')[0][1] < end(last('fs-save')) - 100, '10: the blink is short');
    assert(spell(last('fs-save'), 'rest')[0][0] < spell(last('fs-blow'), 'lateral')[0][0], '10: the fast trip comes before the fuse melts'); checked += 3;
    same([0, 1, 2].map(i => [marks(picture(p, 'fs-save', i), 'open').length, marks(picture(p, 'fs-save', i), 'melted').length, marks(picture(p, 'fs-blow', i), 'open').length, marks(picture(p, 'fs-blow', i), 'melted').length]), [[0, 0, 0, 0], [1, 0, 0, 1], [0, 0, 0, 1]], '10 what opens in each step');

    // Indices: measure the blocks, and work the three numbers out from what was measured.
    const year = picture(p, 'ri-map', 0), T = scale(year, 'x'), C = scale(year, 'y');
    const block = (svg, name) => { const m = mark(svg, name); return [C(m.y) - C(m.y + m.height), T(m.x + m.width) - T(m.x)]; };
    const seen = [1, 2, 3].map(i => block(year, 'outage ' + i));
    [[200, 120], [50, 240], [400, 1]].forEach(([c, t], i) => { close(seen[i][0], c, 0.5, '10 outage height'); close(seen[i][1], t, 0.1, '10 outage length'); });
    const long = seen.filter(b => b[1] > 5), off = long.reduce((s, b) => s + b[0], 0), lost = long.reduce((s, b) => s + b[0] * b[1], 0);
    const spread = block(picture(p, 'ri-map', 2), 'saidi'), own = block(picture(p, 'ri-map', 3), 'caidi');
    close(spread[0], 1000, 1, '10 SAIDI is spread over everyone'); close(spread[1], lost / 1000, 0.2, '10 SAIDI'); close(own[0], off, 1, '10 CAIDI is spread over those hit'); close(own[1], lost / off, 0.5, '10 CAIDI');
    figures(p, /250 customer interruptions over 1,000 customers = ([\d.]+)/, 250 / 1000); figures(p, /36,000 customer-minutes \/ 1,000 = (\d+) minutes/, 36000 / 1000); figures(p, /36 \/ 0\.25 = (\d+) minutes/, 36 / 0.25);

    const typical = picture(p, 'ri-year', 0), share = (name, v) => { const s = mark(typical, name + ' scale'); return (v - s.x) / s.width; };
    for (const [name, lo, hi, top] of [['SAIDI', 100, 150, 200], ['SAIFI', 1, 1.3, 2]]) { const m = mark(typical, name); close(share(name, m.x), lo / top, 0.001, `10 ${name}, low`); close(share(name, m.x + m.width), hi / top, 0.001, `10 ${name}, high`); }
    const limit = mark(picture(p, 'ri-year', 1), 'threshold').y1; same(marks(picture(p, 'ri-year', 1), 'day').filter(d => d.y < limit).length, 1, '10: one day above the threshold');
    says(p, /Interactive: feeder voltage drop /); gone(p, /voltage drop and reliability/, /Best results/);
    checked++; assert(picture(p, 'fl-pics', 2).includes('Results with FLISR'), '10 FLISR: description of the results');
    const flisr = picture(p, 'fl-pics', 1), min = scale(flisr, 'x'); assert(min(mark(flisr, 'healthy').x2) < 5 && min(mark(flisr, 'faulted').x2) > 5, '10: the healthy sections are back before five minutes'); checked++;
    const worth = picture(p, 'fl-pics', 2); for (const [name, cut] of [['customers', 45], ['minutes', 51]]) close(mark(worth, name + ' with').height / mark(worth, name + ' without').height, 1 - cut / 100, 0.001, `10 FLISR, ${name}`);

    // The live profile: both curves against the feeder worked out above, across the controls.
    let unfed = 0, drawn = 0;
    for (const kv of classes) for (const mw of [0.1, 3, 8, 15]) for (const pf of [0.7, 0.9, 0.97]) for (const miles of [0.5, 7, 25]) {
        set(p, 'ds-v', kv); set(p, 'ds-p', mw); set(p, 'ds-pf', pf); set(p, 'ds-len', miles);
        const svg = picture(p, 'ds-profile'), want = feeder(kv, mw, pf, miles), fixed = feeder(kv, mw, 0.95, miles), where = `10 profile, ${kv} kV, ${mw} MW, pf ${pf}, ${miles} mi`;
        same(faults(svg), [], where + ': labels');
        same([marks(svg, 'profile').length, marks(svg, 'collapse').length, marks(svg, 'corrected').length], want.fed ? [1, 0, pf < 0.95 ? 1 : 0] : [0, 1, 0], where);
        const Y = scale(svg, 'y'), band = mark(svg, 'range a');
        close(Y(band.y), 126, 0.1, where + ', band top'); close(Y(band.y + band.height), 114, 0.1, where + ', band bottom');
        if (!want.fed) { unfed++; continue; }
        if (want.end < 75) continue;                              // near the limit the two methods settle too slowly to compare
        drawn++;
        follows(curve(svg, 'profile'), want.at, () => 0.12, where);
        if (pf < 0.95 && fixed.end > 75) follows(curve(svg, 'corrected'), fixed.at, () => 0.12, where + ', corrected');
        assert(said(svg).includes(`${num(out(p, 'ds-v120')).toFixed(1)} V`), where + ': end label'); checked++;
    }
    assert(unfed > 10 && drawn > 40, `10: profile sweep drew ${drawn} and refused ${unfed}`);
}

console.log(`PASS - ${checked} figures, statements and links in lessons 27-07 to 27-10 check out.`);
