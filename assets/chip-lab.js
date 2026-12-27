/**
 * ChipLab: shared data and drawings for Module 34, Chip Design Flow.
 *
 * One small design runs through the module: tick5, a counter from 0 to 4 that
 * raises req for one clock in every five. Everything here is calculated from
 * its netlist or from the rules of its RTL. tools/test-chip-design.js works the
 * same values out a second time without this file, and tools/test-chip-flow.js
 * reads the map.
 *
 *   ChipLab.FLOW               the 28 entries of the map: 19 boxes, 3 checks, 6 notes
 *   ChipLab.flow({open})       the map as an SVG, with one entry marked
 *   ChipLab.flowMap(host)      the map with its panel and the Back and Next buttons
 *   ChipLab.tick5              cells, nets, evalComb, behavior, equiv, run
 *   ChipLab.nandFlop(event)    a flip-flop from nine NAND gates, node values per gate delay
 *   ChipLab.restAfter(d, t)    when its outputs come to rest if D changes close to the clock edge
 *   ChipLab.wave(levels, o)    one digital trace. null stands for X, an unknown value
 *   ChipLab.code(x, y, s, o)   a line of code in a drawing, in the font of the listings
 *
 * Drawing goes through GridArt, looked up at call time, so that a test can
 * collect what is drawn.
 */
window.ChipLab = (() => {
    'use strict';

    // ---------- The flow map ----------
    const lesson = (id, text) => ({ id, text });
    const FLOW = [
        { id: 'spec', name: 'System specification', lines: ['System', 'specification'], link: lesson('34-2', 'Lesson 34-2 shows all eight points of it.'),
            text: 'The task, in numbers that can be checked. For tick5 it says: one pulse on req in every 5 clocks, a clock of 1 GHz, and a first pulse 5 clock edges after reset ends. The inside of the block is not decided yet.' },
        { id: 'arch', name: 'Architectural design', lines: ['Architectural', 'design'], link: lesson('34-2', 'Lesson 34-2 compares the two structures.'),
            text: 'This step picks a structure. tick5 could count in binary with 3 flip-flops, or pass a single 1 around a ring of 5. We take the binary counter and add one flip-flop for req.' },
        { id: 'behavior', name: 'Functional or behavioral design', lines: ['Functional or', 'behavioral design'], link: lesson('34-2', 'Lesson 34-2 has the program.'),
            text: 'A short program prints the value that req should have after each clock edge. For tick5 that is a 1 after every fifth edge and a 0 after all the others. In box 5 the RTL is compared with this program.' },
        { id: 'rtl', name: 'RTL design (HDL)', lines: ['RTL design (HDL)'], link: lesson('34-3', 'Lesson 34-3 shows the text in three languages.'),
            text: 'The design becomes a text in an HDL such as Verilog. tick5 has two registers, the counter q with 3 bits and req with 1 bit. If q goes from 4 back to 0 and reset is 0, req goes high at the same edge. The gates follow in box 6.' },
        { id: 'verify', name: 'Functional verification', lines: ['Functional', 'verification'], link: lesson('34-3', 'Lesson 34-3 steps through the simulation.'),
            text: 'A simulator runs the RTL together with a testbench. That is extra code that drives clk and reset and compares req with the behavioral model. After a wrong value you correct the RTL, and only boxes 4 and 5 run again.' },
        { id: 'synthesis', name: 'Logic synthesis', lines: ['Logic synthesis'], link: lesson('32-29', 'Lesson 32-29 shows which Verilog a synthesis tool turns into gates.'),
            text: 'A tool reads the RTL and picks gates from a cell library, a list of gates that the chosen factory can build. It looks for small gates that still meet the clock of box 1. For tick5 our netlist has 10 gates and 4 flip-flops. Other choices of gates can do the same job.' },
        { id: 'netlist', name: 'Gate-level netlist', lines: ['Gate-level netlist'], link: lesson('34-4', 'Lesson 34-4 shows the whole netlist.'),
            text: 'The netlist is the result of box 6. In tick5 it lists 14 cells and 16 nets. Each cell has a name, a type such as NOR2 and a net at every pin. The list holds no positions and no wire lengths.' },
        { id: 'logic-check', name: 'Logical verification', lines: ['Logical', 'verification'], link: lesson('32-31', 'Lesson 32-31 shows a testbench that compares a design with a reference.'),
            text: 'Does the netlist still do what the RTL says? The logic of tick5 has 4 inputs: reset and three counter bits. There are 16 cases, and both forms must agree in all of them. If the tool made the error, box 6 runs again. If the RTL has to change, the work goes back to box 4.' },
        { id: 'partition', name: 'Partitioning', lines: ['Partitioning'], link: null,
            text: 'A large chip is cut into blocks that are small enough for one team and one run of the tools. A good cut crosses few nets. The whole of tick5 would be a tiny part of one block.' },
        { id: 'plan', name: 'Chip planning', lines: ['Chip planning'], link: null,
            text: 'This step is also called floorplanning. It fixes the size and shape of the chip, and it gives each block a place, its pins and its rows for the cells. The supply wires are planned here as well. tick5 is one block, and our drawing gives it 4 rows.' },
        { id: 'place', name: 'Placement', lines: ['Placement'], link: null,
            text: 'Each of the 14 cells gets a place in a row. Cells that share a net should sit close together, because a long wire slows the signal down. A tool calculates rough places for all cells first and then improves them step by step.' },
        { id: 'clock-tree', name: 'Clock tree synthesis', lines: ['Clock tree', 'synthesis'], link: lesson('9-8', 'Lesson 9-8 covers the same problem on a circuit board.'),
            text: 'The clock signal has to reach all flip-flops at nearly the same time. A large chip needs a tree of buffers for that. A buffer passes its input on with more strength. The tool adds the buffers to the netlist. tick5 has only 4 flip-flops, and our drawing gives it no buffers.' },
        { id: 'route', name: 'Signal routing', lines: ['Signal routing'], link: null,
            text: 'Now the nets become metal wires. They run on several metal layers, and small contacts called vias join one layer to the next. In tick5 the wire for net q0 has to reach 5 pins.' },
        { id: 'timing', name: 'Timing closure', lines: ['Timing closure'], link: lesson('32-8', 'Lesson 32-8 checks the setup and hold time of one path.'),
            text: 'The wires and their delays are known now. In tick5 a signal has less than 1 ns to get from one flip-flop to the next. If it arrives too late or too early, the tools change or move cells and check again. Timing is closed when every signal arrives in time. A first estimate without wires follows box 6.' },
        { id: 'layout', name: 'Physical layout', lines: ['Physical layout'], link: lesson('29-7', 'Lesson 29-7 goes through the layouts of three circuit boards.'),
            text: 'The result is a drawing made of shapes on many layers, with transistors at the bottom and metal above. It is saved as one file, and the factory makes its masks from that file. A mask works like a stencil for one layer.' },
        { id: 'signoff', name: 'Physical verification and sign-off', lines: ['Verification', 'and sign-off'], link: null,
            text: 'The last checks before the factory gets the file. DRC measures the shapes, LVS compares the wiring with the netlist, and ERC looks for open gate inputs. The timing is checked once more. Sign-off means that all of them have passed. Many errors are repaired in the layout. If an error needs new RTL, boxes 4 to 16 run again.' },
        { id: 'fab', name: 'Fabrication', lines: ['Fabrication'], link: null,
            text: 'The factory builds the layers one after the other on a wafer, a round slice of silicon. One wafer carries many copies of the chip. From here on, a change in the design needs new masks.' },
        { id: 'package', name: 'Packaging and testing', lines: ['Packaging', 'and testing'], link: lesson('32-10', 'Lesson 32-10 shows how extra logic makes a chip easier to test.'),
            text: 'Each chip on the wafer, called a die, is tested first. Then the wafer is cut, and the good dies go into packages with pins that can be soldered. The finished part is tested again. Both tests look for faults from the factory. For tick5 a tester could count the pulses on req.' },
        { id: 'chip', name: 'Chip', lines: ['Chip'], link: null,
            text: 'This is the finished part. On a board with a supply, a 1 GHz clock and a short reset, req gives a pulse every 5 ns. A pin is a much larger load than a gate, so a real chip has strong drivers in front of its pins. Our 14 cells leave them out.' },
        { id: 'drc', name: 'DRC: design rule check', lines: ['DRC'], beside: 'signoff', link: lesson('29-7', 'Lesson 29-7 shows on three circuit boards what such a check does not find.'),
            text: 'The factory needs a minimum width and a minimum distance for every shape. This check measures the whole layout against these rules. The netlist plays no part in it, so a layout can pass and still be wired wrong.' },
        { id: 'lvs', name: 'LVS: layout versus schematic', lines: ['LVS'], beside: 'signoff', link: null,
            text: 'This check reads the transistors and wires back out of the layout and compares them with the netlist. For tick5 it must find the 14 cells with the same connections. A missing contact or two touching wires show up here.' },
        { id: 'erc', name: 'ERC: electrical rule check', lines: ['ERC'], beside: 'signoff', link: null,
            text: 'This check looks for connections that are wrong in any circuit, such as a gate input that nothing drives or a short between the supply and ground.' },
        { id: 'hdl', name: 'HDL: hardware description language', lines: ['HDL'], beside: 'rtl', link: lesson('34-3', 'Lesson 34-3 explains how to read an HDL.'),
            text: 'An HDL text describes circuit parts that all work at the same time. A simulator can run all of it. A synthesis tool turns only the part that describes hardware into gates. Verilog, SystemVerilog and VHDL are three such languages.' },
        { id: 'vhdl', name: 'VHDL', lines: ['VHDL'], beside: 'rtl', link: lesson('34-3', 'Lesson 34-3 has tick5 in VHDL.'),
            text: 'A VHDL text has two parts. The entity lists the pins of tick5, and the architecture describes its logic. In box 2 the same word, architecture, means the choice of a structure.' },
        { id: 'verilog', name: 'Verilog', lines: ['Verilog'], beside: 'rtl', link: lesson('34-3', 'Lesson 34-3 has tick5 in Verilog.'),
            text: 'The language of the first RTL text in this module. Its own IEEE standard has the number 1364, and the last edition is from 2005. Since 2009 the SystemVerilog standard has taken its place.' },
        { id: 'sv', name: 'SystemVerilog', lines: ['SystemVerilog'], beside: 'rtl', link: lesson('34-3', 'Lesson 34-3 has tick5 in SystemVerilog.'),
            text: 'SystemVerilog grew out of Verilog and is IEEE standard 1800. In tick5 the clocked block begins with always_ff, where Verilog has only always. The letters ff tell the tool that this block has to become flip-flops.' },
        { id: 'wires', name: 'Gates plus wires', lines: ['Gates plus wires'], beside: 'netlist', link: lesson('34-4', 'Lesson 34-4 shows the netlist by cell and by net.'),
            text: 'A gate-level netlist has two halves: the gates that are used and the wires between them. In tick5 the net q0 joins 5 pins. A list of gates alone would not tell you what the circuit does.' },
        { id: 'flop', name: 'Flip-flop from NAND gates', lines: ['Flip-flop from NAND gates'], beside: 'netlist', link: lesson('34-5', 'Lesson 34-5 shows it step by step.'),
            text: 'In the netlist a flip-flop is one cell. Inside, it is a circuit of its own. Nine NAND gates with two inputs each can form a flip-flop that takes D at the rising clock edge.' }
    ];
    const MAIN = 19;                                        // the boxes of the flow itself, in order
    /* What goes into each of the 19 boxes, what comes out, and what checks it. */
    const FACTS = {
        spec: ['a request for one pulse in five clocks', 'numbers for clock, reset and first pulse', 'the customer'],
        arch: ['the numbers from box 1', 'a binary counter, 3 flip-flops plus 1 for req', 'a review against box 1'],
        behavior: ['the numbers from box 1', 'a short program', 'comparing its output with box 1'],
        rtl: ['the structure from box 2', 'a page of Verilog', 'box 5'],
        verify: ['the RTL and the program from box 3', 'a pass or a list of errors', 'a review of the cases that were run'],
        synthesis: ['RTL, cell library and timing numbers from box 1', '14 cells and 16 nets', 'box 8'],
        netlist: ['the cells and nets from box 6', 'a text file for the back end', 'box 8'],
        'logic-check': ['the RTL and the netlist', 'equal, or a list of the differences', 'trying all 16 input cases'],
        partition: ['the netlist of a large chip', 'several smaller blocks', 'counting the nets between the blocks'],
        plan: ['the blocks from box 9 and their areas', 'an outline with rows, pins and supply wires', 'adding up the widths of the cells'],
        place: ['the netlist and the rows', 'a place for each of the 14 cells', 'adding up the estimated lengths of the wires'],
        'clock-tree': ['the places of the 4 flip-flops', 'clock wires, on a large chip with buffers', 'comparing the arrival times of the clock'],
        route: ['the places and the nets', 'metal wires and vias', 'a search for open nets and touching wires'],
        timing: ['the delays of cells and wires', 'signals that arrive neither too late nor too early', 'the setup and hold times'],
        layout: ['the cells and the wires', 'one file full of shapes', 'box 16'],
        signoff: ['the layout and the netlist', 'the go-ahead for the factory', 'DRC, LVS, ERC and a last timing check'],
        fab: ['masks and blank wafers', 'wafers full of chips', 'measurements in the factory'],
        package: ['a finished wafer', 'good parts with pins', 'a tester'],
        chip: ['a clock, a reset and a supply', 'a pulse every 5 ns', 'the customer']
    };
    const byId = id => FLOW.find(f => f.id === id);
    const number = id => FLOW.findIndex(f => f.id === id) + 1;
    /* The three ways back to the RTL. from is the box that finds the error. */
    const RETURNS = [
        { letter: 'A', from: 5, to: 4, why: 'simulation fails' },
        { letter: 'B', from: 8, to: 4, why: 'netlist differs' },
        { letter: 'C', from: 16, to: 4, why: 'layout check fails' }
    ].map(r => ({ ...r, boxes: r.from - r.to + 1 }));

    /* The page enlarges every label that is smaller than 12 px on the screen, and it does so after the
       drawing is done. On a phone the map is about as wide as its 332 units, so its letters start above 12. */
    const SIZE = 12.7, ROW = 15;
    // A name of two lines gets a higher box.
    const BOX = { w: 128, one: 27, two: 38, gap: 10, top: 38, left: [36, 196] };
    const PLACES = [FLOW.slice(0, 8), FLOW.slice(8, MAIN)].flatMap((column, side) => {
        let y = BOX.top;
        return column.map(f => { const h = f.lines.length > 1 ? BOX.two : BOX.one, at = { x: BOX.left[side], y, h }; y += h + BOX.gap; return at; });
    });
    const NOTES = [
        ['Languages for box 4', [['hdl', 46], ['vhdl', 52], ['verilog', 62], ['sv', 100]]],
        ['Inside box 7', [['wires', 110], ['flop', 170]]],
        ['Checks in box 16', [['drc', 60], ['lvs', 60], ['erc', 60]]]
    ];

    function flow(o = {}) {
        const A = GridArt, K = A.INK, W = 332, H = 632, out = [];
        const mid = i => PLACES[i].y + PLACES[i].h / 2;
        const entry = (f, x, y, w, h, n) => {
            const open = f.id === o.open, factory = n > 16 && n <= MAIN;
            const color = open ? K.warn : factory ? K.ok : n ? K.wire : K.steel, size = SIZE;
            const cx = n ? x + 12 + (w - 12) / 2 : x + w / 2, y0 = y + h / 2 - (f.lines.length - 1) * ROW / 2 + 4.4;
            return `<g role="button" tabindex="0" data-box="${f.id}" aria-label="${f.name.replace(/&/g, '&amp;')}" style="cursor:pointer">` +
                A.rect(x, y, w, h, { fill: open ? '#3a3115' : K.fill, color, width: open ? 2.4 : 1.4, r: 5 }) +
                (n ? A.text(x + 5, y + h / 2 + 4.4, n, { size, color: K.soft, anchor: 'start', plain: true }) : '') +
                f.lines.map((t, i) => A.text(cx, y0 + i * ROW, t, { size, plain: true })).join('') + '</g>';
        };
        // The way forward.
        for (let i = 0; i < MAIN - 1; i++) {
            if (i === 7) continue;
            const { x, y, h } = PLACES[i], cx = x + BOX.w / 2, tip = PLACES[i + 1].y;
            out.push(A.line(cx, y + h, cx, tip - 2, { color: K.soft, width: 1.6 }), A.head(cx, tip, 0, 1, K.soft, 6));
        }
        const r1 = BOX.left[0] + BOX.w, l2 = BOX.left[1];
        out.push(A.path(`M${r1} ${mid(7)} H183 V${mid(8)} H${l2 - 3}`, { color: K.soft, width: 1.6 }), A.head(l2, mid(8), 1, 0, K.soft, 7));
        // The three ways back to the RTL.
        const badge = (x, y, letter) => A.rect(x - 8.5, y - 8.5, 17, 17, { fill: K.bg, color: K.hot, r: 8.5 }) + A.text(x, y + 4.5, letter, { size: SIZE, color: K.hot, plain: true, bold: true });
        const back = (d, tip, dir, letter, x, y) => out.push(A.path(d, { color: K.hot, width: 1.6 }), A.head(tip, dir[1], dir[0], 0, K.hot, 7),
            badge(x, y, letter));
        const x1 = BOX.left[0], rtl = mid(3);
        back(`M${x1} ${mid(4)} H24 V${rtl + 6} H${x1 - 3}`, x1, [1, rtl + 6], 'A', 24, (rtl + 6 + mid(4)) / 2);
        back(`M${x1} ${mid(7)} H10 V${rtl - 6} H${x1 - 3}`, x1, [1, rtl - 6], 'B', 10, mid(5) + 18);
        back(`M${l2 + BOX.w} ${mid(15)} H328 V26 H172 V${rtl} H${r1 + 3}`, r1, [-1, rtl], 'C', 302, 26);
        out.push(A.text(x1 + BOX.w / 2, 12, 'Front end', { size: SIZE, color: K.soft }), A.text(l2 + BOX.w / 2 - 4, 12, 'Back end, then factory', { size: SIZE, color: K.soft }));
        out.push(A.text(x1, 406, 'Ways back to box 4', { size: SIZE, color: K.soft, anchor: 'start' }));
        RETURNS.forEach((r, i) => out.push(badge(x1 + 9, 424 + i * 21, r.letter), A.text(x1 + 25, 428.4 + i * 21, r.why, { size: SIZE, anchor: 'start' })));
        FLOW.slice(0, MAIN).forEach((f, i) => { const { x, y, h } = PLACES[i]; out.push(entry(f, x, y, BOX.w, h, i + 1)); });
        NOTES.forEach(([title, list], k) => {
            const y = 496 + k * 50;
            let x = 10;
            out.push(A.text(x, y, title, { size: SIZE, color: K.soft, anchor: 'start' }));
            for (const [id, w] of list) { out.push(entry(byId(id), x, y + 7, w, 24, 0)); x += w + 8; }
        });
        // A picture that can be operated is a group, so that a screen reader finds the boxes in it.
        return A.svg(W, H, 'Map of the chip design flow with 19 numbered boxes. Three arrows lead back from boxes 5, 8 and 16 to box 4, the RTL design.', out).replace('role="img"', 'role="group"');
    }

    const href = id => '#module-' + id.replace('-', '/lesson-');
    const where = f => number(f.id) <= MAIN ? `Box ${number(f.id)} of ${MAIN}` : `Beside box ${number(f.beside)}`;
    const facts = f => FACTS[f.id] ? '<span style="display:block;margin-top:8px">' + ['Goes in', 'Comes out', 'Checked by'].map((t, i) => `<b>${t}:</b> ${FACTS[f.id][i]}`).join('<br>') + '</span>' : '';
    const panel = f => `<strong>${f.name}</strong> ${f.text}${facts(f)}` + (f.link ? ` <a href="${href(f.link.id)}">${f.link.text}</a>` : '');

    function flowMap(host, start = 'spec') {
        const el = typeof host === 'string' ? document.getElementById(host) : host;
        if (!el) return () => {};
        const make = (tag, cls, txt) => { const e = document.createElement(tag); e.className = cls; if (txt) e.textContent = txt; return e; };
        const frame = make('div', 'ga-steps'), pic = make('div', 'ga-step-picture'), side = make('div', 'ga-step-side'), bar = make('div', 'ga-step-bar'), say = make('div', 'ga-step-text');
        const back = make('button', 'ga-step-button', 'Back'), next = make('button', 'ga-step-button ga-step-next', 'Next step'), count = make('span', 'ga-step-count');
        frame.setAttribute('style', 'display:flex;flex-wrap:wrap;gap:0 20px;align-items:flex-start');
        pic.setAttribute('style', 'flex:1 1 300px;min-width:0');
        side.setAttribute('style', 'flex:1 1 230px;min-width:0');
        back.type = next.type = 'button';
        bar.setAttribute('data-clear-navigation', '');
        say.setAttribute('aria-live', 'polite');
        let at = byId(start);
        // Beside the flow, Back leads to the box that the entry belongs to and Next to the box after it.
        const step = d => { const i = number(at.id) <= MAIN ? number(at.id) - 1 + d : number(at.beside) - 1 + (d > 0 ? 1 : 0); return FLOW[i]; };
        function show(id) {
            at = byId(id) || at;
            pic.innerHTML = flow({ open: at.id });
            say.innerHTML = panel(at);
            count.textContent = where(at);
            back.disabled = at.id === FLOW[0].id;
            next.disabled = at.id === FLOW[MAIN - 1].id;
        }
        function choose(e) {
            const box = e.target.closest ? e.target.closest('[data-box]') : null;
            if (!box || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
            e.preventDefault();
            const id = box.getAttribute('data-box');
            show(id);
            const now = pic.querySelector(`[data-box="${id}"]`);
            if (now && e.type === 'keydown') now.focus();
            if (say.scrollIntoView) say.scrollIntoView({ block: 'nearest' });
        }
        pic.addEventListener('click', choose);
        pic.addEventListener('keydown', choose);
        back.addEventListener('click', () => show(step(-1).id));
        next.addEventListener('click', () => show(step(1).id));
        [back, count, next].forEach(e => bar.appendChild(e));
        [bar, say].forEach(e => side.appendChild(e));
        [pic, side].forEach(e => frame.appendChild(e));
        el.innerHTML = '';
        el.appendChild(frame);
        show(at.id);
        return show;
    }

    // ---------- The design: tick5 ----------
    /* [name, type, input nets, output net]. A flip-flop lists d and clk. */
    const CELLS = [
        ['U1', 'NOR2', ['reset', 'q2'], 'run'],
        ['U2', 'INV', ['run'], 'run_n'],
        ['U3', 'NOR2', ['q0', 'run_n'], 'd0'],
        ['U4', 'XNOR2', ['q1', 'q0'], 'x10'],
        ['U5', 'NOR2', ['run_n', 'x10'], 'd1'],
        ['U6', 'NAND2', ['q1', 'q0'], 'n10'],
        ['U7', 'NOR2', ['run_n', 'n10'], 'd2'],
        ['U8', 'NOR2', ['q1', 'q0'], 'z10'],
        ['U9', 'NAND2', ['q2', 'z10'], 't4'],
        ['U10', 'NOR2', ['reset', 't4'], 'req_d'],
        ['FF0', 'DFF', ['d0', 'clk'], 'q0'],
        ['FF1', 'DFF', ['d1', 'clk'], 'q1'],
        ['FF2', 'DFF', ['d2', 'clk'], 'q2'],
        ['FF3', 'DFF', ['req_d', 'clk'], 'req']
    ];
    const GATE = { INV: a => 1 - a, NAND2: (a, b) => 1 - (a & b), NOR2: (a, b) => 1 - (a | b), XNOR2: (a, b) => 1 - (a ^ b), XOR2: (a, b) => a ^ b };
    /* Every net with the pins on it, for example q0: ['FF0.q', 'U3.a', …]. */
    function nets(cells = CELLS) {
        const map = {}, put = (net, pin) => (map[net] = map[net] || []).push(pin);
        for (const [name, type, inputs, out] of cells) {
            put(out, name + (type === 'DFF' ? '.q' : '.y'));
            inputs.forEach((net, i) => put(net, name + '.' + (type === 'DFF' ? ['d', 'clk'][i] : 'ab'[i])));
        }
        return map;
    }
    /* The gates between the flip-flops, for one state and one value of reset. */
    function evalComb(q, reset, cells = CELLS) {
        const v = { reset, q0: q & 1, q1: q >> 1 & 1, q2: q >> 2 & 1 };
        for (const [, type, inputs, out] of cells) if (type !== 'DFF') v[out] = GATE[type](...inputs.map(n => v[n]));
        return v;
    }
    /* What the RTL says: the counter and req after the next clock edge. */
    const behavior = (q, reset) => ({ next: reset || q > 3 ? 0 : q + 1, req: !reset && q === 4 ? 1 : 0 });
    function equiv(cells = CELLS) {
        const rows = [];
        for (let reset = 0; reset < 2; reset++) for (let q = 0; q < 8; q++) {
            const v = evalComb(q, reset, cells), want = behavior(q, reset);
            rows.push({ reset, q, next: v.d2 * 4 + v.d1 * 2 + v.d0, req: v.req_d, want, ok: v.d2 * 4 + v.d1 * 2 + v.d0 === want.next && v.req_d === want.req });
        }
        return { rows, wrong: rows.filter(r => !r.ok) };
    }
    /* A four-state run of the RTL. Entry 0 is the time before the first clock edge, and
       entry n the time after edge n. reset is 1 at the first `held` edges. null is X. */
    function run(held, clocks) {
        const out = [{ q: null, req: null, line: '' }];
        for (let n = 1; n <= clocks; n++) {
            const { q } = out[n - 1], reset = n <= held;
            const zero = reset || (q !== null && q > 3);
            out.push({ q: zero ? 0 : q === null ? null : q + 1, req: reset ? 0 : q === null ? null : +(q === 4), line: zero ? 'zero' : 'count', reset: +reset });
        }
        return out;
    }

    // ---------- A flip-flop from nine NAND gates ----------
    const NANDS = { clkn: ['clk', 'clk'], s1: ['d', 'clkn'], r1: ['s1', 'clkn'], m: ['s1', 'mn'], mn: ['r1', 'm'], s2: ['m', 'clk'], r2: ['s2', 'clk'], q: ['s2', 'qn'], qn: ['r2', 'q'] };
    /* One gate delay: every output moves to the value that its inputs had. */
    function tick(v) {
        const next = { clk: v.clk, d: v.d };
        for (const g in NANDS) next[g] = 1 - (v[NANDS[g][0]] & v[NANDS[g][1]]);
        return next;
    }
    const settle = v => { for (let i = 0; i < 20; i++) v = tick(v); return v; };
    const EVENTS = [
        { name: 'rising edge, D = 1', before: [[0, 1]], after: [1, 1], q: 0 },
        { name: 'rising edge, D = 0', before: [[0, 0]], after: [1, 0], q: 1 },
        { name: 'D falls while clk is 1', before: [[0, 1], [1, 1]], after: [1, 0], q: 0 },
        { name: 'falling edge, D = 0', before: [[0, 1], [1, 1], [1, 0]], after: [0, 0], q: 0 },
        { name: 'D falls 2 delays before the rising edge', early: 2, after: [1, 0], q: 0 }
    ];
    const LEAD = 3;                                         // a run shows this many gate delays before its event
    /* D was 1 - d for a long time and changes to d at gate delay t. clk rises at 0, and Q was q
       before. Entry i of the result is the state at gate delay i - lead. */
    function edgeRun(q, d, t, lead, last) {
        let v = settle({ clk: 0, d: 1 - d, clkn: 1, s1: 1, r1: 1, m: q, mn: 1 - q, s2: 1, r2: 1, q, qn: 1 - q });
        const out = [];
        for (let k = -lead; k <= last; k++) {
            if (out.length) v = tick(v);
            v = { ...v, clk: +(k >= 0), d: k >= t ? d : 1 - d };
            out.push(v);
        }
        return out;
    }
    /* The gate delay at which Q and Qn come to rest if D changes to d at gate delay t, the worse of both
       old values of Q. delays is null if they never do. fresh says whether Q ends at the new D. */
    function restAfter(d, t) {
        const lead = 10, last = 40, runs = [0, 1].map(q => edgeRun(q, d, t, lead, last));
        const delays = Math.max(...runs.map(run => run.reduce((k, v, i) => i && (v.q !== run[i - 1].q || v.qn !== run[i - 1].qn) ? i - lead : k, 0)));
        return delays > last - 4 ? { delays: null, fresh: null } : { delays, fresh: runs.every(run => run[run.length - 1].q === d) };
    }
    /* The node values of one event, 1 to 5. before holds the three gate delays ahead of it. Entry 0 of
       list is the moment of the event, and entry t is t gate delays later. */
    function nandFlop(event, last = 6) {
        const e = EVENTS[event - 1];
        if (e.early) { const all = edgeRun(e.q, e.after[1], -e.early, LEAD, last); return { name: e.name, before: all.slice(0, LEAD), list: all.slice(LEAD) }; }
        let v = { clkn: 1, s1: 1, r1: 1, m: e.q, mn: 1 - e.q, s2: 1, r2: 1, q: e.q, qn: 1 - e.q };
        for (const [clk, d] of e.before) v = settle({ ...v, clk, d });
        const list = [{ ...v, clk: e.after[0], d: e.after[1] }];
        for (let t = 1; t <= last; t++) list.push(tick(list[t - 1]));
        return { name: e.name, before: Array(LEAD).fill(v), list };
    }

    // ---------- Drawing ----------
    /* A digital trace. levels: one entry per step, 0, 1 or null for X. A trace of numbers
       (o.bus) prints each value between its two lines. */
    function wave(levels, o) {
        const A = GridArt, K = A.INK, { x, dx, y } = o, h = o.h || 12, color = o.color || K.wire, out = [];
        const runs = [];
        levels.forEach((v, i) => { const last = runs[runs.length - 1]; if (last && last.v === v && !(o.bus && v !== null)) last.n++; else runs.push({ v, i, n: 1 }); });
        let d = '';
        for (const r of runs) {
            const a = x + r.i * dx, b = a + r.n * dx;
            if (r.v === null) {
                out.push(A.rect(a, y - h, b - a, h, { fill: '#4a1f2b', color: K.hot, width: 1.2, r: 0 }), A.text((a + b) / 2, y - h / 2 + 4, 'X', { size: 11, color: '#ffc2cb', plain: true }));
                d = '';
            } else if (o.bus) {
                out.push(A.path(`M${a + 2} ${y} L${a} ${y - h / 2} L${a + 2} ${y - h} H${b - 2} L${b} ${y - h / 2} L${b - 2} ${y} Z`, { color, width: 1.4 }), A.text((a + b) / 2, y - h / 2 + 4, r.v, { size: 11, plain: true }));
            } else {
                const at = r.v ? y - h : y;
                d += d ? ` V${at} H${b}` : `M${a} ${at} H${b}`;
            }
            const last = r === runs[runs.length - 1];
            if (d && (last || runs[runs.indexOf(r) + 1].v === null)) { out.push(A.path(d, { color, width: o.width || 2 })); d = ''; }
        }
        return out.join('');
    }
    /* The clock itself: high in the first half of each clock, with the rising edge at its start. */
    function clock(n, o) {
        const { x, dx, y } = o, h = o.h || 12;
        let d = `M${x} ${y}`;
        for (let i = 0; i < n; i++) d += ` V${y - h} H${x + (i + 0.5) * dx} V${y} H${x + (i + 1) * dx}`;
        return GridArt.path(d, { color: o.color || GridArt.INK.soft, width: 1.5 });
    }

    /* A line of code in a drawing, in the fixed-width font of the listings. */
    const code = (x, y, s, o) => GridArt.text(x, y, s, { size: 12, anchor: 'start', plain: true, ...o }).replace('<text ', '<text style="font-family:var(--font-mono)" ');

    return { FLOW, MAIN, RETURNS, flow, flowMap, panel, tick5: { cells: CELLS, nets, evalComb, behavior, equiv, run }, nandFlop, restAfter, NANDS, EVENTS, wave, clock, code };
})();
