'use strict';
// Decoders for the bus player, written without looking at how assets/bus-player.js makes its signals.
// They get one array of levels per wire and nothing else: no fields, no steps, no names of drivers.
// null is a wire that nobody drives.

const changes = (wire, t) => t > 0 && wire[t] !== wire[t - 1];

/* bitTime is the length of a bit of the sender in ticks, rate the speed of the receiver's clock (1 = the same). */
function uart(tx, bitTime, rate, parity) {
    const bytes = [], errors = [], own = bitTime / rate, frame = parity === 'none' ? 9 : 10;
    let t = 1;
    while (t < tx.length) {
        if (!(tx[t - 1] === 1 && tx[t] === 0)) { t++; continue; }
        const look = k => { const at = Math.floor(t + own / 2 + k * own); return at < tx.length ? tx[at] : 1; };
        if (look(0) !== 0) { t++; continue; }
        let value = 0, ones = 0;
        for (let k = 1; k <= 8; k++) if (look(k)) { value += 2 ** (k - 1); ones++; }
        if (parity !== 'none' && (ones + look(9)) % 2 !== (parity === 'odd' ? 1 : 0)) errors.push('parity');
        if (look(frame) === 1) bytes.push(value); else errors.push('framing');
        t = Math.floor(t + own / 2 + frame * own);      // from the read of the stop bit on, a falling edge may start the next byte
    }
    return { bytes, errors };
}

/* Reads one wire on the edge that a mode asks for. A read at the moment of a change counts as unsafe. */
function spi(wires, mode, lsbFirst, name) {
    const { CS, SCK } = wires, wire = wires[name], bits = [], rising = mode === 0 || mode === 3;
    let unsafe = 0, clocks = 0;
    for (let t = 1; t < SCK.length; t++) {
        if (CS[t] || CS[t - 1]) continue;
        if (SCK[t] === 1 && SCK[t - 1] === 0) clocks++;
        if (SCK[t] === SCK[t - 1] || (SCK[t] === 1) !== rising) continue;
        if (changes(wire, t) || (t + 1 < wire.length && changes(wire, t + 1))) unsafe++;
        bits.push(wire[t]);
    }
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
        const eight = bits.slice(i, i + 8);
        if (lsbFirst) eight.reverse();
        bytes.push(eight.includes(null) ? null : parseInt(eight.join(''), 2));
    }
    return { bytes, bits, unsafe, clocks };
}

/* Buttons of a game controller: after LATCH has fallen, read DATA before each rising edge of CLK. */
function shiftin({ LATCH, CLK, DATA }) {
    const out = [];
    let open = false;
    for (let t = 1; t < CLK.length; t++) {
        if (LATCH[t - 1] === 1 && LATCH[t] === 0) open = true;
        if (open && CLK[t - 1] === 0 && CLK[t] === 1 && out.length < 8) out.push(DATA[t - 1] === 0);
    }
    return out;
}

/* START and STOP are changes of SDA while SCL is high. Everything else is read when SCL rises. */
function i2c({ SCL, SDA }) {
    const messages = [], stray = [];
    let now = null, bits = [], pulses = 0;
    for (let t = 1; t < SCL.length; t++) {
        const high = SCL[t] === 1 && SCL[t - 1] === 1;
        if (high && SDA[t - 1] === 1 && SDA[t] === 0) {
            if (bits.length % 9 > 1) stray.push(t);
            now = { bytes: [], acks: [] }; messages.push(now); bits = [];
        } else if (high && SDA[t - 1] === 0 && SDA[t] === 1) {
            if (bits.length % 9 > 1) stray.push(t);
            if (now) now.stopped = true;
            now = null; bits = [];
        } else if (SCL[t - 1] === 0 && SCL[t] === 1 && now) {
            bits.push(SDA[t]);
            if (bits.length % 9 === 0) {
                const nine = bits.slice(-9);
                now.bytes.push(parseInt(nine.slice(0, 8).join(''), 2));
                now.acks.push(nine[8] === 0);
                pulses += 9;
            }
        }
    }
    return { messages, stray, pulses };
}

/* CAN, read from the bus alone. Each falling edge sets the clock of the receiver again, and each bit is read in its middle.
   The check bits are the remainder of a long division on paper, not a shift register. */
function can(bus, bitTime) {
    const bits = [], first = bus.findIndex((v, t) => t > 0 && v === 0 && bus[t - 1] === 1), frames = [];
    for (let edge = first, k = 0, last = first; first >= 0; k++) {
        const t = Math.floor(edge + (k + 0.5) * bitTime);
        for (let s = last + 1; s <= t && s < bus.length; s++) if (bus[s] === 0 && bus[s - 1] === 1) { edge = s; k = 0; }
        const at = Math.floor(edge + (k + 0.5) * bitTime);
        if (at >= bus.length) break;
        bits.push(bus[at]); last = at;
    }
    const number = list => list.reduce((a, b) => a * 2 + b, 0);
    const remainder = list => {
        const work = [...list, ...Array(15).fill(0)], divisor = [15, 14, 10, 8, 7, 4, 3, 0].reduce((d, p) => { d[15 - p] = 1; return d; }, Array(16).fill(0));
        for (let i = 0; i < list.length; i++) if (work[i]) divisor.forEach((d, j) => { work[i + j] ^= d; });
        return number(work.slice(list.length));
    };
    for (let i = 0; i < bits.length; ) {
        if (bits[i] !== 0) { i++; continue; }
        const frame = { start: i, stuffed: [] }, plain = [];
        let need = 19, equal = 0, before = null;
        // One bit more than needed is looked at, because five equal bits at the very end are followed by a stuff bit too.
        for (; i < bits.length && (plain.length < need || equal === 5); i++) {
            const b = bits[i];
            if (equal === 5) {
                if (b === before) { frame.error = 'stuff'; break; }
                frame.stuffed.push(i); equal = 1; before = b;
                continue;
            }
            equal = b === before ? equal + 1 : 1; before = b;
            plain.push(b);
            if (plain.length === 19) need = 34 + 8 * Math.min(8, number(plain.slice(15)));
        }
        frames.push(frame);
        if (plain.length < need) { frame.error = frame.error || 'cut'; while (i < bits.length && bits[i] === 0) i++; continue; }
        Object.assign(frame, { id: number(plain.slice(1, 12)), remote: plain[12] === 1, long: plain[13] === 1, length: number(plain.slice(15, 19)), data: [], crc: number(plain.slice(-15)) });
        for (let k = 19; k < need - 15; k += 8) frame.data.push(number(plain.slice(k, k + 8)));
        frame.good = remainder(plain.slice(0, -15)) === frame.crc;
        frame.delimiter = bits[i]; frame.acked = bits[i + 1] === 0;
        i += 2;
        const from = i;
        while (i < bits.length && bits[i] === (frame.acked ? 1 : 0)) i++;
        if (frame.acked) frame.rest = i - from; else frame.flag = i - from;
        if (!frame.acked) { const again = i; while (i < bits.length && bits[i] === 1) i++; frame.rest = i - again; }
    }
    return { bits, frames };
}

module.exports = { can, uart, spi, shiftin, i2c };

/* The level just before every rising edge of a clock, and the time of that edge. */
function clocked(clock, wire) {
    const out = [];
    for (let t = 1; t < clock.length; t++) if (clock[t - 1] === 0 && clock[t] === 1) out.push({ t, v: wire[t - 1] });
    return out;
}

/* SWD: everything counts in rising edges of SWCLK. A recording with real levels has no null, so gaps are only counted here. */
function swd({ SWCLK, SWDIO }) {
    const list = clocked(SWCLK, SWDIO), requests = [], errors = [];
    const v = i => i < list.length ? list[i].v : null, odd = (from, n) => { let ones = 0; for (let i = from; i < from + n; i++) if (v(i) === 1) ones++; return ones % 2; };
    let i = 0;
    while (i < list.length) {
        if (v(i) !== 1) { i++; continue; }
        const r = { start: i, at: list[i].t, port: v(i + 1) ? 'AP' : 'DP', read: v(i + 2) === 1, address: 4 * v(i + 3) + 8 * v(i + 4), byte: 0, open: [v(i + 8)] };
        for (let k = 0; k < 8; k++) r.byte += v(i + k) * 2 ** k;
        if (odd(i + 1, 5)) errors.push('request parity');
        if (v(i + 6) !== 0) errors.push('stop');
        if (v(i + 7) !== 1) errors.push('park');
        const code = [v(i + 9), v(i + 10), v(i + 11)];
        r.ack = code.includes(null) ? 'none' : { 100: 'OK', '010': 'WAIT', '001': 'FAULT' }[code.join('')] || 'protocol error';
        i += 12;
        if (r.ack === 'OK') {
            if (!r.read) r.open.push(v(i++));
            r.data = 0;
            for (let k = 0; k < 32; k++) r.data += v(i + k) * 2 ** k;
            r.parityOk = odd(i, 33) === 0;
            i += 33;
            if (r.read) r.open.push(v(i++));
        } else if (r.ack === 'WAIT' || r.ack === 'FAULT') r.open.push(v(i++));
        else i = list.length;
        r.clocks = i - r.start;
        requests.push(r);
    }
    return { requests, errors };
}

/* JTAG: the state is followed with the rules of the two columns. A start that nobody knows is the list of all states. */
const ROW0 = { capture: 'shift', shift: 'shift', exit1: 'pause', pause: 'pause', exit2: 'shift' }, ROW1 = { capture: 'exit1', shift: 'exit1', exit1: 'update', pause: 'exit2', exit2: 'update' };
function nextState(s, tms) {
    if (s === 'reset') return tms ? 'reset' : 'idle';
    if (s === 'idle') return tms ? 'DR select' : 'idle';
    const [column, row] = s.split(' ');
    if (row === 'select') return !tms ? column + ' capture' : column === 'DR' ? 'IR select' : 'reset';
    if (row === 'update') return tms ? 'DR select' : 'idle';
    return column + ' ' + (tms ? ROW1 : ROW0)[row];
}
const EVERY_STATE = ['reset', 'idle', ...['DR', 'IR'].flatMap(c => ['select', 'capture', 'shift', 'exit1', 'pause', 'exit2', 'update'].map(r => c + ' ' + r))];
function jtag({ TCK, TMS, TDI, TDO }, start) {
    const tms = clocked(TCK, TMS), tdi = clocked(TCK, TDI), tdo = clocked(TCK, TDO), scans = [], states = [], stray = [];
    let could = start ? [start] : EVERY_STATE.slice(), scan = null, known = start ? 0 : null;
    tms.forEach((k, n) => {
        const here = could.length === 1 ? could[0] : '?', shifting = / shift$/.test(here);
        if (shifting) {
            if (!scan) { scan = { register: here.slice(0, 2), in: [], out: [], first: n }; scans.push(scan); }
            scan.in.push(tdi[n].v); scan.out.push(tdo[n].v);
        } else if (here !== '?') { if (/ update$/.test(here)) scan = null; if (tdo[n].v !== null) stray.push(n); }
        could = [...new Set(could.map(s => nextState(s, k.v)))];
        if (known === null && could.length === 1) known = n + 1;
        states.push(could.length === 1 ? could[0] : '?');
    });
    return { scans, states, stray, known };
}
const number = bits => bits.reduce((sum, b, i) => sum + b * 2 ** i, 0);

Object.assign(module.exports, { swd, jtag, nextState, number });

/* The highest bit comes first on I3C and SPMI. */
const highFirst = bits => bits.reduce((sum, b) => 2 * sum + b, 0), oddOnes = bits => bits.reduce((sum, b) => sum + b, 0) % 2 === 1;

/* I3C, from ST AN5879, pages 4, 13, 14 and 17. START and STOP are those of I2C, and every bit is read when SCL rises.
   The place decides about the ninth bit: ACK after an address, odd parity after a written byte, "more follows" after
   a read byte. After the command 0x07 and a header 0x7E with read come 64 bits without a ninth one, then the new
   address, its parity and an ACK. */
function i3c({ SCL, SDA }) {
    const parts = [], stray = [];
    let now = null, bits = [], assigning = false, stopped = false;
    for (let t = 1; t < SCL.length; t++) {
        if (SCL[t] === 1 && SCL[t - 1] === 1 && SDA[t] !== SDA[t - 1]) {
            if (bits.length > 1) stray.push(t);
            bits = [];
            if (SDA[t] === 0) { now = { stage: 'address', bytes: [], ninth: [], good: [] }; parts.push(now); } else { stopped = true; assigning = false; now = null; }
            continue;
        }
        if (!now || SCL[t - 1] !== 0 || SCL[t] !== 1) continue;
        bits.push(SDA[t]);
        if (now.stage === 'over' || bits.length < (now.stage === 'assign' ? 73 : 9)) continue;
        if (now.stage === 'address') {
            now.address = highFirst(bits.slice(0, 7)); now.read = bits[7] === 1; now.acked = bits[8] === 0;
            now.stage = !now.acked ? 'over' : !now.read ? 'write' : assigning && now.address === 0x7E ? 'assign' : 'read';
        } else if (now.stage === 'assign') {
            now.assigned = { number: highFirst(bits.slice(0, 48)), bcr: highFirst(bits.slice(48, 56)), dcr: highFirst(bits.slice(56, 64)), address: highFirst(bits.slice(64, 71)), good: oddOnes(bits.slice(64, 72)), taken: bits[72] === 0 };
            now.stage = 'over';
        } else {
            now.bytes.push(highFirst(bits.slice(0, 8))); now.ninth.push(bits[8]);
            if (now.stage === 'write') { now.good.push(oddOnes(bits)); if (now.address === 0x7E && now.bytes.length === 1) assigning = now.bytes[0] === 0x07; }
            else if (bits[8] === 0) now.stage = 'over';
        }
        bits = [];
    }
    parts.forEach(p => { delete p.stage; });
    return { parts, stray, stopped };
}

/* SPMI, from Figure 8-49 of the TPS6594-Q1 data sheet and the command codes in spmi.h of Linux. A message starts with
   a pulse on SDATA while SCLK stays low. Every bit is read at the moment when SCLK falls. */
function spmi({ SCLK, SDATA }) {
    const messages = [];
    let now = null;
    for (let t = 1; t < SCLK.length; t++) {
        if (SCLK[t] === 0 && SCLK[t - 1] === 0 && SDATA[t - 1] === 1 && SDATA[t] === 0) { now = []; messages.push(now); }
        else if (now && SCLK[t - 1] === 1 && SCLK[t] === 0) now.push(SDATA[t - 1]);
    }
    return { messages: messages.map(bits => {
        const command = highFirst(bits.slice(4, 12)), m = { target: highFirst(bits.slice(0, 4)), command, data: [], parity: [oddOnes(bits.slice(0, 13))], clocks: bits.length };
        let i = 13, count;
        const frame = () => { const nine = bits.slice(i, i + 9); i += 9; m.parity.push(nine.length === 9 && oddOnes(nine)); return highFirst(nine.slice(0, 8)); };
        if (command < 0x10) { m.kind = 'extended write'; m.register = frame(); count = command % 16 + 1; }
        else if (command >= 0x40 && command < 0x60) { m.kind = 'write'; m.register = command % 32; count = 1; }
        else { m.kind = 'other'; count = 0; }
        while (count-- > 0) m.data.push(frame());
        m.answer = bits[i + 1]; m.rest = bits.length - i;           // bus park, answer, bus park
        return m;
    }) };
}

Object.assign(module.exports, { i3c, spmi });

/* USB at low speed, from chapters 7 and 8 of the USB 2.0 specification. It sees the two levels and nothing else.
   A packet begins when the pair leaves J, and every change of the pair sets the clock of the receiver again.
   The check bits are the remainder of a long division on paper, in which the first bits are inverted. A packet
   without errors leaves 01100 for a question and 1000000000001101 for data (8.3.5.1 and 8.3.5.2). */
function usb(wires, bitTime) {
    const plus = wires['D+'], minus = wires['D−'], n = plus.length, packets = [];
    const pair = t => plus[t] === 0 && minus[t] === 1 ? 'J' : plus[t] === 1 && minus[t] === 0 ? 'K' : plus[t] === 0 && minus[t] === 0 ? 'SE0' : 'bad';
    const remainder = (list, divisor) => {
        const size = divisor.length - 1, work = [...list, ...Array(size).fill(0)].map((b, i) => i < size ? 1 - b : b);
        for (let i = 0; i < list.length; i++) if (work[i]) divisor.forEach((d, j) => { work[i + j] ^= d; });
        return work.slice(list.length).join('');
    };
    for (let t = 1; t < n; ) {
        if (!(pair(t - 1) === 'J' && pair(t) === 'K')) { t++; continue; }
        const p = { start: t, bits: [], extra: [], errors: [] };
        let before = 'J', edge = t, k = 0, ones = 0;
        for (;;) {
            let at = Math.floor(edge + (k + 0.5) * bitTime);
            for (let s = edge + 1; s <= at && s < n; s++) if (pair(s) !== pair(s - 1)) { edge = s; k = 0; at = Math.floor(edge + 0.5 * bitTime); break; }
            if (at >= n) { p.errors.push('cut'); t = n; break; }
            const now = pair(at);
            if (now === 'SE0') {
                let from = at, to = at;
                while (pair(from - 1) === 'SE0') from--;
                while (to < n && pair(to) === 'SE0') to++;
                p.low = (to - from) / bitTime; p.after = pair(to); p.end = to; t = to + bitTime;
                break;
            }
            if (now === 'bad') { p.errors.push('levels'); t = at; break; }
            const b = now === before ? 1 : 0, place = p.bits.length + p.extra.length;
            if (ones === 6) { if (b) { p.errors.push('seven ones'); t = at; break; } p.extra.push(place); ones = 0; }
            else { p.bits.push(b); ones = b ? ones + 1 : 0; }
            before = now; k++;
        }
        const lowest = (from, size) => p.bits.slice(from, from + size).reduce((sum, b, i) => sum + b * 2 ** i, 0);
        p.sync = p.bits.slice(0, 8).join('');
        p.byte = lowest(8, 8); p.fits = lowest(8, 4) + lowest(12, 4) === 15;
        p.name = { 1: 'OUT', 9: 'IN', 13: 'SETUP', 3: 'DATA0', 11: 'DATA1', 2: 'ACK', 10: 'NAK', 14: 'STALL' }[lowest(8, 4)] || '?';
        const rest = p.bits.slice(16);
        if (/IN|OUT|SETUP/.test(p.name)) { p.address = lowest(16, 7); p.endpoint = lowest(23, 4); p.length = rest.length; p.good = remainder(rest, [1, 0, 0, 1, 0, 1]) === '01100'; }
        else if (/DATA/.test(p.name)) { p.data = Array.from({ length: Math.floor((rest.length - 16) / 8) }, (_, i) => lowest(16 + 8 * i, 8)); p.length = rest.length; p.good = remainder(rest, [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1]) === '1000000000001101'; }
        else { p.length = rest.length; p.good = rest.length === 0; }
        packets.push(p);
    }
    return packets;
}

Object.assign(module.exports, { usb });
