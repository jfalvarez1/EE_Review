#!/usr/bin/env node
'use strict';
// Solves a circuit drawing with transistors, from its own labels and wires: at rest, and over time with large signals.
//
//   const c = circuit(spec, { ports, npn, nmos })
//   c.rest()                                { at(x, y), through: { R1: amps }, base: { Q1: amps }, supply: { '12 V': amps } }
//   c.wave(label, t => volts, time, dt, ...points)    the voltages at those points over time, starting from rest
//
// `ports` gives the voltage of a port or of a supply whose label has no number. `null` is a port that nothing drives.
// The two transistor models are the ones a reader meets:
//   npn   SILICON   exponential junctions and base current, close to a 2N3904 at room temperature. { ...SILICON, beta: 100 } changes one figure.
//         HAND      the rules for paper: VBE is 0.7 V, VCE(sat) is 0.2 V, and no base current in the active region.
//                   { ...HAND, beta: 100 } adds the base current.
//   nmos  { k, vth }  ID = ½ k (VGS − Vth)², and the triode region below VGS − Vth.   { ohms }  a switch that is on.
//
// Run by itself, it checks itself against circuits with a known answer.
const assert = require('node:assert/strict');
const { pinsOf } = require('./check-diagram-nets');

const SILICON = { is: 4.67e-15, beta: 176, reverse: 1, vt: 0.02585 };
const HAND = { hand: true };
const SIZE = { MΩ: 1e6, kΩ: 1e3, Ω: 1, µF: 1e-6, nF: 1e-9, pF: 1e-12 };
const valueOf = (p, title) => { const m = String(p.value).match(/^([\d.]+) (MΩ|kΩ|Ω|µF|nF|pF)$/); assert(m, `no value for ${p.key} ${p.label || ''} in: ${title}`); return +m[1] * SIZE[m[2]]; };
const volts = label => { const m = String(label).match(/^\+?([\d.]+) V$/); return m ? +m[1] : undefined; };

function solve(M, title) {
    const n = M.length;
    for (let c = 0; c < n; c++) {
        let best = c;
        for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[best][c])) best = r;
        assert(Math.abs(M[best][c]) > 1e-300, 'the drawing has no single solution: ' + title);
        [M[c], M[best]] = [M[best], M[c]];
        for (let r = c + 1; r < n; r++) if (M[r][c]) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    const x = Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
    return x;
}

function circuit(spec, { ports = {}, npn = SILICON, nmos } = {}) {
    const parent = new Map(), find = a => { if (!parent.has(a)) parent.set(a, a); while (parent.get(a) !== a) a = parent.get(a); return a; }, join = (a, b) => parent.set(find(a), find(b)), at = (x, y) => x + ',' + y;
    const parts = spec.parts.map(p => ({ ...p, pins: pinsOf(p) }));
    const on = ([x, y], a, b) => Math.abs((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) < 1e-9 && x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]) && y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1]);
    const points = [...parts.flatMap(p => p.pins.map(q => [q.x, q.y])), ...spec.wires.flatMap(w => [w[0], w[w.length - 1]]), ...(spec.dots || [])];
    for (const w of spec.wires) for (let k = 1; k < w.length; k++) { join(at(...w[k - 1]), at(...w[k])); for (const p of points) if (on(p, w[k - 1], w[k])) join(at(...p), at(...w[k])); }
    for (const p of parts) if (p.key === 'ground') join(at(p.pins[0].x, p.pins[0].y), 'ground');

    const two = [], sources = [], bipolar = [], mos = [], diodes = [];
    for (const p of parts) {
        const net = p.pins.map(q => find(at(q.x, q.y))), pin = name => net[p.pins.findIndex(q => q.name === name)];
        if (p.key === 'ground') continue;
        if (p.key === 'port' || p.key === 'vcc') {
            const V = ports[p.label] !== undefined ? ports[p.label] : volts(p.label);
            assert(V !== undefined, `nothing says what ${p.label} is at in: ${spec.title}`);
            if (V !== null) sources.push({ a: net[0], b: 'ground', V, label: p.label });
        } else if (p.key === 'battery') sources.push({ a: pin('plus'), b: pin('minus'), V: volts(p.label), label: p.label });
        else if (p.key === 'resistor' || p.key === 'inductor') two.push({ a: net[0], b: net[1], R: valueOf(p, spec.title), label: p.label });
        else if (p.key === 'capacitor') two.push({ a: net[0], b: net[1], C: valueOf(p, spec.title), label: p.label });
        else if (p.key === 'diode') diodes.push({ a: pin('anode'), b: pin('cathode') });
        else if (p.key === 'npn') bipolar.push({ b: pin('base'), c: pin('collector'), e: pin('emitter'), label: p.label });
        else if (p.key === 'nmos') { assert(nmos, 'a MOSFET that nothing describes in: ' + spec.title); mos.push({ g: pin('gate'), d: pin('drain'), s: pin('source'), label: p.label }); }
        else throw Error(`cannot solve a ${p.key} in: ${spec.title}`);
    }
    const zero = find('ground'), clean = n => find(n) === zero ? null : find(n);
    const names = [...new Set([...two, ...sources, ...diodes].flatMap(e => [e.a, e.b]).concat(bipolar.flatMap(q => [q.b, q.c, q.e]), mos.flatMap(q => [q.g, q.d, q.s])).map(clean))].filter(Boolean);
    const N = names.length, row = n => names.indexOf(clean(n));

    // The rules for paper are the exponential with a very small VT. At 0.7 V and at 0.5 V the two junctions carry `knee`,
    // which starts at 1 mA and is then set to the current that was found. So VBE comes out as 0.7 V.
    const knee = new Map(bipolar.map(q => [q, { f: 1e-3, r: 1e-3 }]));
    const model = vt => npn.hand ? { vt, forward: (v, q) => Math.exp((v - 0.7) / vt) * knee.get(q).f, back: (v, q) => Math.exp((v - 0.5) / vt) * knee.get(q).r, bf: npn.beta || 1e9, br: 1 } : { vt, forward: v => npn.is * (Math.exp(v / vt) - 1), back: v => npn.is * (Math.exp(v / vt) - 1), bf: npn.beta, br: npn.reverse };

    // Newton steps from the guess X. `memory` turns a capacitor into a conductance and a current, `scale` ramps the supplies.
    function settle(X, vt, value, memory, scale = 1) {
        const m = model(vt), n = N + sources.length, V = (X, net) => { const r = row(net); return r < 0 ? 0 : X[r]; };
        for (let turn = 0; turn < 3000; turn++) {
            const M = Array.from({ length: n }, () => Array(n + 1).fill(0)), put = (r, c, v) => { if (r >= 0 && c >= 0) M[r][c] += v; }, feed = (net, i) => { const r = row(net); if (r >= 0) M[r][n] += i; };
            const conduct = (a, b, g) => { const i = row(a), j = row(b); put(i, i, g); put(j, j, g); put(i, j, -g); put(j, i, -g); };
            for (let k = 0; k < N; k++) M[k][k] += 1e-13;
            for (const e of two) { if (e.R) conduct(e.a, e.b, 1 / e.R); else if (memory) { const { g, i } = memory(e); conduct(e.a, e.b, g); feed(e.a, i); feed(e.b, -i); } }
            sources.forEach((s, k) => { const i = row(s.a), j = row(s.b), q = N + k; put(i, q, 1); put(j, q, -1); put(q, i, 1); put(q, j, -1); M[q][n] = scale * value(s); });
            // A current i(v1, v2 …) from one net to another, with its slopes.
            const current = (from, to, i, slopes) => { let rest = i; for (const [plus, minus, g] of slopes) { rest -= g * (V(X, plus) - V(X, minus)); for (const [r, s] of [[from, 1], [to, -1]]) { put(row(r), row(plus), s * g); put(row(r), row(minus), -s * g); } } feed(from, -rest); feed(to, rest); };
            for (const q of bipolar) {
                const vbe = V(X, q.b) - V(X, q.e), vbc = V(X, q.b) - V(X, q.c), f = m.forward(vbe, q), r = m.back(vbc, q), gf = (f + (npn.hand ? 0 : npn.is)) / vt, gr = (r + (npn.hand ? 0 : npn.is)) / vt;
                current(q.c, q.e, f - r, [[q.b, q.e, gf], [q.b, q.c, -gr]]);
                current(q.b, q.e, f / m.bf, [[q.b, q.e, gf / m.bf]]);
                current(q.b, q.c, r / m.br, [[q.b, q.c, gr / m.br]]);
            }
            for (const d of diodes) { const v = V(X, d.a) - V(X, d.b), i = 1e-14 * (Math.exp(v / 0.02585) - 1); current(d.a, d.b, i, [[d.a, d.b, (i + 1e-14) / 0.02585]]); }
            for (const q of mos) {
                if (nmos.ohms) { conduct(q.d, q.s, 1 / nmos.ohms); continue; }
                const over = V(X, q.g) - V(X, q.s) - nmos.vth, vds = V(X, q.d) - V(X, q.s);
                if (over <= 0) continue;
                const triode = vds < over, i = triode ? nmos.k * (over * vds - vds * vds / 2) : nmos.k * over * over / 2;
                current(q.d, q.s, i, [[q.g, q.s, triode ? nmos.k * vds : nmos.k * over], ...(triode ? [[q.d, q.s, nmos.k * (over - vds)]] : [])]);
            }
            const next = solve(M, spec.title), jump = Math.max(...next.slice(0, N).map((v, k) => Math.abs(v - X[k])));
            // A junction moves only a few VT at a time, or the exponential runs away.
            const steps = [...bipolar.flatMap(q => [[q.b, q.e], [q.b, q.c]]), ...diodes.map(d => [d.a, d.b])].map(([a, b]) => { const was = V(X, a) - V(X, b), then = V(next, a) - V(next, b), bend = npn.hand ? 0.45 : 0.4; return then > was && then > bend ? then - was : 0; }).concat(mos.length && !nmos.ohms ? [jump / 10] : []);
            const slow = Math.min(1, 3 * vt / Math.max(...steps, 1e-300));
            X = X.map((v, k) => v + slow * (next[k] - v));
            // With the very small VT of the rules for paper, rounding alone moves the voltages by up to about 0.5 nV.
            if (slow === 1 && jump < (npn.hand ? 1e-8 : 1e-10)) return X;
        }
        throw Error('no solution found in: ' + spec.title);
    }
    const fixed = s => typeof s.V === 'number' ? s.V : 0;
    const last = 0.000002;
    function start(value) {
        for (const q of knee.values()) q.f = q.r = 1e-3;
        let X = Array(N + sources.length).fill(0), vt = npn.hand ? 0.02585 : npn.vt;
        for (let k = 1; k <= 10; k++) X = settle(X, vt, value, null, k / 10);
        if (npn.hand && bipolar.length) for (; vt > last;) { vt = Math.max(last, vt / 1.5); X = settle(X, vt, value, null); }
        if (npn.hand) for (let k = 0; k < 2; k++) {
            const m = model(vt), V = net => row(net) < 0 ? 0 : X[row(net)], found = bipolar.map(q => [q, m.forward(V(q.b) - V(q.e), q), m.back(V(q.b) - V(q.c), q)]);
            for (const [q, f, r] of found) { if (f > 1e-9) knee.get(q).f = f; if (r > 1e-9) knee.get(q).r = r; }
            X = settle(X, vt, value, null);
        }
        return X;
    }
    const point = (X, x, y) => { const n = find(at(x, y)), r = row(n); assert(clean(n) === null || r >= 0, `nothing is at ${x},${y} in: ${spec.title}`); return r < 0 ? 0 : X[r]; };
    return {
        rest() {
            const X = start(fixed), V = net => row(net) < 0 ? 0 : X[row(net)], m = model(npn.hand ? last : npn.vt);
            return {
                at: (x, y) => point(X, x, y),
                through: Object.fromEntries(two.filter(e => e.R).map(e => [e.label, (V(e.a) - V(e.b)) / e.R])),
                base: Object.fromEntries(bipolar.map(q => [q.label, m.forward(V(q.b) - V(q.e), q) / m.bf + m.back(V(q.b) - V(q.c), q) / m.br])),
                supply: Object.fromEntries(sources.map((s, k) => [s.label, -X[N + k]]))
            };
        },
        wave(label, input, time, dt, ...places) {
            assert(sources.some(s => s.label === label), `nothing to drive at ${label} in: ${spec.title}`);
            const caps = new Map(), out = places.map(() => []), value = t => s => s.label === label ? input(t) : fixed(s), V = (X, net) => row(net) < 0 ? 0 : X[row(net)], vt = npn.hand ? 0.002 : npn.vt;
            let X = start(value(0));
            for (const e of two) if (e.C) caps.set(e, V(X, e.a) - V(X, e.b));
            for (let t = dt; t < time + dt / 2; t += dt) {
                X = settle(X, vt, value(t), e => ({ g: e.C / dt, i: e.C / dt * caps.get(e) }));
                for (const e of caps.keys()) caps.set(e, V(X, e.a) - V(X, e.b));
                places.forEach((p, k) => out[k].push(point(X, ...p)));
            }
            return out;
        }
    };
}
module.exports = { circuit, SILICON, HAND };

if (require.main === module) {
    const near = (a, b, what, off = 1e-3) => assert(Math.abs(a - b) <= off * Math.abs(b), `${what}: ${a} instead of ${b}`);
    const R = (label, x, y, value) => ({ key: 'resistor', label, x, y, value, rotate: 90 }), ground = (x, y) => ({ key: 'ground', x, y });
    const pins = p => Object.fromEntries(pinsOf(p).map(q => [q.name, [q.x, q.y]]));
    // Two resistors, an NPN and an emitter resistor. The exact answer comes from one equation for the collector current.
    const stage = (r1, r2, rc, re) => {
        const parts = { v: { key: 'vcc', x: 0, y: 0, label: '12 V' }, r1: R('R1', 0, 100, r1), r2: R('R2', 0, 300, r2), q: { key: 'npn', x: 200, y: 200, label: 'Q1' }, rc: R('RC', 300, 100, rc), re: R('RE', 300, 300, re), g: ground(500, 500) }, p = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, pins(v)]));
        const wires = [[p.v.vcc, p.r1.a], [p.v.vcc, p.rc.a], [p.r1.b, p.r2.a], [p.r1.b, p.q.base], [p.rc.b, p.q.collector], [p.q.emitter, p.re.a], [p.r2.b, p.g.gnd], [p.re.b, p.g.gnd]];
        return { spec: { title: 'a stage with a divider', parts: Object.values(parts), wires }, base: p.q.base, collector: p.q.collector, emitter: p.q.emitter };
    };
    const s = stage('47 kΩ', '10 kΩ', '3 kΩ', '1 kΩ'), half = f => { let lo = 0, hi = 1; for (let k = 0; k < 200; k++) { const x = (lo + hi) / 2; if (f(x) > 0) lo = x; else hi = x; } return lo; };
    for (const beta of [100, 176, 300]) {
        const own = half(i => 12 * 10 / 57 - i / beta * 47e3 * 10e3 / 57e3 - SILICON.vt * Math.log(i / SILICON.is + 1) - i * (1 + 1 / beta) * 1e3), got = circuit(s.spec, { npn: { ...SILICON, beta } }).rest();
        near(got.through.RC, own, 'the collector current with a β of ' + beta);
        near(got.supply['12 V'], got.through.R1 + got.through.RC, 'the supply current');
        near(got.base.Q1, own / beta, 'the base current');
    }
    const hand = circuit(s.spec, { npn: HAND }).rest(), vb = 12 * 10 / 57;
    near(hand.at(...s.emitter), vb - 0.7, 'the emitter with the rules for paper', 1e-6);
    near(hand.at(...s.collector), 12 - 3 * (vb - 0.7), 'the collector with the rules for paper', 1e-6);
    // Too much collector resistance: the collector stops 0.2 V above the emitter.
    const full = stage('10 kΩ', '10 kΩ', '10 kΩ', '1 kΩ'), deep = circuit(full.spec, { npn: HAND }).rest();
    near(deep.at(...full.collector) - deep.at(...full.emitter), 0.2, 'a saturated transistor', 1e-6);
    // The same stage with the exponential model. The two terminal currents give both junction voltages. With a reverse gain of 1,
    // IC = f − 2r and IB = f ÷ β + r, so f = (IC + 2 IB) ÷ (1 + 2 ÷ β).
    {
        const soft = circuit(full.spec, { npn: SILICON }).rest(), [b, c, e] = [full.base, full.collector, full.emitter].map(p => soft.at(...p)), ic = soft.through.RC, ib = soft.base.Q1, { is, beta, vt } = SILICON;
        const f = (ic + 2 * ib) / (1 + 2 / beta), r = ib - f / beta;
        near(ib, soft.through.R1 - soft.through.R2, 'the base current of a saturated transistor');
        near(soft.through.RE, ic + ib, 'the emitter current of a saturated transistor');
        near(b - e, vt * Math.log(f / is + 1), 'VBE of a saturated transistor');
        near(c - e, vt * Math.log((f / is + 1) / (r / is + 1)), 'VCE of a saturated transistor');
        assert(ib > ic / 20 && c - e < 0.2, 'this transistor is not saturated');
    }
    // An amplifier with its emitter resistor: the gain is −RC/(RE + re).
    {
        const small = 0.001, amp = JSON.parse(JSON.stringify(s.spec)), base = s.base;
        amp.parts.push({ key: 'capacitor', label: 'CIN', x: -200, y: 200, value: '100 µF' }, { key: 'port', label: 'in', x: -300, y: 200 });
        const [c, i] = amp.parts.slice(-2).map(p => pinsOf(p).map(q => [q.x, q.y]));
        amp.wires.push([i[0], c[0]], [c[1], base]);
        const c0 = circuit(amp, { ports: { in: 0 } }), rest = c0.rest(), [v] = c0.wave('in', t => small * Math.sin(2 * Math.PI * 1e3 * t), 3e-3, 2e-6, s.collector), end = v.slice(-500);
        const gain = (Math.max(...end) - Math.min(...end)) / 2 / small, re = SILICON.vt / rest.through.RC;
        near(gain, 3000 * 176 / 177 / (1000 + re * 176 / 177), 'the gain of the amplifier', 3e-3);
    }
    // A MOSFET at rest, in both regions.
    {
        const parts = [{ key: 'vcc', x: 0, y: 0, label: '12 V' }, R('RD', 200, 100, '1.5 kΩ'), { key: 'nmos', x: 200, y: 300, label: 'M1' }, { key: 'port', x: 0, y: 300, label: 'gate' }, ground(200, 500)], [v, rd, m, g, gnd] = parts.map(pins), spec = { title: 'a MOSFET', parts, wires: [[v.vcc, rd.a], [rd.b, m.drain], [g.a, m.gate], [m.source, gnd.gnd]] };
        const flat = circuit(spec, { ports: { gate: 2.283 }, nmos: { k: 0.025, vth: 2 } }).rest();
        near(flat.through.RD, 0.0125 * 0.283 ** 2, 'a MOSFET in saturation');
        const deepest = circuit(spec, { ports: { gate: 2.283 }, nmos: { k: 0.025, vth: 0.8 } }).rest(), x = deepest.at(...m.drain);
        near(deepest.through.RD, 0.025 * (1.483 * x - x * x / 2), 'a MOSFET in the triode region');
        near(circuit(spec, { ports: { gate: 10 }, nmos: { ohms: 100 } }).rest().through.RD, 12 / 1600, 'a MOSFET as a switch');
    }
    console.log('PASS - circuit-transistor: bias points, a saturated transistor with both sets of rules, an amplifier over time and a MOSFET in both regions agree with their formulas.');
}
