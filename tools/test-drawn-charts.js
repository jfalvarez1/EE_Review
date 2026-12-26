#!/usr/bin/env node
'use strict';
// Reads the charts of GridArt.profile and the sliders of GridArt.prediction back and calculates the ones named here again.
// The formulas below start from the parts and numbers in the text of the lesson. They are not copied from its script.
// The numbers are typed in here, so says() makes sure that the lesson still has the same ones.
// A chart that is not named here is not checked by this file. tools/test-chart-curves.js does the same for canvases.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
process.chdir(path.join(__dirname, '..'));
const { render } = require('./test-diagram-geometry.js');
let checked = 0;
const close = (got, want, slack, text) => { checked++; assert.ok(Math.abs(got - want) <= slack, `${text}: ${got} instead of ${want}, allowed ±${slack}`); };
const number = s => parseFloat(s.replace('−', '-'));

const words = svg => [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, a, text]) => ({ text, x: +/\bx="([-\d.]+)"/.exec(a)[1], y: +/\by="([-\d.]+)"/.exec(a)[1] }));
// The curves of a chart in the units of its axes. The scale comes from the first and the last number of each axis.
const chart = (page, id) => {
    const svg = page.document.getElementById(id).innerHTML, all = words(svg), plain = all.filter(w => /^−?[\d.]+$/.test(w.text));
    const row = plain.filter(w => w.y === 194), column = plain.filter(w => w.x === 39);
    assert.ok(row.length > 1 && column.length > 1, id + ' has no numbers on its axes');
    const scale = (ticks, at, drop) => { const a = ticks[0], b = ticks.at(-1); return px => number(a.text) + (px + drop - at(a)) / (at(b) - at(a)) * (number(b.text) - number(a.text)); };
    const X = scale(row, w => w.x, 0), Y = scale(column, w => w.y, 5);
    const names = all.filter(w => w.x === 64).map(w => w.text);
    const curves = [...svg.matchAll(/<path d="([^"]+)"[^>]*data-mark="trace-(\d)"/g)].map(([, d]) => [...d.matchAll(/[ML] ([-\d.]+) ([-\d.]+)/g)].map(m => [X(+m[1]), Y(+m[2])]));
    assert.equal(curves.length, names.length, id + ': a curve without a name');
    return Object.fromEntries(names.map((name, i) => [name, curves[i]]));
};
const compare = (page, id, want, slack) => {
    const got = chart(page, id);
    assert.deepEqual(Object.keys(got).sort(), Object.keys(want).sort(), id + ': names of the curves');
    for (const [name, f] of Object.entries(want)) { assert.ok(got[name].length > 100, id + ': ' + name); for (const [x, y] of got[name].filter((_, i) => i % 12 === 0)) close(y, f(x), slack, `${id}, ${name} at ${x.toFixed(2)}`); }
    return got;
};
// The slider at both ends and at three places between them: the printed answer and the height of the dot.
const slider = (page, id, f, slack) => {
    const input = page.document.getElementById(id + '-x'), tag = new RegExp('<input\\b[^>]*\\bid="' + id + '-x"[^>]*>').exec(page.html)[0];
    const [lo, hi, step] = ['min', 'max', 'step'].map(name => +new RegExp('\\b' + name + '="([-\\d.]+)"').exec(tag)[1]), top = Math.max(f(lo), f(hi));
    for (const share of [0, 0.2, 0.5, 0.8, 1]) {
        const x = lo + Math.round((hi - lo) * share / step) * step;
        input.value = String(x); input._listeners.get('input').forEach(fn => fn());
        close(number(page.document.getElementById(id + '-answer').textContent), f(x), slack, `${id} at ${x}`);
        const dot = /<circle\b[^>]*data-mark="answer"[^>]*>/.exec(page.document.getElementById(id + '-graph').innerHTML)[0];
        close((150 - +/\bcy="([\d.]+)"/.exec(dot)[1]) / 108 * top, f(x), 0.012 * top, `${id}, dot at ${x}`);
    }
};
const open = (m, l) => { const file = `lessons/module-${m}/lesson-${l}.html`; return { document: render(file).document, html: fs.readFileSync(file, 'utf8') }; };

const says = (page, ...words) => { const text = page.html.replace(/<script\b[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' '); for (const w of words) { checked++; assert.ok(text.includes(w), 'the lesson does not say: ' + w); } };

// 06-15. Two dead times in each period of 1/500 kHz, 10 A, and the drop of the part that conducts.
{
    const page = open('06', '15'), period = 1 / 500e3, loss = volts => ns => volts * 10 * (2 * ns * 1e-9 / period);
    says(page, 'A half bridge carries 10 A at 500 kHz. Each period has two dead times', 'Vth is 1.7 V');
    compare(page, 'gan-dead-time', { 'GaN, gate at −2 V': loss(1.7 + 2), 'GaN, gate at 0 V': loss(1.7), 'Silicon body diode': loss(0.9) }, 0.01);
}

// 09-10. The words are counted one step of 1 ns after the other.
{
    const page = open('09', '10'), fill = period => { const list = [0]; for (let ns = 0; ns < 12000; ns++) list.push(Math.max(0, list[ns] + (ns % (1000 * period) < 2000 ? 100e-3 : 0) - 60e-3)); return us => list[Math.round(1000 * us)]; };
    says(page, 'Say a burst lasts 2 µs and writes 100 words per µs. The reader takes 60 words per µs all the time.');
    compare(page, 'fifo-fill', { 'A burst every 4 µs': fill(4), 'A burst every 3 µs': fill(3) }, 0.8);
}

// 13-15. Four phases at 1 V. The current falls step by step, and its charge lifts 5 mF.
{
    const page = open('13', '15'), falling = nH => us => { const dt = us / 2000; let amps = 100; for (let i = 0; i < 2000 && dt; i++) amps -= 4 * dt * 1e-6 / (nH * 1e-9); return Math.max(0, amps); };
    says(page, 'Take four phases with 150 nH each that make 1.0 V from 12 V. The output has 5 mF', 'The load drops by 100 A');
    compare(page, 'release-current', { '150 nH per phase': falling(150), '75 nH per phase': falling(75) }, 0.6);
    slider(page, 'release-step', amps => { const time = amps * 150e-9 / 4; return 1000 * amps / 2 * time / 5e-3; }, 0.051);
}

// 21-07. The antenna sees the sky through the rain, and the rain itself at 275 K. The receiver adds 60 K.
{
    const page = open('21', '07');
    says(page, 'Say the sky gives 40 K and the receiver adds 60 K', 'recommends 275 K for the rain');
    slider(page, 'rain-loss', dB => { const passes = 10 ** (-dB / 10), before = 40 + 60, after = 40 * passes + 275 * (1 - passes) + 60; return -10 * Math.log10(passes * before / after); }, 0.051);
}

// 25-18. The voltage on 500 µF rises step by step to 400 V. Both resistors take up half of what the supply gives, 40 J.
{
    const page = open('25', '18'), watts = ohm => { const dt = 1e-5, list = []; let volts = 0; for (let i = 0; i <= 10000; i++) { const amps = (400 - volts) / ohm; list.push(amps * amps * ohm); volts += amps / 500e-6 * dt; } return ms => list[Math.round(ms / 1000 / dt)] / 1000; };
    says(page, 'a 400 V battery charges 500 µF through 50 Ω', 'With 100 Ω instead of 50 Ω the heat stays the same.');
    const got = compare(page, 'precharge-power', { '50 Ω': watts(50), '100 Ω': watts(100) }, 0.02);
    for (const [name, joule] of [['50 Ω', 40 * (1 - Math.exp(-8))], ['100 Ω', 40 * (1 - Math.exp(-4))]]) close(got[name].slice(1).reduce((s, [x, y], i) => s + (x - got[name][i][0]) * (y + got[name][i][1]) / 2, 0), joule, 0.3, 'heat in ' + name);
}

// 27-10. 1.8 MVAr on a 1 MVA base: the current of the bank times the reactance behind the bus.
{
    const page = open('27', '10');
    says(page, 'A bank of 1.8 MVAr closes on a bus with 150 MVA.');
    slider(page, 'cap-step', mva => { const reactance = 1 / mva, current = 1.8; return 100 * reactance * current; }, 0.0051);
}

console.log(`PASS - ${checked} points of drawn charts and sliders agree with a separate calculation.`);
