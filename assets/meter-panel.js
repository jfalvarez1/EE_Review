/* meter-panel.js - a multimeter to operate (Lesson 33-9).

   The front has every control of a real handheld meter in the same arrangement
   and with the same labels: the display, eight buttons, a rotary switch with
   eight positions and four sockets. The set comes from the users manual of the
   87V MAX (tables 1 to 4 and figure 8). The drawing is our own, with a housing of our
   own and without the name or the logo of the maker.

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
            return out(value[0] === 'OL' ? 'micro' : path.amps < 0 ? 'ampsminus' : s.red === 'A' ? 'coarse' : 'amps', value, { ...more, below: path.amps < 0 });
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
        if (value[0] === 'OL') return out('mv', value, { kind, below: v < 0 });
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
    const W = 356, H = 346, OX = 184, OY = 2;                      // the circuit begins at OX, OY
    const PRINT = '#edf2f6', SOFT = '#c4d0dc', LCD_INK = '#10160f', RED = '#ff7b86', PALE = '#5d6f86', BAND = '#fbbf24';
    const CX = 92, CY = 209, KNOB = 35, JACK = { A: [30, 275], mA: [30, 314], V: [154, 275], COM: [154, 314] };
    // The place and the size of each label around the switch.
    const AROUND = { off: [34, 236, 32, 20], vac: [28.5, 208, 39, 28], vdc: [32, 177, 30, 28], mv: [50, 150, 40, 28], ohm: [95, 146, 46, 24], diode: [135, 153, 30, 24], ma: [153, 183, 42, 38], ua: [155, 220, 39.5, 30] };

    /* The colors of the materials, from the side of the light at the top left to the shadow. The housing is dark gray in a
       holster of slate blue. A maker of multimeters has registered a dark face with a yellow border as its trademark, so
       nothing here is yellow or orange but the function button and the band of the current. */
    const PAINT = {
        holster: ['#6a9bb0', '#3d6c82', '#22495a'], case: ['#4b5058', '#30343a', '#1b1e22'], edge: ['#8b939d', '#3a3f46', '#0c0e10'],
        bezel: ['#07080a', '#15181c', '#262a30'], lcd: ['#97a48f', '#abb7a1', '#b6c1ab'], lit: ['#d3e6c3', '#e3f1d6', '#eef7e5'], dark: ['#59625a', '#69736a', '#717b72'],
        rubber: ['#656d78', '#414851', '#2b3037'], yellow: ['#ffe07a', '#f2c230', '#c8940f'], knob: ['#59616b', '#2b2f36', '#121417'], dish: ['#1d2025', '#30353c', '#454c55'], grip: ['#a5aeb8', '#69727d', '#3b424b'],
        red: ['#ff9ba3', '#d93845', '#7f1722'], black: ['#7d8791', '#343a42', '#0f1114'], metal: ['#ffffff', '#c5ced7', '#77818c']
    };
    // Across: the light comes from the left side of a part and not from its corner.
    const paint = id => `url(#meter-${id})`, ACROSS = { red: ['', '-across'], black: ['', '-across'], metal: ['-across'] };
    const defs = () => '<defs>' + Object.entries(PAINT).flatMap(([id, c]) => (ACROSS[id] || ['']).map(way =>
        `<linearGradient id="meter-${id}${way}" x1="0" y1="0" x2="1" y2="${way ? 0 : 1}">${c.map((x, i) => `<stop offset="${[0, 0.42, 1][i]}" stop-color="${x}"/>`).join('')}</linearGradient>`)).join('') +
        '<radialGradient id="meter-hole"><stop offset="0.35" stop-color="#000000"/><stop offset="1" stop-color="#2a2f35"/></radialGradient></defs>';

    const bar = (x, y, w, color = PRINT, width = 1.6) => art().line(x, y, x + w, y, { color, width });
    const dcSign = (x, y, w = 13) => bar(x, y - 2.5, w) + [0, 1, 2].map(k => bar(x + k * w / 2.6, y + 1.5, w / 5)).join('');
    const acSign = (x, y, w = 13) => art().path(`M ${x} ${y} q ${w / 4} -6 ${w / 2} 0 t ${w / 2} 0`, { color: PRINT, width: 1.6 });
    /* wide: the letters fill this width, as on a real key, whatever font the device has. */
    const label = (x, y, s, o = {}) => art().text(x, y, s, { size: 12, bold: true, plain: true, color: PRINT, ...o }).replace('<text ', o.wide ? `<text textLength="${o.wide}" lengthAdjust="spacingAndGlyphs" ` : '<text ');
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
    const WIDTH = { MIN: 21, MAX: 25, RANGE: 32, Auto: 24, HOLD: 29, 'REL Δ': 30, 'Hz %': 26 };
    /* The area that reacts to a finger, from left, top, right and bottom. Each one reaches halfway to its neighbor. */
    const REACH = {
        'sw-off': [4, 222.5, 60, 249], 'sw-vac': [4, 192.5, 56, 222.5], 'sw-vdc': [4, 163.5, 56, 192.5], 'sw-mv': [4, 132.5, 71, 163.5], 'sw-ohm': [71, 132.5, 119, 166], 'sw-diode': [119, 132.5, 181, 164.5], 'sw-ma': [128, 164.5, 181, 203.5], 'sw-ua': [128, 203.5, 181, 242],
        'plug-A': [4, 249, 57, 287.5], 'plug-mA': [4, 287.5, 55, 331], 'plug-V': [128, 242, 181, 287.5], com: [128, 287.5, 181, 331],
        'point-3': [181, 118, 222, 166], 'point-1': [270, 118, 306, 166], 'point-2': [306, 118, 350, 166],
        ...Object.fromEntries(BUTTONS.map((id, k) => [id, [6 + (k % 4) * 43, k < 4 ? 73 : 103.5, 49 + (k % 4) * 43, k < 4 ? 103.5 : 132.5]]))
    };
    function key(id, name, marks, pressed) {
        const [x, y, right, bottom] = REACH[id], w = right - x, h = bottom - y;
        return `<g role="button" tabindex="0" data-id="${id}" aria-label="${name}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`} style="cursor:pointer">${marks}${art().rect(x, y, w, h, { fill: 'transparent', mark: 'hit' })}</g>`;
    }

    /* The outline of the holster and of the housing: round shoulders and a slight waist. x is the left edge at the corners. */
    function shell(x, waist, top, bottom, r) {
        const s = r * 0.42, side = (a, b, up) => up ? `V 250 C ${a} 232 ${b} 226 ${b} 206 V 128 C ${b} 100 ${a} 96 ${a} 74` : `V 74 C ${a} 96 ${b} 100 ${b} 128 V 206 C ${b} 226 ${a} 232 ${a} 250`, R = 184 - x;
        return `M ${x + r} ${top} H ${R - r} C ${R - s} ${top} ${R} ${top + s} ${R} ${top + r} ${side(R, 184 - waist)} V ${bottom - r} C ${R} ${bottom - s} ${R - s} ${bottom} ${R - r} ${bottom} H ${x + r} C ${x + s} ${bottom} ${x} ${bottom - s} ${x} ${bottom - r} ${side(x, waist, true)} V ${top + r} C ${x} ${top + s} ${x + s} ${top} ${x + r} ${top} Z`;
    }
    // The holster is thicker at its four corners, where the meter lands when it falls.
    const HOLSTER = [
        'M 92 3.4 H 120 C 126 3.4 126 0.6 132 0.6 H 155 C 173 0.6 183.4 11 183.4 29 V 50 C 183.4 57 179.8 57 179.8 64',      // the top and the right shoulder
        'C 179.8 92 178.6 100 178.6 130 V 206 C 178.6 236 179.8 244 179.8 266 C 179.8 273 183.4 273 183.4 280 V 306',
        'C 183.4 324 173 334.6 155 334.6 H 132 C 126 334.6 126 332.4 120 332.4 H 64 C 58 332.4 58 334.6 52 334.6 H 29',
        'C 11 334.6 0.6 324 0.6 306 V 280 C 0.6 273 4.2 273 4.2 266 C 4.2 244 5.4 236 5.4 206 V 130',
        'C 5.4 100 4.2 92 4.2 64 C 4.2 57 0.6 57 0.6 50 V 29 C 0.6 11 11 0.6 29 0.6 H 52 C 58 0.6 58 3.4 64 3.4 Z'
    ].join(' ');
    function housing() {
        const { path } = art(), bends = 'M 4.4 44 V 28 C 4.4 12 12 4.4 28 4.4 H 46 M 138 4.4 H 156 C 172 4.4 179.6 12 179.6 28 V 44 M 179.6 286 V 307 C 179.6 323 172 330.8 156 330.8 H 138 M 46 330.8 H 28 C 12 330.8 4.4 323 4.4 307 V 286', groove = (color, width, move) => `<path d="${bends}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="1.3 4" stroke-dashoffset="${move}" opacity="0.6"/>`;
        return '<g data-mark="housing">' + `<g transform="translate(0 1.4)">${path(HOLSTER, { fill: '#10232c', color: '#10232c', width: 0.8 })}</g>` + path(HOLSTER, { fill: paint('holster'), color: '#86b0c1', width: 0.6 }) + groove('#132c38', 4.4, 0) + groove('#a9cbd8', 4.4, 1.2).replace('1.3 4', '0.5 4.8').replace('0.6', '0.45') +
            path(shell(7.4, 8, 7.2, 328.6, 18), { fill: '#08090b', color: '#08090b', width: 1.6 }) + path(shell(8.4, 9, 8.2, 327.6, 17), { fill: paint('case'), color: paint('edge'), width: 1.2 }) + '</g>';
    }

    // ---------- The display ----------
    /* Seven segments: a on top, then clockwise to f, and g in the middle. */
    const SEGMENTS = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', O: 'abcdef', L: 'def', E: 'adefg', A: 'abcefg', d: 'bcdeg' };
    const DIGIT = { x: 35, y: 18.6, w: 15.5, h: 26.5, step: 23.4, t: 3.5 };
    function segment(name, k) {
        const { x, y, w, h, step, t } = DIGIT, q = t / 2, at = { a: [q, q], b: [w - q, q], c: [w - q, h / 2], d: [q, h - q], e: [q, h / 2], f: [q, q], g: [q, h / 2] }[name], flat = 'adg'.includes(name), long = (flat ? w : h / 2 + q) - t - 0.5;
        const pts = [[0, 0], [q, -q], [long - q, -q], [long, 0], [long - q, q], [q, q]].map(([u, v]) => flat ? [at[0] + 0.25 + u, at[1] + v] : [at[0] - v, at[1] + 0.25 + u]);
        return 'M ' + pts.map(([u, v]) => `${(x + k * step + u + (h - v) * 0.09).toFixed(1)} ${(y + v).toFixed(1)}`).join(' L ') + ' Z';
    }
    const point = k => `M ${(DIGIT.x + k * DIGIT.step + DIGIT.w + 1.9).toFixed(1)} ${DIGIT.y + DIGIT.h - 3.5} h 3.4 v 3.5 h -3.4 Z`, MINUS = 'M 18.5 30.2 h 10 v 3.4 h -10 Z';
    /* The end of the scale below the digits. It is the range that the meter picks for this reading: 6000 counts, and the number of
       digits after the point tells which one. For OL it is the end of the last range of the setting. */
    const fullScale = r => !r.number || r.number === 'LEAd' ? 0 : r.number === 'OL' ? { 'MΩ': 50, V: 2, mV: 600, 'µA': 6000 }[r.unit] : 6000 / 10 ** (r.number.split('.')[1] || '').length;
    /* 33 segments, as the manual says: the lit ones are to all of them as the reading is to the end of the scale. OL is past the end. */
    const BARS = 33, barPath = n => Array.from({ length: n }, (_, i) => `M ${25 + i * 4} 49 h 3 v 6 h -3 Z`).join(' ');
    const lit = r => r.number === 'OL' ? BARS : fullScale(r) ? Math.round(BARS * Math.abs(Number(r.number.replace('−', '-'))) / fullScale(r)) : 0;
    function display(s, r) {
        const { rect, line, text } = art(), off = s.sw === 'off', ink = { color: LCD_INK, plain: true }, ghost = d => `<path d="${d}" fill="${LCD_INK}" opacity="0.07"/>`, on = (d, mark) => `<path d="${d}" fill="${LCD_INK}" data-mark="${mark}"/>`, out = [];
        out.push(rect(10, 9.6, 164, 63, { fill: paint('bezel'), color: '#59616b', width: 1, r: 9 }), rect(14.5, 13.8, 155, 55.8, { fill: paint(off ? 'dark' : s.light ? 'lit' : 'lcd'), color: '#050607', width: 1.4, r: 4, mark: 'display' }));
        // A faint reflection, below the digits, so that it makes none of them paler.
        out.push(`<path d="M 112 14.5 H 137 L 101 69 H 76 Z M 143 14.5 H 150 L 114 69 H 107 Z" fill="#ffffff" opacity="${off ? 0.07 : 0.12}"/>`);
        if (!off) {
            const chars = [...r.number.replace(/[−.]/g, '')], first = 4 - chars.length, full = fullScale(r), minus = r.number.startsWith('−'), dot = r.number.indexOf('.') - (minus ? 1 : 0), n = lit(r);
            out.push(ghost([0, 1, 2, 3].map(k => [...'abcdefg'].map(c => segment(c, k)).join(' ')).join(' ')).replace('/>', ' data-mark="unlit"/>'), ghost([0, 1, 2].map(point).join(' ') + MINUS), ghost(barPath(BARS)));
            chars.forEach((c, i) => out.push(on([...SEGMENTS[c]].map(name => segment(name, first + i)).join(' '), 'digit')));
            if (dot > 0) out.push(on(point(first + dot - 1), 'point'));
            if (minus) out.push(on(MINUS, 'minus'));
            // The bar shows the sign of the input, also when the number is OL.
            if (minus || r.below) out.push(on('M 17 51.2 h 5 v 1.8 h -5 Z', 'minus-bar'));
            if (n) out.push(on(barPath(n), 'bar'));
            // The scale in quarters, as the manual describes it for 60 V: 0, 15, 30, 45 and 60.
            if (full) for (let i = 0; i < 5; i++) {
                const x = 24.5 + i * 33, end = i === 4 && full >= 100;
                out.push(line(x, 56, x, 57.4, { color: LCD_INK, width: 1 }), text(end ? 167 : x, 67.2, String(full * i / 4), { ...ink, size: 12, anchor: end ? 'end' : 'middle', mark: 'scale' }));
            }
            out.push(text(129, 44.3, r.unit, { ...ink, bold: true, size: 16, anchor: 'start', mark: 'unit' }), text(129, 26, r.kind || '', { ...ink, bold: true, size: 12, anchor: 'start', mark: 'kind' }));
        }
        // The window lies deeper than its frame, so the upper and the left edge throw a shadow on it.
        out.push(`<path d="M 16 68 V 18.5 Q 16 15.3 19.2 15.3 H 168" fill="none" stroke="#000000" stroke-width="2" opacity="${s.light && !off ? 0.16 : 0.3}"/>`);
        return `<g role="img" aria-label="Display: ${off ? 'off' : [r.number || 'no number', r.unit, r.kind].filter(Boolean).join(' ')}" data-mark="reading">${out.join('')}</g>`;
    }

    // ---------- The front ----------
    /* A key of rubber in its opening. The part with the mark face moves when it is pressed. */
    function rubber(id, k) {
        const { rect, circle, line } = art(), x = [10.5, 52, 93.7, 135.3][k % 4], y = k < 4 ? 75 : 104.8, mx = x + 19, my = y + 13.2, rows = [].concat(FACES[id][0] || []), round = id === 'light';
        const well = round ? circle(mx, my, 14, { fill: '#0a0b0d', color: '#565e68', width: 0.8 }) : rect(x - 0.6, y - 0.6, 39.2, 27.8, { fill: '#0a0b0d', color: '#565e68', width: 0.8, r: 7.5 });
        const fill = paint(id === 'yellow' ? 'yellow' : 'rubber'), top = id === 'yellow' ? '#fff3c4' : '#a3acb7';
        const body = round ? circle(mx, my, 12.4, { fill }) + `<path d="M ${mx - 10.6} ${my + 3.4} A 11.2 11.2 0 0 1 ${mx + 3.4} ${my - 10.6}" fill="none" stroke="${top}" stroke-width="1" stroke-linecap="round" opacity="0.8"/>`
            : rect(x + 0.9, y + 0.7, 36.2, 25, { fill, r: 6.4 }) + `<path d="M ${x + 1.6} ${y + 18} V ${y + 7.2} Q ${x + 1.6} ${y + 1.4} ${x + 7.4} ${y + 1.4} H ${x + 29}" fill="none" stroke="${top}" stroke-width="0.8" stroke-linecap="round" opacity="0.8"/>`;
        const sun = () => circle(mx, my, 3.5, { color: PRINT, width: 1.4 }) + Array.from({ length: 8 }, (_, i) => { const [c, q] = [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]; return line(mx + 5.8 * c, my + 5.8 * q, mx + 8.2 * c, my + 8.2 * q, { color: PRINT, width: 1.3 }); }).join('');
        return `${well}<g data-mark="face">${body}${round ? sun() : id === 'beep' ? waves(mx - 4, my) : rows.map((t, i) => label(mx, my + (rows.length > 1 ? 13.2 * i - 2.4 : 4.2), t, { size: 11.5, wide: WIDTH[t] })).join('')}</g>`;
    }
    /* The rotary switch. The light stays at the top left while the grip turns. */
    function knob(angle) {
        const { circle, line } = art(), a = angle * Math.PI / 180, sin = Math.sin(a), cos = Math.cos(a), at = (u, v, move = 0) => [CX + u * sin + v * cos + move, CY - u * cos + v * sin + move * 1.3];
        const grip = move => 'M ' + [[-26, -6.5], [14, -6.5], [28, -2.5], [28, 2.5], [14, 6.5], [-26, 6.5]].map(([u, v]) => at(u, v, move).map(n => n.toFixed(1)).join(' ')).join(' L ') + ' Z', sunny = cos + sin < 0 ? 1 : -1;
        const shape = (d, color, more = '') => `<path d="${d}" fill="${color}" stroke="${color}" stroke-width="5" stroke-linejoin="round"${more}/>`;
        return circle(CX + 1, CY + 1.6, KNOB + 1.8, { fill: '#0a0b0d' }) + circle(CX, CY, KNOB, { fill: paint('knob'), color: '#707984', width: 0.8 }) +
            `<circle cx="${CX}" cy="${CY}" r="${KNOB - 2.4}" fill="none" stroke="#08090b" stroke-width="3.4" stroke-dasharray="1.6 1.9" opacity="0.75"/>` + circle(CX, CY, KNOB - 5.4, { fill: paint('dish'), color: '#0d0f12', width: 1 }) +
            shape(grip(2.2), '#08090b', ' opacity="0.6"') + shape(grip(0), paint('grip')) + [-22, -18, -14, -10, -6, -2, 2, 6].map(u => [-1, 1].map(v => line(...at(u, v * 4.6), ...at(u, v * 8), { color: '#15181c', width: 1.7 })).join('')).join('') +
            line(...at(-24, 8.9 * sunny), ...at(13, 8.9 * sunny), { color: '#d5dbe2', width: 0.8 }) + line(...at(13, 0), ...at(28.5, 0), { color: '#ffffff', width: 4, mark: 'pointer' });
    }
    function front(s, r) {
        const { rect, circle, line, path } = art(), out = [];
        // data-moving: schematic-normalize.js enlarges small print, but leaves it in its place.
        out.push('<g data-moving="">', housing(), display(s, r));
        BUTTONS.forEach((id, k) => out.push(key(id, FACES[id][1], rubber(id, k), id === 'yellow' ? s.dc : undefined)));
        out.push(knob(SWITCH.find(p => p.id === s.sw).angle));
        // A printed line at each position. The chosen one is longer, and its label has a frame.
        for (const p of SWITCH) {
            const [x, y, w, h] = AROUND[p.id], here = p.id === s.sw, a = p.angle * Math.PI / 180, ring = d => [CX + d * Math.sin(a), CY - d * Math.cos(a)];
            out.push(line(...ring(KNOB + 3.2), ...ring(KNOB + 5.6), { color: here ? '#ffffff' : SOFT, width: here ? 3 : 1.5 }));
            out.push(key('sw-' + p.id, 'Switch: ' + p.name, (here ? rect(x - w / 2, y - h / 2, w, h, { fill: '#101317', color: '#ffffff', width: 1.6, r: 5 }) : '') + LABELS[p.id](x, y), here));
        }
        // The sockets, with the printed lines to COM and the two fuses.
        const flowing = Math.abs(r.flow || 0) > 1e-9, wires = { A: 'M 36 275 H 122 V 305.5 H 148', mA: 'M 36 311.5 H 148' };
        for (const [k, d] of Object.entries(wires)) out.push(path(d, { color: s.red === k && flowing ? BAND : '#97a4b1', width: s.red === k && flowing ? 5 : 1.4, mark: s.red === k && flowing ? 'inside' : '' }));
        out.push(rect(62, 267, 36, 16, { fill: '#23272c', color: PRINT, width: 1.3, r: 2 }), label(80, 279.5, '10 A'), label(80, 296, 'FUSED', { bold: false, color: SOFT }));
        out.push(rect(56, 300, 48, 16, { fill: '#23272c', color: s.blown ? RED : PRINT, width: 1.3, r: 2, mark: 'fuse' }), label(80, 312.5, '400 mA', { color: s.blown ? RED : PRINT }), label(80, 327, s.blown ? 'BLOWN' : 'FUSED', { bold: s.blown, color: s.blown ? RED : SOFT }));
        if (s.blown) out.push(line(58, 318, 102, 298, { color: RED, width: 2 }));
        const names = { A: ['A', 30, 261], mA: ['mA µA', 30, 300], V: ['V Ω', 141, 260], COM: ['COM', 154, 299.5] };
        for (const [k, [x, y]] of Object.entries(JACK)) {
            const [name, nx, ny] = names[k];
            out.push(key(k === 'COM' ? 'com' : 'plug-' + k, k === 'COM' ? 'Socket COM' : 'Red plug into the socket ' + name,
                circle(x, y, 11.4, { fill: '#08090b' }) + circle(x, y, 10.4, { fill: paint(k === 'COM' ? 'black' : 'red'), color: k === 'COM' ? '#aab4bf' : '#ff9ba3', width: 0.9 }) + circle(x, y, 6.6, { fill: paint('hole'), color: '#050607', width: 1.2 }) + `<circle cx="${x}" cy="${y}" r="3.6" fill="none" stroke="#8b949f" stroke-width="1.1"/>` +
                label(nx, ny, name) + (k === 'V' ? diode(x + 1, y - 19) : ''), k === 'COM' ? undefined : k === s.red));
        }
        return out.join('') + '</g>';
    }

    // ---------- The leads ----------
    const LEAD = { red: { edge: '#5c0f19', body: '#dc3b48', shine: '#ffa3aa' }, black: { edge: '#7b8793', body: '#22272d', shine: '#717b86' } };
    /* A probe with its tip at 0, 0, seen from the front. It points up, or to the right after a quarter turn. */
    function probeAt(x, y, color, flat) {
        const { rect, path } = art(), fill = paint(color + '-across'), edge = { color: LEAD[color].edge, width: 0.9 };
        return `<g transform="translate(${x} ${y})${flat ? ' rotate(90)' : ''}">` + path('M 0 0 L 1.3 4 V 12 H -1.3 V 4 Z', { fill: paint('metal-across'), color: '#dfe7ef', width: 0.5 }) + rect(-2.6, 8.5, 5.2, 7, { fill, ...edge, r: 1.2 }) +
            path('M -3.6 17 C -5.4 24 -5.2 30 -4.6 38 L -3.6 52 Q -3.4 54.5 0 54.5 Q 3.4 54.5 3.6 52 L 4.6 38 C 5.2 30 5.4 24 3.6 17 Z', { fill, ...edge }) + rect(-6.4, 14.2, 12.8, 3.8, { fill, ...edge, r: 1.9 }) +
            [23, 26.4, 29.8, 33.2].map(v => `<path d="M -3.4 ${v} H 3.4" stroke="#0a0b0d" stroke-width="1.3" stroke-linecap="round" opacity="0.5"/>`).join('') + '</g>';
    }
    // From each socket: the end of the arm of the plug, and the way of its cable around the meter.
    const WAY = { V: [[170.5, 276.5]], COM: [[170.5, 316]], mA: [[37.5, 327], 'C 42 336 48 341 62 341 L 170 341 C 200 341'], A: [[16, 277], 'C 3 279 4 290 4 300 L 4 318 C 4 336 12 341 26 341 L 170 341 C 200 341'] };
    /* The arm of a plug, a little thinner at its end. */
    function armAt([sx, sy], [x, y], { edge, body, shine }) {
        const long = Math.hypot(x - sx, y - sy), [u, v] = [(sy - y) / long, (x - sx) / long], side = u + v > 0 ? -1 : 1, corner = (px, py, wide) => `${(px + u * wide).toFixed(1)} ${(py + v * wide).toFixed(1)}`;
        return `<path d="M ${corner(sx, sy, 6)} L ${corner(x, y, 4.2)} L ${corner(x, y, -4.2)} L ${corner(sx, sy, -6)} Z" fill="${body}" stroke="${edge}" stroke-width="1.4" stroke-linejoin="round"/><path d="M ${corner(sx, sy, 4 * side)} L ${corner(x, y, 2.6 * side)}" stroke="${shine}" stroke-width="1.3" stroke-linecap="round" opacity="0.8"/>`;
    }
    /* The two leads. A probe that is on no point lies beside the meter. Each lead has an edge of its own, so that it reads as
       a cable where the two cross. */
    function leads(s, r) {
        const { circle, text } = art(), out = [], both = s.at.red && s.at.red === s.at.black, flowing = Math.abs(r.flow || 0) > 1e-9, bands = [];
        for (const probe of ['black', 'red']) {
            const n = s.at[probe], { edge, body, shine } = LEAD[probe], socket = probe === 'red' ? s.red : 'COM', [end, way] = WAY[socket], [sx, sy] = JACK[socket], to = n ? OX + SPOT[n][0] + (both ? (probe === 'red' ? -7 : 7) : 0) : 249;
            // A point close by needs a tighter bend.
            const from = `M ${end[0]} ${end[1]} ${way || `C ${Math.min(206, 170 + (to - 170) * 0.6).toFixed(1)} ${end[1] + 3}`}`, low = (252 + Math.min(48, (to - 170) * (way ? 1.5 : 0.8))).toFixed(1);
            let d, handle;
            if (n) {
                const y = OY + SPOT[n][1] + 6;
                d = `${from} ${to} ${low} ${to} ${Math.max(y + 48, 250)} L ${to} ${y + 53}`;
                handle = probeAt(to, y, probe);
            } else {
                const y = probe === 'red' ? 266 : 300;
                d = `${from} 200 ${y} ${to} ${y}`;
                handle = probeAt(302, y, probe, true) + text(308, y + 4.5, probe, { size: 12, anchor: 'start' });
            }
            const cable = (color, width, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${more}/>`;
            if (flowing) bands.push(cable(BAND, 8.8, 'stroke-linecap="round" opacity="0.75" data-mark="band"'));
            // The cable, its sleeve with ribs next to the plug, the arm and the cap of the plug.
            out.push(cable(edge, 6), cable(body, 4.4, `data-mark="lead-${probe}"`), cable(shine, 1.1, 'transform="translate(-0.8 -0.8)" opacity="0.75"'),
                cable(edge, 7.4, 'stroke-dasharray="13.5 999"'), cable(body, 8.4, 'stroke-dasharray="0 1 2 1.4 2 1.4 2 1.4 2 999"'),
                armAt([sx, sy], end, LEAD[probe]), circle(sx, sy, 8.8, { fill: paint(probe), color: edge, width: 1 }), circle(sx, sy, 5.4, { fill: 'none', color: shine, width: 0.8 }), handle);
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
        return { r, words: said, svg: `<svg viewBox="0 0 ${W} ${H}" class="ga" role="group" aria-label="A multimeter and a circuit. ${said}">${defs()}${front(s, r)}${inner}${points(s)}${leads(s, r)}</svg>` };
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
            // A key of rubber goes down under the finger and comes back.
            view.querySelector(`[data-id="${id}"] [data-mark="face"]`)?.animate?.([{ transform: 'translate(0.7px, 1.5px)' }, { transform: 'translate(0.7px, 1.5px)', offset: 0.5 }, { transform: 'none' }], 220);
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
