/* bus-player.js - serial bus messages, one bit at a time (Lessons 20-14 to 20-22, and 35-1 for the I2C bus in an HDMI cable).
   SWD and JTAG belong to Lessons 20-18 and 20-19. I3C and SPMI belong to Lessons 20-21 and 20-22. USB belongs to Lessons 35-8 and 36-5.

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
        if (!on.length && wire.rest !== undefined) return { state: 'released', level: wire.rest, by };      // a resistor holds a wire that nobody drives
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
                const t = at(n), v = level(t), data = n > 0 && n < 9, place = t < (1 + size * sent.length) * B ? Math.floor(t / B - 1) % size - 1 : 8;      // place: the data bit that the sender is on, -1 for its start bit, 8 after its last byte
                if (t < tl.ticks) { tl.samples.push({ wire: 'TX', t }); tl.marks.push({ t, text: String(v) }); }
                if (data) got.push(v);
                const value = got.reduce((a, b, i) => a + (b << i), 0), more = { n, v };
                if (data) more.hot = { ctl: place >= 0 && place < 8 ? 7 : null, tgt: 0 };
                if (n === 9 && withParity) more.good = (got.reduce((a, b) => a + b, 0) + v + (parity === 'odd' ? 1 : 0)) % 2 === 0;
                if (n === 9 && withParity && !more.good) tl.result.errors.push('parity');
                if (n === stopAt) {
                    more.byte = value;
                    if (v) tl.result.bytes.push(value); else tl.result.errors.push('framing');
                }
                more.sender = place;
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
        const host = o.host || 'Controller', part = (o.host ? o.chip : 'sensor').toLowerCase(), place = o.place || 'register', chip = absent ? 'No ' + part : (o.chip || 'Sensor') + ' ' + hex(own);
        if (two && !(o.address === own && !absent && o.rival > o.address)) throw new Error('controller A has to call the sensor and to win');
        const nodes = two ? [{ key: 'ctl', label: 'Controller A', letter: 'A' }, { key: 'two', label: 'Controller B', letter: 'B' }, { key: 'tgt', label: chip, letter: 'T' }] : [{ key: 'ctl', label: host, letter: host[0] }, { key: 'tgt', label: chip, letter: o.host ? o.chip[0] : 'T', absent }];
        const tl = Object.assign(timeline('i2c', 44, nodes, [{ key: 'SCL', open: true }, { key: 'SDA', open: true }]), { part, rail: o.rail });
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
                if (present) { send(o.pointer || 0, 'ctl', 'tgt', true, place + ' ' + (o.pointer || 0), cap(place) + ' number'); begin(true); }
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
            finish(present && !o.result ? { temperature: c } : {});
            tl.result = present ? { bytes: [...(read ? [] : [w, o.pointer || 0]), w | 1, ...bytes], errors: [], text: `The ${(o.chip || 'Sensor').toLowerCase()} answers ${hex(bytes[0])} and ${hex(bytes[1])}. That is ${String(c).replace('-', '−')} °C.` }
                : { bytes: [read ? w | 1 : w], errors: ['nack'], text: `No chip answers at address ${hex(o.address)}.` };
        }
        if (o.result && present) tl.result.text = o.result;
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

    // ---------- SWD ----------
    /* Four ticks are one clock, and SWCLK rises in the middle of it. The probe changes SWDIO when SWCLK
       falls, and the target reads it when SWCLK rises. The target changes SWDIO when SWCLK rises, and the
       probe reads it one tick before the next rise. So a bit of the target lies half a clock earlier. */
    const hexLong = v => '0x' + (v >>> 0).toString(16).toUpperCase().padStart(8, '0');
    const REGISTERS = {
        DPIDR: { address: 0, read: true, value: 0x2BA01477 }, 'CTRL/STAT': { address: 4, read: true, value: 0xF0000000 },
        SELECT: { address: 8, read: false, value: 0x000000F0 }, RDBUFF: { address: 12, read: true, value: 0x000001F5 }
    };
    /* A target has to answer OK when the probe reads DPIDR or CTRL/STAT, so the setting for the answer does not count there. */
    const alwaysOk = name => name === 'DPIDR' || name === 'CTRL/STAT';
    const FLIPPED = 9;
    function swd(o) {
        const reg = REGISTERS[o.register], read = reg.read, absent = o.present === false, answer = absent ? 'none' : alwaysOk(o.register) ? 'OK' : o.answer || 'OK', ok = answer === 'OK', flip = ok && read && !!o.flip;
        const tl = timeline('swd', 64, [{ key: 'ctl', label: 'Probe', letter: 'P' }, { key: 'tgt', label: absent ? 'No target' : 'Target', letter: 'T', absent }], [{ key: 'SWCLK' }, { key: 'SWDIO' }]);
        tl.deep = 5;
        const c = k => 4 * k, even = list => list.reduce((a, b) => a + b, 0) % 2, digits = list => list.slice().reverse().join(''), blank = range(8).map(() => ''), listener = absent ? null : 'tgt';
        tl.ticks = ok ? 208 : 64;
        range(tl.ticks / 4).forEach(k => { put(tl, 'SWCLK', 'ctl', 0, c(k), c(k) + 2); put(tl, 'SWCLK', 'ctl', 1, c(k) + 2, c(k + 1)); });
        const place = (by, k) => by === 'ctl' ? { t0: c(k), t1: c(k + 1) } : { t0: c(k) - 2, t1: c(k) + 2 };
        const moment = (by, k) => by === 'ctl' ? c(k) + 2 : c(k) + 1;
        const page = (i, label) => tl.pages.push({ t0: 48 * i, t1: 48 * i + 64, label });
        const field = (label, bits, by, t1) => { const last = tl.fields[tl.fields.length - 1]; tl.fields.push({ label, bits, by, t0: last ? last.t1 : 0, t1 }); };
        const step = more => tl.steps.push(Object.assign({ page: 0, field: tl.fields.length - 1, wire: 'SWDIO', left: 'ctl', right: 'tgt', reader: null, cells: { ctl: blank, tgt: blank }, hot: {} }, more));
        /* One bit on SWDIO: level, digit, name and the moment at which the other side reads it. */
        const send = (by, k, v, name, low) => {
            const at = place(by, k);
            put(tl, 'SWDIO', by, v, at.t0, at.t1);
            tl.cells.push(Object.assign({ wire: 'SWDIO', text: String(v) }, at));
            if (name !== undefined) tl.names.push(Object.assign({ text: name, low: low ? 1 : 0 }, at));
            tl.samples.push({ wire: 'SWDIO', t: moment(by, k) });
        };
        const show = (by, list, k, own) => { const to = by === 'ctl' ? 'tgt' : 'ctl', all = blank.map((_, i) => i < list.length ? String(list[i]) : ''); return { cells: { [by]: own ? own.map(String) : all, [to]: absent && to === 'tgt' ? blank : all.map((s, i) => i <= k ? s : '') }, hot: absent ? { [by]: k } : { [by]: k, [to]: k } }; };

        page(0, 'Request and answer');
        put(tl, 'SWDIO', 'ctl', 0, 0, c(2)); tl.names.push({ text: 'idle', t0: 0, t1: 5, low: 0 });
        field('idle', '00', 'ctl', c(2)); step({ t: 2, kind: 'rest', reader: listener, absent });
        const body = [0, read ? 1 : 0, bit(reg.address, 2), bit(reg.address, 3)], request = [1, ...body, even(body), 0, 1], byte = request.reduce((a, v, i) => a + (v << i), 0);
        field('request ' + hex(byte), request.join(''), 'ctl', c(10));
        request.forEach((v, k) => {
            send('ctl', 2 + k, v, ['start', 'DP', read ? 'read' : 'write', 'A2', 'A3', 'parity', 'stop', 'park'][k], k % 2);
            step(Object.assign({ t: moment('ctl', 2 + k), kind: 'request', by: 'ctl', reader: listener, k, v, read, absent, address: reg.address, register: o.register }, show('ctl', request, k)));
        });
        field('turnaround', '', 'nobody', c(10) + 2); tl.names.push({ text: 'turn', t0: c(10), t1: c(10) + 2, low: 0 });
        step({ t: c(10) + 1, kind: absent ? 'wait' : 'turn' });
        const result = tl.result = { bytes: [byte], errors: [], text: '', ack: answer, value: null };
        if (absent) {
            field('no answer', '', 'nobody', 64);
            range(3).forEach(k => { tl.samples.push({ wire: 'SWDIO', t: c(11 + k) + 1 }); step({ t: c(11 + k) + 1, kind: 'silent', reader: 'ctl', held: 1, k }); }); tl.names.push({ text: 'no ACK', t0: c(11) - 2, t1: c(13) + 2, low: 1 });
            step({ t: c(14) + 1, kind: 'alone' });
            result.errors.push('no answer');
            result.text = 'No target answers. The probe reads 1, 1, 1, which matches none of the three answers.';
            return tl;
        }
        const ack = { OK: [1, 0, 0], WAIT: [0, 1, 0], FAULT: [0, 0, 1] }[answer];
        field('ACK ' + answer, ack.join(''), 'tgt', c(13) + 2); tl.names.push({ text: 'ACK', t0: c(11) - 2, t1: c(13) + 2, low: 0 });
        ack.forEach((v, k) => { send('tgt', 11 + k, v); step(Object.assign({ t: moment('tgt', 11 + k), kind: 'ack', by: 'tgt', reader: 'ctl', k, v, answer }, show('tgt', ack, k))); });
        if (!ok || !read) {
            field('turnaround', '', 'nobody', c(15)); tl.names.push({ text: 'turn', t0: c(13) + 2, t1: c(15), low: 0 });
            step({ t: c(14) + 1, kind: 'back', ok });
        }
        if (!ok) {
            put(tl, 'SWDIO', 'ctl', 0, c(15), 64);
            field('idle', '0', 'ctl', 64); step({ t: c(15) + 2, kind: 'idle', reader: 'tgt', answer, read });
            result.errors.push(answer);
            result.text = answer === 'WAIT' ? 'The target answers WAIT. It is still busy, so the probe sends the same request again.' : 'The target answers FAULT. An error flag is set, and the probe has to clear it first.';
            return tl;
        }
        const by = read ? 'tgt' : 'ctl', to = read ? 'ctl' : 'tgt', first = read ? 14 : 15, sent = range(32).map(i => bit(o.value === undefined ? reg.value : o.value, i)), data = sent.map((v, i) => flip && i === FLIPPED ? 1 - v : v), parity = even(sent);
        const value = data.reduce((a, v, i) => a + v * 2 ** i, 0), ones = data.reduce((a, b) => a + b, 0), good = even(data) === parity;
        ['Data bits 0 to 11', 'Data bits 12 to 23', 'Data bits 24 to 31 and parity'].forEach((label, i) => page(i + 1, label));
        data.forEach((v, i) => {
            const k = first + i, from = 8 * Math.floor(i / 8), eight = data.slice(from, from + 8), four = data.slice(i - 3, i + 1);
            if (i % 8 === 0) field('data ' + hex(parseInt(digits(eight), 2)), eight.join(''), by, place(by, k + 7).t1);
            if (i % 4 === 0) tl.names.push({ text: 'hex ' + parseInt(digits(data.slice(i, i + 4)), 2).toString(16).toUpperCase(), t0: place(by, k).t0, t1: place(by, k + 3).t1, low: 1 });
            send(by, k, v, String(i), 0);
            step(Object.assign({ t: moment(by, k), page: 1 + Math.min(2, Math.floor(i / 12)), kind: 'data', by, reader: to, i, v, read, flipped: flip && i === FLIPPED, four: i % 4 === 3 ? digits(four) : '', whole: i === 31 ? hexLong(value) : '' }, show(by, eight, i % 8, sent.slice(from, from + 8))));
        });
        const p = first + 32;
        field('parity ' + parity, String(parity), by, place(by, p).t1);
        send(by, p, parity, 'parity', 1);
        step({ t: moment(by, p), page: 3, kind: 'parity', by, reader: to, v: parity, read, ones, good });
        if (read) {
            field('turnaround', '', 'nobody', c(p + 2)); tl.names.push({ text: 'turn', t0: c(p) + 2, t1: c(p + 2), low: 0 });
            step({ t: c(p + 1) + 1, page: 3, kind: 'handed' });
        }
        put(tl, 'SWDIO', 'ctl', 0, c(48), 208);
        field('idle', '0000', 'ctl', 208); tl.names.push({ text: 'idle', t0: c(48), t1: 208, low: 0 });
        step({ t: c(48) + 2, page: 3, kind: 'idle', reader: 'tgt', answer, read });
        result.value = value;
        if (!good) result.errors.push('parity');
        result.text = !read ? `The target answers OK. The probe writes ${hexLong(value)} to ${o.register}.` : good ? `The target answers OK. ${o.register} contains ${hexLong(value)}.` :
            `The data bits contain ${ones} ones, but the parity bit is ${parity}. The probe rejects ${hexLong(value)} and has to read again.`;
        return tl;
    }

    // ---------- JTAG ----------
    /* The state after a rising edge of TCK: the first name for TMS = 0, the second for TMS = 1. */
    const TAP = {
        'Test-Logic-Reset': ['Run-Test/Idle', 'Test-Logic-Reset'], 'Run-Test/Idle': ['Run-Test/Idle', 'Select-DR'],
        'Select-DR': ['Capture-DR', 'Select-IR'], 'Capture-DR': ['Shift-DR', 'Exit1-DR'], 'Shift-DR': ['Shift-DR', 'Exit1-DR'], 'Exit1-DR': ['Pause-DR', 'Update-DR'],
        'Pause-DR': ['Pause-DR', 'Exit2-DR'], 'Exit2-DR': ['Shift-DR', 'Update-DR'], 'Update-DR': ['Run-Test/Idle', 'Select-DR'],
        'Select-IR': ['Capture-IR', 'Test-Logic-Reset'], 'Capture-IR': ['Shift-IR', 'Exit1-IR'], 'Shift-IR': ['Shift-IR', 'Exit1-IR'], 'Exit1-IR': ['Pause-IR', 'Update-IR'],
        'Pause-IR': ['Pause-IR', 'Exit2-IR'], 'Exit2-IR': ['Shift-IR', 'Update-IR'], 'Update-IR': ['Run-Test/Idle', 'Select-DR']
    };
    /* The shortest list of TMS levels that leads from one state to another. */
    function way(from, to) {
        const seen = { [from]: [] }, queue = [from];
        while (!seen[to]) { const s = queue.shift(); TAP[s].forEach((next, tms) => { if (!seen[next]) { seen[next] = seen[s].concat(tms); queue.push(next); } }); }
        return seen[to];
    }
    /* Four ticks are one clock, and TCK rises in the middle of it. The probe changes TMS and TDI when TCK falls.
       Chip 1 is next to TDI, and the last chip is next to TDO. bit 0 of the chain is the one that TDO shows. */
    function jtag(o) {
        const ID = o.id === undefined ? 0x4BA00477 : o.id, kind = o.kind, two = kind === 'instruction' && o.chips === 2 || kind === 'bypassed', c = k => 4 * k;
        const tl = timeline('jtag', 64, [{ key: 'ctl', label: 'Probe', letter: 'P' }, { key: 'tgt', label: 'Target', letter: 'T' }], [{ key: 'TCK' }, { key: 'TMS' }, { key: 'TDI' }, { key: 'TDO' }]);
        tl.deep = 5;
        const clocks = [], names = [], cuts = [];
        let state = kind === 'reset' ? 'Pause-IR' : kind === 'walk' ? 'Test-Logic-Reset' : 'Run-Test/Idle';
        const chips = range(two ? 2 : 1).map(() => ({ ir: kind === 'reset' ? '?' : 'IDCODE' }));
        if (kind === 'bypassed') chips[1].ir = 'BYPASS';
        const run = (tms, label, more) => { names.push({ text: label.name, from: clocks.length, to: clocks.length + tms.length, low: label.low ? 1 : 0 }); tl.fields.push({ label: label.part || label.name, bits: 'TMS ' + tms.join(''), by: 'ctl', t0: c(clocks.length), t1: c(clocks.length + tms.length) }); tms.forEach((v, i) => clocks.push(Object.assign({ tms: v, tdi: 0, field: tl.fields.length - 1, n: i + 1, of: tms.length }, more))); };
        /* Bits that move while the TAP is in a shift state. TMS goes high with the last one. */
        const scan = (list, last) => list.forEach((v, i) => clocks.push(Object.assign({ tms: last && i === list.length - 1 ? 1 : 0, tdi: 0, field: tl.fields.length - 1 }, v)));
        const word = () => range(4).forEach(b => {
            const at = clocks.length, v = (ID >>> 8 * b) & 255;
            tl.fields.push({ label: `ID bits ${8 * b} to ${8 * b + 7}`, bits: 'TDO ' + range(8).map(i => bit(v, i)).join(''), by: 'tgt', t0: c(at), t1: c(at + 8) });
            range(2).forEach(h => names.push({ text: 'hex ' + (v >> 4 * h & 15).toString(16).toUpperCase(), from: at + 4 * h, to: at + 4 * h + 4, low: 1 }));
            range(8).forEach(i => names.push({ text: String(8 * b + i), from: at + i, to: at + i + 1, low: 0 }));
            scan(range(8).map(i => ({ part: 'id', i: 8 * b + i })), b === 3);
        });
        const home = () => run([1, 0], { name: 'to Idle', part: 'back to Idle', low: 1 }, { part: 'home' });
        if (kind === 'walk') {
            const path = way(state, o.goal);
            run(path, { name: 'to ' + o.goal, low: 1 }, { part: 'walk' });
            run([1, 1, 1, 1, 1], { name: 'TMS high', part: 'five clocks with TMS high' }, { part: 'five' });
        } else {
            if (kind === 'reset') { run([1, 1, 1, 1, 1], { name: 'TMS high', part: 'five clocks with TMS high' }, { part: 'five' }); run([0], { name: 'idle' }, { part: 'go' }); run([1, 0, 0], { name: 'to Shift-DR', low: 1 }, { part: 'go' }); cuts.push(9, 21, 33); }
            else run([0], { name: kind === 'bypassed' ? '' : 'idle', part: 'idle' }, { part: 'go' });
            if (kind === 'instruction') {
                run([1, 1, 0, 0], { name: 'to Shift-IR', low: 1 }, { part: 'go' });
                const codes = (two ? [['BYPASS', 15]] : []).concat([['IDCODE', 14]]);
                codes.forEach(([name, code], j) => {
                    const at = clocks.length, list = range(4).map(i => bit(code, i));
                    tl.fields.push({ label: 'instruction ' + name, bits: 'TDI ' + list.join(''), by: 'both', t0: c(at), t1: c(at + 4) });
                    names.push({ text: name, from: at, to: at + 4, low: 1 });
                    list.forEach((v, i) => names.push({ text: String(i), from: at + i, to: at + i + 1, low: 0 }));
                    scan(list.map((v, i) => ({ part: 'ir', i, tdi: v, name, chip: two ? 2 - j : 0 })), j === codes.length - 1);
                });
                cuts.push(...(two ? [14, 26, 38] : [13, 25, 37]));
                run([1, 1, 0, 0], { name: 'to Shift-DR', low: !two }, { part: 'go' });
            }
            if (kind === 'bypassed') { run([1, 0, 0], { name: 'to Shift-DR' }, { part: 'go' }); cuts.push(13, 25); }
            if (two) { const at = clocks.length; tl.fields.push({ label: 'bypass bit', bits: 'TDO 0', by: 'tgt', t0: c(at), t1: c(at + 1) }); names.push({ text: 'bypass', from: at, to: at + 1, low: 1 }); scan([{ part: 'bypass' }], false); }
            word(); home();
        }
        const starts = cuts.map(k => c(k - 2)), end = cuts.length ? starts[starts.length - 1] + 64 : c(clocks.length), used = clocks.length;
        while (c(clocks.length) < end) clocks.push({ tms: 0, tdi: 0, spare: true });
        tl.ticks = end;
        if (used < clocks.length) { const last = tl.fields[tl.fields.length - 1]; last.t1 = end; last.bits += ', then ' + '0'.repeat(clocks.length - used); names.push({ text: 'idle', from: used, to: clocks.length, low: 0 }); }
        names.filter(q => q.text).forEach(q => tl.names.push({ text: q.text, t0: c(q.from), t1: c(q.to), low: q.low }));
        const title = i => kind === 'walk' ? 'To ' + o.goal + ' and back' : kind === 'reset' && !i ? 'Reset, then on to Shift-DR' : kind === 'instruction' && !i ? 'Load the instruction' : two ? ['The first bits', kind === 'instruction' ? 'The bypass bit and ID bits 0 to 7' : 'ID bits 8 to 19', kind === 'instruction' ? 'ID bits 8 to 19' : 'ID bits 20 to 31', 'ID bits 20 to 31'][i] : ['', 'ID bits 0 to 11', 'ID bits 12 to 23', 'ID bits 24 to 31'][i];
        [0, ...starts].forEach((t0, i) => tl.pages.push({ t0, t1: t0 + 64, label: title(i) }));

        // The chips follow TMS. A scan runs through all of them as through one long register.
        let chain = [], got = [], out = [], home0 = null;
        const now = more => Object.assign({ wire: 'TMS', left: 'ctl', right: 'tgt', instructions: chips.map(x => x.ir), kindOf: kind, goal: o.goal }, more);
        tl.steps.push(now({ t: 0, kind: 'start', page: 0, field: 0, to: state, from: state, first: true }));
        clocks.forEach((k, n) => {
            const from = state, to = TAP[state][k.tms], shifting = /^Shift/.test(from), t = c(n) + 2, reg = from.slice(-2);
            put(tl, 'TCK', 'ctl', 0, c(n), t); put(tl, 'TCK', 'ctl', 1, t, c(n + 1));
            put(tl, 'TMS', 'ctl', k.tms, c(n), c(n + 1)); put(tl, 'TDI', 'ctl', k.tdi, c(n), c(n + 1));
            tl.cells.push({ wire: 'TMS', t0: c(n), t1: c(n + 1), text: String(k.tms) }); tl.samples.push({ wire: 'TMS', t });
            let tdo = null;
            if (shifting) {
                tdo = chain.shift(); chain.push(k.tdi);
                put(tl, 'TDO', 'tgt', tdo, c(n), c(n + 1));
                tl.cells.push({ wire: 'TDO', t0: c(n), t1: c(n + 1), text: String(tdo) }); tl.samples.push({ wire: 'TDO', t });
                if (k.part === 'ir') { tl.cells.push({ wire: 'TDI', t0: c(n), t1: c(n + 1), text: String(k.tdi) }); tl.samples.push({ wire: 'TDI', t }); }
                if (k.part === 'id') got.push(tdo);
                out.push(tdo);
            }
            // The capture happens at the rising edge that ends the capture state. An instruction register captures 0001, a bypass register 0.
            if (/^Capture/.test(from)) chain = chips.slice().reverse().flatMap(x => reg === 'IR' ? [1, 0, 0, 0] : x.ir === 'BYPASS' ? [0] : range(32).map(i => bit(ID, i)));
            if (to === 'Update-IR' && kind === 'instruction') { chips[chips.length - 1].ir = two ? 'BYPASS' : 'IDCODE'; chips[0].ir = 'IDCODE'; }
            if (to === 'Update-IR' && kind === 'walk') { const code = chain.slice().reverse().join(''); chips[0].ir = { 1110: 'IDCODE', 1111: 'BYPASS' }[code] || code; }
            if (to === 'Test-Logic-Reset') chips.forEach(x => { x.ir = 'IDCODE'; });
            state = to;
            if (k.part === 'five' && to === 'Test-Logic-Reset' && home0 === null) home0 = k.n;
            if (k.spare) return;
            let page = starts.findIndex(s => t < s + 8); if (page < 0) page = starts.length; if (two && kind === 'instruction' && n === 13) page = 1;
            tl.steps.push(now({ t, kind: k.part === 'walk' || k.part === 'go' || k.part === 'home' ? 'go' : k.part, page, field: k.field, from, to, tms: k.tms, tdi: k.tdi, tdo, i: k.i, n: k.n, of: k.of, name: k.name, chip: k.chip, home: home0, wire: shifting ? k.part === 'ir' ? 'TDI' : 'TDO' : 'TMS',
                four: k.part === 'id' && k.i % 4 === 3 ? got.slice(-4).reverse().join('') : '', arrived: k.part === 'walk' && k.n === k.of }));
        });
        const value = got.reduce((a, v, i) => a + v * 2 ** i, 0), r = tl.result;
        tl.steps.forEach(s => { s.whole = s.kind === 'id' && s.i === 31 ? hexLong(value) : ''; });
        r.scan = out; r.value = got.length ? value : null; r.state = state; r.instructions = chips.map(x => x.ir); r.clocks = used;
        r.text = kind === 'walk' ? `Going from Test-Logic-Reset to ${o.goal} takes ${tl.fields[0].t1 / 4} ${tl.fields[0].t1 === 4 ? 'clock' : 'clocks'}. The way back, with TMS high, takes ${home0} ${home0 === 1 ? 'clock' : 'clocks'}.` :
            kind === 'reset' ? `After the reset, TDO gives the ID code ${hexLong(value)}.` : two ? `Chip 2 adds one 0. After it comes the ID code of chip 1, ${hexLong(value)}.` : `The instruction 1110 selects the ID code. TDO then gives ${hexLong(value)}.`;
        return tl;
    }

    // ---------- CAN ----------
    /* Four ticks are one bit time. Every node reads in its last quarter.
       Each node has a row of its own for what it sends. The bus is at 0 as soon as one node sends a 0. */
    const hexId = v => '0x' + v.toString(16).toUpperCase().padStart(3, '0');
    const small = name => name.replace(/^N/, 'n');
    const binary = (v, n) => range(n).map(i => bit(v, n - 1 - i));
    /* The 15 check bits, worked out one bit at a time with a shift register. */
    const crc15 = bits => bits.reduce((r, b) => { const flip = b ^ bit(r, 14); r = (r << 1) & 0x7FFF; return flip ? r ^ 0x4599 : r; }, 0);
    /* The bits of a data frame with one data byte, from the start of frame to the last check bit.
       part names the field, n counts its bits from the left, stuff marks an inserted bit. */
    function canBits(id, value) {
        const plain = [], out = [], add = (part, bits) => bits.forEach((v, n) => plain.push({ v, part, n }));
        add('SOF', [0]); add('id', binary(id, 11)); add('RTR', [0]); add('IDE', [0]); add('r0', [0]); add('length', binary(1, 4)); add('data', binary(value, 8));
        const crc = crc15(plain.map(b => b.v));
        add('CRC', binary(crc, 15));
        let run = 0, last = null;
        plain.forEach(b => {
            run = b.v === last ? run + 1 : 1; last = b.v;
            out.push(Object.assign({ run }, b));
            if (run === 5) { last = 1 - last; run = 1; out.push({ v: last, part: b.part, n: b.n, stuff: true, run }); }
        });
        return { bits: out, crc };
    }
    /* Node A sends. Node B may start at the same instant, and then the lower identifier wins. Every other node acknowledges. */
    function can(o) {
        const B = 4, WIDE = 17, two = !!o.second, alone = !two && !!o.alone, value = o.byte, rivalValue = o.rivalByte === undefined ? 0x3C : o.rivalByte;
        if (two && o.id === o.rival) throw new Error('two nodes must not send the same identifier');
        const nodes = [{ key: 'ctl', label: 'Node A', letter: 'A' }, { key: 'two', label: 'Node B', letter: 'B', absent: alone }, { key: 'tgt', label: 'Node C', letter: 'C', absent: alone }];
        const here = nodes.filter(n => !n.absent), rowOf = key => 'node ' + nodes.find(n => n.key === key).letter, label = key => nodes.find(n => n.key === key).label;
        const tl = timeline('can', WIDE * B, nodes, [{ key: 'bus', open: true }, ...here.map(n => ({ key: rowOf(n.key), open: true, inner: true }))]);
        const winner = two && o.rival < o.id ? 'two' : 'ctl', loser = !two ? null : winner === 'ctl' ? 'two' : 'ctl', id = winner === 'ctl' ? o.id : o.rival, sent = winner === 'ctl' ? value : rivalValue;
        const main = canBits(id, sent), other = two ? canBits(winner === 'ctl' ? o.rival : o.id, winner === 'ctl' ? rivalValue : value).bits : null;
        const lostAt = two ? main.bits.findIndex((b, i) => b.v !== other[i].v) : -1;

        // Every cell of the message: its level, its field, and who is sending a 0 and who a 1.
        const cells = [{ v: 1, part: 'idle', senders: [] }];
        main.bits.forEach((b, i) => cells.push(Object.assign({}, b, { senders: two && i <= lostAt ? [winner, loser] : [winner], low: b.v ? [] : two && i < lostAt ? [winner, loser] : [winner], lost: two && i === lostAt })));
        const tail = (part, n, low, senders) => range(n).forEach(k => cells.push({ v: low.length ? 0 : 1, part, n: k, low, senders }));
        const answer = alone ? [] : here.map(n => n.key).filter(k => k !== winner);
        tail('delimiter', 1, [], [winner]); tail('ACK', 1, answer, [winner]);
        if (alone) { tail('flag', 6, [winner], [winner]); tail('rest', 8, [], [winner]); tail('pause', 3, [], []); tail('again', 1, [winner], [winner]); }
        else { tail('closing', 1, [], [winner]); tail('end', 7, [], [winner]); tail('pause', 3, [], []); }
        cells.forEach((c, i) => {
            (c.low || []).forEach(key => { put(tl, 'bus', key, 0, i * B, (i + 1) * B); put(tl, rowOf(key), key, 0, i * B, (i + 1) * B); });
            tl.cells.push({ wire: 'bus', t0: i * B, t1: (i + 1) * B, text: String(c.v), stuff: !!c.stuff });
            tl.samples.push({ wire: 'bus', t: i * B + 3 });
        });
        tl.ticks = cells.length * B;

        // The parts of the message. IDE and r0 share one part.
        const both = two ? `${label(winner)} and ${small(label(loser))}` : winner, group = p => p === 'r0' ? 'IDE' : p;
        const LONG = { idle: 'idle', SOF: 'SOF', id: 'identifier ' + hexId(id), RTR: 'RTR', IDE: 'IDE and r0', length: 'length 1', data: 'data ' + hex(sent), CRC: 'CRC 0x' + main.crc.toString(16).toUpperCase().padStart(4, '0'), delimiter: 'CRC delimiter', ACK: alone ? 'no ACK' : 'ACK', closing: 'ACK delimiter', end: 'end of frame', pause: 'pause', flag: 'error flag', rest: 'error delimiter', again: 'SOF again' };
        const SHORT = Object.assign({}, LONG, { IDE: 'IDE', r0: 'r0', delimiter: 'DEL', closing: 'DEL', again: 'SOF' });
        const parts = [], spans = [];
        cells.forEach((c, i) => {
            const last = parts[parts.length - 1], near = spans[spans.length - 1], show = c.part === 'idle' ? '' : c.stuff ? `(${c.v})` : String(c.v);
            if (last && last.part === group(c.part)) { last.t1 += B; last.bits += show; }
            else parts.push({ part: group(c.part), label: LONG[group(c.part)], t0: i * B, t1: (i + 1) * B, bits: show, by: c.part === 'SOF' ? both : c.part === 'id' && two ? `${both}, then ${small(label(winner))} alone` : c.part === 'ACK' ? (alone ? 'nobody' : answer.map((k, j) => j ? small(label(k)) : label(k)).join(' and ')) : ['idle', 'delimiter', 'closing', 'end', 'rest', 'pause'].includes(c.part) ? 'nobody' : winner });
            if (near && near.part === c.part) near.to = i + 1; else spans.push({ part: c.part, from: i, to: i + 1 });
        });
        tl.fields = parts.map(p => ({ label: p.label, t0: p.t0, t1: p.t1, by: p.by, bits: p.bits }));

        // Windows of 17 bits. Each one begins with the last part of the one before when there is room for it.
        const at = part => cells.findIndex(c => c.part === part), rtr = at('RTR'), control = at('IDE'), check = at('CRC'), close = at('delimiter'), n = cells.length;
        const starts = [0, check - rtr <= WIDE ? rtr : check - control < WIDE ? control - 1 : control, check];
        if (alone) starts.push(Math.min(close - 1, check + WIDE));
        starts.push(n - WIDE);
        ['Identifier', 'Data length and data', 'Check bits', ...(alone ? ['No answer', 'The next attempt'] : ['Answer and end of frame'])].forEach((words, i) => tl.pages.push({ t0: starts[i] * B, t1: (starts[i] + WIDE) * B, label: words }));
        const pageOf = (i, part) => i < control ? 0 : i < check ? 1 : part === 'CRC' && i < starts[2] + WIDE ? 2 : ['rest', 'pause', 'again'].includes(part) ? starts.length - 1 : 3;
        // A recording is cut into equal parts, so that a cut does not give away where a part of the frame ends.
        tl.cuts = starts.map((_, i) => i * Math.ceil(n / starts.length) * B);
        // Two lines of names below each window. A name goes where it does not touch the one before it.
        starts.forEach((start, page) => {
            const free = [start * B - 4, start * B - 4];
            spans.forEach(s => {
                const from = Math.max(s.from, start), to = Math.min(s.to, start + WIDE), long = SHORT[s.part].length * 1.66;
                if (to <= from || (to - from < s.to - s.from && (to - from) * B < long)) return;
                const mid = Math.min((start + WIDE) * B - long / 2, Math.max(start * B + long / 2 - 4, (from + to) * B / 2)), low = free.findIndex(end => mid - long / 2 >= end);
                if (low < 0) return;
                free[low] = mid + long / 2 + 1;
                tl.names.push({ text: SHORT[s.part], t0: mid - 0.01, t1: mid + 0.01, low, page });
            });
        });

        // One step for every bit up to the ACK. The long rows of equal bits after it take one step each.
        let beaten = null, told = true;
        cells.forEach((c, i) => {
            const next = cells[i + 1], whole = ['end', 'pause', 'flag', 'rest'].includes(c.part);
            if (whole && next && next.part === c.part) return;
            const kind = c.stuff ? 'stuff' : c.lost ? 'lost' : c.part === 'id' && c.senders.length > 1 ? 'both' : c.part === 'ACK' && alone ? 'noack' : c.part;
            tl.steps.push({ t: i * B + 3, kind, wire: 'bus', page: pageOf(i, c.part), field: parts.findIndex(p => i * B >= p.t0 && i * B < p.t1), v: c.v, n: c.n, by: winner, loser, two, senders: c.senders, beaten, joins: !told && c.part === 'id' && !c.stuff, answer, run: c.part === 'again' ? { v: 0, n: 1 } : c.run ? { v: c.v, n: c.run, stuff: !!c.stuff } : null, value: sent, id });
            if (!c.stuff) told = true;
            if (c.lost) { beaten = loser; told = false; }
        });
        const stuffed = main.bits.filter(b => b.stuff).length, names = answer.map(k => label(k).slice(5)).join(' and ');
        tl.result = { bytes: [sent], errors: alone ? ['ack'] : two ? ['arbitration'] : [], text: two ? `${label(loser)} loses at ID-${10 - cells[lostAt + 1].n} and tries again later. The frame of ${small(label(winner))} arrives undamaged.` :
            alone ? 'No other node answers. Node A sends an error flag and starts the frame again.' : `Node A sends the byte ${hex(sent)}. Nodes ${names} acknowledge it. The frame has 52 bits, and the sender adds ${stuffed} stuff bit${stuffed === 1 ? '' : 's'}.` };
        return tl;
    }

    // ---------- I3C ----------
    /* The grid is that of I2C: four ticks are one clock, and SCL is high from tick 1 to tick 3 of each bit.
       The controller always drives SCL. This holds for SDR, the basic mode of I3C. SDA has two modes. In open drain a chip may only pull it low, and a 1
       comes from the resistor. In push-pull one chip drives both levels, and the resistor is off.
       Two things are simplified. A real open-drain bit lasts longer than a push-pull bit, but all bits are drawn
       equally wide. And one driver follows the other at the border between two bits, because the public
       documents do not show the exact moment. */
    const countOnes = list => list.reduce((a, b) => a + b, 0), oddBit = list => 1 - countOnes(list) % 2;
    /* Six bytes of the 48-bit number, then the registers BCR and DCR. All of them are made up. */
    const NUMBERS = { tgt: [0x12, 0x34, 0x56, 0x78, 0x9A, 0xBC, 0x06, 0x44], two: [0x15, 0x34, 0x56, 0x78, 0x9A, 0xBD, 0x06, 0x44] };
    const NOISE_AT = 4;                                                        // the place of the bit that noise flips, counted in the order sent
    function i3c(o) {
        const daa = o.kind === 'daa', address = o.address === undefined ? 0x09 : o.address, lost = o.known === false, others = daa ? ['tgt', 'two'] : ['tgt'], blank = range(8).map(() => '');
        const tl = timeline('i3c', 44, [{ key: 'ctl', label: 'Controller', letter: 'C' }].concat(daa ? [{ key: 'tgt', label: 'Target A', letter: 'A' }, { key: 'two', label: 'Target B', letter: 'B' }] : [{ key: 'tgt', label: 'Target', letter: 'T' }]), [{ key: 'SCL' }, { key: 'SDA', rest: 1 }]);
        const high = [];
        let t = 0;
        tl.modes = [];
        const mode = (push, length) => { const last = tl.modes[tl.modes.length - 1]; if (last && last.push === push) last.t1 += length; else tl.modes.push({ push, t0: t, t1: t + length }); };
        const page = (from, label, cut) => tl.pages.push({ t0: from, t1: from + 44, label, cut });
        const field = (label, bits, by, length) => tl.fields.push({ label, bits, by, t0: t, t1: t + length });
        const name = (text, from, to, low) => tl.names.push({ text, t0: t + from, t1: t + to, low });
        const step = more => tl.steps.push(Object.assign({ page: tl.pages.length - 1, field: tl.fields.length - 1, wire: 'SDA', push: false, senders: [], readers: [], cells: { ctl: blank, tgt: blank, two: blank }, hot: {} }, more));
        const send = (by, level, push) => by.forEach(key => { if (push || !level) put(tl, 'SDA', key, level, t, t + 4); });
        const clock = level => { high.push([t + 1, t + 3]); tl.cells.push({ wire: 'SDA', t0: t, t1: t + 4, text: String(level) }); tl.samples.push({ wire: 'SDA', t: t + 1 }); };
        const title = words => { const last = tl.pages[tl.pages.length - 1]; if (last.label === '') last.label = words; else page(t - 4, words); };
        function begin(again) {
            if (again) page(t - 4, '', t + 4); else page(t, '');                    // SDA goes high at t, so this window begins before it
            field(again ? 'START again' : 'START', '', 'ctl', 4); name('START', 0, 4, 1); mode(again, 4);
            high.push([again ? t + 1 : 0, t + 3]);
            if (again) put(tl, 'SDA', 'ctl', 1, t, t + 2);
            put(tl, 'SDA', 'ctl', 0, t + 2, t + 4);
            step({ t: t + 2, kind: again ? 'again' : 'start', push: again, senders: ['ctl'], readers: others });
            t += 4;
        }
        function finish() {
            field('STOP', '', 'ctl', 4); name('STOP', 0, 4, 1); mode(false, 4);
            put(tl, 'SDA', 'ctl', 0, t, t + 2); high.push([t + 1, t + 4]);
            step({ t: t + 2, kind: 'stop', senders: ['ctl'], readers: others });
            t += 4;
        }
        /* Eight bits from one chip. brief: one step for the whole byte. */
        function eight(v, by, push, label, words, kind, more) {
            const o = more || {}, sent = msbFirst(v), bits = sent.map((b, k) => k === o.flip ? 1 - b : b), readers = by === 'ctl' ? others : ['ctl'], full = bits.map(String);
            title(words);
            if (o.join) { const last = tl.fields[tl.fields.length - 1]; last.t1 += 32; last.bits += ' ' + bits.join(''); } else field(label, bits.join(''), by, 32);
            if (o.names) o.names.forEach(q => name(...q)); else name(o.name || hex(v), 0, 32, 0);
            mode(push, 32);
            bits.forEach((b, k) => {
                clock(b); send([by], b, push);
                const cells = { ctl: blank, tgt: blank, two: blank };
                readers.forEach(key => { cells[key] = full.map((s, j) => j <= k ? s : ''); });
                cells[by] = sent.map(String);
                if (!o.brief || k === 7) step(Object.assign({ t: t + 1, kind, by, push, senders: [by], readers, k, b, value: v, seen: bits, flipped: k === o.flip, cells, hot: o.brief ? {} : Object.fromEntries([by, ...readers].map(key => [key, k])) }, o.tell));
                t += 4;
            });
            return bits;
        }
        function ninth(level, by, push, label, kind, more) {
            field(label + (kind === 'parity' || kind === 'more' ? ' bit ' + level : ''), String(level), by.length > 1 ? 'both targets' : by[0] || 'nobody', 4); name(label + (label === 'T' ? ' bit' : ''), 0, 4, 0); mode(push, 4);
            clock(level); send(by, level, push);
            step(Object.assign({ t: t + 1, kind, b: level, push, by: by[0], senders: by.length ? by : ['ctl'], readers: by[0] === 'ctl' ? others : ['ctl'] }, more));
            t += 4;
        }
        const header = (a, reads, push, words, kind, more) => eight(a << 1 | (reads ? 1 : 0), 'ctl', push, hex(a << 1 | (reads ? 1 : 0)) + (a === 0x7E ? ' header' : reads ? ' read' : ' write'), words, kind, Object.assign({ names: [['address ' + hex(a), 0, 28, 0], [reads ? 'read' : 'write', 28, 32, 1]] }, more));
        const r = tl.result;
        begin(false);
        header(0x7E, false, false, 'Header 0x7E, write', 'header', { brief: daa });
        ninth(0, others, false, 'ACK', 'ack', { all: true });
        if (daa) {
            const give = o.give, first = { tgt: NUMBERS.tgt[0], two: o.other }, winner = first.two < first.tgt ? 'two' : 'tgt', loser = winner === 'tgt' ? 'two' : 'tgt';
            if (first.two === first.tgt) throw new Error('two targets with the same first byte');
            eight(0x07, 'ctl', true, '0x07 ENTDAA', 'Command 0x07', 'command', { brief: true });
            ninth(oddBit(msbFirst(0x07)), ['ctl'], true, 'T', 'parity', { ones: 3, good: true });
            begin(true);
            header(0x7E, true, true, 'Header 0x7E, read', 'header', { brief: true });
            ninth(0, others, false, 'ACK', 'ack', { all: true, again: true });
            // Both targets send their first byte at once. The one that sends a 1 and reads a 0 stops.
            const a = msbFirst(first[winner]), b = msbFirst(first[loser]), lostAt = a.findIndex((v, k) => v !== b[k]), number = [first[winner], ...NUMBERS[winner].slice(1)];
            title('First byte of the two numbers'); field('ID byte 1', a.join(''), 'both targets', 32); name('ID byte 1', 0, 32, 0); mode(false, 32);
            a.forEach((v, k) => {
                clock(v); send(others.filter(key => key === winner || k < lostAt), v, false);
                step({ t: t + 1, kind: k < lostAt ? 'race' : k === lostAt ? 'lost' : 'idbit', b: v, k, by: winner, winner, loser, after: k === lostAt + 1, senders: k <= lostAt ? others : [winner], readers: ['ctl'],
                    cells: { ctl: a.map((x, j) => j <= k ? String(x) : ''), [winner]: a.map(String), [loser]: b.map(String) }, hot: Object.assign({ ctl: k, [winner]: k }, k <= lostAt ? { [loser]: k } : {}) });
                t += 4;
            });
            const part = i => i < 6 ? 'ID byte ' + (i + 1) : i === 6 ? 'BCR' : 'DCR';
            for (let i = 1; i < 8; i++) eight(number[i], winner, false, i === 1 ? 'ID bytes 2 to 6' : part(i), part(i) + ' of ' + (winner === 'tgt' ? 'target A' : 'target B'), 'idbyte', { brief: true, join: i > 1 && i < 6, name: part(i) + ', ' + hex(number[i]), tell: { i } });
            const seven = msbFirst(give << 1).slice(0, 7), par = oddBit(seven);
            title('The new address'); field('address ' + hex(give), seven.join(''), 'ctl', 28); name('new address ' + hex(give), 0, 28, 0); mode(false, 32);
            [...seven, par].forEach((v, k) => {
                if (k === 7) { field('PAR ' + par, String(par), 'ctl', 4); name('PAR', 0, 4, 1); }
                clock(v); send(['ctl'], v, false);
                const list = [...seven, par], cells = { ctl: list.map(String), tgt: blank, two: blank };
                cells[winner] = list.map((x, j) => j <= k ? String(x) : '');
                step({ t: t + 1, kind: k === 7 ? 'par' : 'give', b: v, k, by: 'ctl', give, ones: countOnes(seven), senders: ['ctl'], readers: [winner], cells, hot: { ctl: k, [winner]: k } });
                t += 4;
            });
            ninth(0, [winner], false, 'ACK', 'taken', { give, winner });
            begin(true);
            header(0x7E, true, true, 'Header 0x7E, second round', 'header', { brief: true, tell: { round: 2 } });
            ninth(0, [loser], false, 'ACK', 'next', { winner, loser });
            r.bytes = [0xFC, 0x07, 0xFD, ...number, give << 1 | par, 0xFD];
            r.text = `Target ${winner === 'tgt' ? 'A' : 'B'} has the lower number and gets the address ${hex(give)}. Target ${winner === 'tgt' ? 'B' : 'A'} is next.`;
        } else {
            const read = o.kind === 'read', w = address << 1 | (read ? 1 : 0);
            begin(true);
            header(address, read, true, 'Address byte, ' + (read ? 'read' : 'write'), 'address');
            if (lost) {
                title('No answer');                                             // the STOP no longer fits into the window of the address
                ninth(1, [], false, 'NACK', 'missing', { address });
                r.bytes = [0xFC, w]; r.errors = ['nack'];
                r.text = `The header 0x7E gets an ACK, but nobody answers at address ${hex(address)}. The target does not have this address.`;
            } else {
                ninth(0, ['tgt'], false, 'ACK', 'ack', { address });
                if (read) {
                    const bytes = o.bytes || [0x3A, 0xC5, 0x71].slice(0, o.count || 2);
                    bytes.forEach((v, i) => { eight(v, 'tgt', true, hex(v) + ' data', 'Data byte ' + (i + 1), 'data', { tell: { first: i === 0 } }); ninth(i + 1 < bytes.length ? 1 : 0, ['tgt'], true, 'T', 'more', {}); });
                    r.bytes = [0xFC, w, ...bytes];
                    r.text = `The target sends ${bytes.map(hex).join(', ').replace(/, ([^,]*)$/, ' and $1')}. After the last byte it sends T = 0.`;
                } else {
                    const list = o.bytes || [o.data];
                    list.forEach((v, i) => {
                        const flip = o.flip && i === 0 ? NOISE_AT : undefined, seen = eight(v, 'ctl', true, hex(v) + ' data', 'Data byte' + (list.length > 1 ? ' ' + (i + 1) : ''), 'data', { flip }), p = oddBit(msbFirst(v)), good = flip === undefined;
                        ninth(p, ['ctl'], true, 'T', 'parity', { ones: countOnes(seen), good });
                        r.bytes.push(parseInt(seen.join(''), 2));
                        if (!good) r.errors.push('parity');
                    });
                    const got = hex(r.bytes[0]);
                    r.bytes = [0xFC, w, ...r.bytes];
                    r.text = o.flip ? `The target reads ${got} instead of ${hex(list[0])}, and the number of ones is even. The controller gets no error message.` : `The controller writes ${list.map(hex).join(', ')} to the target at address ${hex(address)}.`;
                }
            }
            finish();
        }
        tl.ticks = t;
        high.forEach(([up, down], i) => { const next = i + 1 < high.length ? high[i + 1][0] : t; put(tl, 'SCL', 'ctl', 1, up, down); put(tl, 'SCL', 'ctl', 0, down, next); });
        return tl;
    }

    // ---------- SPMI ----------
    /* Four ticks are one clock, and SCLK is high in the first half. SDATA changes when SCLK rises, as in Figure 8-49
       of the TPS6594-Q1 data sheet, so it is steady when SCLK falls. A resistor holds each wire low when nobody drives it.
       The dotted line in that figure shows that nobody drives SCLK before the start.
       The message is an extended register write. The low half of its command is the number of data bytes minus one. */
    const nibble = v => '0x' + v.toString(16).toUpperCase();
    const POWER_CHIP = 0x3;
    function spmi(o) {
        const own = o.own === undefined ? POWER_CHIP : o.own, bytes = o.bytes || (o.two ? [o.data, 0x5A] : [o.data]), here = o.sid === own, blank = range(8).map(() => '');
        const tl = timeline('spmi', 64, [{ key: 'ctl', label: 'Processor', letter: 'C' }, { key: 'tgt', label: 'Power chip ' + nibble(own), letter: 'T' }], [{ key: 'SCLK', rest: 0 }, { key: 'SDATA', rest: 0 }]);
        let t = 0, frame = [];
        tl.deep = 5; tl.cuts = [0];
        const page = (from, label) => tl.pages.push({ t0: from, t1: from + 64, label });
        const field = (label, bits, by, length) => tl.fields.push({ label, bits, by, t0: t, t1: t + length });
        const name = (text, length, low) => tl.names.push({ text, t0: t, t1: t + length, low });
        const step = more => tl.steps.push(Object.assign({ page: tl.pages.length - 1, field: tl.fields.length - 1, wire: 'SDATA', senders: [], readers: [], here, sid: o.sid, cells: { ctl: blank, tgt: blank }, hot: {} }, more));
        const tick = () => { put(tl, 'SCLK', 'ctl', 1, t, t + 2); put(tl, 'SCLK', 'ctl', 0, t + 2, t + 4); };
        const listens = kind => here || kind === 'sid' ? ['tgt'] : [];
        /* A group of bits inside a frame, highest bit first. */
        function group(list, kind, label, words, flip) {
            const bits = list.map((b, k) => k === flip ? 1 - b : b), readers = listens(kind), pad = all => blank.map((_, j) => j < all.length ? all[j] : '');
            field(label, bits.join(''), 'ctl', 4 * bits.length); name(words, 4 * bits.length, 0);
            bits.forEach((b, k) => {
                tick(); put(tl, 'SDATA', 'ctl', b, t, t + 4);
                tl.cells.push({ wire: 'SDATA', t0: t, t1: t + 4, text: String(b) }); tl.samples.push({ wire: 'SDATA', t: t + 2 });
                step({ t: t + 2, kind, by: 'ctl', b, k, n: bits.length, flipped: k === flip, value: parseInt(bits.join(''), 2), senders: ['ctl'], readers,
                    cells: { ctl: pad(list.map(String)), tgt: readers.length ? pad(bits.map((x, j) => j <= k ? String(x) : '')) : blank }, hot: readers.length ? { ctl: k, tgt: k } : { ctl: k } });
                t += 4;
            });
            frame = frame.concat(bits);
            return bits;
        }
        function parity(p) {
            const all = countOnes(frame) + p, good = all % 2 === 1;
            field('parity ' + p, String(p), 'ctl', 4); name('P', 4, 0);
            tick(); put(tl, 'SDATA', 'ctl', p, t, t + 4);
            tl.cells.push({ wire: 'SDATA', t0: t, t1: t + 4, text: String(p) }); tl.samples.push({ wire: 'SDATA', t: t + 2 });
            step({ t: t + 2, kind: 'parity', by: 'ctl', b: p, ones: all, good, senders: ['ctl'], readers: listens('') });
            t += 4; frame = [];
            return good;
        }
        const binary = (v, n) => range(n).map(i => bit(v, n - 1 - i));
        const cut = label => { tl.cuts.push(t); page(t - 12, label); };

        page(0, 'Start and command frame');
        put(tl, 'SCLK', 'ctl', 0, 4, 12);
        field('idle', '', 'nobody', 4); name('idle', 4, 0); step({ t: 2, kind: 'rest' }); t = 4;
        field('start', '', 'ctl', 8); name('start', 8, 1);
        put(tl, 'SDATA', 'ctl', 1, 4, 8); step({ t: 6, kind: 'up', senders: ['ctl'], readers: ['tgt'] });
        put(tl, 'SDATA', 'ctl', 0, 8, 12); step({ t: 10, kind: 'down', senders: ['ctl'], readers: ['tgt'] });
        t = 12;
        const sid = binary(o.sid, 4), command = bytes.length - 1;
        group(sid, 'sid', 'target ' + nibble(o.sid), 'target ' + nibble(o.sid));
        group(binary(command, 8), 'command', 'command ' + hex(command), 'command ' + hex(command));
        let good = parity(oddBit([...sid, ...binary(command, 8)]));
        cut('Address frame');
        group(binary(o.place, 8), 'place', 'register ' + hex(o.place), 'register ' + hex(o.place));
        good = parity(oddBit(binary(o.place, 8))) && good;
        const got = bytes.map((v, i) => {
            const flip = o.flip && here && i === 0 ? NOISE_AT : undefined, last = i === bytes.length - 1;
            cut((bytes.length > 1 ? ['First', 'Second', 'Third', 'Fourth'][i] + ' data frame' : 'Data frame') + (last ? ' and answer' : ''));
            const bits = group(binary(v, 8), 'data', 'data ' + hex(v), 'data ' + hex(v), flip);
            good = parity(oddBit(binary(v, 8))) && good;
            return parseInt(bits.join(''), 2);
        });
        // Bus park: the driver pulls the wire to 0 for half a clock and lets go. Then the other side may drive it.
        const park = (by, kind) => { field('bus park', by ? '0' : '', by || 'nobody', 4); name('park', 4, 1); tick(); if (by) put(tl, 'SDATA', by, 0, t, t + 2); step({ t: t + 2, kind, senders: by ? [by] : [] }); t += 4; };
        const level = here && good ? 1 : 0;
        park('ctl', 'park');
        field(level ? 'ACK' : 'NACK', String(level), here ? 'tgt' : 'nobody', 4); name(level ? 'ACK' : 'NACK', 4, 0);
        tick(); if (here) put(tl, 'SDATA', 'tgt', level, t, t + 4);
        tl.cells.push({ wire: 'SDATA', t0: t, t1: t + 4, text: String(level) }); tl.samples.push({ wire: 'SDATA', t: t + 2 });
        step({ t: t + 2, kind: level ? 'ack' : here ? 'nack' : 'silent', by: here ? 'tgt' : null, senders: here ? ['tgt'] : [], readers: ['ctl'] });
        t += 4;
        park(here ? 'tgt' : null, 'free');
        field('idle', '', 'nobody', 4); t += 4;
        tl.ticks = t;
        tl.result = { bytes: [o.sid, command, o.place, ...got], ack: level === 1, errors: !here ? ['no answer'] : good ? [] : ['parity'], text:
            !here ? `No chip has the address ${nibble(o.sid)}. Nobody drives the answer bit, so the processor reads 0, a NACK.` :
            !good ? `The power chip reads ${hex(got[0])} instead of ${hex(bytes[0])} and finds a wrong parity. It answers with 0, a NACK.` :
            `The processor writes ${bytes.map(hex).join(' and ')} to the power chip, starting at register ${hex(o.place)}. The chip answers with 1, an ACK.`.replace(bytes.length > 1 ? /^$/ : ', starting at', ' at') };
        return tl;
    }

    const BusModels = { can, uart, spi, shiftin, i2c, resolve, levels, runs, temperature, temperatureBytes, BUTTONS, hex };

    Object.assign(BusModels, { swd, jtag, STATES: Object.keys(TAP), stateBox, wayOut });

Object.assign(BusModels, { i3c, spmi, NUMBERS });

    // ---------- USB ----------
    /* A slow keyboard on D+ and D−. Four ticks are one bit time, and the receiver reads in the middle of a bit.
       A 0 swaps the two levels and a 1 leaves them alone. After six ones in a row the sender adds a 0.
       When nobody sends, resistors hold D− high and D+ low. The standard calls this state J, the swapped one K,
       and both wires low SE0. The page does not use these names. */
    const STATE = { J: [0, 1], K: [1, 0], SE0: [0, 0] };
    const USB_KEYS = { A: 0x04, C: 0x06, D: 0x07, E: 0x08, Q: 0x14, S: 0x16, W: 0x1A, X: 0x1B, Z: 0x1D, F6: 0x3F };
    const FIRST_BYTE = ['left Ctrl', 'left Shift', 'left Alt', 'left GUI', 'right Ctrl', 'right Shift', 'right Alt', 'right GUI'];
    const PACKETS = { IN: 0x69, SETUP: 0x2D, DATA0: 0xC3, DATA1: 0x4B, ACK: 0xD2 };        // four bits and their opposites
    const bare = v => v.toString(16).toUpperCase().padStart(2, '0'), lowFirst = (v, n) => range(n).map(i => bit(v, i));
    /* The check bits: a shift register that starts with ones. Its result is sent inverted, highest bit first. */
    const checkBits = (bits, n, poly) => {
        const top = 2 ** n - 1, end = bits.reduce((r, b) => { const flip = b ^ bit(r, n - 1); r = (r << 1) & top; return flip ? r ^ poly : r; }, top);
        return range(n).map(i => bit(end ^ top, n - 1 - i));
    };
    /* One packet as a list of bit times. parts: [[part, bits], …] after the start pattern. */
    function usbPacket(by, packet, parts) {
        const out = [];
        let state = 'J', run = 0;
        const send = (v, more) => { if (!v) state = state === 'J' ? 'K' : 'J'; run = v ? run + 1 : 0; out.push(Object.assign({ v, by, packet, state, run }, more)); };
        [['start', [0, 0, 0, 0, 0, 0, 0, 1]], ...parts].forEach(([part, bits]) => bits.forEach((v, n) => {
            send(v, { part, n });
            if (run === 6) send(0, { part, n, stuff: true });
        }));
        ['SE0', 'SE0', 'J'].forEach((s, n) => out.push({ by, packet, state: s, part: 'end', n }));
        return out;
    }
    /* Neighbors with the same key as one piece. to is the first place after it. */
    const pieces = (list, key) => list.reduce((out, c, i) => { const k = key(c, i), last = out[out.length - 1]; if (last && last.k === k) last.to = i + 1; else out.push({ k, from: i, to: i + 1 }); return out; }, []);
    const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];

    function usb(o) {
        // request: the eight bytes that the computer sends to a new device. It names the device with SETUP, and the device only confirms.
        const request = o.request || null, first = request ? 'SETUP' : 'IN';
        const B = 4, WIDE = 22, whole = !!o.whole || !!request, name = o.name || (request ? 'DATA0' : 'DATA1'), address = o.address === undefined ? (request ? 0 : 3) : o.address, endpoint = o.endpoint === undefined ? (request ? 0 : 1) : o.endpoint;
        const report = request || o.report || [o.shift ? 2 : 0, 0, USB_KEYS[o.key] || 0, 0, 0, 0, 0, 0], keyOf = v => Object.keys(USB_KEYS).find(k => USB_KEYS[k] === v) || bare(v);
        const tl = timeline('usb', WIDE * B, [{ key: 'ctl', label: 'Computer', letter: 'C' }, { key: 'tgt', label: 'Keyboard', letter: 'K' }], [{ key: 'D+', rest: 0 }, { key: 'D−', rest: 1 }]);
        const where = [...lowFirst(address, 7), ...lowFirst(endpoint, 4)], data = report.flatMap(v => lowFirst(v, 8));
        const question = usbPacket('ctl', 0, [[first, lowFirst(PACKETS[first], 8)], ['address', where.slice(0, 7)], ['endpoint', where.slice(7)], ['check5', checkBits(where, 5, 0x05)]]);
        const answer = usbPacket(request ? 'ctl' : 'tgt', 1, [[name, lowFirst(PACKETS[name], 8)], ...report.map((v, i) => ['b' + (i + 1), lowFirst(v, 8)]), ['check16', checkBits(data, 16, 0x8005)]]);
        const receipt = usbPacket(request ? 'tgt' : 'ctl', 2, [['ACK', lowFirst(PACKETS.ACK, 8)]]);

        // The bit times of the page. A window begins one bit before its part, because a bit is only known from the levels before it. A pause fills the rest of its window.
        const cells = tl.bits = [], starts = [], labels = [], rest = (part, n) => range(n).forEach(k => cells.push({ by: null, state: 'J', part, n: k }));
        const fill = part => rest(part, Math.max(1, starts[starts.length - 1] + WIDE - cells.length));          // the end part already has one bit time of the pause
        const add = (packet, who, list) => {
            list.forEach(([words, part]) => { starts.push(cells.length - 1 + (part ? packet.findIndex(c => c.part === part) : 0)); labels.push(who + words); });
            cells.push(...packet);
        };
        rest('idle', 1);
        if (whole) { add(question, request ? 'The computer sends: ' : 'The computer asks: ', [['start and name'], ['address and endpoint', 'address']]); fill('pause 1'); }
        add(answer, request ? 'The computer sends: ' : whole ? 'The keyboard answers: ' : 'The keyboard sends: ', [['start and name'], ['bytes 1 and 2', 'b1'], ['bytes 3 and 4', 'b3'], ['bytes 5 and 6', 'b5'], ['bytes 7 and 8', 'b7'], ['check bits and end', 'check16']]);
        fill(whole ? 'pause 2' : 'pause');
        if (whole) { add(receipt, request ? 'The keyboard confirms: ' : 'The computer confirms: ', [['start and name']]); fill('idle again'); }
        tl.ticks = cells.length * B;
        starts.forEach((s, i) => tl.pages.push({ t0: s * B, t1: (s + WIDE) * B, label: labels[i] }));
        tl.cuts = starts.map((s, i) => (s + (i && /start/.test(labels[i]) ? 1 : 0)) * B);          // a recording is cut there too, but not in front of a start pattern

        // The levels, and the bits that the receiver reads.
        cells.forEach((c, i) => {
            const t0 = i * B, t1 = t0 + B;
            c.byte = /^b\d$/.test(c.part) ? Number(c.part[1]) : 0;
            c.free = !request && c.byte > 2 && report[c.byte - 1] === 0;
            if (c.by) STATE[c.state].forEach((level, k) => put(tl, tl.wires[k].key, c.by, level, t0, t1));
            if (c.stuff) tl.wires.forEach(w => tl.cells.push({ wire: w.key, t0, t1, text: '', stuff: true, quiet: true }));
            if (c.v !== undefined) tl.marks.push({ stuff: !!c.stuff, t: t0 + 2, text: String(c.v) });
        });
        const LABEL = { address: 'address ' + address, endpoint: 'endpoint ' + endpoint, check5: 'check', check16: 'check bits', b1: 'first byte', b2: 'not used' };
        const labelOf = c => c.free ? 'free' : request && c.byte ? bare(report[c.byte - 1]) : c.byte > 2 ? keyOf(report[c.byte - 1]) : LABEL[c.part] || c.part;
        const spans = pieces(cells, c => c.part + (c.packet === undefined ? '' : c.packet));
        starts.forEach((s, page) => spans.forEach(p => {
            const from = Math.max(p.from, s), to = Math.min(p.to, s + WIDE), c = cells[p.from], words = labelOf(c), text = [words, words.replace(/ .*/, '')].find(t => t.length * 5.5 + 5 < (to - from) * 270 / WIDE) || '';
            if (c.by && to > from) tl.frames.push({ t0: from * B, t1: to * B, text, page, steady: true, open: [from > p.from, to < p.to] });
        }));

        // The parts for the table and the buttons. In the view of the whole exchange, start and end belong to the part beside them.
        const joined = c => !c.by ? c.part : whole && c.packet === 2 ? 'ACK' : whole && /^(start|IN|SETUP|DATA[01])$/.test(c.part) ? 'head' + c.packet : whole && /^(check\d+|end)$/.test(c.part) ? 'tail' + c.packet : c.part;
        const fields = pieces(cells, c => c.free ? 'free' : joined(c));
        fields.forEach(p => {
            const list = cells.slice(p.from, p.to), main = list.find(c => c.part !== 'start') || list[0], n = list.filter(c => !c.stuff).length / 8;
            const bits = pieces(list, c => c.part).map(q => list.slice(q.from, q.to).map(c => c.v === undefined ? '' : c.stuff ? `(${c.v})` : String(c.v)).join('')).filter(Boolean).join(' ');
            const label = main.free ? (n === 1 ? 'free place' : n + ' free places') : main.part === 'check5' ? '5 check bits' : main.part === 'check16' ? '16 check bits' : request && main.byte ? 'byte ' + main.byte : labelOf(main);
            tl.fields.push({ label: label + (whole && main.part.startsWith('check') ? ', end' : ''), part: main.part, t0: p.from * B, t1: p.to * B, by: main.by || 'nobody', bits });
        });

        // One step for each stretch in which the same thing happens. Free places are taken together as far as a window reaches.
        const freeOnes = c => 'free' + (c.byte + 1 >> 1), spanOf = i => spans.find(p => i >= p.from && i < p.to);
        const same = c => c.stuff ? 'stuff' : !c.by ? c.part : c.free ? freeOnes(c) : c.part === 'start' ? c.part + (c.n === 0 ? 0 : c.n < 7 ? 1 : 2) : c.part === name ? name + (c.n >> 2) : c.part === 'end' ? c.state : c.byte === 1 || c.byte > 2 || c.byte && report[1] ? c.part + c.v : c.part;
        pieces(cells, c => whole ? (c.free ? freeOnes(c) : joined(c)) : same(c)).forEach(p => {
            const a = cells[p.from], list = cells.slice(p.from, p.to), main = list.find(c => c.part !== 'start') || a, last = a.part.startsWith('pause') && !whole ? p.from : p.to - 1, z = cells[last];
            const kind = whole ? 'part' : a.stuff ? 'stuff' : a.part === name ? 'name' : a.part === 'check16' ? 'check' : a.part === 'end' ? a.state : a.free ? 'free' : a.byte === 2 && !report[1] ? 'unused' : a.byte ? 'bits' : a.part;
            const from = spanOf(p.from).from, to = spanOf(p.to - 1).to, value = main.byte ? report[main.byte - 1] : null;
            tl.steps.push({
                t: last * B + 2, kind, part: main.part, wire: 'D−', page: starts.findIndex(s => from >= s && to <= s + WIDE), field: fields.findIndex(f => p.from >= f.from && p.from < f.to), by: a.by, packet: whole && a.packet !== undefined ? a.packet : null,
                v: a.v, n: a.n, last: z.n, count: list.length, byte: main.byte, value, key: value && !request ? keyOf(value) : '', request: !!request, bytes: [...new Set(list.map(c => c.byte))], free: main.free, done: !!main.byte && z.n === 7, bits: list.map(c => c.v === undefined ? '' : c.v).join(''), report, name, address, endpoint, whole, packets: whole ? [question, answer, receipt].map(q => q.length) : null
            });
        });
        const added = answer.filter(c => c.stuff).length, down = [...FIRST_BYTE.filter((_, i) => bit(report[0], i)), ...report.slice(2).filter(Boolean).map(keyOf)];
        tl.result = { bytes: report, errors: [], added, text: request ? `The computer sends the request ${report.map(bare).join(' ')} to address ${address}.` : `The keyboard sends ${report.map(bare).join(' ')}. ${pressed(down)} ${added === 0 ? 'There is no extra 0 in this message.' : added === 1 ? 'The keyboard adds one extra 0.' : `The keyboard adds ${added} extra zeros.`}` };
        return tl;
    }
    const those = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
    const pressed = list => list.length ? `${cap(those(list))} ${list.length === 1 ? 'is' : 'are'} pressed.` : 'No key is pressed.';
    Object.assign(BusModels, { usb, USB_KEYS });


    // ---------- Sentences ----------
    const who = (tl, key) => { const s = tl.nodes.find(x => x.key === key).label.replace(/ 0x.*/, ''); return /^Controller [AB]$/.test(s) ? 'controller ' + s.slice(-1) : 'the ' + s.toLowerCase(); };
    const cap = s => s[0].toUpperCase() + s.slice(1);
    const BusText = {
        can: {
            idle: () => 'Nobody drives the bus, so it rests at 1. Any node may start a frame now.',
            SOF: s => (s.two ? 'Node A and node B both send a 0 at the same instant. This is the start of frame. Neither can tell that the other one has started too.' : s.answer.length ? 'Node A sends a 0. This start of frame tells all other nodes that a frame begins.' : 'Node A sends a 0. This is the start of frame, but no other node is there to read it.'),
            id: (s, tl) => `Bit ID-${10 - s.n} is ${s.v}. ${s.v ? 'Nobody' : canName(tl, s.by)} drives the bus${s.answer.length ? ', and every node' : s.v ? ', and node A' : ' and'} reads ${s.v}.` + (s.joins ? ` ${canName(tl, s.beaten)} only listens now.` : ''),
            both: s => `Bit ID-${10 - s.n} is ${s.v} in both frames. ` + (s.v ? 'Nobody drives the bus, and both nodes read 1.' : 'Both nodes drive the bus and read 0.'),
            lost: (s, tl) => `At bit ID-${10 - s.n}, ${small(canName(tl, s.by))} sends a 0 and ${small(canName(tl, s.loser))} sends a 1. The bus is at 0. ${canName(tl, s.loser)} reads a 0 instead of its own 1. It has lost and stops sending.`,
            stuff: s => `The last five bits were all ${1 - s.v}. So ${s.senders.length > 1 ? 'both senders insert' : 'the sender inserts'} a ${s.v} that carries no data. ` + (s.answer.length ? 'Every receiver counts too and removes this stuff bit.' : 'A receiver would count too and remove this stuff bit.'),
            RTR: () => 'RTR is 0, so this frame carries data. A 1 would ask another node to send the data.',
            IDE: () => 'IDE is 0, so the identifier has 11 bits. A 1 would announce an identifier of 29 bits.',
            r0: () => 'The bit r0 is reserved. The sender always sends it as 0.',
            length: s => `Bit ${3 - s.n} of the data length is ${s.v}.` + (s.n === 3 ? ' The four bits are 0001, so one data byte follows.' : ''),
            data: s => `Data bit ${7 - s.n} is ${s.v}.` + (s.n === 0 ? ' The highest bit comes first.' : s.n === 7 ? ` The byte is complete: ${hex(s.value)}.` : ''),
            CRC: s => (s.n === 0 ? 'The sender has worked out 15 check bits from all the bits before. ' : '') + `Check bit ${14 - s.n} is ${s.v}.` + (s.n < 14 ? '' : s.answer.length ? ' Each receiver compares the check bits with its own result.' : ' No receiver is there to compare them.'),
            delimiter: () => 'The CRC delimiter is always 1. From here on there are no stuff bits.',
            ACK: (s, tl) => `${canName(tl, s.by)} sends a 1 and leaves the bus alone. ${s.answer.map((k, i) => i ? small(canName(tl, k)) : canName(tl, k)).join(' and ')} have received the frame without an error, so both send a 0. ${canName(tl, s.by)} reads this ACK.`,
            noack: () => 'Node A sends a 1 and waits for another node to send a 0. No other node is there, so the bus stays at 1. Node A takes this as an error.',
            closing: () => 'The ACK delimiter is always 1. All nodes leave the bus alone.',
            end: () => 'Seven bits of 1 end the frame.',
            pause: s => 'Three more bits of 1 separate two frames. ' + (s.senders.length || !s.answer.length ? 'After them node A tries again.' : s.two ? 'After them the node that lost starts again.' : 'After them any node may start.'),
            flag: () => 'Node A sends six bits of 0 in a row. This is an error flag. A frame never contains such a run, because a stuff bit would break it up.',
            rest: () => 'Nobody drives the bus. Eight bits of 1 follow every error flag. They are the error delimiter.',
            again: () => 'Node A sends the start of frame again. The program does not have to do anything.'
        },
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
            start: (s, tl) => (s.two ? 'Both controllers pull SDA low at the same time while SCL is high.' : `${cap(who(tl, 'ctl'))} pulls SDA low while SCL is high.`) + ' After this START, every chip on the bus listens.',
            again: (s, tl) => `${cap(who(tl, 'ctl'))} pulls SDA low while SCL is high and sends a second START. No STOP came before it, so the bus was never free.`,
            bit: (s, tl) => (s.b ? `${cap(who(tl, s.by))} lets go of SDA and the resistor pulls it high.` : `${cap(who(tl, s.by))} pulls SDA low.`) + (s.reader ? ` SCL rises and ${who(tl, s.reader)} reads ${s.b}.` : s.k ? ' SCL rises.' : ` SCL rises, but the ${tl.part} is not there to read the bit.`) + (s.role === 'address' && s.k === 7 ? ` This eighth bit means ${s.b ? 'read' : 'write'}.` : '') + (s.joins ? ' The box on the right now shows the sensor.' : ''),
            both: s => (s.b ? 'Both controllers let go of SDA and both read 1.' : 'Both controllers pull SDA low and both read 0.') + (s.k ? '' : ' Neither can tell that the other one is there.'),
            lost: () => 'Controller A pulls SDA low. Controller B sends a 1 but reads 0, so it has lost and stops at once.',
            ack: (s, tl) => `On the ninth pulse ${who(tl, s.by)} lets go of SDA and ${who(tl, s.to)} pulls it low. This ACK means that the byte has arrived.`,
            missing: (s, tl) => `On the ninth pulse ${who(tl, 'ctl')} lets go of SDA and no chip pulls it low. This NACK means that no chip has answered.` + (s.own === null ? '' : ` ${cap(who(tl, 'tgt'))} has the address ${hex(s.own)}.`),
            enough: (s, tl) => `On the ninth pulse ${who(tl, 'ctl')} leaves SDA high. This NACK tells ${who(tl, 'tgt')} to stop sending.`,
            held: (s, tl) => `The controller has let go of SCL, but ${who(tl, 'tgt')} still holds it low. The controller has to wait.`,
            stop: (s, tl) => (s.two ? 'Controller A' : cap(who(tl, 'ctl'))) + ' lets go of SDA while SCL is high. After this STOP the bus is free again.' + (s.temperature === undefined ? '' : ` The two bytes mean ${String(s.temperature).replace('-', '−')} °C.`)
        }
    };
    /* Four bits that have just arrived, lowest first, and the digit that they make. */
    const backwards = four => four ? ` Read backwards, the last four bits are ${four}, the digit ${parseInt(four, 2).toString(16).toUpperCase()}.` : '';
    Object.assign(BusText, {
        swd: {
            rest: s => 'The probe makes the clock and holds SWDIO low. ' + (s.absent ? 'The request comes next.' : 'The target waits for a start bit and reads each bit when SWCLK rises.'),
            request: s => ['The start bit is 1. It begins the request.', 'The port bit is 0, for the debug port. A 1 would mean an access port.', s.read ? 'The direction bit is 1, for a read.' : 'The direction bit is 0, for a write.',
                `A2 is ${s.v}. It is the first of two address bits.`, `A3 is ${s.v}. Together with A2 it gives address ${'0x' + s.address.toString(16).toUpperCase()}, the ${s.register} register.`, `The parity bit is ${s.v}. With it, bits 2 to 6 contain an even number of ones.`, 'The stop bit is always 0.', 'The park bit is 1. It leaves the wire high before the probe lets go.'][s.k],
            turn: () => 'Nobody drives SWDIO during this turnaround. The probe has let go, and the target starts when SWCLK rises.',
            wait: () => 'The probe has let go of SWDIO and waits for an answer.',
            silent: s => ['Nobody drives SWDIO. The wire still has the high level of the park bit, so the probe reads 1.', 'The wire is still high, so the second answer bit reads as 1 too.', 'The third answer bit also reads as 1.'][s.k],
            alone: () => 'The probe has read 1, 1, 1, which is not a valid answer. It leaves the wire alone for as long as the data would take. Then it starts again with a line reset.',
            ack: s => `The probe reads ${s.v}` + (s.k === 0 ? ', the first of three answer bits. The target drives SWDIO now.' : s.k === 1 ? ', the second answer bit.' : s.answer === 'OK' ? '. The answer 1, 0, 0 means OK.' : s.answer === 'WAIT' ? '. The answer 0, 1, 0 means WAIT. The target is still busy.' : '. The answer 0, 0, 1 means FAULT. An error flag is set in the target.'),
            back: s => 'The target has let go of SWDIO. ' + (s.ok ? 'After this turnaround the probe sends its data.' : 'Without an OK, no data follows.'),
            data: s => `Data bit ${s.i} ${s.flipped ? 'reads as' : 'is'} ${s.v}.` + (s.i === 0 && s.read ? ' The target keeps driving, so there is no turnaround before the data.' : '') + (s.flipped ? ` The target has sent ${1 - s.v}, but noise has flipped the bit.` : '') + backwards(s.four) + (s.whole ? ` All eight digits give ${s.whole}.` : ''),
            parity: s => `The parity bit is ${s.v}. The 32 data bits contain ${s.ones} ones. With the parity bit, the number of ones is ${s.good ? 'even, as it should be.' : 'odd, so at least one bit has arrived wrong.'}`,
            handed: () => 'The target has let go of SWDIO. After this turnaround the probe takes over again.',
            idle: s => 'The probe holds SWDIO low again. ' + (s.answer === 'WAIT' ? 'It sends the same request once more.' : s.answer === 'FAULT' ? 'It has to clear the error flag with a write to the ABORT register.' : s.read ? 'The next request can begin.' : 'The STM32F4 needs at least two of these idle clocks after a write.')
        },
        jtag: {
            start: s => s.kindOf === 'reset' ? 'The probe does not know the state of the chip. In this example it is Pause-IR.' : s.kindOf === 'walk' ? `The TAP is in Test-Logic-Reset. The goal is ${s.goal}.` : `The TAP ${s.instructions.length > 1 ? 'of each chip ' : ''}waits in Run-Test/Idle.`,
            go: s => move(s) + (s.arrived ? ' This is the goal.' + (s.to === 'Update-IR' ? ` The bits in the shift register take effect. The instruction is now ${s.instructions[0]}.` : '') : s.from === 'Capture-DR' ? s.instructions.length > 1 ? ' Chip 1 has loaded its ID code, and chip 2 has loaded a single 0.' : ' The chip has loaded its ID code into the shift register.' : s.from === 'Capture-IR' && s.to === 'Shift-IR' ? s.instructions.length > 1 ? ' Each TAP has loaded the pattern 0001. The patterns leave on TDO while the new instructions move in.' : ' The TAP has loaded the pattern 0001, which comes out on TDO while the new instruction moves in.' : s.to === 'Update-IR' ? s.kindOf === 'walk' ? ` The bits in the shift register take effect. The instruction is now ${s.instructions[0]}.` : s.instructions.length > 1 ? ' The new instructions take effect.' : ' The new instruction takes effect.' : s.to === 'Select-IR' ? ' From here the instruction column begins.' : ''),
            five: s => move(s) + (s.home === null ? '' : s.home === s.n ? s.n === 5 ? ' From any state, five clocks with TMS high are enough.' : ` From ${s.goal}, ${s.n === 1 ? 'one clock with TMS high was' : s.n + ' clocks with TMS high were'} enough. From any state, 5 are enough.` : ' Another 1 changes nothing.'),
            ir: s => (s.i ? `Bit ${s.i} of ${s.name} is ${s.tdi}.` : (!s.chip ? `The chip reads ${s.name} on TDI, lowest bit first.` : s.chip === 2 ? 'Chip 1 reads the instruction for chip 2 first.' : 'The instruction for chip 1 comes next.') + ` Bit 0 of ${s.name} is ${s.tdi}.`) + (s.tms ? ` TMS is 1, so the TAP goes on to ${s.to}.` : ''),
            bypass: () => 'TCK rises and the probe reads 0 on TDO. This bit comes from the bypass register of chip 2. The ID code starts with the next clock.',
            id: s => (s.i ? `Bit ${s.i} of the ID code is ${s.tdo}.` : `TCK rises, and the probe reads the first bit of the ID code on TDO. Bit 0 is ${s.tdo}.`) + backwards(s.four) + (s.whole ? ` The whole code is ${s.whole}.` : '') + (s.tms ? ` TMS is 1, so the TAP goes on to ${s.to}.` : '')
        }
    });
    const move = s => `TCK rises with TMS = ${s.tms}. ` + (s.from === s.to ? `The TAP stays in ${s.to}.` : `The TAP goes from ${s.from} to ${s.to}.`);
    const chipName = (tl, key) => tl.nodes.find(x => x.key === key).label;
    const some = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
    /* The bit and what its sender does with SDA. */
    const onSda = (s, name) => `${name} bit ${(name === 'Data' ? 7 : 6) - s.k} is ${s.b}. ` + (s.push ? `The ${s.by === 'ctl' ? 'controller' : 'target'} drives SDA ${s.b ? 'high' : 'low'}.` : s.b ? 'The resistor holds SDA high.' : 'The controller pulls SDA low.');
    Object.assign(BusText, {
        i3c: {
            start: () => 'The controller pulls SDA low while SCL is high. This START opens a message, as on I2C.',
            again: () => 'The controller drives SDA high and then low while SCL is high. This second START begins a new header without a STOP before it.',
            header: s => s.k === 7 && s.hot.ctl === undefined ? (s.round === 2 ? 'The controller sends 0x7E with a read bit once more. This opens the second round.' : s.b ? 'The controller sends 0x7E again, now with a read bit.' : 'The controller sends 0x7E with a write bit. This address calls all I3C targets at once.') :
                s.k === 7 ? 'The eighth bit is 0. It means write.' : onSda(s, 'Address') + (s.k === 0 ? ' The pull-up is on here, because a target may also pull SDA low in this byte.' : s.k === 6 ? ' Together, the seven bits are 0x7E. This address calls all I3C targets.' : ''),
            address: s => s.k === 7 ? `The eighth bit is ${s.b}. It means ${s.b ? 'read' : 'write'}.` : onSda(s, 'Address') + (s.k === 0 ? ' The pull-up is off now.' : s.k === 6 ? ` Together, the seven bits are ${hex(s.value >> 1)}.` : ''),
            ack: s => s.again ? 'Both targets answer this header too, and the controller again reads a single 0.' : s.senders.length > 1 ? 'The controller lets go of SDA, and both targets pull it low. The controller reads a single 0 and cannot count the answers.' : s.all ? 'The controller lets go of SDA, and the target pulls it low. This ACK means that at least one I3C target is on the bus.' : `The pull-up is on for this one bit. The target with the address ${hex(s.address)} pulls SDA low. This is its ACK.`,
            missing: s => `The controller lets go of SDA, and nobody pulls it low. This NACK means that no target answers at the address ${hex(s.address)}.`,
            data: s => s.flipped ? `Data bit ${7 - s.k} reads as ${s.b}. The controller has sent ${1 - s.b}, but noise has flipped the bit.` : onSda(s, 'Data') + (s.k === 0 && s.first ? ' From now on the target sends.' : s.k === 7 ? ` The byte is ${hex(parseInt(s.seen.join(''), 2))}.` : ''),
            command: () => 'The controller sends 0x07, the command ENTDAA. It is short for "enter dynamic address assignment".',
            parity: s => `The controller also sends the ninth bit, a ${s.b}. ` + (s.good ? `Together with it, the byte has ${some(s.ones + s.b, 'one')}, an odd number.` : `The target has read ${s.ones + s.b} ones, an even number, so a bit is wrong. It cannot report this now, because the controller drives SDA.`),
            more: s => s.b ? 'The target drives the ninth bit high. This 1 means that another byte follows.' : 'The target drives the ninth bit low. This 0 means that it has sent its last byte.',
            race: s => (s.k ? '' : 'Both targets now send their own 48-bit numbers, and the controller only makes the clock. ') + `Bit ${7 - s.k} is ${s.b} in both numbers, and both targets read ${s.b}.`,
            lost: (s, tl) => (s.k ? '' : 'Both targets start to send their numbers. ') + `At bit ${7 - s.k}, ${small2(chipName(tl, s.winner))} sends a 0 and ${small2(chipName(tl, s.loser))} sends a 1. The wire is at 0. ${chipName(tl, s.loser)} reads a 0 instead of its own 1 and stops.`,
            idbit: (s, tl) => `Bit ${7 - s.k} is ${s.b}. It comes from ${small2(chipName(tl, s.by))} alone.` + (s.after ? ` ${chipName(tl, s.loser)} only listens now.` : s.k === 7 ? ' The first byte is complete.' : ''),
            idbyte: (s, tl) => s.i === 6 ? `BCR, the bus characteristics register, is ${hex(s.value)}. It tells the controller what the chip can do on the bus.` : s.i === 7 ? `DCR, the device characteristics register, is ${hex(s.value)}. It tells the controller what kind of chip this is.` : `${chipName(tl, s.by)} sends byte ${s.i + 1} of its 48-bit number, ${hex(s.value)}.`,
            give: s => (s.k ? '' : 'The controller sends the new address. ') + `Bit ${6 - s.k} is ${s.b}.` + (s.k === 6 ? ` The seven bits are ${hex(s.give)}.` : ''),
            par: s => `The parity bit PAR is ${s.b}. The address has ${some(s.ones, 'one')}, so the total is ${s.ones + s.b}, an odd number.`,
            taken: (s, tl) => `${chipName(tl, s.winner)} pulls SDA low. The parity was right, and from now on the chip answers at the address ${hex(s.give)}.`,
            next: (s, tl) => `Only ${small2(chipName(tl, s.loser))} pulls SDA low, because ${small2(chipName(tl, s.winner))} already has its address. In this round, ${small2(chipName(tl, s.loser))} sends its number alone and gets the next address.`,
            stop: () => 'The controller lets go of SDA while SCL is high. This STOP ends the message, and the resistor holds SDA high.'
        },
        spmi: {
            rest: () => 'The bus is idle. Nobody drives the two wires, and a resistor holds each of them at 0.',
            up: () => 'Now the processor drives both wires. SDATA goes high while SCLK stays low.',
            down: () => 'SDATA goes low again, still without a clock. This pulse is the start of a message.',
            sid: s => `Bit ${3 - s.k} of the target address is ${s.b}.` + (s.k === 0 ? ' SDATA changed when SCLK rose. Now SCLK falls, and SDATA is steady, so it can be read.' : s.k < 3 ? '' : s.here ? ` The address is ${nibble(s.sid)}, so the power chip keeps reading.` : ` The address is ${nibble(s.sid)}. The power chip has a different address and ignores the rest.`),
            command: s => `Bit ${7 - s.k} of the command is ${s.b}.` + (s.k === 3 ? ' The first four bits, 0000, mean extended register write.' : s.k === 7 ? ` The last four bits give ${s.value}, the number of data bytes minus one.` : ''),
            parity: s => `The parity bit is ${s.b}. Together with it, the frame has ${some(s.ones, 'one')}, ` + (s.good ? 'an odd number.' : 'an even number, so at least one bit is wrong.'),
            place: s => `Bit ${7 - s.k} of the register number is ${s.b}.` + (s.k === 7 ? ` The first data byte goes to register ${hex(s.value)}.` : ''),
            data: s => s.flipped ? `Data bit ${7 - s.k} reads as ${s.b}. The processor has sent ${1 - s.b}, but noise has flipped the bit.` : `Data bit ${7 - s.k} is ${s.b}.` + (s.k === 7 ? ` The byte is ${hex(s.value)}.` : ''),
            park: () => 'The processor drives SDATA low for half a clock and lets go. After this bus park, another chip may drive the wire.',
            ack: () => 'The power chip drives SDATA high. The processor reads this 1 as an ACK. The message has arrived without an error.',
            nack: () => 'The power chip does not raise SDATA. The processor reads this 0 as a NACK and has to send the message again.',
            silent: s => `Nobody drives SDATA, because no chip has the address ${nibble(s.sid)}. The resistor holds the wire at 0, and the processor reads a NACK.`,
            free: s => (s.senders.length ? 'The power chip drives SDATA low for half a clock and lets go. ' : 'Nobody drives SDATA during the last clock either. ') + 'Then the clock stops, and the bus is idle again.'
        }
    });
    /* USB. A sentence says first what the two wires do, and then what that means. */
    const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
    const stretch = s => s.v ? (s.count === 1 ? 'The levels stay as they are, so this bit is 1.' : `The levels stay as they are for ${COUNT[s.count]} bit times, so ${COUNT[s.count]} ones come in.`) : s.count === 1 ? 'One swap, so one 0.' : `${cap(COUNT[s.count])} swaps, so ${COUNT[s.count]} zeros.`;
    const FREE = s => {
        const places = s.bytes.map(b => b - 2), one = places.length === 1;
        if (places[0] < 3) return `${one ? `Place ${places[0]} is` : 'Places 1 and 2 are'} free. A free place is sent as 00 and not left out.`;
        if (places[0] < 5) return `${one ? `Place ${places[0]} is` : 'Places 3 and 4 are'} free too. Here every bit is a swap, so the computer can correct its clock at each one.`;
        return `${one ? `Place ${places[0]} is` : 'Places 5 and 6 are'} free as well. This report always has eight bytes, even for a single key.`;
    };
    /* A request of the computer. Its eight bytes: chapter 9.3 of the standard. The page explains the requests 5, 6 and 9. */
    const REQUESTS = { 5: 'the code for a new address', 6: 'the code for reading a descriptor', 9: 'the code for choosing a configuration' };
    const asking = s => {
        const v = s.report, reads = v[1] === 6, most = v[6] + 256 * v[7];
        return ({
            idle: 'Nobody sends. The computer has a request for the new keyboard.',
            SETUP: 'The computer sends the start pattern and the name SETUP. A request follows.',
            address: s.address ? `The request is for the device with address ${s.address}.` : 'The request is for address 0, because the new keyboard has no address of its own yet.',
            endpoint: `Endpoint ${s.endpoint} is the place where every device takes requests.`,
            check5: 'Five check bits protect the address and the endpoint. Then both wires go low as the end mark.',
            'pause 1': 'The computer lets go of the wires for a moment and then goes on.',
            DATA0: 'The computer sends the start pattern and the name DATA0. The eight bytes of the request follow.',
            b1: `Byte 1 is ${bare(v[0])}. ` + (v[0] & 128 ? 'The bytes that the computer asks for go from the keyboard to the computer.' : 'The request goes to the keyboard and asks for no bytes.'),
            b2: `Byte 2 is ${bare(v[1])}, ${REQUESTS[v[1]]}.`,
            b3: `Byte 3 is ${bare(v[2])}` + (reads ? ', the number of the descriptor. The numbers begin with 0.' : v[1] === 5 ? '. This is the new address.' : `. The computer chooses configuration ${v[2]}.`),
            b4: `Byte 4 is ${bare(v[3])}` + (reads ? `, the kind of descriptor. Kind ${v[3]} describes ${{ 1: 'the whole device', 2: 'a configuration' }[v[3]]}.` : ', because the number in byte 3 needs no second byte.'),
            b5: `Byte 5 is ${bare(v[4])}. This request does not need bytes 5 and 6.`,
            b6: `Byte 6 is ${bare(v[5])} as well.`,
            b7: `Byte 7 is ${bare(v[6])}. ` + (most ? `The keyboard may send up to ${most} bytes.` : 'No bytes follow the request.'),
            b8: `Byte 8 is ${bare(v[7])}. It is the high byte of the number in byte 7.`,
            check16: 'Sixteen check bits protect the eight bytes. The end mark follows.',
            'pause 2': 'The computer has let go of the wires. The keyboard compares the check bits with its own result.',
            ACK: 'The keyboard sends the name ACK. The request has arrived without an error.',
            'idle again': most ? 'Nobody sends. The computer fetches the answer with new messages.' : 'Nobody sends. In a short exchange after this one, the keyboard reports that it has carried out the request.'
        })[s.part];
    };
    BusText.usb = {
        idle: () => 'Nobody sends. A resistor in the keyboard holds D− high, and D+ is low.',
        start: s => ['The keyboard begins with the start pattern. The two levels swap, and a swap means 0.', 'Six more swaps, six more zeros. The computer sets its clock by them.', 'This time the levels stay as they are, and that means 1. The start pattern is over.'][s.n === 0 ? 0 : s.n < 7 ? 1 : 2],
        name: s => s.n < 4 ? `The next four bits are ${s.bits}. This is the name ${s.name}. It says that data follows.` : `The opposites of these four bits follow, ${s.bits}. All four are right, so the computer accepts the name.`,
        bits: s => {
            const places = range(s.last - s.n + 1).map(i => s.n + i), worth = places.map(i => 2 ** i), keys = places.map(i => FIRST_BYTE[i]), one = places.length === 1;
            const means = s.byte !== 1 ? (s.v ? `${one ? 'It adds' : 'They add'} ${those(worth)} to the byte.` : `The bit${one ? '' : 's'} worth ${those(worth)} ${one ? 'adds' : 'add'} nothing.`)
                : s.v ? pressed(keys) : s.count === 8 ? 'None of the eight keys in the first byte is pressed.' : s.done && !one ? 'No other key of the first byte is pressed.' : `${cap(those(keys))} ${one ? 'is' : 'are'} not pressed.`;
            return `${stretch(s)} ${means}` + (!s.done ? '' : s.byte === 1 ? ` The byte is ${bare(s.value)}.` : ` The byte is ${bare(s.value)}` + (s.key === bare(s.value) ? '.' : `, the code of ${s.key}.`));
        },
        unused: () => 'The second byte is not used, so the keyboard sends 00. The levels swap eight times.',
        free: FREE,
        check: s => s.n === 0 ? 'The keyboard has worked out 16 check bits from its eight bytes. The computer works them out too and compares the results.' : 'The rest of the check bits follows.',
        stuff: () => 'That was the sixth 1 in a row, so the keyboard adds an extra 0, and the levels swap. The computer throws this 0 away.',
        SE0: () => 'Both wires are low for two bit times. Neither a 0 nor a 1 looks like this, so the computer knows that the message is over.',
        J: () => 'The keyboard sets D− high for one more bit time and lets go of the wires.',
        pause: () => 'Nobody sends, and the resistor holds D− high again. The computer will confirm the message, which this view leaves out.',
        part: s => s.request ? asking(s) : s.free ? FREE(s) : ({
            idle: 'Nobody sends. The keyboard has a report ready and waits until the computer asks for it.',
            IN: 'The computer sends the start pattern and the name IN. It wants data from a device.',
            address: `The question is for the device with address ${s.address}. When the keyboard was plugged in, the computer gave it this number.`,
            endpoint: `Endpoint ${s.endpoint} is the place in the keyboard where a new report waits for the computer.`,
            check5: 'Five check bits protect the address and the endpoint. Then both wires go low as the end mark.',
            'pause 1': 'The computer has let go of the wires. The keyboard has to begin its answer within 6.5 bit times.',
            DATA1: 'The keyboard sends the start pattern and the name DATA1. Its next new report will be called DATA0, so the computer can tell a new report from a repeated one.',
            DATA0: 'The keyboard sends the start pattern and the name DATA0. Its next new report will be called DATA1, so the computer can tell a new report from a repeated one.',
            b1: `The first byte is ${bare(s.report[0])}. ${pressed(FIRST_BYTE.filter((_, i) => bit(s.report[0], i))).replace('No key', 'No key of this byte')}`,
            b2: `The second byte is not used, so it is ${bare(s.report[1])}.`,
            check16: 'Sixteen check bits protect the eight bytes. The end mark follows.',
            'pause 2': 'The keyboard has let go of the wires. The computer compares the check bits with its own result.',
            ACK: 'The computer sends the name ACK. The keyboard now knows that it does not have to send this report again.',
            'idle again': 'Nobody sends. The keyboard waits for the next question.'
        })[s.part] || `The ${ORDINAL[s.byte - 1]} byte is ${bare(s.value)}` + (s.key === bare(s.value) ? '.' : `, the code of ${s.key}.`)
    };
    const small2 = name => name.replace(/^T/, 't');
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
        // data-moving tells assets/schematic-normalize.js that the names of the picture stay where they are while the bit passes.
        return '<g data-moving="">' + circle(x, y, 7.5, { fill: INK.bg, color, width: 1.8 }) + text(x, y + 4, value, { size: 11, color, plain: true, bold: true }) + '</g>';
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
        if (open) parts.push(line(130, 10, 190, 10, { color: INK.warn, width: 1.6 }), text(160, 24, tl.rail || '3.3 V', { size: 10.5, color: INK.warn }));
        tl.wires.forEach((w, i) => {
            const now = resolve(tl, w.key, step.t), style = look(tl, now), y = rows[i], px = i ? 190 : 130, shown = now.level !== null ? now.level : step.held === undefined ? '-' : step.held;
            if (open) {
                const o = { color: now.state === 'released' ? INK.text : INK.steel, width: 1.5 }, mid = 44;
                parts.push(line(px, 10, px, mid - 14, o), resistor(px, mid, 0.56, o), line(px, mid + 14, px, y, o), circle(px, y, 2.6, { fill: o.color }));
            }
            parts.push(line(L, y, node(step.right).absent ? 194 : R, y, style), text(160, y - 10, `${w.key} = ${shown}`, { size: 11, bold: w.key === step.wire }));
            [[step.left, 110, 'end'], [step.right, 210, 'start']].forEach(([key, x, anchor]) => {
                if (node(key).absent) return;
                const drives = now.by.includes(key), reads = step.reader === key && step.wire === w.key;
                const says = drives ? (open ? 'pulls low' : `drives ${step.flipped && w.key === step.wire ? 1 - now.level : now.level}`) : reads ? (step.kind === 'edge' ? 'waits' : `reads ${shown}`) : open && (key !== 'tgt' || step.by === key) ? 'lets go' : 'listens';
                parts.push(text(x, y + 4, says, { size: 11, anchor, plain: true, color: drives ? colorOf(tl, key) : INK.soft }));
                said.push(`${node(key).label} ${says} on ${w.key}`);
            });
            if (phase < 1 && phase > 0 && step.wire === w.key && step.reader && step.kind !== 'edge' && now.level !== null) {
                const from = now.state === 'released' ? px : now.by[0] === step.left ? L : R, to = step.reader === step.left ? L : R;
                parts.push(traveler([[from, y], [to, y]], phase, step.flipped && phase < 0.5 ? 1 - now.level : now.level, style.color));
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

    /* I3C and SPMI: the chips above their two wires. On I3C the resistor of SDA stands on the right. It pulls up and
       can be switched off. On SPMI each wire has a resistor to ground, SCLK on the left and SDATA on the right. */
    function bench(tl, step, phase) {
        const { svg, rect, line, text, circle, INK } = A(), up = tl.protocol === 'i3c', [clock, data] = tl.wires.map(w => w.key), parts = [], said = [], three = tl.nodes.length > 2;
        const C = resolve(tl, clock, step.t), D = resolve(tl, data, step.t), wide = three ? 84 : 100, at = i => three ? 46 + 92 * i : 54 + 164 * i, yc = 124, yd = 156, px = 308, off = up && step.push, style = look(tl, D);
        const hold = r => ({ color: off ? INK.faint : r.state === 'released' ? INK.text : INK.steel, width: 1.5, dash: off ? '3 3' : '' }), holds = hold(D), idle = !D.by.length && !C.by.length;
        parts.push(text(138, 14, up ? (off ? 'push-pull: one chip drives 0 and 1' : 'open drain: a chip can only pull low') : idle ? 'nobody drives the two wires' : D.state === 'released' ? 'nobody drives SDATA' : `the ${D.by[0] === 'ctl' ? 'processor' : 'power chip'} drives SDATA`, { size: 11.5, bold: true }));
        parts.push(line(14, yc, 262, yc, look(tl, C)), line(up ? 14 : 40, yd, px, yd, style));
        if (up) parts.push(line(297, 36, 319, 36, { color: INK.warn, width: 1.6 }), text(300, 29, 'supply', { size: 10.5, color: INK.warn }), line(px, 36, px, 62, holds), resistor(px, 76, 0.56, holds), line(px, 90, px, yd, holds), text(298, 80, off ? 'off' : 'on', { size: 10.5, anchor: 'end', color: off ? INK.soft : INK.text }));
        else [[14, yc, hold(C)], [px, yd, holds]].forEach(([x, y, o]) => {
            parts.push(line(x, y, x, yd + 8, o), resistor(x, yd + 22, 0.56, o), line(x, yd + 36, x, yd + 44, o), circle(x, y, 2.6, { fill: o.color }));
            symbols().get('ground').ops.slice(1).forEach(op => parts.push(line(x + op[1] * 0.8, yd + 44 + op[2] * 0.8, x + op[3] * 0.8, yd + 44 + op[4] * 0.8, { color: INK.steel, width: 1.5, mark: 'pulldown' })));
        });
        if (up) parts.push(circle(px, yd, 2.6, { fill: holds.color }));
        const stub = key => at(tl.nodes.findIndex(x => x.key === key)) + 12;
        tl.nodes.forEach((node, i) => {
            const x = at(i), key = node.key, own = colorOf(tl, key), drives = D.by.includes(key), reads = step.readers.includes(key), sends = step.senders.includes(key), loses = step.kind === 'lost' && step.loser === key, clocks = C.by.includes(key);
            // The box says what the chip drives. When noise flips the bit, the wire shows the other level.
            const says = drives ? (up && !step.push ? 'pulls low' : `drives ${step.flipped ? 1 - D.level : D.level}`) : loses ? 'lost, reads 0' : sends ? 'lets go' : reads ? `reads ${D.level}` : 'listens';
            parts.push(line(x - 12, 100, x - 12, yc, { color: clocks ? own : INK.steel, width: clocks ? 2.4 : 1.4 }), line(x + 12, 100, x + 12, yd, { color: drives ? own : INK.steel, width: drives ? 2.4 : 1.4 }), circle(x - 12, yc, 2.6, { fill: clocks ? own : INK.steel }), circle(x + 12, yd, 2.6, { fill: drives ? own : INK.steel }));
            parts.push(rect(x - wide / 2, 24, wide, 76, { fill: INK.fill, color: own, r: 2, width: 1.4 }), text(x, 41, node.label, { size: 12, plain: true, bold: true }), text(x, 59, says, { size: 11, plain: true, color: drives ? own : loses ? INK.hot : INK.soft }), row(step.cells[key], x - 38, 72, 9.5, step.hot[key], INK.text));
            said.push(`${node.label} ${says}`);
        });
        const words = three ? 92 : 136;
        parts.push(text(words, yc - 6, `${clock} = ${C.level}`, { size: 11 }), text(words, yd - 6, `${data} = ${D.level}`, { size: 11, bold: true }));
        if (phase > 0 && phase < 1 && !['start', 'again', 'stop', 'rest', 'up', 'down', 'park', 'free'].includes(step.kind)) step.readers.filter(key => !D.by.includes(key)).forEach(key => {
            const from = D.by.length ? [[stub(D.by[0]), 100], [stub(D.by[0]), yd]] : [[px, up ? 90 : yd + 8], [px, yd]];
            parts.push(traveler([...from, [stub(key), yd], [stub(key), 100]], phase, step.flipped && phase < 0.5 ? 1 - D.level : D.level, style.color));
        });
        return svg(320, up ? 172 : 214, `${said.join('. ')}. ${clock} is ${C.level ? 'high' : 'low'}, ${data} is ${D.level ? 'high' : 'low'}${idle ? ', and nobody drives them' : ''}${up ? off ? ', the pull-up is off' : ', the pull-up is on' : ''}.`, parts);
    }

    /* JTAG: the 16 states, with the present one filled. The two ways out of it carry their TMS digits. */
    const ROWS = ['Select', 'Capture', 'Shift', 'Exit1', 'Pause', 'Exit2', 'Update'];
    const rowY = r => r ? 48 + 31 * r : 48;
    function stateBox(name) {
        if (name === 'Test-Logic-Reset') return [24, 12, 108];
        if (name === 'Run-Test/Idle') return [24, 48, 80];
        const [row, column] = name.split('-');
        return [column === 'DR' ? 122 : 226, rowY(ROWS.indexOf(row)), 68];
    }
    /* The arrow that leaves a state with TMS = 0 or 1, and the place of its digit. */
    function wayOut(name, tms) {
        if (name === 'Test-Logic-Reset') return tms ? { pts: [[24, 17], [16, 17], [16, 25], [24, 25]], at: [9, 24.5] } : { pts: [[50, 30], [50, 48]], at: [58, 42.5] };
        if (name === 'Run-Test/Idle') return tms ? { pts: [[104, 54], [122, 54]], at: [112, 50] } : { pts: [[24, 53], [16, 53], [16, 61], [24, 61]], at: [9, 60.5] };
        const [row, column] = name.split('-'), dr = column === 'DR', r = ROWS.indexOf(row), L = dr ? 122 : 226, R = L + 68, M = L + 34, y = rowY(r), side = dr ? 101 : 211, far = dr ? 209 : 313;
        const down = { pts: [[M, y + 18], [M, rowY(r + 1)]], at: [M + 8, y + 28] };
        if (row === 'Select') return !tms ? down : dr ? { pts: [[R, 57], [226, 57]], at: [208, 53] } : { pts: [[M, 48], [M, 21], [132, 21]], at: [M + 8, 40] };
        if (row === 'Capture') return !tms ? down : { pts: [[L, y + 9], [L - 7, y + 9], [L - 7, rowY(3) + 6], [L, rowY(3) + 6]], at: [side, rowY(2) + 13] };
        if (row === 'Exit1') return !tms ? down : { pts: [[L, y + 12], [L - 7, y + 12], [L - 7, rowY(6) + 5], [L, rowY(6) + 5]], at: [side, rowY(5)] };
        if (row === 'Exit2') return tms ? down : { pts: [[R, y + 9], [R + 12, y + 9], [R + 12, rowY(2) + 15], [R, rowY(2) + 15]], at: [far, rowY(3) + 28] };
        if (row === 'Update') return dr ? (tms ? { pts: [[L, 247], [109, 247], [109, 61], [122, 61]], at: [101, 251] } : { pts: [[M, 252], [M, 279], [34, 279], [34, 66]], at: [M + 8, 262] }) :
            tms ? { pts: [[M - 10, 252], [M - 10, 268], [109, 268], [109, 61], [122, 61]], at: [M - 18, 262] } : { pts: [[M + 10, 252], [M + 10, 279], [34, 279], [34, 66]], at: [M + 18, 262] };
        return tms ? down : { pts: [[R, y + 4], [R + 6, y + 4], [R + 6, y + 11], [R, y + 11]], at: [far, y + 11.5] };      // Shift and Pause can stay where they are
    }
    function tapMap(tl, step, phase) {
        // The page enlarges small letters. Rows that are taller than the plan of stateBox and wayOut keep each name in its box.
        const { svg, rect, poly, text, head, INK } = A(), parts = [], tall = 1.2, high = pts => pts.map(([x, y]) => [x, y * tall]);
        const arrow = (flat, color, width) => { const pts = high(flat), a = pts[pts.length - 2], z = pts[pts.length - 1]; return poly(pts, { color, width }) + head(z[0], z[1], z[0] - a[0], z[1] - a[1], color, 5.5); };
        Object.keys(TAP).forEach(s => [0, 1].forEach(v => parts.push(arrow(wayOut(s, v).pts, INK.faint, 1.3))));
        const here = phase < 1 ? step.from : step.to;
        [0, 1].forEach(v => { const w = wayOut(here, v); parts.push(arrow(w.pts, phase < 1 && v === step.tms ? INK.warn : INK.text, 1.8), text(w.at[0], (w.at[1] - 4) * tall + 4.4, String(v), { size: 11, bold: true, plain: true })); });
        Object.keys(TAP).forEach(s => { const [x, y, w] = stateBox(s), on = s === here; parts.push(rect(x, y * tall, w, 18 * tall, { fill: on ? INK.warn : INK.fill, color: on ? INK.warn : INK.steel, r: 2, width: on ? 2 : 1.1, mark: on ? 'state' : '' }), text(x + w / 2, (y + 9) * tall + 4.4, s, { size: 10.9, plain: true, color: on ? INK.bg : INK.text })); });
        const now = k => resolve(tl, k, step.t).level, tms = step.first ? '-' : now('TMS'), tdo = now('TDO');
        const said = [['TMS = ' + tms, 11], ['TDI = ' + (step.first ? '-' : now('TDI')), 11], [tdo === null ? 'TDO is off' : 'TDO = ' + tdo, 11]];
        let y = 113;
        said.forEach(([s, size]) => { parts.push(text(70, y, s, { size, color: INK.soft })); y += 20; });
        y += 12;
        step.instructions.forEach((ir, i) => { parts.push(text(70, y, step.instructions.length > 1 ? 'Chip ' + (i + 1) : 'Instruction', { size: 10, color: INK.soft }), text(70, y + 17, ir === '?' ? 'unknown' : ir, { size: 11 })); y += 43; });
        if (phase > 0 && phase < 1 && !step.first) parts.push(traveler(high(wayOut(step.from, step.tms).pts), phase, step.tms, INK.warn));
        return svg(320, 286 * tall, `The TAP is in the state ${here}. TMS = 0 leads to ${TAP[here][0]}, TMS = 1 leads to ${TAP[here][1]}.`, parts);
    }

    const canName = (tl, key) => tl.nodes.find(x => x.key === key).label;
    /* CAN: three nodes on the two wires of the bus, and the count of equal bits for the stuffing rule. */
    function canPair(tl, step, phase) {
        const { svg, rect, line, text, circle, INK } = A(), now = resolve(tl, 'bus', step.t), driven = now.state === 'driven', H = 98, L = 113, parts = [], said = [];
        const middle = i => 54 + 106 * i, color = driven ? colorOf(tl, now.by[0]) : INK.soft;
        [H, L].forEach(y => parts.push(line(6, y, 314, y, { color, width: driven ? 2.4 : 1.4 })));
        tl.nodes.forEach((node, i) => {
            const x = middle(i), own = colorOf(tl, node.key);
            if (node.absent) { parts.push(rect(x - 48, 6, 96, 64, { fill: 'none', color: INK.faint, r: 2, width: 1.4, dash: '5 5' }), text(x, 24, node.label, { size: 12, plain: true, color: INK.soft }), text(x, 49, 'not there', { size: 11, plain: true, color: INK.soft })); return; }
            const drives = now.by.includes(node.key), sends = drives ? 0 : step.senders.includes(node.key) ? 1 : null, says = sends !== null ? 'sends ' + sends : step.beaten === node.key ? 'lost, listens' : 'listens';
            const wrong = step.kind === 'lost' && step.loser === node.key || step.kind === 'noack', stub = { color: drives ? own : INK.steel, width: drives ? 2.4 : 1.4 };
            parts.push(rect(x - 48, 6, 96, 64, { fill: INK.fill, color: own, r: 2, width: 1.4 }), text(x, 24, node.label, { size: 12, plain: true, bold: true }));
            parts.push(text(x, 42, says, { size: 11, plain: true, color: drives ? own : INK.soft }), text(x, 59, `reads ${now.level}`, { size: 11, plain: true, bold: wrong, color: wrong ? INK.hot : INK.soft }));
            [[x - 10, H], [x + 10, L]].forEach(([sx, y]) => parts.push(line(sx, 70, sx, y, stub), circle(sx, y, 2.6, { fill: stub.color })));
            said.push(`${node.label} ${says} and reads ${now.level}`);
        });
        parts.push(text(107, 90, `CANH ${driven ? '3.5' : '2.5'} V`, { size: 10.5 }), text(107, 129, `CANL ${driven ? '1.5' : '2.5'} V`, { size: 10.5 }), text(213, 90, `bus = ${now.level}`, { size: 11, bold: true }), text(213, 129, driven ? 'dominant' : 'recessive', { size: 10.5 }));
        const run = step.run, cells = range(5).map(i => run && i < run.n ? String(run.v) : '');
        parts.push(text(6, 162, run ? 'equal bits in a row' : 'no stuff bits here', { size: 11, anchor: 'start', color: INK.soft }), row(cells, 140, 149, 24, run ? run.n - 1 : null, INK.text));
        if (run && run.stuff) parts.push(text(289, 162, 'stuff bit', { size: 11 }));
        if (phase > 0 && phase < 1 && step.senders.length) {
            const from = now.by.length ? now.by : step.senders.slice(0, 1), index = key => tl.nodes.findIndex(x => x.key === key), y = (H + L) / 2;
            tl.nodes.filter(x => !x.absent && !from.includes(x.key)).forEach(x => { const a = middle(index(from[0])), b = middle(index(x.key)); parts.push(traveler([[a, 70], [a, y], [b, y], [b, 70]], phase, now.level, color)); });
        }
        return svg(320, 172, `${said.join('. ')}. The bus is at ${now.level}, which is ${driven ? 'dominant' : 'recessive'}.`, parts);
    }

    /* USB: computer and keyboard, and between them the two levels as the ends of a beam that tips at every 0. Below stand
       the count of ones and the bits of the part that is on its way. In the whole exchange, three boxes show whose turn it is.
       Everything follows the time marker of the chart, so that the beam moves with the wires. */
    function usbPair(tl, step, before, phase) {
        const { svg, rect, line, text, circle, INK } = A(), parts = [], from = before && before.page === step.page ? before.t : tl.pages[step.page].t0, now = from + (step.t - from) * phase;
        const at = Math.max(0, Math.min(tl.bits.length - 1, Math.floor((now - 2) / 4 + 1e-6))), c = tl.bits[at], t = at * 4 + 2, [left, right] = tl.nodes, sender = tl.nodes.find(n => n.key === c.by), color = sender ? colorOf(tl, sender.key) : INK.soft;
        const said = [], levels = tl.wires.map(w => resolve(tl, w.key, t).level), ys = levels.map(v => v ? 140 : 188), seat = (y, words) => parts.push(text(6, y + 13, words, { size: 11, anchor: 'start', color: INK.soft }));
        parts.push(text(160, 106, sender ? `the ${sender.label.toLowerCase()} sends` : 'nobody sends', { size: 11.5, bold: true }));
        [[left, 4], [right, 224]].forEach(([node, x]) => {
            const says = !sender ? 'waits' : node === sender ? 'sends' : 'reads';
            parts.push(rect(x, 118, 92, 92, { fill: INK.fill, color: colorOf(tl, node.key), r: 2, width: 1.4 }), text(x + 46, 158, node.label, { size: 12, plain: true, bold: true }), text(x + 46, 178, says, { size: 11, plain: true, color: node === sender ? color : INK.soft }));
            said.push(`${node.label} ${says}`);
        });
        parts.push(line(108, 140, 212, 140, { color: INK.faint, width: 1, dash: '3 3' }), line(108, 188, 212, 188, { color: INK.faint, width: 1, dash: '3 3' }), text(160, 134, 'high', { size: 10.5, color: INK.soft }), text(160, 201, 'low', { size: 10.5, color: INK.soft }));
        parts.push(line(126, ys[0], 194, ys[1], { color, width: 2.4 }), ...tl.wires.map((w, i) => circle(126 + 68 * i, ys[i], 5.5, { fill: INK.bg, color, width: 2, mark: 'level ' + w.key })), ...tl.wires.map((w, i) => text(126 + 68 * i, 209, w.key, { size: 11.5, bold: true })));
        if (step.whole) {
            const total = step.packets.reduce((a, b) => a + b, 0), names = step.request ? ['address', 'request', 'receipt'] : ['question', 'answer', 'receipt'];
            let x = 88;
            seat(11, 'message');
            seat(30, 'bit times');
            step.packets.forEach((n, i) => {
                const w = n / total * 222, on = c.packet === i, own = i === 1 ? INK.violet : INK.wire;
                parts.push(i === 2 ? text(x + w, 24, names[i], { size: 11, anchor: 'end', color: on ? own : INK.soft, bold: on }) : text(x + w / 2, 24, names[i], { size: 11, color: on ? own : INK.soft, bold: on }), rect(x, 30, w, 18, { color: on ? INK.warn : INK.faint, width: on ? 2 : 1, r: 0 }), text(x + w / 2, 43, String(n), { size: 11, plain: true, color: on ? INK.text : INK.soft }));
                x += w + 3;
            });
        } else {
            parts.push(text(88, 18, c.stuff ? 'a swap, but this 0 is extra' : c.v === undefined ? (c.state === 'SE0' ? 'both low, so the message ends' : 'no bit') : c.v ? 'no swap, so the bit is 1' : 'a swap, so the bit is 0', { size: 11.5, anchor: 'start', bold: true }));
            seat(5, 'this bit');
            seat(30, 'ones in a row');
            const run = c.v === undefined ? 0 : c.run;
            parts.push(row(range(6).map(i => i < run ? '1' : ''), 88, 30, 18, run ? run - 1 : null, INK.text));
            if (run === 6) parts.push(text(204, 43, 'now a 0 is added', { size: 11, anchor: 'start' }));
        }
        // The bits of this part so far, the first one on the left. In a byte, each box says what a 1 is worth there.
        // In the view of the whole exchange, a step ends at the end mark. The boxes then keep the bits before it.
        let end = at;
        if (step.whole) while (tl.bits[end].part === 'end') end--;
        const d = tl.bits[end], size = { address: 7, endpoint: 4, check5: 5, check16: 16 }[d.part] || 8, w = Math.min(27.5, 222 / size), got = [];
        for (let i = end; i >= 0 && d.v !== undefined && tl.bits[i].part === d.part && tl.bits[i].packet === d.packet; i--) if (!tl.bits[i].stuff) got.unshift(String(tl.bits[i].v));
        seat(72, !got.length ? 'no bits' : d.byte ? ORDINAL[d.byte - 1] + ' byte' : d.part.startsWith('check') ? 'check bits' : /^(address|endpoint)$/.test(d.part) ? d.part : d.part === 'start' ? 'start pattern' : 'name');
        parts.push(row(range(size).map(i => i < got.length ? got[i] : ''), 88, 72, w, got.length && !d.stuff && d === c ? got.length - 1 : null, INK.text));
        if (d.byte) range(8).forEach(i => parts.push(text(88 + (i + 0.5) * w, 67, String(2 ** i), { size: 10, color: INK.soft })));
        return svg(320, 218, `${said.join('. ')}. ${tl.wires.map((q, i) => `${q.key} is ${levels[i] ? 'high' : 'low'}`).join(', ')}.${c.v === undefined ? '' : c.stuff ? ' An extra 0.' : ` The bit is ${c.v}.`}`, parts);
    }

    const X0 = 46, WIDTH = 270;
    /* One trace. Later parts are fainter than the part that has already happened. */
    function trace(tl, key, page, y, now, plain) {
        const { line, INK } = A(), X = t => X0 + (t - page.t0) * WIDTH / (page.t1 - page.t0), to = Math.min(page.end || page.t1, tl.ticks), Y = l => l === null ? y + 11 : l ? y : y + 22;
        const wire = (end, strength) => {
            let s = '', last = null;
            if (end > page.t0) runs(tl, key, page.t0, end).forEach(r => {
                const level = plain && r.level === null ? 0 : r.level, o = plain ? { color: INK.wire, width: 1.8 } : Object.assign(look(tl, r), strength < 1 ? { opacity: strength } : {});
                if (last !== null && last !== level) s += line(X(r.t0), Y(last), X(r.t0), Y(level), o);
                s += line(X(r.t0), Y(level), X(r.t1), Y(level), o);
                last = level;
            });
            return s;
        };
        // The faint wire never changes. The bright one on top of it grows with the time marker, so it has data-moving, like the marker.
        return plain ? wire(to, 1) : wire(to, 0.6) + '<g data-moving="">' + wire(Math.min(Math.max(now, page.t0), to), 1) + '</g>';
    }

    /* The wires over time, one page. */
    function chart(tl, step, before, phase) {
        const { svg, line, rect, text, circle, head, poly, INK } = A(), page = tl.pages[step.page], X = t => X0 + (t - page.t0) * WIDTH / (page.t1 - page.t0), inside = (a, b) => a >= page.t0 && b <= page.t1;
        const from = before && before.page === step.page ? before.t : page.t0, now = from + (step.t - from) * phase, parts = [], gaps = [], data = tl.protocol === 'uart' ? [] : tl.wires.map(w => w.key).filter(k => tl.cells.some(c => c.wire === k && !c.quiet));
        let y = 34;
        const top = 24;
        parts.push(text(X0, 13, page.label, { size: 12, anchor: 'start', bold: true }));
        const body = tl.wires.map(w => {
            const here = y, s = [...tl.cells.filter(c => c.stuff && c.wire === w.key && inside(c.t0, c.t1)).map(c => rect(X(c.t0), here - 4, X(c.t1) - X(c.t0), 30, { fill: INK.fill, color: INK.steel, width: 1.2, r: 2, mark: 'stuff' })), trace(tl, w.key, page, here, now)];
            s.push(text(X0 - 6, here + 15, w.key, { size: w.key.length > 4 ? 10 : 11.5, anchor: 'end' }));
            tl.cells.filter(c => c.wire === w.key && inside(c.t0, c.t1)).forEach(c => {
                const r = resolve(tl, w.key, (c.t0 + c.t1) / 2), x = X((c.t0 + c.t1) / 2);
                const near = Math.abs(x - X(now)) < 2 + 3.5 * letterOf(tl, r).length;                          // the time marker leaves room for a digit or a letter
                if (!c.quiet && c.text !== '' && (c.t0 + c.t1) / 2 <= now + 1) { s.push(text(x, here + 15, c.text, { size: 11.5 })); if (near) gaps.push([here + 3, here + 18]); }
                if (tl.protocol === 'can' && r.by.length > 1) return;
                if (data.includes(w.key) && !c.quiet && near) gaps.push([here + 27, here + 40]);
                if (data.includes(w.key) && !c.quiet) s.push(text(x, here + 37, letterOf(tl, r), { size: 10, color: r.state === 'released' ? INK.soft : look(tl, r).color }));
            });
            if (tl.protocol === 'can' && !w.inner) runs(tl, w.key, page.t0, Math.min(page.t1, tl.ticks)).filter(r => r.by.length > 1).forEach(r => {
                const x = X((r.t0 + r.t1) / 2);                                  // two letters are as wide as a bit, so a row of bits gets them once
                if (Math.abs(x - X(now)) < 9) gaps.push([here + 27, here + 40]);
                s.push(text(x, here + 37, letterOf(tl, r), { color: look(tl, r).color, size: 10 }));
            });
            tl.samples.filter(m => m.wire === w.key && m.t >= page.t0 && m.t < page.t1).forEach(m => {
                const r = resolve(tl, w.key, m.t), ly = r.level === null ? here + 11 : r.level ? here : here + 22;
                s.push(circle(X(m.t), ly, 2.7, { fill: INK.bg, color: INK.warn, width: 1.6, mark: 'sample' }));
            });
            y += data.includes(w.key) ? 48 : 36;
            return s.join('');
        });
        const stagger = tl.names.some(q => q.low), end = y - 5;                  // the marker ends above the names
        const feet = tl.names.filter(q => (q.page === undefined || q.page === step.page) && inside(q.t0, q.t1)).map(q => text(X((q.t0 + q.t1) / 2), y + 8 + (q.low ? 12 : 0) + (tl.deep ? 4 : 0) + (q.low && tl.deep || 0), q.text, { size: 10, color: INK.soft }));
        if (tl.names.length) { parts.push(text(X0 - 6, y + 8, tl.protocol === 'spi' ? 'bit' : tl.protocol === 'uart' ? 'sender' : '', { size: 10, anchor: 'end', color: INK.soft })); y += stagger ? 30 : 18; if (tl.deep) y += tl.deep + 4; }
        // I3C: a bar under the bits, filled in push-pull and dashed in open drain.
        if (tl.modes) {
            tl.modes.filter(m => m.t1 > page.t0 && m.t0 < page.t1).forEach(m => {
                const a = X(Math.max(m.t0, page.t0)) + 1, b = X(Math.min(m.t1, page.t1)) - 1;
                parts.push(rect(a, y, b - a, 14, { fill: m.push ? INK.fill : 'none', color: m.push ? INK.wire : INK.steel, width: 1.2, r: 0, dash: m.push ? '' : '3 3', mark: 'mode' }), b - a > 62 ? text((a + b) / 2, y + 10.5, m.push ? 'push-pull' : 'open drain', { size: 10, plain: true }) : '');
            });
            y += 18;
        }
        if (tl.marks.length) {
            parts.push(text(X0 - 6, y + 12, tl.protocol === 'usb' ? 'bit' : 'receiver', { size: 10, anchor: 'end', color: INK.warn }));
            // The marks show where the receiver will read. A digit appears when it has been read, and a bracket when the byte is complete.
            tl.marks.filter(m => m.t >= page.t0 && m.t < page.t1).forEach(m => parts.push(m.stuff ? rect(X(m.t - 2), y + 3, X(m.t + 2) - X(m.t - 2), 15, { fill: INK.fill, color: INK.steel, width: 1.2, r: 2, mark: 'stuff' }) : '', line(X(m.t), y - 5, X(m.t), y, { color: INK.warn, width: 1.6 }), m.t <= now + 1e-6 ? text(X(m.t), y + 14, m.text, { size: 10.5, color: INK.warn }) : ''));
            tl.frames.filter(f => !f.steady && inside(f.t0, f.t1) && f.t1 <= now + 1e-6).forEach(f => parts.push(poly([[X(f.t0) - 4, y + 19], [X(f.t0) - 4, y + 24], [X(f.t1) + 4, y + 24], [X(f.t1) + 4, y + 19]], { color: INK.warn, width: 1.3 }), text((X(f.t0) + X(f.t1)) / 2, y + 37, f.text, { size: 10.5, color: INK.warn })));
            // USB: the names of the parts stand there from the beginning. A part that goes on outside the window has no end there.
            tl.frames.filter(f => f.steady && f.page === step.page).forEach(f => {
                const a = X(f.t0) + (f.open[0] ? 0 : 2), b = X(f.t1) - (f.open[1] ? 0 : 2);
                parts.push(poly([...(f.open[0] ? [] : [[a, y + 20]]), [a, y + 25], [b, y + 25], ...(f.open[1] ? [] : [[b, y + 20]])], { color: INK.steel, width: 1.3 }), f.text ? text((a + b) / 2, y + 38, f.text, { size: 10.5, color: INK.soft }) : '');
            });
            y += 42;
        }
        const level = tl.wires.map(w => { const r = resolve(tl, w.key, step.t); return `${w.key} is ${r.state === 'floating' ? 'not driven' : r.level ? 'high' : 'low'}`; }).join(', ');
        let at = top;
        const marker = [...gaps, [end, end]].map(([a, b]) => { const s = a - at > 4 ? rect(X(now) - 0.9, at, 1.8, a - at, { fill: INK.warn, r: 0, opacity: 0.6, mark: 'cursor' }) : ''; at = b; return s; }).join('');
        // With data-moving, the digits and names stay where they are while the marker passes. The gaps above keep them readable where it stops.
        return svg(320, y + 4, `${page.label}. ${level}.`, '<g data-moving="">' + marker + head(X(now), top + 1, 0, 1, INK.warn, 7) + '</g>', parts, body, feet);
    }

    /* Everything the page shows at step i. phase runs from 0 to 1 while a bit is moving. */
    function frame(tl, i, phase = 1) {
        const step = tl.steps[i];
        return {
            left: tl.protocol === 'i3c' || tl.protocol === 'spmi' ? bench(tl, step, phase) : tl.protocol === 'usb' ? usbPair(tl, step, tl.steps[i - 1], phase) : tl.protocol === 'can' ? canPair(tl, step, phase) : tl.protocol === 'jtag' ? tapMap(tl, step, phase) : tl.protocol === 'spi' ? ring(tl, step, phase, tl.lsb) : link(tl, step, phase), right: chart(tl, step, tl.steps[i - 1], phase),
            sentence: sentence(tl, i), field: step.field, page: step.page
        };
    }

    const build = (protocol, inputs) => { const tl = BusModels[protocol](inputs); tl.lsb = !!inputs.lsb; return tl; };
    /* The same message as a logic analyzer shows it: one color, no names, no numbers but the time.
       o.tick is the length of one tick, o.unit its unit, o.every the distance of the time marks.
       The pages of the player overlap. A recording is cut at the end of each byte instead, and all parts have one time scale. */
    const LEAD = { can: 0, uart: 100, spi: 4, i2c: 4, shiftin: 0 };
    /* A wire that nobody drives keeps its last level in a recording. These two protocols let go of a wire in the middle of a message. */
    Object.assign(LEAD, { swd: 8, jtag: 8 });
    Object.assign(LEAD, { i3c: 4, spmi: 12 });
    const KEEPS = { swd: 'SWDIO', jtag: 'TDO' };
    function settle(tl) {
        const key = KEEPS[tl.protocol];
        if (!key) return;
        let last = 0;
        runs(tl, key, 0, tl.ticks).forEach(r => { if (r.level === null) tl.drive[key].push({ by: 'ctl', level: last, t0: r.t0, t1: r.t1 }); else last = r.level; });
    }
    function capture(protocol, inputs, o) {
        const { svg, line, text, INK } = A(), tl = build(protocol, inputs), cut = tl.cuts || tl.pages.map((p, i) => p.cut !== undefined ? p.cut : p.t0 + (i ? LEAD[protocol] : 0));
        settle(tl);
        const end = tl.pages.map((p, i) => i + 1 < cut.length ? cut[i + 1] : Math.min(p.t1, tl.ticks)), width = Math.max(...end.map((e, i) => e - cut[i]));
        return cut.map((t0, i) => {
            const page = { t0, t1: t0 + width, end: end[i] }, X = t => X0 + (t - page.t0) * WIDTH / (page.t1 - page.t0), parts = [];
            let y = 12;
            tl.wires.forEach(w => { if (w.inner) return; parts.push(trace(tl, w.key, page, y, tl.ticks, true), text(X0 - 6, y + 15, (o.names || {})[w.key] || w.key, { size: w.key.length > 4 ? 10 : 11.5, anchor: 'end' })); y += 36; });
            parts.push(line(X0, y, X(page.end), y, { color: INK.faint, width: 1 }));
            if (o.minor) for (let v = Math.ceil(page.t0 * o.tick / o.minor - 1e-9) * o.minor; v <= page.end * o.tick + 1e-9; v += o.minor) parts.push(line(X(v / o.tick), y, X(v / o.tick), y + 3, { color: INK.soft, width: 1 }));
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
    const parseIdentifier = s => { const v = String(s).trim(), n = /^(0x)?[0-9a-f]{1,3}$/i.test(v) ? parseInt(v.replace(/^0x/i, ''), 16) : NaN; return n <= 0x7EF ? n : null; };
    const CONTROLS = {
        can: {
            id: { label: 'Identifier of node A (hexadecimal)', type: 'identifier', other: 'rival', owner: 'Node B' },
            byte: { label: 'Data byte of node A (hexadecimal)', type: 'byte' },
            second: { label: 'Node B starts at the same time', type: 'check' },
            rival: { label: 'Identifier of node B (hexadecimal)', type: 'identifier', other: 'id', owner: 'Node A' },
            alone: { label: 'No other node on the bus', type: 'check' }
        },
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
    Object.assign(CONTROLS, {
        swd: {
            register: { label: 'Register', type: 'choice', options: [['DPIDR', 'DPIDR, the ID code'], ['CTRL/STAT', 'CTRL/STAT, power and errors'], ['RDBUFF', 'RDBUFF, the last result'], ['SELECT', 'SELECT, a write']] },
            answer: { label: 'Answer of the target', type: 'choice', options: [['OK', 'OK'], ['WAIT', 'WAIT'], ['FAULT', 'FAULT']] },
            flip: { label: 'Data bit 9 flips on the way', type: 'check' },
            present: { label: 'The target is connected', type: 'check' }
        },
        jtag: {
            goal: { label: 'Walk to this state', type: 'choice', options: Object.keys(TAP).slice(1).map(s => [s, s]) },
            chips: { label: 'Chips in the chain', type: 'choice', number: true, options: [[1, '1'], [2, '2, and chip 2 is bypassed']] }
        }
    });
    const HIDDEN = {
        swd: v => [...(alwaysOk(v.register) || v.present === false ? ['answer'] : []), ...(!REGISTERS[v.register].read || v.present === false || !alwaysOk(v.register) && v.answer !== 'OK' ? ['flip'] : [])],
        jtag: v => v.kind === 'walk' ? ['chips'] : v.kind === 'instruction' ? ['goal'] : ['goal', 'chips']
    };
    Object.assign(CONTROLS, {
        i3c: {
            data: { label: 'Byte to write (hexadecimal)', type: 'byte' },
            flip: { label: 'Data bit 3 flips on the way', type: 'check' },
            count: { label: 'Bytes that the target sends', type: 'choice', number: true, options: [[1, '1'], [2, '2'], [3, '3']] },
            known: { label: 'The target has the address 0x09', type: 'check' },
            other: { label: 'First ID byte of target B', type: 'choice', number: true, options: [0x10, 0x13, 0x15, 0x92].map(v => [v, hex(v)]) },
            give: { label: 'Address that the controller gives out', type: 'range', min: 8, max: 61, step: 1, show: hex }
        },
        spmi: {
            sid: { label: 'Address that the processor calls', type: 'range', min: 0, max: 14, step: 1, show: nibble },
            place: { label: 'Register number (hexadecimal)', type: 'byte' },
            data: { label: 'Data byte (hexadecimal)', type: 'byte' },
            flip: { label: 'Data bit 3 flips on the way', type: 'check' }
        }
    });
    Object.assign(HIDDEN, {
        i3c: v => v.kind === 'daa' ? ['data', 'flip', 'count', 'known'] : ['other', 'give', ...(v.kind === 'read' ? ['data', 'flip'] : ['count']), ...(v.known === false ? ['data', 'flip', 'count'] : [])],
        spmi: v => v.sid === POWER_CHIP ? [] : ['flip']
    });
    Object.assign(CONTROLS, {
        usb: {
            shift: { label: 'Left Shift is pressed', type: 'check' },
            key: { label: 'Other key', type: 'choice', options: [['', 'none'], ...Object.keys(USB_KEYS).map(k => [k, `${k}, code ${bare(USB_KEYS[k])}`])] }
        }
    });
    /* Settings without a meaning for the message on screen are not shown. */
    const unused = (protocol, v) => protocol === 'can' ? (v.second ? ['alone'] : v.alone ? ['second', 'rival'] : ['rival']) : HIDDEN[protocol] ? HIDDEN[protocol](v) : protocol === 'spi' ? (v.names ? ['back0', 'lsb'] : []) : protocol !== 'i2c' ? [] :
        v.kind === 'arbitrate' ? ['address', 'tempC', 'present', 'stretch'] : v.chip === 'Target' ? ['present'] : ['stretch'];
    const PRESETS = {
        can: {
            'One frame': { id: 0x123 },
            'Many stuff bits': { id: 0x07C, byte: 0x00 },
            'Two nodes start together': { second: true },
            'No other node on the bus': { alone: true }
        },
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
            'Two controllers start together': { address: 0x48, rival: 0x49, kind: 'arbitrate' },
            'Read the EDID': { address: 0x50, sensor: 0x50, kind: 'regread', bytes: [0x00, 0xFF], host: 'Source', chip: 'Display', place: 'byte', rail: '5 V', legend: 'hdmi', result: 'The display answers 0x00 and 0xFF, the first two bytes of its list.' },
            'No display answers': { address: 0x50, sensor: 0x50, kind: 'regread', present: false, host: 'Source', chip: 'Display', place: 'byte', rail: '5 V', legend: 'hdmi' }
        },
        shiftin: {}
    };
    const DEFAULTS = {
        can: { id: 0x123, byte: 0xA5, second: false, rival: 0x127, alone: false },
        uart: { byte: 0x4B, parity: 'none', error: 0, follow: false, double: false }, spi: { out: [0x9F], back: [0xEF], mode: 0, lsb: false },
        shiftin: { pressed: ['A', 'Right'] }, i2c: { address: 0x48, kind: 'regread', pointer: 0, tempC: 25, present: true, stretch: 0 }
    };
    const LEGEND = {
        can: [['ctl', 'A: node A sends a 0'], ['two', 'B: node B sends a 0'], ['tgt', 'C: node C sends a 0'], ['free', 'R: recessive, nobody sends a 0'], ['stuff', 'a stuff bit'], ['read', 'every node reads here']],
        uart: [['ctl', 'the sender drives the wire'], ['read', 'the receiver reads here']],
        spi: [['ctl', 'C: the controller drives'], ['tgt', 'T: the target drives'], ['none', 'nobody drives, drawn at half height'], ['read', 'a chip reads here']],
        shiftin: [['ctl', 'C: the console drives'], ['tgt', 'G: the gamepad drives'], ['read', 'the console reads here']],
        i2c: [['ctl', 'C: the controller pulls low'], ['tgt', 'T: the target pulls low'], ['free', 'R: nobody pulls, the resistor holds the wire high'], ['read', 'a chip reads here']],
        hdmi: [['ctl', 'S: the source pulls low'], ['tgt', 'D: the display pulls low'], ['free', 'R: nobody pulls, the resistor holds the wire high'], ['read', 'the other side reads here']],
        arbitrate: [['ctl', 'A: controller A pulls low'], ['two', 'B: controller B pulls low'], ['tgt', 'T: the target pulls low'], ['free', 'R: the resistor holds the wire high'], ['read', 'a chip reads here']]
    };
    Object.assign(PRESETS, {
        swd: {
            'Read the ID code': { register: 'DPIDR' },
            'A busy target': { register: 'RDBUFF', answer: 'WAIT' },
            'A flipped bit': { register: 'DPIDR', flip: true },
            'No target': { register: 'DPIDR', present: false },
            'Write a register': { register: 'SELECT' }
        },
        jtag: {
            'Read the ID after a reset': { kind: 'reset' },
            'Load an instruction first': { kind: 'instruction', chips: 1 },
            'Two chips in a chain': { kind: 'instruction', chips: 2 },
            'Walk to a state': { kind: 'walk', goal: 'Shift-DR' }
        }
    });
    Object.assign(DEFAULTS, { swd: { register: 'DPIDR', answer: 'OK', flip: false, present: true }, jtag: { kind: 'reset', goal: 'Shift-DR', chips: 1 } });
    Object.assign(LEGEND, {
        swd: [['ctl', 'P: the probe drives'], ['tgt', 'T: the target drives'], ['none', 'nobody drives, drawn at half height'], ['read', 'the other side reads here']],
        jtag: [['ctl', 'P: the probe drives'], ['tgt', 'T: the target drives'], ['none', 'TDO is off, drawn at half height'], ['read', 'a chip or the probe reads here']]
    });
    Object.assign(PRESETS, {
        i3c: {
            'Write one byte': { kind: 'write' },
            'Read two bytes': { kind: 'read' },
            'Give out an address': { kind: 'daa' },
            'A flipped bit': { kind: 'write', flip: true },
            'A target without its address': { kind: 'write', known: false }
        },
        spmi: {
            'Write one register': {},
            'Two bytes at once': { two: true },
            'A flipped bit': { flip: true },
            'No chip at this address': { sid: 0x5 }
        }
    });
    Object.assign(DEFAULTS, { i3c: { kind: 'write', data: 0x0F, flip: false, count: 2, known: true, other: 0x15, give: 0x09 }, spmi: { sid: POWER_CHIP, place: 0x41, data: 0x34, two: false, flip: false } });
    Object.assign(PRESETS, {
        usb: {
            'Left Shift and E': { shift: true, key: 'E' },
            'The F6 key': { shift: false, key: 'F6' },
            'Question, answer, receipt': { shift: true, key: 'E', whole: true, legend: 'exchange' },
            'Read 8 bytes': { request: [0x80, 6, 0, 1, 0, 0, 8, 0], legend: 'request' },
            'Give address 5': { request: [0, 5, 5, 0, 0, 0, 0, 0], legend: 'request' },
            'Choose configuration 1': { request: [0, 9, 1, 0, 0, 0, 0, 0], address: 5, legend: 'request' }
        }
    });
    Object.assign(DEFAULTS, { usb: { shift: false, key: 'E', whole: false } });
    HIDDEN.usb = v => v.request ? ['shift', 'key'] : [];
    Object.assign(LEGEND, {
        usb: [['tgt', 'the keyboard sends'], ['free', 'nobody sends, resistors hold the levels'], ['mark', 'the computer reads a bit'], ['stuff', 'an extra 0']],
        request: [['ctl', 'the computer sends'], ['tgt', 'the keyboard sends'], ['free', 'nobody sends, resistors hold the levels'], ['mark', 'the other side reads a bit']],
        exchange: [['ctl', 'the computer sends'], ['tgt', 'the keyboard sends'], ['free', 'nobody sends, resistors hold the levels'], ['mark', 'the other side reads a bit'], ['stuff', 'an extra 0']]
    });
    const TWO_MODES = [['push', 'push-pull: one chip drives 0 and 1'], ['open', 'open drain: a chip can only pull low'], ['read', 'a chip reads here']];
    Object.assign(LEGEND, {
        i3c: [['ctl', 'C: the controller'], ['tgt', 'T: the target'], ['free', 'R: nobody drives, the resistor holds the wire high'], ...TWO_MODES],
        daa: [['ctl', 'C: the controller'], ['tgt', 'A: target A'], ['two', 'B: target B'], ['tgt', 'AB: both targets pull low'], ['free', 'R: nobody drives, the resistor holds the wire high'], ...TWO_MODES],
        spmi: [['ctl', 'C: the processor, as controller'], ['tgt', 'T: the power chip, as target'], ['free', 'R: nobody drives, the resistor holds the wire low'], ['read', 'SDATA is steady and can be read']]
    });
    /* Title and caption of the left picture. */
    const TITLES = { swd: ['Who drives the wires', 'The boxes show up to eight bits in the order of the wire. The yellow box is the bit being read.'], jtag: ['The 16 states of the TAP', 'The current state is yellow. The digits 0 and 1 are the levels of TMS, and each arrow shows where that level leads at the next clock. The gray text shows TMS, TDI and TDO at the clock that led to this state.'] };
    Object.assign(TITLES, {
        i3c: ['Who drives SDA', 'The controller always drives SCL. The resistor on SDA is on in open drain and off in push-pull.'],
        spmi: ['Who drives SDATA', 'Here the processor drives SCLK only while a message runs. Each wire has a resistor to ground, which holds it low when no chip drives it.']
    });
    Object.assign(TITLES, { usb: ['What the two wires do', 'The lower row of boxes fills with the bits of one part, the first bit on the left. In a byte, the number above a box is what a 1 is worth there. The circles show the levels of D+ and D−. At every 0, the beam between them tips the other way.'] });
    const OVER = { usb: 'Each picture begins one bit early, so that you see the first swap. The brackets show the parts of the message.', i3c: 'The bar below the bits shows the mode of SDA. All bits are drawn equally wide.' };
    const MOMENT = [['now', 'the step you are looking at'], ['later', 'pale: still to come']];
    function legend(key) {
        const { svg, line, circle, head, INK } = A(), c = { ctl: INK.wire, tgt: INK.violet, two: INK.ok, free: INK.soft, none: INK.steel, later: key === 'usb' ? INK.violet : INK.wire };
        return LEGEND[key].concat(MOMENT).map(([k, words]) => `<span class="bp-key">${svg(26, 12, 'Line style: ' + words, k === 'push' || k === 'open' ? A().rect(3, 1.5, 20, 9, { fill: k === 'push' ? INK.fill : 'none', color: k === 'push' ? INK.wire : INK.steel, width: 1.2, r: 0, dash: k === 'push' ? '' : '3 3' }) : k === 'stuff' ? A().rect(7, 0.8, 12, 10.4, { fill: INK.fill, color: INK.steel, width: 1.2, r: 2 }) : k === 'mark' ? line(13, 3, 13, 9, { color: INK.warn, width: 1.8 }) : k === 'read' ? circle(13, 6, 3.4, { fill: INK.bg, color: INK.warn, width: 1.8 }) : k === 'now' ? line(13, 0, 13, 12, { color: INK.warn, width: 2, opacity: 0.8 }) + head(13, 7, 0, 1, INK.warn, 7) : line(2, 6, 24, 6, { color: c[k], width: k === 'free' || k === 'none' ? 1.6 : 2.8, opacity: k === 'later' ? 0.5 : 1 }))}${words}</span>`).join('');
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
        const over = OVER[protocol] ? picture('The wires over time', OVER[protocol]) : protocol === 'can' ? picture('The bus and what each node sends', 'The line of a node that only listens stays high. Two letters, such as AB, mean that two nodes send the 0.') : picture(protocol === 'uart' ? 'The wire over time' : 'The wires over time', protocol === 'swd' || protocol === 'jtag' ? 'The numbers in the bottom rows count the bits. They are not levels. A name such as hex 7 is the digit that four bits make.' : undefined), chipsNow = protocol === 'can' ? picture('Who drives the bus', 'CANH and CANL are the two wires. The five boxes count equal bits in a row. After five of them, the sender adds an extra bit, the stuff bit.') : TITLES[protocol] ? picture(...TITLES[protocol]) : protocol === 'spi' ? picture('The two shift registers', 'Blue bits started in the controller, violet bits in the target. In clock mode 0, which the player starts with, the bits move by one cell when SCK rises, and the wires change when SCK falls. A dash stands for a bit that no chip drove, and a question mark for a bit that nobody can trust.') : picture(protocol === 'i2c' ? 'Who drives the wires' : 'Inside the two chips');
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
                if (c.type === 'identifier') {
                    b.type = 'text'; b.setAttribute('maxlength', '5'); b.setAttribute('autocomplete', 'off'); b.setAttribute('spellcheck', 'false');
                    b.addEventListener('change', () => {
                        const v = parseIdentifier(b.value), taken = v !== null && v === inputs[c.other];
                        out.textContent = v === null ? 'Type up to three digits from 0 to F. CAN 2.0 allows identifiers up to 7EF.' : taken ? `${c.owner} uses this identifier in the player. Choose another one.` : '';
                        if (v !== null && !taken) change({ [name]: v });
                    });
                    fields[name] = v => { b.value = hexId(v); out.textContent = ''; };
                }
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
        // On a phone, the sentence and the buttons stand between the two pictures. After a tap on Next, one of the pictures is in view with them.
        [over, chipsNow].forEach(p => p.box.setAttribute('data-answer', ''));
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
        const slower = () => Math.max(1, (tl.steps[at].count || 1) * 0.38);      // about 170 ms for each bit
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
                const long = Math.min(450, 600 / Number(speed.value)) * slower(), begin = root.performance.now();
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
                if (at === tl.steps.length - 1) stop(); else timer = root.setTimeout(beat, (550 + 450 * slower()) / Number(speed.value));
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
            chips = tl.fields.map((f, k) => button('bp-chip', f.label, () => {
                stop(); go(tl.steps.findIndex(s => s.field === k));
                // On a phone the explanation can lie below the screen.
                if (typeof Router !== 'undefined') Router.showAnswer(say, say);
            }));
            chips.forEach((c, k) => { if (!tl.steps.some(s => s.field === k)) c.disabled = true; });
            strip.innerHTML = ''; if (strip.replaceChildren) strip.replaceChildren(); add(strip, make('span', 'bp-label', 'Jump to'), ...chips);
            scrub.setAttribute('max', String(tl.steps.length - 1));
            room.textContent = tl.steps.map((_, k) => frame(tl, k, 1).sentence).reduce((a, b) => b.length > a.length ? b : a, '') + ' and so on';
            keys.innerHTML = legend(inputs.kind === 'daa' ? 'daa' : inputs.kind === 'arbitrate' ? 'arbitrate' : inputs.legend || protocol);
            const name = by => by.includes(' ') ? by : by === 'both' ? 'both' : by === 'nobody' ? 'nobody' : tl.nodes.find(x => x.key === by).label;
            table.innerHTML = '<table><thead><tr><th>Part</th><th>Bits in the order sent' + (protocol === 'can' ? ', stuff bits in brackets' : protocol === 'usb' ? ', extra zeros in brackets' : '') + '</th><th>' + (protocol === 'usb' ? 'Who sends' : 'Who drives it') + '</th></tr></thead><tbody>' + tl.fields.map(f => `<tr><td>${f.label}</td><td>${f.bits || 'no data'}</td><td>${name(f.by)}</td></tr>`).join('') + '</tbody></table>';
            go(i === Infinity ? tl.steps.length - 1 : i);
        }
        renew(0);
        /* A button in the text of the lesson: data-player names the player, data-preset its preset, data-step the step to begin with, counted from 1, data-settings opens the settings. */
        const wayBack = button('bp-button bp-back', 'Return to the text', () => { const to = wayBack.from; wayBack.remove(); to.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); to.focus({ preventScroll: true }); });
        document.querySelectorAll('[data-player="' + id + '"]').forEach(b => b.addEventListener('click', () => {
            wayBack.from = b;
            bar.appendChild(wayBack);
            if (b.dataset.preset) choose(b.dataset.preset);
            if (b.dataset.step) go(Number(b.dataset.step) - 1);
            const open = b.dataset.settings !== undefined;
            if (open) settings.open = true;
            // On a phone, the pictures of USB stand one below the other. Without the legend, the counts in the second one are on the screen too.
            const low = protocol === 'usb' && chipsNow.figure.offsetTop > over.figure.offsetTop;
            if (low) pictures.style.scrollMarginTop = '12px';
            (open ? settings : low ? pictures : pictures.previousElementSibling || pictures).scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
            (open ? settings.querySelector('summary') : next).focus({ preventScroll: true });
        }));
        if (typeof root.IntersectionObserver === 'function') new root.IntersectionObserver(e => { visible = e[0].intersectionRatio > 0.25 || e[0].intersectionRect.height > 260; if (!visible) stop(); }, { threshold: [0, 0.25, 0.5] }).observe(panel);
        return { set: change, go, state: () => ({ step: at, steps: tl.steps.length, inputs, timeline: tl, playing: timer !== null }) };
    }

    const BusPlayer = { parseIdentifier, mount, frame, build, capture, sentence, PRESETS, DEFAULTS, CONTROLS, unused, parseByte };
    if (typeof module !== 'undefined' && module.exports) module.exports = { BusModels, BusPlayer };
    root.BusModels = BusModels;
    root.BusPlayer = BusPlayer;
})(typeof window !== 'undefined' ? window : globalThis);
