'use strict';
// Lessons 32-29 to 32-34: Verilog, state machines, testbenches, interrupts, DMA and an RTOS.
// 1. Every setting of the twelve labs against formulas written here, not copied from the lessons.
// 2. The charts keep one scale and one starting trace at every setting, and each dot stands at its value.
// 3. No listing is wider than a phone shows without scrolling.
// Three planted mistakes have to be refused.
const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
const { createLessonContext, extractScripts } = require('./validate-schematics');

const bits = a => a.toString(2).padStart(6, '0');
const expected = {
    // Wrong clock edges with blocking assignments, then q3 at each of the eight edges.
    '29': (a, b) => { const input = bits(a) + '00', delayed = '00' + bits(a), q = b ? delayed : input; return [[...q].filter((v, i) => v !== delayed[i]).length, ...Array.from(q, Number)]; },
    '29-w': (a, b) => [a + b, (a + b) % 16, +(a + b >= 16)],
    '30': (a, b) => { const s = bits(a), hit = Array.from(s, (_, i) => +(i >= 2 && s.substring(i - 2, i + 1) === '101')); return [hit.reduce((p, q) => p + q, 0), +(!b && s.startsWith('10')), ...hit]; },
    // Flip-flops, unused codes and the tables for one full decode, built up one table at a time.
    '30-enc': (a, b) => { let m = 1; while (2 ** m < a) m++; let inputs = m, tables = 0; while (inputs > 1) { tables++; inputs -= b - 1; } return [m, a, 2 ** m - a, 2 ** a - a, tables]; },
    '31': (a, b) => [+(a >= 0.5 && a <= 9), +(b > 1.5)],
    '31-cov': (a, b) => { let left = 1, need = 0; while (left > 0.05) { left -= left / b; need++; } let miss = 100; for (let i = 0; i < a; i++) miss -= miss / b; return [miss, 100 - miss, need]; },
    '32': (a, b) => [a + (b === 3 ? 16 : 0), +(b >= 2)],
    '32-isr': (a, b) => [b + 24, (b + 24) * a / 800],
    '33': (a, b) => [a * 0.075, a / (10 * b), 0.75 * b],
    '33-pp': (a, b) => [4 * a, 1 + a * b / 80, +(80 + a * b > 320 * a)],
    '34': (a, b) => { const block = b ? 0 : a; return [2 + block, 5 + block, block]; },
    '34-stk': (a, b) => [4 * a, 348 + 136 * b, 4 * a - 348 - 136 * b]
};
// Charts with axes: which number each dot shows, and whether a dashed starting trace belongs to the chart.
const charts = {
    '30-enc': { x: a => a, dots: v => [v[1], v[0]] },
    '31-cov': { x: a => a, dots: v => [v[0]] },
    '32-isr': { x: a => a, dots: v => [Math.min(60, v[1])], start: true },
    '33': { x: a => a, dots: v => [v[0], v[1]], start: true }
};
const attribute = (tag, name) => Number(new RegExp(' ' + name + '="([^"]+)"').exec(tag)[1]);
// The numbers along both axes. Their places give the scale.
function scale(svg) {
    const ticks = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="(middle|end)" font-size="16"[^>]*>([\d.]+)</g)];
    const side = ticks.filter(t => t[3] === 'end').map(t => [Number(t[4]), Number(t[2]) - 5]), foot = ticks.filter(t => t[3] === 'middle').map(t => [Number(t[4]), Number(t[1])]);
    assert(side.length > 1 && foot.length > 1, 'no numbers on the axes');
    const line = p => { const [a, b] = [p[0], p[p.length - 1]], slope = (b[1] - a[1]) / (b[0] - a[0]); for (const [v, at] of p) assert(Math.abs(a[1] + slope * (v - a[0]) - at) < 1e-6, 'uneven axis'); return v => a[1] + slope * (v - a[0]); };
    return { x: line(foot), y: line(side), text: JSON.stringify([side, foot]) };
}

function check(n, html) {
    const { context, document } = createLessonContext(html), fields = {}, labs = [];
    let settings = 0, numbers = 0;
    for (const [, id, min, max, step, start] of html.matchAll(/<input type="range" id="([^"]+)" min="([^"]+)" max="([^"]+)" step="([^"]+)" value="([^"]+)"/g)) {
        fields[id] = Array.from({ length: 1 + (max - min) / step }, (_, j) => Number(min) + j * step);
        const el = document.getElementById(id);
        el.value = el.defaultValue = start;
    }
    const mount = context.EngineeringLab;
    context.EngineeringLab = (id, model, title) => { labs.push([id, model]); mount(id, model, title); };
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    assert.equal(labs.length, 2, '32-' + n + ': two labs');
    for (const [id, model] of labs) {
        const key = id.replace('study-32-', ''), right = expected[key], chart = charts[key];
        assert(right, id + ' has no check here');
        let seen, trace;
        for (const a of fields[id + '-a']) for (const b of fields[id + '-b']) {
            const at = id + ' at ' + a + ' and ' + b + ': ', [svg, message, values] = model(a, b, context.StudyPlot), wanted = right(a, b);
            assert(svg && message && !/NaN|Infinity|undefined/.test(svg + message), at + 'broken output');
            assert.equal(values.length, wanted.length, at + 'count of numbers');
            wanted.forEach((v, i) => { assert(Math.abs(values[i] - v) < 1e-7, at + 'number ' + i + ' is ' + values[i] + ', not ' + v); numbers++; });
            settings++;
            if (!chart) continue;
            const s = scale(svg), dots = [...svg.matchAll(/<circle[^>]*>/g)].filter(c => /r="4\.5"/.test(c[0]));
            assert.equal(s.text, seen || (seen = s.text), at + 'the scale moved');
            chart.dots(wanted).forEach((v, i) => assert(Math.abs(attribute(dots[i][0], 'cy') - s.y(v)) < 1e-6 && Math.abs(attribute(dots[i][0], 'cx') - s.x(chart.x(a))) < 1e-6, at + 'dot ' + i + ' is not at ' + v));
            if (chart.start) {
                const dashed = /<polyline[^>]*stroke-dasharray[^>]*points="([^"]+)"/.exec(svg);
                assert(dashed, at + 'no starting trace');
                assert.equal(dashed[1], trace || (trace = dashed[1]), at + 'the starting trace moved');
            }
        }
    }
    return { settings, numbers, document };
}

const lesson = n => fs.readFileSync('lessons/module-32/lesson-' + n + '.html', 'utf8').replace(/\r/g, '');
let settings = 0, numbers = 0;
for (let n = 29; n <= 34; n++) { const done = check(n, lesson(n)); settings += done.settings; numbers += done.numbers; }

// The enlarged chart in 32-33 has its own fixed scale, from 0 to 3.2%.
{
    const { document } = check(33, lesson(33)), rate = document.getElementById('study-32-33-a'), half = document.getElementById('study-32-33-b'), view = document.getElementById('dma-detail-view');
    let seen, trace;
    for (const a of [10, 200, 500]) for (const b of [16, 64, 256]) {
        rate.value = a; half.value = b;
        for (const el of [rate, half]) el.dispatchEvent({ type: 'input', target: el });
        const s = scale(view.innerHTML), dot = /<circle[^>]*>/.exec(view.innerHTML)[0], dashed = /<polyline[^>]*stroke-dasharray[^>]*points="([^"]+)"/.exec(view.innerHTML)[1];
        assert(Math.abs(attribute(dot, 'cy') - s.y(a / (10 * b))) < 1e-6 && Math.abs(attribute(dot, 'cx') - s.x(a)) < 1e-6, 'enlarged chart at ' + a + ' and ' + b);
        assert.equal(s.text, seen || (seen = s.text), 'the enlarged scale moved');
        assert.equal(dashed, trace || (trace = dashed), 'the enlarged starting trace moved');
    }
}

// Listings: a phone shows 44 characters in one line.
let lines = 0;
for (let n = 29; n <= 34; n++) for (const [, code] of lesson(n).matchAll(/<pre class="code-block"><code>([\s\S]*?)<\/code>/g))
    for (const line of code.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').split('\n')) { assert(line.length <= 44, '32-' + n + ', ' + line.length + ' characters: ' + line); lines++; }

// Planted mistakes.
const broken = (n, from, to, why) => {
    const html = lesson(n);
    assert.equal(html.split(from).length, 2, 'planted mistake not placed: ' + from);
    assert.throws(() => check(n, html.replace(from, () => to)), why);
};
broken(32, 'const fcpu = 80e6, cyc = body + 24,', 'const fcpu = 80e6, cyc = body + 12,', /number 0 is/);
broken(32, 'const yMax = 60;', 'const yMax = pct > 30 ? 120 : 60;', /the scale moved|uneven axis/);
broken(33, '+ g.dot(X(fsK), Y(pDma), 4.5, g.green)', '+ g.dot(X(fsK), Y(2 * pDma), 4.5, g.green)', /dot 1 is not at/);

console.log('PASS - 12 labs at ' + settings.toLocaleString('en-US') + ' settings, ' + numbers.toLocaleString('en-US') + ' numbers, five charts with fixed scales, ' + lines + ' lines of code. 3 planted mistakes refused.');
