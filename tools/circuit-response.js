#!/usr/bin/env node
'use strict';
// Solves a circuit drawing over frequency and over time, from its own labels and wires.
//
//   const c = circuit(spec, { drive, opamp, photodiode })
//   c.gain(f, x, y)            complex voltage at a point of the drawing, for an input of 1 (drive, or 1 A of photocurrent)
//   c.loop(f)                  loop gain of the only op-amp, broken at its output
//   c.margin()                 { degrees, at }  phase margin and the frequency where the loop gain is 1
//   c.step(x, y, time, dt)     the voltages at a point after the input jumps from 0 to 1
//
// `drive` is the label of the port, or the key of the source, that carries the input. Every other port that `ports`
// names with a number is a fixed voltage, which is zero for signals. `null` is a port that nothing drives.
// `opamp` is { gbw, out }: the gain is gbw/(jf) behind the resistance `out`.
//
// Run by itself, it checks itself against circuits with a known answer.
const assert = require('node:assert/strict');
const { pinsOf } = require('./check-diagram-nets');

const SIZE = { MΩ: 1e6, kΩ: 1e3, Ω: 1, µF: 1e-6, nF: 1e-9, pF: 1e-12 };
const valueOf = (p, title) => { const m = String(p.value).match(/^([\d.]+) (MΩ|kΩ|Ω|µF|nF|pF)$/); assert(m, `no value for ${p.key} ${p.label || ''} in: ${title}`); return +m[1] * SIZE[m[2]]; };

const cx = (re, im = 0) => [re, im], add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, size = a => Math.hypot(a[0], a[1]);

function solve(M, title) {
    const n = M.length;
    for (let c = 0; c < n; c++) {
        let best = c;
        for (let r = c + 1; r < n; r++) if (size(M[r][c]) > size(M[best][c])) best = r;
        assert(size(M[best][c]) > 1e-30, 'the drawing has no single solution: ' + title);
        [M[c], M[best]] = [M[best], M[c]];
        for (let r = 0; r < n; r++) if (r !== c && size(M[r][c])) { const f = div(M[r][c], M[c][c]); for (let k = c; k <= n; k++) M[r][k] = sub(M[r][k], mul(f, M[c][k])); }
    }
    return M.map((r, k) => div(r[n], r[k]));
}

function circuit(spec, { drive, ports = {}, opamp = {}, photodiode = false } = {}) {
    const parent = new Map(), find = a => { if (!parent.has(a)) parent.set(a, a); while (parent.get(a) !== a) a = parent.get(a); return a; }, join = (a, b) => parent.set(find(a), find(b)), at = (x, y) => x + ',' + y;
    const parts = spec.parts.map(p => ({ ...p, pins: pinsOf(p) }));
    const on = ([x, y], a, b) => Math.abs((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) < 1e-9 && x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]) && y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1]);
    const points = [...parts.flatMap(p => p.pins.map(q => [q.x, q.y])), ...spec.wires.flatMap(w => [w[0], w[w.length - 1]]), ...(spec.dots || [])];
    for (const w of spec.wires) for (let k = 1; k < w.length; k++) { join(at(...w[k - 1]), at(...w[k])); for (const p of points) if (on(p, w[k - 1], w[k])) join(at(...p), at(...w[k])); }
    for (const p of parts) if (p.key === 'ground') join(at(p.pins[0].x, p.pins[0].y), 'ground');

    const two = [], sources = [], amps = [];   // two-terminal parts, voltage sources to ground or between nets, op-amps
    let light = null;
    for (const p of parts) {
        const net = p.pins.map(q => find(at(q.x, q.y)));
        if (p.key === 'ground') continue;
        if (p.key === 'port' || p.key === 'vcc') {
            if (p.label === drive) sources.push({ a: net[0], b: 'ground', input: true });
            else { const V = p.key === 'vcc' ? 0 : ports[p.label]; assert(V !== undefined, `nothing says what the port ${p.label} is at in: ${spec.title}`); if (V !== null) sources.push({ a: net[0], b: 'ground' }); }
        } else if (p.key === 'vsource') sources.push({ a: net[0], b: net[1], input: drive === 'vsource' });
        else if (p.key === 'opamp') { const pin = name => { const q = p.pins.find(x => x.name === name); return find(at(q.x, q.y)); }; amps.push({ plus: pin('in_pos'), minus: pin('in_neg'), out: pin('out') }); }
        else if (p.key === 'photodiode') { assert(photodiode, 'a photodiode that nothing describes in: ' + spec.title); light = { from: net[1], into: net[0] }; }
        else if (p.key === 'resistor') two.push({ a: net[0], b: net[1], R: valueOf(p, spec.title) });
        else if (p.key === 'capacitor') two.push({ a: net[0], b: net[1], C: valueOf(p, spec.title) });
        else throw Error(`cannot solve a ${p.key} in: ${spec.title}`);
    }
    assert(sources.filter(s => s.input).length + (light ? 1 : 0) === 1, 'there has to be exactly one input in: ' + spec.title);
    const zero = find('ground'), clean = n => find(n) === zero ? null : find(n);
    const names = [...new Set([...two, ...sources].flatMap(e => [e.a, e.b]).concat(amps.flatMap(u => [u.plus, u.minus, u.out]), light ? [light.from, light.into] : []).map(clean))].filter(Boolean);
    const N = names.length, row = n => names.indexOf(clean(n));

    // One set of equations. `admit` turns a two-terminal part into an admittance and a current that it remembers.
    // `inner` gives the voltage inside each op-amp, either as gain × (plus − minus) + memory, or fixed.
    const equations = (admit, inner, input) => {
        const n = N + sources.length + amps.length, M = Array.from({ length: n }, () => Array.from({ length: n + 1 }, () => cx(0)));
        const put = (r, c, v) => { if (r >= 0 && c >= 0) M[r][c] = add(M[r][c], v); }, minus = v => [-v[0], -v[1]];
        for (const e of two) { const { Y, I } = admit(e), i = row(e.a), j = row(e.b); put(i, i, Y); put(j, j, Y); put(i, j, minus(Y)); put(j, i, minus(Y)); if (i >= 0) M[i][n] = add(M[i][n], I); if (j >= 0) M[j][n] = sub(M[j][n], I); }
        sources.forEach((s, k) => { const i = row(s.a), j = row(s.b), q = N + k; put(i, q, cx(1)); put(j, q, cx(-1)); put(q, i, cx(1)); put(q, j, cx(-1)); M[q][n] = cx(s.input ? input : 0); });
        if (light) { const i = row(light.into), j = row(light.from); if (i >= 0) M[i][n] = add(M[i][n], cx(input)); if (j >= 0) M[j][n] = sub(M[j][n], cx(input)); }
        // out + Zo × (current out of the op-amp) = inside voltage. The unknown is the current into the net.
        amps.forEach((u, k) => { const q = N + sources.length + k, i = row(u.out), g = inner(u, k); put(i, q, cx(-1)); put(q, i, cx(1)); put(q, q, cx(opamp.out || 0)); put(q, row(u.plus), minus(g.A)); put(q, row(u.minus), g.A); M[q][n] = g.V; });
        return solve(M, spec.title);
    };
    const V = (X, n) => { const r = row(n); return r < 0 ? cx(0) : X[r]; }, point = (x, y) => { const n = find(at(x, y)); assert(clean(n) === null || row(n) >= 0, `nothing is at ${x},${y} in: ${spec.title}`); return n; };
    const steady = f => e => e.R ? { Y: cx(1 / e.R), I: cx(0) } : { Y: cx(0, 2 * Math.PI * f * e.C), I: cx(0) }, A = f => div(cx(opamp.gbw), cx(0, f));
    const api = {
        gain: (f, x, y) => V(equations(steady(f), () => ({ A: A(f), V: cx(0) }), 1), point(x, y)),
        loop: f => { assert.equal(amps.length, 1); const X = equations(steady(f), () => ({ A: cx(0), V: cx(1) }), 0), u = amps[0]; return mul(A(f), sub(V(X, u.minus), V(X, u.plus))); },
        margin: () => {
            let lo = 1, hi = 1e10;
            for (let k = 0; k < 120; k++) { const mid = Math.sqrt(lo * hi); if (size(api.loop(mid)) > 1) lo = mid; else hi = mid; }
            const L = api.loop(lo);
            return { degrees: 180 + Math.atan2(L[1], L[0]) * 180 / Math.PI, at: lo };
        },
        // −3 dB below the value at low frequency, past any peak.
        bandwidth: (x, y, low = 1) => {
            const flat = size(api.gain(low, x, y)), ratio = f => size(api.gain(f, x, y)) / flat;
            let top = low;
            for (let f = low; f < 1e10; f *= 1.02) if (ratio(f) > ratio(top)) top = f;
            let lo = top, hi = 1e10;
            for (let k = 0; k < 120; k++) { const mid = Math.sqrt(lo * hi); if (ratio(mid) > Math.SQRT1_2) lo = mid; else hi = mid; }
            return { at: lo, peak: ratio(top) };
        },
        step: (time, dt, ...places) => {
            // Trapezoidal rule. Each capacitor and each op-amp remembers one number.
            const w = 2 * Math.PI * opamp.gbw, caps = new Map(two.filter(e => e.C).map(e => [e, { v: 0, i: 0 }])), inside = amps.map(() => ({ V: 0, d: 0 })), nets = places.map(p => point(...p)), out = places.map(() => []);
            for (let t = 0, first = true; t < time; t += dt, first = false) {
                const h = first ? dt / 1e3 : dt;   // a very short first step, so that the jump itself adds no error
                const X = equations(e => { if (e.R) return { Y: cx(1 / e.R), I: cx(0) }; const G = 2 * e.C / h, m = caps.get(e); return { Y: cx(G), I: cx(G * m.v + m.i) }; }, (u, k) => ({ A: cx(w * h / 2), V: cx(inside[k].V + w * h / 2 * inside[k].d) }), 1);
                for (const [e, m] of caps) { const v = V(X, e.a)[0] - V(X, e.b)[0], i = 2 * e.C / h * (v - m.v) - m.i; m.v = v; m.i = i; }
                amps.forEach((u, k) => { const d = V(X, u.plus)[0] - V(X, u.minus)[0]; inside[k].V += w * h / 2 * (d + inside[k].d); inside[k].d = d; });
                nets.forEach((n, k) => out[k].push(V(X, n)[0]));
            }
            return out;
        }
    };
    return api;
}
// How far a step goes past its end value, and how fast it rings.
const shape = (values, dt) => {
    const end = values[values.length - 1], ups = [];
    for (let k = 1; k < values.length; k++) if (values[k - 1] < end && values[k] >= end && Math.max(...values.slice(k, k + 200)) > end * 1.0005) ups.push(k - 1 + (end - values[k - 1]) / (values[k] - values[k - 1]));
    return { end, over: Math.max(...values) / end - 1, ring: ups.length > 1 ? 1 / ((ups[1] - ups[0]) * dt) : 0 };
};
module.exports = { circuit, shape, size };

if (require.main === module) {
    const near = (a, b, what, off = 1e-3) => assert(Math.abs(a - b) <= off * Math.abs(b), `${what}: ${a} instead of ${b}`);
    const R = (x, y, value, rotate) => ({ key: 'resistor', x, y, value, rotate }), C = (x, y, value, rotate) => ({ key: 'capacitor', x, y, value, rotate }), port = (x, y, label) => ({ key: 'port', x, y, label });
    const pins = p => pinsOf(p).map(q => [q.x, q.y]);
    // A resistor and a capacitor to ground: 1/(2πRC), and 63.2% after one time constant.
    {
        const parts = [port(0, 0, 'Vin'), R(60, 0, '10 kΩ'), C(120, 60, '1 nF', 90), { key: 'ground', x: 120, y: 120 }, port(200, 0, 'Vout')], [i, r, c, g, o] = parts.map(pins);
        const rc = circuit({ title: 'RC', parts, wires: [[i[0], r[0]], [r[1], c[0]], [c[1], g[0]], [c[0], o[0]]] }, { drive: 'Vin', ports: { Vout: null } });
        near(rc.bandwidth(...o[0]).at, 1 / (2 * Math.PI * 1e4 * 1e-9), 'the corner of an RC filter');
        const [v] = rc.step(10e-6, 1e-8, o[0]);
        near(v[v.length - 1], 1 - Math.exp(-1), 'an RC filter after one time constant', 2e-3);
    }
    // A follower with a capacitor behind the output resistance is a second-order system with a known overshoot.
    {
        const parts = [port(0, 10, 'Vin'), { key: 'opamp', x: 100, y: 0 }, C(200, 60, '300 pF', 90), { key: 'ground', x: 200, y: 120 }], [i, , c, g] = parts.map(pins), pin = n => { const q = pinsOf(parts[1]).find(x => x.name === n); return [q.x, q.y]; };
        const spec = { title: 'follower', parts, wires: [[i[0], pin('in_pos')], [pin('out'), c[0]], [pin('out'), [pin('out')[0], -60], [pin('in_neg')[0], -60], pin('in_neg')], [c[1], g[0]]] }, opamp = { gbw: 20e6, out: 75 }, u = circuit(spec, { drive: 'Vin', opamp });
        const pole = 1 / (2 * Math.PI * 75 * 300e-12), damping = Math.sqrt(pole / 20e6) / 2, s = shape(u.step(1.5e-6, 1e-10, pin('out'))[0], 1e-10);
        near(s.over, Math.exp(-Math.PI * damping / Math.sqrt(1 - damping ** 2)), 'the overshoot of a follower with a capacitor', 5e-3);
        near(s.ring, Math.sqrt(20e6 * pole * (1 - damping ** 2)), 'its ringing', 5e-3);
        const f = u.margin();
        near(f.degrees, 90 - Math.atan(f.at / pole) * 180 / Math.PI, 'its phase margin');
        near(size(u.gain(1, ...pin('out'))), 1, 'a follower at low frequency');
    }
    console.log('PASS - circuit-response: an RC filter and a follower with a capacitor agree with their formulas, over frequency and over time.');
}
