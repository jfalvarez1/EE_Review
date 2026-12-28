'use strict';
// Module 34, lessons 34-1 to 34-8, worked out a second time. No expected value comes from assets/chip-lab.js.
// 1. The counter tick5: its rules, the netlist below, the netlist in chip-lab.js, both tables and all drawings agree.
//    The Verilog, SystemVerilog and VHDL text are read line by line and compared with the gates in all 16 input cases.
// 2. The flip-flop from nine NAND gates is taken from the two drawings and run over 500 random clocks, then
//    a circuit from six gates as well. The latch and its two free gates are run in the same way.
//    D then changes at nine moments around the clock edge. That gives the setup time, the hold time and the chart.
// 3. Every setting of the four labs: the sentence, the traces or the values, and the labels.
// 4. The tables, the pictures with values, the listings, the practice answers and the choices.
// 5. The text: no line break inside a sum, and lists of mistakes that do not open with the same word.
// 6. Lessons 34-6 to 34-8 in checkCells(). The gates are read from the wires of their drawings and run as switches.
//    Every layout is read back from the outlines in the picture: transistors, nets, W and L, and the cut below it.
//    Delays follow from the widths. The dots of the last chart are the values of the SKY130 files.
// Planted mistakes have to be refused.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const { netsOf, partsOf } = require('./drawn-circuit');

const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r/g, '');
const LAB = read('assets/chip-lab.js'), MODELS = read('assets/component-models.js'), [PAGES, CELLS] = [[1, 2, 3, 4, 5], [6, 7, 8]].map(list => list.map(n => read(`lessons/module-34/lesson-0${n}.html`)));
const decode = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const near = (a, b, why, eps = 1e-9) => assert(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${why}: ${a}, not ${b}`);

// ---------------------------------------------------------------- the second calculation
/* The rules of the specification: count 0 to 4, clear on reset and from every unused code, one pulse after state 4. */
const rules = (q, reset) => ({ next: reset ? 0 : [1, 2, 3, 4, 0, 0, 0, 0][q], req: +(!reset && q === 4) });
/* The netlist: name, type, inputs, output. */
const NETLIST = `U1 NOR2 reset q2 run; U2 INV run run_n; U3 NOR2 q0 run_n d0; U4 XNOR2 q1 q0 x10; U5 NOR2 run_n x10 d1; U6 NAND2 q1 q0 n10; U7 NOR2 run_n n10 d2;
U8 NOR2 q1 q0 z10; U9 NAND2 q2 z10 t4; U10 NOR2 reset t4 req_d; FF0 DFF d0 clk q0; FF1 DFF d1 clk q1; FF2 DFF d2 clk q2; FF3 DFF req_d clk req`.split(/;\s*/).map(s => s.split(' ')).map(w => ({ name: w[0], type: w[1], from: w.slice(2, -1), to: w.at(-1) }));
const LOGIC = { INV: ([a]) => !a, NAND2: ([a, b]) => !(a && b), NOR2: ([a, b]) => !a && !b, XNOR2: ([a, b]) => a === b, XOR2: ([a, b]) => a !== b };
/* Work out a net by walking back through the gates. */
function valueOf(net, known, list) {
    if (net in known) return known[net];
    const cell = list.find(c => c.to === net); assert(cell, 'nothing drives ' + net);
    return LOGIC[cell.type](cell.from.map(n => valueOf(n, known, list)));
}
const D_OF = { d0: 1, d1: 2, d2: 4 };
const change = (name, o) => NETLIST.map(c => c.name === name ? { ...c, ...o } : c);
/* The counter after the next clock edge, with reset at 0. */
const nextOf = (list, q) => Object.keys(D_OF).reduce((s, d) => s + (valueOf(d, { reset: false, q0: (q & 1) > 0, q1: (q & 2) > 0, q2: (q & 4) > 0 }, list) ? D_OF[d] : 0), 0);
function wrongRows(list) {
    const wrong = [];
    for (let row = 0; row < 16; row++) {
        const reset = row > 7, q = row & 7, known = { reset, q0: (q & 1) > 0, q1: (q & 2) > 0, q2: (q & 4) > 0 }, want = rules(q, reset);
        const next = Object.keys(D_OF).reduce((s, d) => s + (valueOf(d, known, list) ? D_OF[d] : 0), 0);
        if (next !== want.next || +valueOf('req_d', known, list) !== want.req) wrong.push(row);
    }
    return wrong;
}
const PIN = { DFF: ['d', 'clk', 'q'] };
function pinsByNet(list) {
    const map = {};
    for (const c of list) [...c.from, c.to].forEach((net, i, all) => (map[net] = map[net] || []).push(`${c.name}.${c.type === 'DFF' ? PIN.DFF[i] : i === all.length - 1 ? 'y' : 'ab'[i]}`));
    return map;
}
const NETS = pinsByNet(NETLIST), sorted = map => Object.fromEntries(Object.keys(map).sort().map(k => [k, [...map[k]].sort()]));
/* A run with unknown values. X is null. */
function fourState(held, edges) {
    const out = [[null, null]];
    for (let n = 1; n <= edges; n++) {
        const q = out[n - 1][0];
        out.push(n <= held ? [0, 0] : q === null ? [null, null] : [rules(q, false).next, rules(q, false).req]);
    }
    return out;
}
/* Gates with any number of inputs, all one gate delay slow. */
const NINE = { clkn: ['clk', 'clk'], s1: ['D', 'clkn'], r1: ['s1', 'clkn'], m: ['s1', 'mn'], mn: ['r1', 'm'], s2: ['m', 'clk'], r2: ['s2', 'clk'], Q: ['s2', 'Qn'], Qn: ['r2', 'Q'] };
const SIX = { a: ['e', 'b'], b: ['a', 'clk'], c: ['b', 'clk', 'e'], e: ['c', 'D'], Q: ['b', 'Qn'], Qn: ['c', 'Q'] };
const step = (gates, v) => Object.assign({}, v, Object.fromEntries(Object.entries(gates).map(([g, from]) => [g, from.every(n => v[n] === 1) ? 0 : 1])));
function settle(gates, v) {
    for (let i = 0; i < 40; i++) { const w = step(gates, v); if (Object.keys(gates).every(g => w[g] === v[g])) return w; v = w; }
    throw new Error('the gates do not settle');
}
/* D changes from 1 - d to d at gate delay t, and clk rises at 0. The runs start with Q at 0 and at 1.
   Gives the last gate delay at which Q or Qn moves, or null if they go on moving, and whether Q ends with the new D. */
function rest(gates, d, t) {
    const ends = [0, 1].map(old => {
        let v = settle(gates, { clk: 0, D: 1 - d, clkn: 1, s1: 1, r1: 1, m: 0, mn: 1, s2: 1, r2: 1, Q: old, Qn: 1 - old }), last = 0;
        assert.equal(v.Q, old, 'the start of the run');
        for (let k = -9; k <= 60; k++) { const w = k > -9 ? step(gates, v) : { ...v }; if (k > -9 && (w.Q !== v.Q || w.Qn !== v.Qn)) last = k; if (k === t) w.D = d; if (k === 0) w.clk = 1; v = w; }
        return { last, Q: v.Q };
    });
    const last = Math.max(...ends.map(e => e.last));
    return last > 50 ? { last: null } : { last, fresh: ends.every(e => e.Q === d), stale: ends.every(e => e.Q === 1 - d) };
}
let seed = 34;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647, bit = () => +(random() < 0.5);
/* Random data, also while the clock is high, against the rule "take D at the rising edge". */
function runClocks(gates, clocks, what) {
    let v = { clk: 0, D: 0 }, changes = 0; for (const g in gates) v[g] = 1;
    v.Q = 0; v = settle(gates, v);
    let q = null;
    for (let i = 0; i < clocks; i++) {
        for (const clk of [0, 1]) for (let k = 0; k < 3; k++) {
            const D = k ? bit() : v.D;                          // D stands still at both clock edges
            v = settle(gates, { ...v, clk, D });
            if (clk && !k) { if (q !== null && q !== D) changes++; q = D; }
            if (q !== null) assert.deepEqual([v.Q, v.Qn], [q, 1 - q], `${what}, clock ${i + 1}: Q is wrong`);
        }
        v = settle(gates, { ...v, clk: 0 });
        assert.equal(v.Q, q, `${what}, clock ${i + 1}: Q moved at the falling edge`);
    }
    assert(changes > clocks / 4, 'the random data hardly change');
}

// ---------------------------------------------------------------- the page
function open(lab, html) {
    const { context, document } = createLessonContext(html), tasks = {}, waves = [], pictures = [], circuits = [], labs = {};
    vm.runInContext(MODELS, context); vm.runInContext(lab, context);
    const { diagram } = context.ComponentModels, { svg } = context.GridArt, { wave } = context.ChipLab, mount = context.EngineeringLab;
    context.ComponentModels.diagram = spec => { const s = diagram(spec); circuits.push({ spec, svg: s }); return s; };
    context.GridArt.svg = (w, h, title, ...more) => { const s = svg(w, h, title, ...more); pictures.push({ title, svg: s, texts: [...s.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(t => decode(t[1])) }); return s; };
    context.ChipLab.wave = (levels, o) => { waves.push(Array.from(levels)); return wave(levels, o); };
    context.EngineeringLab = (id, model, title) => { labs[id] = model; return mount(id, model, title); };
    context.keepTask = (id, o) => { tasks[id] = o; };
    vm.runInContext('ExerciseWidget = function (id, o) { keepTask(id, o); };', context);
    applyControlDefaults(html, document);
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    return { context, document, tasks, waves, pictures, circuits, labs, lab: context.ChipLab, wave, picture: start => { const all = pictures.filter(p => p.title.startsWith(start)); assert(all.length, 'no picture called ' + start); return all[0]; } };
}
const attribute = (tag, name) => (new RegExp('\\s' + name + '="([^"]*)"').exec(tag) || [])[1];
/* Every setting of a lab: calls back with both values, the sentence, the drawing and the traces. picks is the number of buttons that take the place of the second slider.
   A lab without traces says so, and then it must draw none. */
function sweep(page, html, id, each, { picks = 0, traces = true } = {}) {
    const range = p => { const tag = new RegExp(`<input type="range" id="${id}-${p}"[^>]*>`).exec(html)[0], [lo, hi, st] = ['min', 'max', 'step'].map(k => +attribute(tag, k)); return { start: +attribute(tag, 'value'), all: Array.from({ length: Math.round((hi - lo) / st) + 1 }, (_, i) => +(lo + i * st).toFixed(6)) }; };
    const A = range('a'), pressed = [...html.matchAll(new RegExp(`id="${id}-e\\d" aria-pressed="(\\w+)"`, 'g'))].map(m => m[1]);
    assert.equal(pressed.length, picks, id + ', number of buttons');
    const B = picks ? { start: pressed.indexOf('true') + 1, all: pressed.map((_, i) => i + 1) } : range('b'), el = p => page.document.getElementById(`${id}-${p}`);
    let n = 0;
    for (const a of A.all) for (const b of B.all) {
        el('a').value = String(a);
        if (!picks) el('b').value = String(b);
        else {
            (el('e' + b)._listeners.get('click') || []).forEach(f => f({ type: 'click', target: el('e' + b) }));
            assert.deepEqual(B.all.filter(k => el('e' + k).getAttribute('aria-pressed') === 'true'), [b], id + ', the button that is marked');
        }
        page.waves.length = 0;
        (el('a')._listeners.get('input') || []).forEach(f => f({ type: 'input', target: el('a') }));
        const svg = el('view').innerHTML, at = `${id} at ${a} and ${b}`;
        for (const s of svg.split(/(?=<svg)/)) assert.deepEqual(faults(s), [], at);        // a view may hold two drawings
        each(a, b, el('result').textContent, svg, page.waves.slice(), at);
        if (!traces) assert.equal(page.waves.length, 0, id + ' draws a trace');
        else if (a === A.start && b === B.start) assert(page.waves[0].length > 2, id + ' opens almost empty');
        if (a === A.start && b === B.start) assert.equal(decode(new RegExp(`id="${id}-result">([\\s\\S]*?)</p>`).exec(html)[1]).replace(/&nbsp;/g, '\u00a0'), el('result').textContent, at + ': the page starts with another sentence');
        n++;
    }
    return n;
}
/* The gates of a drawing: each NAND gate with the names of what drives its inputs. A port drives a net without a gate. */
function gatesOf(circuit) {
    const net = netsOf(circuit), parts = partsOf(circuit).map(p => ({ ...p, name: p.label.split(' ')[0] })), driver = new Map();
    for (const p of parts) if (p.key === 'nand_gate') { const n = net(p.terminals.y); assert(n !== null && !driver.has(n), p.name + ' drives a net twice'); driver.set(n, p.name); }
    for (const p of parts) if (p.key === 'port') { const n = net(Object.values(p.terminals)[0]); if (driver.has(n)) assert.equal(p.name, driver.get(n), 'an output port has the wrong name'); else driver.set(n, p.name); }
    return Object.fromEntries(parts.filter(p => p.key === 'nand_gate').map(p => [p.name, ['a', 'b'].map(k => { const n = net(p.terminals[k]); assert(driver.has(n), `${p.name}.${k} is open`); return driver.get(n); })]));
}
/* The pins of the cells in a drawing by net. Ports with the same name join nets. */
const TYPES = { nor_gate: 'NOR2', nand_gate: 'NAND2', xnor_gate: 'XNOR2', not_gate: 'INV', dff: 'DFF' };
function drawnNets(circuits) {
    const named = {}, cells = {};
    circuits.forEach(c => {
        const net = netsOf(c), groups = new Map(), names = new Map();
        for (const p of partsOf(c)) for (const [pin, at] of Object.entries(p.terminals)) {
            const n = net(at), name = p.label.split(' ')[0];
            assert(n !== null, name + '.' + pin + ' is open');
            if (p.key === 'port') { assert(!names.has(n) || names.get(n) === name, 'one net with two names'); names.set(n, name); continue; }
            assert(!cells[name] || cells[name] === TYPES[p.key], name + ' is drawn as another cell'); cells[name] = TYPES[p.key];
            groups.set(n, [...(groups.get(n) || []), name + '.' + ({ a: 'a', b: 'b' }[pin] || pin)]);
        }
        for (const [n, pins] of groups) { const key = names.get(n) || 'inside ' + pins.sort().join(' '); (named[key] = named[key] || []).push(...pins); }
        // A name inside the drawing belongs to the wire next to it.
        for (const t of c.spec.texts || []) {
            assert(NETS[t.text] && ![...names.values()].includes(t.text), t.text + ' names no wire inside the drawing');
            const away = w => Math.min(...w.slice(1).map(([x2, y2], i) => { const [x1, y1] = w[i], cut = (v, a, b) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), v)); return Math.hypot(t.x - cut(t.x, x1, x2), t.y - 4 - cut(t.y - 4, y1, y2)); }));
            const wire = c.spec.wires.reduce((a, b) => away(b) < away(a) ? b : a), pins = groups.get(net({ x: wire[0][0], y: wire[0][1] }));
            assert(away(wire) < 20 && pins && pins.every(p => NETS[t.text].includes(p)), t.text + ' stands at another wire');
        }
    });
    return { named, cells };
}
const rowsOf = (html, key) => { const body = new RegExp(`<tbody data-chip="${key}">([\\s\\S]*?)</tbody>`).exec(html); assert(body, 'no table ' + key); return [...body[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => decode(c[1]))); };
const listing = (html, id) => { const m = new RegExp(`<pre class="code-block" id="${id}"><code>([\\s\\S]*?)</code>`).exec(html); assert(m, 'no listing ' + id); return decode(m[1]); };

/* The three HDL texts. Only the lines that carry the logic are read. The rest has to be there word for word. */
function rtlOf(text, vhdl) {
    const js = s => { const t = s.replace(/\(others => '0'\)/g, '0').replace(/3'd(\d)/g, '$1').replace(/'([01])'/g, '$1').replace(/'0/g, '0').replace(/q[[(](\d)[\])]/g, '(q>>$1&1)').replace(/ or /g, '||').replace(/ and /g, '&&').replace(/([^=<>!])=([^=>])/g, '$1==$2'); assert(/^[\sq()\d>&|!=+]*$/.test(t.replace(/reset/g, '')), 'cannot read ' + s); return new Function('q', 'reset', 'return Number(' + t + ')'); };
    const form = vhdl ? /if rising_edge\(clk\) then\n\s*if (.+) then\n\s*q <= (.+);\n\s*else\n\s*q <= (.+);\n\s*end if;\n\s*if (.+) then\n\s*req <= '1';\n\s*else\n\s*req <= '0';\n\s*end if;\n\s*end if;/
        : /@\(posedge clk\) begin\n\s*if \((.+)\) q <= (.+);\n\s*else\s+q <= (.+);\n\s*req <= (.+);\n\s*end\nendmodule/;
    const m = form.exec(text); assert(m, 'the clocked block has another form');
    const [clear, zero, count, pulse] = m.slice(1).map(js);
    return (q, reset) => ({ next: (clear(q, reset) ? zero(q, reset) : count(q, reset)) & 7, req: pulse(q, reset) });
}

// ---------------------------------------------------------------- transistors, layouts and the cell library (34-6 to 34-8)
const MATCH = (a, b, why) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), why);
/* The transistors of a drawn gate, read from its wires: type, input and the nets at both ends. */
function transistors(circuit) {
    const net = netsOf(circuit), parts = partsOf(circuit), names = new Map(), values = {}, of = at => { const n = net(at); assert(n !== null, 'an open pin'); return n; };
    for (const p of parts) if (['vcc', 'ground', 'port'].includes(p.key)) {
        const n = of(Object.values(p.terminals)[0]), [name, value] = p.key === 'vcc' ? ['VDD'] : p.key === 'ground' ? ['GND'] : p.label.split('\u00a0=\u00a0');
        assert(!names.has(n) || names.get(n) === name, 'one net with two names'); names.set(n, name);
        if (value !== undefined) { assert(!(name in values) || values[name] === +value, name + ' has two values'); values[name] = +value; }
    }
    const fets = parts.filter(p => /^[np]mos$/.test(p.key)).map(p => ({ name: p.label, type: p.key[0].toUpperCase(), gate: names.get(of(p.terminals.gate)), ends: ['drain', 'source'].map(k => names.get(of(p.terminals[k])) || 'inside ' + of(p.terminals[k])), state: p.value, color: p.color, at: [p.terminals.drain, p.terminals.source] }));
    return { fets, values };
}
/* All ways from Y to a rail through transistors that are on. */
function waysTo(fets, isOn, rail) {
    const out = [];
    (function walk(at, used, seen) {
        if (at === rail) { out.push(used); return; }
        for (const f of fets) if (isOn(f) && !used.includes(f) && f.ends.includes(at)) { const to = f.ends[1 - f.ends.indexOf(at)]; if (!seen.includes(to)) walk(to, [...used, f], [...seen, to]); }
    })('Y', [], ['Y']);
    return out;
}
const GATE = { INV: ['Inverter', 'A', v => !v.A], NAND: ['NAND gate', 'AB', v => !(v.A && v.B)], NOR: ['NOR gate', 'AB', v => !v.A && !v.B], MIXED: ['Mixed gate', 'ABC', v => !((v.A && v.B) || v.C)] };
const inputsOf = (kind, i) => { const names = GATE[kind][1]; return Object.fromEntries([...names].map((k, n) => [k, i >> (names.length - 1 - n) & 1])); };
const listOf = s => s.length < 3 ? s.join(' and ') : s.slice(0, -1).join(', ') + ' and ' + s.at(-1);
/* One drawn gate at one set of inputs: the function, the states, the marked path and the sentence. */
function checkGate(kind, v, circuit, glow, says) {
    const at = `${kind} at ${JSON.stringify(v)}`, { fets, values } = transistors(circuit), want = +GATE[kind][2](v), isOn = f => values[f.gate] === (f.type === 'N' ? 1 : 0);
    MATCH(values, { ...v, Y: want }, at + ', the values in the drawing');
    const up = waysTo(fets, isOn, 'VDD'), down = waysTo(fets, isOn, 'GND');
    assert(!up.length !== !down.length, at + ', not exactly one closed path'); assert.equal(+(up.length > 0), want, at + ', the output');
    for (const f of fets) { assert.equal(f.name, f.type + f.gate, at + ', name of a transistor'); assert.equal(f.state, isOn(f) ? 'on' : 'off', `${at}, state of ${f.name}`); assert.equal(f.color === '#34d399', isOn(f), `${at}, color of ${f.name}`); }
    const used = new Set([...up, ...down].flat().map(f => f.name)), by = fets.map(f => f.name).filter(n => used.has(n));
    if (glow !== undefined) {
        const parts = [.../<g data-art="path"><path d="([^"]+)"/.exec(glow)[1].matchAll(/M([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)/g)].map(m => m.slice(1).map(Number)), key = (x, y) => x + ',' + y, touch = {};
        const through = fets.filter(f => parts.some(p => [[0, 1, 2, 3], [2, 3, 0, 1]].some(([a, b, c, d]) => p[a] === f.at[0].x && p[b] === f.at[0].y && p[c] === f.at[1].x && p[d] === f.at[1].y))).map(f => f.name);
        MATCH([...through].sort(), [...by].sort(), at + ', the transistors on the marked path');
        for (const p of parts) for (const k of [key(p[0], p[1]), key(p[2], p[3])]) touch[k] = (touch[k] || 0) + 1;
        const pin = test => { const p = Object.values(partsOf(circuit).find(test).terminals)[0]; return key(p.x, p.y); }, tips = [pin(p => p.key === 'port' && p.label.startsWith('Y')), pin(p => p.key === (want ? 'vcc' : 'ground'))];
        assert(tips.every(k => touch[k]) && Object.keys(touch).every(k => touch[k] > 1 || tips.includes(k)), at + ', the marked path has a gap');
    }
    if (says !== undefined) assert.equal(says, `${GATE[kind][0]} with ${listOf(Object.keys(v).map(k => `${k}\u00a0=\u00a0${v[k]}`))}. ${listOf(by)} connect${by.length > 1 ? '' : 's'} Y to ${want ? 'VDD' : 'ground'}, so Y is\u00a0${want}.`, at + ', the sentence');
    return fets;
}
/* The widths for 10 kΩ on every path, from 10 kΩ for an NMOS and 20 kΩ for a PMOS of width 1, and 1 fF for each unit of width. */
function sized(fets) {
    const row = type => Math.max(...waysTo(fets, f => f.type === type, type === 'N' ? 'GND' : 'VDD').map(w => w.length)), W = { N: row('N') * 10 / 10, P: row('P') * 20 / 10 };
    return { W, cin: W.N + W.P, own: fets.reduce((s, f) => s + f.ends.filter(e => e === 'Y').length * W[f.type], 0) };
}

const SHEETS = ['nwell', 'active', 'poly', 'contact', 'metal1'], SHEET_NAMES = ['n-well', 'active', 'polysilicon', 'contact', 'metal 1'];
const loopsOf = d => d.split('Z').map(s => [...s.matchAll(/[ML] ?(-?[\d.]+) (-?[\d.]+)/g)].map(m => [+m[1], +m[2]])).filter(l => l.length > 2);
/* The squares inside an outline. o gives the top left corner of the cell in the drawing, the size of a square and the size of the cell. */
function fill(d, o) {
    const loops = loopsOf(d), out = new Set();
    for (let y = 0; y < o.h; y++) {
        const py = o.y + (o.h - y - 0.5) * o.s, cuts = loops.flatMap(l => l.map((a, i) => [a, l[(i + 1) % l.length]])).filter(([a, b]) => (a[1] > py) !== (b[1] > py)).map(([a]) => a[0]);
        for (let x = 0; x < o.w; x++) { const px = o.x + (x + 0.5) * o.s; if (cuts.filter(c => c > px).length % 2) out.add(x + ',' + y); }
    }
    return out;
}
/* Nobody should need the colors: seen from above, the edge and the slanted lines of each layer differ from those of the others. */
function apart(svg) {
    const looks = SHEETS.map(id => new RegExp(`<g data-art="${id}">([\\s\\S]*?)</g>`).exec(svg)).map((m, i) => m && [SHEETS[i], (/stroke-dasharray/.test(m[1]) ? 'dashed ' : '') + [...new Set([...m[1].matchAll(/M([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)/g)].map(p => Math.sign((p[3] - p[1]) * (p[4] - p[2]))).filter(Boolean))].sort().join(' ')]).filter(Boolean);
    for (const [id, look] of looks) assert.equal(looks.find(l => l[1] === look)[0], id, `${id} differs from another layer only in its color`);
    return true;
}
const squares = (svg, o) => apart(svg) && Object.fromEntries(SHEETS.map(id => [id, fill([...svg.matchAll(new RegExp(`<g data-art="${id}"><path d="([^"]+)"`, 'g'))].map(m => m[1]).join(' '), o)]));
const around = q => { const [x, y] = q.split(',').map(Number); return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].map(p => p.join()); };
/* How many separate shapes a set of squares makes. */
const pieces = set => { const left = new Set(set); let n = 0; for (const q of set) if (left.delete(q)) { n++; const todo = [q]; for (const p of todo) for (const r of around(p)) if (left.delete(r)) todo.push(r); } return n; };
/* The current goes from left to right or back in every layout. True if each strip is shorter in this direction than across it. */
const shortWay = on => [...on.active].filter(q => on.poly.has(q)).every(q => { const [x, y] = q.split(',').map(Number), run = (dx, dy) => { let n = 1; for (const s of [-1, 1]) for (let k = s; on.poly.has(`${x + k * dx},${y + k * dy}`); k += s) n++; return n; }; return run(1, 0) < run(0, 1); });
/* The transistors and nets of a layout, from its squares alone. names gives one square of metal 1 for GND, VDD and the inputs.
   The output has no name here. It is found as the net that has a PMOS and an NMOS. */
function extract(on, names) {
    const up = new Map(), top = k => { while (up.get(k) !== k) k = up.get(k); return k; }, sheet = { m: on.metal1, p: on.poly, d: new Set([...on.active].filter(q => !on.poly.has(q))) };
    for (const s in sheet) for (const q of sheet[s]) up.set(s + q, s + q);
    for (const s in sheet) for (const q of sheet[s]) for (const r of around(q)) if (sheet[s].has(r)) up.set(top(s + q), top(s + r));
    for (const q of on.contact) { const under = sheet.p.has(q) ? 'p' : sheet.d.has(q) ? 'd' : ''; assert(under && sheet.m.has(q), 'a contact at ' + q + ' that joins nothing'); up.set(top('m' + q), top(under + q)); }
    const called = new Map(), channel = new Set([...on.active].filter(q => on.poly.has(q))), fets = [], fetAt = new Map();
    for (const n in names) { const k = top('m' + names[n]); assert(!called.has(k), `${n} and ${called.get(k)} are shorted`); called.set(k, n); }
    for (const q of channel) if (!fetAt.has(q)) {
        const own = [q], ends = new Map(); fetAt.set(q, fets.length);
        for (const p of own) for (const r of around(p)) { if (channel.has(r) && !fetAt.has(r)) { fetAt.set(r, fets.length); own.push(r); } else if (sheet.d.has(r)) { const k = top('d' + r); if (!ends.has(r.split(',')[0])) ends.set(r.split(',')[0], [k, 0]); ends.get(r.split(',')[0])[1]++; } }
        assert.equal(ends.size, 2, 'a gate with ' + ends.size + ' sides'); const [[a, W], [b]] = [...ends.values()];
        fets.push({ type: on.nwell.has(q) ? 'P' : 'N', gate: top('p' + q), ends: [a, b], W, L: own.length / W });
    }
    const outputs = new Set(fets.filter(f => f.type === 'P').flatMap(f => f.ends).filter(k => !called.has(k) && fets.some(f => f.type === 'N' && f.ends.includes(k))));
    const name = k => called.get(k) || (outputs.has(k) ? 'Y' : 'inside'), net = (s, q) => sheet[s].has(q) ? name(top(s + q)) : null;
    fets.forEach(f => { f.gate = name(f.gate); f.ends = f.ends.map(name).sort(); f.name = f.type + f.gate; });
    return { fets, net, outputs: outputs.size, fetAt: q => fetAt.has(q) ? fets[fetAt.get(q)].name : null, sheet, on };
}
const LETTERS = f => `${f.type}${f.gate} ${f.ends.map(e => e.split(' ')[0]).sort().join(' ')}`, netlistOf = fets => fets.map(LETTERS).sort();
const PADS = (type, h) => ({ GND: '1,1', VDD: '1,' + (h - 2), ...(type === 'NAND2' ? { B: '4,27', A: '12,27' } : type === 'NOR2' ? { A: '4,27', B: '12,27' } : { A: '4,27' }) });
/* Stretches of squares along one row for which a test holds, as [from, to, value]. */
const stretches = (w, test) => { const out = []; for (let x = 0; x < w; x++) { const v = test(x); if (!v) continue; if (out.length && out.at(-1)[1] === x && out.at(-1)[2] === v) out.at(-1)[1]++; else out.push([x, x + 1, v]); } return out; };
/* The cut through a chip as it should be, from the squares in one row, and as it is drawn. */
function cutWanted(on, w, row, stage) {
    const has = id => x => on[id].has(x + ',' + row), [well, active, poly, contact, metal] = SHEETS.map(has), P = has('poly'), M = has('metal1'), C = has('contact'), out = {};
    const put = (key, from, test) => { if (stage >= from) out[key] = stretches(w, test).map(r => r.slice(0, 2)); };
    put('nwell', 1, well); put('field', 2, x => !active(x)); if (stage < 4) put('open', 2, active); put('poly', 3, P); put('thin', 3, x => P(x) && active(x)); put('active', 4, x => active(x) && !P(x)); put('oxide', 5, () => 1); put('contact', 5, C); put('metal1', 6, M);
    return { cut: out, types: stage >= 4 ? stretches(w, x => active(x) && !P(x) && (well(x) ? 'p+' : 'n+')).map(r => r[2]) : [] };
}
function cutDrawn(svg, o) {
    const out = {}, put = (key, a, b, top, foot) => (out[key] = out[key] || []).push([a, b].map(v => +((v - o.x) / o.s).toFixed(2)).concat(+top, +foot));
    for (const [, id, a, top, b, foot] of svg.matchAll(/<g data-art="cut-(\w+)"><path d="M([\d.]+) ([\d.]+) H([\d.]+) V([\d.]+)/g)) put(id, a, b, top, foot);
    for (const [tag, id] of svg.matchAll(/<rect [^>]*data-mark="cut-(\w+)"[^>]*>/g)) { const [x, y, w, h] = ['x', 'y', 'width', 'height'].map(k => +attribute(tag, k)); put(id, x, x + w, y, y + h); }
    for (const [tag, id] of svg.matchAll(/<line [^>]*data-mark="cut-(?!line)(\w+)"[^>]*>/g)) put(id, +attribute(tag, 'x1'), +attribute(tag, 'x2'), attribute(tag, 'y1'), attribute(tag, 'y2'));
    return out;
}
/* Compares a cut with the row of the layout. A contact has to begin at metal 1 and to end on what it touches. */
function checkCut(svg, on, o, row, stage, at) {
    const { cut, types } = cutWanted(on, o.w, row, stage), drawn = cutDrawn(svg, o), wafer = drawn.wafer; delete drawn.wafer;
    MATCH(wafer.map(r => r.slice(0, 2)), [[0, o.w]], at + ', the wafer'); const surface = wafer[0][2];
    const flat = c => Object.fromEntries(Object.keys(c).filter(k => c[k].length).sort().map(k => [k, c[k].map(r => r.slice(0, 2)).sort((a, b) => a[0] - b[0])]));
    MATCH(flat(drawn), flat(cut), at + ', the cut');
    MATCH([...svg.matchAll(/data-mark="cut-type"[^>]*>([^<]+)</g)].map(m => m[1]), types.filter((_, i) => (cut.active[i][1] - cut.active[i][0]) * o.s > 22), at + ', n+ and p+');
    for (const [a, , top, foot] of drawn.contact || []) { const poly = (drawn.poly || []).find(p => p[0] <= a && p[1] > a); near(foot, poly ? poly[2] : surface, at + ', the foot of a contact', 1e-3); if (drawn.metal1) near(top, drawn.metal1[0][3], at + ', the top of a contact', 1e-3); }
    if (drawn.metal1 && drawn.poly) assert(drawn.metal1[0][3] < drawn.poly[0][2] - 5, at + ', no oxide between metal and polysilicon');
}
/* Values of the SKY130 files, read on 27 December 2026: load in fF, delay in ps of a rising output with an input edge of 53.1 ps. */
const SKY = { inv_1: [[0.5, 37.4], [1.335, 43.6], [3.565, 56.6], [9.521, 90.3], [25.42, 180.8], [67.89, 419.5]], inv_2: [[0.5, 33.9], [1.476, 38.8], [4.360, 49.3], [12.87, 76.0], [38.01, 154.5], [112.2, 386.5]] };
/* The same for nor2_1, which has one table for each input: load in fF, delay from A and from B in ps. */
const SKY_NOR = { load: 15.47, A: 256.2, B: 240.3 };

/* Section 5 of the list above, for any group of lessons. */
function checkText(pages, P, first) {
    pages.forEach((html, i) => {
        const text = html.replace(/<script>[\s\S]*$/, '').replace(/<pre[\s\S]*?<\/pre>/g, '').replace(/&nbsp;/g, '\u00a0').replace(/<[^>]+>/g, ''), own = Object.values(P[i].tasks).flatMap(q => [q.question, q.hint, q.solution]);
        for (const s of [text, ...own]) assert(!/[^\s] [=×÷−+] [^\s]/.test(s), `34-${i + first} can break a line in "${(/.{0,20}[^\s] [=×÷−+] [^\s].{0,20}/.exec(s) || [''])[0]}"`);
        const list = [.../<h3>Mistakes people make<\/h3>\s*<ul>([\s\S]*?)<\/ul>/.exec(html)[1].matchAll(/<li>(\S+)/g)].map(m => m[1]);
        assert(list.length === 3 && new Set(list).size === 3 && !list.includes('They'), `34-${i + first}: the mistakes open with ${list.join(', ')}`);
    });
}
const click = (page, id) => { const el = page.document.getElementById(id); (el._listeners.get('click') || []).forEach(f => f({ type: 'click', target: el })); };

function checkCells(lab = LAB, pages = CELLS, step = 1) {
    const P = pages.map(html => open(lab, html)), [six, seven, eight] = P, has = (n, s) => assert(pages[n - 6].replace(/&nbsp;/g, ' ').includes(s), `34-${n} does not say "${s}"`);
    let states = 0, layouts = 0, values = 0;

    // 34-6. Every drawing of transistors, as opened.
    const gates = {}, kindOf = c => ({ 2: 'INV', 4: 0, 6: 'MIXED' })[c.spec.parts.filter(p => /mos$/.test(p.key)).length] || (/^NOR/.test(c.spec.title) ? 'NOR' : 'NAND');
    const drawn = six.circuits.filter(c => c.spec.parts.some(p => /mos$/.test(p.key)));
    MATCH(drawn.map(kindOf), ['INV', 'INV', 'NAND', 'NAND', 'NAND', 'NAND', 'NOR', 'NOR', 'NAND'], '34-6, the drawn gates');
    for (const c of drawn) { const kind = kindOf(c), v = transistors(c).values, { Y, ...inputs } = v; gates[kind] = checkGate(kind, inputs, c); states++; }
    MATCH(drawn.slice(2, 6).map(c => transistors(c).values).map(v => [v.A, v.B]), [[0, 0], [0, 1], [1, 0], [1, 1]], 'order of the four cases');
    // The lab: three gates, every input, the boxes for the cases that were tried.
    {
        const id = p => 'study-34-6-' + p, el = p => six.document.getElementById(id(p)), KINDS = ['NAND', 'NOR', 'MIXED'], tried = {}, now = { A: 0, B: 0, C: 0 };
        const look = kind => {
            const names = GATE[kind][1], v = Object.fromEntries([...names].map(k => [k, now[k]])), html = el('view').innerHTML, bits = [...names].map(k => now[k]).join(''), n = 2 ** names.length;
            gates[kind] = checkGate(kind, v, six.circuits.at(-1), html, el('result').textContent);
            tried[kind] = { ...tried[kind], [bits]: +GATE[kind][2](v) };
            assert.deepEqual(faults(html.slice(html.lastIndexOf('<svg'))), []); assert.deepEqual(faults(six.lab.cmos(kind, v).svg), [], kind);
            const texts = [...html.slice(html.lastIndexOf('<svg')).matchAll(/<text[^>]*>([^<]*)</g)].map(m => m[1]), all = Array.from({ length: n }, (_, i) => i.toString(2).padStart(names.length, '0'));
            MATCH(texts, [names, 'Y', ...all.flatMap(b => [b, b in tried[kind] ? String(tried[kind][b]) : '?'])], `${kind} at ${bits}, the boxes`);
            MATCH(KINDS.map((_, i) => el('e' + (i + 1)).getAttribute('aria-pressed') === 'true'), KINDS.map(k => k === kind), 'the button of the gate');
            ['A', 'B', 'C'].forEach((k, i) => { const b = el('i' + (i + 1)), here = names.includes(k); assert.equal(b.textContent, here ? `${k} is ${now[k]}` : 'no input ' + k); assert.equal(!!b.disabled, !here); assert.equal(b.getAttribute('aria-pressed'), String(here && now[k] === 1)); });
            states++;
        };
        assert.equal(el('result').textContent, decode(/id="study-34-6-result">([\s\S]*?)<\/p>/.exec(pages[0])[1]).replace(/&nbsp;/g, '\u00a0'), 'the first sentence of the lab');
        look('NAND');
        KINDS.forEach((kind, k) => { click(six, id('e' + (k + 1))); look(kind); for (let i = 1; i < 2 ** GATE[kind][1].length; i++) { const flip = [...GATE[kind][1]][Math.log2(i & -i)]; click(six, id('i' + ('ABC'.indexOf(flip) + 1))); now[flip] ^= 1; look(kind); } });
        MATCH(Object.keys(tried.MIXED).filter(b => tried.MIXED[b]).sort(), ['000', '010', '100'], 'the cases with Y at 1'); has(6, 'Y is 1 in the cases 000, 010 and 100');
        click(six, id('reset')); assert.equal(el('result').textContent.slice(0, 24), 'NAND gate with A\u00a0=\u00a00 and'); assert.equal((el('view').innerHTML.match(/>\?</g) || []).length, 3, 'boxes after a reset');
    }
    // Sizes: one table, two pictures, the chart and the library.
    const size = Object.fromEntries(['INV', 'NAND', 'NOR'].map(k => [k, sized(gates[k])])), rowed = (k, type) => waysTo(gates[k], f => f.type === type, type === 'N' ? 'GND' : 'VDD').some(w => w.length > 1) ? 'in series' : 'in parallel';
    MATCH(rowsOf(pages[0], 'networks').map(r => r.slice(0, 3)), ['NAND', 'NOR'].map(k => [k, rowed(k, 'P'), rowed(k, 'N')]), 'table of the networks');
    MATCH(rowsOf(pages[0], 'networks').map(r => /both inputs are 1$/.test(r[3])), [true, false]);
    MATCH(rowsOf(pages[0], 'widths'), [['Inverter', 'INV'], ['NAND', 'NAND'], ['NOR', 'NOR']].map(([n, k]) => [n, String(size[k].W.N), String(size[k].W.P), size[k].cin + ' fF']), 'table of the widths');
    for (const [start, type, one, end] of [['Paths from Y to ground', 'N', 10, 'ground'], ['Paths from Y to VDD', 'P', 20, 'VDD']]) {
        const p = six.picture(start), want = ['Y', end, 'path'];
        for (const [n, k] of [['Inverter', 'INV'], ['NAND', 'NAND'], ['NOR', 'NOR']]) { const w = size[k].W[type], count = rowed(k, type) === 'in series' ? 2 : 1; want.push(n, ...Array(count).fill([`width ${w}`, `${one / w} kΩ`]).flat(), `${count * one / w} kΩ`); assert.equal(count * one / w, 10, 'every path has 10 kΩ'); }
        MATCH([...p.texts].sort(), want.sort(), start); for (const [tag, w] of p.svg.matchAll(/<rect [^>]*data-mark="w(\d)"[^>]*>/g)) near(+attribute(tag, 'height'), 7 * w, 'thickness of a bar');
        values += want.length;
    }
    const wait = (k, n, load) => 10 / n * (size[k].own * n + load), rise = six.picture('Chart of the output voltage').svg, dot = /<circle [^>]*data-mark="one-tau"[^>]*>/.exec(rise)[0], tau = wait('NAND', 1, 4 * size.INV.cin);
    assert.equal(tau, 180); near((+attribute(dot, 'cx') - 48) / 0.44, tau, 'the dot in the chart', 1e-3); near((150 - +attribute(dot, 'cy')) / 1.2, 63.212, 'the height of the dot', 1e-3);
    for (const [x, y] of loopsOf(/<path d="([^"]+)"[^>]*data-mark="rise"|data-mark="rise"[^>]*d="([^"]+)"/.exec(rise).slice(1).find(Boolean) + ' Z')[0]) near((150 - y) / 1.2, 100 * (1 - Math.exp(-(x - 48) / 0.44 / tau)), 'the curve', 0.01);
    near(Math.log(2), 0.69, 'half of VDD', 0.01); has(6, 'after 0.69 time constants'); has(6, 'We take 1 fF for each unit of width'); has(6, `${size.INV.W.N} fF + ${size.INV.W.P} fF = ${size.INV.cin} fF`); has(6, 'Y is at 63% of VDD');
    has(6, `each of them may have only ${10 / 2} kΩ. An NMOS gets there with width ${10 / (10 / 2)} and a PMOS with width ${20 / (10 / 2)}`);
    for (const html of pages.slice(0, 2)) assert(!/\bin a row\b/.test(html), '"in a row" instead of "in series"');
    assert.equal(waysTo(gates.NOR, f => f.type === 'P', 'VDD')[0].length * 20, 40, 'two narrow PMOS in series'); has(6, '20 kΩ + 20 kΩ = 40 kΩ');

    // 34-7. The transistors and nets of every drawn layout are the ones of the circuits in 34-6.
    const WANT = { INV: netlistOf(gates.INV), NAND2: netlistOf(gates.NAND), NOR2: netlistOf(gates.NOR) }, UNIT = 6, sizeOf = { INV: size.INV, NAND2: size.NAND, NOR2: size.NOR };
    const readCell = (on, type, h, at) => {
        const n = +(type.match(/^INV(\d+)/) || [])[1] || 1, base = type.startsWith('INV') ? 'INV' : type, x = extract(on, PADS(base, h));
        MATCH(netlistOf(x.fets), WANT[base].flatMap(f => Array(n).fill(f)).sort(), at + ', the transistors');
        for (const f of x.fets) MATCH([f.W, f.L], [sizeOf[base].W[f.type] * UNIT, 2], `${at}, W and L of ${f.name}`);
        layouts++; return x;
    };
    const FLAT = { x: 11, y: 20, s: 6.6, w: 48, h: 34 }, pads = { GND: '5,28', VDD: '38,28', A: '21,4' };
    const flat = squares(seven.picture('Layout of the inverter with the nets').svg, FLAT), inverter = extract(flat, pads);
    const readFlat = (on, at) => { const x = extract(on, pads); MATCH(netlistOf(x.fets), WANT.INV, at + ', the transistors'); MATCH(x.fets.map(f => [f.type, f.W, f.L]).sort(), [['N', 6, 2], ['P', 12, 2]], at + ', W and L'); layouts++; return x; };
    readFlat(flat, 'the inverter of 34-7');
    MATCH([SHEETS.map(id => pieces(flat[id])), seven.lab.FLAT.w, seven.lab.FLAT.h], [[1, 2, 1, 7, 4], 48, 34], 'the shapes of the inverter'); has(7, `${SHEETS.reduce((s, id) => s + pieces(flat[id]), 0)} shapes on five layers`); has(7, '48 squares wide and 34 squares tall');
    MATCH(netlistOf(transistors(seven.circuits[0]).fets), WANT.INV, 'the circuit beside the layout');
    // The gold edge is the edge of net Y.
    const lit = (svg, o, x, net, at) => { const list = [.../<g data-art="net">([\s\S]*?)<\/g>/.exec(svg)[1].matchAll(/<path d="([^"]+)"/g)].map(m => [...fill(m[1], o)].sort().join(' ')).sort(); MATCH(list, ['m', 'p', 'd'].map(s => [...x.sheet[s]].filter(q => x.net(s, q) === net).sort().join(' ')).filter(Boolean).sort(), at + ', the gold edge'); };
    lit(seven.picture('Layout of the inverter with the nets').svg, FLAT, inverter, 'Y', '34-7');
    // Six steps. The upper picture has the layers so far, and the cut has the same edges.
    ['The n-well covers', 'Two active areas, one', 'A polysilicon strip crosses', 'The active areas are doped', 'Seven contacts go', 'Four pieces of metal 1'].forEach((start, i) => {
        const p = seven.picture(start), layers = i < 3 ? i + 1 : i, on = squares(p.svg, FLAT), at = 'step ' + (i + 1);
        SHEETS.forEach((id, k) => MATCH([...on[id]].sort(), k < layers ? [...flat[id]].sort() : [], `${at}, the layer ${id}`));
        checkCut(p.svg, flat, { ...FLAT }, 15, i + 1, at); const line = /<line [^>]*data-mark="cut-line"[^>]*>/.exec(p.svg)[0]; near(+attribute(line, 'y1'), FLAT.y + (34 - 15) * FLAT.s, at + ', the gold line'); layouts++;
        MATCH(p.texts.filter(s => /^\d /.test(s)), SHEET_NAMES.map((n, k) => `${k + 1} ${n}`), at + ', the key');
        const type = [...p.svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([np]\+)</g)].filter(m => +m[2] < 260); if (i !== 3) assert.equal(type.length, 0, at); else for (const [, x, y, s] of type) { const q = `${Math.floor((x - 11) / 6.6)},${Math.floor(34 - (y - 4 - 20) / 6.6)}`; assert(inverter.sheet.d.has(q) && flat.nwell.has(q) === (s === 'p+'), at + ', a label for the doping'); }
        if (i === 5) for (const [, x, y, s] of p.svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>(GND|VDD|Y)</g)) if (+y > 250) { const q = Math.floor((x - 11) / 6.6) + ',15'; assert.equal(inverter.net('m', q), s, 'a name over another piece of metal'); }
    });
    MATCH(rowsOf(pages[1], 'layers').map(r => r[0]), SHEET_NAMES.map((n, k) => `${k + 1} ${n}`), 'table of the layers');
    // The four marks of the first question.
    {
        const p = seven.picture('Layout of an inverter from above').svg, o = { ...FLAT, y: 6 }, on = squares(p, o), under = [1, 2, 3, 4].map(n => { const c = new RegExp(`<circle [^>]*data-mark="spot-${n}"[^>]*>`).exec(p)[0], q = `${Math.floor((+attribute(c, 'cx') - o.x) / o.s)},${Math.floor(o.h - (+attribute(c, 'cy') - o.y) / o.s)}`; return SHEETS.filter(id => id !== 'nwell' && on[id].has(q)).join(' '); });
        readFlat(on, 'the first picture'); MATCH(under, ['active contact metal1', 'poly', 'metal1', 'active poly'], 'the four marks');
    }
    // W and L, the four crossings, the upright inverter.
    const enlarged = seven.picture('An NMOS from above').svg, one = squares(enlarged, { x: 4, y: 30, s: 14, w: 18, h: 12 }), nmos = [...one.active].filter(q => one.poly.has(q)).map(q => q.split(',').map(Number)), wide = k => new Set(nmos.map(q => q[k])).size;
    MATCH([wide(1), wide(0)], [6, 2], 'W and L in the picture'); has(7, `its path is L = ${wide(0) / 10} µm long and W = ${wide(1) / 10} µm wide`); has(7, `width 1 in Lesson 34-6 is ${UNIT} squares here. The PMOS with its ${UNIT * size.INV.W.P} squares has width ${size.INV.W.P}`);
    {   // It is the NMOS of the inverter, so the drain is on the side of Y. The current flows from there to the source.
        const nets = ['4', '12'].map(x => inverter.net('d', x + ',14')), column = x => Math.floor((x - 4) / 14); MATCH([...one.active].sort(), [...flat.active].filter(q => !flat.nwell.has(q)).map(q => q.split(',').map(Number)).map(([x, y]) => x + ',' + (y - 9)).sort(), 'the enlarged NMOS'); MATCH(nets, ['GND', 'Y']);
        const [, tag, tip] = /(<line [^>]*data-mark="current"[^>]*>)<polygon points="([\d.]+),/.exec(enlarged), side = x => nets[+(column(x) > 9)]; MATCH([side(+attribute(tag, 'x1')), side(+attribute(tag, 'x2')), +tip], ['Y', 'GND', +attribute(tag, 'x2')], 'the current flows from the drain to the source'); has(7, 'from the drain on the right to the source on the left');
        MATCH([...enlarged.matchAll(/<text x="([\d.]+)"[^>]*>(source|drain)</g)].map(m => [m[2], inverter.net('d', column(+m[1]) + ',14')]), [['source', 'GND'], ['drain', 'Y']], 'the names of source and drain');
    }
    [['Polysilicon crosses active', 'active poly'], ['Metal 1 crosses polysilicon without', 'poly metal1'], ['Metal 1 crosses polysilicon with a', 'poly contact metal1'], ['Metal 1 crosses active', 'active metal1']].forEach(([start, want]) => {
        const p = seven.picture(start).svg, o = { x: 27, y: 6, s: 14, w: 14, h: 9 }, on = squares(p, o); MATCH(SHEETS.filter(id => on[id].size).join(' '), want, start); checkCut(p, on, o, 4, 6, start); layouts++;
    });
    const upright = readCell(squares(seven.picture('Layout of an inverter with the PMOS at the top').svg, { x: 104, y: 8, s: 5, w: 16, h: 64 }), 'INV', 64, 'the upright inverter');
    // Without the contact at the drain of the NMOS no path leads from Y to ground.
    { const on = { ...flat, contact: new Set([...flat.contact].filter(q => { const [x, y] = q.split(',').map(Number); return !(x >= 12 && x < 14 && y >= 14 && y < 16); })) }; assert.equal(flat.contact.size - on.contact.size, 4); const x = extract(on, pads), P1 = x.fets.find(f => f.type === 'P'), N1 = x.fets.find(f => f.type === 'N'); assert.equal(x.outputs, 0); assert(P1.ends.includes('VDD') && N1.ends.includes('inside')); }
    // The lab. A tap on any square, the arrows, and the count of places.
    {
        const id = p => 'study-34-7-' + p, el = p => seven.document.getElementById(id(p)), O = { x: 12, y: 10, s: 6.6, w: 24, h: 64 }, view = el('view'), html = () => view.innerHTML;
        assert.equal(el('result').textContent, decode(/id="study-34-7-result">([\s\S]*?)<\/p>/.exec(pages[1])[1]), 'the first sentence of the lab');
        const x = readCell(squares(html(), O), 'NAND2', 64, 'the layout in the lab'), W = 340; assert(shortWay(x.on), 'the strips in the lab'); view.querySelector = () => ({ getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: 442 }) });
        const names = q => [['m', 'metal 1'], ['c', 'a contact'], ['p', 'polysilicon'], ['a', 'active'], ['w', 'the n-well']].filter(([k]) => ({ m: x.on.metal1, c: x.on.contact, p: x.on.poly, a: x.on.active, w: x.on.nwell })[k].has(q)).map(([k, s]) => { const n = k === 'm' || k === 'p' ? x.net(k, q) : k === 'a' && !x.fetAt(q) ? x.net('d', q) : null; return s + (n && n !== 'inside' ? ' of net ' + n : ''); });
        const right = [q => x.fetAt(q) === 'NB', q => x.fetAt(q) === 'PA', q => x.on.contact.has(q) && x.net('m', q) === 'Y', q => x.net('d', q) === 'inside', q => x.on.metal1.has(q) && x.on.poly.has(q) && x.net('m', q) !== x.net('p', q)];
        const say = (q, t) => { const list = names(q); return (right[t](q) ? 'Found. ' : 'Not there yet. ') + (list.length ? `From top to bottom: ${list.join(', ')}.` + (x.fetAt(q) ? ` This is the gate of ${x.fetAt(q)}.` : '') + (right[3](q) ? ' No contact touches this piece.' : '') + (right[4](q) ? ' No contact joins the two nets.' : '') : 'No layer is drawn here. There is only the wafer with oxide on top.'); };
        const place = () => { const c = /<circle [^>]*data-mark="marker"[^>]*>/.exec(html())[0]; return [+((+attribute(c, 'cx') - 12) / 6.6 - 0.5).toFixed(2), +(64 - (+attribute(c, 'cy') - 10) / 6.6 - 0.5).toFixed(2)]; };
        const found = new Set(), marks = () => (html().match(/data-mark="found"/g) || []).length;
        const tap = (a, b) => (view._listeners.get('click') || []).forEach(f => f({ type: 'click', clientX: 12 + (a + 0.5) * 6.6, clientY: 10 + (64 - b - 0.5) * 6.6 }));
        for (let t = 0; t < 5; t++) {
            click(seven, id('e' + (t + 1))); const [a0, b0] = place(); if (right[t](a0 + ',' + b0)) found.add(t); assert.equal(marks(), found.size, 'places found');
            for (let a = 0; a < 24; a += t ? 3 * step : step) for (let b = t % 2; b < 64; b += t ? 3 * step : step) {
                tap(a, b); const [c, d] = place(), q = c + ',' + d, close = []; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) close.push(right[t]((a + i) + ',' + (b + j)));
                assert(close.some(Boolean) ? right[t](q) && Math.abs(c - a) < 2 && Math.abs(d - b) < 2 : c === a && d === b, `a tap on ${a},${b} for place ${t + 1}`);
                if (right[t](a + ',' + b)) MATCH([c, d], [a, b], 'a tap on the right place moves the marker');
                assert.equal(el('result').textContent, say(q, t), `square ${q}, place ${t + 1}`); if (right[t](q)) found.add(t); assert.equal(marks(), found.size, 'places found'); states++;
                if ((a * 7 + b) % 61 === 0) { assert.deepEqual(faults(html().replace(/<circle [^>]*r="(?:7|1\.8)"[^>]*>/g, '')), [], 'the lab without its marker, which may stand on a name'); const s = ['m', 'p', 'd'].find(k => x.net(k, q)); if (s) lit(html(), O, x, x.net(s, q), 'square ' + q); }
            }
            // The arrow buttons get there too, from the start of the lab.
            const goal = Array.from({ length: 12 * 32 }, (_, i) => [2 * (i % 12), 2 * Math.floor(i / 12)]).find(p => right[t](p.join())); assert(goal, 'the arrows miss place ' + (t + 1));
            click(seven, id('reset')); found.clear(); click(seven, id('e' + (t + 1))); let [a, b] = place(); MATCH([a, b], [12, 2], 'the marker after a reset');
            for (let n = 0; n < 60 && (a !== goal[0] || b !== goal[1]); n++) { click(seven, id('m' + (a > goal[0] ? 1 : a < goal[0] ? 4 : b < goal[1] ? 2 : 3))); [a, b] = place(); }
            assert(el('result').textContent.startsWith('Found.'), `the arrows do not lead to place ${t + 1}`); click(seven, id('reset')); found.clear();
        }
        const texts = [...html().matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([AB])</g)]; assert.equal(texts.length, 2); for (const [, a, b, s] of texts) { const q = `${Math.floor((a - 12) / 6.6)},27`; assert(x.net('m', q) === s && +b > 10 + (64 - 26) * 6.6, 'the name of an input'); }
    }
    // The two drawings for the practice questions.
    const many = squares(seven.picture('Two green active areas').svg, { x: 5, y: 8, s: 7, w: 46, h: 27 }), count = pieces(new Set([...many.active].filter(q => many.poly.has(q))));
    const ratio = squares(seven.picture('One transistor on a grid').svg, { x: 26, y: 6, s: 14, w: 20, h: 14 }), cross = [...ratio.active].filter(q => ratio.poly.has(q)).map(q => q.split(',').map(Number)), over = k => new Set(cross.map(q => q[k])).size;
    has(7, `crosses under the strip the ${[flat, one, upright.on, many, ratio].every(shortWay) ? 'short' : 'long'} way`);
    for (const [on, h] of [[one, 12], [ratio, 14]]) assert(![...on.poly].some(q => [0, h - 1].includes(+q.split(',')[1])), 'the strip hides the grid lines on which L is counted');

    // 34-8. The row, the gap, both inverters.
    const part = (on, from, w) => Object.fromEntries(SHEETS.map(id => [id, new Set([...on[id]].map(q => q.split(',').map(Number)).filter(([x]) => x >= from && x < from + w).map(([x, y]) => (x - from) + ',' + y))])), whole = (on, w, rows) => rows.every(y => Array.from({ length: w }, (_, x) => on.metal1.has(x + ',' + y)).every(Boolean));
    const ROW = { x: 20, y: 24, s: 4.7, w: 64, h: 80 }, SITE = 8, LIST = [['INV', 0], ['NAND2', 2], ['NOR2', 5]], sites = {};
    ['An empty row', 'The inverter covers', 'The inverter and a NAND', 'An inverter, a NAND gate and a NOR'].forEach((start, n) => {
        const p = eight.picture(start), on = squares(p.svg, ROW); LIST.slice(0, n).forEach(([type, at]) => { const w = (LIST[LIST.findIndex(c => c[0] === type) + 1] || [0, 8])[1] - at; sites[type] = w; readCell(part(on, at * SITE, w * SITE), type, 80, `the row, step ${n + 1}, ${type}`); });
        const end = n ? LIST[n - 1][1] + sites[LIST[n - 1][0]] : 0; assert.equal(Math.max(-1, ...[...on.metal1].map(q => +q.split(',')[0])) + 1, end * SITE, 'the end of the cells'); if (n) assert(whole(on, end * SITE, [0, 5, 74, 79]), 'the supply runs through the row');
        MATCH(p.texts.filter(s => /^\d$/.test(s)), ['1', '2', '3', '4', '5', '6', '7', '8'], 'numbers of the sites');
        if (n) { const title = p.texts.filter(s => /^(INV|NAND2|NOR2)$/.test(s)); MATCH(title, LIST.slice(0, n).map(c => c[0])); }
    });
    MATCH(sites, { INV: 2, NAND2: 3, NOR2: 3 }); has(8, '0.8 µm by 8 µm'); has(8, `Width 1 is ${UNIT} squares`); has(8, `${UNIT * size.NOR.W.P} squares tall, which is width ${size.NOR.W.P}`); has(8, 'an XNOR2 cell has 7 sites and a DFF cell has 12'); assert(/INV: 2, NAND2: 3, NOR2: 3, XNOR2: 7, DFF: 12/.test(PAGES[0]), 'the widths in 34-1');
    for (const [start, filled] of [['A row with an inverter', false], ['The same row with a filler', true]]) {
        const on = squares(eight.picture(start).svg, { ...ROW, y: 22 }), joined = whole(on, 64, [1, 78]), well = Array.from({ length: 64 }, (_, x) => on.nwell.has(x + ',60')).every(Boolean); MATCH([joined, well], [filled, filled], start);
        readCell(part(on, 0, 16), 'INV', 80, start); readCell(part(on, 24, 24), 'NAND2', 80, start);
        const x = extract(on, {}), gate = q => +q.split(',')[0] >= 48 || (+q.split(',')[0] >= 16 && +q.split(',')[0] < 24); assert.equal([...on.active].some(q => gate(q) && on.poly.has(q)), false, 'a helper cell with a transistor');
        if (filled) { const top = [...on.active].filter(q => gate(q) && on.nwell.has(q)), foot = [...on.active].filter(q => gate(q) && !on.nwell.has(q)); assert(top.length && foot.length); const by = extract(on, { GND: '1,1', VDD: '1,78' }); assert(top.every(q => by.net('d', q) === 'VDD') && foot.every(q => by.net('d', q) === 'GND'), 'the tap cell');
            // Its active areas have the type of the silicon below them, unlike a source or a drain.
            const said = [...eight.picture(start).svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([np]\+)</g)].map(([, x, y, s]) => [s, `${Math.floor((x - 20) / 4.7)},${Math.floor(80 - (y - 4.5 - 22) / 4.7)}`]); MATCH(said.map(([s, q]) => [s, on.active.has('56,' + q.split(',')[1]), +q.split(',')[0] >= 59]), [['n+', true, true], ['p+', true, true]], 'the doping of the tap cell'); for (const [s, q] of said) assert.equal(s, on.nwell.has(q) ? 'n+' : 'p+', 'the doping of the tap cell'); has(8, 'n+ in the n-well and p+ in the wafer'); }
        assert(x.fets.length === 6); layouts++;
    }
    const pair = eight.picture('Layouts of the 1× inverter').svg, inv1 = squares(pair, { x: 40, y: 24, s: 4.6, w: 16, h: 80 }), inv2 = squares(pair, { x: 166, y: 24, s: 4.6, w: 24, h: 80 }); readCell(inv1, 'INV', 80, 'inverter 1×'); const double = readCell(inv2, 'INV2', 80, 'inverter 2×');
    { const dot = /<circle [^>]*data-mark="pin-y"[^>]*>/.exec(pair)[0], row = y => Math.floor(80 - (y - 24) / 4.6), names = [...pair.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>(VDD|GND)</g)]; assert.equal(double.net('m', Math.floor((+attribute(dot, 'cx') - 166) / 4.6) + ',' + row(+attribute(dot, 'cy'))), 'Y', 'the line from the letter has to end on Y'); assert.equal(names.length, 2); for (const [, , y, s] of names) assert.equal(double.net('m', '23,' + row(y - 4)), s, 'the name of a supply'); }
    MATCH([[...inv1.active].filter(q => inv1.poly.has(q)).length, 16 * 80], [36, 1280]); has(8, 'the two gates cover 36 of 1,280 squares');
    // Every cell of the shared script, also those that no lesson draws.
    for (const [type, w] of [['INV', 16], ['INV2', 24], ['INV4', 40], ['INV8', 72], ['NAND2', 24], ['NOR2', 24]]) { const c = eight.lab.cell(type); MATCH([c.w, c.h], [w, 80]); readCell(squares(eight.context.GridArt.svg(400, 400, 'one cell alone', eight.lab.plan(c, { x: 0, y: 0, s: 4 })), { x: 0, y: 0, s: 4, w, h: 80 }), type, 80, 'cell ' + type); }
    // The library: table, chart, lab.
    MATCH(rowsOf(pages[2], 'library'), Object.keys(sizeOf).map(k => [k, String(sites[k]), sizeOf[k].cin + ' fF', sizeOf[k].own + ' fF', '10 kΩ']), 'table of the library');
    MATCH(rowsOf(pages[2], 'strengths'), [1, 2, 4, 8].map(k => [k + '×', String(k + 1), size.INV.cin * k + ' fF', size.INV.own * k + ' fF', 10 / k + ' kΩ']), 'table of the strengths'); { const w = gates.NOR.flatMap(f => f.ends.filter(e => e === 'Y').map(() => size.NOR.W[f.type])).sort(); has(8, `${w.join(' + ')} = ${size.NOR.own} fF`); }
    MATCH(eight.lab.LIBRARY, Object.fromEntries(Object.keys(sizeOf).map(k => [k, { cin: sizeOf[k].cin, own: sizeOf[k].own, kohm: 10 }])), 'the library in chip-lab.js');
    const chart = eight.picture('Chart of delay against load from').svg;
    for (const k of [1, 2, 4]) { const line = new RegExp(`<line [^>]*data-mark="inv-${k}"[^>]*>`).exec(chart)[0], y = n => (196 - +attribute(line, n)) / 0.27; near(y('y1'), wait('INV', k, 0), 'a line at no load', 1e-3); near(y('y2'), wait('INV', k, 60), 'a line at 60 fF', 1e-3); }
    MATCH([...eight.document.getElementById('study-34-8-view').innerHTML.matchAll(/data-mark="nand-(\d)"/g)].map(m => m[1]), ['1'], 'the bars at the start');
    let last = 0; const total = (k, load) => wait('NAND', 1, k * size.INV.cin) + wait('INV', k, load), fmt = v => v < 1000 ? String(v) : `1,${String(v).slice(1)}`, best = {};
    states += sweep(eight, pages[2], 'study-34-8', (load, button, words, svg, waves, at) => {
        const k = 2 ** (button - 1), a = wait('NAND', 1, k * size.INV.cin), b = wait('INV', k, load), sum = a + b; assert(sum !== 400);
        assert.equal(words, `Inverter ${k}× and a load of ${load} fF. The NAND2 cell takes ${a} ps and the inverter ${b} ps. Together that is ${fmt(sum)} ps, ${sum < 400 ? 'below' : 'above'} the limit.`, at);
        for (const j of [1, 2, 4, 8]) { const bar = n => (new RegExp(`<rect [^>]*data-mark="${n}-${j}"[^>]*>`).exec(svg) || [])[0], nand = bar('nand'), inv = bar('inv'); assert.equal(!!nand, j <= k, at + ', bars'); if (j <= k) { near(+attribute(nand, 'width') / 0.21, wait('NAND', 1, j * 3), at + ', the bar of the NAND2', 0.01); near(+attribute(inv, 'width') / 0.21, wait('INV', j, load), at + ', the bar of the inverter', 0.01); near(+attribute(inv, 'x'), 40 + 0.21 * wait('NAND', 1, j * 3), at + ', where the second bar begins', 0.01); assert(svg.includes(`>${fmt(total(j, load))} ps<`), at); } }
        near((+attribute(/<line [^>]*data-mark="limit"[^>]*>/.exec(svg)[0], 'x1') - 40) / 0.21, 400, 'the limit'); assert(svg.includes(`>${3 * k} fF<`) && svg.includes(`>${load} fF<`), at + ', the values in the circuit');
        if (sum < 400) (best[load] = best[load] || []).push(k); last = load; values += 4;
    }, { picks: 4, traces: false });
    assert.equal(last, 96); MATCH([best[48], best[72], best[96]], [[2, 4, 8], [4], undefined], 'which inverters pass'); MATCH([total(2, 48), total(4, 48), wait('INV', 8, 72), wait('NAND', 1, 24), total(4, 72)], [390, 330, 120, 300, 390]);
    for (const s of ['The 2× inverter, with 390 ps. The 4× inverter needs only 330 ps, but it takes 5 sites instead of 3.', `The 8× inverter drives the load in only ${wait('INV', 8, 72)} ps. But its input has ${8 * size.INV.cin} fF.`, `its own ${size.NAND.own} fF, and that takes 10 kΩ × ${8 * size.INV.cin + size.NAND.own} fF = ${wait('NAND', 1, 24)} ps`, 'with 390 ps in total']) has(8, s);
    // The real library. The dots of the chart are the values of the files.
    const real = eight.picture('Chart of table values').svg;
    for (const name in SKY) { const dots = [...real.matchAll(new RegExp(`<circle [^>]*data-mark="${name}"[^>]*>`, 'g'))].map(m => [(+attribute(m[0], 'cx') - 46) / 2.1, (200 - +attribute(m[0], 'cy')) / 0.38]); assert.equal(dots.length, 6); dots.forEach(([a, b], i) => { near(a, SKY[name][i][0], name + ', a load', 0.01); near(b, SKY[name][i][1], name + ', a delay', 0.005); values += 2; }); }
    near(3 * 0.46 * 2.72, 3.7536, 'area of inv_1', 1e-6); has(8, '3 × 0.46 × 2.72 = 3.75 µm²'); has(8, `With a load of ${SKY_NOR.load.toFixed(1)} fF it needs ${SKY_NOR.B.toFixed(0)} ps or ${SKY_NOR.A.toFixed(0)} ps, depending on which input changes. The inverter needs only ${SKY.inv_1[4][1].toFixed(0)} ps with a larger load of ${SKY.inv_1[4][0].toFixed(1)} fF.`); has(7, 'drawn 0.15 µm long');

    // Answers.
    const answers = { '34-6-p1': 4 * 2, '34-6-p2': 3 * 20 / 10 + 1, '34-6-p3': wait('NAND', 1, 2 * size.NOR.cin), '34-7-p1': count, '34-7-p2': over(1) / over(0), '34-7-p3': 2.4 * 6.4, '34-8-p1': wait('NAND', 2, 24), '34-8-p2': 80 / (10 / 4) - 4 * size.INV.own, '34-8-p3': Math.floor((48 - 2 * 12 - 3 * sites.NAND2) / sites.INV) }, tasks = Object.assign({}, ...P.map(p => p.tasks));
    MATCH(Object.keys(tasks).sort(), Object.keys(answers).map(k => 'study-' + k).sort(), 'practice questions');
    for (const [k, want] of Object.entries(answers)) { const q = tasks['study-' + k]; near(q.expected, want, 'answer of ' + k); assert(q.tolerance <= 0.05 && q.hint && q.solution.includes(String(+want.toFixed(4))), k + ' needs a hint, a solution with the result and a narrow limit'); }
    MATCH(pages.map(h => [...h.matchAll(/data-answer="(\w)"/g)].map(m => m[1]).join('')), ['ac', 'da', 'bc'], 'right options');
    checkText(pages, P, 6);
    for (const html of pages) assert(!/<h2>[\s\S]*?<\/h2>\s*<p>(?:This lesson|In this lesson)/.test(html), 'an opening like the others');
    return { states, layouts, values, answers: Object.keys(answers).length };
}

function check(lab = LAB, pages = PAGES) {
    const P = pages.map(html => open(lab, html)), [one, two, three, four, five] = P, tick5 = four.lab.tick5;
    let settings = 0, values = 0;

    // 1. The counter. The second netlist follows the rules, and chip-lab.js has the same cells and nets.
    assert.deepEqual(wrongRows(NETLIST), []);
    assert.deepEqual(Array.from(tick5.cells, c => [c[0], c[1], ...c[2], c[3]]), NETLIST.map(c => [c.name, c.type, ...c.from, c.to]), 'cells in chip-lab.js');
    assert.deepEqual(sorted(tick5.nets()), sorted(NETS), 'nets in chip-lab.js');
    assert.equal(NETLIST.length, 14); assert.equal(Object.keys(NETS).length, 16); assert.equal(NETLIST.filter(c => c.type === 'DFF').length, 4);
    const rows = tick5.equiv().rows;
    assert.equal(rows.length, 16);
    for (const r of rows) { const w = rules(r.q, r.reset); assert.deepEqual([r.next, r.req, r.want.next, r.want.req, r.ok], [w.next, w.req, w.next, w.req, true], `row reset ${r.reset}, q ${r.q}`); values += 4; }
    for (const [id, vhdl] of [['chip-verilog', false], ['chip-sv', false], ['chip-vhdl', true]]) {
        const text = listing(pages[2], id), run = rtlOf(text, vhdl);
        for (let q = 0; q < 8; q++) for (const reset of [0, 1]) assert.deepEqual(run(q, reset), rules(q, reset), `${id}: q ${q}, reset ${reset}`);
        const ports = vhdl ? ['clk, reset : in  std_logic;', 'req        : out std_logic'] : id === 'chip-sv' ? ['input  logic clk,', 'input  logic reset,', 'output logic req'] : ['input  wire clk,', 'input  wire reset,', 'output reg  req'];
        for (const p of [...ports, vhdl ? 'signal q : unsigned(2 downto 0);' : id === 'chip-sv' ? 'logic [2:0] q;' : 'reg [2:0] q;']) assert(text.includes(p), id + ' lacks ' + p);
    }
    // Both tables of 34-4 and the six drawings hold the same netlist. 34-1 shows its last two cells.
    assert.deepEqual(rowsOf(pages[3], 'cells'), NETLIST.map(c => [c.name, c.type, c.from.join(', '), c.to]), 'table of cells');
    for (const [net, pins, count] of rowsOf(pages[3], 'nets')) { assert.deepEqual(pins.split(', ').sort(), [...NETS[net]].sort(), 'pins on ' + net); assert.equal(+count, NETS[net].length, 'number of pins on ' + net); }
    assert.equal(rowsOf(pages[3], 'nets').length, 3);
    const withCells = c => c.spec.parts.some(p => /^(U|FF)\d/.test(p.label || '')), whole = drawnNets(four.circuits.filter(withCells));
    assert.equal(four.circuits.filter(withCells).length, 6, 'drawings of the netlist');
    assert.deepEqual(Object.values(whole.named).map(p => [...p].sort().join(' ')).sort(), Object.values(NETS).map(p => [...p].sort().join(' ')).sort(), 'the drawings show another netlist');
    for (const [net, pins] of Object.entries(whole.named)) if (NETS[net]) assert.deepEqual([...pins].sort(), [...NETS[net]].sort(), 'drawn net ' + net);
    assert.deepEqual(whole.cells, Object.fromEntries(NETLIST.map(c => [c.name, c.type])), 'drawn cells');
    // The plan of the drawings: a net goes from the drawing that drives it to the drawings that read it.
    const inside = four.circuits.filter(withCells).map(c => partsOf(c).filter(p => p.key !== 'port').map(p => p.label.split(' ')[0])), drives = net => inside.findIndex(names => NETS[net].some(p => /\.[yq]$/.test(p) && names.includes(p.split('.')[0]))) + 1;
    const reads = net => inside.map((names, i) => NETS[net].some(p => !/\.[yq]$/.test(p) && names.includes(p.split('.')[0])) ? i + 1 : 0).filter(Boolean), group = k => k > 1 && k < 5 ? 'bits' : k, arrows = {};
    for (const net in NETS) for (const to of reads(net)) if (net !== 'clk' && group(to) !== group(drives(net))) (arrows[group(drives(net)) + '>' + group(to)] = arrows[group(drives(net)) + '>' + group(to)] || new Set()).add(net);
    const labels = Object.values(arrows).map(s => [...s].sort().reverse().join(', ')).concat('req').sort();
    assert.deepEqual(Object.keys(arrows).sort(), ['0>1', '0>6', '1>bits', '5>6', 'bits>1', 'bits>5']);
    assert.deepEqual(four.picture('Drawing 1 sends run_n').texts.filter(x => /^[a-z_\d]+(, |$)/.test(x) && !/ [a-z]/.test(x.replace(/, /g, ','))).sort(), labels, 'nets in the plan of the drawings');
    assert.equal(new Set([drives('q0'), ...reads('q0')]).size, 4, 'drawings that show q0');
    const corner = drawnNets(one.circuits);
    assert.deepEqual(corner.cells, { U9: 'NAND2', U10: 'NOR2', FF3: 'DFF' });
    for (const [net, pins] of Object.entries(corner.named)) { const own = Object.entries(NETS).find(([, p]) => p.includes(pins[0])); assert(pins.every(p => own[1].includes(p)) && (net.startsWith('inside') || net === own[0]), '34-1 draws ' + net + ' wrongly'); }
    // Recovery from 5, 6 and 7, and 8 pulses in 40 edges, the first after edge 5.
    for (const q of [5, 6, 7]) assert.equal(tick5.behavior(q, 0).next, 0, 'recovery from ' + q);
    const long = Array.from(tick5.run(1, 41), r => r.req).slice(2); assert.deepEqual(long.map((v, i) => v ? i + 1 : 0).filter(Boolean), [5, 10, 15, 20, 25, 30, 35, 40]);

    // 2. The flip-flop: read from the drawings, compared with the list, and run.
    assert.equal(four.circuits.length, 6); const nand = five.circuits, [ring, latch, master, slave] = nand.map(gatesOf);
    assert.equal(nand.length, 4, 'drawings with NAND gates only');
    const drawn = { ...master, ...slave };
    const either = gates => Object.fromEntries(Object.entries(gates).map(([g, from]) => [g, [...from].sort()]));      // a NAND gate does not care which input is which
    assert.deepEqual(either(drawn), either(NINE), 'the drawings show another flip-flop'); assert.equal(Object.keys(drawn).length, 9);
    runClocks(drawn, 500, 'nine gates'); runClocks(SIX, 500, 'six gates');
    assert.equal(Object.keys(SIX).length, 6); assert.deepEqual(Object.values(SIX).map(g => g.length).sort(), [2, 2, 2, 2, 2, 3]);
    let v = settle(ring, { s: 0, r: 1, Q: 0, Qn: 1 }); assert.deepEqual([v.Q, v.Qn], [1, 0]); v = settle(ring, { ...v, s: 1 }); assert.equal(v.Q, 1);
    v = settle(ring, { ...v, r: 0 }); assert.deepEqual([v.Q, v.Qn], [0, 1]); v = settle(ring, { ...v, r: 1 }); assert.equal(v.Q, 0);
    v = settle(latch, { D: 0, E: 1, s: 1, r: 1, Q: 1, Qn: 0 });
    for (let i = 0, held = 0; i < 200; i++) { const E = bit(), D = bit(); if (E !== v.E) v = settle(latch, { ...v, E }); v = settle(latch, { ...v, D }); if (E) held = D; else held = v.Q === held ? held : NaN; assert.equal(v.Q, held, 'the drawn latch'); }
    // The two timing diagrams of 34-5.
    const [E, D, Q, D4, M4, Q4] = five.waves;
    v = settle(latch, { D: 1, E: 0, s: 1, r: 1, Q: 0, Qn: 1 });
    E.forEach((e, i) => { v = settle(latch, { ...v, E: e }); v = settle(latch, { ...v, D: D[i] }); assert.equal(Q[i], v.Q, 'Q of the latch, step ' + i); });
    v = settle(NINE, { clk: 0, D: 0, clkn: 1, s1: 1, r1: 0, m: 0, mn: 1, s2: 1, r2: 1, Q: 0, Qn: 1 });
    D4.forEach((d, i) => { const clk = +(i % 4 < 2); if (i && i % 4 === 0) assert.equal(d, D4[i - 1], 'D moves at a rising edge'); v = settle(NINE, { ...v, clk, D: i ? D4[i - 1] : 0 }); v = settle(NINE, { ...v, D: d }); assert.deepEqual([M4[i], Q4[i]], [v.m, v.Q], 'm and Q in quarter ' + i); });
    assert.equal(D4.length, 24); assert.deepEqual([D4[8], D4[9], Q4[9], M4[9]], [0, 1, 0, 0], 'the short 1 after edge 3');
    // The table for the rising edge.
    const start = { clk: 1, D: 1, clkn: 1, s1: 0, r1: 1, m: 1, mn: 0, s2: 1, r2: 1, Q: 0, Qn: 1 };
    let t = start;
    rowsOf(pages[4], 'edge').forEach((row, i) => { if (i) t = step(NINE, t); assert.deepEqual(row.map(Number), [i, t.clkn, t.s1, t.m, t.s2, t.r2, t.Q, t.Qn], 'delay ' + i); assert.deepEqual([t.r1, t.mn], [1, 0]); values += 7; });
    assert.deepEqual(step(NINE, t), t, 'the table stops too early');
    {   // With Q at 1 before, the short 0 at r2 makes Qn jump for one delay. And m follows D while clk is 0, with Q waiting for the edge.
        let u = { ...settle(NINE, { ...start, clk: 0, Q: 1, Qn: 0 }), clk: 1 }; assert.equal(u.Q, 1); const qn = []; for (let k = 0; k < 6; k++) { u = step(NINE, u); qn.push(u.Qn); } assert.deepEqual(qn, [0, 1, 0, 0, 0, 0]);
        u = { ...settle(NINE, { ...start, clk: 0, D: 0, clkn: 1, s1: 1, r1: 0, m: 0, mn: 1 }), D: 1 }; const m = []; assert.deepEqual([u.m, u.Q], [0, 0]); for (let k = 0; k < 6; k++) { u = step(NINE, u); m.push(u.m); assert.equal(u.Q, 0); } assert.deepEqual(m, [0, 1, 1, 1, 1, 1]);
        u = settle(NINE, { ...u, clk: 1 }); assert.equal(u.Q, 1);
    }
    // D close to the clock edge. The gates come from the drawings. Then the chart is read back point by point.
    const NEAR = [-6, -5, -4, -3, -2, -1, 0, 1, 2], table = [0, 1].map(d => NEAR.map(k => rest(drawn, d, k))), late = [0, 1].map(d => NEAR.filter((k, i) => k < 0 && !(table[d][i].fresh && table[d][i].last <= 3)));
    const setup = Math.max(...late.flat().map(k => 1 - k)), hold = NEAR.filter(k => k >= 0).find((k, i, all) => all.slice(i).every(j => [0, 1].every(d => { const r = table[d][NEAR.indexOf(j)]; return r.last !== null && r.last <= 3 && !r.fresh; })));
    assert.deepEqual([setup, hold], [4, 1], 'setup and hold time in gate delays');
    assert.deepEqual(table.map(r => r.map(x => x.last)), [[3, 3, 3, 5, 6, null, 3, 3, 3], [3, 3, 3, 3, 3, 4, null, 3, 3]]);
    const chart = five.picture('Chart of the time').svg, top = Object.fromEntries([...chart.matchAll(/<text x="50" y="([\d.]+)"[^>]*>(\d|never)</g)].map(m => [m[2], +m[1] - 4.4]));
    const heights = ['3', '4', '5', '6', 'never'].map(k => top[k]); assert(heights.every((y, i) => !i || y < heights[i - 1]), 'order of the rows'); for (const i of [1, 2, 3]) near(heights[i - 1] - heights[i], 28, 'steps between the rows', 1e-3);
    for (const d of [0, 1]) NEAR.forEach((k, i) => {
        const want = table[d][i], tag = new RegExp(`<(circle|path)[^>]*data-mark="rest-${d}-${k}"[^>]*>`).exec(chart), at = `D to ${d} at ${k}`; assert(tag, 'no point in the chart for ' + at);
        const [x, y] = tag[1] === 'circle' ? ['cx', 'cy'].map(a => +attribute(tag[0], a)) : (([, a, b]) => [+a + 4.5, +b + 4.5])(/ d="M([\d.]+) ([\d.]+)/.exec(tag[0]));
        assert.equal(tag[1], want.last === null ? 'path' : 'circle', 'kind of point for ' + at);
        near(y, top[want.last === null ? 'never' : want.last], 'height of the point for ' + at, 1e-3); near(x, 70 + 30 * (k + 6) + (d ? 5.5 : -5.5), 'place of the point for ' + at, 1e-3);
        if (want.last !== null) assert.equal(attribute(tag[0], 'fill') === attribute(tag[0], 'stroke'), want.fresh, 'filled point for ' + at);
        values++;
    });
    const numbers = [...chart.matchAll(/<text x="([\d.]+)" y="203"[^>]*>(\d)</g)].map(m => [(+m[1] - 70) / 30 - 6, +m[2]]); assert.deepEqual(numbers, NEAR.map(k => [k, Math.abs(k)]), 'numbers under the chart');
    assert(chart.includes(`>setup: ${setup}<`) && chart.includes(`>hold: ${hold}<`), 'both times in the chart');
    assert(table.flat().every(r => r.last === null || r.fresh !== r.stale) && chart.includes('>Q takes the new D<') && chart.includes('>Q takes the old D<'), 'key of the chart');
    // The path of a new D to m. Box number n has to change n gate delays after D. Then a D that rises right at the edge.
    const way = five.picture('The path of a new D').texts.join(' '), quiet = d => settle(drawn, { clk: 0, D: 1 - d, clkn: 1, s1: 1, r1: 1, m: 0, mn: 1, s2: 1, r2: 1, Q: 0, Qn: 1 });
    const ways = [/D falls (.*) D rises/, /D rises (.*)$/].map(r => (r.exec(way) || ['', ''])[1].split(/ \d ?/).filter(Boolean)); assert.deepEqual(ways.map(w => w.length), [setup, 2], 'way of D to m: ' + way);
    ways.forEach((names, d) => { let v = { ...quiet(d), D: d }; names.forEach((g, i) => { const w = step(drawn, v); assert(w[g] !== v[g] && (g === 'm') === (i === names.length - 1), `way of D to m, D to ${d}, box ${i + 1}`); v = w; }); });
    { let v = { ...quiet(1), clk: 1, D: 1 }; const q = []; for (let k = 0; k < 10; k++) { v = step(drawn, v); q.push(v.Q); } assert.deepEqual(q, [0, 0, 0, 1, 0, 1, 0, 1, 0, 1]); assert(pages[4].includes('from the fourth gate delay on Q switches back and forth'), 'the blue cross in words'); }
    assert.deepEqual([...way.matchAll(/ (\d)(?= |$)/g)].map(m => +m[1]), [1, 2, 3, 4, 1, 2], 'numbers under the gates');
    const full = y => { const c = new RegExp(`<circle cx="172" cy="${y}"[^>]*>`).exec(chart)[0]; return attribute(c, 'fill') === attribute(c, 'stroke'); }; assert.deepEqual([full(244), full(268)], [true, false], 'circles in the key');
    // The same numbers in words.
    const count = ['no', 'one', 'two', 'three', 'four', 'five', 'six'], toQ = d => { let v = { ...settle(drawn, { ...quiet(1 - d), Q: 1 - d, Qn: d }), clk: 1 }, k = 0; while (v.Q !== d) { v = step(drawn, v); k++; } return k; };
    for (const words of [`Here it is ${count[setup]} gate delays, because a falling D has to pass ${count[setup]} gates`, `settle only after ${count[table[0][4].last]}.`, `Here it is ${count[toQ(1)]} gate delays for a 1 and ${count[toQ(0)]} for a&nbsp;0.`]) assert(pages[4].includes(words), 'a number in words: ' + words);

    // How a trace is drawn, read back from the lines.
    for (let k = 0; k < 60; k++) {
        const levels = Array.from({ length: 12 }, () => random() < 0.2 ? null : bit()), svg = four.wave(levels, { x: 20, dx: 10, y: 50, h: 12 }), back = Array(12).fill(undefined);
        for (const [, x, w] of svg.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*fill="#4a1f2b"/g)) for (let i = (x - 20) / 10; i < (+x + +w - 20) / 10; i++) back[i] = null;
        for (const [, d] of svg.matchAll(/<path d="([^"]+)"/g)) { let x = 0, y = 0; for (const [, c, a, b] of d.matchAll(/([MHV])([\d.]+)(?: ([\d.]+))?/g)) if (c === 'M') { x = +a; y = +b; } else if (c === 'V') y = +a; else { for (let i = (x - 20) / 10; i < (a - 20) / 10; i++) back[i] = y === 38 ? 1 : y === 50 ? 0 : NaN; x = +a; } }
        assert.deepEqual(back, levels, 'a trace is drawn wrongly');
    }
    assert.deepEqual([...four.lab.clock(3, { x: 10, dx: 8, y: 30, h: 10 }).matchAll(/V20 H([\d.]+)/g)].map(m => +m[1]), [14, 22, 30], 'the clock');

    // 3. The labs.
    settings += sweep(two, pages[1], 'study-34-2', (n, f, words, svg, waves, at) => {
        let bits = 1; while (Math.pow(2, bits) < n) bits++;
        const m = /^([\d.]+) MHz pulse rate, one pulse every ([\d.]+) ns\. The binary counter has (\d+) flip-flops? and (\d+) codes\. (No code is|1 code is|(\d+) codes are) unused\.$/.exec(words), left = 2 ** bits - n;
        assert(m, at + ': ' + words);
        near(+m[1], f * 1000 / n, at + ' MHz', 6e-4); near(+m[2], n / f, at + ' ns', 6e-4);
        assert.deepEqual([+m[3], +m[4], m[5].startsWith('No') ? 0 : m[6] ? +m[6] : 1], [bits, 2 ** bits, left], at);
        assert.deepEqual(waves, [Array.from({ length: 24 }, (_, i) => +(i > 0 && i % n === 0))], at + ' trace');
        const codes = [...svg.matchAll(/<rect [^>]*fill="(#1f4a5e|#101826)"/g)].map(r => r[1]); assert.equal(codes.filter(c => c === '#1f4a5e').length - 1, n, at + ' used'); assert.equal(codes.filter(c => c === '#101826').length - 1, left, at + ' unused');
        values += 5;
    });
    settings += sweep(three, pages[2], 'study-34-3', (n, held, words, svg, waves, at) => {
        const run = fourState(held, n), [q, req] = run[n], X = u => u === null ? 'X' : String(u);
        assert.deepEqual(waves, [run.map(r => r[0]), run.map(r => r[1])], at + ' traces');
        assert.equal((svg.match(/<rect [^>]*height="18" fill="none" stroke="#3b4d66"/g) || []).length, 16 - n, at + ', clocks still to come');
        const gold = [...svg.matchAll(/<rect x="40" y="(\d+)"[^>]*fill="#3a3115"/g)].map(r => +r[1]);
        if (!n) { assert.match(words, /^Before the first clock edge\./); assert.deepEqual(gold, [], at + ' line of code'); return; }
        const was = run[n - 1][0], clear = n <= held || was === 4;
        assert.deepEqual(gold, [clear ? 134 : 157], at + ' line of code');
        assert(words.startsWith(`Edge ${n}. `), at);
        if (n <= held) assert(words.includes(was === 0 ? 'q stays at 0. req is 0.' : 'q goes from X to 0. req is 0.'), at + ': ' + words);
        else if (was === null) assert(q === null && words.includes('q stays unknown and req is X.'), at + ': ' + words);
        else if (was === 4) assert(q === 0 && req === 1 && words.includes('q was 4, so it goes back to 0. At the same edge req goes to 1.'), at + ': ' + words);
        else assert(req === 0 && words.includes(`q goes from ${X(was)} to ${X(q)}. req is 0.`), at + ': ' + words);
        values += 2;
    });
    // 34-4, the 14 nets between the inputs and the flip-flops.
    const LAMPS = ['q2', 'q1', 'q0', 'reset', 'run', 'run_n', 'x10', 'n10', 'z10', 't4', 'd2', 'd1', 'd0', 'req_d'];
    settings += sweep(four, pages[3], 'study-34-4', (q, reset, words, svg, waves, at) => {
        const known = { reset: reset > 0, q0: (q & 1) > 0, q1: (q & 2) > 0, q2: (q & 4) > 0 }, want = rules(q, reset);
        const lamps = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="50" height="20" fill="(#\w+)"[^>]*><text x="([\d.]+)" y="([\d.]+)"[^>]*>([01])<\/text><text x="([\d.]+)" y="([\d.]+)"[^>]*>(\w+)<\/text>/g)];
        assert.deepEqual(lamps.map(m => m[9]), LAMPS, at + ', names of the nets');
        for (const m of lamps) { const v = +valueOf(m[9], known, NETLIST); assert.deepEqual([+m[6], m[3] === '#1f4a5e'], [v, v === 1], `${at}, net ${m[9]}`); assert(+m[4] === +m[1] + 25 && m[7] === m[4] && +m[8] > +m[2] + 20, at + ', a name under another net'); values++; }
        assert.equal(words, `The counter is at ${q} and reset is ${reset}. After the next clock edge the counter is at ${want.next} and req is\u00a0${want.req}.`, at);
        if (q > 4 && !reset) assert(valueOf('run_n', known, NETLIST), 'run_n in the unused value ' + q);
    }, { traces: false });
    assert.deepEqual(NETS.run_n.slice(1), ['U3.b', 'U5.a', 'U7.a']); assert.deepEqual(['U3', 'U5', 'U7'].map(u => NETLIST.find(c => c.name === u)).map(c => c.type + c.to), ['NOR2d0', 'NOR2d1', 'NOR2d2']);
    // 34-5. An event has a number of gate delays by which D changes ahead of the clock.
    const EVENTS = [['Rising edge with D at 1', [[0, 1]], [1, 1]], ['Rising edge with D at 0', [[0, 1], [1, 1], [0, 1], [0, 0]], [1, 0]], ['D falls while clk is 1', [[0, 1], [1, 1]], [1, 0]], ['Falling edge after D has changed', [[0, 1], [1, 1], [1, 0]], [0, 0]], ['D falls 2 delays before the rising edge', [[0, 1]], [1, 0], 2]];
    const NAMES = ['clk', 'D', 'clkn', 's1', 'r1', 'm', 'mn', 's2', 'r2', 'Q', 'Qn'];
    assert.deepEqual([...pages[4].matchAll(/id="study-34-5-e\d"[^>]*>([^<]+)</g)].map(m => decode(m[1]).replace(/&nbsp;/g, ' ')), EVENTS.map(e => e[0]), 'names on the buttons');
    settings += sweep(five, pages[4], 'study-34-5', (delays, event, words, svg, waves, at) => {
        // Eleven rows with a line for 0 in each, at the same places in every setting and at least 26 px apart on a phone, where the drawing is 344 px wide.
        const zero = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="[\d.]+" y2="\2"[^>]*data-mark="zero"/g)].map(m => +m[2]), [w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(svg).slice(1).map(Number);
        assert.deepEqual([w, h, ...zero], [360, 383, ...NAMES.map((_, i) => 28 + 32 * i)], at + ', rows of the chart'); assert(32 * 344 / w >= 26);
        const first = [...svg.matchAll(/<path d="M52 ([\d.]+)/g)].map(m => +m[1]);
        const [name, before, [clk, D], early = 0] = EVENTS[event - 1];
        let v = { clk: 0, D: 0, clkn: 1, s1: 1, r1: 0, m: 0, mn: 1, s2: 1, r2: 1, Q: 0, Qn: 1 };
        for (const [c, d] of before) v = settle(NINE, { ...v, clk: c, D: d });
        // Three gate delays ahead of the event, the event, and the delays on the slider.
        const list = [v]; for (let k = -2; k <= delays; k++) { const w = step(NINE, list.at(-1)); if (k === -early) w.D = D; if (k === 0) w.clk = clk; list.push(w); }
        assert.deepEqual(waves, NAMES.map(k => list.map(s => s[k])), at + ' traces');
        assert.deepEqual(first, NAMES.map((k, i) => zero[i] - 16 * list[0][k]), at + ', a trace in another row');
        const moved = NAMES.slice(2).filter(k => list.at(-1)[k] !== list.at(-2)[k]);
        const said = delays ? words.match(/After \d gate delays? (.*?) changes?\. Q is/) : moved.length ? words.match(/At the clock edge (.*?) changes?\. Q is still/) : words.match(/(Only the input) has moved\. Q is still/);
        assert(words.startsWith(name + '. ') && said, at + ': ' + words);
        assert.deepEqual(moved.length ? said[1].split(/, | and /) : [], moved, at + ': ' + words);
        const marks = [...svg.matchAll(/<line x1="([\d.]+)" y1="6"[^>]*stroke="(#\w+)"/g)], gold = marks.filter(m => m[2] === '#fbbf24').map(m => +m[1]); assert.equal(marks.length, 9); assert.equal(gold.length, 1, at + ', gold lines'); near(gold[0], 52 + 29.6 * (delays + 3), at + ', the gold line', 1e-3);
        assert(words.endsWith(` ${list.at(-1).Q}.`), at + ': Q');
        assert.deepEqual([...svg.matchAll(/<text[^>]*text-anchor="end"[^>]*>([^<]+)</g)].map(m => m[1]), NAMES, at + ' names');
        values += 11;
    }, { picks: EVENTS.length });
    {   // What the lab says about the fifth event: Q goes to 1 after two gate delays and back after six.
        const q = Array.from(five.lab.nandFlop(5).list, v => v.q); assert.deepEqual(q, [0, 0, 1, 1, 1, 1, 0]);
    }

    // 4. Tables, pictures with values, listings, and the numbers in the panels of the map.
    const says = id => one.lab.panel(Array.from(one.lab.FLOW).find(f => f.id === id)), flops = NETLIST.filter(c => c.type === 'DFF').length;
    for (const [id, s] of [['synthesis', `${NETLIST.length} cells and ${Object.keys(NETS).length} nets`], ['arch', `${flops - 1} flip-flops plus 1 for req`], ['clock-tree', `the ${flops} flip-flops`], ['place', `each of the ${NETLIST.length} cells`], ['logic-check', `all ${2 ** 4} input cases`], ['chip', `a pulse every ${5 / 1} ns`]]) assert(says(id).includes(s), `the panel of ${id} does not say "${s}"`);
    const trace = fourState(2, 8);
    rowsOf(pages[2], 'trace').forEach((r, i) => { const n = i + 1, [was] = trace[i], [q, req] = trace[n]; assert.deepEqual(r, [String(n), String(+(n <= 2)), was === null ? 'X' : String(was), n <= 2 || was === 4 ? 'Set to 0' : 'Plus 1', String(q), String(req)], 'edge ' + n); });
    assert.equal(rowsOf(pages[2], 'trace').length, 8);
    const spec = open(lab, pages[1]).waves[0]; assert.deepEqual(spec, fourState(2, 14).slice(1).map(r => r[1]), '34-2, the specification as a timing diagram');
    const states = open(lab, pages[2]).waves.slice(0, 3); assert.deepEqual(states, [[0, 1, 2, 3, 4, 0, 1, 2, 3], Array(9).fill(null), trace.map(r => r[0])], '34-3, two states and four states');
    [0, 1, 2, 3, 4, 0].forEach((s, i) => {
        const p = two.pictures.filter(x => x.title.startsWith('State '))[i], digits = p.texts.filter(x => /^[01]$/.test(x)).join('');
        assert.equal(digits, s.toString(2).padStart(3, '0') + +(i === 5) + [0, 1, 2, 3, 4].map(b => +(b === s)).join('') + +(i === 5), 'both structures, picture ' + (i + 1));
    });
    assert.deepEqual(two.picture('Output of the program').texts.filter(x => /^\d+$/.test(x)).map(Number), Array.from({ length: 12 }, (_, i) => [i + 1, +((i + 1) % 5 === 0)]).flat(), 'output of the model');
    assert(pages[1].includes('<code>for edge in range(1, 13):\n    print(edge, int(edge % 5 == 0))</code>'), 'the model has other lines than the ones that were run');
    const again = one.picture('The boxes that run again').svg; for (const [k, n] of [['A', 2], ['B', 5], ['C', 13]]) assert.equal(again.split(`data-mark="again-${k}"`).length - 1, n, 'strip ' + k);
    assert.deepEqual(one.picture('The 14 cells').texts.sort(), NETLIST.map(c => c.name).sort(), 'placed cells');
    // The lines beside each other are lines of the three listings.
    const squeeze = s => s.replace(/\s+/g, ''), code = ['chip-verilog', 'chip-sv', 'chip-vhdl'].map(id => squeeze(listing(pages[2], id)));
    const beside = ['The line for the rising clock edge', 'The line that sets the counter to 0', 'The line that adds 1', 'The line for the pulse'].map(three.picture);
    beside.forEach(p => { let k = -1; for (const s of p.texts) if (/^(Verilog|SystemVerilog|VHDL)$/.test(s)) k++; else assert(code[k].includes(squeeze(s)), 'not in the listing: ' + s); assert.equal(k, 2); });
    let lines = 0;
    pages.forEach((html, i) => { for (const [, body] of html.matchAll(/<pre class="code-block"[^>]*><code>([\s\S]*?)<\/code>/g)) for (const line of decode(body).split('\n')) { assert(line.length <= 44, `34-${i + 1}, ${line.length} characters: ${line}`); lines++; } });
    near(2 ** 64 / 1e9 / (365.25 * 24 * 3600), 585, 'years for 64 inputs', 1e-3); assert(pages[2].includes('about 585 years'));

    // The practice answers and the letters of the choices.
    const codes = n => { let b = 1; while (2 ** b < n) b++; return b; }, first = held => fourState(held, 30).findIndex(r => r[1] === 1);
    const depth = net => { const c = NETLIST.find(x => x.to === net); return net === 'q0' ? 0 : !c || c.type === 'DFF' ? -Infinity : 1 + Math.max(...c.from.map(depth)); };
    const answers = { '34-1-p1': 14 - 4 + 1, '34-1-p2': 1000 / 5, '34-1-p3': 5 * 1000 / 400, '34-2-p1': codes(10) + 1, '34-2-p2': 2 ** codes(20) - 20, '34-2-p3': 100 / 8, '34-3-p1': first(3), '34-3-p2': fourState(1, 61).slice(2).filter(r => r[1]).length, '34-3-p3': 2 ** (6 + 2), '34-4-p1': NETS.q1.length, '34-4-p2': depth('req_d'), '34-4-p3': nextOf(change('U4', { type: 'XOR2' }), 3), '34-5-p1': 4 * Object.keys(NINE).length * 4, '34-5-p2': table[0][0].last * 20, '34-5-p3': setup * 20 };
    const tasks = Object.assign({}, ...P.map(p => p.tasks));
    assert.deepEqual(Object.keys(tasks).sort(), Object.keys(answers).map(k => 'study-' + k).sort(), 'practice questions');
    for (const [k, want] of Object.entries(answers)) { const q = tasks['study-' + k]; near(q.expected, want, 'answer of ' + k); assert(q.tolerance <= 0.05 && q.hint && q.solution.includes(String(want)), k + ' needs a hint, a solution with the result and a narrow limit'); }
    assert.equal(first(4), 9); assert(pages[2].replace(/&nbsp;/g, ' ').includes('That is edge 4 + 5 = 9.'));
    assert.deepEqual(pages.map(h => [...h.matchAll(/data-answer="(\w)"/g)].map(m => m[1]).join('')), ['bc', 'ca', 'db', 'cd', 'bd'], 'right options');
    checkText(pages, P, 1);
    return { settings, values, lines, answers: Object.keys(answers).length };
}

const { settings, values, lines, answers } = check(), cells = checkCells();

// Wrong netlists that a check must tell apart: XOR in place of XNOR, and a shortcut that forgets the unused codes.
assert.deepEqual(wrongRows(change('U4', { type: 'XOR2' })), [0, 1, 2, 3]);
assert.deepEqual(wrongRows(NETLIST.filter(c => c.name !== 'U9').map(c => c.name === 'U10' ? { ...c, from: ['reset', 'q2_n'] } : c).concat({ name: 'U9', type: 'INV', from: ['q2'], to: 'q2_n' })), [5, 6, 7]);

// The model of 34-2 prints a 1 where 5 divides the number of the edge. The RTL of 34-3 gives the same list. With a wrong
// number in the RTL the lists differ from edge 4 on. A model copied from that RTL has the same mistake and shows nothing.
{
    const model = Array.from({ length: 12 }, (_, i) => +((i + 1) % 5 === 0)), text = listing(PAGES[2], 'chip-verilog');
    const pulses = run => { let q = 0; return model.map(() => { const r = run(q, 0); q = r.next; return r.req; }); }, wrong = text.replace("(q == 3'd4)", "(q == 3'd3)");
    assert.notEqual(wrong, text); assert.deepEqual(pulses(rtlOf(text, false)), model, 'the RTL and the model');
    const list = pulses(rtlOf(wrong, false)); assert.equal(list.findIndex((v, i) => v !== model[i]) + 1, 4);
    const copy = (q, reset) => { const count = reset || q > 3 ? 0 : q + 1; return { next: count, req: +(!reset && q === 3) }; }; assert.deepEqual(pulses(copy), list);
}

// Planted mistakes in a copy of the shared script or of a lesson.
let planted = 3;
const swap = (text, from, to) => { assert.equal(text.split(from).length, 2, 'planted mistake not placed: ' + from); return text.replace(from, () => to); };
const lab = (from, to, why) => { assert.throws(() => check(swap(LAB, from, to)), why, 'not refused: ' + to); planted++; };
const page = (n, from, to, why) => { assert.throws(() => check(LAB, PAGES.map((h, i) => i === n - 1 ? swap(h, from, to) : h)), why, 'not refused: ' + to); planted++; };
lab("['U4', 'XNOR2',", "['U4', 'XOR2',", /cells in chip-lab/);
lab("['U9', 'NAND2', ['q2', 'z10'], 't4']", "['U9', 'NAND2', ['q1', 'z10'], 't4']", /cells in chip-lab/);
lab('XNOR2: (a, b) => 1 - (a ^ b)', 'XNOR2: (a, b) => a ^ b', /row reset/);
lab('next: reset || q > 3 ? 0 : q + 1', 'next: reset || q === 4 ? 0 : q + 1', /row reset 0, q [567]/);
lab('+(q === 4), line', '+(q === 3), line', /Expected values|traces|timing diagram/);
lab("s2: ['m', 'clk']", "s2: ['mn', 'clk']", /filled point/);
lab('const at = r.v ? y - h : y;', 'const at = r.v ? y : y - h;', /drawn wrongly/);
page(1, "expected: 11, unit: 'boxes'", "expected: 10, unit: 'boxes'", /answer of 34-1-p1/);
page(2, 'Math.ceil(Math.log2(n))', 'Math.floor(Math.log2(n)) + 1', /study-34-2 at 2 and/);
page(2, 'i % n === 0', 'i % n === 1', /trace/);
page(3, "if (reset || q[2]) q &lt;= 3'd0;", "if (reset || q[1]) q &lt;= 3'd0;", /chip-verilog: q 2/);
page(3, "if reset = '0' and q = 4 then", "if reset = '0' and q = 5 then", /chip-vhdl: q 4/);
page(3, "if (reset || q[2]) q &lt;= '0;", "if (q[2]) q &lt;= '0;", /chip-sv: q 0, reset 1/);
page(3, '<td>7</td><td>0</td><td>4</td><td>Set to 0</td><td>0</td><td>1</td>', '<td>7</td><td>0</td><td>4</td><td>Set to 0</td><td>0</td><td>0</td>', /edge 7/);
page(3, ": was.q === 4 ?", ": was.q === 3 ?", /study-34-3 at/);
page(3, "key === now.line", "key !== now.line", /line of code/);
page(3, "['else  q <= q + 3\\'d1;'], ['else  q <= q + 3\\'d1;'], ['else', '  q <= q + 1;']", "['else  q <= q + 3\\'d2;'], ['else  q <= q + 3\\'d1;'], ['else', '  q <= q + 1;']", /not in the listing/);
page(3, '    req &lt;= !reset &amp;&amp; (q == 3\'d4);\n  end\nendmodule</code></pre></details>', '    req &lt;= !reset &amp;&amp; (q == 3\'d4);   // the pulse\n  end\nendmodule</code></pre></details>', /clocked block|characters/);
page(4, '<td>U9</td><td>NAND2</td><td>q2, z10</td>', '<td>U9</td><td>NAND2</td><td>q1, z10</td>', /table of cells/);
page(4, '<td>U2.y, U3.b, U5.a, U7.a</td><td>4</td>', '<td>U2.y, U3.b, U5.a, U7.a</td><td>3</td>', /number of pins on run_n/);
page(4, "from(155, 20, 'q2')", "from(155, 20, 'q1')", /another netlist/);
page(4, "bitDrawing('xnor_gate', 'U4'", "bitDrawing('nor_gate', 'U4'", /drawn cells/);
page(4, "'q1', 'x10', 'The XNOR", "'q1', 'n10', 'The XNOR", /stands at another wire/);
page(4, "name(178, 136, 't4')", "name(178, 136, 'req_d')", /plan of the drawings/);
page(4, "v[n] ? '#1f4a5e' : '#101826'", "v[n] ? '#101826' : '#1f4a5e'", /study-34-4 at 0 and 0, net q2/);
page(4, "'run', 'run_n', 'x10', 'n10', 'z10', 't4'", "'run', 'run_n', 'n10', 'x10', 'z10', 't4'", /names of the nets/);
page(4, "expected: 6, unit: ''", "expected: 4, unit: ''", /answer of 34-4-p3/);
page(5, "latch(['s2', 'r2', 'Q', 'Qn', 'm', 'clk', 'Q']", "latch(['s2', 'r2', 'Q', 'Qn', 'mn', 'clk', 'Q']", /another flip-flop/);
page(5, '<td>2</td><td>0</td><td>1</td><td>1</td><td>0</td><td>1</td><td>1</td><td>1</td>', '<td>2</td><td>0</td><td>1</td><td>1</td><td>0</td><td>1</td><td>0</td><td>1</td>', /delay 2/);
page(5, 'M.push(high ? (i ? M[i - 1] : 0) : d)', 'M.push(d)', /m and Q in quarter/);
page(5, 'now[k] !== was[k]', 'now[k] !== before[0][k]', /study-34-5 at/);
page(5, 'k === t ? K.warn : k ? K.faint : K.soft', 'k === t - 1 ? K.warn : k ? K.faint : K.soft', /the gold line|gold lines/);
lab("early: 2, after: [1, 0]", "early: 3, after: [1, 0]", /study-34-5 at/);
lab('run[run.length - 1].q === d)', 'run[run.length - 1].q !== d)', /filled point/);
lab('Math.max(...runs.map(run', 'Math.min(...runs.map(run', /height of the point|kind of point/);
page(5, "ROW = { 3: 170, 4: 142, 5: 114,", "ROW = { 3: 170, 5: 142, 4: 114,", /order of the rows/);
page(5, "'hold: 1'", "'hold: 2'", /both times in the chart/);
page(5, "'Q takes the old D'", "'Q keeps the old value'", /key of the chart/);
page(5, "['s1', 'r1', 'mn', 'm']", "['s1', 'mn', 'r1', 'm']", /way of D to m/);
page(5, "['s1', 'm'], K.wire", "['s1', 'mn', 'm'], K.wire", /way of D to m/);
page(5, 'x + 20, y + 47, i + 1,', 'x + 20, y + 47, i + 2,', /numbers under the gates/);
page(5, 'dot(172, 268, K.text, false)', 'dot(172, 268, K.text, true)', /circles in the key/);
page(5, 'has to pass four gates', 'has to pass three gates', /a number in words/);
page(5, 'settle only after six.', 'settle only after five.', /a number in words/);
page(5, "expected: 80, unit: 'ps'", "expected: 60, unit: 'ps'", /answer of 34-5-p3/);
page(5, 'row = 32,', 'row = 20,', /rows of the chart/);
page(5, "{ x, dx, y: Y(i), h: 16,", "{ x, dx, y: Y(i) + (i === 5 ? 32 : 0), h: 16,", /a trace in another row/);
page(5, 'event = i + 1; drawGates();', 'event = 5 - i; drawGates();', /the button that is marked/);
page(5, 'aria-pressed="false">D falls while clk&nbsp;is&nbsp;1<', 'aria-pressed="false">D rises while clk&nbsp;is&nbsp;1<', /names on the buttons/);
page(5, 'max="6" step="1" value="1"', 'max="6" step="1" value="0"', /opens almost empty|another sentence/);
page(3, 'length: 16 - n }', 'length: 15 - n }', /clocks still to come|Invalid array length/);
page(5, 'm&nbsp;=&nbsp;1', 'm = 1', /can break a line/);
page(1, '14\\u00a0−\\u00a04\\u00a0+', '14 − 4 +', /can break a line/);
page(2, '<li>Codes 5, 6 and 7 are easy', '<li>They are easy', /the mistakes open with/);
lab("'14 cells and 16 nets', 'box 8'", "'14 cells and 15 nets', 'box 8'", /the panel of synthesis/);
page(5, "expected: 144, unit: 'transistors'", "expected: 36, unit: 'transistors'", /answer of 34-5-p1/);
page(5, 'data-kind="predict" data-answer="b"', 'data-kind="predict" data-answer="d"', /right options/);
{   // The six-gate circuit without its third input lets D through while the clock is high.
    assert.throws(() => runClocks({ ...SIX, c: ['clk', 'e'] }, 500, 'six gates'), /Q is wrong|do not settle/); planted++;
}
// The same for lessons 34-6 to 34-8.
const lab2 = (from, to, why) => { assert.throws(() => checkCells(swap(LAB, from, to), CELLS, 4), why, 'not refused: ' + to); planted++; };
const page2 = (n, from, to, why) => { assert.throws(() => checkCells(LAB, CELLS.map((h, i) => i === n - 6 ? swap(h, from, to) : h), 4), why, 'not refused: ' + to); planted++; };
// The patterns of the layers.
lab2("color: '#ffa3b1', hatch: [5, 1] }", "color: '#ffa3b1' }", /only in its color/);
lab2('hatch: [8, -1]', 'hatch: [8, 1]', /only in its color/);
// Transistors as switches.
lab2("v[f[2]] === (f[1] === 'n' ? 1 : 0)", "v[f[2]] === (f[1] === 'n' ? 0 : 1)", /values in the drawing/);
lab2("['PA', 'p', 'A', 145, 80], ['PB', 'p', 'B', 145, 160]", "['PA', 'p', 'B', 145, 80], ['PB', 'p', 'B', 145, 160]", /name of a transistor/);
lab2("[[100, 295], [100, 305]]", "[[100, 295], [100, 302]]", /an open pin/);
lab2("(y ? 'VDD' : 'ground') + ', so Y is", "(y ? 'ground' : 'VDD') + ', so Y is", /the first sentence of the lab/);
lab2('used = high.length ? high : low, y =', 'used = high.length ? high.slice(1) : low, y =', /marked path/);
page2(6, "join('')] = now.y;", "join('')] = 1 - now.y;", /the boxes/);
page2(6, "v = { A: 0, B: 0, C: 0 }; tried = {}; show(); });", "v = { A: 0, B: 0, C: 0 }; show(); });", /boxes after a reset/);
page2(6, "[1, 0, 'This time PB", "[0, 1, 'This time PB", /order of the four cases/);
page2(6, '<td>NOR</td><td>in series</td><td>in parallel</td>', '<td>NOR</td><td>in parallel</td><td>in series</td>', /table of the networks/);
page2(6, 'Four PMOS are in parallel and four NMOS in series', 'Four PMOS are in parallel and four NMOS in a row', /instead of "in series"/);
page2(6, 'with width&nbsp;2 and a PMOS with width&nbsp;4', 'with width&nbsp;2 and a PMOS with width&nbsp;2', /34-6 does not say/);
page2(6, 'cases 000, 010 and 100', 'cases 000, 001 and 100', /34-6 does not say/);
page2(6, '<td>NOR</td><td>1</td><td>4</td><td>5 fF</td>', '<td>NOR</td><td>1</td><td>2</td><td>3 fF</td>', /table of the widths/);
page2(6, "['NOR', [4, 4]]", "['NOR', [2, 2]]", /Paths from Y to VDD/);
page2(6, 'const tau = C.delay(\'NAND2\', 1, 4 *', 'const tau = C.delay(\'NAND2\', 1, 3 *', /the dot in the chart/);
page2(6, "expected: 160, unit: 'ps'", "expected: 180, unit: 'ps'", /answer of 34-6-p3/);
page2(6, "expected: 7, unit: 'fF'", "expected: 5, unit: 'fF'", /answer of 34-6-p2/);
page2(6, 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="a"', /right options/);
// Layouts and cuts.
lab2("['contact', 12, 14, 14, 16], ", '', /the transistors/);
lab2("['poly', 8, 4, 10, 21]", "['poly', 8, 4, 11, 21]", /W and L/);
lab2("['metal1', 11, 13, 33, 17]", "['metal1', 6, 13, 33, 17]", /the transistors/);
lab2('wp = nor ? 24 : 12', 'wp = nor ? 18 : 12', /W and L of/);
lab2('[0, 2].forEach(i => column(i, 12, 24))', '[0, 1, 2].forEach(i => column(i, 12, 24))', /joins nothing/);
lab2("pins[2] = ['B', 4, 27]; pins.push(['A', 12, 27]", "pins[2] = ['A', 4, 27]; pins.push(['B', 12, 27]", /square \d+,\d+, place 1/);
lab2('poly(x) ? 14 : 0.01', 'poly(x) ? 0.01 : 0.01', /foot of a contact/);
lab2("(well(x) ? 'p+' : 'n+')", "(well(x) ? 'n+' : 'p+')", /n\+ and p\+/);
lab2('if (stage >= 2) for (const [a, b] of runs(x => !active(x)))', 'if (stage >= 3) for (const [a, b] of runs(x => !active(x)))', /step 2, the cut/);
lab2("['contact', 7, h - 16, 9, h - 14], ", "['contact', 3, h - 16, 5, h - 14], ", /joins nothing/);
lab2("['metal1', 6, h - 23, 10, h]", "['metal1', 6, h - 23, 10, h - 7]", /the tap cell/);
page2(7, 'spot(4, 35, 20, 31, 28)', 'spot(4, 33, 20, 31, 28)', /the four marks/);
page2(7, 'upto: stage < 4 ? stage : stage - 1', 'upto: stage', /step 4, the layer contact/);
page2(7, "[[5, 'GND'], [22, 'Y'], [39, 'VDD']]", "[[5, 'GND'], [22, 'VDD'], [39, 'Y']]", /another piece of metal/);
page2(7, "[31.5, 19, 'p+']", "[31.5, 19, 'n+']", /label for the doping/);
page2(7, "s, hot: 'Y' })", "s, hot: 'A' })", /gold edge/);
page2(7, "['contact', 6, 4, 8, 6], metal]", 'metal]', /Metal 1 crosses polysilicon with a/);
page2(7, "at => at.fet === 'PA'", "at => at.fet === 'NA'", /place 2/);
page2(7, "has(at, 'contact') && has(at, 'metal1').net === 'Y'", "has(at, 'contact') && has(at, 'metal1').net !== 'Y'", /place 3/);
page2(7, '(cell.h - at[1] - 0.5) * s', '(cell.h - at[1] - 2.5) * s', /place|marker|a tap on/);
page2(7, 'task = 0; found = new Set(); go(12, 2);', 'task = 0; found = new Set(); go(14, 2);', /marker after a reset|first sentence|place 1/);
page2(7, "say(5, 24.4, 'B'), say(13, 24.4, 'A')", "say(5, 24.4, 'A'), say(13, 24.4, 'B')", /name of an input/);
page2(7, '<tr><td>3 polysilicon</td>', '<tr><td>3 metal 1</td>', /table of the layers/);
page2(7, "['poly', 41, 2, 43, 25]", "['poly', 35, 2, 37, 25]", /answer of 34-7-p1/);
page2(7, "['poly', 8, 1, 12, 13]", "['poly', 8, 1, 13, 13]", /answer of 34-7-p2/);
page2(7, "['poly', 8, 1, 12, 13]", "['poly', 8, 0, 12, 14]", /hides the grid lines/);
page2(7, 'A.line(X(15), Y(0) + 9, X(3), Y(0) + 9,', 'A.line(X(3), Y(0) + 9, X(15), Y(0) + 9,', /from the drain to the source/);
page2(7, "'source', { size: 13 }), A.text(X(12.5), Y(9) - 8, 'drain'", "'drain', { size: 13 }), A.text(X(12.5), Y(9) - 8, 'source'", /names of source and drain/);
page2(7, 'the strip the short way', 'the strip the long way', /34-7 does not say/);
page2(7, 'is 6 squares here', 'is 8 squares here', /34-7 does not say/);
page2(7, 'can be 15 shapes', 'can be 19 shapes', /34-7 does not say/);
// Cells and the library.
lab2('NOR2: { cin: 5', 'NOR2: { cin: 4', /the library in chip-lab/);
lab2('NAND2: { cin: 4, own: 6', 'NAND2: { cin: 4, own: 4', /the dot in the chart/);
lab2('kohm / size * (LIBRARY[type].own * size + load)', 'kohm / size * (LIBRARY[type].own + load)', /a line at/);
lab2('out.w += c.w;', 'out.w += c.w + 1;', /the row, step 2|end of the cells|joins nothing/);
page2(8, "cells = ['INV', 'NAND2', 'NOR2'],", "cells = ['INV', 'NOR2', 'NAND2'],", /the row, step 3, NAND2/);
page2(8, "TYPES = ['INV', 'FILL', 'NAND2', 'TAP']", "TYPES = ['INV', 'FILL', 'NAND2', 'FILL']", /The same row/);
page2(8, "two = C.cell('INV2')", "two = C.cell('NAND2')", /inverter 2×/);
page2(8, '<tr><td>NAND2</td><td>3</td><td>4 fF</td><td>6 fF</td>', '<tr><td>NAND2</td><td>3</td><td>4 fF</td><td>4 fF</td>', /table of the library/);
page2(8, '<tr><td>4×</td><td>5</td>', '<tr><td>4×</td><td>8</td>', /table of the strengths/);
page2(8, "tried = new Set(), last = null;", "tried = new Set([8]), last = 48;", /the bars at the start/);
page2(8, 'LIMIT = 400;', 'LIMIT = 390;', /the limit: 390/);
page2(8, 'C.LIBRARY.INV.cin * k), C.delay', 'C.LIBRARY.INV.cin), C.delay', /study-34-8 at/);
page2(8, 'A.rect(X(a), y, b * 0.21, 20', 'A.rect(X(0), y, b * 0.21, 20', /where the second bar begins/);
page2(8, '[25.4, 180.8]', '[25.4, 150.8]', /inv_1, a delay/);
page2(8, '[12.9, 76]', '[19.9, 76]', /inv_2, a load/);
page2(8, 'cover 36 of 1,280 squares', 'cover 26 of 1,280 squares', /34-8 does not say/);
page2(8, "expected: 180, unit: 'ps'", "expected: 360, unit: 'ps'", /answer of 34-8-p1/);
page2(8, "expected: 20, unit: 'fF'", "expected: 32, unit: 'fF'", /answer of 34-8-p2/);
page2(8, "expected: 7, unit: 'cells'", "expected: 8, unit: 'cells'", /answer of 34-8-p3/);
page2(8, 'data-kind="predict" data-answer="b"', 'data-kind="predict" data-answer="d"', /right options/);
page2(8, '<p>The gates of a chip come', '<p>This lesson is about cells. The gates of a chip come', /an opening like the others/);
page2(8, "y + 18 * s + 4.5, 'n+'", "y + 18 * s + 4.5, 'p+'", /the doping of the tap cell/);
page2(8, 'A.circle(X(x2, 12), Y(39)', 'A.circle(X(x2, 20), Y(39)', /has to end on Y/);
page2(8, '30&nbsp;fF&nbsp;=&nbsp;300&nbsp;ps', '24&nbsp;fF&nbsp;=&nbsp;240&nbsp;ps', /34-8 does not say/);
page2(8, '240&nbsp;ps or 256&nbsp;ps', '290&nbsp;ps or 256&nbsp;ps', /34-8 does not say/);

console.log(`PASS - module 34: 14 cells and 16 nets in the tables, in 6 drawings and in 3 HDL texts over 16 cases, a flip-flop read from its drawing over 500 clocks, setup and hold time from 18 runs, ${settings} lab settings, ${values} values, ${answers} answers, ${lines} lines of code. Lessons 34-6 to 34-8: ${cells.states} states of drawn gates and labs, ${cells.layouts} layouts read back from their pictures, ${cells.values} values, ${cells.answers} answers. ${planted} planted mistakes refused.`);
