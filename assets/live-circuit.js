/* live-circuit.js - circuit drawings that answer.

   LiveCircuit.mount() shows a circuit with a slider or a switch. After each change
   it reads the circuit from the drawing itself, solves it and draws it again with
   the new voltages and currents. The lesson states only what is drawn: a resistor
   gets its value from the label that the reader sees, and the wires say what is
   connected. So a picture cannot show another circuit than the one that was solved.

   Direct current only. tools/solve-dc.js uses nodal() for the build tables of the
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
       second, short for a wire. The labs also use E, a controlled source, and OA, an ideal op-amp.
       Returns the node voltages and then the current through each V, short, E and OA, or null. */
    function nodal(parts, count, at) {
        const size = count + parts.filter(p => p.type === 'V' || p.type === 'E' || p.type === 'OA' || p.type === 'short').length;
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
            }
        }
        return linear(A, rhs);
    }

    /* All voltages and currents of a circuit of R, V, I, short and open. volts(node) is null where no part leads to the
       reference. amps[k] flows through part k from its first node to its second. */
    function operate(parts, reference) {
        const parent = new Map(), find = a => { while (parent.has(a) && parent.get(a) !== a) a = parent.get(a); return a; };
        for (const p of parts) if (p.type !== 'open' && p.type !== 'I') { const [a, b] = p.n.map(find); parent.set(a, b); if (!parent.has(b)) parent.set(b, b); }
        // Each separate piece of the circuit needs one node to measure from.
        const base = new Map([[find(reference), reference]]), rows = new Map();
        for (const node of parts.flatMap(p => p.n)) {
            if (!base.has(find(node))) base.set(find(node), node);
            if (base.get(find(node)) !== node && !rows.has(node)) rows.set(node, rows.size);
        }
        for (const p of parts) if (p.type === 'I' && find(p.n[0]) !== find(p.n[1])) throw Error('a current source without a way back');
        const x = nodal(parts, rows.size, node => rows.has(node) ? rows.get(node) : -1);
        if (!x || !x.every(Number.isFinite)) throw Error('the circuit has no single solution');
        const level = node => rows.has(node) ? x[rows.get(node)] : 0;
        let k = rows.size;
        const amps = parts.map(p => p.type === 'R' ? (level(p.n[0]) - level(p.n[1])) / p.v : p.type === 'I' ? p.v : p.type === 'open' ? 0 : x[k++]);
        return { volts: node => find(node) === find(reference) ? level(node) : null, amps };
    }

    // ---------- From a drawing to its circuit ----------
    const UNITS = { V: 1, mV: 1e-3, A: 1, mA: 1e-3, 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6 };
    /* The number in a printed value such as "4.7 kΩ". */
    function printed(p, units) {
        for (const text of [p.value, p.label]) {
            const m = /^([\d.]+) (\S+)$/.exec(text || '');
            if (m && units.includes(m[2])) return m[1] * UNITS[m[2]];
        }
        throw Error(`${p.key} ${p.label || ''} shows no value in ${units}`);
    }
    const OHMS = ['Ω', 'kΩ', 'MΩ'];
    const KINDS = {
        // volts and ohms: for a drawing that does not print the value, because its lesson has not introduced the unit yet.
        battery: p => ['V', p.volts || printed(p, ['V', 'mV'])], vsource: p => ['V', printed(p, ['V', 'mV'])],
        isource: p => ['I', printed(p, ['A', 'mA'])],
        resistor: p => ['R', printed(p, OHMS)],
        lamp: p => ['R', p.ohms || printed(p, OHMS)],
        switch_spst: p => [p.pressed ? 'short' : 'open'],
        meter: p => [p.letter === 'A' ? 'short' : 'open']      // an ideal ammeter is a wire, an ideal voltmeter a gap
    };
    const name = p => p.label || p.key;
    const spot = (x, y) => x + ',' + y;

    /* Solves a drawing. d is a spec of ComponentModels.diagram(). Each stretch of wire becomes a part without resistance,
       so the current is known at every place. Wires join at their ends, at a dot and at the pin of a part. */
    function solve(d) {
        const pins = d.parts.map(p => Object.values(models().draw(p.key, p).pins)), arrows = d.arrows || [], parts = [], pieces = [];
        const points = [...pins.flat().map(q => [q.x, q.y]), ...d.wires.flatMap(w => [w[0], w[w.length - 1]]), ...(d.dots || []), ...arrows.map(a => [a.x, a.y])];
        d.parts.forEach((p, k) => {
            if (p.key === 'ground') return;
            if (!KINDS[p.key]) throw Error('live-circuit.js cannot solve a ' + p.key);
            const [type, v] = KINDS[p.key](p);
            parts.push({ of: k, type, v, n: pins[k].map(q => spot(q.x, q.y)) });
        });
        d.wires.forEach((wire, w) => wire.slice(1).forEach((b, i) => {
            const a = wire[i], along = p => (p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]), far = along(b);
            const on = p => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1e-6 && along(p) > 0 && along(p) < far;
            const stops = [a, ...points.filter(on).sort((p, q) => along(p) - along(q)), b].filter((p, j, all) => !j || spot(...p) !== spot(...all[j - 1]));
            stops.slice(1).forEach((q, j) => { pieces.push({ wire: w, from: stops[j], to: q, k: parts.length }); parts.push({ type: 'short', n: [spot(...stops[j]), spot(...q)] }); });
        }));
        const grounds = d.parts.flatMap((p, k) => p.key === 'ground' ? [spot(pins[k][0].x, pins[k][0].y)] : []);
        grounds.slice(1).forEach(g => parts.push({ type: 'short', n: [grounds[0], g] }));
        const source = parts.find(p => p.type === 'V'), { volts, amps } = operate(parts, grounds[0] || source.n[1]);
        const part = label => { const p = parts.find(q => q.of !== undefined && name(d.parts[q.of]) === label); if (!p) throw Error('no part ' + label); return p; };
        return {
            at: (x, y) => volts(spot(x, y)),
            across: label => { const [a, b] = part(label).n.map(volts); return a === null || b === null ? null : a - b; },
            through: label => amps[parts.indexOf(part(label))],
            // The current at an arrow is positive when it flows the way the arrow points.
            arrows: arrows.map(a => {
                const q = pieces.find(p => [p.from, p.to].some(e => e[0] === a.x && e[1] === a.y));
                if (!q) throw Error('an arrow lies beside its wire');
                const [ux, uy] = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] }[a.dir];
                return amps[q.k] * Math.sign(ux * (q.to[0] - q.from[0]) + uy * (q.to[1] - q.from[1]));
            }),
            parts: d.parts.map((p, k) => { const q = parts.find(e => e.of === k); return q ? amps[parts.indexOf(q)] : null; }),
            wires: d.wires.map((_, w) => Math.max(...pieces.filter(p => p.wire === w).map(p => Math.abs(amps[p.k]))))
        };
    }

    // ---------- The picture ----------
    const PALE = '#5d6f86', CURRENT = '#fbbf24', VOLTAGE = '#e6edf3', SHARES = ['#6ee7ff', '#a78bfa', '#34d399'];
    const NONE = 1e-9;                  // amperes. Below this no current flows.
    /* At most four digits and three decimals, without the zeros at the end. */
    const number = x => { if (!Number.isFinite(x)) throw Error('no number to print'); return String(+(+x.toPrecision(4)).toFixed(3) || 0).replace('-', '−'); };
    const units = { volts: v => number(v) + ' V', amps: a => number(a * 1000) + ' mA' };

    /* One state of a live circuit: what to draw, and the solution. live.circuit(state, waiting) returns a spec of
       ComponentModels.diagram() with more:
         arrows   [{ x, y, dir, text: [x, y, anchor] }], with the current at the text. The arrow grows with it.
         numbers  [{ x, y, anchor, across: 'R1' }], the voltage across a part. through: 'A1' gives a current without a sign, and
                  at: [x, y] the voltage between a point and the minus end or ground. before: words in front.
         wireColors  a color for single wires, such as the two leads of a meter. The others turn pale without a current.
       ask: true puts a question mark in the place of the number.
       live.full is the current in amperes that gives the largest arrow. */
    function picture(live, state, waiting) {
        const d = live.circuit(state, !!waiting), r = solve(d), say = Object.assign({}, units, live.units), share = live.share || [];
        const texts = [], arrows = [], idle = a => Math.abs(a) < NONE;
        const write = (o, words, color) => texts.push({ x: o.x, y: o.y, anchor: o.anchor, size: o.size || 15, weight: 'bold', color: o.ask ? CURRENT : color, text: (o.before || '') + (o.ask ? '?' : words) });
        (d.arrows || []).forEach((a, i) => {
            const amps = r.arrows[i], turned = { E: 'W', W: 'E', N: 'S', S: 'N' };
            if (!idle(amps) && !a.ask) arrows.push({ x: a.x, y: a.y, dir: amps > 0 ? a.dir : turned[a.dir], size: 0.7 + 1.1 * Math.min(1, Math.abs(amps) / live.full) });
            if (a.text) write({ x: a.text[0], y: a.text[1], anchor: a.text[2], ask: a.ask, size: a.size }, say.amps(Math.abs(amps)), CURRENT);
        });
        for (const o of d.numbers || []) {
            const volts = o.across ? r.across(o.across) : o.at ? r.at(...o.at) : null;
            if (o.through) write(o, say.amps(Math.abs(r.through(o.through))), CURRENT);
            else write(o, volts === null ? 'no voltage' : say.volts(volts), SHARES[share.indexOf(o.across)] || VOLTAGE);
        }
        const spec = {
            width: d.width, height: d.height, title: d.title, dots: d.dots, wires: d.wires, arrows, texts: [...(d.texts || []), ...texts],
            wireColors: r.wires.map((a, i) => (d.wireColors || [])[i] || (idle(a) ? PALE : '')),
            parts: d.parts.map((p, k) => {
                if (r.parts[k] === null || p.letter === 'V') return p;
                return p.key === 'lamp' && !idle(r.parts[k]) ? { ...p, pressed: true, color: CURRENT } : idle(r.parts[k]) && p.key !== 'battery' ? { ...p, color: PALE } : p;
            })
        };
        return { spec, r, words: live.say(state, r), bar: share.length ? bar(live, r) : '' };
    }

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

    /* Every state that the reader can set. */
    function states(live) {
        return live.controls.reduce((list, c) => {
            const values = c.choices ? c.choices.map(v => v[0]) : c.button ? [false, true] : Array.from({ length: Math.round((c.max - c.min) / c.step) + 1 }, (_, i) => +(c.min + i * c.step).toFixed(6));
            return list.flatMap(s => values.map(v => ({ ...s, [c.key]: v })));
        }, [{ ...live.start }]);
    }

    // ---------- On the page ----------
    const make = (tag, cls, txt) => { const e = document.createElement(tag); e.className = cls; if (txt) e.textContent = txt; return e; };

    /* live: { start, controls, circuit, say, full, share, units, wait, go }
         start     the state at the beginning, such as { r2: 2 }
         controls  [{ key, label, min, max, step, unit }] for a slider,
                   [{ key, button: on => 'Open the switch', part: 'S1' }] for a switch. A tap on the drawn part works like the button,
                   [{ key, label, choices: [[value, 'words']] }] for a choice
         say       (state, r) => one sentence about the result, which a screen reader speaks after each change
         wait      the words that stand there until the reader has answered the first question below the drawing. Until
                   then a tap on a control leads to this question. Without wait the reader can try everything at once.
         go        what to try, as the name of the button below the answer, which leads back to the drawing */
    function mount(host, live) {
        const el = typeof host === 'string' ? document.getElementById(host) : host;
        if (!el) return;
        const frame = make('div', 'ga-steps lc'), view = make('div', 'lc-view'), side = make('div', 'lc-side'), shares = make('div', 'lc-share'), bars = make('div', 'lc-controls'), say = make('div', 'ga-step-text lc-say');
        const state = { ...live.start }, refresh = [];
        let drawn;
        const question = live.wait && el.parentNode && el.parentNode.querySelector('.checkpoint');
        let waiting = !!question && !question.classList.contains('cp-done');
        view.id = el.id + '-view';
        say.id = el.id + '-say';
        say.setAttribute('aria-live', 'polite');
        frame.setAttribute('data-clear-navigation', '');      // the round next-lesson button would cover the controls
        function show() {
            const { spec, words, bar: strip } = picture(live, state, waiting);
            drawn = spec;
            view.innerHTML = models().diagram({ ...spec, title: spec.title + (waiting ? '' : ' ' + words) });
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
            const near = live.controls.filter(c => c.part).map(c => { const p = drawn.parts.find(q => name(q) === c.part); return { c, x: Math.abs(e.clientX - m.a * p.x - m.e), y: Math.abs(e.clientY - m.d * p.y - m.f) }; });
            return (near.filter(q => q.x <= Math.max(28, 30 * m.a) && q.y <= 28).sort((p, q) => p.x + p.y - q.x - q.y)[0] || {}).c;
        }
        view.addEventListener('pointermove', e => { view.style.cursor = under(e) ? 'pointer' : ''; });
        view.addEventListener('click', e => {
            const c = under(e);
            if (!c) return;
            if (waiting) { lead(); return; }
            change(c.key, !state[c.key]);
            frame.scrollIntoView({ block: 'nearest' });
        });
        for (const c of live.controls) {
            const row = make('div', 'lc-row');
            if (c.button) {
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
                const label = make('label', 'lc-name', c.label), out = make('output', 'lc-value'), input = make('input', 'lc-slider');
                input.id = el.id + '-' + c.key;
                label.setAttribute('for', input.id);
                out.setAttribute('for', input.id);
                for (const [k, v] of [['type', 'range'], ['min', c.min], ['max', c.max], ['step', c.step], ['value', state[c.key]]]) input.setAttribute(k, v);
                input.addEventListener('input', () => { change(c.key, +input.value); if (waiting) lead(); });
                input.addEventListener('keydown', e => { if (waiting && /^(Arrow|Page|Home|End|Enter| )/.test(e.key)) { e.preventDefault(); lead(); } });
                refresh.push(() => { const words = number(state[c.key]) + ' ' + c.unit; input.value = state[c.key]; out.textContent = words; input.setAttribute('aria-valuetext', words); lock(input); });
                [label, out, input].forEach(e => row.appendChild(e));
            }
            bars.appendChild(row);
        }
        [shares, bars, say].forEach(e => side.appendChild(e));
        [view, side].forEach(e => frame.appendChild(e));
        el.innerHTML = '';
        el.appendChild(frame);
        show();
        if (waiting && typeof MutationObserver !== 'undefined') new MutationObserver((_, o) => {
            if (!question.classList.contains('cp-done')) return;
            o.disconnect();
            waiting = false;
            question.classList.remove('lc-asked');
            show();
            const go = make('button', 'ga-step-button lc-go', live.go);
            go.type = 'button';
            go.addEventListener('click', () => { frame.scrollIntoView({ block: 'start' }); bars.querySelector('input, button').focus({ preventScroll: true }); });
            question.querySelector('.cp-then').after(go);
        }).observe(question, { attributes: true, attributeFilter: ['class'] });
        // Room for the longest sentence, so that nothing jumps while the reader moves a slider.
        art().roomFor(frame, say, () => [live.wait || '', ...states(live).map(s => picture(live, s).words)]);
    }

    const LiveCircuit = { linear, nodal, operate, solve, picture, states, number, mount };
    root.LiveCircuit = LiveCircuit;
    if (typeof module !== 'undefined' && module.exports) module.exports = LiveCircuit;
})(typeof window !== 'undefined' ? window : globalThis);
