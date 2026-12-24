#!/usr/bin/env node
'use strict';

// Labels in the interactive labs stay readable: no line or curve runs through a label at any of 25 slider
// settings of each lab. Two things are allowed: a thin vertical grid line behind a label, and a line behind a
// filled box that carries the label. No label is cut by the top or the bottom edge of the drawing either.
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
process.chdir(path.dirname(__dirname));
const { createLessonContext, extractScripts } = require('./validate-schematics');

const attributes = s => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));

// The shapes in the order in which they are drawn.
function crossed(svg) {
    const shapes = [...svg.matchAll(/<(line|polyline|path|rect|text) ([^>]*?)\/?>([^<]*)/g)].map(([, tag, a, inside], at) => ({ tag, at, inside, ...attributes(a) }));
    const segments = [];
    for (const s of shapes) {
        const width = Number(s['stroke-width'] || 1);
        if (s.tag === 'line') segments.push({ at: s.at, width, from: [+s.x1, +s.y1], to: [+s.x2, +s.y2] });
        if (s.tag === 'polyline') {
            const p = s.points.trim().split(/\s+/).map(q => q.split(',').map(Number));
            p.slice(1).forEach((q, i) => segments.push({ at: s.at, width, from: p[i], to: q }));
        }
    }
    const boxes = shapes.filter(s => s.tag === 'rect' && s.fill && s.fill !== 'none');
    const found = [];
    for (const t of shapes.filter(s => s.tag === 'text' && s.inside.trim())) {
        const size = Number(t['font-size'] || 16), wide = t.inside.length * size * 0.5, x = +t.x, y = +t.y;
        const left = t['text-anchor'] === 'end' ? x - wide : t['text-anchor'] === 'middle' ? x - wide / 2 : x;
        const L = left + 1, R = left + wide - 1, T = y - size * 0.68;
        const hit = segments.find(s => {
            const [x1, y1] = s.from, [x2, y2] = s.to;
            if (s.width <= 1 && x1 === x2) return false;
            if (boxes.some(b => b.at > s.at && b.at < t.at && +b.x <= L && +b.x + +b.width >= R && +b.y <= T && +b.y + +b.height >= y)) return false;
            // A level line may not underline the label either. A slanted one only has to stay out of the letters.
            const B = y1 === y2 ? y + 1.5 : y - 1, steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
            for (let k = 0; k <= steps; k++) {
                const X = x1 + (x2 - x1) * k / steps, Y = y1 + (y2 - y1) * k / steps;
                if (X > L && X < R && Y > T && Y < B) return true;
            }
            return false;
        });
        if (hit) found.push(t.inside);
    }
    return found;
}

// Labels that reach past the top or the bottom edge. The tail of a g needs a fifth of the font size below the line.
function cut(svg, height = 204) {
    return [...svg.matchAll(/<text ([^>]*?)>([^<]*)/g)].map(([, a, inside]) => ({ inside, size: 16, ...attributes(a) }))
        .map(t => ({ ...t, size: Number(t['font-size'] || 16) }))
        .filter(t => t.inside.trim() && (+t.y - 0.7 * t.size < 0 || +t.y + (/[gjpqy(),µ]/.test(t.inside) ? 0.2 * t.size : 0) > height))
        .map(t => t.inside);
}

// The finder has to find: a strong line, a level grid line on the baseline and a curve. It has to leave the two allowed cases alone.
{
    const label = '<text x="100" y="60" text-anchor="middle" font-size="14" fill="#fff">5.01 V</text>';
    const line = (x1, y1, x2, y2, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width="${w}"/>`;
    assert.deepEqual(crossed(line(100, 0, 100, 200, 2.5) + label), ['5.01 V'], 'a strong line');
    assert.deepEqual(crossed(line(0, 60, 200, 60, 1) + label), ['5.01 V'], 'a level grid line');
    assert.deepEqual(crossed('<polyline fill="none" stroke="#fff" stroke-width="2.3" points="60,20 140,90"/>' + label), ['5.01 V'], 'a curve');
    assert.deepEqual(crossed(line(100, 0, 100, 200, 1) + label), [], 'a thin vertical grid line');
    assert.deepEqual(crossed(line(0, 55, 200, 55, 2) + '<rect x="70" y="40" width="60" height="30" fill="#123" stroke="#456" rx="2"/>' + label), [], 'a box in front of the line');
    assert.deepEqual(crossed(line(0, 64, 200, 64, 2) + label), [], 'a line below the label');
    const at = (y, words) => `<text x="100" y="${y}" text-anchor="middle" font-size="14" fill="#fff">${words}</text>`;
    assert.deepEqual(cut(at(204, 'target') + at(8, 'Up')), ['target', 'Up'], 'a label past the edge');
    assert.deepEqual(cut(at(200, 'target') + at(204, '30') + at(12, 'Up')), [], 'labels inside the edge');
}

let labs = 0, drawings = 0;
const bad = new Map(), edge = new Set();
for (const dir of fs.readdirSync('lessons').filter(d => /^module-\d+$/.test(d))) for (const f of fs.readdirSync('lessons/' + dir).filter(f => f.endsWith('.html'))) {
    const file = `lessons/${dir}/${f}`, html = fs.readFileSync(file, 'utf8'), calls = (html.match(/EngineeringLab\(/g) || []).length;
    if (!calls) continue;
    const { context } = createLessonContext(html), models = [];
    context.window.EngineeringLab = context.EngineeringLab = (id, model) => models.push([id, model]);
    for (const script of extractScripts(html)) vm.runInContext(typeof script === 'string' ? script : script.code || script.content, context, { filename: file });
    assert.equal(models.length, calls, file + ': every lab has to be read');
    for (const [id, model] of models) {
        labs++;
        const settings = part => {
            const tag = html.match(new RegExp('<input[^>]*id="' + id + '-' + part + '"[^>]*>')), a = tag && attributes(tag[0]);
            assert(a, file + ' has no slider ' + id + '-' + part);
            const min = +a.min, max = +a.max, step = +(a.step || 1), value = +a.value;
            const at = share => Math.min(max, Number((min + Math.round((max - min) * share / step) * step).toFixed(6)));
            const all = [...new Set([min, at(0.25), value, at(0.75), max])];
            assert(all.every(Number.isFinite), file + ' ' + id + '-' + part);
            return all;
        };
        for (const a of settings('a')) for (const b of settings('b')) {
            drawings++;
            const svg = model(a, b, context.window.StudyPlot)[0];
            for (const label of cut(svg)) edge.add(`${file} "${label}"`);
            for (const label of crossed(svg)) {
                const key = `${file} "${label}"`;
                if (!bad.has(key)) bad.set(key, `${a}, ${b}`);
            }
        }
    }
}
assert(labs >= 74, 'only ' + labs + ' labs were read');
assert.equal(bad.size, 0, bad.size + ' labels are crossed by a line:\n' + [...bad].map(([k, at]) => '  ' + k + ' at ' + at).join('\n'));
assert.equal(edge.size, 0, edge.size + ' labels are cut by the edge:\n  ' + [...edge].join('\n  '));
console.log(`PASS - ${labs} labs, ${drawings} drawings: no line or curve runs through a label, and the edge cuts none. Self-test: 5 faults refused, 6 allowed cases kept.`);
