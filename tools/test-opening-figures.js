#!/usr/bin/env node
'use strict';

// Lesson 1-1 has to show the ideal op-amp before it talks about it, and the
// pictures have to be right. The circuits are captured as the page draws them
// and their nets are traced again here, so a wire that stops short or a source
// turned upside down fails, whatever the caption says.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const CM = require('../assets/component-models.js');
const ROOT = path.dirname(__dirname);
const html = fs.readFileSync(path.join(ROOT, 'lessons/module-01/lesson-01.html'), 'utf8');

// The picture comes first: no more than a short lead between the title and it.
const start = html.indexOf('</h2>'), host = html.indexOf('id="ia-opening"');
assert(host > start, 'the lesson has no opening picture');
const lead = html.slice(start, host).replace(/<[^>]*>?/g, ' ').split(/\s+/).filter(w => /\w/.test(w)).length;
assert(lead <= 45, `${lead} words stand between the title and the first picture`);

const { context, document } = createLessonContext(html);
new vm.Script(fs.readFileSync(path.join(ROOT, 'assets/component-models.js'), 'utf8')).runInContext(context);
const drawn = [], draw = context.ComponentModels.diagram;
context.ComponentModels.diagram = spec => { const svg = draw(spec); drawn.push({ spec, svg }); return svg; };
for (const tag of html.match(/<input\b[^>]*>/g) || []) {
    const id = /\bid="([^"]+)"/.exec(tag), v = /\bvalue="([^"]+)"/.exec(tag);
    if (id && v) document.getElementById(id[1]).value = v[1];
}
for (const s of extractScripts(html)) new vm.Script(s, { filename: 'lesson-01.html' }).runInContext(context);

/* Which pins are joined. Returns at('part name', 'pin') -> net number. */
function nets(spec) {
    const on = (p, a, b) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1e-6 &&
        p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
    const touches = (w, p) => w.slice(1).some((b, i) => on(p, w[i], b));
    const net = spec.wires.map((_, i) => i);
    for (let pass = 0; pass < net.length; pass++) spec.wires.forEach((a, i) => spec.wires.forEach((b, j) => {
        if (i !== j && (a.some(p => touches(b, p)) || b.some(p => touches(a, p)))) net[i] = net[j] = Math.min(net[i], net[j]);
    }));
    const pins = [];
    spec.parts.forEach(part => CM.get(part.key).pins.forEach(pin => {
        const q = CM.place(pin.x, pin.y, part), i = spec.wires.findIndex(w => touches(w, [q.x, q.y]));
        pins.push({ part: part.name || part.key, pin: pin.name, q, net: i < 0 ? null : net[i] });
    }));
    // Two pins drawn on the same spot are joined without a wire between them.
    pins.forEach((a, i) => { if (a.net === null && pins.some((b, j) => i !== j && b.q.x === a.q.x && b.q.y === a.q.y)) a.net = `${a.q.x},${a.q.y}`; });
    const at = (part, pin) => { const f = pins.filter(p => p.part === part && (!pin || p.pin === pin)); assert.strictEqual(f.length, 1, `${spec.title}: ${f.length} pins called ${part}.${pin || ''}`); assert.notStrictEqual(f[0].net, null, `${spec.title}: ${part}.${pin || ''} touches no wire`); return f[0].net; };
    const open = p => spec.wires.some((w, i) => [w[0], w[w.length - 1]].some(e => e[0] === p[0] && e[1] === p[1]));
    (spec.opens || []).forEach(p => assert(open(p), `${spec.title}: the open terminal at ${p} is not the end of a wire`));
    return { at, pins, on: n => pins.filter(p => p.net === n).map(p => p.part + '.' + p.pin).sort() };
}
const figure = title => { const f = drawn.filter(d => d.spec.title.includes(title)); assert.strictEqual(f.length, 1, `${f.length} figures called "${title}"`); return f[0]; };
const count = (spec, key) => spec.parts.filter(p => p.key === key).length;
const words = spec => spec.texts.map(t => t.text).join(' | ');

// The symbol: each terminal carries its own name.
{
    const { spec } = figure('op-amp symbol'), n = nets(spec);
    assert.strictEqual(n.at('opamp', 'in_neg'), n.at('v-'));
    assert.strictEqual(n.at('opamp', 'in_pos'), n.at('v+'));
    assert.strictEqual(n.at('opamp', 'out'), n.at('vout'));
    assert.strictEqual(n.at('opamp', 'vcc'), n.at('vcc', 'vcc'));
    assert.strictEqual(n.at('opamp', 'vee'), n.at('vee', 'vee'));
    assert.strictEqual(new Set(['v-', 'v+', 'vout'].map(p => n.at(p))).size, 3, 'two terminals of the symbol are joined');
    const say = (text, port) => { const t = spec.texts.find(x => x.text === text), p = spec.parts.find(x => x.name === port); assert(t && Math.abs(t.y - p.y) < 35 && Math.abs(t.x - p.x) < 35, `"${text}" is not beside its terminal`); };
    say('v−', 'v-'); say('v+', 'v+'); say('vout', 'vout');
}
// A perfect op-amp: nothing joins the inputs to anything, and nothing stands in the way of the output.
{
    const { spec } = figure('Inside a perfect op-amp'), n = nets(spec);
    assert.deepStrictEqual(n.on(n.at('v-')), ['v-.a'], 'something is connected to the inverting input');
    assert.deepStrictEqual(n.on(n.at('v+')), ['v+.a'], 'something is connected to the non-inverting input');
    assert.strictEqual((spec.opens || []).length, 2, 'both inputs must end open');
    assert.strictEqual(count(spec, 'resistor'), 0, 'an ideal op-amp has no impedance to draw');
    assert.strictEqual(n.at('vcvs', 'plus'), n.at('vout'), 'the source does not drive the output with the right sign');
    assert.strictEqual(n.at('vcvs', 'minus'), n.at('ground', 'gnd'));
    assert.match(words(spec), /A\(v\+ − v−\)/); assert.match(words(spec), /Zin = ∞/); assert.match(words(spec), /Zout = 0/);
}
// A real one: Zin joins the two inputs, Zout stands between the source and the pin.
{
    const { spec } = figure('Inside a real op-amp'), n = nets(spec), pair = p => [n.at(p, 'a'), n.at(p, 'b')].sort();
    assert.deepStrictEqual(pair('Zin'), [n.at('v-'), n.at('v+')].sort(), 'Zin is not between the inputs');
    assert.deepStrictEqual(pair('Zout'), [n.at('vcvs', 'plus'), n.at('vout')].sort(), 'Zout is not in series with the output');
    assert.notStrictEqual(n.at('v-'), n.at('v+'));
    assert.strictEqual(n.at('vcvs', 'minus'), n.at('ground', 'gnd'));
    assert.match(words(spec), /A\(v\+ − v−\)/);
}
// The four kinds. An ideal voltage input is open and an ideal current input is a
// short; an ideal voltage output is the bare source and so is an ideal current output.
for (const [title, input, output, gain, unit, zin, zout] of [
    ['Voltage amplifier', 'v', 'v', 'Av·vin', /V\/V/, '∞', '0'], ['Transconductance amplifier', 'v', 'i', 'Gm·vin', /A\/V/, '∞', '∞'],
    ['Transimpedance amplifier', 'i', 'v', 'Rm·iin', /V\/A/, '0', '0'], ['Current amplifier', 'i', 'i', 'Ai·iin', /A\/A/, '0', '∞']]) {
    const { spec } = figure(title), n = nets(spec), key = output === 'v' ? 'vcvs' : 'vccs', [top, bottom] = output === 'v' ? ['plus', 'minus'] : ['out', 'in'];
    assert.strictEqual(n.at('in+') === n.at('in-'), input === 'i', `${title}: the input is ${input === 'i' ? 'not a short' : 'shorted'}`);
    assert.strictEqual((spec.opens || []).length, input === 'v' ? 2 : 0, `${title}: open input ends`);
    assert.strictEqual(count(spec, 'resistor'), 0, title);
    assert.strictEqual(n.at(key, top), n.at('out+'), `${title}: source and output terminal`);
    assert.strictEqual(n.at(key, bottom), n.at('out-'), `${title}: source and return terminal`);
    assert.notStrictEqual(n.at('out+'), n.at('out-'), title);
    assert.strictEqual((spec.arrows || []).length, (input === 'i') + (output === 'i'), `${title}: one arrow for each current`);
    assert((spec.arrows || []).every(a => a.dir === 'E'), `${title}: current enters on the left and leaves on the right`);
    assert(words(spec).includes(gain), `${title} is not marked ${gain}`);
    const caption = new RegExp(`<strong>${title.replace(' amplifier', '')}[^<]*</strong>([\\s\\S]*?)</figcaption>`).exec(document.getElementById('ia-kinds').innerHTML);
    assert(caption, `${title} has no caption`);
    assert.match(caption[1], unit, `${title}: units`);
    assert(caption[1].includes(`Z<sub>in</sub> ${zin}`) && caption[1].includes(`Z<sub>out</sub> ${zout}`), `${title}: ideal impedances in the caption`);
}
// The worked example. The numbers are the TI datasheets' own (LM358B: SLOS068AB
// section 5.5, OPA1656: section 6.6, both at 25 C), and the answers are worked out
// again here. An op-amp's own input hardly loads a source in this circuit, because
// feedback makes both inputs move together; the added pull-down does the loading.
{
    const near = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: the page says ${got}, the sum gives ${want}`);
    const { spec } = figure('gain of 10 with a pull-down'), n = nets(spec), pair = p => [n.at(p, 'a'), n.at(p, 'b')].sort();
    const gnd = spec.parts.filter(p => p.key === 'ground').map(p => p.name), vin = n.at('opamp', 'in_pos'), fb = n.at('opamp', 'in_neg');
    assert.deepStrictEqual(pair('Rs'), [n.at('vsource', 'plus'), vin].sort(), 'Rs is not between the sensor and the input');
    assert.deepStrictEqual(pair('Rpd'), [vin, n.at('g-pd', 'gnd')].sort(), 'the pull-down is not from the input to ground');
    assert.deepStrictEqual(pair('Rf'), [fb, n.at('opamp', 'out')].sort(), 'Rf is not from the output to the inverting input');
    assert.deepStrictEqual(pair('Rg'), [fb, n.at('g-rg', 'gnd')].sort(), 'Rg is not from the inverting input to ground');
    assert.strictEqual(n.at('vout'), n.at('opamp', 'out'));
    assert.strictEqual(gnd.sort().join(), 'g-pd,g-rg,g-vs');
    const eq = figure('What the sensor is connected to'), m = nets(eq.spec);
    assert.deepStrictEqual([m.at('Rpd', 'a'), m.at('Ramp', 'a')].map(x => x === m.at('Rs', 'b')), [true, true], 'the two loads are not in parallel');

    const body = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&thinsp;/g, ' ').replace(/&Omega;/g, 'Ω').replace(/&micro;/g, 'µ').replace(/&times;/g, '×').replace(/\s+/g, ' ');
    const said = re => { const f = re.exec(body); assert(f, `the page no longer says ${re}`); return Number(f[1]); };
    const Rs = 100e3, Rpd = 1e6, vs = 0.1, G = 1 + 90 / 10, lm = { zid: 10e6, zic: 4e9, ib: 10e-9, aol: 140e3 }, opa = { ib: 10e-12 };
    const par = (a, b) => a * b / (a + b), own = par(lm.zid * (1 + lm.aol / G), lm.zic);
    near(said(/about ([\d.]+) GΩ in this circuit/), own / 1e9, 0.15, 'input impedance of the op-amp in the circuit, GΩ');
    near(said(/It would cost ([\d.]+)%/), 100 * Rs / (Rs + own), 0.0005, 'loss from the op-amp alone, %');
    near(said(/still reads ([\d.]+) V/), G * vs * Rpd / (Rs + Rpd), 0.0005, 'output with the pull-down, V');
    near(said(/OPA1656 reads ([\d.]+) V with 100 MΩ/), G * vs * 100e6 / (Rs + 100e6), 0.0005, 'output with a 100 MΩ pull-down, V');
    // Bias current leaves both inputs of the LM358B: through the source on one side, through Rf on the other.
    near(said(/LM358B's 10 nA adds about ([\d.]+) mV at the output/), (G * lm.ib * par(Rs, Rpd) - lm.ib * 90e3) * 1e3, 0.5, 'LM358B bias error at the output, mV');
    near(said(/lifts the input to about ([\d.]+) V/), lm.ib * par(100e6, own), 0.05, 'LM358B input, unplugged, 100 MΩ, V');
    near(said(/OPA1656's 10 pA makes ([\d.]+) mV/), opa.ib * 100e6 * 1e3, 0.01, 'OPA1656 input, unplugged, 100 MΩ, mV');
    assert(!/pulls the input to 0 V/.test(body), 'bias current keeps an unplugged input away from 0 V');
    // Problem set. 1.3: feedback supplies both impedances. 1.5: the gain. 1.6: R and C are in quadrature.
    const need = 47e3 / 2.5e-4;
    near(said(/presents about 4 GΩ, about ([\d.]+) times what is needed/), own / need, 1, '1.3: margin on the input impedance');
    near(said(/through 47 kΩ is ([\d.]+) mV/), lm.ib * 47e3 * 1e3, 0.005, '1.3: bias error, mV');
    assert(!/demands a FET-input part|bought with a part number/.test(body), '1.3: the input impedance does not need a FET');
    near(said(/built \\\((4\d+)\\\)/), 1e4 * 50 / 55 * (50 / 51) ** 3 / 2, 0.5, '1.5: overall gain');
    const f1 = Math.sqrt(1 / 0.99 ** 2 - 1) / (2 * Math.PI * 1e6 * 8e-12);
    near(said(/= ([\d.]+)\\,\\mathrm\{kHz\}/), f1 / 1e3, 0.05, '1.6: frequency for a 1% loss, kHz');
    near(said(/still (\d+) times \\\(R_s\\\)/), 1 / (2 * Math.PI * f1 * 8e-12) / 1e6, 0.5, '1.6: reactance over Rs');
    assert(!/199|Two hundred hertz/.test(body), '1.6: the old answer is back');
    assert.deepStrictEqual([...html.matchAll(/<h3>(\d)\. /g)].map(m => +m[1]), [1, 2, 3, 4, 5, 6], 'the sections are not numbered 1 to 6');
    near(said(/10 nA through 1 MΩ is ([\d.]+) mV/), lm.ib * 1e6 * 1e3, 0.01, 'LM358B bias through 1 MΩ, mV');
    assert(lm.ib * 1e6 > 3 * 3.0e-3, 'that error is not more than three times the 3 mV offset limit');
    const row = part => { const r = new RegExp(`<tr><td>${part}</td>([\\s\\S]*?)</tr>`).exec(html); assert(r, `no row for ${part}`); return [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => c[1].replace(/<sup>(\d+)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '').replace(/&Omega;/g, 'Ω').replace(/&times;/g, '×').replace(/&nbsp;/g, ' ')); };
    for (const [part, between, ground, bias] of [['LM358B', '10 MΩ', '4 GΩ', /^10 nA typ, 35 nA max/], ['TL072C', 'not given', '10^12 Ω', /^65 pA typ, 200 pA max/], ['OPA1656', '100 MΩ', '6×10^12 Ω', /^10 pA typ, 20 pA max/], ['LMP7721', 'not given', 'not given', /^3 fA typ, 20 fA max/]]) {
        const c = row(part);
        assert.strictEqual(c[1], between, `${part}: between the inputs`); assert.strictEqual(c[2], ground, `${part}: to ground`); assert.match(c[3], bias, `${part}: bias current`);
    }
    assert(!/the part number was the fix/i.test(body), 'the old explanation is back');
    // Three stages have four junctions, in both places that say so.
    near(said(/Three stages have four junctions[^=]*= ([\d.]+)\\%/), 100 * (10 / 11) ** 4, 0.5, 'four junctions at 9.1%, %');
    near(said(/Four junctions that each lose 9% deliver 0\.909 4 = ([\d.]+)%/), 100 * (10 / 11) ** 4, 0.5, 'four junctions in the checklist, %');
}
// Labels inside, apart, clear of wires and readable on a phone.
const pictures = drawn.filter(d => /op-amp|amplifier \(|pull-down|What the sensor/.test(d.spec.title));
assert.strictEqual(pictures.length, 10, `${pictures.length} pictures were measured`);
const wrong = pictures.flatMap(d => faults(d.svg).map(f => `${d.spec.title}: ${f}`));
assert.deepStrictEqual(wrong, []);
// On the page, schematic-normalize.js repaints ink that would be unreadable. A
// label on a pale box must turn dark, and one inside a faint tint must not. Symbols
// are drawn in groups that are moved into place, so the shape and the label each
// have their own coordinates: what counts is where they end up on the page.
{
    const page = { window: {}, getComputedStyle: () => ({ fill: '#e6edf3' }) };
    vm.createContext(page);
    new vm.Script(fs.readFileSync(path.join(ROOT, 'assets/schematic-normalize.js'), 'utf8')).runInContext(page);
    const moved = (x, y, k = 1) => ({ a: k, b: 0, c: 0, d: k, e: x, f: y });
    const el = (tagName, attrs, box, at) => ({ tagName, style: {}, getAttribute: k => k in attrs ? attrs[k] : null, setAttribute: (k, v) => { attrs[k] = v; }, getBBox: () => box, getScreenCTM: () => at });
    const inkOn = (shape, textAt = moved(0, 0), shapeAt = moved(0, 0), ink = '#e6edf3', hit) => {
        const t = el('text', { fill: ink }, { x: 40, y: 40, width: 20, height: 10 }, textAt), s = el('path', shape, { x: 0, y: 0, width: 100, height: 100 }, shapeAt);
        if (hit !== undefined) s.isPointInFill = () => hit;
        page.window.SchematicNormalizer.normalizeContrast({ querySelectorAll: q => q === '*' ? [s, t] : [s] });
        return t.style.fill || 'as drawn';
    };
    assert.strictEqual(inkOn({ fill: '#e6edf3' }), '#1b2430', 'a pale label on a pale box stays unreadable');
    assert.strictEqual(inkOn({ fill: '#6ee7ff', 'fill-opacity': '0.06' }), 'as drawn', 'a label inside a faint tint is painted dark');
    assert.strictEqual(inkOn({ fill: '#e74c3c', opacity: '0.2' }, moved(0, 0), moved(0, 0), '#e74c3c'), 'as drawn', 'a red label on a faint red tint is painted dark');
    assert.strictEqual(inkOn({ fill: '#e6edf3', opacity: '0.9' }), '#1b2430', 'a pale label on an almost solid pale box stays unreadable');
    assert.strictEqual(inkOn({ fill: '#e6edf3' }, moved(0, 0), moved(300, 0)), 'as drawn', 'a label is painted dark because of a shape somewhere else');
    assert.strictEqual(inkOn({ fill: '#e6edf3' }, moved(300, 0), moved(300, 0)), '#1b2430', 'a label moved together with its pale box stays unreadable');
    assert.strictEqual(inkOn({ fill: '#e6edf3' }, moved(230, 230), moved(200, 200, 0.5)), 'as drawn', 'the size a shape is drawn at is ignored');
    assert.strictEqual(inkOn({ fill: '#e6edf3' }, moved(-20, -20), moved(0, 0, 0.5)), '#1b2430', 'a label on a pale box drawn at half size stays unreadable');
    // On a mid-tone box both inks are tried and the one that reads better is used.
    const here = moved(0, 0);
    assert.strictEqual(inkOn({ fill: '#4a90d9' }, here, here, '#555555'), '#1b2430', 'a grey label on a mid-blue box is made pale, which reads worse');
    assert.strictEqual(inkOn({ fill: '#4a90d9' }, here, here, '#000000'), 'as drawn', 'a black label that reads well on a mid-blue box is repainted');
    assert.strictEqual(inkOn({ fill: '#a03030' }, here, here, '#333333'), '#c8d4e0', 'a dark label on a dark red box stays unreadable');
    assert.strictEqual(inkOn({ fill: '#e6edf3' }, here, here, '#e6edf3', false), 'as drawn', 'a label beside a curved shape is painted as if it were on it');
}
{   // A letter that belongs to a symbol is read, not turned: G in a generator, 51 in a relay.
    const times = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
    const matrix = text => [...(text || '').matchAll(/(translate|rotate|scale)\(([^)]*)\)/g)].reduce((m, [, kind, args]) => {
        const v = args.trim().split(/[ ,]+/).map(Number), r = v[0] * Math.PI / 180;
        return times(m, kind === 'translate' ? [1, 0, 0, 1, v[0], v[1] || 0] : kind === 'scale' ? [v[0], 0, 0, v.length > 1 ? v[1] : v[0], 0, 0] : [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]);
    }, [1, 0, 0, 1, 0, 0]);
    let turned = 0;
    for (const [key, letter] of [['generator', 'G'], ['motor', 'M'], ['relay_device', '51']]) for (const rotate of [0, 90, 180, 270]) for (const mirror of [false, true]) {
        const g = CM.draw(key, { x: 200, y: 100, rotate, mirror, device: letter }).markup, where = `${key} turned ${rotate}${mirror ? ', mirrored' : ''}`;
        const t = /<text x="([-\d.]+)" y="([-\d.]+)"([^>]*)>([^<]*)<\/text>/.exec(g);
        assert(t && t[4] === letter, where + ': no letter');
        const m = times(matrix(/transform="([^"]*)"/.exec(g)[1]), matrix((/transform="([^"]*)"/.exec(t[3]) || [])[1])), at = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
        [1, 0, 0, 1].forEach((v, i) => assert(Math.abs(m[i] - v) < 1e-6, where + ': the letter is not upright'));
        const [x, y] = at(+t[1], +t[2]);
        assert(Math.abs(x - 200) < 1 && Math.abs(y - 105) < 2, `${where}: the letter has left the middle of the symbol (${x}, ${y})`);
        turned++;
    }
    assert.strictEqual(turned, 24);
    // A meter says what it measures: A unless the drawing asks for another letter.
    for (const [letter, shown] of [[undefined, 'A'], ['V', 'V'], ['W', 'W']])
        assert.strictEqual(/<text[^>]*>([^<]*)<\/text>/.exec(CM.draw('meter', { x: 0, y: 0, letter }).markup)[1], shown, 'the meter shows the wrong letter');
}
console.log('PASS - Lesson 1-1 opens with the op-amp: 9 circuits traced; terminals, signs, impedances, labels and the loading example agree.');
