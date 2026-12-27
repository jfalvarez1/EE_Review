'use strict';
// Module 34, lessons 34-1 to 34-5, worked out a second time. No expected value comes from assets/chip-lab.js.
// 1. The counter tick5: its rules, the netlist below, the netlist in chip-lab.js, both tables and all drawings agree.
//    The Verilog, SystemVerilog and VHDL text are read line by line and compared with the gates in all 16 input cases.
// 2. The flip-flop from nine NAND gates is taken from the two drawings and run over 500 random clocks, then
//    a circuit from six gates as well. The latch and its two free gates are run in the same way.
//    D then changes at nine moments around the clock edge. That gives the setup time, the hold time and the chart.
// 3. Every setting of the four labs: the sentence, the traces or the values, and the labels.
// 4. The tables, the pictures with values, the listings, the practice answers and the choices.
// Planted mistakes have to be refused.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const { netsOf, partsOf } = require('./drawn-circuit');

const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r/g, '');
const LAB = read('assets/chip-lab.js'), MODELS = read('assets/component-models.js'), PAGES = [1, 2, 3, 4, 5].map(n => read(`lessons/module-34/lesson-0${n}.html`));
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
        assert.deepEqual(faults(svg), [], at);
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
    // 5. The text. No line break inside a sum or between a name and its value, and no list of mistakes that opens each time with the same word.
    pages.forEach((html, i) => {
        const text = html.replace(/<script>[\s\S]*$/, '').replace(/<pre[\s\S]*?<\/pre>/g, '').replace(/&nbsp;/g, '\u00a0').replace(/<[^>]+>/g, ''), own = Object.values(P[i].tasks).flatMap(q => [q.question, q.hint, q.solution]);
        for (const s of [text, ...own]) assert(!/[^\s] [=×÷−+] [^\s]/.test(s), `34-${i + 1} can break a line in "${(/.{0,20}[^\s] [=×÷−+] [^\s].{0,20}/.exec(s) || [''])[0]}"`);
        const list = [.../<h3>Mistakes people make<\/h3>\s*<ul>([\s\S]*?)<\/ul>/.exec(html)[1].matchAll(/<li>(\S+)/g)].map(m => m[1]);
        assert(list.length === 3 && new Set(list).size === 3 && !list.includes('They'), `34-${i + 1}: the mistakes open with ${list.join(', ')}`);
    });
    return { settings, values, lines, answers: Object.keys(answers).length };
}

const { settings, values, lines, answers } = check();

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

console.log(`PASS - module 34: 14 cells and 16 nets in the tables, in 6 drawings and in 3 HDL texts over 16 cases, a flip-flop read from its drawing over 500 clocks, setup and hold time from 18 runs, ${settings} lab settings, ${values} values, ${answers} answers, ${lines} lines of code. ${planted} planted mistakes refused.`);
