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
 *   ChipLab.cmos(kind, inputs) a gate from transistors: which are on, the closed path, the output, the drawing
 *   ChipLab.FLAT, cell(type)   layouts as rectangles: the inverter of Lesson 34-7, INV, INV2, INV4, NAND2, NOR2, FILL, TAP
 *   ChipLab.row(types)         several cells side by side as one layout
 *   ChipLab.trace(cell)        its transistors and nets, read back from the rectangles
 *   ChipLab.plan, cut, layerKey  a layout from above, the cut through the chip, the key of the layers
 *   ChipLab.LIBRARY, delay     the cell library of this module and the delay of a cell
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
        { id: 'place', name: 'Placement', lines: ['Placement'], link: lesson('34-8', 'Lesson 34-8 shows how cells fit into the rows.'),
            text: 'Each of the 14 cells gets a place in a row. Cells that share a net should sit close together, because a long wire slows the signal down. A tool calculates rough places for all cells first and then improves them step by step.' },
        { id: 'clock-tree', name: 'Clock tree synthesis', lines: ['Clock tree', 'synthesis'], link: lesson('9-8', 'Lesson 9-8 covers the same problem on a circuit board.'),
            text: 'The clock signal has to reach all flip-flops at nearly the same time. A large chip needs a tree of buffers for that. A buffer passes its input on with more strength. The tool adds the buffers to the netlist. tick5 has only 4 flip-flops, and our drawing gives it no buffers.' },
        { id: 'route', name: 'Signal routing', lines: ['Signal routing'], link: null,
            text: 'Now the nets become metal wires. They run on several metal layers, and small contacts called vias join one layer to the next. In tick5 the wire for net q0 has to reach 5 pins.' },
        { id: 'timing', name: 'Timing closure', lines: ['Timing closure'], link: lesson('32-8', 'Lesson 32-8 checks the setup and hold time of one path.'),
            text: 'The wires and their delays are known now. In tick5 a signal has less than 1 ns to get from one flip-flop to the next. If it arrives too late or too early, the tools change or move cells and check again. Timing is closed when every signal arrives in time. A first estimate without wires follows box 6.' },
        { id: 'layout', name: 'Physical layout', lines: ['Physical layout'], link: lesson('34-7', 'Lesson 34-7 shows the layout of an inverter, one layer at a time.'),
            text: 'The result is a drawing made of shapes on many layers, with transistors at the bottom and metal above. It is saved as one file, and the factory makes its masks from that file. A mask works like a stencil for one layer.' },
        { id: 'signoff', name: 'Physical verification and sign-off', lines: ['Verification', 'and sign-off'], link: null,
            text: 'The last checks before the factory gets the file. DRC measures the shapes, LVS compares the wiring with the netlist, and ERC looks for open gate inputs. The timing is checked once more. Sign-off means that all of them have passed. Many errors are repaired in the layout. If an error needs new RTL, boxes 4 to 16 run again.' },
        { id: 'fab', name: 'Fabrication', lines: ['Fabrication'], link: lesson('34-7', 'Lesson 34-7 builds up an inverter from the wafer to the first metal.'),
            text: 'The factory builds the layers one after the other on a wafer, a round slice of silicon. One wafer carries many copies of the chip. From here on, a change in the design needs new masks.' },
        { id: 'package', name: 'Packaging and testing', lines: ['Packaging', 'and testing'], link: lesson('32-10', 'Lesson 32-10 shows how extra logic makes a chip easier to test.'),
            text: 'Each chip on the wafer, called a die, is tested first. Then the wafer is cut, and the good dies go into packages with pins that can be soldered. The finished part is tested again. Both tests look for faults from the factory. For tick5 a tester could count the pulses on req.' },
        { id: 'chip', name: 'Chip', lines: ['Chip'], link: null,
            text: 'This is the finished part. On a board with a supply, a 1 GHz clock and a short reset, req gives a pulse every 5 ns. A pin is a much larger load than a gate, so a real chip has strong drivers in front of its pins. Our 14 cells leave them out.' },
        { id: 'drc', name: 'DRC: design rule check', lines: ['DRC'], beside: 'signoff', link: lesson('29-7', 'Lesson 29-7 shows on three circuit boards what such a check does not find.'),
            text: 'The factory needs a minimum width and a minimum distance for every shape. This check measures the whole layout against these rules. The netlist plays no part in it, so a layout can pass and still be wired wrong.' },
        { id: 'lvs', name: 'LVS: layout versus schematic', lines: ['LVS'], beside: 'signoff', link: lesson('34-7', 'Lesson 34-7 lets you read a layout back by hand.'),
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

    // ---------- Gates from transistors ----------
    /* A transistor is [name, type, input, x, y] with its channel at x + 15, drawn by ComponentModels.
       out is the pin of the output port, up and down are the points at VDD and at ground. */
    const CMOS = {
        INV: { word: 'Inverter', inputs: 'A', size: [240, 245], out: [185, 125], up: [120, 35], down: [120, 215], dots: [[120, 125]],
            fets: [['PA', 'p', 'A', 105, 80], ['NA', 'n', 'A', 105, 170]],
            wires: [[[120, 35], [120, 45]], [[120, 115], [120, 135]], [[120, 125], [185, 125]], [[120, 205], [120, 215]]] },
        NAND: { word: 'NAND gate', inputs: 'AB', size: [300, 325], out: [260, 125], up: [160, 35], down: [160, 295], dots: [[160, 35], [160, 125], [220, 125]],
            fets: [['PA', 'p', 'A', 85, 80], ['PB', 'p', 'B', 205, 80], ['NA', 'n', 'A', 145, 170], ['NB', 'n', 'B', 145, 250]],
            wires: [[[100, 45], [100, 35], [220, 35], [220, 45]], [[100, 115], [100, 125], [220, 125], [220, 115]], [[220, 125], [260, 125]], [[160, 125], [160, 135]], [[160, 205], [160, 215]], [[160, 285], [160, 295]]] },
        NOR: { word: 'NOR gate', inputs: 'AB', size: [300, 325], out: [260, 205], up: [160, 35], down: [160, 295], dots: [[160, 205], [220, 205], [160, 295]],
            fets: [['PA', 'p', 'A', 145, 80], ['PB', 'p', 'B', 145, 160], ['NA', 'n', 'A', 85, 250], ['NB', 'n', 'B', 205, 250]],
            wires: [[[160, 35], [160, 45]], [[160, 115], [160, 125]], [[160, 195], [160, 205]], [[100, 215], [100, 205], [220, 205], [220, 215]], [[220, 205], [260, 205]], [[100, 285], [100, 295], [220, 295], [220, 285]]] },
        MIXED: { word: 'Mixed gate', inputs: 'ABC', size: [300, 415], out: [260, 215], up: [160, 35], down: [160, 385], dots: [[160, 35], [160, 125], [160, 215], [220, 215], [160, 385]],
            fets: [['PA', 'p', 'A', 85, 80], ['PB', 'p', 'B', 205, 80], ['PC', 'p', 'C', 145, 170], ['NA', 'n', 'A', 85, 260], ['NB', 'n', 'B', 85, 340], ['NC', 'n', 'C', 205, 300]],
            wires: [[[100, 45], [100, 35], [220, 35], [220, 45]], [[100, 115], [100, 125], [220, 125], [220, 115]], [[160, 125], [160, 135]], [[160, 205], [160, 215]], [[100, 225], [100, 215], [220, 215], [220, 265]], [[220, 215], [260, 215]],
                [[100, 295], [100, 305]], [[100, 375], [100, 385], [220, 385], [220, 335]]] }
    };
    /* One gate at one set of inputs, such as cmos('NAND', { A: 1, B: 0 }). It gives the state of each transistor,
       the output, the transistors on the closed path and the drawing with this path marked. */
    function cmos(kind, v) {
        const c = CMOS[kind], K = GridArt.INK, key = p => p.join(), on = {}, edges = [];
        const ends = ([, , , x, y]) => [[x + 15, y - 35], [x + 15, y + 35]];
        for (const f of c.fets) { on[f[0]] = v[f[2]] === (f[1] === 'n' ? 1 : 0); if (on[f[0]]) edges.push([...ends(f), f[0]]); }
        // A wire is cut at every point where something joins it.
        const stops = [c.out, c.up, c.down, ...c.dots, ...c.wires.flat(), ...c.fets.flatMap(ends)];
        for (const w of c.wires) for (let i = 1; i < w.length; i++) {
            const [a, b] = [w[i - 1], w[i]], far = p => Math.hypot(p[0] - a[0], p[1] - a[1]), length = far(b);
            const cuts = [...new Map(stops.filter(p => Math.abs(far(p) + Math.hypot(p[0] - b[0], p[1] - b[1]) - length) < 1e-6).map(p => [key(p), p])).values()].sort((p, q) => far(p) - far(q));
            for (let j = 1; j < cuts.length; j++) edges.push([cuts[j - 1], cuts[j]]);
        }
        const way = rail => {
            const used = new Set();
            (function walk(at, seen, list) {
                if (at === key(rail)) { list.forEach(e => used.add(e)); return; }
                for (const e of edges) for (const [p, q] of [[e[0], e[1]], [e[1], e[0]]]) if (key(p) === at && !seen.includes(key(q))) walk(key(q), [...seen, key(q)], [...list, e]);
            })(key(c.out), [key(c.out)], []);
            return [...used];
        };
        const high = way(c.up), low = way(c.down), used = high.length ? high : low, y = high.length ? 1 : 0, by = c.fets.map(f => f[0]).filter(name => used.some(e => e[2] === name));
        const list = names => names.length < 3 ? names.join(' and ') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
        const says = c.word + ' with ' + list([...c.inputs].map(i => i + '\u00a0=\u00a0' + v[i])) + '. ' + list(by) + (by.length > 1 ? ' connect' : ' connects') + ' Y to ' + (y ? 'VDD' : 'ground') + ', so Y is\u00a0' + y + '.';
        const port = (x, py, name, value, turn) => ({ key: 'port', x, y: py, rotate: turn, label: name + '\u00a0=\u00a0' + value, labelPos: 'top', labelDy: 12 });
        const svg = ComponentModels.diagram({
            width: c.size[0], height: c.size[1], title: says,
            parts: [{ key: 'vcc', x: c.up[0], y: c.up[1] - 10, label: 'VDD', labelPos: 'right' }, { key: 'ground', x: c.down[0], y: c.down[1] + 10 }, port(c.out[0] + 15, c.out[1], 'Y', y, 0),
                ...c.fets.flatMap(([name, type, input, x, fy]) => [
                    Object.assign({ key: type === 'n' ? 'nmos' : 'pmos', x, y: fy, label: name, value: on[name] ? 'on' : 'off', labelPos: 'right', color: on[name] ? K.ok : '#71839a' }, type === 'n' ? {} : { rotate: 180, mirror: true }),
                    port(x - 50, fy, input, v[input], 180)])],
            wires: [...c.wires, ...c.fets.map(([, , , x, fy]) => [[x - 35, fy], [x - 25, fy]])], dots: c.dots
        });
        const glow = '<g data-art="path">' + GridArt.path(used.map(([p, q]) => 'M' + p.join(' ') + ' L' + q.join(' ')).join(' '), { color: K.ok, width: 11, opacity: 0.38 }) + '</g>';
        return { on, y, by, says, svg: svg.replace('>', '>' + glow) };
    }

    // ---------- Layout: a cell as rectangles ----------
    /* The unit is one square of the grid, and y runs upward. A rectangle is [layer, x1, y1, x2, y2].
       pins gives one point of metal 1 for every named net. */
    const LAYERS = [
        { id: 'nwell', name: 'n-well', fill: '#3d3168', color: '#b7a5ff', dash: '6 4', opacity: 0.75 },
        { id: 'active', name: 'active', fill: '#1d7a56', color: '#34d399' },
        { id: 'poly', name: 'polysilicon', fill: '#8f3049', color: '#ffa3b1', hatch: [5, 1] },
        { id: 'contact', name: 'contact', fill: '#f1f5f9', color: '#0b0f16' },
        { id: 'metal1', name: 'metal 1', fill: '#2f8fbd', color: '#6ee7ff', hatch: [8, -1], opacity: 0.42 }
    ];
    /* The inverter of Lesson 34-7 with its two transistors side by side. */
    const FLAT = { w: 48, h: 34, cut: 15, pins: [['GND', 5, 28], ['Y', 20, 15], ['VDD', 38, 28], ['A', 20, 3]], rects: [
        ['nwell', 22, 5, 48, 31], ['active', 3, 12, 15, 18], ['active', 29, 12, 41, 24],
        ['poly', 8, 4, 10, 21], ['poly', 34, 4, 36, 27], ['poly', 8, 4, 36, 6], ['poly', 20, 3, 24, 7],
        ['contact', 4, 14, 6, 16], ['contact', 12, 14, 14, 16], ['contact', 30, 14, 32, 16], ['contact', 30, 20, 32, 22], ['contact', 38, 14, 40, 16], ['contact', 38, 20, 40, 22], ['contact', 21, 4, 23, 6],
        ['metal1', 3, 13, 7, 32], ['metal1', 11, 13, 33, 17], ['metal1', 29, 13, 33, 23], ['metal1', 37, 13, 41, 32], ['metal1', 20, 3, 24, 7]] };
    /* A cell with the PMOS above the NMOS and both supply rails, h squares tall. An inverter may have several
       gates side by side: INV, INV2, INV4. FILL has only the rails and the n-well, TAP also ties n-well and wafer to them. */
    function cell(type, h = 80) {
        if (type === 'FILL' || type === 'TAP') {
            const w = type === 'TAP' ? 16 : 8, tie = [['active', 5, 12, 11, 18], ['active', 5, h - 24, 11, h - 12], ['contact', 7, 14, 9, 16], ['contact', 7, h - 22, 9, h - 20], ['contact', 7, h - 16, 9, h - 14], ['metal1', 6, 0, 10, 17], ['metal1', 6, h - 23, 10, h]];
            return { w, h, pins: [['GND', 1, 1], ['VDD', 1, h - 2]], rects: [['nwell', 0, h / 4 + 16, w, h], ['metal1', 0, 0, w, 6], ['metal1', 0, h - 6, w, h], ...(type === 'TAP' ? tie : [])] };
        }
        const k = type === 'NAND2' || type === 'NOR2' ? 2 : Number(type.slice(3) || 1), w = 8 * k + 8, rects = [], put = (layer, ...b) => rects.push([layer, ...b]);
        const nor = type === 'NOR2', nand = type === 'NAND2', wn = nand ? 12 : 6, wp = nor ? 24 : 12, foot = h - 12 - wp;
        put('nwell', 0, h / 4 + 16, w, h);
        put('active', 2, 12, w - 2, 12 + wn); put('active', 2, foot, w - 2, h - 12);
        for (let i = 0; i < k; i++) put('poly', 7 + 8 * i, 9, 9 + 8 * i, h - 9);
        put('metal1', 0, 0, w, 6); put('metal1', 0, h - 6, w, h);
        const column = (i, from, to) => { for (let y = from + 2; y + 2 < to; y += 6) put('contact', 3 + 8 * i, y, 5 + 8 * i, y + 2); };
        const strap = (i, from, to) => put('metal1', 2 + 8 * i, from, 6 + 8 * i, to), join = (from, to, y) => put('metal1', from, y, to, y + 3);
        const pad = (x, end) => { put('poly', x, 26, end || x + 6, 30); put('contact', x + 1, 27, x + 3, 29); put('metal1', x, 26, x + 4, 30); };
        const pins = [['GND', 1, 1], ['VDD', 1, h - 2], ['A', 4, 27]];
        if (nand) {
            [0, 1, 2].forEach(i => column(i, foot, h - 12)); [0, 2].forEach(i => column(i, 12, 24));
            strap(0, foot + 1, h); strap(2, foot + 1, h); strap(0, 0, 23);
            strap(1, 33, h - 13); join(10, 22, 33); strap(2, 13, 36);
            pad(3); pad(11); pins[2] = ['B', 4, 27]; pins.push(['A', 12, 27], ['Y', 12, 34]);      // B on the left, so NB is at ground as in the circuit
        } else if (nor) {
            [0, 2].forEach(i => column(i, foot, h - 12)); [0, 1, 2].forEach(i => column(i, 12, 18));
            strap(0, foot + 1, h); strap(0, 0, 17); strap(2, 0, 17);
            strap(1, 13, 23); join(10, 22, 20); strap(2, 20, h - 13);
            pad(3); pad(11); pins.push(['B', 12, 27], ['Y', 12, 21]);
        } else {
            for (let i = 0; i <= k; i++) {
                column(i, foot, h - 12); column(i, 12, 18);
                if (i % 2) strap(i, 13, h - 13); else { strap(i, 0, 17); strap(i, foot + 1, h); }
            }
            if (k > 2) join(10, 8 * k - 2, 33);
            pad(3, k > 1 ? 8 * k + 1 : 0); pins.push(['Y', 12, 34]);
        }
        return { w, h, pins, rects };
    }
    /* Cells side by side, as one layout. at lists where each of them begins. */
    function row(types, h = 80) {
        const out = { w: 0, h, pins: [], rects: [], at: [] };
        for (const c of types.map(t => cell(t, h))) {
            out.at.push(out.w);
            out.rects.push(...c.rects.map(([layer, x1, y1, x2, y2]) => [layer, x1 + out.w, y1, x2 + out.w, y2]));
            out.w += c.w;
        }
        return out;
    }
    const covered = c => {
        const on = {};
        LAYERS.forEach(l => { on[l.id] = new Set(); });
        for (const [layer, x1, y1, x2, y2] of c.rects) for (let x = x1; x < x2; x++) for (let y = y1; y < y2; y++) on[layer].add(x + ',' + y);
        return on;
    };
    const beside = q => { const [x, y] = q.split(',').map(Number); return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].map(p => p.join()); };
    /* Which squares belong together. Two shapes of one layer join where they touch, and a contact joins metal 1
       to the shape under it. A gate cuts the active area in two. */
    function trace(c) {
        const on = covered(c), sheets = { metal1: on.metal1, poly: on.poly, diff: new Set([...on.active].filter(q => !on.poly.has(q))) }, part = {}, up = [], names = new Map();
        const top = i => up[i] === i ? i : top(up[i]);
        const flood = (set, start, into, id) => { const todo = [start]; into.set(start, id); while (todo.length) for (const q of beside(todo.pop())) if (set.has(q) && !into.has(q)) { into.set(q, id); todo.push(q); } };
        for (const s in sheets) { part[s] = new Map(); for (const q of sheets[s]) if (!part[s].has(q)) { up.push(up.length); flood(sheets[s], q, part[s], up.length - 1); } }
        for (const q of on.contact) { const a = part.metal1.get(q), b = part.poly.has(q) ? part.poly.get(q) : part.diff.get(q); if (a !== undefined && b !== undefined) up[top(a)] = top(b); }
        for (const [net, x, y] of c.pins) names.set(top(part.metal1.get(x + ',' + y)), net);
        const net = (sheet, q) => part[sheet].has(q) ? names.get(top(part[sheet].get(q))) || '' : null;
        const gates = new Map(), fets = [], channel = new Set([...on.active].filter(q => on.poly.has(q)));
        for (const q of channel) if (!gates.has(q)) {
            flood(channel, q, gates, fets.length);
            const at = [...gates].filter(g => g[1] === fets.length).map(g => g[0].split(',').map(Number)), xs = at.map(p => p[0]), ys = at.map(p => p[1]), x1 = Math.min(...xs), x2 = Math.max(...xs) + 1, y1 = Math.min(...ys), y2 = Math.max(...ys) + 1;
            const type = on.nwell.has(q) ? 'P' : 'N', gate = net('poly', q);
            fets.push({ name: type + gate, type, gate, ends: [net('diff', (x1 - 1) + ',' + y1), net('diff', x2 + ',' + y1)], W: y2 - y1, L: x2 - x1, x1, y1 });
        }
        /* The layers at one square from the top down, each with its net. */
        const under = (x, y) => {
            const q = x + ',' + y, out = [];
            for (const id of ['metal1', 'contact', 'poly', 'active', 'nwell']) if (on[id].has(q)) out.push({ id, net: id === 'metal1' || id === 'poly' ? net(id, q) : id === 'active' && !channel.has(q) ? net('diff', q) : null });
            return { layers: out, fet: channel.has(q) ? fets[gates.get(q)].name : null };
        };
        const squaresOf = name => Object.fromEntries(Object.keys(sheets).map(s => [s, new Set([...sheets[s]].filter(q => net(s, q) === name))]));
        return { on, fets, net, under, squaresOf };
    }
    /* The edge of a set of squares, as closed loops of corners. */
    function loops(set) {
        const next = new Map(), out = [];
        // A side of a square is part of the edge where the square beside it is not in the set.
        const side = (beyond, a, b) => { if (!set.has(beyond)) next.set(a, [...(next.get(a) || []), b]); };
        for (const q of set) {
            const [x, y] = q.split(',').map(Number), p = [x + ',' + y, (x + 1) + ',' + y, (x + 1) + ',' + (y + 1), x + ',' + (y + 1)];
            side(x + ',' + (y - 1), p[0], p[1]); side((x + 1) + ',' + y, p[1], p[2]); side(x + ',' + (y + 1), p[2], p[3]); side((x - 1) + ',' + y, p[3], p[0]);
        }
        while (next.size) {
            const start = next.keys().next().value, loop = [];
            let at = start;
            do { const list = next.get(at), to = list.pop(); if (!list.length) next.delete(at); loop.push(at.split(',').map(Number)); at = to; } while (at !== start);
            out.push(loop.filter((p, i) => { const a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length]; return !(a[0] === b[0] || a[1] === b[1]); }));
        }
        return out;
    }
    /* Slanted lines inside a box, gap units apart. Their places do not depend on the box, so two boxes side by side match. */
    function stripes(x1, y1, x2, y2, [gap, lean]) {
        const out = [], r = v => Math.round(v * 100) / 100;
        // Along each line x + lean * y keeps one value k.
        const ends = lean > 0 ? [x1 + y1, x2 + y2] : [x1 - y2, x2 - y1];
        for (let k = Math.ceil(ends[0] / gap) * gap; k <= ends[1]; k += gap) {
            const a = Math.max(x1, lean > 0 ? k - y2 : k + y1), b = Math.min(x2, lean > 0 ? k - y1 : k + y2);
            if (b - a > 0.6) out.push('M' + r(a) + ' ' + r(lean * (k - a)) + ' L' + r(b) + ' ' + r(lean * (k - b)));
        }
        return out.join(' ');
    }
    /* Paints boxes of one layer that are given in drawing units, with the edge as a path of its own. */
    function paint(l, boxes, edge, name) {
        const A = GridArt, out = [A.path(edge, { fill: l.fill, color: 'none', opacity: l.opacity })];
        if (l.hatch) out.push(A.path(boxes.map(b => stripes(...b, l.hatch)).join(' '), { color: l.color, width: 1, opacity: 0.75 }));
        if (l.id === 'contact') out.push(A.path(boxes.map(([a, b, c, d]) => 'M' + (a + 2) + ' ' + (b + 2) + ' L' + (c - 2) + ' ' + (d - 2) + ' M' + (a + 2) + ' ' + (d - 2) + ' L' + (c - 2) + ' ' + (b + 2)).join(' '), { color: l.color, width: 1.5 }));
        else out.push(A.path(edge, { color: l.color, width: 1.5, dash: l.dash }));
        return '<g data-art="' + (name || l.id) + '">' + out.join('') + '</g>';
    }
    /* The cell from above. o.x and o.y give the top left corner, o.s the size of a square. o.upto counts the layers that are drawn,
       o.only names one layer, o.hot marks the squares of one net. */
    function plan(c, o) {
        const A = GridArt, K = A.INK, r = v => Math.round(v * 100) / 100, X = x => r(o.x + x * o.s), Y = y => r(o.y + (c.h - y) * o.s), on = covered(c), out = [];
        const edge = set => loops(set).map(loop => 'M' + loop.map(p => X(p[0]) + ' ' + Y(p[1])).join(' L') + ' Z').join(' ');
        if (o.grid) out.push('<g data-art="grid">' + A.path(Array.from({ length: c.w + 1 }, (_, i) => 'M' + X(i) + ' ' + Y(0) + ' V' + Y(c.h)).join(' ') + ' ' + Array.from({ length: c.h + 1 }, (_, i) => 'M' + X(0) + ' ' + Y(i) + ' H' + X(c.w)).join(' '), { color: '#2c3a4d', width: 0.8 }) + '</g>');
        // Contacts come last, so that their crosses stay visible under metal 1.
        for (const id of ['nwell', 'active', 'poly', 'metal1', 'contact']) {
            const i = LAYERS.findIndex(l => l.id === id);
            if (i >= (o.upto === undefined ? 5 : o.upto) || !on[id].size) continue;
            out.push(paint(LAYERS[i], c.rects.filter(q => q[0] === id).map(([, x1, y1, x2, y2]) => [X(x1), Y(y2), X(x2), Y(y1)]), edge(on[id])));
        }
        if (o.hot !== undefined) { const lit = trace(c).squaresOf(o.hot); out.push('<g data-art="net">' + Object.values(lit).filter(s => s.size).map(s => A.path(edge(s), { color: K.warn, width: 2.6 })).join('') + '</g>'); }
        return out.join('');
    }
    /* The cut through the chip along the squares of row o.row. o.stage counts what the factory has done: 1 n-well, 2 active,
       3 polysilicon, 4 doping, 5 contacts, 6 metal 1. The heights are not to scale. o.y is the surface of the silicon. */
    function cut(c, o) {
        const A = GridArt, K = A.INK, on = covered(c), stage = o.stage === undefined ? 6 : o.stage, deep = o.deep || 56, X = x => Math.round((o.x + x * o.s) * 100) / 100, g = o.y, out = [];
        const has = id => x => on[id].has(x + ',' + o.row), [well, active, poly, contact, metal] = ['nwell', 'active', 'poly', 'contact', 'metal1'].map(has);
        const runs = test => { const list = []; for (let x = 0; x < c.w; x++) { const v = test(x), last = list[list.length - 1]; if (!v) continue; if (last && last[1] === x && last[2] === v) last[1]++; else list.push([x, x + 1, v]); } return list; };
        const slab = (l, a, b, top, foot) => paint(l, [[X(a), top, X(b), foot]], 'M' + X(a) + ' ' + top + ' H' + X(b) + ' V' + foot + ' H' + X(a) + ' Z', 'cut-' + l.id), layer = id => LAYERS.find(l => l.id === id);
        out.push(A.rect(X(0), g, X(c.w) - X(0), deep, { fill: '#2a2c3b', r: 0, mark: 'cut-wafer' }));
        if (stage >= 1) for (const [a, b] of runs(well)) out.push(slab(layer('nwell'), a, b, g, g + deep - 14));
        if (stage >= 2) for (const [a, b] of runs(x => !active(x))) out.push(A.rect(X(a), g - 3, X(b) - X(a), 14, { fill: '#66758a', r: 0, mark: 'cut-field' }));
        if (stage >= 5) out.push(A.rect(X(0), g - 34, X(c.w) - X(0), 34, { fill: '#66758a', opacity: 0.45, r: 0, mark: 'cut-oxide' }));
        if (stage >= 2 && stage < 4) for (const [a, b] of runs(active)) out.push(A.line(X(a), g, X(b), g, { color: K.ok, width: 3, mark: 'cut-open' }));
        if (stage >= 4) for (const [a, b, type] of runs(x => active(x) && !poly(x) && (well(x) ? 'p+' : 'n+')))
            out.push(slab(layer('active'), a, b, g, g + 19), (b - a) * o.s > 22 ? A.text((X(a) + X(b)) / 2, g + 14, type, { size: 12.6, plain: true, mark: 'cut-type' }) : '');
        if (stage >= 3) for (const [a, b, over] of runs(x => poly(x) && (active(x) ? 'gate' : 'field'))) {
            if (over === 'gate') out.push(A.rect(X(a), g - 3, X(b) - X(a), 3, { fill: '#c9d5e3', r: 0, mark: 'cut-thin' }));
            out.push(slab(layer('poly'), a, b, g - 14, g - 3));
        }
        if (stage >= 5) for (const [a, b, to] of runs(x => contact(x) && (poly(x) ? 14 : 0.01))) out.push(A.rect(X(a), g - 34, X(b) - X(a), Math.round(34 - to), { fill: '#f1f5f9', r: 0, mark: 'cut-contact' }));
        if (stage >= 6) for (const [a, b] of runs(metal)) out.push(slab(layer('metal1'), a, b, g - 46, g - 34));
        return out.join('');
    }
    /* The key: a sample of each layer with its number and name, in rows of o.cols. */
    function layerKey(o) {
        const show = o.layers || LAYERS.map(l => l.id), wide = o.wide || [92, 88, 120], out = [];
        show.forEach((id, i) => {
            const l = LAYERS.find(q => q.id === id), x = o.x + wide.slice(0, i % wide.length).reduce((s, v) => s + v, 0), y = o.y + Math.floor(i / wide.length) * 22, side = id === 'contact' ? 13 : 20;
            out.push(paint(l, [[x, y, x + side, y + 13]], 'M' + x + ' ' + y + ' H' + (x + side) + ' V' + (y + 13) + ' H' + x + ' Z', 'key-' + id), GridArt.text(x + 26, y + 11, (LAYERS.indexOf(l) + 1) + ' ' + l.name, { size: 12.6, anchor: 'start', plain: true }));
        });
        return out.join('');
    }

    // ---------- The cell library of this module ----------
    /* Values of this course. An NMOS of width 1 has 10 kΩ and a PMOS of width 1 has 20 kΩ, and one unit of width counts
       as 1 fF at a gate and at a drain. A cell of size k has k times the width everywhere. */
    const LIBRARY = {
        INV: { cin: 3, own: 3, kohm: 10 },
        NAND2: { cin: 4, own: 6, kohm: 10 },
        NOR2: { cin: 5, own: 6, kohm: 10 }
    };
    /* kΩ times fF gives ps. */
    const delay = (type, size, load) => LIBRARY[type].kohm / size * (LIBRARY[type].own * size + load);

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

    return { FLOW, MAIN, RETURNS, flow, flowMap, panel, tick5: { cells: CELLS, nets, evalComb, behavior, equiv, run }, nandFlop, restAfter, NANDS, EVENTS, CMOS, cmos, LAYERS, FLAT, cell, row, trace, plan, cut, layerKey, LIBRARY, delay, wave, clock, code };
})();
