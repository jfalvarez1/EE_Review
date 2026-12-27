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

module.exports = { uart, spi, shiftin, i2c };
