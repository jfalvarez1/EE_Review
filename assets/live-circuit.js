/* live-circuit.js - circuit drawings that answer.

   LiveCircuit.mount() shows a circuit with a slider or a switch. After each change
   it reads the circuit from the drawing itself, solves it and draws it again with
   the new voltages and currents. The lesson states only what is drawn: a resistor
   gets its value from the label that the reader sees, and the wires say what is
   connected. So a picture cannot show another circuit than the one that was solved.

   solve() is for direct current. A converter is solved at one moment of its period, with the coil
   as a source of the current that flows in it just then. sine() is for sine sources of one frequency. It reads the
   same kind of drawing, but mount() does not use it yet. tools/solve-dc.js uses nodal() for the build tables of the
   labs, and tools/test-live-circuits.js solves every state again in another way. */
(function (root) {
    'use strict';

    const models = () => root.ComponentModels || require('./component-models.js');
    const art = () => root.GridArt || require('./grid-art.js');

    // ---------- Solver ----------
    /* Solves Ax = b by Gauss-Jordan with partial pivoting. null: the matrix is singular.
       For a circuit this means that the question has no single answer. */
    function linear(A, b) {
        const n = b.length;
        const M = A.map((row, i) => row.concat([b[i]]));
        for (let col = 0; col < n; col++) {
            let piv = col;
            for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
            if (Math.abs(M[piv][col]) < 1e-12) return null;
            [M[col], M[piv]] = [M[piv], M[col]];
            for (let r = 0; r < n; r++) {
                if (r === col) continue;
                const f = M[r][col] / M[col][col];
                if (f === 0) continue;
                for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
            }
        }
        return M.map((row, i) => row[n] / row[i]);
    }

    /* Modified nodal analysis. at(node) is the row of a node, or -1 for the reference, and count is the number of rows.
       parts: [{ type, n: [from, to], v }]. R in ohms, V in volts from + to -, I in amperes from the first node to the
       second, short for a wire. OA is an ideal op-amp, and the labs also use E, a controlled source.
       T is a pair of ideal coupled windings: n is [dotted end, other end] of the first and then of the second one, and v
       is the turns of the first divided by the turns of the second.
       Returns the node voltages and then the current through each V, short, E, OA and T, or null. The current of T
       flows through the second winding, from its dotted end to its other end. */
    function nodal(parts, count, at) {
        const size = count + parts.filter(p => p.type === 'V' || p.type === 'E' || p.type === 'OA' || p.type === 'T' || p.type === 'short').length;
        const A = Array.from({ length: size }, () => new Array(size).fill(0));
        const rhs = new Array(size).fill(0);
        const add = (r, c, v) => { if (r >= 0 && c >= 0) A[r][c] += v; };
        let k = count;
        for (const p of parts) {
            const a = at(p.n[0]), b = at(p.n[1]);
            if (p.type === 'R') {
                const g = 1 / p.v;
                add(a, a, g); add(b, b, g); add(a, b, -g); add(b, a, -g);
            } else if (p.type === 'I') {
                if (b >= 0) rhs[b] += p.v;
                if (a >= 0) rhs[a] -= p.v;
            } else if (p.type === 'V' || p.type === 'short') {
                add(a, k, 1); add(b, k, -1);
                add(k, a, 1); add(k, b, -1);
                rhs[k++] = p.type === 'V' ? p.v : 0;
            } else if (p.type === 'E') {
                add(a, k, 1); add(b, k, -1);
                add(k, a, 1); add(k, b, -1);
                add(k, at(p.n[2]), -p.v); add(k++, at(p.n[3]), p.v);
            } else if (p.type === 'OA') {   // the output supplies any current, and the inputs are equal
                add(at(p.n[2]), k, 1);
                add(k, a, 1); add(k++, b, -1);
            } else if (p.type === 'T') {
                [[a, -1 / p.v], [b, 1 / p.v], [at(p.n[2]), 1], [at(p.n[3]), -1]].forEach(([r, g]) => { add(r, k, g); add(k, r, g); });
                k++;
            }
        }
        return linear(A, rhs);
    }

    /* Which nodes hang together, and the row of each unknown one. */
    function nodes(parts, reference) {
        const parent = new Map(), find = a => { while (parent.has(a) && parent.get(a) !== a) a = parent.get(a); return a; };
        const tie = (p, q) => { const [a, b] = [find(p), find(q)]; parent.set(a, b); if (!parent.has(b)) parent.set(b, b); };
        for (const p of parts) {
            if (p.type === 'OA') tie(p.n[2], reference);      // the output takes its current from the supply
            else if (p.type !== 'open' && p.type !== 'I') { tie(p.n[0], p.n[1]); if (p.type === 'T') tie(p.n[2], p.n[3]); }
        }
        // Each separate piece of the circuit needs one node to measure from.
        const base = new Map([[find(reference), reference]]), rows = new Map();
        for (const node of parts.flatMap(p => p.n)) {
            if (!base.has(find(node))) base.set(find(node), node);
            if (base.get(find(node)) !== node && !rows.has(node)) rows.set(node, rows.size);
        }
        return { find, rows };
    }

    /* All voltages and currents of a circuit of R, V, I, OA, T, short and open. volts(node) is null where no part leads to
       the reference, and between(a, b) where none leads from a to b. amps[k] flows through part k from its first node to
       its second. */
    function operate(parts, reference) {
        const { find, rows } = nodes(parts, reference);
        for (const p of parts) if (p.type === 'I' && find(p.n[0]) !== find(p.n[1])) throw Error('a current source without a way back');
        const x = nodal(parts, rows.size, node => rows.has(node) ? rows.get(node) : -1);
        if (!x || !x.every(Number.isFinite)) throw Error('the circuit has no single solution');
        const level = node => rows.has(node) ? x[rows.get(node)] : 0;
        let k = rows.size;
        const amps = parts.map(p => p.type === 'R' ? (level(p.n[0]) - level(p.n[1])) / p.v : p.type === 'I' ? p.v : p.type === 'open' ? 0 : x[k++]);
        return { volts: node => find(node) === find(reference) ? level(node) : null, between: (a, b) => find(a) === find(b) ? level(a) - level(b) : null, amps };
    }

    /* The same with diodes, type D from anode to cathode. A diode is a wire while it conducts and a gap while it blocks.
       The right set is the one where no conducting diode carries a current backward and no blocking one has a voltage forward. */
    function settle(parts, reference) {
        const diodes = parts.filter(p => p.type === 'D');
        let trouble = Error('no state of the diodes fits');
        for (let set = 0; set < 2 ** diodes.length; set++) {
            const on = p => set >> diodes.indexOf(p) & 1;
            let r;
            try { r = operate(parts.map(p => p.type === 'D' ? { ...p, type: on(p) ? 'short' : 'open' } : p), reference); } catch (e) { trouble = e; continue; }
            if (diodes.every(p => on(p) ? r.amps[parts.indexOf(p)] >= -NONE : !(r.between(...p.n) > 1e-9))) return r;
        }
        throw trouble;
    }

    /* The same for one frequency, with R, C, V, short and open. C in farads. Every voltage and current is a pair [a, b] for
       a + jb. In the matrix this number is the block [a, −b], [b, a], so linear() can stay as it is. It takes a pivot below
       1e-12 for zero, and 20 pF at 60 Hz let only 7.5e-9 A flow for each volt. So the unit lies in the middle between the smallest part and the largest. */
    function sway(parts, reference, hertz) {
        const { find, rows } = nodes(parts, reference), row = node => rows.has(node) ? rows.get(node) : -1;
        const admits = p => p.type === 'R' ? [1 / p.v, 0] : [0, 2 * Math.PI * hertz * p.v];
        const sizes = parts.filter(p => p.type === 'R' || p.type === 'C').map(p => Math.hypot(...admits(p))), unit = Math.sqrt(Math.min(...sizes) * Math.max(...sizes)) || 1;
        const size = rows.size + parts.filter(p => p.type === 'V' || p.type === 'short').length;
        const A = Array.from({ length: 2 * size }, () => new Array(2 * size).fill(0)), rhs = new Array(2 * size).fill(0);
        const add = (r, c, [re, im]) => { if (r < 0 || c < 0) return; A[2 * r][2 * c] += re; A[2 * r][2 * c + 1] -= im; A[2 * r + 1][2 * c] += im; A[2 * r + 1][2 * c + 1] += re; };
        let k = rows.size;
        for (const p of parts) {
            const a = row(p.n[0]), b = row(p.n[1]);
            if (p.type === 'R' || p.type === 'C') {
                const y = admits(p).map(q => q / unit), back = y.map(q => -q);
                add(a, a, y); add(b, b, y); add(a, b, back); add(b, a, back);
            } else if (p.type !== 'open') {
                add(a, k, [1, 0]); add(b, k, [-1, 0]);
                add(k, a, [1, 0]); add(k, b, [-1, 0]);
                rhs[2 * k++] = p.type === 'V' ? p.v : 0;
            }
        }
        const x = linear(A, rhs);
        if (!x || !x.every(Number.isFinite)) throw Error('the circuit has no single solution');
        const pair = r => [x[2 * r], x[2 * r + 1]], level = node => rows.has(node) ? pair(rows.get(node)) : [0, 0], minus = (p, q) => [p[0] - q[0], p[1] - q[1]];
        k = rows.size;
        const amps = parts.map(p => {
            if (p.type === 'open') return [0, 0];
            if (p.type !== 'R' && p.type !== 'C') return pair(k++).map(q => q * unit);
            const [u, v] = minus(level(p.n[0]), level(p.n[1])), [g, s] = admits(p);
            return [u * g - v * s, u * s + v * g];
        });
        return { volts: node => find(node) === find(reference) ? level(node) : null, between: (a, b) => find(a) === find(b) ? minus(level(a), level(b)) : null, amps };
    }

    // ---------- From a drawing to its circuit ----------
    const NONE = 1e-9;                  // amperes. Below this no current flows.
    const UNITS = { V: 1, mV: 1e-3, A: 1, mA: 1e-3, 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6, 'µH': 1e-6, pF: 1e-12, nF: 1e-9, 'µF': 1e-6, Hz: 1, kHz: 1e3 };
    /* The number in a printed value such as "4.7 kΩ". */
    function printed(p, units) {
        for (const text of [p.value, p.label]) {
            const m = /^([\d.]+) (\S+)$/.exec(text || '');
            if (m && units.includes(m[2])) return m[1] * UNITS[m[2]];
        }
        throw Error(`${p.key} ${p.label || ''} shows no value in ${units}`);
    }
    const OHMS = ['Ω', 'kΩ', 'MΩ'];
    /* A transistor is a switch between two of its legs, and the word beside it says whether it is on. ohms is its resistance then. */
    const channel = p => { if (!['on', 'off'].includes(p.value)) throw Error(`${p.key} ${p.label || ''} is neither on nor off`); return p.value === 'off' ? ['open'] : p.ohms ? ['R', p.ohms] : ['short']; };
    const KINDS = {
        // volts and ohms: for a drawing that does not print the value, because its lesson has not introduced the unit yet.
        battery: p => ['V', p.volts || printed(p, ['V', 'mV'])], vsource: p => ['V', printed(p, ['V', 'mV'])],
        isource: p => ['I', printed(p, ['A', 'mA'])],
        resistor: p => ['R', printed(p, OHMS)],
        lamp: p => ['R', p.ohms || printed(p, OHMS)],
        switch_spst: p => [p.pressed ? 'short' : 'open'],
        meter: p => [p.letter === 'A' ? 'short' : 'open'],     // an ideal ammeter is a wire, an ideal voltmeter a gap
        nmos: channel, pmos: channel,
        diode: () => ['D'],
        motor: p => ['R', p.ohms],                              // the resistance that takes the same current as the turning motor
        capacitor: p => ['V', p.volts],                         // large enough to hold its voltage for one period
        vcc: p => ['V', printed(p, ['V'])]
    };
    const LEGS = { nmos: ['drain', 'source'], pmos: ['source', 'drain'] };
    const SILENT = ['ground', 'port', 'opamp', 'inductor'];     // no entry in KINDS: nothing flows, or solve() treats them itself
    const name = p => p.label || p.key;
    const spot = (x, y) => x + ',' + y, ZERO = '0 V';

    /* The current in a coil over one period of a converter. live.cycle: { key, coil, start, ends }, with the key of the
       state that holds the time in microseconds, the current in amperes at time 0, and the time at which each part of the
       period ends. In each part V = L × di/dt gives the slope, with the voltage that the drawing has across the coil then.
       Returns the corners [[microseconds, amperes], …]. */
    function ramp(live) {
        const { key, coil, start, ends } = live.cycle, corners = [[0, start]];
        for (const end of ends) {
            const [t, amps] = corners[corners.length - 1], d = live.circuit({ ...live.start, [key]: (t + end) / 2 }, false);
            corners.push([end, amps + solve(d, { coil: 1 }).across(coil) / printed(d.parts.find(p => name(p) === coil), ['µH']) * (end - t) * 1e-6]);
        }
        return corners;
    }
    function moment(live, state) {
        const corners = ramp(live), t = state[live.cycle.key], k = corners.findIndex((c, i) => i && t < c[0]), [[a, from], [b, to]] = corners.slice(k - 1, k + 1);
        return from + (to - from) * (t - a) / (b - a);
    }

    /* The pins of each part, by name in drawn and as a list in pins. */
    function pinsOf(d) {
        const drawn = d.parts.map(p => models().draw(p.key, p).pins);
        return { drawn, pins: d.parts.map((p, k) => LEGS[p.key] ? LEGS[p.key].map(leg => drawn[k][leg]) : Object.values(drawn[k])) };
    }
    /* Adds each stretch of wire and each ground sign to parts. Returns the stretches, and the nodes with a ground sign. */
    function lay(d, pins, parts) {
        const pieces = [], points = [...pins.flat().map(q => [q.x, q.y]), ...d.wires.flatMap(w => [w[0], w[w.length - 1]]), ...(d.dots || []), ...(d.arrows || []).map(a => [a.x, a.y])];
        d.wires.forEach((wire, w) => wire.slice(1).forEach((b, i) => {
            const a = wire[i], along = p => (p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]), far = along(b);
            const on = p => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1e-6 && along(p) > 0 && along(p) < far;
            const stops = [a, ...points.filter(on).sort((p, q) => along(p) - along(q)), b].filter((p, j, all) => !j || spot(...p) !== spot(...all[j - 1]));
            stops.slice(1).forEach((q, j) => { pieces.push({ wire: w, from: stops[j], to: q, k: parts.length }); parts.push({ type: 'short', n: [spot(...stops[j]), spot(...q)] }); });
        }));
        const grounds = d.parts.flatMap((p, k) => p.key === 'ground' ? [spot(pins[k][0].x, pins[k][0].y)] : []);
        grounds.forEach(g => parts.push({ type: 'short', n: [ZERO, g] }));
        return { pieces, grounds };
    }
    const place = (d, label) => { const k = d.parts.findIndex(p => name(p) === label); if (k < 0) throw Error('no part ' + label); return k; };

    /* Solves a drawing. d is a spec of ComponentModels.diagram(). Each stretch of wire becomes a part without resistance,
       so the current is known at every place. Wires join at their ends, at a dot and at the pin of a part.
       coil is the current in the coil at this moment. With two coils it is the magnetizing current of the first one. Their
       ratio stands in the drawing as "10 : 1", and a black dot at an end of each says which ends belong together.
       spin: 'M' asks another question: which way is open for the current of a motor that still turns? Every supply counts
       as 0 V then, and the motor drives 1 A. */
    function solve(d, { coil, spin } = {}) {
        const { drawn, pins } = pinsOf(d), arrows = d.arrows || [], parts = [];
        d.parts.forEach((p, k) => {
            if (SILENT.includes(p.key)) return;
            if (!KINDS[p.key]) throw Error('live-circuit.js cannot solve a ' + p.key);
            const [type, v] = spin && name(p) === spin ? ['I', 1] : KINDS[p.key](p);
            parts.push({ of: k, type: type === 'R' && v === 0 ? 'short' : type, v: spin && type === 'V' ? 0 : v, n: [...pins[k].map(q => spot(q.x, q.y)), ...(p.key === 'vcc' ? [ZERO] : [])] });
        });
        d.parts.forEach((p, k) => {
            if (p.key !== 'opamp') return;
            const [minus, plus, out] = ['in_neg', 'in_pos', 'out'].map(q => spot(drawn[k][q].x, drawn[k][q].y));
            // bias: the currents into the − input and the + input.
            parts.push({ of: k, type: 'OA', n: [plus, minus, out] }, { type: 'I', v: p.bias[0], n: [minus, ZERO] }, { type: 'I', v: p.bias[1], n: [plus, ZERO] });
        });
        const coils = d.parts.map((p, k) => ({ p, k })).filter(q => q.p.key === 'inductor'), amount = new Map();
        if (coils.length === 1) parts.push({ of: coils[0].k, type: 'I', v: coil, n: pins[coils[0].k].map(q => spot(q.x, q.y)) });
        if (coils.length === 2) {
            const words = d.texts.map(t => /^([\d.]+) : ([\d.]+)$/.exec(t.text)).find(Boolean), marks = d.texts.filter(t => t.text === '●');
            const far = (q, t) => Math.hypot(q.x - t.x, q.y - t.y + 4), ends = coils.map(({ k }) => {
                const near = pins[k].map(q => Math.min(...marks.map(t => far(q, t))));
                return (near[0] < near[1] ? pins[k] : pins[k].slice().reverse()).map(q => spot(q.x, q.y));
            });
            const T = { type: 'T', v: words[1] / words[2], n: ends.flat() }, first = spot(pins[coils[0].k][0].x, pins[coils[0].k][0].y) === ends[0][0] ? 1 : -1;
            parts.push(T, { type: 'I', v: first * coil, n: ends[0] });
            // From the first pin of each coil to its second.
            amount.set(coils[0].k, amps => coil - first * amps[parts.indexOf(T)] / T.v);
            amount.set(coils[1].k, amps => amps[parts.indexOf(T)] * (spot(pins[coils[1].k][0].x, pins[coils[1].k][0].y) === ends[1][0] ? 1 : -1));
        }
        const { pieces, grounds } = lay(d, pins, parts), source = parts.find(p => p.type === 'V'), { volts, between, amps } = settle(parts, grounds.length ? ZERO : source.n[1]);
        const part = label => place(d, label);
        const flow = d.parts.map((p, k) => { if (amount.has(k)) return amount.get(k)(amps); const q = parts.findIndex(e => e.of === k); return q < 0 || p.key === 'opamp' ? null : amps[q]; });
        return {
            at: (x, y) => volts(spot(x, y)),
            across: label => between(...pins[part(label)].map(q => spot(q.x, q.y))),
            through: label => flow[part(label)],
            // The current at an arrow is positive when it flows the way the arrow points.
            arrows: arrows.map(a => {
                const q = pieces.find(p => [p.from, p.to].some(e => e[0] === a.x && e[1] === a.y));
                if (!q) throw Error('an arrow lies beside its wire');
                const [ux, uy] = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] }[a.dir];
                return amps[q.k] * Math.sign(ux * (q.to[0] - q.from[0]) + uy * (q.to[1] - q.from[1]));
            }),
            parts: flow,
            wires: d.wires.map((_, w) => Math.max(...pieces.filter(p => p.wire === w).map(p => Math.abs(amps[p.k])))),
            // Every stretch of the way, through wires and through parts with two ends.
            ways: [...pieces.map(p => ({ from: p.from, to: p.to, amps: Math.abs(amps[p.k]) })), ...d.parts.flatMap((p, k) => flow[k] === null || pins[k].length !== 2 ? [] : [{ from: [pins[k][0].x, pins[k][0].y], to: [pins[k][1].x, pins[k][1].y], amps: Math.abs(flow[k]) }])]
        };
    }

    /* Solves a drawing with sine sources. The source shows its RMS voltage and its frequency, such as "120 V" and "60 Hz",
       and a capacitor its value, such as "20 pF". Every result is an RMS value and so never negative: at(x, y) against
       ground, or against the lower end of the first source without one, across(label), through(label), and wires with the
       largest current in each wire. phase has at, across and through too, in degrees ahead of the sources. at and across
       give null where no part leads from one end to the other. A meter in the drawing is ideal, so what its inside does to
       the circuit has to be drawn as a resistor and a capacitor. */
    const SINES = { acsource: p => ['V', printed(p, ['V', 'mV'])], resistor: KINDS.resistor, switch_spst: KINDS.switch_spst, meter: KINDS.meter, capacitor: p => ['C', printed(p, ['pF', 'nF', 'µF'])] };
    function sine(d) {
        const { pins } = pinsOf(d), hertz = new Set(d.parts.filter(p => p.key === 'acsource').map(p => printed(p, ['Hz', 'kHz']))), parts = [], at = new Map();
        if (!hertz.size) throw Error('no sine source');
        if (hertz.size > 1) throw Error('more than one frequency');
        d.parts.forEach((p, k) => {
            if (p.key === 'ground' || p.key === 'port') return;
            if (!SINES[p.key]) throw Error('live-circuit.js cannot solve at one frequency a ' + p.key);
            const [type, v] = SINES[p.key](p);
            at.set(k, parts.length);
            parts.push({ type: type === 'R' && v === 0 ? 'short' : type, v, n: pins[k].map(q => spot(q.x, q.y)) });
        });
        const { pieces, grounds } = lay(d, pins, parts), { volts, between, amps } = sway(parts, grounds.length ? ZERO : parts.find(p => p.type === 'V').n[1], [...hertz][0]);
        const pairs = {
            at: (x, y) => volts(spot(x, y)),
            across: label => between(...pins[place(d, label)].map(q => spot(q.x, q.y))),
            through: label => amps[at.get(place(d, label))]
        };
        const each = change => Object.fromEntries(Object.entries(pairs).map(([key, get]) => [key, (...of) => { const z = get(...of); return z && change(z); }]));
        return { ...each(([a, b]) => Math.hypot(a, b)), phase: each(([a, b]) => Math.atan2(b, a) * 180 / Math.PI), wires: d.wires.map((_, w) => Math.max(...pieces.filter(p => p.wire === w).map(p => Math.hypot(...amps[p.k])))) };
    }

    // ---------- The picture ----------
    const PALE = '#5d6f86', CURRENT = '#fbbf24', VOLTAGE = '#e6edf3', SHARES = ['#6ee7ff', '#a78bfa', '#34d399'];
    const WAY = '#7a5f17', TOO_MUCH = '#b23346', LOOP = '#6a57b5', SIGN = '#fb7185', TURNS = '#c4b5fd';
    /* At most so many digits and decimals, without the zeros at the end. */
    const cut = (x, digits, decimals) => {
        if (!Number.isFinite(x)) throw Error('no number to print');
        const near = x * (1 + 1e-12), whole = near ? Math.floor(Math.log10(Math.abs(near))) + 1 : 1;     // rounded once, so 0.2152 becomes 0.22
        return String(+(whole > digits ? near.toPrecision(digits) : near.toFixed(Math.min(decimals, digits - whole))) || 0).replace('-', '−');
    };
    const number = x => cut(x, 4, 3);
    const asked = words => words.replace(/^.* /, '? ');     // "1.65 V" that the reader has to guess becomes "? V"
    const units = { volts: v => number(v) + ' V', amps: a => number(a * 1000) + ' mA' };

    /* One state of a live circuit: what to draw, and the solution. live.circuit(state, waiting) returns a spec of
       ComponentModels.diagram() with more:
         arrows   [{ x, y, dir, text: [x, y, anchor] }], with the current at the text. The arrow grows with it.
         numbers  [{ x, y, anchor, across: 'R1' }], the voltage across a part. through: 'A1' gives a current without a sign, and
                  at: [x, y] the voltage between a point and the minus end or ground. before: words in front.
         wireColors  a color for single wires, such as the two leads of a meter. The others turn pale without a current.
         signs    [{ x, y, anchor, text, part }], words such as "short" beside a part that carries more than live.limit.
       ask: true puts a question mark in the place of the number and keeps its unit.
       live.full is the current in amperes that gives the largest arrow.
       live.way: true draws a broad line under everything that carries a current, and a red one above live.limit amperes.
       live.spin: 'M' names a motor. While no supply drives a current, the picture shows the loop in which a turning motor
       drives one. A number with loop: 'brakes' gives way to this word then.
       live.hide: true shows no current at all before the question is answered. */
    function picture(live, state, waiting) {
        const amps = live.cycle && moment(live, state), d = live.circuit(state, !!waiting), r = solve(d, { coil: amps }), say = Object.assign({}, units, live.units), share = live.share || [];
        const hidden = !!(waiting && live.hide), texts = [], arrows = [], idle = a => hidden ? false : Math.abs(a) < NONE;
        let ways = live.way && !hidden ? r.ways.filter(w => !idle(w.amps)) : [], loop = null;
        if (live.spin && !ways.length) try { loop = solve(d, { spin: live.spin }); ways = loop.ways.filter(w => !idle(w.amps)); } catch (e) { if (!/way back/.test(e.message)) throw e; }
        const line = (list, color) => list.length ? art().path(list.map(w => `M ${w.from.join(' ')} L ${w.to.join(' ')}`).join(' '), { color, width: 9, mark: 'way' }) : '';
        const band = line(ways.filter(w => loop || !(w.amps > live.limit)), loop ? LOOP : WAY) + line(ways.filter(w => !loop && w.amps > live.limit), TOO_MUCH);
        const write = (o, words, color) => texts.push({ x: o.x, y: o.y, anchor: o.anchor, size: o.size || 15, weight: 'bold', color: o.ask ? CURRENT : color, text: (o.before || '') + (o.ask ? asked(words) : words) });
        (d.arrows || []).forEach((a, i) => {
            const amps = r.arrows[i], turned = { E: 'W', W: 'E', N: 'S', S: 'N' };
            if (!hidden && !idle(amps) && !a.ask) arrows.push({ x: a.x, y: a.y, dir: amps > 0 ? a.dir : turned[a.dir], size: 0.7 + 1.1 * Math.min(1, Math.abs(amps) / live.full) });
            if (a.text) write({ x: a.text[0], y: a.text[1], anchor: a.text[2], ask: a.ask, size: a.size, before: a.before }, say.amps(Math.abs(amps)), CURRENT);
        });
        for (const o of d.numbers || []) {
            const volts = o.across ? r.across(o.across) : o.at ? r.at(...o.at) : null;
            if (o.loop && loop) write(o, o.loop, TURNS);
            else if (o.through) write(o, say.amps(Math.abs(r.through(o.through))), CURRENT);
            else write(o, volts === null ? 'no voltage' : say.volts(volts), SHARES[share.indexOf(o.across)] || VOLTAGE);
        }
        for (const o of d.signs || []) if (!hidden && Math.abs(r.through(o.part)) > live.limit) write(o, o.text, SIGN);
        const spec = {
            width: d.width, height: d.height, title: d.title, dots: d.dots, opens: d.opens, outlines: d.outlines, wires: d.wires, arrows, texts: [...(d.texts || []), ...texts],
            wireColors: (loop || r).wires.map((a, i) => (d.wireColors || [])[i] || (idle(a) ? PALE : '')),
            parts: d.parts.map((p, k) => {
                if (p.key === 'nmos' || p.key === 'pmos') return p.value === 'off' ? { ...p, color: PALE } : p;
                if (r.parts[k] === null || p.letter === 'V' || ['battery', 'vcc'].includes(p.key) || loop && name(p) === live.spin) return p;
                return p.key === 'lamp' && !idle(r.parts[k]) ? { ...p, pressed: true, color: CURRENT } : idle(r.parts[k]) ? { ...p, color: PALE } : p;
            })
        };
        return { spec, r, band, amps, loop: !!loop, words: live.say(state, r, amps), bar: share.length ? bar(live, r) : live.gauge ? gauge(live.gauge, live.gauge.of(state, r, amps), hidden) : live.cycle ? chart(live, state, amps) : '' };
    }
    /* The finished drawing of a picture(). The broad line lies below the wires. */
    const markup = (p, title = p.spec.title) => models().diagram({ ...p.spec, title }).replace('>', '>' + p.band);

    /* How the parts of a loop share its voltage. The full width is always the voltage of the source. */
    function bar(live, r) {
        const { svg, rect, text, line, INK } = art(), wide = 290, volts = live.share.map(p => Math.abs(r.across(p) ?? NaN)), all = volts.reduce((a, b) => a + b, 0);
        let x = 10;
        const pieces = volts.map((v, i) => { const w = wide * v / all, s = rect(x, 22, w, 18, { fill: SHARES[i], color: INK.bg, width: 1.5, r: 0, mark: 'share' }); x += w; return s; });
        const names = live.share.map((p, i) => text(i ? 300 : 10, 15, p + ': ' + units.volts(volts[i]), { size: 14, bold: true, anchor: i ? 'end' : 'start', color: SHARES[i] }));
        return svg(310, 64, live.share.map((p, i) => `${p} has ${units.volts(volts[i])}`).join(' and ') + ` of the ${units.volts(all)}.`,
            pieces, names, [10, 300].map(e => line(e, 45, e, 57, { color: INK.soft, width: 1 })), line(10, 51, 124, 51, { color: INK.soft, width: 1 }), line(186, 51, 300, 51, { color: INK.soft, width: 1 }),
            text(155, 56, units.volts(all) + ' in all', { size: 13, color: INK.soft }));
    }

    /* One amount as a bar on a scale that never changes. g: { label, unit, min, max, of: (state, r, amps) => the amount }.
       The bar begins at zero, which lies between the two ends if min is negative. */
    function gauge(g, amount, hidden) {
        const { svg, rect, text, line, INK } = art(), words = g.words(amount), x = v => 10 + 290 * (v - g.min) / (g.max - g.min), [from, to] = [x(0), x(amount)].sort((a, b) => a - b);
        const ticks = g.min < 0 ? [[g.min, 'start'], [0, 'middle'], [g.max, 'end']] : [[0, 'start'], [g.max, 'end']];
        return svg(310, 58, `${g.label}${hidden ? '' : ': ' + words}. The scale goes from ${g.words(g.min)} to ${g.words(g.max)}.`,
            text(10, 14, g.label, { size: 14, bold: true, anchor: 'start' }), text(300, 14, hidden ? asked(words) : words, { size: 14, bold: true, anchor: 'end', color: CURRENT }),
            rect(10, 21, 290, 16, { color: INK.steel, width: 1, r: 0 }), hidden ? '' : rect(from, 22, to - from, 14, { fill: CURRENT, r: 0, mark: 'amount' }),
            g.min < 0 ? line(x(0), 18, x(0), 40, { color: INK.text, width: 1.6 }) : '', ticks.map(([v, anchor]) => text(x(v), 53, v ? g.words(v) : '0', { size: 13, anchor, color: INK.soft })));
    }

    /* The current in the coil over one period, with a mark at the time that the reader has set.
       live.cycle.top is the upper end of the scale in amperes, and live.cycle.names says what each part of the period is called. */
    function chart(live, state, amps) {
        const { svg, text, line, poly, circle, INK } = art(), { key, coil, ends, top, names } = live.cycle, last = ends[ends.length - 1], say = live.units.amps;
        const corners = ramp(live), x = t => 44 + 252 * t / last, y = a => 78 - 58 * a / top, t = state[key], parts = [0, ...ends];
        return svg(310, 98, `Current in ${coil} over one period. It goes from ${corners.map(c => say(c[1])).join(' to ')}. Now it is ${say(amps)}.`,
            line(44, 78, 296, 78, { width: 1 }), line(44, 20, 44, 78, { width: 1 }), [0, top].map(a => text(38, y(a) + 4, say(a), { size: 13, anchor: 'end', color: INK.soft })),
            ends.slice(0, -1).map(e => line(x(e), 20, x(e), 78, { color: INK.faint, width: 1, dash: '3 3' })), names.map((s, i) => text((x(parts[i]) + x(ends[i])) / 2, 93, s, { size: 13, color: INK.soft })),
            poly(corners.map(c => [x(c[0]), y(c[1])]), { color: INK.wire, width: 2, mark: 'ramp' }), line(x(t), 20, x(t), 78, { color: CURRENT, width: 1.2 }), circle(x(t), y(amps), 4, { fill: CURRENT, mark: 'now' }),
            text(44, 14, `Current in ${coil}`, { size: 14, bold: true, anchor: 'start' }), text(296, 14, say(amps), { size: 14, bold: true, anchor: 'end', color: CURRENT }));
    }

    /* Every state that the reader can set. */
    function states(live) {
        return live.controls.reduce((list, c) => {
            const values = c.choices ? c.choices.map(v => v[0]) : c.button || c.toggle ? [false, true] : c.values || Array.from({ length: Math.round((c.max - c.min) / c.step) + 1 }, (_, i) => +(c.min + i * c.step).toFixed(6));
            return list.flatMap(s => values.map(v => ({ ...s, [c.key]: v })));
        }, [{ ...live.start }]);
    }

    // ---------- On the page ----------
    const make = (tag, cls, txt) => { const e = document.createElement(tag); e.className = cls; if (txt) e.textContent = txt; return e; };

    /* live: { start, controls, circuit, say, full, share, gauge, cycle, way, limit, spin, units, wait, hide, go }
         start     the state at the beginning, such as { r2: 2 }
         controls  [{ key, label, min, max, step, unit }] for a slider, or values: [0, 1, 9.09] in the place of min, max and step,
                   [{ key, button: on => 'Open the switch', part: 'S1' }] for a switch. A tap on the drawn part works like the button,
                   [{ key, toggle: 'Q1', part: 'Q1' }] for one of several switches, whose buttons share a line,
                   [{ key, label, choices: [[value, 'words']] }] for a choice.
                   A tap on a drawn part can also move a slider or a choice: part names one part or a list, and
                   tap: value => next value
         say       (state, r, amps) => one sentence about the result, which a screen reader speaks after each change
         wait      the words that stand there until the reader has answered the first question below the drawing. Until
                   then a tap on a control leads to this question. Without wait the reader can try everything at once.
         go        what to try, as the name of the button below the answer, which leads back to the drawing. It works
                   without wait too
         from      the state that this button sets first, so that the reader has only the step in its name to do */
    function mount(host, live) {
        const el = typeof host === 'string' ? document.getElementById(host) : host;
        if (!el) return;
        const frame = make('div', 'ga-steps lc'), view = make('div', 'lc-view'), side = make('div', 'lc-side'), shares = make('div', 'lc-share'), bars = make('div', 'lc-controls'), say = make('div', 'ga-step-text lc-say');
        const state = { ...live.start }, refresh = [];
        let drawn;
        const question = (live.wait || live.go) && el.parentNode && el.parentNode.querySelector('.checkpoint');
        let waiting = !!(live.wait && question) && !question.classList.contains('cp-done');
        view.id = el.id + '-view';
        say.id = el.id + '-say';
        say.setAttribute('aria-live', 'polite');
        frame.setAttribute('data-clear-navigation', '');      // the round next-lesson button would cover the controls
        function show() {
            const now = picture(live, state, waiting), { spec, words, bar: strip } = now;
            drawn = spec;
            view.innerHTML = markup(now, spec.title + (waiting ? '' : ' ' + words));
            shares.innerHTML = strip;
            say.textContent = waiting ? live.wait : words;
            frame.classList.toggle('is-waiting', waiting);
            refresh.forEach(f => f());
        }
        const change = (key, value) => { if (!waiting) state[key] = value; show(); };
        /* A locked control stays in reach of a finger and of the Tab key. It changes nothing and leads to the question. */
        function lead() {
            const words = question.querySelector('.cp-q') || question;
            question.classList.add('lc-asked');
            question.scrollIntoView({ block: 'nearest' });
            words.setAttribute('tabindex', '-1');
            words.focus({ preventScroll: true });
            // An answer now lies under the finger. The second tap of a quick pair must not choose it.
            const early = e => e.stopPropagation();
            question.addEventListener('click', early, true);
            setTimeout(() => question.removeEventListener('click', early, true), 450);
        }
        const lock = e => { e.setAttribute('aria-disabled', String(waiting)); e.setAttribute('aria-describedby', say.id); };
        bars.addEventListener('click', () => { if (waiting) lead(); });
        // Many readers slide a slider at once, without a tap.
        let from = null, asked = false;
        const sideways = p => { const [x, y] = from ? [p.clientX - from[0], p.clientY - from[1]].map(Math.abs) : [0, 0]; return x > 10 && x > y; };
        bars.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; asked = false; });
        bars.addEventListener('pointermove', e => { if (waiting && !asked && e.buttons && sideways(e)) { asked = true; lead(); } });
        // After a quick slide Edge gives the next tap no click, unless the page takes the slide for itself. A slide up or down still scrolls.
        bars.addEventListener('touchmove', e => { if (waiting && e.cancelable && e.touches.length === 1 && sideways(e.touches[0])) e.preventDefault(); }, { passive: false });
        /* The control whose part lies under the finger. The area around a part is at least 56 pixels wide and high. */
        function under(e) {
            const m = view.querySelector('svg').getScreenCTM();
            const near = live.controls.filter(c => c.part).flatMap(c => [].concat(c.part).map(part => ({ c, p: drawn.parts.find(q => name(q) === part) }))).filter(q => q.p).map(({ c, p }) => { return { c, x: Math.abs(e.clientX - m.a * p.x - m.e), y: Math.abs(e.clientY - m.d * p.y - m.f) }; });
            return (near.filter(q => q.x <= Math.max(28, 30 * m.a) && q.y <= 28).sort((p, q) => p.x + p.y - q.x - q.y)[0] || {}).c;
        }
        view.addEventListener('pointermove', e => { view.style.cursor = under(e) ? 'pointer' : ''; });
        view.addEventListener('click', e => {
            const c = under(e);
            if (!c) return;
            if (waiting) { lead(); return; }
            change(c.key, c.tap ? c.tap(state[c.key]) : !state[c.key]);
            // The page enlarges small letters in the next frame, and the drawing can grow with them.
            const whole = () => frame.scrollIntoView({ block: 'nearest' });
            whole();
            requestAnimationFrame(() => requestAnimationFrame(whole));
        });
        let toggles = null;
        for (const c of live.controls) {
            const joined = c.toggle && toggles, row = joined || make('div', c.toggle ? 'lc-row lc-toggles' : 'lc-row');
            toggles = c.toggle ? row : null;
            if (c.toggle) {
                const b = make('button', 'ga-step-button', c.toggle);
                b.type = 'button';
                b.addEventListener('click', () => change(c.key, !state[c.key]));
                refresh.push(() => { b.setAttribute('aria-pressed', String(state[c.key])); lock(b); });
                row.appendChild(b);
            } else if (c.button) {
                const b = make('button', 'ga-step-button');
                b.type = 'button';
                b.addEventListener('click', () => change(c.key, !state[c.key]));
                refresh.push(() => { b.textContent = c.button(state[c.key]); lock(b); });
                row.appendChild(b);
            } else if (c.choices) {
                row.setAttribute('role', 'group');
                row.setAttribute('aria-label', c.label);
                row.appendChild(make('span', 'lc-name', c.label));
                for (const [value, words] of c.choices) {
                    const b = make('button', 'ga-step-button', words);
                    b.type = 'button';
                    b.addEventListener('click', () => change(c.key, value));
                    refresh.push(() => { b.setAttribute('aria-pressed', String(state[c.key] === value)); lock(b); });
                    row.appendChild(b);
                }
            } else {
                // The knob stands below the mark of the chart.
                if (live.cycle && !live.gauge && live.cycle.key === c.key) row.className += ' lc-timed';
                const label = make('label', 'lc-name', c.label), out = make('output', 'lc-value'), input = make('input', 'lc-slider');
                input.id = el.id + '-' + c.key;
                label.setAttribute('for', input.id);
                out.setAttribute('for', input.id);
                // With a list of values, the slider counts their places.
                const { min, max, step } = c.values ? { min: 0, max: c.values.length - 1, step: 1 } : c, place = () => c.values ? c.values.indexOf(state[c.key]) : state[c.key];
                for (const [k, v] of [['type', 'range'], ['min', min], ['max', max], ['step', step], ['value', place()]]) input.setAttribute(k, v);
                input.addEventListener('input', () => { change(c.key, c.values ? c.values[+input.value] : +input.value); if (waiting) lead(); });
                input.addEventListener('keydown', e => { if (waiting && /^(Arrow|Page|Home|End|Enter| )/.test(e.key)) { e.preventDefault(); lead(); } });
                refresh.push(() => { const words = number(state[c.key]) + ' ' + c.unit; input.value = place(); out.textContent = words; input.setAttribute('aria-valuetext', words); lock(input); });
                [label, out, input].forEach(e => row.appendChild(e));
            }
            if (!joined) bars.appendChild(row);
        }
        [shares, bars, say].forEach(e => side.appendChild(e));
        [view, side].forEach(e => frame.appendChild(e));
        el.innerHTML = '';
        el.appendChild(frame);
        show();
        /* The answer unlocks the controls, and a button below it leads back to the drawing. */
        function answered() {
            question.classList.remove('lc-asked');
            if (waiting) { waiting = false; show(); }
            const go = make('button', 'ga-step-button lc-go', live.go);
            go.type = 'button';
            go.addEventListener('click', () => {
                if (live.from) { Object.assign(state, live.from); show(); }
                frame.scrollIntoView({ block: 'start' });
                bars.querySelector('input, button').focus({ preventScroll: true });
            });
            question.querySelector('.cp-then').after(go);
        }
        if (question && question.classList.contains('cp-done')) answered();
        else if (question && typeof MutationObserver !== 'undefined') new MutationObserver((_, o) => {
            if (!question.classList.contains('cp-done')) return;
            o.disconnect();
            answered();
        }).observe(question, { attributes: true, attributeFilter: ['class'] });
        // Room for the longest sentence, so that nothing jumps while the reader moves a slider.
        art().roomFor(frame, say, () => [live.wait || '', ...states(live).map(s => picture(live, s).words)]);
    }

    const LiveCircuit = { linear, nodal, operate, solve, sine, ramp, picture, markup, states, cut, number, mount };
    root.LiveCircuit = LiveCircuit;
    if (typeof module !== 'undefined' && module.exports) module.exports = LiveCircuit;
})(typeof window !== 'undefined' ? window : globalThis);
