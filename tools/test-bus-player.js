'use strict';
// The bus player (assets/bus-player.js), which animates UART, SPI, I2C and a game controller bit by bit.
// 1. Every message is read back from its wire levels by the separate decoders in tools/bus-decoders.js.
// 2. Drivers: an open-drain wire is never driven high, no two chips fight, the right chip gives the ACK.
// 3. Every read is at least one tick away from a change of the wire. A UART receiver with a wrong clock and a
//    controller in the wrong SPI mode are the two exceptions, because they show what goes wrong.
// 4. A page shows the same number of ticks at every setting, so a bit never gets narrower.
// 5. Every step of every preset has two readable pictures and a sentence of at most 220 characters.
// 6. Planted mistakes have to be refused.
// SWD and JTAG follow the same rules. In JTAG the map of the 16 states is measured too.
// I3C and SPMI too. On I3C every part of a message has to be in the right mode, open drain or push-pull.
// The box of a chip has to say the same as the marked digit in its cells. Where noise flips a bit, the box and
// the cells of the sender show what it has sent, and the wire and the receiver show the other level.
// USB is read from its two levels. Every sentence of the player is compared with what the wires do in that step.
// An edge that a sentence names has to stand in the picture of its step, in every player.
// node tools/test-bus-player.js --browser also moves the player in a real browser at three widths.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const read = require('./bus-decoders'), { faults, labels } = require('./test-grid-figures');

const FILE = path.join(__dirname, '../assets/bus-player.js'), SOURCE = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n');
// Every player in the lessons, with the settings that its page gives it.
const LESSONS = path.join(__dirname, '../lessons'), MOUNTS = fs.readdirSync(LESSONS).flatMap(dir => fs.readdirSync(path.join(LESSONS, dir)).flatMap(file => [...fs.readFileSync(path.join(LESSONS, dir, file), 'utf8').matchAll(/BusPlayer\.mount\('([^']+)', (\{.*\})\);/g)].map(m => [dir + '/' + file, new Function('BusPlayer', 'return ' + m[2])])));
assert(MOUNTS.length >= 10, 'only ' + MOUNTS.length + ' players found in the lessons');
function load(source) {
    const module = { exports: {} }, sandbox = { module, exports: module.exports, require: name => require(path.join(__dirname, '../assets', name)), console };
    vm.runInNewContext(source, sandbox, { filename: 'bus-player.js' });
    return module.exports;
}
// Arrays made in another context have another Array, which deepStrictEqual refuses.
const plain = v => JSON.parse(JSON.stringify(v)), same = (a, b, why = 'another result than expected') => assert.deepEqual(plain(a), plain(b), why);

function check(source, { quick = false } = {}) {
    const { BusModels: M, BusPlayer: P } = load(source), count = { messages: 0, steps: 0, boxes: 0, flipped: 0, edges: 0, moving: 0 };
    const wires = tl => Object.fromEntries(tl.wires.map(w => [w.key, plain(M.levels(tl, w.key))]));
    const driver = (tl, wire, t) => plain(M.resolve(tl, wire, t).by);
    const every = quick ? 17 : 1;

    /* Rules for any message. teaches: the preset shows reads at the moment of a change. */
    function sound(tl, name, teaches) {
        count.messages++;
        for (const w of tl.wires) {
            for (const s of tl.drive[w.key]) assert(!(w.open && s.level === 1), `${name}: ${s.by} drives ${w.key} high`);
            for (let t = 0; t < tl.ticks; t++) assert.notEqual(M.resolve(tl, w.key, t).state, 'fight', `${name}: two chips fight on ${w.key}`);
        }
        const level = wires(tl);
        for (const s of tl.samples) {
            const t = Math.floor(s.t), w = level[s.wire], near = s.t - 1 >= 0 && w[Math.max(0, Math.floor(s.t - 1))] !== w[t] || w[t] !== w[t - 1] && t === s.t;
            if (!teaches && t < w.length) assert(!near, `${name}: ${s.wire} is read at ${s.t} while it changes`);
        }
        for (const p of tl.pages) assert.equal(p.t1 - p.t0, tl.page, `${name}: a page of another length`);
        tl.steps.forEach((s, i) => { assert(i === 0 || s.t >= tl.steps[i - 1].t, name + ': step ' + i + ' goes back in time'); const p = tl.pages[s.page]; assert(p && s.t >= p.t0 && s.t <= p.t1, `${name}: step ${i} is not on its page`); assert(tl.fields[s.field], name + ': step without a part'); });
        const covered = tl.fields.every((f, i) => i === 0 ? f.t0 === 0 : f.t0 === tl.fields[i - 1].t1) && tl.fields[tl.fields.length - 1].t1 === tl.ticks;
        assert(covered, name + ': the parts of the message leave a gap');
        return level;
    }

    // ----- UART -----
    const uart = o => { const tl = P.build('uart', o); return { tl, seen: read.uart(sound(tl, 'uart ' + JSON.stringify(o), o.double || !!o.error).TX, 100, o.double ? 2 : 1 + (o.error || 0) / 100, o.parity || 'none') }; };
    for (let byte = 0; byte < 256; byte += every) for (const parity of ['none', 'even', 'odd']) {
        const { tl, seen } = uart({ byte, parity, follow: byte % 2 === 1 });
        same(seen, { bytes: byte % 2 ? [byte, byte] : [byte], errors: [] }, `UART ${byte} ${parity}`);
        same(tl.result.bytes, seen.bytes);
    }
    for (const byte of [0x4B, 0x00, 0xFF, 0x55]) for (let error = -8; error <= 8; error += 0.5) for (const follow of [false, true]) {
        const { tl, seen } = uart({ byte, error, follow });
        same({ bytes: tl.result.bytes, errors: tl.result.errors }, seen, `UART ${byte} with a clock error of ${error}%`);
        // Worked out in Lesson 20-15: the last read may come 0.5 of 9 bit times early or late, which is 5.56%.
        // In 0xFF the bits next to a wrong read are ones as well, so the byte survives.
        if (!follow) assert.equal(seen.bytes.length === 1 && seen.bytes[0] === byte, byte === 0xFF || Math.abs(error) < 100 * (9.5 / 9 - 1), `UART limit ${byte} ${error}`);
        // A second byte at once: the read of the stop bit has to come before the next start bit, 9.5 / (1 + e) < 10.
        else if (byte === 0x4B) assert.equal(seen.bytes.length === 2 && seen.bytes.every(b => b === byte), error > -5 && error < 5.6, `UART limit with a second byte ${error}`);
    }
    same(uart({ byte: 0x4B, error: -6 }).seen, { bytes: [0xCB], errors: [] });
    same(uart({ byte: 0x4B, error: 6 }).seen, { bytes: [], errors: ['framing'] });
    same(uart({ byte: 0x4B, double: true }).seen.bytes, [0x9E, 0x98], 'K at double speed');
    same(uart({ byte: 0x4B, double: true }).tl.result.bytes, [0x9E, 0x98]);
    // After its last stop bit the sender is done, however long the receiver goes on reading.
    for (const [o, late] of [[{ byte: 0x41, double: true }, 5], [{ byte: 0x4B, follow: true, error: -5.5 }, 2]]) {
        const { tl } = uart(o), end = 100 * (1 + 10 * tl.sent.length), after = tl.steps.map((s, i) => [s, P.sentence(tl, i)]).filter(([s]) => s.kind === 'data' && s.t >= end);
        assert.equal(after.length, late, 'reads after the end of ' + JSON.stringify(o));
        for (const [s, said] of after) assert(s.hot.ctl === null && said.endsWith('The sender has finished its eight bits.'), `a UART sender that goes on after its last byte: "${said}"`);
    }

    // ----- SPI -----
    const spi = o => { const tl = P.build('spi', o), good = o.mode === 0 || o.mode === 3 || o.mode === undefined, w = sound(tl, 'spi ' + JSON.stringify(o), !good); return { tl, w, mosi: read.spi(w, 0, o.lsb, 'MOSI'), miso: read.spi(w, o.mode || 0, o.lsb, 'MISO') }; };
    for (let v = 0; v < 256; v += every) for (const mode of [0, 3]) for (const lsb of [false, true]) {
        const back = (v * 7 + 41) % 256, r = spi({ out: [v], back: [back], mode, lsb });
        same([r.mosi.bytes, r.miso.bytes, r.mosi.unsafe + r.miso.unsafe, r.mosi.clocks], [[v], [back], 0, 8], `SPI ${v} mode ${mode}`);
        same([r.tl.result.heard, r.tl.result.bytes], [[v], [back]]);
    }
    for (const mode of [1, 2]) for (const lsb of [false, true]) {
        // Alternating bits change the wire at every clock, so every read but the outermost ones is unsafe.
        const r = spi({ out: [0x55], back: [0xAA], mode, lsb });
        assert(r.mosi.unsafe >= 7 && r.miso.unsafe >= 7, `SPI mode ${mode} has to be read on changing edges, not ${r.mosi.unsafe} and ${r.miso.unsafe} times`);
        same([r.tl.result.bytes, r.tl.result.errors], [[], ['changing']]);
    }
    const id = spi(Object.assign({ mode: 0 }, P.PRESETS.spi['Read the ID of a flash chip']));
    same([id.mosi.bytes[0], id.miso.bytes, id.mosi.clocks], [0x9F, [null, 0xEF, 0x40, 0x16], 32], 'flash ID');
    const adc = spi(Object.assign({ mode: 0 }, P.PRESETS.spi['Read a voltage from an ADC']));
    assert.equal(parseInt(adc.miso.bits.slice(-10).join(''), 2), 667, 'ADC code');
    assert.equal(adc.miso.bits[13], 0, 'the ADC sends a 0 before the result');
    for (const r of [id, adc]) for (let t = 0; t < r.tl.ticks; t++) if (r.w.CS[t]) assert.equal(r.w.MISO[t], null, 'the target drives MISO although CS is high');

    // ----- Game controller -----
    for (let v = 0; v < 256; v += every) {
        const pressed = M.BUTTONS.filter((_, i) => v >> i & 1), tl = P.build('shiftin', { pressed: Array.from(pressed) });
        same(M.BUTTONS.filter((_, i) => read.shiftin(sound(tl, 'buttons ' + v))[i]), pressed);
        same(tl.result.bytes, [v]);
    }

    // ----- I2C -----
    function i2c(o) {
        const tl = P.build('i2c', o), name = 'I2C ' + JSON.stringify(o), seen = read.i2c(sound(tl, name));
        assert.equal(seen.stray.length, 0, name + ': SDA changes inside a byte while SCL is high');
        assert(seen.messages[seen.messages.length - 1].stopped, name + ': no STOP');
        for (const s of tl.steps) {
            if (s.kind === 'ack') same(driver(tl, 'SDA', s.t), [s.by === 'ctl' ? 'tgt' : 'ctl'], name + ': the wrong chip gives the ACK');
            if (s.kind === 'missing' || s.kind === 'enough') same(driver(tl, 'SDA', s.t), [], name + ': somebody drives a NACK');
            if (s.kind === 'held') { same(driver(tl, 'SCL', s.t), ['tgt'], name + ': only the target may hold SCL here'); }
        }
        return { tl, seen };
    }
    for (let address = 8; address < 120; address += quick ? 13 : 1) for (const present of [true, false]) {
        const w = address * 2;
        same(i2c({ address, sensor: address, kind: 'write', pointer: 2, data: address, present }).seen.messages, present ? [{ bytes: [w, 2, address], acks: [true, true, true], stopped: true }] : [{ bytes: [w], acks: [false], stopped: true }]);
        same(i2c({ address, sensor: address, kind: 'read2', bytes: [address, 0xA5], present }).seen.messages, present ? [{ bytes: [w + 1, address, 0xA5], acks: [true, true, false], stopped: true }] : [{ bytes: [w + 1], acks: [false], stopped: true }]);
        // The slider of the page: the sensor keeps its address 0x48, whatever the controller calls.
        const call = i2c({ address, kind: 'regread', tempC: 25, present });
        assert.equal(call.seen.messages[0].acks[0], present && address === 0x48, 'address ' + address + ' gets an answer from the sensor at 0x48');
        const told = P.sentence(call.tl, call.tl.steps.findIndex(s => s.kind === (present && address === 0x48 ? 'ack' : 'missing')));
        assert.equal(told.includes('0x48'), present && address !== 0x48, `${address}: ${told}`);
    }
    for (let c = -40; c <= 125; c += quick ? 32.5 : 0.5) for (const stretch of [0, 1, 2, 3]) {
        const { tl, seen } = i2c({ address: 0x48, kind: 'regread', pointer: 0, tempC: c, stretch }), sixteen = ((c < 0 ? c * 16 + 4096 : c * 16) * 16);
        same(seen.messages, [{ bytes: [0x90, 0], acks: [true, true] }, { bytes: [0x91, sixteen >> 8, sixteen & 255], acks: [true, true, false], stopped: true }], `${c} °C`);
        assert.equal(seen.pulses, 45);
        assert.equal(tl.ticks, 192 + 4 * stretch, 'a longer low time has to make the message longer');
        assert(tl.result.text.includes(`${c < 0 ? '−' : ''}${Math.abs(c)} °C`), tl.result.text);
    }
    const fight = i2c(Object.assign({}, P.PRESETS.i2c['Two controllers start together'])), lost = fight.tl.steps.find(s => s.kind === 'lost');
    same(fight.seen.messages, [{ bytes: [0x90], acks: [true], stopped: true }]);
    assert.equal(lost.k, 6, '0x48 and 0x49 differ in the seventh clock');
    assert(fight.tl.drive.SDA.concat(fight.tl.drive.SCL).filter(s => s.by === 'two').every(s => s.t0 <= lost.t + 2), 'the controller that lost still drives the bus');

    // ----- SWD -----
    /* Who may change a wire at which edge of the clock, and is there a pause between two drivers? */
    function edges(tl, level, clock, rules) {
        for (const [wire, who] of Object.entries(rules)) for (let t = 1, last = null; t < tl.ticks; t++) {
            const [now] = driver(tl, wire, t), [was] = driver(tl, wire, t - 1);
            assert(!(now && was && now !== was), tl.protocol + ': ' + wire + ' goes from ' + was + ' to ' + now + ' without a turnaround');
            if (level[wire][t] === level[wire][t - 1]) continue;
            const edge = level[clock][t] === level[clock][t - 1] ? 'no' : level[clock][t] ? 'rising' : 'falling';
            last = now || was;
            assert.equal(edge, who[last], tl.protocol + ': ' + last + ' changes ' + wire + ' at tick ' + t);
        }
    }
    const swd = o => { const tl = P.build('swd', o), w = sound(tl, 'swd ' + JSON.stringify(o)); edges(tl, w, 'SWCLK', { SWDIO: { ctl: 'falling', tgt: 'rising' } }); const seen = read.swd(w); same(seen.errors, [], 'SWD request'); assert.equal(seen.requests.length, 1); return { tl, w, seen: seen.requests[0] }; };
    // ARM IHI 0031G, Figure B4-8, shows the first one bit by bit. The others follow from the address bits and the parity.
    const REQUEST = { DPIDR: [0xA5, 'DP', true, 0], 'CTRL/STAT': [0x8D, 'DP', true, 4], SELECT: [0xB1, 'DP', false, 8], RDBUFF: [0xBD, 'DP', true, 12] };
    for (const register of Object.keys(REQUEST)) for (const answer of ['OK', 'WAIT', 'FAULT']) for (const flip of [false, true]) for (const value of [undefined, 0, 0xFFFFFFFF, 0x80000001, 0x12345678]) {
        const { tl, seen } = swd({ register, answer, flip, value }), fixed = register === 'DPIDR' || register === 'CTRL/STAT', real = fixed ? 'OK' : answer, name = register + ' ' + answer;
        same([seen.byte, seen.port, seen.read, seen.address], REQUEST[register], name);
        same([seen.ack, tl.result.ack], [real, real], name);
        assert(seen.open.every(v => v === null), name + ': somebody drives SWDIO during a turnaround');
        assert.equal(seen.clocks, real === 'OK' ? 46 : 13, name + ': clocks');
        if (real !== 'OK') { assert.equal(tl.result.value, null); continue; }
        const wrong = flip && seen.read, sent = value === undefined ? { DPIDR: 0x2BA01477, 'CTRL/STAT': 0xF0000000, SELECT: 0xF0, RDBUFF: 0x1F5 }[register] : value;
        assert.equal(seen.parityOk, !wrong, name + ': parity');
        assert.equal(seen.data, tl.result.value, name + ': data');
        assert.equal(wrong ? Math.abs(seen.data - sent) : seen.data, wrong ? 512 : sent, name + ': data');
        same(tl.result.errors, wrong ? ['parity'] : []);
        assert(tl.result.text.includes('0x' + seen.data.toString(16).toUpperCase().padStart(8, '0')), tl.result.text);
        const told = tl.steps.map((s, i) => P.sentence(tl, i)).filter(s => /the digit /.test(s)).map(s => /the digit (.)/.exec(s)[1]).reverse().join('');
        assert.equal(parseInt(told, 16), seen.data, name + ': the digits in the sentences');
    }
    const alone = swd({ register: 'DPIDR', present: false });
    same([alone.seen.ack, alone.seen.byte, alone.tl.result.errors], ['none', 0xA5, ['no answer']]);
    alone.tl.steps.forEach((s, i) => { if (s.kind === 'silent') assert(labels(P.frame(alone.tl, i, 1).left).some(l => l.s === 'reads 1'), 'the picture and the sentence disagree about a wire that nobody drives'); });
    // A flipped bit: the target drives the bit that it sent, and the probe reads the other one.
    { const { tl } = swd({ register: 'DPIDR', flip: true }), i = tl.steps.findIndex(s => s.flipped), said = P.frame(tl, i, 1).left, sent = 0x2BA01477 >> 9 & 1; for (const words of ['Target drives ' + sent + ' on SWDIO', 'SWDIO = ' + (1 - sent), 'Probe reads ' + (1 - sent) + ' on SWDIO']) assert(said.includes(words), 'the picture of the flipped bit does not say "' + words + '"'); assert(P.sentence(tl, i).includes('The target has sent ' + sent), P.sentence(tl, i)); }
    assert(alone.tl.drive.SWDIO.every(s => s.by === 'ctl' && s.t1 <= 40), 'an absent target or a probe that drives SWDIO after the request');

    // ----- JTAG -----
    const nameOf = s => s === 'reset' ? 'Test-Logic-Reset' : s === 'idle' ? 'Run-Test/Idle' : s[3].toUpperCase() + s.slice(4) + '-' + s.slice(0, 2);
    const back = s => ['reset', 'idle', ...['DR', 'IR'].flatMap(c => ['select', 'capture', 'shift', 'exit1', 'pause', 'exit2', 'update'].map(r => c + ' ' + r))].find(x => nameOf(x) === s);
    const jtag = o => {
        const tl = P.build('jtag', o), name = 'jtag ' + JSON.stringify(o), w = sound(tl, name), first = tl.steps[0].to;
        edges(tl, w, 'TCK', { TMS: { ctl: 'falling' }, TDI: { ctl: 'falling' }, TDO: { tgt: 'falling' } });
        const seen = read.jtag(w, back(first));
        same(tl.steps.slice(1).map(s => s.to), seen.states.slice(0, tl.steps.length - 1).map(nameOf), name + ': another way through the states');
        same(seen.stray, [], name + ': TDO is driven outside the shift states');
        assert(seen.scans.every(s => !s.out.includes(null)), name + ': TDO is off in a shift state');
        same(driver(tl, 'TDO', 0), [], name);
        // The instruction in the map, worked out from TMS and TDI alone: Capture-IR loads 0001, and Update-IR takes over what is in the shift register.
        if (o.kind === 'walk' || o.kind === 'instruction' && o.chips === 1) {
            let register = '', now = 'IDCODE', from = back(first);
            tl.steps.slice(1).forEach((s, i) => {
                if (from === 'IR capture') register = '0001';
                if (from === 'IR shift') register = w.TDI[4 * i + 2] + register.slice(0, 3);
                from = seen.states[i];
                if (from === 'IR update') now = { 1110: 'IDCODE', 1111: 'BYPASS' }[register] || register;
                if (from === 'reset') now = 'IDCODE';
                assert(labels(P.frame(tl, i + 1, 1).left).some(l => l.s === now), name + ': step ' + (i + 1) + ', the instruction should be ' + now);
            });
        }
        // The pattern in the sentence is the one that TDO shows, and the sentence appears only when TDO shows it.
        const told = tl.steps.map((s, i) => [s, /loaded the pattern (\d+)/.exec(P.sentence(tl, i))]).filter(x => x[1]), scans = seen.scans.filter(s => s.register === 'IR');
        assert(told.every(([s]) => s.to === 'Shift-IR') && !tl.steps.some((s, i) => /old content/.test(P.sentence(tl, i))), name + ': a pattern while TDO is off');
        told.forEach(([, m], i) => { if (scans[i] && scans[i].out.length >= 4) assert.equal(m[1], scans[i].out.slice(0, 4).reverse().join(''), name + ': another pattern on TDO'); });
        if (o.kind === 'instruction') assert.equal(told.length, 1, name + ': no word about the pattern on TDO');
        return { tl, w, seen };
    };
    for (const id of [undefined, 0x06413041, 0x4BA00477, 0xFFFFFFFF, 1]) {
        const code = id === undefined ? 0x4BA00477 : id, fresh = jtag({ kind: 'reset', id }), plainScan = jtag({ kind: 'instruction', chips: 1, id }), pair = jtag({ kind: 'instruction', chips: 2, id }), skip = jtag({ kind: 'bypassed', id });
        same(fresh.seen.scans.map(s => [s.register, s.out.length, read.number(s.out)]), [['DR', 32, code]], 'ID after a reset');
        assert.equal(read.jtag(fresh.w).known, 5, 'without a known start, five clocks with TMS high lead to a known state');
        // A 4-bit instruction register captures 0001, and IDCODE is 1110 (IHI 0031G, pages 89 and 92).
        same(plainScan.seen.scans.map(s => [s.register, read.number(s.in), s.out.length, read.number(s.out)]), [['IR', 14, 4, 1], ['DR', 0, 32, code]], 'instruction, then ID');
        same(pair.seen.scans.map(s => [s.register, s.out.length, read.number(s.out)]), [['IR', 8, 0x11], ['DR', 33, code * 2]], 'two chips');
        assert.equal(read.number(pair.seen.scans[0].in), 0xEF, 'BYPASS goes in first, for the chip next to TDO');
        same(skip.seen.scans.map(s => [s.register, s.out.length, read.number(s.out)]), [['DR', 33, code * 2]], 'a chain with a bypassed chip');
        for (const r of [fresh, plainScan, pair, skip]) { assert.equal(r.tl.result.value, code); assert.equal(r.tl.result.state, 'Run-Test/Idle'); }
    }
    for (const goal of M.STATES.slice(1)) {
        const { tl, w, seen } = jtag({ kind: 'walk', goal }), way = tl.fields[0].t1 / 4;
        assert.equal(nameOf(seen.states[way - 1]), goal, 'the walk misses ' + goal);
        // The decoder looks for the goal by itself. No shorter list of TMS levels may reach it.
        let could = ['reset'], n = 0; while (!could.some(s => nameOf(s) === goal)) { could = [...new Set(could.flatMap(s => [read.nextState(s, 0), read.nextState(s, 1)]))]; n++; }
        assert.equal(way, n, 'a detour to ' + goal);
        const home = seen.states.slice(way).indexOf('reset') + 1;
        assert(home >= 1 && home <= 5, goal + ': five clocks with TMS high do not lead to the reset');
        assert(tl.result.text.includes('The way back, with TMS high, takes ' + home + (home === 1 ? ' clock.' : ' clocks.')), tl.result.text);
        assert(w.TMS.slice(4 * way).every(v => v === 1));
        // Both ways out of every state, also those that no message takes. The map says them in its description.
        for (const [i, s] of [[0, 'reset'], [way, back(goal)]]) assert(P.frame(tl, i, 1).left.includes('state ' + nameOf(s) + '. TMS = 0 leads to ' + nameOf(read.nextState(s, 0)) + ', TMS = 1 leads to ' + nameOf(read.nextState(s, 1)) + '.'), 'wrong ways out of ' + nameOf(s));
    }
    // The map: the yellow box is the present state, and every arrow leads from its box to the right one without a slope and without running through a box.
    const inside = (b, [x, y], d) => x > b[0] + d && x < b[0] + b[2] - d && y > b[1] + d && y < b[1] + 18 - d, box = s => plain(M.stateBox(s));
    for (const s of M.STATES) for (const tms of [0, 1]) {
        const { pts, at } = plain(M.wayOut(s, tms)), to = nameOf(read.nextState(back(s), tms)), where = 'arrow from ' + s + ' with TMS = ' + tms;
        for (const [p, b] of [[pts[0], box(s)], [pts[pts.length - 1], box(to)]]) assert(inside(b, p, -0.5) && !inside(b, p, 0.5), where + ' misses the edge of a box');
        pts.slice(1).forEach((p, i) => {
            const q = pts[i]; assert(p[0] === q[0] || p[1] === q[1], where + ' is slanted');
            for (let k = 0; k <= 40; k++) assert(!M.STATES.some(x => inside(box(x), [q[0] + (p[0] - q[0]) * k / 40, q[1] + (p[1] - q[1]) * k / 40], 0.5)), where + ' runs through a box');
        });
        assert(!M.STATES.some(x => inside(box(x), at, -1)), where + ': the digit lies on a box');
    }
    for (const v of Object.values(P.PRESETS.jtag)) {
        const { tl, seen } = jtag(v);
        tl.steps.forEach((s, i) => {
            const left = P.frame(tl, i, 1).left, tags = left.match(/<rect\b[^>]*data-mark="state"[^>]*>/g) || [], [x, y, wide, high] = ['x', 'y', 'width', 'height'].map(k => Number(new RegExp(' ' + k + '="([-\\d.]+)"').exec(tags[0])[1]));
            assert.equal(tags.length, 1, 'the map marks ' + tags.length + ' states');
            same(labels(left).filter(l => l.x1 >= x && l.x2 <= x + wide && l.y1 >= y - 1 && l.y2 <= y + high + 1).map(l => l.s), [i ? nameOf(seen.states[i - 1]) : tl.steps[0].to], 'the marked state at step ' + (i + 1));
        });
    }

    // ----- CAN -----
    /* The rules hold for any two nodes: the lower identifier gets through, and the bus shows what it would show without the other node. */
    function can(o) {
        const tl = P.build('can', Object.assign({}, P.DEFAULTS.can, o)), name = 'CAN ' + JSON.stringify(o), w = sound(tl, name), { bits, frames } = read.can(w.bus, 4), f = frames[0];
        const rows = Object.keys(w).filter(k => k !== 'bus');
        for (let t = 0; t < tl.ticks; t++) assert.equal(w.bus[t], Math.min(...rows.map(k => w[k][t])), `${name}: the bus is not at 0 exactly when a node sends a 0, at ${t}`);
        const wins = o.second && o.rival < o.id ? 'two' : 'ctl', id = Math.min(o.id, o.second ? o.rival : o.id);
        same([f.error || '', f.id, f.remote, f.long, f.length, f.data, f.good, f.delimiter], ['', id, false, false, 1, [wins === 'ctl' ? o.byte : 0x3C], true, 1], name);
        // The first cell is the bus at rest, so bit k of the decoder is cell k + 1.
        same(tl.cells.map((c, i) => c.stuff ? i - 1 : -1).filter(i => i >= 0), f.stuffed, name + ': the marked stuff bits are not the ones that a receiver removes');
        same(tl.cells.slice(1).map(c => Number(c.text)), bits, name + ': the digits differ from the bus');
        const answer = tl.steps.find(s => s.kind === 'ACK' || s.kind === 'noack');
        same(driver(tl, 'bus', answer.t), o.alone ? [] : ['ctl', 'two', 'tgt'].filter(k => k !== wins), name + ': the wrong nodes give the ACK');
        same([f.acked, frames.length, f.flag || 0, f.rest], o.alone ? [false, 2, 6, 11] : [true, 1, 0, 11], name + ': the end of the frame');
        return { tl, w, f };
    }
    const FRAME = '00010010001100000101101001010000100000101100';      // SOF to CRC of 0x123 with 0xA5, stuffed by hand
    for (let id = 0; id <= 0x7EF; id += quick ? 211 : 7) for (const byte of quick ? [0xA5] : [0, 0xFF, id % 256, 0xA5]) {
        const one = can({ id, byte });
        assert.equal(one.tl.steps.filter(s => s.kind === 'stuff').length, one.f.stuffed.length);
        assert(one.tl.result.text.includes(`${one.f.stuffed.length} stuff bit`), one.tl.result.text);
        if (id % 5 === 0) can({ id, byte, alone: true });
    }
    same(can({ id: 0x123, byte: 0xA5 }).w.bus.filter((_, t) => t % 4 === 0).slice(1, 45).join(''), FRAME, 'the frame worked out by hand');
    same(can({ id: 0x123, byte: 0xA5 }).f.crc, 0x040C);
    for (const [id, rival] of [[0x123, 0x127], [0x127, 0x123], [0, 0x7EF], [0x7EF, 0], [0x400, 0x3FF], [0x123, 0x122], [0x01F, 0x01E], [0x3E0, 0x3E1]]) {
        const race = can({ id, rival, byte: 0x3C, second: true }), low = Math.min(id, rival), lost = race.tl.steps.filter(s => s.kind === 'lost');
        same(race.w.bus, can({ id: low, byte: 0x3C }).w.bus, `${id} against ${rival}: the message of the winner is damaged`);
        assert.equal(lost.length, 1); assert.equal(10 - lost[0].n, Math.floor(Math.log2(id ^ rival)), `${id} against ${rival}: the wrong bit decides`);
        const gone = id < rival ? 'node B' : 'node A', after = race.w[gone].slice(lost[0].t - 3), ack = race.tl.steps.find(s => s.kind === 'ACK').t;
        same(after.map((v, i) => v === 0 ? Math.floor((i + lost[0].t - 3) / 4) : -1).filter(i => i >= 0), Array(4).fill(Math.floor(ack / 4)), 'the node that lost still sends');
    }
    assert.throws(() => can({ id: 5, rival: 5, byte: 1, second: true }), /same identifier/);
    same(['123', '0x7ef', '7F0', '800', '12G', '', '5'].map(P.parseIdentifier), [0x123, 0x7EF, null, null, null, null, 5]);
    // Without other nodes, no sentence speaks of them as if they were there. During the contest, both nodes send a stuff bit.
    for (const id of [0x123, 0, 0x7EF]) { const tl = P.build('can', Object.assign({}, P.DEFAULTS.can, { id, alone: true })); tl.steps.forEach((s, i) => assert(!/every (node|receiver)|each receiver|all other nodes/i.test(P.sentence(tl, i)), P.sentence(tl, i))); }
    { const tl = P.build('can', Object.assign({}, P.DEFAULTS.can, { id: 0x05F, rival: 0x05E, second: true })), said = tl.steps.map((s, i) => s.kind === 'stuff' ? [s.senders.length, P.sentence(tl, i)] : null).filter(Boolean); assert(said.some(x => x[0] === 2)); said.forEach(([n, words]) => assert.equal(/both senders insert/.test(words), n === 2, words)); }
    // Every window has to show the bit of the step, and no part of the frame may be left out between two windows.
    for (let id = 0; id <= 0x7EF; id += quick ? 101 : 3) for (const byte of [0, 0x07, 0x1F, 0xF8, 0xFF]) for (const alone of [false, true]) {
        const tl = P.build('can', { id, byte, alone });
        tl.pages.forEach((p, i) => assert(i === 0 ? p.t0 === 0 : p.t0 > tl.pages[i - 1].t0 && p.t0 <= tl.pages[i - 1].t1, `${id} ${byte}: a gap between the windows`));
        assert(tl.steps.every(s => s.t > tl.pages[s.page].t0 && s.t < tl.pages[s.page].t1), `${id} ${byte}: a step outside its window`);
        assert.equal(tl.pages[tl.pages.length - 1].t1, tl.ticks);
    }

    // ----- I3C -----
    const ones = v => v.toString(2).replace(/0/g, '').length;
    /* Which parts of a message are open drain: AN5879, Figure 8 and Figure 12, and 37.2.6.2 of the PIC18-Q20 data sheet for the address assignment. */
    const OPEN = [[/^START$|^STOP$|^N?ACK$|^ID byte|^BCR$|^DCR$|^PAR |^address /, () => true], [/^START again$|^T |data$|ENTDAA$/, () => false], [/header$|write$|read$/, f => f.t0 === 4]];
    function i3c(o) {
        const tl = P.build('i3c', Object.assign({}, P.DEFAULTS.i3c, o)), name = 'I3C ' + JSON.stringify(o), w = sound(tl, name), seen = read.i3c(w), mode = t => tl.modes.find(m => t >= m.t0 && t < m.t1);
        same(seen.stray, [], name + ': SDA changes inside a byte while SCL is high');
        tl.modes.forEach((m, i) => assert(i === 0 ? m.t0 === 0 : m.t0 === tl.modes[i - 1].t1 && m.push !== tl.modes[i - 1].push, name + ': the bar of the modes has a gap'));
        assert.equal(tl.modes[tl.modes.length - 1].t1, tl.ticks, name + ': the bar of the modes ends too early');
        for (let t = 0; t < tl.ticks; t++) {
            const by = driver(tl, 'SDA', t);
            assert(mode(t).push ? by.length === 1 : by.length === 0 || w.SDA[t] === 0, name + ': ' + by.length + ' chips drive a ' + w.SDA[t] + ' at tick ' + t + ' in ' + (mode(t).push ? 'push-pull' : 'open drain'));
            same(driver(tl, 'SCL', t), ['ctl'], name + ': SCL');
        }
        for (const s of tl.drive.SDA) if (s.level === 1) assert(mode(s.t0).push && mode(s.t1 - 1).push, name + ': ' + s.by + ' drives a 1 in open drain');
        for (const f of tl.fields) { const rule = OPEN.find(([like]) => like.test(f.label)); assert(rule, name + ': unknown part ' + f.label); assert.equal(!mode(f.t0).push, rule[1](f), name + ': ' + f.label + ' is in the wrong mode'); }
        for (const [i, s] of tl.steps.entries()) {
            const who = { ack: o.kind === 'daa' ? ['tgt', 'two'] : ['tgt'], missing: [], parity: ['ctl'], more: ['tgt'], par: s.b ? [] : ['ctl'], taken: [s.winner], next: [s.loser] }[s.kind];
            if (who) same(driver(tl, 'SDA', s.t).sort(), who.slice().sort(), name + ': the wrong chip drives SDA at ' + s.kind);
            const left = P.frame(tl, i, 1).left;
            assert.equal(/the pull-up is off/.test(left), mode(s.t).push, name + ': the resistor in the picture at step ' + (i + 1));
            assert.equal(/>push-pull: one chip drives 0 and 1</.test(left), mode(s.t).push, name + ': the title of the picture at step ' + (i + 1));
        }
        return { tl, seen, w };
    }
    const CALL = { bytes: [], ninth: [], good: [], address: 0x7E, read: false, acked: true };
    for (let v = 0; v < 256; v += every) for (const flip of [false, true]) {
        const { tl, seen } = i3c({ kind: 'write', data: v, flip }), got = flip ? v ^ 8 : v, bit = (ones(v) + 1) % 2;
        same(seen, { parts: [CALL, { bytes: [got], ninth: [bit], good: [!flip], address: 9, read: false, acked: true }], stray: [], stopped: true }, 'I3C write ' + v);
        same([tl.result.bytes, tl.result.errors], [[0xFC, 0x12, got], flip ? ['parity'] : []]);
        const told = P.sentence(tl, tl.steps.findIndex(s => s.kind === 'parity')), n = Number(/(\d+) ones?/.exec(told)[1]);
        same([n, /an odd number/.test(told), /cannot report/.test(told)], [ones(got) + bit, !flip, flip], 'the sentence about the parity: ' + told);
    }
    // AN5879, page 4: the parity bit of 0x0F is 1 and that of 0xF2 is 0.
    same([0x0F, 0xF2].map(data => i3c({ kind: 'write', data }).seen.parts[1].ninth[0]), [1, 0], 'the two examples of the application note');
    for (let address = 8; address <= 61; address += quick ? 13 : 1) {
        const bytes = [address, 255 - address, 0xA5];
        same(i3c({ kind: 'write', address, bytes }).seen.parts[1], { bytes, ninth: bytes.map(v => (ones(v) + 1) % 2), good: [true, true, true], address, read: false, acked: true });
        same(i3c({ kind: 'read', address, bytes }).seen.parts[1], { bytes, ninth: [1, 1, 0], good: [], address, read: true, acked: true });
        for (const kind of ['write', 'read']) { const none = i3c({ kind, address, known: false }); same([none.seen.parts, none.seen.stopped, none.tl.result.errors], [[CALL, { bytes: [], ninth: [], good: [], address, read: kind === 'read', acked: false }], true, ['nack']]); }
    }
    for (const count of [1, 2, 3]) same(i3c({ kind: 'read', count }).seen.parts[1].ninth, [1, 1, 0].slice(3 - count), 'the ninth bits of a read');
    for (let other = 0; other < 256; other += every) for (const give of quick ? [9] : [8, 9 + other % 53, 61]) {
        if (other === 0x12) { assert.throws(() => i3c({ kind: 'daa', other, give }), /same first byte/); continue; }
        const { tl, seen } = i3c({ kind: 'daa', other, give }), first = other < 0x12, lost = tl.steps.filter(s => s.kind === 'lost'), next = tl.steps[tl.steps.length - 1], loser = first ? 'tgt' : 'two';
        const twelve = first ? other * 2 ** 40 + 0x3456789ABD : 0x123456789ABC;
        same(seen, { parts: [Object.assign({}, CALL, { bytes: [7], ninth: [0], good: [true] }), Object.assign({}, CALL, { read: true, assigned: { number: twelve, bcr: 6, dcr: 0x44, address: give, good: true, taken: true } }), Object.assign({}, CALL, { read: true })], stray: [], stopped: false }, 'I3C address ' + other + ' ' + give);
        assert.equal(lost.length, 1); assert.equal(7 - lost[0].k, Math.floor(Math.log2(other ^ 0x12)), other + ': the wrong bit decides');
        assert(!tl.drive.SDA.some(s => s.by === loser && s.t1 > lost[0].t - 1 && s.t0 < next.t - 1), other + ': the target that lost still sends');
        assert(tl.result.text.startsWith('Target ' + (first ? 'B' : 'A')), tl.result.text);
        assert.match(P.sentence(tl, tl.steps.indexOf(lost[0])), new RegExp('At bit ' + (7 - lost[0].k) + ', target ' + (first ? 'B sends a 0 and target A' : 'A sends a 0 and target B') + ' sends a 1'));
    }

    // ----- SPMI -----
    function spmi(o) {
        const tl = P.build('spmi', Object.assign({}, P.DEFAULTS.spmi, o)), name = 'SPMI ' + JSON.stringify(o), w = sound(tl, name), { messages } = read.spmi(w);
        assert.equal(messages.length, 1, name + ': ' + messages.length + ' messages');
        // Figure 8-49 of the TPS6594-Q1 data sheet draws SCLK dotted before the pulse on SDATA, which means that only the resistor holds it.
        const pulse = w.SDATA.indexOf(1), over = w.SCLK.lastIndexOf(1) + 3;
        for (let t = 0; t < tl.ticks; t++) same(driver(tl, 'SCLK', t), t >= pulse && t < over ? ['ctl'] : [], name + ': the wrong driver of SCLK at tick ' + t);
        assert(pulse > 0 && over < tl.ticks, name + ': the bus is never idle');
        for (let t = 1; t < tl.ticks; t++) {
            const [now] = driver(tl, 'SDATA', t), [was] = driver(tl, 'SDATA', t - 1);
            assert(!(now && was && now !== was), name + ': SDATA goes from ' + was + ' to ' + now + ' without a bus park');
            // Only the pulse at the start changes SDATA without a clock.
            if (w.SDATA[t] !== w.SDATA[t - 1]) assert(t < 12 ? w.SCLK[t] === 0 && w.SCLK[t - 1] === 0 : w.SCLK[t] === 1 && w.SCLK[t - 1] === 0, name + ': SDATA changes at tick ' + t);
        }
        for (const s of tl.steps) {
            const who = { park: [['ctl'], []], ack: [['tgt'], ['tgt']], nack: [['tgt'], ['tgt']], silent: [[], []], free: [s.here ? ['tgt'] : [], []], rest: [[], []] }[s.kind];
            if (who) same([driver(tl, 'SDATA', s.t - 1), driver(tl, 'SDATA', s.t)], who, name + ': the wrong chip drives SDATA at ' + s.kind);
        }
        return { tl, m: messages[0] };
    }
    for (let v = 0; v < 256; v += every) for (const flip of [false, true]) for (const two of [false, true]) {
        const place = (v * 5 + 7) % 256, { tl, m } = spmi({ data: v, place, flip, two }), got = [flip ? v ^ 8 : v, ...(two ? [0x5A] : [])];
        same(m, { target: 3, command: two ? 1 : 0, data: got, parity: [true, true, !flip, ...(two ? [true] : [])], clocks: two ? 43 : 34, kind: 'extended write', register: place, answer: flip ? 0 : 1, rest: 3 }, 'SPMI ' + v);
        same([tl.result.ack, tl.result.errors, tl.result.bytes], [!flip, flip ? ['parity'] : [], [3, two ? 1 : 0, place, ...got]]);
        tl.steps.forEach((s, i) => { if (s.kind === 'parity') { const told = P.sentence(tl, i); same([Number(/(\d+) ones?/.exec(told)[1]) % 2 === 1, /odd/.test(told)], [s.good, s.good], told); } });
    }
    for (let sid = 0; sid < 16; sid++) for (const flip of [false, true]) {
        const { tl, m } = spmi({ sid, flip }), here = sid === 3;
        same([m.target, m.answer, m.parity, m.data], [sid, here && !flip ? 1 : 0, [true, true, !(here && flip)], [here && flip ? 0x3C : 0x34]], 'SPMI target ' + sid);
        assert.equal(tl.steps.some(s => s.kind === 'silent'), !here);
        assert(here || !tl.drive.SDATA.some(s => s.by === 'tgt'), 'a chip with another address drives SDATA');
        same(spmi({ sid, own: sid, bytes: Array.from({ length: sid + 1 }, (_, i) => i * 17) }).m.data, Array.from({ length: sid + 1 }, (_, i) => i * 17));
    }

    // ----- USB -----
    /* An answer of the keyboard, or the whole exchange. The decoder sees two rows of levels. */
    const CODES = { '': 0, A: 4, C: 6, D: 7, E: 8, Q: 20, S: 22, W: 26, X: 27, Z: 29, F6: 63 };          // HID Usage Tables 1.7, page 90
    const FIRST = ['left Ctrl', 'left Shift', 'left Alt', 'left GUI', 'right Ctrl', 'right Shift', 'right Alt', 'right GUI'];
    function usb(o) {
        const tl = P.build('usb', Object.assign({}, P.DEFAULTS.usb, { key: '' }, o)), name = 'USB ' + JSON.stringify(o), w = sound(tl, name), packets = read.usb(w, 4), answer = packets.find(p => p.start > 0 && /DATA/.test(p.name));
        same(packets.map(p => [p.name, p.sync, p.fits, p.good, p.errors, p.low, p.after]), (o.whole ? ['IN', o.name || 'DATA1', 'ACK'] : [o.name || 'DATA1']).map(k => [k, '00000001', true, true, [], 2, 'J']), name);
        same(answer.data, o.report || [o.shift ? 2 : 0, 0, CODES[o.key || ''], 0, 0, 0, 0, 0], name);
        same([tl.result.bytes, tl.result.added], [answer.data, answer.extra.length], name + ': the page names other bytes');
        // The marks under the wires: every bit that the receiver reads, and the extra zeros where it removes them.
        const marks = packets.flatMap(p => Array.from({ length: p.bits.length + p.extra.length }, (_, i) => p.start + 4 * i + 2)), extra = packets.flatMap(p => p.extra.map(i => p.start + 4 * i + 2));
        same(tl.marks.map(m => m.t), marks, name + ': marks at other places than the bits');
        same(tl.marks.filter(m => m.stuff).map(m => m.t), extra, name + ': the marked zeros are not the ones that a receiver removes');
        same(tl.marks.filter(m => !m.stuff).map(m => Number(m.text)), packets.flatMap(p => p.bits), name + ': other digits than on the wires');
        // Between two packets nobody drives, for at least 2 and at most 7.5 bit times after the end of the packet (7.1.18.1).
        packets.forEach((p, i) => {
            const next = packets[i + 1], who = p.name.startsWith('DATA') ? 'tgt' : 'ctl';
            for (let t = p.start; t < p.end + 4; t++) for (const wire of ['D+', 'D−']) same(driver(tl, wire, t), [who], name + ': the wrong side drives ' + wire + ' at ' + t);
            for (let t = p.end + 4; t < (next ? next.start : tl.ticks); t++) for (const wire of ['D+', 'D−']) same(driver(tl, wire, t), [], name + ': somebody drives ' + wire + ' in the pause');
            if (next) assert((next.start - p.end) / 4 >= 2 && (next.start - p.end) / 4 <= 7.5, name + ': a pause of ' + (next.start - p.end) / 4 + ' bit times');
        });
        return { tl, packets, answer, w };
    }
    /* What the page says about a step has to fit what the wires do from the end of the step before to the end of this one. */
    function told(o) {
        const { tl, packets, answer, w } = usb(o), name = 'USB ' + JSON.stringify(o), COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'], all = tl.steps.map((s, i) => P.sentence(tl, i));
        // Every bit with its place: the packet, the byte of the report from 1 to 8, and the value of the bit in it.
        const bits = packets.flatMap(p => { let n = -1; return Array.from({ length: p.bits.length + p.extra.length }, (_, i) => { const stuff = p.extra.includes(i); if (!stuff) n++; return { t: p.start + 4 * i + 2, p, stuff, v: stuff ? 0 : p.bits[n], n, byte: p === answer && !stuff && n >= 16 && n < 80 ? (n - 16 >> 3) + 1 : 0, at: n % 8 }; }); });
        const list = s => s.split(/, | and /).filter(Boolean), pair = t => [w['D+'][t], w['D−'][t]].join(), swap = t => pair(t) !== pair(t - 4);
        tl.steps.forEach((s, i) => {
            const say = all[i], here = bits.filter(b => b.t <= s.t && (i === 0 || b.t > tl.steps[i - 1].t)), where = `${name}, step ${i + 1}: ${say}`, last = here[here.length - 1], left = P.frame(tl, i, 1).left;
            if (last && !o.whole) {
                assert.equal(left.includes('>no swap, so the bit is 1<'), !swap(last.t), 'the picture at ' + where);
                assert.equal(left.includes('>a swap, so the bit is 0<'), swap(last.t) && !last.stuff, 'the picture at ' + where);
                assert.equal(left.includes('>a swap, but this 0 is extra<'), last.stuff, 'the picture at ' + where);
            }
            const zeros = /^(One|Two|Three|Four|Five|Six|Seven|Eight) swaps?, so (\w+) (?:zeros|0)\./.exec(say), ones = /^The levels stay as they are(?: for (\w+) bit times)?, so (?:(\w+) ones come in|this bit is 1)\./.exec(say);
            if (zeros) { assert.equal(COUNT.indexOf(zeros[1].toLowerCase()), here.length, where); assert.equal(zeros[2], COUNT[here.length], where); assert(here.every(b => swap(b.t) && b.v === 0), where); }
            if (ones) { assert.equal(ones[1] ? COUNT.indexOf(ones[1]) : 1, here.length, where); assert.equal(ones[1], ones[2], where); assert(here.every(b => !swap(b.t) && b.v === 1), where); }
            assert.equal(!!(zeros || ones), !o.whole && here.length > 0 && here.every(b => !b.stuff && b.byte && (b.byte !== 2 || answer.data[1])) && !/ free /.test(say), 'the rule is missing at ' + where);
            const worth = /(?:They add|It adds) ([\d, and]+) to the byte\./.exec(say), not = /The bits? worth ([\d, and]+) adds? nothing\./.exec(say);
            for (const [m, v] of [[worth, 1], [not, 0]]) if (m) same(list(m[1]).map(Number), here.map(b => { assert.equal(b.v, v, where); return 2 ** b.at; }), where);
            // The keys of the first byte. In the whole exchange, the sentence names those that are pressed.
            const down = /([\w ,]+) (?:is|are) pressed\./.exec(say), up = /([\w ,]+) (?:is|are) not pressed\./.exec(say), lower = s2 => list(s2.trim()).map(k => k[0].toLowerCase() + k.slice(1));
            if (up) same(lower(up[1]), here.map(b => { assert(b.byte === 1 && b.v === 0, where); return FIRST[b.at]; }), where);
            else if (down && !/^ ?(None|No)/.test(down[1])) same(lower(down[1]), here.filter(b => b.byte === 1 && b.v).map(b => FIRST[b.at]), where);
            else if (down) assert(here.every(b => b.byte === 1 && !b.v), where);
            const value = /byte is(?: not used, so it is)? ([0-9A-F]{2})\b(?:, the code of (\w+))?/.exec(say);
            if (value) { const v = answer.data[last.byte - 1]; assert.equal(parseInt(value[1], 16), v, where); if (value[2]) assert.equal(CODES[value[2]], v, where); }
            else assert(!(!o.whole && last && last.byte && last.at === 7 && answer.data[last.byte - 1]), 'the value of a finished byte is missing at ' + where);
            // In the exchange, a step ends at a bit or at the end mark. Its boxes show the bits of the part that came last.
            if (o.whole && last) {
                const shown = [...left.matchAll(/<text x="[\d.]+" y="85"[^>]*>([01])</g)].map(m => m[1]).join(''), sent = bits.filter(b => b.p === last.p && !b.stuff && b.t <= last.t).map(b => b.v).join('');
                assert([4, 5, 7, 8, 16].includes(shown.length) && sent.endsWith(shown) && !left.includes('>no bits<'), `the boxes hold "${shown}" at ${where}`);
            }
            const free = /^Places? (\d)(?: and (\d))? (?:is|are) free/.exec(say);
            if (free) same([...new Set(here.map(b => { assert.equal(b.v, 0, where); return b.byte - 2; }))], free.slice(1).filter(Boolean).map(Number), where);
            const code = /The next four bits are ([01]{4})\. This is the name (\w+)\.|The opposites of these four bits follow, ([01]{4})\./.exec(say);
            if (code) { assert.equal(code[1] || code[3], here.map(b => b.v).join(''), where); if (code[2]) assert.equal(code[2], answer.name, where); }
            const named = /the name (IN|DATA[01]|ACK)\b/.exec(say);
            if (named && last) assert.equal(named[1], last.p.name, where);
            if (/extra 0/.test(say)) assert(here.length === 1 && last.stuff, where);
            else if (!o.whole) assert(!here.some(b => b.stuff), 'an extra 0 without a word at ' + where);
        });
        // Two keys may share a sentence, but the settings of the page allow one.
        const once = o.report ? [] : all.filter((_, i) => tl.steps[i].kind !== 'stuff');
        assert.equal(new Set(once).size, once.length, 'a sentence comes twice in ' + name);
        return { tl, packets, answer };
    }
    for (const key of Object.keys(CODES)) for (const shift of [false, true]) for (const name of ['DATA0', 'DATA1']) for (const whole of quick ? [false] : [false, true]) told({ key, shift, name, whole });
    if (quick) told({ key: 'E', whole: true });
    // Other reports: any keys of the first byte, any codes in the six places.
    for (let n = 0; n < 256; n += quick ? 51 : 1) told({ report: [n, 0, 255 - n, n * 7 & 255, n & 1 ? 0xFF : 0, 0, n * 31 & 255, 0], name: n % 2 ? 'DATA0' : 'DATA1' });
    for (let address = 1; address < 128; address += quick ? 9 : 1) for (let endpoint = 0; endpoint < 16; endpoint += quick ? 5 : 1) {
        const { packets: [q] } = usb({ whole: true, address, endpoint, key: 'E' });
        same([q.address, q.endpoint, q.length], [address, endpoint, 16], 'the question for ' + address + ', ' + endpoint);
    }
    // The bytes of the names as they stand in the specification, Table 8-1: 1001, 1011 and 0010, each with its opposite.
    {
        const { packets, answer, tl } = usb({ key: 'E', shift: true, whole: true }), long = packets.map(p => p.bits.length + p.extra.length + 3);
        same(packets.map(p => p.byte), [0x69, 0x4B, 0xD2]);
        same(long, [35, 100, 19], 'bit times of the three packets');
        assert.equal(answer.bits.length + 3, 99, 'bit times of the answer without the extra 0');
        long.forEach(n => assert(P.frame(tl, 0, 1).left.includes('>' + n + '<'), n + ' bit times are missing in the picture'));
        // The limit runs from the moment when D− goes high (7.1.18.1), and one bit time of it is already in the message.
        assert(tl.steps.some((s, i) => P.sentence(tl, i).includes(`begin its answer within ${7.5 - 1} bit times`)), 'the limit for the answer');
        assert.equal(usb({ key: 'F6' }).answer.extra[0], 16 + 16 + 6, 'the extra 0 of F6 stands after its sixth one');
    }
    // A request of eight bytes to a new device (Lesson 36-5). The computer sends the first two messages, and the device sends the receipt.
    // What the sentences say about the bytes is worked out from the levels of the wires with Tables 9-2 to 9-5 of the specification.
    for (const more of [...Object.values(P.PRESETS.usb).filter(v => v.request), { request: [0x80, 6, 0, 2, 0, 0, 9, 0], address: 27 }, { request: [0x80, 6, 0, 2, 0, 0, 0x2C, 1], address: 127 }, { request: [0, 5, 0x7F, 0, 0, 0, 0, 0] }]) {
        const o = Object.assign({}, P.DEFAULTS.usb, more), tl = P.build('usb', o), name = 'USB request ' + JSON.stringify(more), w = sound(tl, name), packets = read.usb(w, 4), [token, data, receipt] = packets;
        same(packets.map(p => [p.name, p.byte, p.sync, p.fits, p.good, p.errors, p.low, p.after]), [['SETUP', 0x2D], ['DATA0', 0xC3], ['ACK', 0xD2]].map(k => [...k, '00000001', true, true, [], 2, 'J']), name);
        same([token.address, token.endpoint, data.data], [more.address || 0, 0, more.request], name);
        packets.forEach((p, i) => {
            const next = packets[i + 1], who = i === 2 ? 'tgt' : 'ctl';
            for (let t = p.start; t < p.end + 4; t++) for (const wire of ['D+', 'D−']) same(driver(tl, wire, t), [who], name + ': the wrong side drives ' + wire);
            if (next) assert((next.start - p.end) / 4 >= 2 && (next.start - p.end) / 4 <= 7.5, name + ': the length of a pause');
        });
        const b = data.data, HEX = v => v.toString(16).toUpperCase().padStart(2, '0'), all = tl.steps.map((_, i) => P.sentence(tl, i)), most = b[6] + 256 * b[7], byte = n => { const found = all.filter(t => t.startsWith(`Byte ${n} is `)); assert.equal(found.length, 1, `${name}: byte ${n} has ${found.length} sentences`); assert(found[0].startsWith(`Byte ${n} is ${HEX(b[n - 1])}`), `${name}: ${found[0]}`); return found[0]; };
        for (let n = 1; n < 9; n++) byte(n);
        assert.equal(/go from the keyboard to the computer/.test(byte(1)), b[0] >= 128, name + ': the direction'); assert.equal(/asks for no bytes/.test(byte(1)), b[0] < 128 && !most, name + ': the direction');
        assert(byte(2).includes({ 5: 'a new address', 6: 'reading a descriptor', 9: 'choosing a configuration' }[b[1]]), name + ': the code of the request');
        assert(({ 5: /This is the new address/, 6: /number of the descriptor/, 9: new RegExp('chooses configuration ' + b[2] + '\\.') })[b[1]].test(byte(3)), name + ': byte 3');
        if (b[1] === 6) assert(byte(4).includes(`Kind ${b[3]} describes ${b[3] === 1 ? 'the whole device' : 'a configuration'}`), name + ': byte 4');
        assert(most ? byte(7).includes(`up to ${most} bytes`) : byte(7).includes('No bytes follow'), name + ': the number of bytes');
        assert(all.some(t => more.address ? t.includes(`with address ${more.address}.`) : t.includes('address 0')), name + ': the address'); assert(tl.result.text.includes(b.map(HEX).join(' ') + ` to address ${more.address || 0}.`), name + ': the result');
        // The boxes under the picture hold the bits of the byte in the order of the wire, and the brackets over the wires name each byte.
        tl.steps.forEach((s, i) => { if (!s.byte) return; const shown = [...P.frame(tl, i, 1).left.matchAll(/<text x="[\d.]+" y="85"[^>]*>([01])</g)].map(m => m[1]).join(''); assert.equal(parseInt([...shown].reverse().join(''), 2), b[s.byte - 1], `${name}: the boxes at byte ${s.byte}`); assert(P.frame(tl, i, 1).right.includes(`>${HEX(b[s.byte - 1])}<`), `${name}: the bracket at byte ${s.byte}`); });
        same(plain(P.unused('usb', o)).sort(), ['key', 'shift'], name + ': a setting of the keyboard is on the screen'); count.messages++;
    }

    // ----- Named edges -----
    // A window that begins exactly at an edge draws two flat lines, and a reader looks for the edge that the sentence names.
    // Each line: the words, and the edges that they name as [wire, level after it, 'last' up to this step or 'next']. '*' stands for any wire or level.
    const EDGES = [
        [/(until |when )?\b(SCK|SCL|SWCLK|SCLK|TCK|CLK|LATCH) (rises|falls|rose)\b/gi, m => [[m[2], m[3] === 'falls' ? 0 : 1, m[1] ? 'next' : 'last']]],
        [/(?<!not )\braises (LATCH)\b/g, m => [[m[1], 1, 'last']]],
        [/\b(CS|SDATA) goes (low|high)\b/g, m => [[m[1], m[2] === 'low' ? 0 : 1, 'last']]],
        [/\bfirst edge of (SCK)\b/g, m => [[m[1], '*', 'next']]],
        [/\bThe line falls\b/g, () => [['TX', 0, 'last']]],
        [/\bwaits for it to fall\b/g, () => [['TX', 0, 'next']]],
        [/\bpulls? SDA low (?:at the same time )?while SCL is high\b/g, () => [['SDA', 0, 'last']]],
        [/\blets? go of SDA while SCL is high\b/g, () => [['SDA', 1, 'last']]],
        [/\bdrives SDA high and then low\b/g, () => [['SDA', 1, 'last'], ['SDA', 0, 'last']]],
        [/\bsets D− high\b/g, () => [['D−', 1, 'last']]],
        [/\b[Bb]oth wires (?:are|go) low\b/g, () => [['*', 0, 'last']]]
    ], SWAPS = [[/\b(One|Two|Three|Four|Five|Six|Seven|Eight) (?:more )?swaps?\b/, m => m[1]], [/\blevels swap (eight) times\b/, m => m[1]], [/\blevels swap[,.]/, () => 'one'], [/\bevery bit is a swap\b/, () => 'all']], NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
    function seen(tl, i, f, where) {
        const s = tl.steps[i], page = tl.pages[s.page], before = i ? tl.steps[i - 1].t : -1, levels = Object.fromEntries(tl.wires.map(w => [w.key, plain(M.levels(tl, w.key))])), changes = key => levels[key].flatMap((l, t) => t && l !== levels[key][t - 1] ? [[key, t, l]] : []);
        const want = [], find = (key, level, which) => {
            const list = (key === '*' ? Object.keys(levels) : [key]).flatMap(changes).filter(([, t, l]) => (level === '*' || l === level) && (which === 'next' ? t > s.t : t > before && t <= s.t)).sort((a, b) => a[1] - b[1]);
            assert(list.length, `${where}: "${f.sentence}" names an edge of ${key} that does not happen`);
            want.push(which === 'next' ? list[0] : list[list.length - 1]);
        };
        for (const [words, edges] of EDGES) for (const m of f.sentence.matchAll(words)) edges(m).forEach(e => find(...e));
        for (const [words, number] of SWAPS) {
            const m = words.exec(f.sentence); if (!m) continue;
            for (const key of ['D+', 'D−']) {
                const list = changes(key).filter(([, t]) => t > before && t <= s.t), n = number(m).toLowerCase();
                assert(n === 'all' ? list.length >= 8 : list.length === NUMBER.indexOf(n), `${where}: "${f.sentence}" and ${list.length} swaps of ${key}`);
                want.push(...list);
            }
            break;
        }
        assert(want.length || !/\b(rises|rising|rose|falls?|fell|swaps?|raises|edges?|goes (?:low|high))\b/.test(f.sentence), `${where}: this test cannot read which edge "${f.sentence}" names`);
        if (!want.length) return;
        // The upright pieces of the drawn lines, and the rows of the wires by their names.
        const upright = [...f.right.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)].map(m => m.slice(1, 5).map(Number)).filter(([a, b, c, d]) => a === c && Math.abs(b - d) >= 11), names = [...f.right.matchAll(/<text x="40" y="([\d.]+)"[^>]*>([^<]+)</g)];
        for (const [key, t] of want) {
            const x = 46 + (t - page.t0) * 270 / (page.t1 - page.t0), y = Number(names.find(m => m[2] === key)[1]);
            assert(upright.some(([a, b, , d]) => Math.abs(a - x) < 0.6 && Math.min(b, d) > y - 17 && Math.max(b, d) < y + 9), `${where}: the edge of ${key} in "${f.sentence}" is not in the picture`);
            count.edges++;
        }
    }

    // ----- The buttons of a page -----
    // A page lays a preset over the start values of its player. The message must still be the one that the button names.
    for (const [where, spec] of MOUNTS) {
        const { protocol, inputs, presets } = spec(P), shown = more => { const tl = P.build(protocol, Object.assign({}, P.DEFAULTS[protocol], more)); return JSON.stringify([tl.result.text, tl.steps.map((_, i) => P.frame(tl, i, 1))]); };
        for (const name of inputs && presets || []) assert(shown(Object.assign({}, inputs, P.PRESETS[protocol][name])) === shown(P.PRESETS[protocol][name]), `${where}: "${name}" keeps a setting from the start of the player`);
    }

    // ----- Pictures and sentences -----
    const cases = [];
    cases.push(['swd', { register: 'CTRL/STAT', value: 0x70000000 }], ['jtag', { kind: 'bypassed', id: 0x06413041 }]);
    for (const p of Object.keys(P.PRESETS)) for (const v of [{}, ...Object.values(P.PRESETS[p])]) cases.push([p, Object.assign({}, P.DEFAULTS[p], v)]);
    cases.push(['uart', { byte: 0x4B, parity: 'even', follow: true, error: -6 }], ['uart', { byte: 0x4B, error: 6 }], ['spi', { out: [0x9F], back: [0xEF], mode: 1 }], ['spi', { out: [0x9F], back: [0xEF], mode: 2 }], ['spi', { out: [0x9F], back: [0xEF], mode: 3, lsb: true }],
        ['shiftin', { pressed: Array.from(M.BUTTONS) }], ['i2c', { address: 0x48, kind: 'write', pointer: 1, data: 0x60 }], ['i2c', { address: 0x48, kind: 'read2', bytes: [0xE7, 0], stretch: 3 }], ['i2c', { address: 0x77, sensor: 0x77, kind: 'regread', tempC: -39.5 }]);
    // Every setting that a preset leaves on the screen, in pairs. The byte of SPI ends a preset, so the plain exchange covers it.
    const TRY = { id: [0, 0x7EF], rival: [1, 0x7EE], data: [0, 0xFF], known: [false], count: [1, 3], give: [8, 61], other: [0x10, 0x13, 0x92], sid: [0, 3, 14], place: [0, 0xFF], second: [true], alone: [true], register: ['CTRL/STAT', 'RDBUFF', 'SELECT'], answer: ['WAIT', 'FAULT'], flip: [true], goal: Array.from(M.STATES.slice(1)), chips: [1, 2], byte: [0, 0xFF], error: [-8, 5.5], parity: ['even', 'odd'], follow: [true], mode: [0, 1, 2, 3], lsb: [true], pressed: [[], Array.from(M.BUTTONS)], shift: [false, true], key: ['', 'Z', 'F6'], address: [8, 0x48, 119], tempC: [-40, 125], present: [false], stretch: [1, 3] };
    for (const p of Object.keys(P.CONTROLS)) for (const preset of [{}, ...Object.values(P.PRESETS[p])]) {
        const from = Object.assign({}, P.DEFAULTS[p], preset), hidden = plain(P.unused(p, from)), shown = Object.keys(P.CONTROLS[p]).filter(c => !hidden.includes(c) && c !== 'out0' && c !== 'back0');
        assert(shown.every(c => TRY[c]), p + ': a setting without values to try: ' + shown);
        const pairs = shown.flatMap((a, i) => TRY[a].flatMap(v => [{ [a]: v }, ...(quick ? [] : shown.slice(i + 1).flatMap(b => TRY[b].map(u => ({ [a]: v, [b]: u }))))]));
        for (const more of pairs) cases.push([p, Object.assign({}, from, more, 'error' in more ? { double: false } : {})]);
    }
    // When CS falls, the sentence names a first bit of the controller only in the modes that put it out then.
    for (const mode of [0, 1, 2, 3]) {
        const tl = P.build('spi', Object.assign({}, P.DEFAULTS.spi, { mode })), told = P.sentence(tl, tl.steps.findIndex(s => s.kind === 'select'));
        assert.equal(/(controller|Each end) puts its first bit/.test(told), mode === 0 || mode === 2, 'mode ' + mode + ' when CS falls: ' + told);
    }
    // When the controller reads at the falling edge, the sentence about MISO fits the wire just before and just after it.
    for (const mode of [1, 2]) for (const preset of [{}, ...Object.values(P.PRESETS.spi)]) {
        const tl = P.build('spi', Object.assign({}, P.DEFAULTS.spi, preset, { mode })), free = t => M.resolve(tl, 'MISO', t).state === 'floating';
        tl.steps.forEach((s, i) => {
            if (s.kind !== 'badController') return;
            const told = P.sentence(tl, i), before = free(s.t - 0.5), after = free(s.t), where = `mode ${mode}, t = ${s.t}: ${told}`;
            assert.equal(/begins to drive it/.test(told), before && !after, where); assert.equal(/nobody drives it/.test(told), before && after, where); assert.equal(/changes it/.test(told), !before, where);
        });
    }
    // A sensor that is not there reads nothing.
    {
        const tl = P.build('i2c', Object.assign({}, P.DEFAULTS.i2c, { present: false }));
        tl.steps.forEach((s, i) => { assert.notEqual(s.reader, 'tgt', 'a missing sensor reads a bit'); assert.doesNotMatch(P.sentence(tl, i), /sensor reads/); });
    }
    for (const more of [{ address: 0x49, rival: 0x48 }, { rival: 0x40 }, { present: false }]) assert.throws(() => P.build('i2c', Object.assign({}, P.DEFAULTS.i2c, P.PRESETS.i2c['Two controllers start together'], more)), /controller A/, 'a race that the sentences do not describe');
    for (const [p, inputs] of cases) {
        const tl = P.build(p, inputs), heights = new Set();
        tl.steps.forEach((s, i) => {
            const f = P.frame(tl, i, 1), where = `${p} ${JSON.stringify(inputs)} step ${i + 1}`;
            same(P.frame(tl, i, 1), f, where + ': not the same picture twice');
            for (const side of ['left', 'right']) assert.deepEqual(plain(faults(f[side])), [], `${where}, ${side} picture`);
            // The box of a chip and the marked digit in its cells. The console of the game controller stores a 1 for a button that pulls the wire to 0.
            const told = /aria-label="([^"]*)"/.exec(f.left)[1].replace(/\.$/, '').split('. ');
            for (const node of tl.nodes) {
                const at = (s.hot || {})[node.key], cell = at === undefined || at === null ? '' : s.cells[node.key][at];
                assert(at === undefined || at === null || cell !== '' && cell !== undefined, `${where}: ${node.label} has a mark on an empty cell`);
                if (cell !== '0' && cell !== '1' || s.kind === 'open') continue;              // 'open' marks the first button while the gamepad still reads LATCH
                const box = told.filter(q => q.startsWith(node.label + ' ') && (!/ on [A-Z]+$/.test(q) || q.endsWith(' on ' + s.wire))).join('. '), m = /(drives|reads) ([01])|(pulls low)|(lets go)/.exec(box), wire = String(M.resolve(tl, s.wire, s.t).level);
                assert(m, `${where}: the box of ${node.label} does not say what it does: "${box}"`);
                const says = m[2] || (m[3] ? '0' : '1');
                if (m[1] === 'reads') assert.equal(says, wire, `${where}: ${node.label} reads ${says} from a wire at ${wire}`);
                else if (m[1] === 'drives') assert.equal(says !== wire, !!s.flipped, `${where}: ${node.label} drives ${says}, and the wire is at ${wire}`);
                // At 'lost', the cell shows the own 1 of a chip that now reads a 0. This is the step in which it drops out.
                if (s.kind !== 'lost') assert.equal(says, p === 'shiftin' && m[1] === 'reads' ? String(1 - cell) : cell, `${where}: the box of ${node.label} says "${m[0]}", but the marked cell has ${cell}`);
                count.boxes++;
            }
            // A bit that noise flips leaves the sender with one level and arrives with the other.
            if (s.flipped) {
                const digit = phase => /r="7\.5"[^>]*\/><text[^>]*>([01])</.exec(P.frame(tl, i, phase).left)[1], wire = M.resolve(tl, s.wire, s.t).level;
                assert.deepEqual([digit(0.25), digit(0.75)], [String(1 - wire), String(wire)], where + ': the moving bit does not flip on its way');
                count.flipped++;
            }
            if (p === 'spmi') {
                const [clock] = driver(tl, 'SCLK', s.t), [data] = driver(tl, 'SDATA', s.t), title = data ? `the ${data === 'ctl' ? 'processor' : 'power chip'} drives SDATA` : clock ? 'nobody drives SDATA' : 'nobody drives the two wires';
                assert(labels(f.left).some(l => l.s === title), `${where}: the picture does not say "${title}"`);
                assert.equal((f.left.match(/data-mark="pulldown"/g) || []).length, 6, where + ': each of the two wires needs a resistor to ground');
            }
            // Two names in one row need a visible space between them.
            const words = labels(f.right).filter(l => /[a-z]{2}/i.test(l.s));
            for (const a of words) for (const b of words) if (a !== b && Math.abs(a.y1 - b.y1) < 1 && b.x1 >= a.x1) assert(b.x1 - a.x2 >= 3, `${where}: "${a.s}" and "${b.s}" run together`);
            // The time marker is a narrow box, which faults() does not measure.
            const pieces = (f.right.match(/<rect\b[^>]*data-mark="cursor"[^>]*>/g) || []).map(tag => ['x', 'y', 'width', 'height'].map(k => Number(new RegExp(` ${k}="([-\\d.]+)"`).exec(tag)[1])));
            assert(pieces.reduce((a, p) => a + p[3], 0) > 20, `${where}: the time marker does not reach the wires`);
            for (const [cx, cy, cw, ch] of pieces) assert.deepEqual(plain(labels(f.right).filter(l => cx + cw > l.x1 + 1 && cx < l.x2 - 1 && cy + ch > l.y1 + 1 && cy < l.y2 - 1).map(l => l.s)), [], `${where}: the time marker runs through a label`);
            seen(tl, i, f, where);
            assert(f.sentence && f.sentence.length <= 220 && !/undefined|NaN|null|[;–—]/.test(f.sentence), `${where}: "${f.sentence}"`);
            const half = P.frame(tl, i, 0.5), moving = ((half.left + half.right).match(/<g data-moving="">.*?<\/g>/g) || []).filter(g => g.includes('r="7.5"'));
            assert(!/undefined|NaN/.test(half.left + half.right), where + ' while moving');
            // The page moves the names of a picture out of the way of each other. A bit on its way needs its mark, or the names jump away from it and the picture grows.
            assert(!(half.left + half.right).replace(/<g data-moving="">.*?<\/g>/g, '').includes('r="7.5"'), where + ': the moving bit has no data-moving');
            assert(/data-mark="cursor"/.test(half.right) && !/data-mark="cursor"/.test(half.right.replace(/<g data-moving="">.*?<\/g>/g, '')), where + ': the time marker has no data-moving');
            const fixed = svg => (svg.replace(/<g data-moving="">.*?<\/g>/g, '').match(/<line\b[^>]*>/g) || []).join('');
            assert.equal(fixed(half.right), fixed(f.right), where + ': a wire that grows with the time marker has no data-moving');
            count.moving += moving.length;
            heights.add(/viewBox="0 0 320 ([\d.]+)"/.exec(f.right)[1] + '/' + /viewBox="0 0 320 ([\d.]+)"/.exec(f.left)[1]);
            count.steps++;
        });
        assert.equal(heights.size, 1, `${p}: the pictures change their height, so the buttons would jump`);
        const shots = P.capture(p, inputs, { tick: 1, unit: 'µs', every: p === 'uart' ? 200 : 8 });
        assert.equal(shots.length, tl.pages.length);
        shots.forEach(s => { assert.deepEqual(plain(faults(s)), [], p + ' capture'); assert(!/data-mark="sample"|>(ACK|START|STOP|D0)</.test(s), 'a capture gives the answer away'); });
    }
    assert(count.edges > (quick ? 4000 : 7500), `only ${count.edges} named edges were looked for`);
    assert(count.moving > 500, `only ${count.moving} moving bits were found`);
    assert(count.boxes > (quick ? 6000 : 12000) && count.flipped > 20, `only ${count.boxes} boxes and ${count.flipped} flipped bits were compared`);
    same(['4B', '0x4b', 'K', '0', 'zz', '123'].map(P.parseByte), [75, 75, 75, 0, null, null]);
    return count;
}

/* Runs in the page. While a bit and the time marker move, every drawing of them is a new picture, and the page places its digits and names anew each time.
   No picture may change its height on the way and no button may move. A digit or a name keeps its place while they move, and also from one step to the next.
   When the step is over, the time marker may not stand on a digit or a name.
   The clock of the page is in the hands of this check, 30 ms from one drawing to the next. So it sees the same drawings on every computer and in every run. */
async function everyDrawing() {
    const own = [window.requestAnimationFrame, window.cancelAnimationFrame], queue = new Map(), out = [], count = { steps: 0, drawings: 0, names: 0 };
    let clock = performance.now(), id = 0;
    performance.now = () => clock;
    window.requestAnimationFrame = f => { queue.set(++id, f); return id; };
    window.cancelAnimationFrame = n => queue.delete(n);
    const placed = async () => { for (let i = 0; i < 4; i++) await null; };      // the page places the names right after the new picture, before anything is shown
    for (const b of document.querySelectorAll('.bp')) {
        const next = [...b.querySelectorAll('.bp-bar button')].find(x => x.textContent === 'Next'), step = b.querySelector('.bp-count'), done = new Set();
        const sizes = () => [['the buttons', b.querySelector('.bp-bar').getBoundingClientRect().top - b.getBoundingClientRect().top], ...[...b.querySelectorAll('.ga-panel')].map((p, i) => [`picture ${i + 1}`, p.getBoundingClientRect().height])];
        const names = () => {
            const all = new Map();
            // The place in the drawing tells two equal digits apart. In the chart, the title tells its parts apart. The place on the page is where the reader sees them.
            // A name that turns bold gets wider. It stays at the end that its text-anchor holds.
            b.querySelectorAll('.ga-panel svg').forEach((s, i) => {
                const r = s.getBoundingClientRect(), part = i ? '' : ` of "${s.querySelector('text').textContent}"`;
                s.querySelectorAll('text').forEach(t => {
                    if (!t.textContent || t.closest('[data-moving]')) return;
                    const q = t.getBoundingClientRect(), x = { start: q.left, end: q.right }[t.getAttribute('text-anchor')] ?? (q.left + q.right) / 2;
                    all.set(`"${t.textContent}" at ${t.getAttribute('x')}, ${t.getAttribute('y')} in picture ${i + 1}${part}`, [x - r.left, q.top - r.top]);
                });
            });
            return all;
        };
        // A letter fills the middle of its box. A quarter of the height above and below it stays empty.
        const covered = () => { const texts = [...b.querySelectorAll('.ga-panel svg text')].filter(t => t.textContent && !t.closest('[data-moving]')).map(t => [t.textContent, t.getBoundingClientRect()]); return [...b.querySelectorAll('[data-mark="cursor"]')].flatMap(m => { const c = m.getBoundingClientRect(); return texts.filter(([, q]) => c.right > q.left + 0.5 && c.left < q.right - 0.5 && c.bottom > q.top + q.height / 4 && c.top < q.bottom - q.height / 4).map(([w]) => w); }); };
        const far = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]));
        for (const preset of [null, ...b.querySelectorAll('.bp-presets button')]) {
            if (preset) preset.click();
            await placed();
            const message = b.querySelector('.bp-result').textContent + step.textContent; if (done.has(message)) continue; done.add(message);
            const rest = sizes(); let before = names();
            while (!next.disabled) {
                const drawings = [], worst = new Map();
                next.click();
                for (;;) {
                    await placed();
                    sizes().forEach(([what, v], i) => { const d = v - rest[i][1]; if (Math.abs(d) >= 1 && Math.abs(d) > Math.abs(worst.get(what) || 0)) worst.set(what, d); });
                    drawings.push(names()); count.drawings++;
                    if (!queue.size) break;
                    clock += 30; const now = [...queue.values()]; queue.clear(); now.forEach(f => f(clock));
                }
                const where = `${b.parentElement.id}, ${preset ? preset.textContent : 'first message'}, ${step.textContent}`, after = drawings[drawings.length - 1];
                worst.forEach((d, what) => out.push(`${where}: ${what} jump${what === 'the buttons' ? '' : 's'} by ${d} px while the bit moves`));
                after.forEach((p, w) => { count.names++; const off = Math.max(...[before, ...drawings].map(d => d.has(w) ? far(d.get(w), p) : 0)); if (off >= 1) out.push(`${where}: ${w} moves by ${off.toFixed(1)} px`); });
                covered().forEach(w => out.push(`${where}: the time marker stands on "${w}"`));
                before = after; count.steps++;
            }
        }
    }
    [window.requestAnimationFrame, window.cancelAnimationFrame] = own; delete performance.now;
    return { out, count };
}
async function calm(app, address, widths = [390, 1043, 1280], lessons = ['20/lesson-15', '20/lesson-16', '20/lesson-17', '20/lesson-18', '20/lesson-19', '20/lesson-20', '20/lesson-21', '20/lesson-22', '35/lesson-01', '35/lesson-08', '36/lesson-05']) {
    const out = [], sum = { steps: 0, drawings: 0, names: 0 };
    await Promise.all(widths.map(async width => { for (const lesson of lessons) {
        const page = await app.newPage({ viewport: { width, height: 844 } });
        await page.goto(`${address}/index.html#module-${lesson}`);
        await page.waitForSelector('.bp .bp-play'); await page.waitForTimeout(400);
        const seen = await page.evaluate(everyDrawing);
        assert(seen.count.drawings > seen.count.steps * 10, `${lesson} at ${width} px: only ${seen.count.drawings} drawings of ${seen.count.steps} steps were looked at`);
        seen.out.forEach(s => out.push(`${width} px, ${s}`)); Object.keys(sum).forEach(k => { sum[k] += seen.count[k]; });
        await page.close();
    } }));
    return { out, sum };
}

async function browser() {
    const { chromium } = require('playwright'), http = require('http'), root = path.join(__dirname, '..');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }), lessons = [15, 16, 17, 18, 19, 20, 21, 22];
    try {
        const { out: jumps, sum } = await calm(app, `http://127.0.0.1:${server.address().port}`);
        assert.equal(jumps.length, 0, `${jumps.length} times something jumps while a bit moves: ` + jumps.slice(0, 8).join(' | '));
        assert(sum.steps > 3000 && sum.names > 150000, `only ${sum.steps} steps and ${sum.names} names were watched`);
        console.log(`Browser: ${sum.drawings} drawings of ${sum.steps} steps at three widths, and no picture, button, digit or name jumps while a bit and the time marker move`);
        // The page enlarges small letters and moves names apart. Each name on the TAP map has to stay in its box, at every step and also on a narrow phone.
        const { BusModels, BusPlayer } = load(SOURCE), states = plain(BusModels.STATES), out = []; let maps = 0;
        for (const width of [345, 390, 1010, 1043]) {
            const page = await app.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-20/lesson-19`);
            await page.waitForSelector('#jtag-player .bp-play');
            const player = page.locator('#jtag-player');
            for (const preset of Object.keys(BusPlayer.PRESETS.jtag)) {
                await player.getByRole('button', { name: preset, exact: true }).click();
                const last = Number(await player.locator('.bp-scrub').getAttribute('max'));
                for (let n = 0; n <= last; n++) {
                    await player.locator('.bp-scrub').fill(String(n));
                    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
                    const wrong = await player.evaluate((e, names) => {
                        const map = [...e.querySelectorAll('svg')].find(s => /^The TAP is in the state /.test(s.getAttribute('aria-label') || '')), boxes = map ? [...map.querySelectorAll('rect')].slice(0, 16) : [];
                        if (boxes.length !== 16) return ['no map with 16 boxes'];
                        return names.filter((name, i) => {
                            const t = [...map.querySelectorAll('text')].find(x => x.textContent === name); if (!t) return true;
                            const a = t.getBoundingClientRect(), b = boxes[i].getBoundingClientRect(), slack = a.height * 0.22;
                            return a.left < b.left - 1 || a.right > b.right + 1 || a.top + slack < b.top - 1 || a.bottom - slack > b.bottom + 1;
                        });
                    }, states);
                    wrong.forEach(name => out.push(`${name} at ${width} px, ${preset}, step ${n + 1}`)); maps++;
                }
            }
            await page.close();
        }
        assert(maps >= 620, 'only ' + maps + ' maps were looked at');
        assert.equal(out.length, 0, out.length + ' times a name left its box on the TAP map: ' + out.slice(0, 8).join(' | '));
        for (const width of [390, 1043, 1280]) for (const lesson of lessons) {
            const page = await app.newPage({ viewport: { width, height: 844 } }), where = `20-${lesson} at ${width} px`;
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-20/lesson-${lesson}`);
            await page.waitForSelector('.bp .bp-play');
            const state = () => page.evaluate(() => { const b = document.querySelector('.bp'); return { count: b.querySelector('.bp-count').textContent, play: b.querySelector('.bp-play').textContent, say: b.querySelector('.bp-say').textContent }; });
            const size = await page.evaluate(() => { const b = document.querySelector('.bp'); return { wide: document.documentElement.scrollWidth - innerWidth, small: Math.min(...[...b.querySelectorAll('svg text')].map(t => parseFloat(t.getAttribute('font-size')) * t.ownerSVGElement.getBoundingClientRect().width / t.ownerSVGElement.viewBox.baseVal.width)), low: Math.min(...[...b.querySelectorAll('.bp-bar button, .bp-chip')].map(x => x.getBoundingClientRect().height)) }; });
            assert(size.wide <= 0, `${where}: the page scrolls sideways by ${size.wide} px`);
            assert(size.small >= 9, `${where}: letters ${size.small.toFixed(1)} px high`);
            assert(size.low >= 32, `${where}: a button is only ${size.low} px high`);
            // The two pictures, the sentence and the buttons each need a place of their own, and a wide page shows the pictures side by side.
            const parts = await page.evaluate(() => [...document.querySelectorAll('.bp')].map(b => [...b.querySelector('.bp-stage').children].map(e => { const r = e.getBoundingClientRect(); return [e.className, r.left, r.top, r.right, r.bottom]; })));
            for (const all of parts) {
                assert.equal(all.length, 4, where + ': the player has other parts than this check knows');
                all.forEach((a, i) => all.slice(i + 1).forEach(b => assert(a[3] <= b[1] + 1 || b[3] <= a[1] + 1 || a[4] <= b[2] + 1 || b[4] <= a[2] + 1, `${where}: "${a[0]}" lies on "${b[0]}"`)));
                const [one, two] = all.filter(e => /ga-panel/.test(e[0]));
                assert.equal(Math.abs(one[2] - two[2]) < 2, width > 700, where + ': the two pictures are in the wrong order');
            }
            assert.match((await state()).count, /^Step 1 of /, where + ': the player must not start by itself');
            await page.locator('.bp').first().scrollIntoViewIfNeeded();
            const player = page.locator('.bp').first(), click = name => player.getByRole('button', { name, exact: true }).click();
            const top = () => page.evaluate(() => document.querySelector('.bp .bp-bar').getBoundingClientRect().top - document.querySelector('.bp').getBoundingClientRect().top), before = await top();
            await click('Next'); await click('Next');
            assert.match((await state()).count, /^Step 3 of /, where + ': Next');
            for (let n = 0; n < 400 && await player.getByRole('button', { name: 'Next', exact: true }).isEnabled(); n++) { await click('Next'); const now = await top(); assert(Math.abs(now - before) < 1, `${where}: the buttons jump by ${now - before} px at ${(await state()).count}`); }
            await player.locator('.bp-scrub').fill('2');
            assert.match((await state()).count, /^Step 3 of /, where + ': the slider of the steps');
            await click('Play'); await page.waitForTimeout(1700); await click('Pause');
            const after = await state(); assert(Number(/\d+/.exec(after.count)[0]) > 3 && after.play === 'Play', where + ': Play and Pause');
            await player.locator('.bp-scrub').focus(); await page.keyboard.press('ArrowRight');
            assert.equal(Number(/\d+/.exec((await state()).count)[0]), Number(/\d+/.exec(after.count)[0]) + 1, where + ': arrow key');
            await player.locator('.bp-chip:not([disabled])').last().click();
            assert.equal(await player.locator('.bp-chip[aria-current="step"]').count(), 1, where + ': one part is marked');
            await click('Back'); await click('Play');
            await page.evaluate(() => { const e = document.querySelector('.bp'); let box = e.parentElement; while (box && box.scrollHeight <= box.clientHeight + 5) box = box.parentElement; (box || document.scrollingElement).scrollTo(0, 99999); });
            await page.waitForTimeout(1500);
            assert.equal((await state()).play, 'Play', where + ': the player goes on while nobody sees it');
            await page.close();
        }
        // Every button in the text brings its player into view with the right message, or with the settings open.
        let buttons = 0;
        for (const width of [390, 1280]) for (const lesson of lessons) {
            const page = await app.newPage({ viewport: { width, height: 844 } });
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-20/lesson-${lesson}`);
            await page.waitForSelector('.bp .bp-play');
            for (let n = 0; n < await page.locator('[data-player]').count(); n++) {
                const button = page.locator('[data-player]').nth(n), id = await button.getAttribute('data-player'), preset = await button.getAttribute('data-preset'), step = await button.getAttribute('data-step') || '1', at = `20-${lesson} at ${width} px, button ${n + 1}`;
                await button.scrollIntoViewIfNeeded(); await button.click(); await page.waitForTimeout(900);
                // From the end of a long lesson, the smooth way up takes longer than that. Look when the page stands still.
                for (let last, still = 0, k = 0; still < 3 && k < 40; k++) { const top = await page.evaluate(id => document.getElementById(id).getBoundingClientRect().top, id); still = top === last ? still + 1 : 0; last = top; await page.waitForTimeout(100); }
                const seen = await page.evaluate(id => { const b = document.getElementById(id), r = b.querySelector('.bp-stage').getBoundingClientRect(), s = b.querySelector('.bp-settings'), t = s && s.getBoundingClientRect(); return { stage: r.top >= 0 && r.top < innerHeight - 100, open: !!s && s.open, settings: !!t && t.top >= 0 && t.top < innerHeight - 100 }; }, id);
                assert(await button.getAttribute('data-settings') !== null ? seen.open && seen.settings : seen.stage, `${at}: the player is not in view ${JSON.stringify(seen)}`);
                if (preset) {
                    const box = page.locator('#' + id), count = () => box.locator('.bp-count').innerText(), message = async () => [await box.locator('.bp-result').innerText(), (await count()).replace(/^Step \d+/, ''), await box.locator('.bp-strip').innerText()].join(' '), shown = await message();
                    assert((await count()).startsWith('Step ' + step + ' of '), `${at}: it opens at "${await count()}", not at step ${step}`);
                    await box.getByRole('button', { name: preset, exact: true }).click();
                    assert.equal(shown, await message(), at + ': another message');
                    assert((await count()).startsWith('Step 1 of '), at + ': the preset of the player does not begin at step 1');
                }
                buttons++;
            }
            await page.close();
        }
        assert(buttons >= 6 + 16 + 16, 'only ' + buttons + ' buttons in the lessons were tried');
        // A preset starts from the first settings again, also when the setting that was changed is hidden now.
        for (const [lesson, first, second] of [[16, 'One byte each way', 'Read the ID of a flash chip'], [17, 'A slow target', 'Read the temperature']]) {
            const page = await app.newPage({ viewport: { width: 1043, height: 844 } });
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-20/lesson-${lesson}`);
            await page.waitForSelector('.bp .bp-play');
            const player = page.locator('.bp').filter({ has: page.getByRole('button', { name: second, exact: true }) }).first(), choose = name => player.getByRole('button', { name, exact: true }).click(), text = () => player.locator('.bp-result').innerText();
            await choose(second); const fresh = [await text(), await player.locator('.bp-count').innerText()];
            await choose(first);
            await player.locator('.bp-settings > summary').click();
            if (lesson === 16) await player.getByLabel('Least significant bit first').check(); else await player.getByLabel('The target holds SCL low for').fill('3');
            assert.notEqual(await player.locator('.bp-count').innerText() + await text(), fresh[1] + fresh[0]);
            await choose(second);
            assert.deepEqual([await text(), await player.locator('.bp-count').innerText()], fresh, `20-${lesson}: "${second}" keeps a setting of the message before it`);
            await page.close();
        }
        for (const reducedMotion of ['reduce', 'no-preference']) {
        const page = await app.newPage({ viewport: { width: 390, height: 844 }, reducedMotion });
        await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-20/lesson-17`);
        await page.waitForSelector('.bp .bp-play');
        // A moving bit is drawn again for every frame. How many drawings does one click make? The page may resize the labels of a drawing, which makes no new one.
        const drawn = await page.evaluate(async () => {
            const box = document.querySelector('.bp'), next = [...box.querySelectorAll('button')].find(b => b.textContent === 'Next'), count = new Map();
            next.click(); await new Promise(r => setTimeout(r, 1000));
            new MutationObserver(list => list.forEach(m => { if ([...m.addedNodes].some(n => n.nodeName.toLowerCase() === 'svg')) count.set(m.target, (count.get(m.target) || 0) + 1); })).observe(box, { childList: true, subtree: true });
            next.click(); await new Promise(r => setTimeout(r, 1000));
            return Math.max(0, ...count.values());
        });
        if (reducedMotion === 'reduce') assert.equal(drawn, 1, `the bit still moves although the reader asked for less motion, ${drawn} drawings after one click`);
        else assert(drawn > 3, `the check does not notice a moving bit, ${drawn} drawings after one click`);
        await page.close();
        }
    } finally { await app.close(); server.close(); }
    console.log('Browser: eight lessons at 390, 1043 and 1280 px: size, places of the parts, buttons, Play, keys, pause off screen, reduced motion');
}

if (require.main === module) (async () => {
    const count = check(SOURCE);
    const planted = [
        ["const PACKETS = { IN: 0x69, SETUP: 0x2D,", "const PACKETS = { IN: 0x69, SETUP: 0xE1,", 'a request that begins with the name OUT', /USB request/],
        ["usbPacket(request ? 'tgt' : 'ctl', 2,", "usbPacket('ctl', 2,", 'a request that the computer confirms itself', /the wrong side drives/],
        ["6: 'the code for reading a descriptor'", "6: 'the code for choosing a configuration'", 'a request with the name of another one', /the code of the request/],
        ['most = v[6] + 256 * v[7];', 'most = v[7] + 256 * v[6];', 'a number that is read with its high byte first', /the number of bytes/],
        ["v[0] & 128 ? 'The bytes", "!(v[0] & 128) ? 'The bytes", 'an answer in the wrong direction', /the direction/],
        ['\'<g data-moving="">\' + circle(', "'<g>' + circle(", 'a moving bit that pushes the names of the picture away', /has no data-moving/],
        ['\'<g data-moving="">\' + marker', "'<g>' + marker", 'a time marker that pushes the digits aside', /the time marker has no data-moving/],
        ['\'<g data-moving="">\' + wire(', "'<g>' + wire(", 'a wire that pushes the digits aside while it grows', /a wire that grows with the time marker/],
        ["level: wire.rest, by };      // a resistor", "level: 1 - wire.rest, by };      // a resistor", 'a resistor that goes to the wrong side'],
        ['oddBit = list => 1 - countOnes(list) % 2', 'oddBit = list => countOnes(list) % 2', 'an even parity on I3C and SPMI'],
        ["ninth(i + 1 < bytes.length ? 1 : 0, ['tgt']", "ninth(i + 1 < bytes.length ? 0 : 1, ['tgt']", 'a ninth bit that announces the end too early'],
        ["winner = first.two < first.tgt ?", "winner = first.two > first.tgt ?", 'an address for the higher number'],
        ['key === winner || k < lostAt)', 'key === winner || k <= lostAt + 2)', 'a target that goes on after it has lost'],
        ["ninth(1, [], false, 'NACK', 'missing'", "ninth(1, [], true, 'NACK', 'missing'", 'an answer bit in push-pull that nobody drives'],
        ["ninth(0, ['tgt'], false, 'ACK', 'ack', { address });", "ninth(0, ['ctl'], false, 'ACK', 'ack', { address });", 'an ACK that the controller gives itself'],
        ["header(address, read, true, 'Address byte, '", "header(address, read, false, 'Address byte, '", 'a second header in open drain'],
        ["if (push || !level) put(tl, 'SDA', key", "put(tl, 'SDA', key", 'a chip that drives a 1 in open drain'],
        ['par = oddBit(seven);', 'par = 1 - oddBit(seven);', 'a wrong parity bit behind the new address'],
        ['level, t, t + 4); });', 'level, t + 2, t + 6); });', 'SDA changes in the middle of a clock'],
        ['off = up && step.push,', 'off = up && !step.push,', 'a resistor that is drawn on in push-pull'],
        ['command = bytes.length - 1;', 'command = bytes.length;', 'a wrong byte count in the SPMI command'],
        ['const level = here && good ? 1 : 0;', 'const level = here ? 1 : 0;', 'an ACK for a frame with a wrong parity'],
        ["if (by) put(tl, 'SDATA', by, 0, t, t + 2);", "if (by) put(tl, 'SDATA', by, 0, t, t + 4);", 'a bus park that does not let go'],
        ["put(tl, 'SCLK', 'ctl', 1, t, t + 2); put(tl, 'SCLK', 'ctl', 0, t + 2, t + 4);", "put(tl, 'SCLK', 'ctl', 0, t, t + 2); put(tl, 'SCLK', 'ctl', 1, t + 2, t + 4);", 'a clock that is upside down'],
        ['here = o.sid === own,', 'here = true,', 'a power chip that answers to every address'],
        ['t += 4; frame = [];', 't += 4;', 'a parity over more than one frame'],
        ["(s.good ? 'an odd number.' :", "(!s.good ? 'an odd number.' :", 'a sentence that calls an even number odd'],
        ["put(tl, 'SCLK', 'ctl', 0, 4, 12);", "put(tl, 'SCLK', 'ctl', 0, 0, 12);", 'a processor that drives SCLK on an idle bus'],
        ["field('idle', '', 'nobody', 4); t += 4;", "field('idle', '', 'nobody', 4); put(tl, 'SCLK', 'ctl', 0, t, t + 4); t += 4;", 'a processor that holds SCLK after the message'],
        ["[[14, yc, hold(C)], [px, yd, holds]].forEach(", '[[px, yd, holds]].forEach(', 'a picture of SPMI without the resistor of SCLK'],
        ["`drives ${step.flipped ? 1 - D.level : D.level}`", '`drives ${D.level}`', 'a box that says the flipped level for the sender'],
        ["ctl: pad(list.map(String))", "ctl: pad(bits.map(String))", 'cells of the sender with the flipped bit'],
        ["step.flipped && phase < 0.5 ? 1 - D.level : D.level", 'D.level', 'a bit that has flipped before it leaves'],
        ["place >= 0 && place < 8 ? 7 : null", '7', 'a UART sender that marks a data bit during its start bit'],
        ['place = t < (1 + size * sent.length) * B ? Math.floor(t / B - 1) % size - 1 : 8;', 'place = Math.floor(t / B - 1) % size - 1;', 'a UART sender that goes on after its last byte'],
        ['return flip ? r ^ 0x4599 : r;', 'return flip ? r ^ 0x4591 : r;', 'a CRC with a wrong divisor'],
        ['if (run === 5) { last = 1 - last; run = 1; out.push(', 'if (run === 6) { last = 1 - last; run = 1; out.push(', 'a stuff bit after six equal bits'],
        ['if (run === 5) { last = 1 - last; run = 1; out.push(', 'if (run === 5) { last = 1 - last; run = 0; out.push(', 'a stuff bit that does not count for the next run'],
        ['const answer = alone ? [] : here.map(n => n.key).filter(k => k !== winner);', 'const answer = alone ? [] : here.map(n => n.key).filter(k => k !== loser);', 'an ACK from the sender of the frame'],
        ["const winner = two && o.rival < o.id ? 'two' : 'ctl'", "const winner = two && o.rival > o.id ? 'two' : 'ctl'", 'a race that the higher identifier wins'],
        ['two && i < lostAt ? [winner, loser] : [winner], lost:', 'two && other[i].v === 0 ? [winner, loser] : [winner], lost:', 'a node that goes on sending after it has lost'],
        ['text: String(c.v), stuff: !!c.stuff });', 'text: String(c.v), stuff: false });', 'stuff bits without a mark'],
        ["tail('flag', 6, [winner], [winner]);", "tail('flag', 5, [winner], [winner]);", 'an error flag of five bits'],
        ["add('IDE', [0]);", "add('IDE', [1]);", 'a short identifier that is announced as a long one'],
        ["(s.answer.length ? 'Every receiver counts too", "(s.kind ? 'Every receiver counts too", 'receivers that are not there'],
        ['bit(o.value === undefined ? reg.value : o.value, i))', 'bit(o.value === undefined ? reg.value : o.value, 31 - i))', 'SWD data with the highest bit first'],
        ['request = [1, ...body, even(body), 0, 1]', 'request = [1, ...body, 1 - even(body), 0, 1]', 'a wrong parity bit in the SWD request'],
        ['bit(reg.address, 2), bit(reg.address, 3)]', 'bit(reg.address, 3), bit(reg.address, 2)]', 'swapped address bits in the SWD request'],
        ['{ t0: c(k) - 2, t1: c(k) + 2 }', '{ t0: c(k) - 4, t1: c(k) }', 'an SWD target that answers without a turnaround'],
        ['WAIT: [0, 1, 0], FAULT: [0, 0, 1]', 'WAIT: [0, 0, 1], FAULT: [0, 1, 0]', 'swapped WAIT and FAULT'],
        ['first = read ? 14 : 15', 'first = 14', 'an SWD write without a second turnaround'],
        ["alwaysOk(o.register) ? 'OK' : ", '', 'a target that answers WAIT to a read of the ID code'],
        ["field('parity ' + parity, String(parity), by", "send(by, p, parity ? 1 : 1, 'x'); field('parity ' + parity, String(parity), by", 'an SWD parity bit that is always 1'],
        ["'Exit2-DR': ['Shift-DR', 'Update-DR']", "'Exit2-DR': ['Pause-DR', 'Update-DR']", 'a wrong arrow out of Exit2-DR'],
        ["'Select-DR': ['Capture-DR', 'Select-IR']", "'Select-DR': ['Select-IR', 'Capture-DR']", 'swapped arrows out of Select-DR'],
        ["put(tl, 'TDO', 'tgt', tdo, c(n), c(n + 1));", "put(tl, 'TDO', 'tgt', tdo, c(n) + 2, c(n + 1) + 2);", 'TDO changes when TCK rises'],
        ["reg === 'IR' ? [1, 0, 0, 0]", "reg === 'IR' ? [0, 0, 0, 1]", 'a wrong pattern out of the instruction register'],
        ["x.ir === 'BYPASS' ? [0]", "x.ir === 'BYPASS' ? [0, 0]", 'a bypass register with two bits'],
        ['chips.slice().reverse().flatMap', 'chips.flatMap', 'a chain in the wrong order'],
        ['const here = phase < 1 ? step.from : step.to;', 'const here = step.from;', 'a map that marks the state before the clock'],
        ["pts: [[R, 57], [226, 57]]", "pts: [[R, 57], [226, 88]]", 'an arrow of the map that ends in the wrong place'],
        ['data = range(8).map(i => bit(v, i)), ones', 'data = range(8).map(i => bit(v, 7 - i)), ones', 'a UART that sends the highest bit first'],
        ["s.mode === 1 ? 'The target puts its first bit on MISO.' : ", '', 'a first bit of the controller that mode 1 does not send yet'],
        ["starts: mode === 1 ? backBits[k] === null", "starts: mode !== 0 ? backBits[k] === null", 'a target that begins to drive MISO one pulse too early'],
        ["const deaf = absent && to === 'tgt'", 'const deaf = false', 'a missing sensor that reads the bits'],
        ['const at = n => edge * B + (n + 0.5) * B / rate', 'const at = n => edge * B + n * B / rate', 'a UART receiver that reads at the edge of a bit'],
        ["(parity === 'odd' ? 1 : 0)) % 2] : [])", "(parity === 'odd' ? 0 : 1)) % 2] : [])", 'a wrong parity bit'],
        ['const mode = o.mode || 0, idle = mode >> 1, late = mode & 1', 'const mode = o.mode || 0, idle = 0, late = 0', 'SPI modes that all look like mode 0'],
        ["k === n - 1 ? end + 2 : shows(k + 1)); });", "k === n - 1 ? tl.ticks : shows(k + 1)); });", 'a target that drives MISO after CS has gone high'],
        ['if (ack) put(tl, \'SDA\', to, 0, t, t + 4);', 'if (ack) put(tl, \'SDA\', by, 0, t, t + 4);', 'an ACK from the sender of the byte'],
        ["send(w | 1, 'ctl', 'tgt', present, hex(w | 1) + ' read'", "send(w, 'ctl', 'tgt', present, hex(w | 1) + ' read'", 'a read without the read bit'],
        ['if (!b) put(tl, \'SDA\', by, 0, t, t + 4);', 'if (!b) put(tl, \'SDA\', by, 0, t + 2, t + 6);', 'SDA changes while SCL is high'],
        ['if (!b) put(tl, \'SDA\', by, 0, t, t + 4);', 'put(tl, \'SDA\', by, b, t, t + 4);', 'a chip that drives a 1 on an open-drain wire'],
        ['return [raw >> 4, (raw & 15) << 4];', 'return [(raw & 15) << 4, raw >> 4];', 'swapped temperature bytes'],
        ["page(t - 16, 'The target holds SCL low');", "page(t - 16, 'The target holds SCL low'); tl.pages[tl.pages.length - 1].t1 += 4 * stretch;", 'a page that gets longer with the setting'],
        ["letterOf(tl, r), { size: 10", "letterOf(tl, r), { size: 8", 'letters that are too small for a phone'],
        ["if (run === 6) send(0, { part, n, stuff: true });", "if (run === 7) send(0, { part, n, stuff: true });", 'an extra 0 after seven ones'],
        ["if (run === 6) send(0, { part, n, stuff: true });", "if (run === 6) send(0, { part, n });", 'an extra 0 without a mark'],
        ["if (!v) state = state === 'J' ? 'K' : 'J';", "if (v) state = state === 'J' ? 'K' : 'J';", 'a 1 that swaps the levels'],
        ["lowFirst = (v, n) => range(n).map(i => bit(v, i));", "lowFirst = (v, n) => range(n).map(i => bit(v, n - 1 - i));", 'the highest bit first'],
        ["return range(n).map(i => bit(end ^ top, n - 1 - i));", "return range(n).map(i => bit(end, n - 1 - i));", 'check bits that are not inverted'],
        ["return range(n).map(i => bit(end ^ top, n - 1 - i));", "return range(n).map(i => bit(end ^ top, i));", 'check bits with the lowest one first'],
        ["return flip ? r ^ poly : r; }, top);", "return flip ? r ^ poly : r; }, 0);", 'check bits that start from zeros'],
        ["['SE0', 'SE0', 'J'].forEach(", "['SE0', 'J', 'J'].forEach(", 'an end mark of one bit time'],
        ["STATE = { J: [0, 1], K: [1, 0], SE0: [0, 0] }", "STATE = { J: [1, 0], K: [0, 1], SE0: [0, 0] }", 'swapped levels'],
        ["{ key: 'D+', rest: 0 }, { key: 'D−', rest: 1 }", "{ key: 'D+', rest: 1 }, { key: 'D−', rest: 0 }", 'the resistor on the wrong wire'],
        ["DATA1: 0x4B,", "DATA1: 0xBB,", 'a name without its opposite'],
        ["checkBits(where, 5, 0x05)", "checkBits(where, 5, 0x09)", 'a wrong divisor for the question'],
        ["E: 0x08, Q: 0x14,", "E: 0x14, Q: 0x08,", 'swapped codes of two keys'],
        ["o.shift ? 2 : 0", "o.shift ? 32 : 0", 'the Shift key of the other hand'],
        ["FIRST_BYTE = ['left Ctrl', 'left Shift',", "FIRST_BYTE = ['left Shift', 'left Ctrl',", 'swapped names in the first byte'],
        ["COUNT = ['no', 'one', 'two', 'three', 'four',", "COUNT = ['no', 'one', 'two', 'four', 'three',", 'a wrong number of swaps in a sentence'],
        ["worth = places.map(i => 2 ** i)", "worth = places.map(i => 2 ** (7 - i))", 'a sentence with the values from the other end'],
        ["places = s.bytes.map(b => b - 2)", "places = s.bytes.map(b => b - 1)", 'a wrong number of a free place'],
        ["c.v ? 'no swap, so the bit is 1' : 'a swap, so the bit is 0'", "c.v ? 'a swap, so the bit is 1' : 'no swap, so the bit is 0'", 'a picture with the rule upside down'],
        ["fill(whole ? 'pause 2' : 'pause');", "", 'a receipt without a pause before it'],
        ["{ shift: false, key: 'F6' }", "{ key: 'F6' }", 'a button that keeps Shift pressed'],
        ["if (again) page(t - 4, '', t + 4); else page(t, '');", "page(t, '');", 'a window of I3C that begins at the edge of its START', /the edge of SDA in .* is not in the picture/],
        ["starts.push(cells.length - 1 + (part ? packet.findIndex(c => c.part === part) : 0));", "starts.push(cells.length + (part ? packet.findIndex(c => c.part === part) : -1));", 'a window of USB that begins at the first swap of its part', /the edge of D. in .* is not in the picture/],
        ["'SCK falls for the last time.", "'SCK rises for the last time.", 'a sentence that names the wrong edge', /names an edge of SCK that does not happen/],
        ["if (step.whole) while (tl.bits[end].part === 'end') end--;", "", 'boxes that are empty at the end mark', /the boxes hold/],
        ["its answer within 6.5 bit times.", "its answer within 7.5 bit times.", 'a pause that counts one bit time twice', /the limit for the answer/],        ['end = y - 5;', 'end = y + 20;', 'a time marker behind the names'],
        ['if (near) gaps.push([here + 3, here + 18]);', '', 'a time marker behind the digit that was read'],
        ['This NACK means that no chip has answered.', 'This NACK comes from undefined.', 'a sentence with a hole'],
        ['const present = !absent && o.address === own', 'const present = !absent', 'a sensor that answers to every address'],
        ["(s.own === null ? '' : ` ${cap(who(tl, 'tgt'))} has the address ${hex(s.own)}.`)", "''", 'a missing answer without the address of the sensor'],
        ["if (to === 'Update-IR' && kind === 'walk')", 'if (false)', 'a map that keeps the old instruction'],
        ["' The TAP has loaded the pattern 0001,", "' The TAP has loaded the pattern 1110,", 'the old instruction on TDO'],
        ["s.from === 'Capture-IR' && s.to === 'Shift-IR' ?", "s.from === 'Capture-IR' ?", 'a pattern on TDO outside the shift state'],
        ['held: 1, k', 'k', 'a picture without the level that the probe reads'],
        ["t1: c(13) + 2, low: 1 });", 't1: c(13) + 2, low: 0 });', 'two names that run together'],
        ["step.flipped && w.key === step.wire ? 1 - now.level : now.level", 'now.level', 'a target that drives the flipped bit'],
        ["(v.names ? ['back0', 'lsb'] : [])", "[]", null],
        ["BUTTONS = ['A', 'B', 'Select', 'Start'", "BUTTONS = ['A', 'B', 'Start', 'Select'", null],
        ['if (rivalLow) put(tl, \'SDA\', \'two\', 0, t, t + 4);', 'if (other && !other[k]) put(tl, \'SDA\', \'two\', 0, t, t + 4);', 'a controller that goes on after it has lost'],
        ["put(tl, 'SCL', 'ctl', 0, down, hold ? down + 2 : up);", "put(tl, 'SCL', 'ctl', 0, down, up);", 'a controller that holds SCL during the wait of the target']
    ];
    let refused = 0;
    for (const [from, to, why, told] of planted) {
        assert.equal(SOURCE.split(from).length, 2, 'planted mistake not found once: ' + from);
        if (why === null && to === '[]') { assert(plain(load(SOURCE).BusPlayer.unused('spi', load(SOURCE).BusPlayer.PRESETS.spi['Read the ID of a flash chip'])).includes('lsb'), 'a flash chip has a fixed bit order'); continue; }
        if (why === null) { same(load(SOURCE.replace(from, () => to)).BusModels.BUTTONS.slice(2, 4), ['Start', 'Select']); assert.match(SOURCE, /'A', 'B', 'Select', 'Start', 'Up', 'Down', 'Left', 'Right'/, 'order of the buttons'); continue; }
        assert.throws(() => check(SOURCE.replace(from, () => to), { quick: true }), told, 'not refused: ' + why);
        refused++;
    }
    console.log(`Bus player: ${count.messages} messages read back by separate decoders, ${count.steps} steps drawn and described, ${count.boxes} boxes compared with their cells, ${count.edges} named edges found in their pictures, ${refused} planted mistakes refused`);
    if (process.argv.includes('--browser')) await browser();
})().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
module.exports = { check, calm };
