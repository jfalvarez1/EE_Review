/* meter-panel.js - a multimeter to operate (Lesson 33-9).

   The front has every control of a real handheld meter in the same arrangement
   and with the same labels: the display, eight buttons, a rotary switch with
   eight positions and four sockets. The set comes from the users manual of the
   87V MAX (tables 1 to 4 and figure 8). The drawing is our own, without its logo
   and without its housing.

   The reader turns the switch, moves the red plug and puts the probes on a loop
   of a 9 V battery and a resistor of 1 kilohm. LiveCircuit solves the loop as it
   is drawn, together with the resistance that the manual gives for the meter, so
   the display cannot show the answer of another circuit. A wrong setting gives
   what the manual describes: OL, a minus sign, the warning LEAd or a blown fuse.
   Where the manual gives no number the display stays empty.

   The words lead on from every state to a finished task. They ask for no step
   that is done already, and for nothing that blows the fuse.

   fresh(), press(), read() and picture() do not touch the page, so
   tools/test-meter-panel.js tries every state without a browser. */
(function (root) {
    'use strict';

    const models = () => root.ComponentModels || require('./component-models.js');
    const live = () => root.LiveCircuit || require('./live-circuit.js');
    const art = () => root.GridArt || require('./grid-art.js');

    // ---------- The instrument ----------
    // The eight positions of the switch, 30 degrees apart. angle counts clockwise from the top. say is the name that the reader hears first.
    const SWITCH = [
        { id: 'off', angle: -120, name: 'OFF' },
        { id: 'vac', angle: -90, name: 'AC volts', say: 'AC volts' },
        { id: 'vdc', angle: -60, name: 'DC volts', say: 'DC volts' },
        { id: 'mv', angle: -30, name: 'DC millivolts, and temperature', say: 'DC millivolts' },
        { id: 'ohm', angle: 0, name: 'ohms, continuity and capacitance', say: 'Ohms' },
        { id: 'diode', angle: 30, name: 'diode test', say: 'Diode test' },
        { id: 'ma', angle: 60, name: 'milliamperes and amperes', say: 'Milliamperes and amperes' },
        { id: 'ua', angle: 90, name: 'microamperes', say: 'Microamperes' }
    ];
    const SOCKETS = { A: 'A', mA: 'mA µA', V: 'V Ω' };
    const BUTTONS = ['yellow', 'minmax', 'range', 'hold', 'light', 'beep', 'rel', 'hz'];
    const POINTS = { 1: 'the + end of the battery', 2: 'one end of R1', 3: 'the other end of R1 and the − end of the battery' };
    const CURRENT = ['ma', 'ua'];
    /* The resistance of the meter between the red plug and COM. 10 MΩ is from the input characteristics. The others are
       the burden voltages 1.8 mV/mA, 100 µV/µA and 0.03 V/A. With the plug in mA µA and the switch on something else,
       the manual gives no resistance, so read() claims no current there. */
    const inside = s => s.red === 'V' ? '10 MΩ' : s.red === 'A' ? '0.03 Ω' : s.sw === 'ma' ? '1.8 Ω' : s.sw === 'ua' ? '100 Ω' : '';
    const FUSE = 0.44;                                             // amperes, at the socket mA µA. The one at A is for 11 A.

    const fresh = () => ({ sw: 'vdc', dc: false, red: 'V', at: { red: 0, black: 0 }, next: 'red', open: false, battery: true, blown: false, light: false, done: [false, false, false], note: '', turned: false });

    // What the buttons and sockets say that this lesson does not need.
    const SAYS = {
        com: 'Every measurement uses COM and one of the other three sockets, so the black plug always stays here.',
        minmax: 'MIN MAX keeps the smallest and the largest reading, for example while a voltage changes.',
        range: 'The meter picks its range itself. With RANGE you pick it by hand.',
        hold: 'AutoHOLD keeps a steady reading on the display, so you can look at your hands while you measure.',
        beep: 'On Ω, this button turns on a beeper. The meter then beeps while something like a wire connects the probes.',
        rel: 'REL Δ sets the present reading to zero. On Ω, hold the two tips together first, and it subtracts the resistance of the leads.',
        hz: 'Hz is how many times a signal repeats in one second. Press again for %, the part of each repeat in which the signal is high.',
        light: 'This button lights the display.',
        vac: 'Here the yellow button switches on a filter that blocks fast changes. You do not need it for a battery.',
        mv: 'Here the yellow button changes to temperature. For that you need a special probe.',
        ohm: 'Here the yellow button changes to capacitance, the value of a capacitor.',
        none: 'The yellow button does nothing on this setting.',
        open: 'The loop is open between 1 and 2, so no current flows.',
        opened: 'The loop is open between 1 and 2, so no current flows. Take both probes off before you move the plug.',
        fuse: 'The new fuse is in. On a real meter, pull out both leads before you open it, and use only the fuse that its manual names.',
        fusegap: 'The new fuse is in. Next, measure in the gap. Pull out both leads before you open a real meter. Use only the fuse named in its manual.',
        fuseplug: 'The new fuse is in. Next, move the plug to V Ω. Pull out both leads before you open a real meter. Use only the fuse named in its manual.'
    };

    // ---------- The circuit ----------
    // All three points lie on the lower wire, so that no lead crosses a wire.
    const SPOT = { 1: [106, 138], 2: [138, 138], 3: [18, 138] }, WIDE = 172, TALL = 170;
    /* The loop as the reader has set it. Point 1 and point 2 are the two sides of the place where it opens. */
    function circuit(s) {
        return {
            width: WIDE, height: TALL,
            title: (s.battery ? 'A 9 V battery and R1 of 1 kilohm' : 'R1 of 1 kilohm without the battery') + (s.open ? '. The loop is open between points 1 and 2.' : ' in one loop.'),
            parts: [
                ...(s.battery ? [{ key: 'battery', x: 62, y: 138, rotate: 90, label: '9 V', labelPos: 'top' }] : []),
                { key: 'resistor', x: 88, y: 52, label: 'R1', value: '1 kΩ', labelPos: 'top' }
            ],
            wires: [
                [[87, 138], SPOT[1]], [SPOT[2], [160, 138], [160, 52], [113, 52]], [[63, 52], [18, 52], SPOT[3]], [SPOT[3], [37, 138]],
                ...(s.open ? [] : [[SPOT[1], SPOT[2]]])
            ],
            opens: [...(s.open ? [SPOT[1], SPOT[2]] : []), ...(s.battery ? [] : [[37, 138], [87, 138]])]
        };
    }
    /* The solution of the same circuit with one more part between the probes, which the picture does not show. */
    function between(s, part) {
        const d = circuit(s), p = { ...part, x: 300, y: 300 }, [a, b] = Object.values(models().draw(p.key, p).pins);
        return live().solve({ ...d, parts: [...d.parts, p], wires: [...d.wires, [SPOT[s.at.red], [a.x, a.y]], [SPOT[s.at.black], [b.x, b.y]]] });
    }
    /* null where a wire without resistance connects the two ends of a source, so that nothing limits the current. */
    function unlessShort(solve) {
        try { return solve(); } catch (e) { if (/no single solution/.test(e.message)) return null; throw e; }
    }
    const placed = s => s.at.red > 0 && s.at.black > 0;
    /* The voltage from the black probe to the red one, with the meter on volts in place. */
    const volts = s => s.battery ? between(s, { key: 'resistor', label: 'inside', value: '10 MΩ' }).across('inside') : 0;
    /* The resistance between the probes without the battery. */
    function ohms(s) {
        if (s.at.red === s.at.black) return 0;
        const r = unlessShort(() => between({ ...s, battery: false }, { key: 'battery', label: 'test', volts: 1 }));
        if (!r) return 0;
        const amps = Math.abs(r.through('test'));
        return amps < 1e-12 ? Infinity : 1 / amps;
    }
    /* The current that enters the red probe and leaves at the black one, through a socket for current.
       big: more than the fuse at mA µA takes. The switch does not matter for this. Behind the socket mA µA comes the fuse,
       and then diodes to COM that conduct from about 2 V on (service manual of the 87V, July 2004, pages 12 and 13).
       The manual of the 87V MAX warns on page 8 that the fuse can blow while the switch is on volts or ohms.
       The battery of the drawing stays at 9 V and would drive 5 A through 1.8 Ω. The data sheet of a real one gives 1.8 Ω
       inside it, and then it is still 9 V / 3.6 Ω = 2.5 A.
       unknown: a current that is too small for the fuse, on a setting for which the manual gives no resistance. */
    function amps(s) {
        if (!s.battery || !placed(s) || s.red === 'V' || s.red === 'mA' && s.blown) return { amps: 0 };
        const through = value => { const r = between(s, { key: 'resistor', label: 'inside', value }); return { amps: r.through('inside'), wires: r.wires }; };
        const most = through(s.red === 'A' ? inside(s) : '1.8 Ω');
        if (Math.abs(most.amps) > FUSE) return { ...most, big: true };
        return inside(s) ? through(inside(s)) : { amps: 0, unknown: Math.abs(most.amps) > 1e-9 };
    }

    // ---------- The reading ----------
    const digits = (x, n) => x.toFixed(n).replace('-', '−');
    const show = {
        v: v => [digits(v, Math.abs(v) < 6 ? 3 : 2), 'V'],
        ohm: r => r === Infinity ? ['OL', 'MΩ'] : r < 600 ? [digits(r, 1), 'Ω'] : [digits(r / 1000, 3), 'kΩ'],
        ma: a => [digits(a * 1000, 2), 'mA'],
        a: a => [digits(a, 3), 'A'],
        ua: a => Math.abs(a) > 6000e-6 ? ['OL', 'µA'] : [digits(a * 1e6, 1), 'µA']
    };
    const GOALS = ['the battery voltage', 'the current in the loop', 'the resistance of R1'], SIGNS = ['DC volts', 'mA A', 'Ω'];
    /* What the reader is told. {} stands for the reading, {goal} and {sign} for the next task and its setting. */
    const TEXT = {
        off: 'The meter is off. Turn the switch to what you want to measure.',
        place: 'Tap point 1, 2 or 3 to put the {next} probe there. With Red or Black below, you choose the probe.',
        second: 'Now tap the point for the {next} probe.',
        next: 'The battery voltage is done. For {goal}, turn the switch to {sign}.',
        either: 'Tap the point for the {next} probe. Or take the probes off, and turn the switch to {sign} for {goal}.',
        battery: '{} across the battery, and across R1 while the loop is closed. Take both probes off before you move the plug.',
        minus: '{}. The number is right, but the red probe is on the − side. Take both probes off before you move the plug.',
        same: '{}. Both probes touch the same node, so there is no voltage between them.',
        gap: '{} across the gap. Almost no current flows, so R1 has almost no voltage. For the battery itself, use points 1 and 3.',
        dead: '{}. The loop is open, so R1 has no current and no voltage. They come back when you close the loop.',
        empty: '{}. The battery is out. Put it back in first.',
        ready: '{}. The battery is out. For {goal}, turn the switch to {sign}.',
        ac: '{} AC. This setting is for voltages that change. With a battery it shows 0 or almost 0. Turn to V with the straight line.',
        mv: 'OL means overload. This setting ends at 600 mV. Turn to V with the straight line.',
        lead: 'LEAd is a warning. The red plug and the switch do not match. Take the probes off, then move the plug or turn the switch.',
        leadoff: 'LEAd is a warning. The red plug and the switch do not match. Move the plug or turn the switch.',
        nowarn: 'The fuse has blown, so the meter no longer warns you about the red plug. Put in a new fuse and move the plug to V Ω.',
        socket: '{}. The red plug is still in the socket for volts. Take the probes off, then move the plug to mA µA.',
        third: '{}. For a current, the probes go on the two sides of the gap. Take the probe off point 3 first.',
        socketoff: '{}. The red plug is still in the socket for volts. Move it to mA µA.',
        turn: '{}. The red plug is not in a socket for current. For {goal}, turn the switch to {sign}.',
        acfirst: 'The meter starts this setting on AC, for a current that changes. A battery gives DC. Press the yellow button.',
        acamps: '{} AC. A current flows, but it does not change, so the AC setting shows 0. Press the yellow button for DC.',
        amps: '{}. The meter adds 1.8 Ω to the loop, so it shows a bit less than 9 mA. The yellow band is the current through the meter and its fuse.',
        ampsminus: '{}. The current comes in at the black probe, so there is a minus sign. It goes away if you swap the probes.',
        coarse: '{} is 9 mA. The A socket is for large currents, and the meter shows fewer digits there. Use the mA µA socket.',
        micro: 'OL means overload. This setting ends at 6,000 µA, and that is 6 mA. Turn the switch to mA A.',
        point: '{}. Both probes are on one point, so nothing flows through the meter.',
        wire: '{}. The loop is still closed, so the current stays in the wire. Open the loop between 1 and 2.',
        aside: '{}. The loop is open, so R1 has no current. Take both probes off, then put one on each side of the gap.',
        none: '{}. The battery is out. In the open loop, put one probe on each side of the gap, and put the battery back in.',
        blow: 'The fuse has blown. The probes joined both ends of the battery through the socket for current. Put in a new fuse, then measure in the gap.',
        blowplug: 'The fuse has blown. The probes joined both ends of the battery through the socket for current. Put in a new fuse, and move the plug to V Ω.',
        blown: '{}. The fuse has blown, so nothing can flow through this socket. Put in a new fuse.',
        hot: 'A very large current flows. The mark says 10 A, and the fuse is made for 11 A, so it may not blow. The battery gets hot. Take a probe off.',
        ohms: '{}. The battery is out, so the meter measures only R1.',
        apart: '{}. This works because the open loop keeps the battery away from R1. It is safer to take the battery out.',
        nopath: 'On Ω, OL means that no path connects the two probes. The ends of R1 are points 2 and 3.',
        zero: '{}. There is no resistor between the probes. Put them on the two ends of R1.',
        alive: 'No number, because the battery would make it wrong. On Ω the meter uses a small current of its own. Take the battery out first.',
        diode: 'This setting tests diodes. To measure R1, turn the switch to Ω.'
    };
    const fill = (code, reading, next, goal) => TEXT[code].replace('{}', reading).replace('{next}', next).replace('{goal}', GOALS[goal]).replace('{sign}', SIGNS[goal]);
    /* One state of the meter: the display, the current through it and the words. */
    function read(s) {
        const out = (code, shown, more) => { const [number, unit] = shown || ['', '']; return { code, number, unit, words: fill(code, number + ' ' + unit, s.next, s.done.indexOf(false)), ...more }; };
        const onward = own => s.done[own] && s.done.includes(false);      // this setting has done its task, and another task waits
        const measuresCurrent = CURRENT.includes(s.sw), path = amps(s), flow = { flow: path.amps, solved: path.wires, unknown: path.unknown };
        const kind = { vac: 'AC', vdc: 'DC', mv: 'DC', ma: s.dc ? 'DC' : 'AC', ua: s.dc ? 'DC' : 'AC' }[s.sw] || '';
        const misfit = s.red === 'A' && s.sw !== 'ma' || s.red === 'mA' && !measuresCurrent;
        if (path.big) return out(s.red === 'A' ? 'hot' : measuresCurrent ? 'blow' : 'blowplug', s.sw === 'off' ? null : misfit ? ['LEAd', ''] : ['', s.red === 'A' ? 'A' : 'mA'], { kind, ...flow });
        if (s.sw === 'off') return out('off', null, flow);
        // The meter feels the plug through the fuse. Without a good fuse it is a meter without probes (service manual of the 87V, page 22).
        if (misfit && s.red === 'mA' && s.blown) return out('nowarn', { ohm: ['OL', 'MΩ'], diode: ['OL', 'V'], mv: ['0.0', 'mV'] }[s.sw] || show.v(0), { kind });
        if (misfit) return out(s.at.red || s.at.black ? 'lead' : 'leadoff', ['LEAd', ''], { kind, ...flow });
        const wait = !placed(s) && (s.at.red || s.at.black ? 'second' : 'place');
        if (measuresCurrent) {
            const say = s.sw === 'ua' ? show.ua : s.red === 'A' ? show.a : show.ma, none = say(0), more = { kind, ...flow };
            if (onward(1) && !s.battery && !wait) return out('ready', none, more);
            if (onward(1) && s.red === 'V') return out('turn', none, more);
            if (!s.dc && (wait || s.red === 'V')) return out('acfirst', none, more);
            if (s.red === 'V') return out(wait === 'place' ? 'socketoff' : 'socket', none, more);
            if (wait) return out(s.at.red + s.at.black === 3 ? 'third' : wait, none, more);
            if (s.red === 'mA' && s.blown) return out('blown', none, more);
            if (!s.battery) return out(s.open && s.at.red + s.at.black === 3 ? 'empty' : 'none', none, more);
            if (s.at.red === s.at.black) return out('point', none, more);
            if (ohms(s) === 0) return out('wire', none, more);
            if (Math.abs(path.amps) < 1e-9) return out('aside', none, more);
            if (!s.dc) return out('acamps', none, more);
            const value = say(path.amps);
            return out(value[0] === 'OL' ? 'micro' : path.amps < 0 ? 'ampsminus' : s.red === 'A' ? 'coarse' : 'amps', value, more);
        }
        if (s.sw === 'ohm' || s.sw === 'diode') {
            const r = placed(s) ? ohms(s) : Infinity, touched = placed(s) && Math.abs(volts(s)) > 1e-9;
            if (wait) return out(wait, s.sw === 'diode' ? ['OL', 'V'] : show.ohm(Infinity));      // the diode test ends at 2 V
            if (s.sw === 'diode') return out('diode');
            if (touched) return out('alive');
            if (r === Infinity) return out('nopath', show.ohm(r));
            return out(r === 0 ? 'zero' : s.battery ? 'apart' : 'ohms', show.ohm(r));
        }
        const v = placed(s) ? volts(s) : 0, value = s.sw === 'vac' ? show.v(0) : s.sw === 'mv' ? (Math.abs(v) > 0.6 ? ['OL', 'mV'] : [digits(v * 1000, 1), 'mV']) : show.v(v);
        if (wait) return out(!onward(0) ? wait : wait === 'place' ? 'next' : 'either', value, { kind });
        if (value[0] === 'OL') return out('mv', value, { kind });
        if (!s.battery) return out(onward(0) ? 'ready' : 'empty', value, { kind });
        if (s.sw === 'vac') return out('ac', value, { kind });
        if (Math.abs(v) < 1e-9) return out(ohms(s) === 0 ? 'same' : 'dead', value, { kind });
        if (s.open && s.at.red + s.at.black === 3) return out('gap', value, { kind });
        return out(v < 0 ? 'minus' : 'battery', value, { kind });
    }

    // ---------- What the reader does ----------
    /* The line above the answer. A right measurement counts in any order. */
    function task(s) {
        const n = s.done.filter(Boolean).length;
        return n === 3 ? 'All three are done. Now try wrong settings, but only in this drawing.' : n ? `${n} of 3 done. Next, measure ${GOALS[s.done.indexOf(false)]}.` : '1 of 3. Tap two points to measure the battery voltage.';
    }
    const reached = [r => ['battery', 'minus'].includes(r.code), r => ['amps', 'ampsminus', 'coarse'].includes(r.code), r => ['ohms', 'apart'].includes(r.code)];
    /* One action. The ids: sw-<position>, plug-<socket>, com, a button, point-<n>, pick-<probe>, loop, battery, fuse. */
    function press(id, s) {
        const [what, which] = id.split('-');
        s.note = '';
        s.turned = what === 'sw';
        if (what === 'sw' && SWITCH.some(p => p.id === which)) { s.sw = which; s.dc = false; }      // the switch always starts on AC amperes
        else if (what === 'plug' && SOCKETS[which]) s.red = which;
        else if (what === 'pick' && which in s.at) s.next = which;
        else if (what === 'point' && SPOT[which]) {
            const n = Number(which);
            if (s.at[s.next] === n) s.at[s.next] = 0;
            else { s.at[s.next] = n; const other = s.next === 'red' ? 'black' : 'red'; if (!s.at[other]) s.next = other; }
        } else if (id === 'loop') s.open = !s.open;
        else if (id === 'battery') s.battery = !s.battery;
        else if (id === 'fuse') { s.blown = false; s.at = { red: 0, black: 0 }; s.next = 'red'; s.note = s.red !== 'mA' ? SAYS.fuse : CURRENT.includes(s.sw) ? SAYS.fusegap : SAYS.fuseplug; }
        else if (id === 'yellow') { if (CURRENT.includes(s.sw)) s.dc = !s.dc; else s.note = s.sw === 'off' ? TEXT.off : SAYS[s.sw] || SAYS.none; }
        else if (id === 'light') { s.light = !s.light; s.note = SAYS.light; }
        else if (id === 'com' || BUTTONS.includes(id)) s.note = SAYS[id];
        else throw Error('no control ' + id);
        const r = read(s), inGap = placed(s) && s.at.red !== s.at.black && (s.at.red === 2 || s.at.black === 2);
        if (['blow', 'blowplug'].includes(r.code)) { s.blown = true; s.note = r.words; }
        else reached.forEach((right, i) => { if (right(r, s)) s.done[i] = true; });
        // Opening the loop says what happens, but not in place of words that the reader needs.
        if (id === 'loop' && s.open && s.battery && !r.flow && !inGap) s.note = ['battery', 'minus'].includes(r.code) ? SAYS.opened : ['off', 'place', 'second', 'acfirst'].includes(r.code) ? SAYS.open : '';
        return s;
    }

    /* The words below the task: what a button says, or the name of the setting and the state of the meter. */
    const words = (s, r) => s.note || (s.turned && !['off', 'diode', 'hot'].includes(r.code) ? SWITCH.find(p => p.id === s.sw).say + '. ' : '') + r.words;

    // ---------- The picture ----------
    const W = 356, H = 330, OX = 184, OY = 2;                      // the circuit begins at OX, OY
    const HOUSING = '#25344a', EDGE = '#8aa0b8', PRINT = '#e6edf3', LCD = ['#aebbad', '#e4f0dc'], LCD_INK = '#10161d', YELLOW = '#f2c230', RED = '#f0525f', BLACK = '#10151c', PALE = '#5d6f86', BAND = '#fbbf24';
    const CX = 92, CY = 194, JACK = { A: [30, 260], mA: [30, 299], V: [154, 260], COM: [154, 299] };
    // The place and the size of each label around the switch.
    const AROUND = { off: [38, 220, 40, 24], vac: [28, 193, 42, 28], vdc: [32, 162, 30, 28], mv: [50, 135, 40, 28], ohm: [95, 131, 46, 24], diode: [135, 138, 30, 24], ma: [154, 168, 46, 38], ua: [154, 205, 46, 30] };

    const bar = (x, y, w, color = PRINT, width = 1.6) => art().line(x, y, x + w, y, { color, width });
    const dcSign = (x, y, w = 13) => bar(x, y - 2.5, w) + [0, 1, 2].map(k => bar(x + k * w / 2.6, y + 1.5, w / 5)).join('');
    const acSign = (x, y, w = 13) => art().path(`M ${x} ${y} q ${w / 4} -6 ${w / 2} 0 t ${w / 2} 0`, { color: PRINT, width: 1.6 });
    const label = (x, y, s, o = {}) => art().text(x, y, s, { size: 12, bold: true, plain: true, color: PRINT, ...o });
    const waves = (x, y) => [0, 1, 2].map(k => art().path(`M ${x + k * 3.4} ${y - 2.5 - k} q ${1.6 + k * 0.5} ${2.5 + k} 0 ${5 + 2 * k}`, { color: PRINT, width: 1.3 })).join('');
    const cap = (x, y) => bar(x, y, 4) + bar(x + 7, y, 4) + art().line(x + 4, y - 4, x + 4, y + 4, { color: PRINT, width: 1.5 }) + art().line(x + 7, y - 4, x + 7, y + 4, { color: PRINT, width: 1.5 });
    const diode = (x, y) => bar(x, y, 18) + art().poly([[x + 5, y - 4.5], [x + 5, y + 4.5], [x + 12, y]], { close: true, fill: PRINT, color: PRINT, width: 1 }) + art().line(x + 12.5, y - 4.5, x + 12.5, y + 4.5, { color: PRINT, width: 1.6 });
    const heat = (x, y) => art().line(x, y - 5, x, y + 2, { color: PRINT, width: 2.4 }) + art().circle(x, y + 4, 2.4, { fill: PRINT });
    const filter = (x, y) => art().rect(x, y - 6, 15, 12, { color: PRINT, width: 1, r: 2 }) + art().path(`M ${x + 2} ${y - 3} h 6 l 5 6`, { color: PRINT, width: 1.4 });
    const LABELS = {
        off: (x, y) => label(x, y + 4, 'OFF'),
        vac: (x, y) => filter(x - 17, y + 2) + label(x + 10, y + 8, 'V') + acSign(x + 3.5, y - 6),
        vdc: (x, y) => label(x, y + 8, 'V') + dcSign(x - 6.5, y - 6),
        mv: (x, y) => heat(x - 14, y + 2) + label(x + 4, y + 8, 'mV') + dcSign(x - 3, y - 6),
        ohm: (x, y) => waves(x - 19, y) + label(x, y + 4.5, 'Ω', { size: 13 }) + cap(x + 9, y),
        diode: (x, y) => diode(x - 9, y),
        ma: (x, y) => label(x - 9, y, 'mA') + label(x - 9, y + 14, 'A') + acSign(x - 15, y - 13) + dcSign(x + 5, y + 1),
        ua: (x, y) => label(x - 9, y + 8, 'µA') + acSign(x - 15, y - 7) + dcSign(x + 5, y + 4)
    };
    const FACES = {
        yellow: ['', 'Yellow button'], minmax: [['MIN', 'MAX'], 'MIN MAX'], range: ['RANGE', 'RANGE'], hold: [['Auto', 'HOLD'], 'AutoHOLD'],
        light: ['', 'Light of the display'], beep: ['', 'Beeper'], rel: ['REL Δ', 'REL Δ, relative mode'], hz: ['Hz %', 'Hz %, frequency']
    };
    /* The area that reacts to a finger, from left, top, right and bottom. Each one reaches halfway to its neighbor. */
    const REACH = {
        'sw-off': [4, 207.5, 60, 234], 'sw-vac': [4, 177.5, 56, 207.5], 'sw-vdc': [4, 148.5, 56, 177.5], 'sw-mv': [4, 117.5, 71, 148.5], 'sw-ohm': [71, 117.5, 119, 151], 'sw-diode': [119, 117.5, 181, 149.5], 'sw-ma': [128, 149.5, 181, 188.5], 'sw-ua': [128, 188.5, 181, 227],
        'plug-A': [4, 234, 57, 272.5], 'plug-mA': [4, 272.5, 55, 316], 'plug-V': [128, 227, 181, 272.5], com: [128, 272.5, 181, 316],
        'point-3': [181, 118, 222, 166], 'point-1': [270, 118, 306, 166], 'point-2': [306, 118, 350, 166],
        ...Object.fromEntries(BUTTONS.map((id, k) => [id, [6 + (k % 4) * 43, k < 4 ? 58 : 88.5, 49 + (k % 4) * 43, k < 4 ? 88.5 : 117.5]]))
    };
    function key(id, name, marks, pressed) {
        const [x, y, right, bottom] = REACH[id], w = right - x, h = bottom - y;
        return `<g role="button" tabindex="0" data-id="${id}" aria-label="${name}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`} style="cursor:pointer">${marks}${art().rect(x, y, w, h, { fill: 'transparent', mark: 'hit' })}</g>`;
    }

    function front(s, r) {
        const { rect, circle, line, text, path } = art(), out = [];
        // data-moving: schematic-normalize.js enlarges small print, but leaves it in its place.
        out.push('<g data-moving="">', rect(2, 2, 180, 316, { fill: HOUSING, color: EDGE, width: 2, r: 12 }));
        // The display.
        const off = s.sw === 'off', ink = { color: LCD_INK, plain: true, bold: true };
        out.push(rect(9, 9, 166, 46, { fill: off ? '#6f7b74' : LCD[Number(s.light)], color: LCD_INK, width: 1.5, r: 4, mark: 'display' }));
        if (!off) out.push(
            r.number ? `<text x="134" y="43" font-size="31" font-weight="700" text-anchor="end" fill="${LCD_INK}" font-family="Consolas, Menlo, monospace" data-mark="reading">${r.number}</text>` : '',
            text(140, 43, r.unit, { ...ink, size: 16, anchor: 'start', mark: 'unit' }), text(140, 23, r.kind || '', { ...ink, size: 12, anchor: 'start', mark: 'kind' }));
        // The buttons.
        BUTTONS.forEach((id, k) => {
            const x = 7 + (k % 4) * 43, y = k < 4 ? 61 : 90, mx = x + 20.5, my = y + 13, [face, name] = FACES[id], rows = [].concat(face || []);
            const body = id !== 'light' ? rect(x, y, 41, 26, { fill: id === 'yellow' ? YELLOW : '#33465f', color: EDGE, width: 1.2, r: 4 })
                : circle(mx, my, 12, { fill: '#33465f', color: EDGE, width: 1.2 }) + circle(mx, my, 3.5, { color: PRINT, width: 1.4 }) + Array.from({ length: 8 }, (_, i) => { const [c, q] = [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]; return line(mx + 5.8 * c, my + 5.8 * q, mx + 8.2 * c, my + 8.2 * q, { color: PRINT, width: 1.3 }); }).join('');
            out.push(key(id, name, body + (id === 'beep' ? waves(mx - 4, my) : rows.map((t, i) => label(mx, my + (rows.length > 1 ? 12.5 * i - 2.5 : 4), t, { size: 11.5 })).join('')), id === 'yellow' ? s.dc : undefined));
        });
        // The switch. Its pointer shows the position.
        const turn = SWITCH.find(p => p.id === s.sw).angle * Math.PI / 180, tip = d => [CX + d * Math.sin(turn), CY - d * Math.cos(turn)];
        out.push(circle(CX, CY, 34, { fill: '#33465f', color: EDGE, width: 1.6 }), line(...tip(-24), ...tip(20), { color: '#8aa0b8', width: 13 }), line(...tip(16), ...tip(28), { color: '#ffffff', width: 4, mark: 'pointer' }));
        for (const p of SWITCH) {
            const [x, y, w, h] = AROUND[p.id], here = p.id === s.sw;
            out.push(key('sw-' + p.id, 'Switch: ' + p.name, (here ? rect(x - w / 2, y - h / 2, w, h, { color: '#ffffff', width: 1.4, r: 5 }) : '') + LABELS[p.id](x, y), here));
        }
        // The sockets, with the printed lines to COM and the two fuses.
        const flowing = Math.abs(r.flow || 0) > 1e-9, wires = { A: 'M 40 260 H 122 V 293 H 146', mA: 'M 40 301 H 144' };
        for (const [k, d] of Object.entries(wires)) out.push(path(d, { color: s.red === k && flowing ? BAND : '#6d8097', width: s.red === k && flowing ? 5 : 1.5, mark: s.red === k && flowing ? 'inside' : '' }));
        out.push(rect(62, 252, 36, 16, { fill: HOUSING, color: PRINT, width: 1.3, r: 2 }), label(80, 264.5, '10 A'), label(80, 281, 'FUSED', { bold: false, color: '#c4d0dc' }));
        out.push(rect(56, 285, 48, 16, { fill: HOUSING, color: s.blown ? RED : PRINT, width: 1.3, r: 2, mark: 'fuse' }), label(80, 297.5, '400 mA', { color: s.blown ? RED : PRINT }), label(80, 313, s.blown ? 'BLOWN' : 'FUSED', { bold: s.blown, color: s.blown ? RED : '#c4d0dc' }));
        if (s.blown) out.push(line(58, 303, 102, 283, { color: RED, width: 2 }));
        const names = { A: ['A', 30, 246], mA: ['mA µA', 30, 285], V: ['V Ω', 145, 245], COM: ['COM', 154, 284] };
        for (const [k, [x, y]] of Object.entries(JACK)) {
            const used = k === 'COM' || k === s.red, [name, nx, ny] = names[k];
            out.push(key(k === 'COM' ? 'com' : 'plug-' + k, k === 'COM' ? 'Socket COM' : 'Red plug into the socket ' + name,
                circle(x, y, 9.5, { fill: used ? (k === 'COM' ? BLACK : RED) : '#0b0f16', color: k === 'COM' ? '#c9d7e6' : RED, width: 2 }) + (used ? '' : circle(x, y, 3, { fill: '#8aa0b8' })) + label(nx, ny, name) + (k === 'V' ? diode(x + 4, y - 19) : ''), k === 'COM' ? undefined : used));
        }
        return out.join('') + '</g>';
    }

    /* The two leads. A probe that is on no point lies beside the meter. Each lead has a light edge, so that it reads as
       a cable where the two cross. */
    function leads(s, r) {
        const { path, line, rect, circle, text } = art(), out = [], both = s.at.red && s.at.red === s.at.black, flowing = Math.abs(r.flow || 0) > 1e-9, bands = [];
        for (const probe of ['black', 'red']) {
            const n = s.at[probe], color = probe === 'red' ? RED : BLACK, edge = probe === 'red' ? '#ffc2c7' : '#c9d7e6', [sx, sy] = JACK[probe === 'red' ? s.red : 'COM'], left = sx < 90;
            const from = left ? `M ${sx} ${sy} C ${sx - 44} ${sy + 4} ${sx - 32} 325 ${sx + 20} 324 L 170 324 C 200 324` : `M ${sx} ${sy} C ${sx + 34} ${sy + 22}`;
            let d, handle;
            if (n) {
                const x = OX + SPOT[n][0] + (both ? (probe === 'red' ? -7 : 7) : 0), y = OY + SPOT[n][1] + 10;
                d = `${from} ${x} 300 ${x} ${Math.max(y + 48, 236)} L ${x} ${y + 40}`;
                handle = line(x, y - 4, x, y + 12, { color: '#dfe7ef', width: 2.4 }) + rect(x - 5, y + 12, 10, 30, { fill: color, color: edge, width: 1.3, r: 4 });
            } else {
                const y = probe === 'red' ? 262 : 292;
                d = `${from} 200 ${y} 246 ${y}`;
                handle = rect(244, y - 6, 40, 12, { fill: color, color: edge, width: 1.3, r: 5 }) + line(284, y, 302, y, { color: '#dfe7ef', width: 2.4 }) + text(308, y + 4.5, probe, { size: 12, anchor: 'start' });
            }
            // The outline is a style, because schematic-normalize.js brightens dark strokes.
            if (flowing) bands.push(`<path d="${d}" fill="none" stroke="${BAND}" stroke-width="10" stroke-linecap="round" opacity="0.75" data-mark="band"/>`);
            out.push(`<path d="${d}" fill="none" stroke="${edge}" stroke-width="5" stroke-linecap="round"/><path d="${d}" fill="none" style="stroke:${color}" stroke-width="3" stroke-linecap="round" data-mark="lead-${probe}"/>`, handle);
        }
        return `<g pointer-events="none">${bands.join('')}${out.join('')}</g>`;      // a tap on a tip belongs to the point below it
    }

    function points(s) {
        const { circle, text } = art();
        return Object.entries(SPOT).map(([n, [x, y]]) => {
            const on = ['red', 'black'].filter(p => s.at[p] === Number(n)), cx = OX + x, cy = OY + y;
            return key('point-' + n, `Point ${n}, ${POINTS[n]}. ${on.length ? 'Here: ' + on.join(' and ') + ' probe. ' : ''}${on.includes(s.next) ? `Take the ${s.next} probe off` : `Put the ${s.next} probe here`}`,
                circle(cx, cy, 10, { fill: '#0b0f16', color: '#6ee7ff', width: 2 }) + text(cx, cy + 4.5, n, { size: 13, bold: true, plain: true }));
        }).join('');
    }

    /* The whole figure, the reading and the words of one state. */
    function picture(s) {
        const r = read(s), d = circuit(s), idle = { wires: d.wires.map(() => 0) }, normal = s.battery ? (r.solved ? { wires: r.solved } : live().solve(d)) : idle;
        // A wire without a current is pale. Where the manual does not say what flows through the meter, no wire is.
        d.wireColors = d.wires.map((_, i) => r.unknown || normal.wires[i] > 1e-6 ? '' : PALE);
        if (!r.unknown && normal.wires[1] > 1e-6) d.arrows = [{ x: 160, y: 95, dir: 'N' }, { x: 18, y: 95, dir: 'S' }];
        const inner = models().diagram(d).replace('<svg ', `<svg x="${OX}" y="${OY}" width="${WIDE}" height="${TALL}" `).replace(/ style="max-width[^"]*"/, '');
        const said = words(s, r);
        return { r, words: said, svg: `<svg viewBox="0 0 ${W} ${H}" class="ga" role="group" aria-label="A multimeter and a circuit. ${said}">${front(s, r)}${inner}${points(s)}${leads(s, r)}</svg>` };
    }

    // ---------- On the page ----------
    const LONGEST = 140;                                           // letters in three lines on a phone. The test holds every text to it.
    const make = (tag, cls, txt) => { const e = document.createElement(tag); e.className = cls; if (txt) e.textContent = txt; return e; };
    function mount(host) {
        const el = typeof host === 'string' ? document.getElementById(host) : host;
        if (!el) return;
        const s = fresh(), frame = make('div', 'ga-steps lc is-large'), view = make('div', 'lc-view'), side = make('div', 'lc-side'), goal = make('div', 'lc-task'), say = make('div', 'ga-step-text lc-say'), rows = [make('div', 'lc-row'), make('div', 'lc-row')];
        const buttons = {};
        let shown = '';
        const button = (id, row) => { const b = buttons[id] = make('button', 'ga-step-button'); b.type = 'button'; b.addEventListener('click', () => act(id)); rows[row].appendChild(b); };
        rows[0].setAttribute('role', 'group');
        rows[0].setAttribute('aria-label', 'Which probe do you move next?');
        const next = rows[0].appendChild(make('span', 'lc-name', 'Next probe'));
        [['fuse', 0], ['pick-red', 0], ['pick-black', 0], ['loop', 1], ['battery', 1]].forEach(b => button(...b));
        buttons['pick-red'].textContent = 'Red';
        buttons['pick-black'].textContent = 'Black';
        buttons.fuse.textContent = 'Put in a new fuse';
        buttons.fuse.style.marginRight = 'auto';
        [goal, say].forEach(e => e.setAttribute('aria-live', 'polite'));
        frame.setAttribute('data-clear-navigation', '');       // the round next-lesson button would cover the controls
        function draw() {
            const active = document.activeElement, focus = active && view.contains?.(active) && active.getAttribute('data-id'), p = picture(s);
            view.innerHTML = p.svg;
            if (focus) view.querySelector(`[data-id="${focus}"]`)?.focus({ preventScroll: true });
            if (shown !== task(s)) goal.textContent = shown = task(s);
            say.textContent = p.words;
            for (const probe of ['red', 'black']) buttons['pick-' + probe].setAttribute('aria-pressed', String(s.next === probe));
            next.style.display = s.blown ? 'none' : '';
            buttons.fuse.style.display = s.blown ? '' : 'none';
            buttons.loop.textContent = s.open ? 'Close the loop' : 'Open the loop';
            buttons.battery.textContent = s.battery ? 'Take the battery out' : 'Put the battery in';
        }
        function act(id) {
            press(id, s);
            draw();
            if (id === 'fuse') buttons['pick-red'].focus({ preventScroll: true });      // the button that was pressed is gone
        }
        view.addEventListener('click', e => { const k = e.target.closest('[data-id]'); if (k) act(k.getAttribute('data-id')); });
        view.addEventListener('keydown', e => { const k = e.target.closest('[data-id]'); if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(k.getAttribute('data-id')); } });
        [goal, say, ...rows].forEach(e => side.appendChild(e));
        [view, side].forEach(e => frame.appendChild(e));
        el.innerHTML = '';
        el.appendChild(frame);
        draw();
        // Room for the longest text, so that nothing jumps.
        art().roomFor(frame, goal, () => [...Array(8).keys()].map(n => task({ done: [n & 1, n & 2, n & 4].map(Boolean) })));
        art().roomFor(frame, say, () => {
            const texts = Object.keys(TEXT).flatMap(code => GOALS.map((_, goal) => fill(code, '−8.98 mA', 'black', goal)));
            return [...texts, ...Object.values(SAYS), ...SWITCH.flatMap(p => texts.map(t => `${p.say}. ${t}`)).filter(t => t.length <= LONGEST)];
        });
    }

    const MeterPanel = { SWITCH, SOCKETS, BUTTONS, POINTS, SAYS, TEXT, GOALS, SPOT, FUSE, REACH, LONGEST, inside, fresh, press, read, words, task, circuit, picture, mount };
    root.MeterPanel = MeterPanel;
    if (typeof module !== 'undefined' && module.exports) module.exports = MeterPanel;
})(typeof window !== 'undefined' ? window : globalThis);
