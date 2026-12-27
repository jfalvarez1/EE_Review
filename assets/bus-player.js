/* bus-player.js - serial bus messages, one bit at a time (Lessons 20-14 to 20-17).

   BusModels works out who drives which wire and when. It has no access to the
   page, so tools/test-bus-player.js can hand its wire levels to decoders that
   were written separately. A wire level is never stored: resolve() works it out
   from the outputs of all chips, and the color of a trace comes from the same
   answer. So a picture cannot say "the target pulls low" while the model says
   something else.

   BusPlayer draws one moment as two pictures and a sentence, and adds the
   buttons. Time is counted in ticks. A page always shows the same number of
   ticks, so a bit has the same width at every setting. */
(function (root) {
    'use strict';

    const bit = (v, i) => (v >> i) & 1;
    const hex = v => '0x' + v.toString(16).toUpperCase().padStart(2, '0');
    const range = n => Array.from({ length: n }, (_, i) => i);
    const msbFirst = v => range(8).map(i => bit(v, 7 - i));

    // ---------- Timelines ----------
    function timeline(protocol, page, nodes, wires) {
        const drive = {};
        wires.forEach(w => { drive[w.key] = []; });
        return { protocol, page, nodes, wires, drive, ticks: 0, fields: [], steps: [], pages: [], cells: [], names: [], samples: [], marks: [], frames: [], result: { bytes: [], errors: [], text: '' } };
    }
    /* One output drives a wire from t0 to t1. Letting go is not an entry. */
    function put(tl, key, by, level, t0, t1) {
        if (t1 <= t0) return;
        if (level && tl.wires.find(w => w.key === key).open) throw new Error('an open-drain output cannot drive ' + key + ' high');
        const last = tl.drive[key].filter(s => s.by === by).pop();
        if (last && last.t1 === t0 && last.level === level) last.t1 = t1;
        else tl.drive[key].push({ by, level, t0, t1 });
    }
    /* What a wire shows at time t, and why. */
    function resolve(tl, key, t) {
        const wire = tl.wires.find(w => w.key === key), on = tl.drive[key].filter(s => t >= s.t0 && t < s.t1), by = on.map(s => s.by);
        if (!on.length) return wire.open ? { state: 'released', level: 1, by } : { state: 'floating', level: null, by };
        if (on.some(s => s.level !== on[0].level)) return { state: 'fight', level: null, by };
        return { state: 'driven', level: on[0].level, by };
    }
    const levels = (tl, key) => range(tl.ticks).map(t => resolve(tl, key, t).level);
    /* The same answer as a list of stretches in which nothing changes. */
    function runs(tl, key, from, to) {
        const cuts = [...new Set([from, to, ...tl.drive[key].flatMap(s => [s.t0, s.t1])])].filter(t => t >= from && t <= to).sort((a, b) => a - b), out = [];
        cuts.slice(0, -1).forEach((t, i) => {
            const now = resolve(tl, key, t), last = out[out.length - 1];
            if (last && last.state === now.state && last.level === now.level && last.by.join() === now.by.join()) last.t1 = cuts[i + 1];
            else out.push(Object.assign({ t0: t, t1: cuts[i + 1] }, now));
        });
        return out;
    }
    const character = v => v > 32 && v < 127 ? `, the character ${String.fromCharCode(v)}` : '';

    // ---------- UART ----------
    /* 100 ticks are one bit time of the sender. error is how much faster the
       clock of the receiver runs, in percent. */
    function uart(o) {
        const B = 100, rate = o.double ? 2 : 1 + (o.error || 0) / 100, parity = o.parity || 'none', withParity = parity !== 'none';
        const sent = o.follow ? [o.byte, o.byte] : [o.byte], size = withParity ? 11 : 10;
        const tl = timeline('uart', 13 * B, [{ key: 'ctl', label: 'Sender', letter: 'S' }, { key: 'tgt', label: 'Receiver', letter: 'R' }], [{ key: 'TX' }]);
        const line = [1];
        const field = (label, from, to, by = 'ctl') => tl.fields.push({ label, t0: from * B, t1: to * B, by, bits: label === 'idle' ? '' : line.slice(from, to).join('') });
        sent.forEach((v, f) => {
            const at = line.length, data = range(8).map(i => bit(v, i)), ones = data.reduce((a, b) => a + b, 0);
            line.push(0, ...data, ...(withParity ? [(ones + (parity === 'odd' ? 1 : 0)) % 2] : []), 1);
            tl.pages.push({ t0: (at - 1) * B, t1: (at + 12) * B, label: f ? 'Second byte' : 'Sent byte ' + hex(v) });
            if (!f) field('idle', 0, 1);
            field('start', at, at + 1);
            field('data ' + hex(v), at + 1, at + 9);
            if (withParity) field('parity ' + line[at + 9], at + 9, at + 10);
            field('stop', at + size - 1, at + size);
            ['start', ...range(8).map(i => 'D' + i), ...(withParity ? ['P'] : []), 'stop'].forEach((name, i) => {
                tl.names.push({ text: name, t0: (at + i) * B, t1: (at + i + 1) * B, low: name === 'start' ? 1 : 0 });
                tl.cells.push({ wire: 'TX', t0: (at + i) * B, t1: (at + i + 1) * B, text: String(line[at + i]) });
            });
        });
        const busy = line.length, end = tl.pages[tl.pages.length - 1].t1 / B;
        while (line.length < end) line.push(1);
        field('idle', busy, end);
        line.forEach((v, i) => put(tl, 'TX', 'ctl', v, i * B, (i + 1) * B));
        tl.ticks = end * B;

        const level = t => { const i = Math.floor(t / B); return i < line.length ? line[i] : 1; };
        const pageOf = t => { const i = tl.pages.findIndex((p, k) => t < p.t1 - (k < tl.pages.length - 1 ? 2 * B : 0)); return i < 0 ? tl.pages.length - 1 : i; };
        /* The sender's register moves to the right, the end at which bits leave. */
        const left = t => {
            const f = Math.min(sent.length - 1, Math.max(0, Math.floor((t / B - 1) / size))), done = Math.floor(t / B - 1 - f * size) - 1;
            return range(8).map(j => { const i = 7 - j + Math.max(0, done); return i < 8 ? String(bit(sent[f], i)) : ''; });
        };
        let got = [];
        const step = (t, kind, more) => tl.steps.push(Object.assign({
            t, kind, wire: 'TX', page: pageOf(t), left: 'ctl', right: 'tgt', reader: kind === 'idle' ? null : 'tgt', field: Math.max(0, tl.fields.findIndex(x => t >= x.t0 && t < x.t1)),
            cells: { ctl: left(t), tgt: range(8).map(j => j < got.length ? String(got[got.length - 1 - j]) : '') }, hot: { ctl: null, tgt: null }
        }, more));
        step(0.5 * B, 'idle', {});
        for (let from = 0, edge; ; ) {
            edge = line.findIndex((v, i) => i > 0 && i * B >= from && v === 0 && line[i - 1] === 1);
            if (edge < 0) break;
            const at = n => edge * B + (n + 0.5) * B / rate, stopAt = withParity ? 10 : 9;
            const real = (edge - 1) % size === 0 && edge < busy;
            got = [];
            step(edge * B, 'edge', { real });
            range(stopAt + 1).forEach(n => {
                const t = at(n), v = level(t), data = n > 0 && n < 9;
                if (t < tl.ticks) { tl.samples.push({ wire: 'TX', t }); tl.marks.push({ t, text: String(v) }); }
                if (data) got.push(v);
                const value = got.reduce((a, b, i) => a + (b << i), 0), more = { n, v };
                if (data) more.hot = { ctl: 7, tgt: 0 };
                if (n === 9 && withParity) more.good = (got.reduce((a, b) => a + b, 0) + v + (parity === 'odd' ? 1 : 0)) % 2 === 0;
                if (n === 9 && withParity && !more.good) tl.result.errors.push('parity');
                if (n === stopAt) {
                    more.byte = value;
                    if (v) tl.result.bytes.push(value); else tl.result.errors.push('framing');
                }
                more.sender = Math.floor(t / B - 1) % size - 1;
                step(Math.min(t, tl.ticks - 1), n === 0 ? 'begin' : data ? 'data' : n === stopAt ? 'stop' : 'parity', more);
            });
            const last = tl.steps[tl.steps.length - 1];
            if (at(stopAt) < tl.ticks) tl.frames.push({ t0: at(0), t1: at(stopAt), text: !last.v ? 'framing error' : 'byte ' + hex(last.byte) + (got.length && tl.result.errors.includes('parity') ? ', parity error' : '') });
            from = at(stopAt);
        }
        tl.sent = sent;
        const r = tl.result, names = r.bytes.map(hex).join(' and ');
        r.text = `The sender sends ${sent.map(hex).join(' and ')}. ` + (r.bytes.length ? `The receiver reads ${names}` : 'The receiver reads no byte') +
            (r.errors.includes('framing') ? ' and reports a framing error.' : r.errors.includes('parity') ? ' and reports a parity error.' : '.');
        if (o.double) r.text = r.text.replace('The receiver reads', 'The receiver runs at double speed and reads');
        return tl;
    }

    // ---------- SPI ----------
    /* Four ticks are one clock. The target works in modes 0 and 3 only, as most
       flash chips do: it reads MOSI when SCK rises and changes MISO when SCK
       falls. A letter z in a reply means that the target leaves MISO alone. */
    function spi(o) {
        const mode = o.mode || 0, idle = mode >> 1, late = mode & 1, good = mode === 0 || mode === 3, count = o.out.length;
        const order = o.lsb ? range(8) : range(8).map(i => 7 - i);
        const outBits = o.out.flatMap(v => order.map(i => bit(v, i)));
        const back = o.out.map((_, b) => o.back[b] === undefined ? 'zzzzzzzz' : o.back[b]);
        const backBits = back.flatMap(v => typeof v === 'string' ? Array.from(v, c => c === 'z' ? null : Number(c)) : order.map(i => bit(v, i)));
        const n = outBits.length, c = k => 4 + 4 * k, end = c(n);
        const tl = timeline('spi', 40, [{ key: 'ctl', label: 'Controller', letter: 'C' }, { key: 'tgt', label: o.chip || 'Target', letter: 'T' }], [{ key: 'CS' }, { key: 'SCK' }, { key: 'MOSI' }, { key: 'MISO' }]);
        tl.ticks = end + 4;
        put(tl, 'CS', 'ctl', 1, 0, 1); put(tl, 'CS', 'ctl', 0, 1, end + 2); put(tl, 'CS', 'ctl', 1, end + 2, tl.ticks);
        put(tl, 'SCK', 'ctl', idle, 0, c(0));
        range(n).forEach(k => { const first = late ? 1 - idle : idle; put(tl, 'SCK', 'ctl', first, c(k), c(k) + 2); put(tl, 'SCK', 'ctl', 1 - first, c(k) + 2, c(k) + 4); });
        put(tl, 'SCK', 'ctl', idle, end, tl.ticks);
        // The controller changes MOSI half a clock before it reads.
        if (late) put(tl, 'MOSI', 'ctl', 0, 0, c(0)); else put(tl, 'MOSI', 'ctl', 0, 0, 1);
        outBits.forEach((v, k) => put(tl, 'MOSI', 'ctl', v, k || late ? c(k) : 1, k === n - 1 ? tl.ticks : c(k + 1)));
        // The target changes MISO at each falling edge. With SCK low at the start, its first bit comes with CS.
        const falls = range(n).map(k => mode === 0 ? c(k) + 4 : mode === 3 ? c(k) : c(k) + 2), shows = k => idle ? falls[k] : k ? falls[k - 1] : 1;
        backBits.forEach((v, k) => { if (v !== null) put(tl, 'MISO', 'tgt', v, shows(k), k === n - 1 ? end + 2 : shows(k + 1)); });
        const rises = k => mode === 0 || mode === 3 ? c(k) + 2 : mode === 1 ? c(k) : c(k) + 4;

        tl.fields.push({ label: 'CS low', t0: 0, t1: c(0), by: 'ctl', bits: '' });
        range(count).forEach(b => {
            tl.pages.push({ t0: 32 * b, t1: 32 * b + 40, label: count > 1 ? `Byte ${b + 1} of ${count}` : 'One byte each way' });
            const text = backBits.slice(8 * b, 8 * b + 8).map(v => v === null ? '-' : v).join('');
            tl.fields.push({ label: o.names ? o.names[b] : `${hex(o.out[b])} out, ${hex(back[b])} back`, t0: c(8 * b), t1: c(8 * b + 8), by: 'both', bits: outBits.slice(8 * b, 8 * b + 8).join('') + ' out, ' + text + ' back' });
        });
        tl.fields.push({ label: 'CS high', t0: end, t1: tl.ticks, by: 'ctl', bits: '' });
        range(n).forEach(k => {
            const at = { t0: c(k), t1: c(k) + 4 };
            tl.cells.push(Object.assign({ wire: 'MOSI', text: String(outBits[k]), quiet: !good }, at), Object.assign({ wire: 'MISO', text: backBits[k] === null ? '' : String(backBits[k]), quiet: !good }, at));
            tl.names.push(Object.assign({ text: String(o.lsb ? k % 8 : 7 - k % 8) }, at));
            tl.samples.push({ wire: 'MOSI', t: rises(k) }, { wire: 'MISO', t: c(k) + 2 });
        });

        /* The registers after k bits of byte b. Each cell knows whose bit it holds. */
        const registers = (b, k) => {
            const mine = range(8).map(i => ({ s: String(outBits[8 * b + i]), by: 'ctl' })), theirs = range(8).map(i => { const v = backBits[8 * b + i]; return { s: v === null ? '-' : String(v), by: 'tgt' }; });
            const a = mine.slice(k).concat(theirs.slice(0, k)), z = theirs.slice(k).concat(mine.slice(0, k));
            return o.lsb ? { ctl: a.reverse(), tgt: z.reverse() } : { ctl: a, tgt: z };
        };
        const blank = who => range(8).map(() => ({ s: '?', by: who }));
        const step = (t, kind, b, k, more) => tl.steps.push(Object.assign({ t, kind, page: b, field: kind === 'select' ? 0 : kind === 'release' ? count + 1 : b + 1, cells: good || !k ? registers(b, k) : { ctl: blank('tgt'), tgt: blank('ctl') } }, more));
        const next = k => ({ out: outBits[k], back: backBits[k], begins: k > 0 && backBits[k] !== null && backBits[k - 1] === null, first: k === 0, loads: k > 0 && k % 8 === 0 });
        step(1, 'select', 0, 0, { mode, back: backBits[0] });
        const given = b => backBits.slice(8 * b, 8 * b + 8).filter(v => v !== null).length;
        range(n).forEach(k => {
            const b = Math.floor(k / 8), i = k % 8;
            if (mode === 3) step(c(k), 'change', b, i, next(k));
            if (mode === 1) step(c(k), 'badTarget', b, i, {});
            step(c(k) + 2, good ? 'read' : 'badController', b, i + 1, { out: outBits[k], back: backBits[k], starts: mode === 1 ? backBits[k] === null && typeof backBits[k + 1] === 'number' : typeof backBits[k] === 'number' && (k === 0 || backBits[k - 1] === null), last: i === 7, given: given(b) });
            if (mode === 0) k < n - 1 ? step(c(k) + 4, 'change', Math.floor((k + 1) / 8), (k + 1) % 8, next(k + 1)) : step(c(k) + 4, 'rest', b, 8, {});
            if (mode === 2) step(c(k) + 4, 'badTarget', b, i + 1, {});
        });
        step(end + 2, 'release', count - 1, 8, {});
        const value = bits => bits.some(v => v === null) ? null : bits.reduce((a, v, i) => a + (v << order[i]), 0);
        if (good) {
            tl.result.bytes = range(count).map(b => value(backBits.slice(8 * b, 8 * b + 8)));
            tl.result.heard = o.out.slice();
            const real = tl.result.bytes.filter(v => v !== null);
            tl.result.text = o.result || `The target reads ${o.out.map(hex).join(', ')}. The controller reads ${real.map(hex).join(', ')}.`;
        } else {
            tl.result.errors.push('changing');
            tl.result.text = `Mode ${mode} does not fit this chip. Every read falls on an edge at which the wire changes, so neither side can trust a bit.`;
        }
        return tl;
    }

    // ---------- Game controller: a shift register that is read bit by bit ----------
    const BUTTONS = ['A', 'B', 'Select', 'Start', 'Up', 'Down', 'Left', 'Right'];
    function shiftin(o) {
        const tl = timeline('shiftin', 42, [{ key: 'tgt', label: 'Gamepad', letter: 'G' }, { key: 'ctl', label: 'Console', letter: 'C' }], [{ key: 'LATCH' }, { key: 'CLK' }, { key: 'DATA' }]);
        const wire = BUTTONS.map(b => o.pressed.includes(b) ? 0 : 1), c = k => 8 + 4 * k;
        tl.ticks = 42;
        tl.pages.push({ t0: 0, t1: 42, label: 'One reading of all eight buttons' });
        put(tl, 'LATCH', 'ctl', 0, 0, 2); put(tl, 'LATCH', 'ctl', 1, 2, 6); put(tl, 'LATCH', 'ctl', 0, 6, 42);
        range(8).forEach(k => { put(tl, 'CLK', 'ctl', 1, k ? c(k) - 1 : 0, c(k) + 1); put(tl, 'CLK', 'ctl', 0, c(k) + 1, c(k) + 3); });
        put(tl, 'CLK', 'ctl', 1, c(7) + 3, 42);
        put(tl, 'DATA', 'tgt', 1, 0, 2);
        wire.forEach((v, k) => put(tl, 'DATA', 'tgt', v, k ? c(k) - 1 : 2, c(k) + 3));
        put(tl, 'DATA', 'tgt', 0, c(7) + 3, 42);
        const cells = k => ({ tgt: range(8).map(j => { const i = 7 - j + Math.min(k, 7); return i < 8 ? String(wire[i]) : ''; }), ctl: range(8).map(j => j < k ? String(1 - wire[k - 1 - j]) : '') });
        tl.fields.push({ label: 'LATCH', t0: 0, t1: 8, by: 'ctl', bits: '' });
        tl.steps.push({ t: 3, kind: 'latch', page: 0, field: 0, left: 'tgt', right: 'ctl', wire: 'LATCH', reader: 'tgt', cells: cells(0), hot: {} }, { t: 6, kind: 'open', page: 0, field: 0, left: 'tgt', right: 'ctl', wire: 'LATCH', reader: 'tgt', cells: cells(0), hot: { tgt: 7 } });
        BUTTONS.forEach((name, k) => {
            tl.fields.push({ label: name + (wire[k] ? '' : ' pressed'), t0: c(k), t1: k < 7 ? c(k) + 4 : tl.ticks, by: 'tgt', bits: String(wire[k]) });
            tl.cells.push({ wire: 'DATA', t0: c(k) - 1, t1: c(k) + 3, text: String(wire[k]) });
            tl.names.push({ text: name, t0: c(k) - 1, t1: c(k) + 3, low: k % 2 });
            tl.samples.push({ wire: 'DATA', t: c(k) + 2 });
            tl.steps.push({ t: c(k) + 2, kind: 'button', page: 0, field: k + 1, left: 'tgt', right: 'ctl', wire: 'DATA', reader: 'ctl', name, k, v: wire[k], cells: { tgt: cells(k).tgt, ctl: cells(k + 1).ctl }, hot: { tgt: 7, ctl: 0 } });
        });
        const down = BUTTONS.filter(b => o.pressed.includes(b));
        tl.result.bytes = [wire.reduce((a, v, k) => a + ((1 - v) << k), 0)];
        tl.result.text = down.length ? `Pressed: ${down.join(', ')}.` : 'No button is pressed.';
        return tl;
    }

    // ---------- I2C ----------
    /* Four ticks are one clock. SDA may change in the middle of the low time.
       SCL is high from tick 1 to tick 3 of each bit. */
    const temperatureBytes = c => { const raw = Math.round(c / 0.0625) & 0xFFF; return [raw >> 4, (raw & 15) << 4]; };
    const temperature = (hi, lo) => { const raw = (hi << 4) | (lo >> 4); return (raw > 2047 ? raw - 4096 : raw) * 0.0625; };
    /* The sensor answers to one address only. Every other address, and a sensor that is not connected, ends in NACK. */
    function i2c(o) {
        const two = o.kind === 'arbitrate', own = o.sensor === undefined ? 0x48 : o.sensor, absent = o.present === false, stretch = o.stretch || 0;
        const chip = absent ? 'No sensor' : (o.chip || 'Sensor') + ' ' + hex(own);
        if (two && !(o.address === own && !absent && o.rival > o.address)) throw new Error('controller A has to call the sensor and to win');
        const nodes = two ? [{ key: 'ctl', label: 'Controller A', letter: 'A' }, { key: 'two', label: 'Controller B', letter: 'B' }, { key: 'tgt', label: chip, letter: 'T' }] : [{ key: 'ctl', label: 'Controller', letter: 'C' }, { key: 'tgt', label: chip, letter: 'T', absent }];
        const tl = timeline('i2c', 44, nodes, [{ key: 'SCL', open: true }, { key: 'SDA', open: true }]);
        const high = [], held = [];
        let t = 0, lost = null;
        const empty = range(8).map(() => '');
        const step = more => tl.steps.push(Object.assign({ page: tl.pages.length - 1, field: tl.fields.length - 1, wire: 'SDA', left: 'ctl', right: two && lost === null ? 'two' : 'tgt', cells: { ctl: empty, tgt: empty, two: empty }, hot: {} }, more));
        const field = (label, bits, by, length) => tl.fields.push({ label, t0: t, t1: t + length, by, bits });
        const name = (text, length) => tl.names.push({ text, t0: t, t1: t + length, low: /^ST/.test(text) ? 1 : 0 });
        const page = (from, label) => tl.pages.push({ t0: from, t1: from + 44, label });
        function begin(again) {
            page(t, '');
            field(again ? 'START again' : 'START', '', 'ctl', 4); name('START', 4);
            high.push([again ? t + 1 : 0, t + 3]);
            put(tl, 'SDA', 'ctl', 0, t + 2, t + 4);
            if (two) put(tl, 'SDA', 'two', 0, t + 2, t + 4);
            step({ t: t + 2, kind: again ? 'again' : 'start', reader: absent ? null : 'tgt', two });
            t += 4;
        }
        function finish(more) {
            field('STOP', '', 'ctl', 4); name('STOP', 4);
            put(tl, 'SDA', 'ctl', 0, t, t + 2);
            high.push([t + 1, t + 4]);
            step(Object.assign({ t: t + 2, kind: 'stop', reader: absent ? null : 'tgt', two }, more));
            t += 4;
        }
        /* One byte and its ninth clock. rival is what a second controller sends. */
        function send(v, by, to, ack, label, title, role, rival) {
            const bits = msbFirst(v), other = rival === undefined ? null : msbFirst(rival);
            if (tl.pages[tl.pages.length - 1].label === '') tl.pages[tl.pages.length - 1].label = title; else page(t - 4, title);
            field(label, bits.join(''), by, 32); name(role === 'address' ? `address ${hex(v >> 1)}` : hex(v), role === 'address' ? 28 : 32);
            bits.forEach((b, k) => {
                if (role === 'address' && k === 7) tl.names.push({ text: b ? 'read' : 'write', t0: t, t1: t + 4, low: 1 });
                high.push([t + 1, t + 3]);
                if (!b) put(tl, 'SDA', by, 0, t, t + 4);
                const races = other && lost === null, rivalLow = races && !other[k];
                if (rivalLow) put(tl, 'SDA', 'two', 0, t, t + 4);
                tl.cells.push({ wire: 'SDA', t0: t, t1: t + 4, text: String(b) });
                tl.samples.push({ wire: 'SDA', t: t + 1 });
                const cells = { ctl: empty, tgt: empty, two: other ? other.map(String) : empty }, loses = races && other[k] !== b;
                cells[by] = bits.map(String);
                const full = bits.map((x, j) => j <= k ? String(x) : '');
                const deaf = absent && to === 'tgt', reader = races ? 'two' : deaf ? null : to;
                if (!races && !deaf) cells[to] = full;
                step({ t: t + 1, kind: loses ? 'lost' : races ? 'both' : 'bit', by, reader, b, k, role, value: v, cells, hot: Object.assign({ [by]: k }, reader ? { [reader]: k } : {}), joins: !!other && lost !== null && k === lost + 1 });
                if (loses) lost = k;
                t += 4;
            });
            field(ack ? 'ACK' : 'NACK', ack ? '0' : '1', ack ? to : 'nobody', 4); name(ack ? 'ACK' : 'NACK', 4);
            high.push([t + 1, t + 3]);
            if (ack) put(tl, 'SDA', to, 0, t, t + 4);
            tl.cells.push({ wire: 'SDA', t0: t, t1: t + 4, text: ack ? '0' : '1' });
            tl.samples.push({ wire: 'SDA', t: t + 1 });
            step({ t: t + 1, kind: ack ? 'ack' : by === 'tgt' ? 'enough' : 'missing', by, reader: by, to, own: absent ? null : own, cells: { [by]: bits.map(String), [to]: ack || by === 'tgt' ? bits.map(String) : empty, two: empty } });
            t += 4;
        }
        function wait() {
            page(t - 16, 'The target holds SCL low');
            field('SCL held low', '', 'tgt', 4 * stretch); name('wait', 4 * stretch);
            held.push([t - 1, t + 4 * stretch + 1]);
            step({ t: t + 2, kind: 'held', wire: 'SCL', reader: 'ctl' });
            t += 4 * stretch;
        }
        const present = !absent && o.address === own, w = o.address << 1, bytes = o.bytes || temperatureBytes(o.tempC === undefined ? 25 : o.tempC);
        begin(false);
        if (two) {
            send(w, 'ctl', 'tgt', true, hex(w) + ' write', 'Address byte', 'address', o.rival << 1);
            finish();
            tl.result = { bytes: [w], errors: ['arbitration'], text: `Controller B loses at pulse ${lost + 1} and tries again later. The message of controller A arrives undamaged.` };
        } else if (o.kind === 'write') {
            send(w, 'ctl', 'tgt', present, hex(w) + ' write', 'Address byte, write', 'address');
            if (present) { send(o.pointer || 0, 'ctl', 'tgt', true, 'register ' + (o.pointer || 0), 'Register number'); send(o.data || 0, 'ctl', 'tgt', true, hex(o.data || 0) + ' data', 'Data byte'); }
            finish();
            tl.result = { bytes: present ? [w, o.pointer || 0, o.data || 0] : [w], errors: present ? [] : ['nack'], text: present ? `The controller writes ${hex(o.data || 0)} to register ${o.pointer || 0}.` : `No chip answers at address ${hex(o.address)}.` };
        } else {
            const read = o.kind === 'read2';
            if (!read) {
                send(w, 'ctl', 'tgt', present, hex(w) + ' write', 'Address byte, write', 'address');
                if (present) { send(o.pointer || 0, 'ctl', 'tgt', true, 'register ' + (o.pointer || 0), 'Register number'); begin(true); }
            }
            if (read || present) {
                send(w | 1, 'ctl', 'tgt', present, hex(w | 1) + ' read', 'Address byte, read', 'address');
                if (present) {
                    if (stretch) wait();
                    send(bytes[0], 'tgt', 'ctl', true, hex(bytes[0]) + ' data', 'First data byte');
                    send(bytes[1], 'tgt', 'ctl', false, hex(bytes[1]) + ' data', 'Second data byte');
                }
            }
            const c = temperature(bytes[0], bytes[1]);
            finish(present ? { temperature: c } : {});
            tl.result = present ? { bytes: [...(read ? [] : [w, o.pointer || 0]), w | 1, ...bytes], errors: [], text: `The ${(o.chip || 'Sensor').toLowerCase()} answers ${hex(bytes[0])} and ${hex(bytes[1])}. That is ${String(c).replace('-', '−')} °C.` }
                : { bytes: [read ? w | 1 : w], errors: ['nack'], text: `No chip answers at address ${hex(o.address)}.` };
        }
        tl.ticks = t;
        // SCL is low between its high times. While the target holds it, the controller has already let go.
        high.slice(0, -1).forEach(([, down], i) => {
            const up = high[i + 1][0], hold = held.find(h => h[0] === down);
            put(tl, 'SCL', 'ctl', 0, down, hold ? down + 2 : up);
            if (two && (lost === null || tl.steps.find(s => s.kind === 'lost').t > down)) put(tl, 'SCL', 'two', 0, down, up);
            if (hold) put(tl, 'SCL', 'tgt', 0, down, up);
        });
        tl.pages[tl.pages.length - 1].last = true;
        return tl;
    }

    const BusModels = { uart, spi, shiftin, i2c, resolve, levels, runs, temperature, temperatureBytes, BUTTONS, hex };

    // ---------- Sentences ----------
    const who = (tl, key) => { const s = tl.nodes.find(x => x.key === key).label.replace(/ 0x.*/, ''); return /^Controller [AB]$/.test(s) ? 'controller ' + s.slice(-1) : 'the ' + s.toLowerCase(); };
    const cap = s => s[0].toUpperCase() + s.slice(1);
    const BusText = {
        uart: {
            idle: () => 'The line rests high. The receiver waits for it to fall.',
            edge: s => s.real ? 'The line falls. The receiver starts its own clock and waits for half a bit.' : 'The line falls again. The receiver takes this for the start of a new byte.',
            begin: () => 'Half a bit later the line is still low, so this is a start bit. From now on the receiver reads once per bit time.',
            data: s => `The receiver reads ${s.v} and stores it as bit ${s.n - 1}.` + (s.sender === s.n - 1 ? '' : s.sender < 0 ? ' The sender is still sending the start bit.' : s.sender > 7 ? ' The sender has finished its eight bits.' : ` The sender is at bit ${s.sender}.`),
            parity: s => `The parity bit is ${s.v}. ` + (s.good ? 'The number of ones fits the agreed rule.' : 'The number of ones breaks the agreed rule, so the receiver reports a parity error.'),
            stop: (s, tl) => s.v ? `The stop bit is high, so the byte is complete: ${hex(s.byte)}${character(s.byte)}.` + (tl.sent.includes(s.byte) ? '' : ` The sender sent ${hex(tl.sent[0])}.`) : 'The receiver expects a high stop bit, but the line is low. It reports a framing error.'
        },
        spi: {
            select: s => 'CS goes low. This selects the chip. ' + (s.mode === 3 ? 'Both ends wait until SCK falls.' : s.mode === 2 ? 'The controller puts its first bit on MOSI. The target waits until SCK falls.' :
                (s.back === null ? 'The chip does not drive MISO yet.' : s.mode === 1 ? 'The target puts its first bit on MISO.' : 'Each end puts its first bit on its wire.') +
                (s.mode === 1 ? ' In this mode the controller waits for the first edge of SCK.' : s.back === null ? ' The controller puts its first bit on MOSI.' : '')),
            read: s => `SCK rises. The target reads ${s.out} on MOSI. ` + (s.back === null ? 'Nobody drives MISO, so the controller ignores what it reads there.' : `The controller reads ${s.back} on MISO.`) + (s.last && s.back !== null ? (s.given === 8 ? ' The two registers have now swapped their contents.' : ` Only the last ${s.given} bits of this byte came from the chip.`) : ''),
            change: s => 'SCK falls. ' + (s.back === null ? `The controller ${s.loads ? 'loads its next byte and puts the first bit' : s.first ? 'puts its first bit' : 'puts its next bit'} on MOSI.` : s.begins ? (s.loads ? 'The controller loads its next byte and puts the first bit on MOSI. ' : 'The controller puts its next bit on MOSI. ') + 'From now on the target drives MISO.' :
                s.loads ? 'Each end loads its next byte and puts the first bit on its wire.' : `Each end puts its ${s.first ? 'first' : 'next'} bit on its wire.`),
            rest: () => 'SCK falls for the last time. Every bit has been read.',
            release: () => 'CS goes high. The target lets go of MISO, so another chip could use the wire.',
            badTarget: () => 'SCK rises. The target reads MOSI just as the controller changes it.',
            badController: s => 'SCK falls. The controller reads MISO' + (s.starts ? ' just as the target begins to drive it.' : s.back === null ? ', but nobody drives it.' : ' just as the target changes it.')
        },
        shiftin: {
            latch: () => 'The console raises LATCH. The gamepad copies all eight buttons into its shift register at once.',
            open: () => 'LATCH falls. The register holds the buttons now, and the first one, A, is on DATA.',
            button: s => `The console reads button ${s.name}. DATA is ${s.v ? 'high, so the button is not pressed.' : 'low, so the button is pressed.'}` + (s.k < 7 ? ' When CLK rises, the next button moves to DATA.' : '')
        },
        i2c: {
            start: s => (s.two ? 'Both controllers pull SDA low at the same time while SCL is high.' : 'The controller pulls SDA low while SCL is high.') + ' After this START, every chip on the bus listens.',
            again: () => 'The controller pulls SDA low while SCL is high and sends a second START. No STOP came before it, so the bus was never free.',
            bit: (s, tl) => (s.b ? `${cap(who(tl, s.by))} lets go of SDA and the resistor pulls it high.` : `${cap(who(tl, s.by))} pulls SDA low.`) + (s.reader ? ` SCL rises and ${who(tl, s.reader)} reads ${s.b}.` : s.k ? ' SCL rises.' : ' SCL rises, but the sensor is not there to read the bit.') + (s.role === 'address' && s.k === 7 ? ` This eighth bit means ${s.b ? 'read' : 'write'}.` : '') + (s.joins ? ' The box on the right now shows the sensor.' : ''),
            both: s => (s.b ? 'Both controllers let go of SDA and both read 1.' : 'Both controllers pull SDA low and both read 0.') + (s.k ? '' : ' Neither can tell that the other one is there.'),
            lost: () => 'Controller A pulls SDA low. Controller B sends a 1 but reads 0, so it has lost and stops at once.',
            ack: (s, tl) => `On the ninth pulse ${who(tl, s.by)} lets go of SDA and ${who(tl, s.to)} pulls it low. This ACK means that the byte has arrived.`,
            missing: (s, tl) => 'On the ninth pulse the controller lets go of SDA and no chip pulls it low. This NACK means that no chip has answered.' + (s.own === null ? '' : ` ${cap(who(tl, 'tgt'))} has the address ${hex(s.own)}.`),
            enough: (s, tl) => `On the ninth pulse the controller leaves SDA high. This NACK tells ${who(tl, 'tgt')} to stop sending.`,
            held: (s, tl) => `The controller has let go of SCL, but ${who(tl, 'tgt')} still holds it low. The controller has to wait.`,
            stop: s => (s.two ? 'Controller A' : 'The controller') + ' lets go of SDA while SCL is high. After this STOP the bus is free again.' + (s.temperature === undefined ? '' : ` The two bytes mean ${String(s.temperature).replace('-', '−')} °C.`)
        }
    };
    const sentence = (tl, i) => { const s = tl.steps[i]; return BusText[tl.protocol][s.kind](s, tl); };

    // ---------- Pictures ----------
    const A = () => root.GridArt || (typeof require === 'function' ? require('./grid-art.js') : null);
    const symbols = () => root.ComponentModels || (typeof require === 'function' ? require('./component-models.js') : null);
    const colorOf = (tl, by) => { const I = A().INK; return by === 'two' ? I.ok : by === 'tgt' ? I.violet : I.wire; };
    /* Color and width of a wire. The letters under the bits say the same without color. */
    const look = (tl, r) => { const I = A().INK; return r.state === 'driven' ? { color: colorOf(tl, r.by[0]), width: 2.4 } : r.state === 'fight' ? { color: I.hot, width: 2.4 } : r.state === 'released' ? { color: I.soft, width: 1.4 } : { color: I.steel, width: 1.4 }; };
    const letterOf = (tl, r) => r.state === 'driven' ? r.by.map(k => tl.nodes.find(x => x.key === k).letter).join('') : r.state === 'released' ? 'R' : r.state === 'fight' ? '!' : '';

    /* The resistor of the symbol library, upright, with its middle at (x, y). */
    function resistor(x, y, scale, o) {
        const { line, poly } = A(), at = (px, py) => [x - py * scale, y + px * scale];
        return symbols().get('resistor').ops.map(op => op[0] === 'line' ? line(...at(op[1], op[2]), ...at(op[3], op[4]), o) : poly(op[1].map(p => at(...p)), o)).join('');
    }
    /* A bit on its way along a wire. pts is the path, p runs from 0 to 1. */
    function traveler(pts, p, value, color) {
        const { circle, text, INK } = A(), long = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
        let rest = p * long.reduce((a, b) => a + b, 0), i = 0;
        while (i < long.length - 1 && rest > long[i]) rest -= long[i++];
        const k = long[i] ? rest / long[i] : 0, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k;
        return circle(x, y, 7.5, { fill: INK.bg, color, width: 1.8 }) + text(x, y + 4, value, { size: 11, color, plain: true, bold: true });
    }
    const row = (cells, x, y, w, hot, color) => {
        const { rect, text, INK } = A();
        return cells.map((s, i) => {
            const cell = typeof s === 'object' ? s : { s, color };
            return rect(x + i * w, y, w, 18, { color: i === hot ? INK.warn : INK.faint, width: i === hot ? 2 : 1, r: 0 }) + (cell.s === '' ? '' : text(x + (i + 0.5) * w, y + 13, cell.s, { size: 11.5, color: cell.color, plain: true }));
        }).join('') + (hot === null || hot === undefined ? '' : rect(x + hot * w, y, w, 18, { color: INK.warn, width: 2, r: 0 }));
    };

    /* Two chips and the wires between them. */
    function link(tl, step, phase) {
        const { svg, rect, line, text, circle, INK } = A(), open = tl.wires[0].open, y0 = open ? 70 : 58, gap = 40, L = 118, R = 202, parts = [];
        const rows = tl.wires.map((w, i) => y0 + gap * i), bottom = rows[rows.length - 1] + 62, node = key => tl.nodes.find(x => x.key === key), said = [];
        [[step.left, 4], [step.right, R]].forEach(([key, x]) => {
            // A chip that is not connected is an empty outline without wires.
            if (node(key).absent) { parts.push(rect(x, 24, 114, bottom - 24, { fill: 'none', color: INK.faint, r: 2, width: 1.4, dash: '5 5' }), text(x + 57, 41, node(key).label, { size: 12, plain: true, color: INK.soft })); return; }
            parts.push(rect(x, 24, 114, bottom - 24, { fill: INK.fill, color: colorOf(tl, key), r: 2, width: 1.4 }), text(x + 57, 41, node(key).label, { size: 12, plain: true, bold: true }));
            parts.push(row(step.cells[key], x + 7, bottom - 26, 12.5, step.hot[key], INK.text));
        });
        if (open) parts.push(line(130, 10, 190, 10, { color: INK.warn, width: 1.6 }), text(160, 24, '3.3 V', { size: 10.5, color: INK.warn }));
        tl.wires.forEach((w, i) => {
            const now = resolve(tl, w.key, step.t), style = look(tl, now), y = rows[i], px = i ? 190 : 130, shown = now.level === null ? '-' : now.level;
            if (open) {
                const o = { color: now.state === 'released' ? INK.text : INK.steel, width: 1.5 }, mid = 44;
                parts.push(line(px, 10, px, mid - 14, o), resistor(px, mid, 0.56, o), line(px, mid + 14, px, y, o), circle(px, y, 2.6, { fill: o.color }));
            }
            parts.push(line(L, y, node(step.right).absent ? 194 : R, y, style), text(160, y - 10, `${w.key} = ${shown}`, { size: 11, bold: w.key === step.wire }));
            [[step.left, 110, 'end'], [step.right, 210, 'start']].forEach(([key, x, anchor]) => {
                if (node(key).absent) return;
                const drives = now.by.includes(key), reads = step.reader === key && step.wire === w.key;
                const says = drives ? (open ? 'pulls low' : `drives ${now.level}`) : reads ? (step.kind === 'edge' ? 'waits' : `reads ${shown}`) : open && (key !== 'tgt' || step.by === key) ? 'lets go' : 'listens';
                parts.push(text(x, y + 4, says, { size: 11, anchor, plain: true, color: drives ? colorOf(tl, key) : INK.soft }));
                said.push(`${node(key).label} ${says} on ${w.key}`);
            });
            if (phase < 1 && phase > 0 && step.wire === w.key && step.reader && step.kind !== 'edge' && now.level !== null) {
                const from = now.state === 'released' ? px : now.by[0] === step.left ? L : R, to = step.reader === step.left ? L : R;
                parts.push(traveler([[from, y], [to, y]], phase, now.level, style.color));
            }
        });
        return svg(320, bottom + 6, said.join('. ') + '.', parts);
    }

    /* SPI: the two shift registers form a ring through MOSI and MISO. */
    function ring(tl, step, phase, lsb) {
        const { svg, rect, line, poly, text, head, INK } = A(), flip = x => lsb ? 320 - x : x, parts = [], w = 20, x0 = 80;
        const now = k => resolve(tl, k, step.t), mosi = [[80, 53], [48, 53], [48, 92], [276, 92], [276, 163], [240, 163]].map(p => [flip(p[0]), p[1]]), miso = [[80, 163], [26, 163], [26, 118], [298, 118], [298, 53], [240, 53]].map(p => [flip(p[0]), p[1]]);
        parts.push(rect(64, 20, 192, 48, { fill: INK.fill, color: INK.wire, r: 2, width: 1.4 }), rect(64, 148, 192, 48, { fill: INK.fill, color: INK.violet, r: 2, width: 1.4 }));
        parts.push(text(160, 37, tl.nodes[0].label, { size: 12, plain: true, bold: true }), text(160, 190, tl.nodes[1].label, { size: 12, plain: true, bold: true }));
        [['MOSI', mosi, 160, 87], ['MISO', miso, 160, 113]].forEach(([k, pts, x, y]) => {
            const r = now(k), style = look(tl, r), a = pts[4], z = pts[5];
            parts.push(poly(pts, style), head(z[0], z[1], z[0] - a[0], 0, style.color), text(x, y, r.level === null ? `${k}: nobody drives it` : `${k} = ${r.level}`, { size: 11, color: r.level === null ? INK.soft : style.color }));
        });
        const paint = c => c.map(q => ({ s: q.s, color: q.by === 'tgt' ? INK.violet : INK.wire }));
        parts.push(row(paint(step.cells.ctl), x0, 44, w), row(paint(step.cells.tgt), x0, 154, w));
        const cs = now('CS').level, sck = now('SCK').level;
        parts.push(text(160, 135, `CS = ${cs}, SCK = ${sck}`, { size: 11 }));
        if (phase > 0 && phase < 1 && step.kind === 'read') {
            parts.push(traveler(mosi, phase, step.out, INK.wire));
            if (step.back !== null) parts.push(traveler(miso, phase, step.back, INK.violet));
        }
        return svg(320, 202, `The controller register holds ${step.cells.ctl.map(q => q.s).join('')}, the target register holds ${step.cells.tgt.map(q => q.s).join('')}. CS is ${cs ? 'high' : 'low'}, SCK is ${sck ? 'high' : 'low'}.`, parts);
    }

    const X0 = 46, WIDTH = 270;
    /* One trace. Later parts are fainter than the part that has already happened. */
    function trace(tl, key, page, y, now, plain) {
        const { line, INK } = A(), X = t => X0 + (t - page.t0) * WIDTH / (page.t1 - page.t0), to = Math.min(page.end || page.t1, tl.ticks), Y = l => l === null ? y + 11 : l ? y : y + 22;
        let s = '', last = null;
        [[page.t0, Math.min(Math.max(now, page.t0), to), 1], [Math.min(Math.max(now, page.t0), to), to, 0.6]].forEach(([a, b, strength]) => {
            if (b <= a) return;
            runs(tl, key, a, b).forEach(r => {
                const level = plain && r.level === null ? 0 : r.level, o = plain ? { color: INK.wire, width: 1.8 } : Object.assign(look(tl, r), strength < 1 ? { opacity: strength } : {});
                if (last !== null && last !== level) s += line(X(r.t0), Y(last), X(r.t0), Y(level), o);
                s += line(X(r.t0), Y(level), X(r.t1), Y(level), o);
                last = level;
            });
        });
        return s;
    }

    /* The wires over time, one page. */
    function chart(tl, step, before, phase) {
        const { svg, line, rect, text, circle, head, poly, INK } = A(), page = tl.pages[step.page], X = t => X0 + (t - page.t0) * WIDTH / (page.t1 - page.t0), inside = (a, b) => a >= page.t0 && b <= page.t1;
        const from = before && before.page === step.page ? before.t : page.t0, now = from + (step.t - from) * phase, parts = [], gaps = [], data = tl.protocol === 'uart' ? [] : tl.wires.map(w => w.key).filter(k => tl.cells.some(c => c.wire === k));
        let y = 34;
        const top = 24;
        parts.push(text(X0, 13, page.label, { size: 12, anchor: 'start', bold: true }));
        const body = tl.wires.map(w => {
            const here = y, s = [trace(tl, w.key, page, here, now)];
            s.push(text(X0 - 6, here + 15, w.key, { size: w.key.length > 4 ? 10 : 11.5, anchor: 'end' }));
            tl.cells.filter(c => c.wire === w.key && inside(c.t0, c.t1)).forEach(c => {
                const r = resolve(tl, w.key, (c.t0 + c.t1) / 2), x = X((c.t0 + c.t1) / 2);
                const near = Math.abs(x - X(now)) < 2 + 3.5 * letterOf(tl, r).length;                          // the time marker leaves room for a digit or a letter
                if (!c.quiet && c.text !== '' && (c.t0 + c.t1) / 2 <= now + 1) { s.push(text(x, here + 15, c.text, { size: 11.5 })); if (near) gaps.push([here + 3, here + 18]); }
                if (data.includes(w.key) && !c.quiet && near) gaps.push([here + 27, here + 40]);
                if (data.includes(w.key) && !c.quiet) s.push(text(x, here + 37, letterOf(tl, r), { size: 10, color: r.state === 'released' ? INK.soft : look(tl, r).color }));
            });
            tl.samples.filter(m => m.wire === w.key && m.t >= page.t0 && m.t < page.t1).forEach(m => {
                const r = resolve(tl, w.key, m.t), ly = r.level === null ? here + 11 : r.level ? here : here + 22;
                s.push(circle(X(m.t), ly, 2.7, { fill: INK.bg, color: INK.warn, width: 1.6, mark: 'sample' }));
            });
            y += data.includes(w.key) ? 48 : 36;
            return s.join('');
        });
        const stagger = tl.names.some(q => q.low), end = y - 5;                  // the marker ends above the names
        const feet = tl.names.filter(q => inside(q.t0, q.t1)).map(q => text(X((q.t0 + q.t1) / 2), y + 8 + (q.low ? 12 : 0), q.text, { size: 10, color: INK.soft }));
        if (tl.names.length) { parts.push(text(X0 - 6, y + 8, tl.protocol === 'spi' ? 'bit' : tl.protocol === 'uart' ? 'sender' : '', { size: 10, anchor: 'end', color: INK.soft })); y += stagger ? 30 : 18; }
        if (tl.marks.length) {
            parts.push(text(X0 - 6, y + 12, 'receiver', { size: 10, anchor: 'end', color: INK.warn }));
            // The marks show where the receiver will read. A digit appears when it has been read, and a bracket when the byte is complete.
            tl.marks.filter(m => m.t >= page.t0 && m.t < page.t1).forEach(m => parts.push(line(X(m.t), y - 3, X(m.t), y + 2, { color: INK.warn, width: 1.6 }), m.t <= now + 1e-6 ? text(X(m.t), y + 14, m.text, { size: 10.5, color: INK.warn }) : ''));
            tl.frames.filter(f => inside(f.t0, f.t1) && f.t1 <= now + 1e-6).forEach(f => parts.push(poly([[X(f.t0) - 4, y + 19], [X(f.t0) - 4, y + 24], [X(f.t1) + 4, y + 24], [X(f.t1) + 4, y + 19]], { color: INK.warn, width: 1.3 }), text((X(f.t0) + X(f.t1)) / 2, y + 37, f.text, { size: 10.5, color: INK.warn })));
            y += 42;
        }
        const level = tl.wires.map(w => { const r = resolve(tl, w.key, step.t); return `${w.key} is ${r.state === 'floating' ? 'not driven' : r.level ? 'high' : 'low'}`; }).join(', ');
        let at = top;
        const marker = [...gaps, [end, end]].map(([a, b]) => { const s = a - at > 4 ? rect(X(now) - 0.9, at, 1.8, a - at, { fill: INK.warn, r: 0, opacity: 0.6, mark: 'cursor' }) : ''; at = b; return s; }).join('');
        return svg(320, y + 4, `${page.label}. ${level}.`, marker + head(X(now), top + 1, 0, 1, INK.warn, 7), parts, body, feet);
    }

    /* Everything the page shows at step i. phase runs from 0 to 1 while a bit is moving. */
    function frame(tl, i, phase = 1) {
        const step = tl.steps[i];
        return {
            left: tl.protocol === 'spi' ? ring(tl, step, phase, tl.lsb) : link(tl, step, phase), right: chart(tl, step, tl.steps[i - 1], phase),
            sentence: sentence(tl, i), field: step.field, page: step.page
        };
    }

    const build = (protocol, inputs) => { const tl = BusModels[protocol](inputs); tl.lsb = !!inputs.lsb; return tl; };
    /* The same message as a logic analyzer shows it: one color, no names, no numbers but the time.
       o.tick is the length of one tick, o.unit its unit, o.every the distance of the time marks.
       The pages of the player overlap. A recording is cut at the end of each byte instead, and all parts have one time scale. */
    const LEAD = { uart: 100, spi: 4, i2c: 4, shiftin: 0 };
    function capture(protocol, inputs, o) {
        const { svg, line, text, INK } = A(), tl = build(protocol, inputs), cut = tl.pages.map((p, i) => p.t0 + (i ? LEAD[protocol] : 0));
        const end = tl.pages.map((p, i) => i + 1 < cut.length ? cut[i + 1] : Math.min(p.t1, tl.ticks)), width = Math.max(...end.map((e, i) => e - cut[i]));
        return cut.map((t0, i) => {
            const page = { t0, t1: t0 + width, end: end[i] }, X = t => X0 + (t - page.t0) * WIDTH / (page.t1 - page.t0), parts = [];
            let y = 12;
            tl.wires.forEach(w => { parts.push(trace(tl, w.key, page, y, tl.ticks, true), text(X0 - 6, y + 15, (o.names || {})[w.key] || w.key, { size: w.key.length > 4 ? 10 : 11.5, anchor: 'end' })); y += 36; });
            parts.push(line(X0, y, X(page.end), y, { color: INK.faint, width: 1 }));
            for (let v = Math.ceil(page.t0 * o.tick / o.every - 1e-9) * o.every; v <= page.end * o.tick + 1e-9; v += o.every) {
                const x = X(v / o.tick);
                parts.push(line(x, y - 3, x, y + 3, { color: INK.soft, width: 1.2 }));
                if (x < X0 + WIDTH - 8) parts.push(text(x, y + 16, String(Math.round(v * 100) / 100), { size: 10.5, color: INK.soft }));
            }
            parts.push(text(X0 + WIDTH / 2, y + 31, `time in ${o.unit}`, { size: 10.5, color: INK.soft }));
            return svg(320, y + 36, `Captured signals, part ${i + 1} of ${tl.pages.length}`, parts);
        });
    }

    // ---------- Controls ----------
    const parseByte = s => { const v = String(s).trim(), n = /^(0x)?[0-9a-f]{1,2}$/i.test(v) ? parseInt(v.replace(/^0x/i, ''), 16) : v.length === 1 ? v.charCodeAt(0) : NaN; return n >= 0 && n < 256 ? n : null; };
    const CONTROLS = {
        uart: {
            byte: { label: 'Byte to send (hexadecimal)', type: 'byte' },
            error: { label: 'Receiver clock error', type: 'range', min: -8, max: 8, step: 0.5, show: (v, all) => all.double ? 'double speed' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%' },
            parity: { label: 'Parity bit', type: 'choice', options: [['none', 'none'], ['even', 'even'], ['odd', 'odd']] },
            follow: { label: 'A second byte follows at once', type: 'check' }
        },
        spi: {
            out0: { label: 'Byte from the controller (hexadecimal)', type: 'byte' },
            back0: { label: 'Byte from the target (hexadecimal)', type: 'byte' },
            mode: { label: 'Clock mode of the controller', type: 'choice', number: true, options: [[0, '0'], [1, '1'], [2, '2'], [3, '3']] },
            lsb: { label: 'Least significant bit first', type: 'check' }
        },
        shiftin: { pressed: { label: 'Buttons held down', type: 'set', options: BUTTONS } },
        i2c: {
            address: { label: 'Address the controller calls', type: 'range', min: 8, max: 119, step: 1, show: hex },
            tempC: { label: 'Temperature at the sensor', type: 'range', min: -40, max: 125, step: 0.5, show: v => String(v).replace('-', '−') + ' °C' },
            present: { label: 'The sensor is connected', type: 'check' },
            stretch: { label: 'The target holds SCL low for', type: 'range', min: 0, max: 3, step: 1, show: v => v + (v === 1 ? ' bit time' : ' bit times') }
        }
    };
    /* Settings without a meaning for the message on screen are not shown. */
    const unused = (protocol, v) => protocol === 'spi' ? (v.names ? ['back0', 'lsb'] : []) : protocol !== 'i2c' ? [] :
        v.kind === 'arbitrate' ? ['address', 'tempC', 'present', 'stretch'] : v.chip === 'Target' ? ['present'] : ['stretch'];
    const PRESETS = {
        uart: { 'Receiver set to double speed': { byte: 0x4B, double: true }, 'Receiver 6% slow': { byte: 0x4B, error: -6 } },
        spi: {
            'One byte each way': { out: [0x9F], back: [0xEF] },
            'Read the ID of a flash chip': { out: [0x9F, 0, 0, 0], back: ['zzzzzzzz', 0xEF, 0x40, 0x16], names: ['0x9F command', '0xEF maker', '0x40 type', '0x16 size'], chip: 'Flash chip', result: 'The controller sends the command 0x9F. The flash chip answers 0xEF, 0x40, 0x16.' },
            'Read a voltage from an ADC': { out: [0x01, 0x80, 0], back: ['zzzzzzzz', 'zzzzz010', 0x9B], names: ['0x01 start', '0x80 channel 0', 'low 8 bits'], chip: 'ADC', result: 'The ADC answers with ten bits: 10 1001 1011. That is 667.' }
        },
        i2c: {
            'Read the temperature': { address: 0x48, kind: 'regread', tempC: 25 },
            'Sensor missing': { address: 0x48, kind: 'regread', tempC: 25, present: false },
            'A slow target': { address: 0x48, kind: 'regread', tempC: 25, stretch: 2, chip: 'Target' },
            'Two controllers start together': { address: 0x48, rival: 0x49, kind: 'arbitrate' }
        },
        shiftin: {}
    };
    const DEFAULTS = {
        uart: { byte: 0x4B, parity: 'none', error: 0, follow: false, double: false }, spi: { out: [0x9F], back: [0xEF], mode: 0, lsb: false },
        shiftin: { pressed: ['A', 'Right'] }, i2c: { address: 0x48, kind: 'regread', pointer: 0, tempC: 25, present: true, stretch: 0 }
    };
    const LEGEND = {
        uart: [['ctl', 'the sender drives the wire'], ['read', 'the receiver reads here']],
        spi: [['ctl', 'C: the controller drives'], ['tgt', 'T: the target drives'], ['none', 'nobody drives, drawn at half height'], ['read', 'a chip reads here']],
        shiftin: [['ctl', 'C: the console drives'], ['tgt', 'G: the gamepad drives'], ['read', 'the console reads here']],
        i2c: [['ctl', 'C: the controller pulls low'], ['tgt', 'T: the target pulls low'], ['free', 'R: nobody pulls, the resistor holds the wire high'], ['read', 'a chip reads here']],
        arbitrate: [['ctl', 'A: controller A pulls low'], ['two', 'B: controller B pulls low'], ['tgt', 'T: the target pulls low'], ['free', 'R: the resistor holds the wire high'], ['read', 'a chip reads here']]
    };
    const MOMENT = [['now', 'the step you are looking at'], ['later', 'pale: still to come']];
    function legend(key) {
        const { svg, line, circle, head, INK } = A(), c = { ctl: INK.wire, tgt: INK.violet, two: INK.ok, free: INK.soft, none: INK.steel, later: INK.wire };
        return LEGEND[key].concat(MOMENT).map(([k, words]) => `<span class="bp-key">${svg(26, 12, 'Line style: ' + words, k === 'read' ? circle(13, 6, 3.4, { fill: INK.bg, color: INK.warn, width: 1.8 }) : k === 'now' ? line(13, 0, 13, 12, { color: INK.warn, width: 2, opacity: 0.8 }) + head(13, 7, 0, 1, INK.warn, 7) : line(2, 6, 24, 6, { color: c[k], width: k === 'free' || k === 'none' ? 1.6 : 2.8, opacity: k === 'later' ? 0.5 : 1 }))}${words}</span>`).join('');
    }

    /* host: an element or its id. spec: { protocol, inputs, controls: [names], presets: [names] }.
       Returns { set, go, state } so that a test can move the player. */
    function mount(host, spec) {
        const el = typeof host === 'string' ? document.getElementById(host) : host;
        if (!el) return null;
        const id = spec.id || (typeof host === 'string' ? host : el.id), protocol = spec.protocol, base = Object.assign({}, DEFAULTS[protocol], spec.inputs), fields = {}, groups = {};
        let inputs = Object.assign({}, base), tl, at = 0, timer = null, tween = null, visible = true;
        const make = (tag, cls, words) => { const e = document.createElement(tag); if (cls) e.className = cls; if (words !== undefined) e.textContent = words; return e; };
        const button = (cls, words, act) => { const b = make('button', cls, words); b.type = 'button'; b.addEventListener('click', act); return b; };
        const add = (to, ...kids) => { kids.forEach(k => to.appendChild(k)); return to; };
        const still = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

        const panel = make('div', 'bp'), form = make('div', 'bp-inputs'), result = make('p', 'bp-result'), strip = make('div', 'bp-strip'), pictures = make('div', 'bp-stage'), settings = make('details', 'bp-settings'), say = make('p', 'bp-say'), room = make('p', 'bp-say bp-room'), words = make('div', 'bp-words'), bar = make('div', 'bp-bar'), keys = make('div', 'bp-keys'), more = make('details', 'bp-table'), table = make('div', 'table-scroll');
        const picture = (title, words) => { const f = make('figure', 'ga-panel'), box = make('div'), c = make('figcaption'); add(c, make('strong', '', title)); if (words) add(c, make('span', '', words)); add(f, box, c); return { box, figure: f }; };
        const over = picture(protocol === 'uart' ? 'The wire over time' : 'The wires over time'), chipsNow = protocol === 'spi' ? picture('The two shift registers', 'Blue bits started in the controller, violet bits in the target. In clock mode 0, which the player starts with, the bits move by one cell when SCK rises, and the wires change when SCK falls. A dash stands for a bit that no chip drove, and a question mark for a bit that nobody can trust.') : picture(protocol === 'i2c' ? 'Who drives the wires' : 'Inside the two chips');
        const right = over.box, left = chipsNow.box;
        say.setAttribute('aria-live', 'polite');
        room.setAttribute('aria-hidden', 'true');      // holds the height of the longest sentence, so the buttons stay in place
        add(words, say, room);
        panel.setAttribute('data-clear-navigation', '');      // the round next-lesson button would cover the pictures

        (spec.controls || []).forEach(name => {
            const c = CONTROLS[protocol][name], key = `${id}-${name}`, group = groups[name] = make('div', c.type === 'range' ? 'bp-field bp-wide' : 'bp-field');
            if (c.type === 'set') {
                group.setAttribute('role', 'group'); group.setAttribute('aria-label', c.label);
                add(group, make('span', 'bp-label', c.label));
                const boxes = c.options.map(option => { const l = make('label', 'bp-check'), b = make('input'); b.type = 'checkbox'; b.id = `${key}-${option}`; b.addEventListener('change', () => change({ [name]: c.options.filter((_, i) => boxes[i].checked) })); add(l, b, make('span', '', option)); add(group, l); return b; });
                fields[name] = v => boxes.forEach((b, i) => { b.checked = v.includes(c.options[i]); });
            } else if (c.type === 'check') {
                const l = make('label', 'bp-check'), b = make('input'); b.type = 'checkbox'; b.id = key;
                b.addEventListener('change', () => change({ [name]: b.checked }));
                add(group, add(l, b, make('span', '', c.label)));
                fields[name] = v => { b.checked = !!v; };
            } else {
                const l = make('label', 'bp-label', c.label), b = make(c.type === 'choice' ? 'select' : 'input'), out = make('output', 'bp-value');
                l.setAttribute('for', key); b.id = key;
                if (c.type === 'range') { b.type = 'range'; ['min', 'max', 'step'].forEach(k => b.setAttribute(k, c[k])); b.addEventListener('input', () => change({ [name]: Number(b.value) })); fields[name] = (v, all) => { b.value = v; out.textContent = c.show(v, all); }; }
                if (c.type === 'choice') { b.innerHTML = c.options.map(([v, words]) => `<option value="${v}">${words}</option>`).join(''); b.addEventListener('change', () => change({ [name]: c.number ? Number(b.value) : b.value })); fields[name] = v => { b.value = String(v); }; }
                if (c.type === 'byte') {
                    b.type = 'text'; b.setAttribute('maxlength', '4'); b.setAttribute('autocomplete', 'off'); b.setAttribute('spellcheck', 'false');
                    b.addEventListener('change', () => { const v = parseByte(b.value); out.textContent = v === null ? 'Type two digits from 0 to F.' : ''; if (v !== null) change({ [name]: v }); });
                    fields[name] = v => { b.value = hex(v); out.textContent = ''; };
                }
                add(group, l, b, out);
            }
            add(form, group);
        });
        const choose = name => { inputs = Object.assign({}, base, protocol === 'spi' ? { names: undefined, chip: undefined, result: undefined } : {}, PRESETS[protocol][name]); renew(0); };
        const presets = (spec.presets || []).map(name => button('bp-button', name, () => choose(name)));
        add(settings, make('summary', '', 'Change the settings'), form);
        settings.open = !!spec.open;

        const back = button('bp-button', 'Back', () => { stop(); go(at - 1); }), play = button('bp-button bp-play', 'Play', () => timer === null ? start() : stop()), next = button('bp-button', 'Next', () => { stop(); go(at + 1, true); });
        const scrub = make('input', 'bp-scrub'), count = make('span', 'bp-count'), speed = make('select', 'bp-speed'), speedLabel = make('label', 'bp-label', 'Speed');
        scrub.type = 'range'; scrub.setAttribute('min', '0'); scrub.setAttribute('step', '1'); scrub.setAttribute('aria-label', 'Step of the message'); scrub.id = id + '-scrub';
        scrub.addEventListener('input', () => { stop(); go(Number(scrub.value)); });
        speed.id = id + '-speed'; speedLabel.setAttribute('for', speed.id);
        speed.innerHTML = '<option value="0.5">slow</option><option value="1" selected>normal</option><option value="2">fast</option>'; speed.value = '1';
        add(bar, back, play, next, scrub, count, add(make('span', 'bp-speeds'), speedLabel, speed));
        add(more, make('summary', '', 'The whole message as a table'), table);
        // On a phone, the sentence and the buttons stand between the two pictures.
        add(pictures, over.figure, words, bar, chipsNow.figure);
        if (presets.length) add(panel, add(make('div', 'bp-presets'), ...presets));
        add(panel, settings, result, strip, keys, pictures, more);
        el.innerHTML = ''; add(el, panel);

        let chips = [];
        function paint(phase) {
            const f = frame(tl, at, phase);
            left.innerHTML = f.left; right.innerHTML = f.right;
            return f;
        }
        function go(i, moving) {
            at = Math.max(0, Math.min(tl.steps.length - 1, i));
            if (tween !== null) { root.cancelAnimationFrame(tween); tween = null; }
            const f = paint(1);
            say.textContent = f.sentence;
            chips.forEach((c, k) => { if (k === f.field) c.setAttribute('aria-current', 'step'); else if (c.removeAttribute) c.removeAttribute('aria-current'); });
            count.textContent = `Step ${at + 1} of ${tl.steps.length}`;
            scrub.value = String(at);
            back.disabled = at === 0; next.disabled = at === tl.steps.length - 1;
            if (moving && !still() && root.requestAnimationFrame) {
                const long = Math.min(450, 600 / Number(speed.value)), begin = root.performance.now();
                const run = now => {
                    if (el.isConnected === false) { stop(); return; }
                    const p = Math.min(1, (now - begin) / long);
                    paint(p);
                    tween = p < 1 ? root.requestAnimationFrame(run) : null;
                };
                tween = root.requestAnimationFrame(run);
            }
        }
        function stop() { if (timer !== null) { root.clearTimeout(timer); timer = null; } play.textContent = 'Play'; say.setAttribute('aria-live', 'polite'); }
        function start() {
            if (at === tl.steps.length - 1) go(0);
            play.textContent = 'Pause';
            if (Number(speed.value) > 1) say.setAttribute('aria-live', 'off');
            const beat = () => {
                if (el.isConnected === false || !visible) { stop(); return; }
                go(at + 1, true);
                if (at === tl.steps.length - 1) stop(); else timer = root.setTimeout(beat, 1000 / Number(speed.value));
            };
            timer = root.setTimeout(beat, 250);
        }
        function change(part) {
            const was = tl.steps.length - 1 === at;
            // A byte typed for SPI belongs to the plain exchange. It ends a preset with several bytes.
            if (protocol === 'spi' && ('out0' in part || 'back0' in part)) {
                const now = { out0: inputs.out[0], back0: typeof inputs.back[0] === 'number' ? inputs.back[0] : 0xEF };
                Object.assign(now, part);
                inputs = Object.assign({}, inputs, { out: [now.out0], back: [now.back0], names: undefined, chip: undefined, result: undefined });
            } else inputs = Object.assign({}, inputs, part, 'error' in part ? { double: false } : {});
            stop();
            renew(was ? Infinity : at);
        }
        function renew(i) {
            stop();
            tl = build(protocol, inputs);
            const shown = protocol === 'spi' ? Object.assign({}, inputs, { out0: inputs.out[0], back0: typeof inputs.back[0] === 'number' ? inputs.back[0] : 0 }) : inputs;
            const idle = unused(protocol, inputs);
            Object.keys(fields).forEach(k => { fields[k](shown[k], inputs); groups[k].hidden = idle.includes(k); });
            settings.hidden = Object.keys(fields).every(k => idle.includes(k));
            result.textContent = tl.result.text;
            chips = tl.fields.map((f, k) => button('bp-chip', f.label, () => { stop(); go(tl.steps.findIndex(s => s.field === k)); }));
            chips.forEach((c, k) => { if (!tl.steps.some(s => s.field === k)) c.disabled = true; });
            strip.innerHTML = ''; if (strip.replaceChildren) strip.replaceChildren(); add(strip, make('span', 'bp-label', 'Jump to'), ...chips);
            scrub.setAttribute('max', String(tl.steps.length - 1));
            room.textContent = tl.steps.map((_, k) => frame(tl, k, 1).sentence).reduce((a, b) => b.length > a.length ? b : a, '') + ' and so on';
            keys.innerHTML = legend(inputs.kind === 'arbitrate' ? 'arbitrate' : protocol);
            const name = by => by === 'both' ? 'both' : by === 'nobody' ? 'nobody' : tl.nodes.find(x => x.key === by).label;
            table.innerHTML = '<table><thead><tr><th>Part</th><th>Bits in the order sent</th><th>Who drives it</th></tr></thead><tbody>' + tl.fields.map(f => `<tr><td>${f.label}</td><td>${f.bits || 'no data'}</td><td>${name(f.by)}</td></tr>`).join('') + '</tbody></table>';
            go(i === Infinity ? tl.steps.length - 1 : i);
        }
        renew(0);
        /* A button in the text of the lesson: data-player names the player, data-preset its preset, data-settings opens the settings. */
        const wayBack = button('bp-button bp-back', 'Return to the text', () => { const to = wayBack.from; wayBack.remove(); to.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); to.focus({ preventScroll: true }); });
        document.querySelectorAll('[data-player="' + id + '"]').forEach(b => b.addEventListener('click', () => {
            wayBack.from = b;
            bar.appendChild(wayBack);
            if (b.dataset.preset) choose(b.dataset.preset);
            const open = b.dataset.settings !== undefined;
            if (open) settings.open = true;
            (open ? settings : pictures.previousElementSibling || pictures).scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
            (open ? settings.querySelector('summary') : next).focus({ preventScroll: true });
        }));
        if (typeof root.IntersectionObserver === 'function') new root.IntersectionObserver(e => { visible = e[0].intersectionRatio > 0.25 || e[0].intersectionRect.height > 260; if (!visible) stop(); }, { threshold: [0, 0.25, 0.5] }).observe(panel);
        return { set: change, go, state: () => ({ step: at, steps: tl.steps.length, inputs, timeline: tl, playing: timer !== null }) };
    }

    const BusPlayer = { mount, frame, build, capture, sentence, PRESETS, DEFAULTS, CONTROLS, unused, parseByte };
    if (typeof module !== 'undefined' && module.exports) module.exports = { BusModels, BusPlayer };
    root.BusModels = BusModels;
    root.BusPlayer = BusPlayer;
})(typeof window !== 'undefined' ? window : globalThis);
