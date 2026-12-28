'use strict';
// Module 36, lessons 1 to 4: USB plugs, the oval plug, the names and the current for a phone.
// The sizes, contacts and rates below are typed a second time, with the page of the standard beside them. The pages are read through their drawings.
// 1. 36-1: every plug over every socket is measured. The game is played with every job. The A plug is pushed in at every depth, and the drawn contacts have to touch when the text says so.
// 2. 36-2: both plugs are turned over and their contacts compared with the tables of the standard. The drawn oval plug has to be a ring around the tongue of the socket, with its contacts facing the ones of the socket.
// 3. 36-3: every pair of cable ends, every name in both scales, and every port with every drive, compared with the table of the standard.
// 4. 36-4: the circuit of the CC lab is solved from its drawn wires at all 36 settings.
// 5. Answers, tables, links, the right option of each choice question, and the text that stands on the page before a script runs.
// Planted mistakes have to be refused.
// node tools/test-usb-lessons.js --browser also uses the labs in a real browser at three widths, and at 390 by 664 pixels the answer to a tap has to be on the screen, also the reason under each option of a choice question.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const { checkDrawings, pinsOf } = require('./check-diagram-nets');

const ROOT = path.join(__dirname, '..'), lesson = n => fs.readFileSync(path.join(ROOT, `lessons/module-36/lesson-0${n}.html`), 'utf8').replace(/\r/g, '');
const LIBRARY = fs.readFileSync(path.join(ROOT, 'assets/usb-plugs.js'), 'utf8').replace(/\r/g, '');
const near = (a, b, why, eps = 1e-6) => assert(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${why}: ${a}, not ${b}`);
const comma = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ',');

// ---------------------------------------------------------------- the standards, typed a second time
/* Width and height of the plug and of the socket in millimeters. USB 2.0 p. 95, 96, 99 and 100. Mini-B document p. 101 and 107. Micro-USB p. 20 and 23.
   USB 3.1 legacy connectors p. 13, 17, 27, 29, 32 and 34. USB Type-C p. 42, 44 and 47. */
const SIZE = { a: [12, 4.5, 12.5, 5.12], fa: [12, 4.5, 12.5, 5.12], b: [8, 7.26, 8.45, 7.78], fb: [8, 10.44, 8.45, 10.8], mini: [6.8, 3, 6.9, 3.1], micro: [6.85, 1.8, 6.9, 1.85], fmicro: [12.2, 1.8, 12.25, 1.85], oval: [8.25, 2.4, 8.34, 2.56] };
const NAME = { a: 'USB 2 type A', fa: 'USB 3 type A', b: 'USB 2 B', fb: 'USB 3 B', mini: 'Mini-B', micro: 'USB 2 Micro-B', fmicro: 'USB 3 Micro-B', oval: 'oval' }, IDS = Object.keys(NAME);
/* Contacts from the front of the plug, left to right, rows from the top. */
const ROWS = { a: ['4 3 2 1'], fa: ['5 6 7 8 9', '4 3 2 1'], b: ['1 2', '4 3'], fb: ['9 8 7 6 5', '1 2', '4 3'], mini: ['5 4 3 2 1'], micro: ['5 4 3 2 1'], fmicro: ['10 9 8 7 6 5 4 3 2 1'], oval: ['A12 A11 A10 A9 A8 A7 A6 A5 A4 A3 A2 A1', 'B1 B2 B3 B4 B5 B8 B9 B10 B11 B12'] };
/* Distance of two neighbors in a row, in millimeters. The four contacts of an A plug are 2.5, 2 and 2.5 apart. In the USB 3 Micro-B plug, 6 and 5 are farther apart. */
const PITCH = { 'a 0': [2.5, 2, 2.5], 'fa 0': [2, 2, 2, 2], 'fa 1': [2.5, 2, 2.5], 'b 0': [2.5], 'b 1': [2.5], 'fb 0': [1, 1, 1, 1], 'fb 1': [2.5], 'fb 2': [2.5], 'mini 0': [0.8, 0.8, 0.8, 0.8], 'micro 0': [0.65, 0.65, 0.65, 0.65], 'oval 0': Array(11).fill(0.5), 'oval 1': [0.5, 0.5, 0.5, 0.5, 1.5, 0.5, 0.5, 0.5, 0.5] };
/* Signals: legacy connectors, Tables 5-2 (p. 25), 5-3 (p. 31) and 5-4 (p. 39). The A and B plug name the pairs from their own side. */
const SIGNAL_A = { 1: 'VBUS', 2: 'D-', 3: 'D+', 4: 'GND', 5: 'SSRX-', 6: 'SSRX+', 7: 'GND_DRAIN', 8: 'SSTX-', 9: 'SSTX+' }, SIGNAL_MICRO = { 1: 'VBUS', 2: 'D-', 3: 'D+', 4: 'ID', 5: 'GND', 6: 'SSTX-', 7: 'SSTX+', 8: 'GND_DRAIN', 9: 'SSRX-', 10: 'SSRX+' };
/* USB Type-C, Figure 2-2 (p. 31) for the full plug and Table 3-4 (p. 68) for the socket. */
const OVAL_PLUG = { A: 'GND TX1+ TX1- VBUS CC D+ D- SBU1 VBUS RX2- RX2+ GND', B: 'GND TX2+ TX2- VBUS VCONN . . SBU2 VBUS RX1- RX1+ GND' }, OVAL_SOCKET = { A: 'GND TX1+ TX1- VBUS CC1 D+ D- SBU1 VBUS RX2- RX2+ GND', B: 'GND TX2+ TX2- VBUS CC2 D+ D- SBU2 VBUS RX1- RX1+ GND' };
const signalOf = (id, name) => id === 'oval' ? OVAL_PLUG[name[0]].split(' ')[name.slice(1) - 1] : (['a', 'fa', 'b', 'fb'].includes(id) ? SIGNAL_A : SIGNAL_MICRO)[name];
const jobFor = s => /^GND/.test(s) ? 'ground' : s === 'VBUS' ? 'power' : /^D[+-]$/.test(s) ? 'data' : /[TR]X/.test(s) ? 'fast' : s === 'ID' ? 'id' : 'only';
const contactsOf = id => ROWS[id].flatMap(r => r.split(' '));
/* Which plug goes into which socket, and how many contacts touch: legacy connectors, Table 5-1 (p. 8), and Micro-USB, Table 4-1 (p. 10). */
const FIT = { 'a a': 4, 'a fa': 4, 'fa a': 4, 'fa fa': 9, 'b b': 4, 'b fb': 4, 'fb fb': 9, 'mini mini': 5, 'micro micro': 5, 'micro fmicro': 5, 'fmicro fmicro': 10, 'oval oval': 22 };

// ---------------------------------------------------------------- the page
function open(html, library) {
    const { context, document } = createLessonContext(html), tasks = {}, specs = [], host = id => document.getElementById(id), all = [];
    for (const [tag] of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) { const el = host(/ id="([^"]+)"/.exec(tag)[1]); el.value = el.defaultValue = / value="([^"]+)"/.exec(tag)[1]; }
    context.keepTask = (id, o) => { assert(!tasks[id], id + ' appears twice'); tasks[id] = o; }; context.keepSpec = s => { specs.push(s); };
    vm.runInContext('ExerciseWidget = function (id, o) { keepTask(id, o); }; FaultFindWidget = function () {}; { const draw = ComponentModels.diagram; ComponentModels.diagram = s => { keepSpec(s); return draw(s); }; }', context);
    // The lesson gets the library as a parameter, so that a planted mistake in it can be tried out.
    const plugs = vm.runInContext('(() => {' + library + '\nreturn UsbPlugs; })()', context);
    for (const script of extractScripts(html)) vm.runInContext('(function (UsbPlugs) {' + script + '\n})', context)(plugs);
    for (const [, id] of html.matchAll(/ id="([^"]+)"/g)) all.push(id);
    const find = (id, el) => { for (const c of el.children || []) { if (c.id === id) return c; const deeper = find(id, c); if (deeper) return deeper; } return null; };
    const button = id => { for (const top of all) { const el = find(id, host(top)); if (el) return el; } if (all.includes(id)) return host(id); throw new Error('no button ' + id); };
    return { tasks, specs, host, context, button, press: id => button(id).dispatchEvent({ type: 'click' }), set(id, value) { const el = host(id); if (typeof value === 'boolean') el.checked = value; else el.value = String(value); el.dispatchEvent({ type: 'input', target: el }); }, text: id => host(id).textContent, svg: id => host(id).innerHTML };
}
const attr = (tag, name) => (new RegExp(` ${name}="([^"]*)"`).exec(tag) || [])[1];
const marked = (html, name, tag) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*data-mark="${name}"[^>]*>`, 'g'))].map(m => m[0]);
const boxes = (html, name) => marked(html, name, 'rect').map(t => Object.fromEntries(['x', 'y', 'width', 'height'].map(k => [k, Number(attr(t, k))])));
const words = (html, name) => [...html.matchAll(new RegExp(`<text\\b[^>]*data-mark="${name}"[^>]*>([^<]*)<`, 'g'))].map(m => m[1]);
/* The true corners of an outline with round corners are its Q points. */
const corners = (html, name) => { const found = marked(html, name, 'path'); assert.equal(found.length, 1, `${found.length} outlines ${name}`); return [...attr(found[0], 'd').matchAll(/Q (-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]); };
const extent = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };
const middle = b => [b.x + b.width / 2, b.y + b.height / 2];
/* A point is inside an outline, or at most `slack` outside of it. */
function inside([x, y], pts, slack) {
    let odd = false, close = Infinity;
    pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
        close = Math.min(close, Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y));
        if (a[1] > y !== b[1] > y && x < a[0] + (y - a[1]) / dy * dx) odd = !odd;
    });
    return odd || close <= slack;
}
const along = pts => pts.flatMap((a, i) => { const b = pts[(i + 1) % pts.length]; return [0, 0.25, 0.5, 0.75].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); });
let count;
const looks = (svg, why) => { assert.deepEqual(faults(svg), [], why + ': labels'); count.drawings++; };

/* The drawn contacts of a plug or socket with their names. Rows are found by their height, and the places in a row are compared with the pitch. */
function readContacts(svg, id, parts, k, back) {
    const found = parts.flatMap(([mark, lit]) => boxes(svg, mark + '-' + id).map(b => ({ x: middle(b)[0], y: middle(b)[1], lit }))), out = [];
    const heights = []; for (const c of [...found].sort((a, b) => a.y - b.y)) if (!heights.length || c.y - heights.at(-1)[0].y > 0.3 * k) heights.push([c]); else heights.at(-1).push(c);
    const rows = id === 'oval' && back ? [OVAL_SOCKET.A, OVAL_SOCKET.B].map((_, i) => Array.from({ length: 12 }, (_, n) => 'AB'[i] + (12 - n))).map((r, i) => i ? r.reverse() : r) : ROWS[id].map(r => r.split(' '));
    assert.deepEqual(heights.map(r => r.length), rows.map(r => r.length), `${id}: the number of contacts in each row`);
    heights.forEach((row, i) => {
        row.sort((a, b) => back ? b.x - a.x : a.x - b.x);
        const pitch = id === 'oval' && back ? Array(11).fill(0.5) : id === 'fmicro' ? [0.65, 0.65, 0.65, 0.65, 4.1, 0.65, 0.65, 0.65, 0.65] : PITCH[`${id} ${i}`];
        row.forEach((c, j) => { if (j) near(Math.abs(c.x - row[j - 1].x) / k, pitch[j - 1], `${id}: contacts ${rows[i][j - 1]} and ${rows[i][j]} are drawn at the wrong distance`, 0.02); out.push({ name: rows[i][j], ...c }); });
    });
    return out;
}

// ---------------------------------------------------------------- circuits
/* The voltage at each point of a circuit with 5 V, ground, resistors and wires. A point without any connection has 0 V. */
function voltages(spec) {
    const points = [], on = (p, a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (d * d || 1); return t > -0.01 && t < 1.01 && Math.hypot(a[0] + t * (b[0] - a[0]) - p[0], a[1] + t * (b[1] - a[1]) - p[1]) < 1; };
    const parent = spec.wires.map((_, i) => i), top = i => parent[i] === i ? i : top(parent[i]), touches = (p, w) => w.slice(1).some((b, j) => on(p, w[j], b));
    spec.wires.forEach((w, i) => spec.wires.forEach((v, j) => { if (i < j && ([w[0], w.at(-1)].some(p => touches(p, v)) || [v[0], v.at(-1)].some(p => touches(p, w)))) parent[top(i)] = top(j); }));
    const netAt = p => { const i = spec.wires.findIndex(w => touches(p, w)); if (i >= 0) return 'w' + top(i); let k = points.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1); if (k < 0) k = points.push(p) - 1; return 'p' + k; };
    const fixed = {}, resistors = [];
    for (const part of spec.parts) {
        const pins = pinsOf(part).map(p => netAt([p.x, p.y]));
        if (part.key === 'vcc') fixed[pins[0]] = parseFloat(part.label); else if (part.key === 'ground') fixed[pins[0]] = 0; else if (part.key === 'resistor') { const [, v, unit] = /^([\d.]+) (k?)Ω$/.exec(part.value); resistors.push([pins[0], pins[1], v * (unit ? 1000 : 1)]); } else assert(['switch_spst', 'port'].includes(part.key), 'unknown part ' + part.key);
    }
    const v = { ...fixed }, free = [...new Set(resistors.flatMap(r => r.slice(0, 2)))].filter(n => !(n in fixed));
    free.forEach(n => { v[n] = 0; });
    for (let i = 0; i < 400; i++) for (const n of free) { let g = 0, sum = 0; for (const [a, b, r] of resistors) if (a === n || b === n) { g += 1 / r; sum += v[a === n ? b : a] / r; } v[n] = sum / g; }
    return p => v[netAt(p)] || 0;
}

// ---------------------------------------------------------------- the four lessons
const table = (html, head) => { const t = html.split('<table').slice(1).map(s => s.split('</table>')[0]).find(s => s.includes(head)); assert(t, 'no table with ' + head); return [...t.split('<tbody>')[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => c[1].replace(/<[^>]+>/g, ''))); };
const says = (html, list) => { const plain = html.split('<script>')[0].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' '); for (const s of list) assert(plain.includes(s), 'the text does not say: ' + s); };

const checks = {
    1(page, html) {
        // Every plug over every socket.
        for (const id of IDS) {
            page.press('match-plug-' + id); const svg = page.svg('match-view'), at = NAME[id]; looks(svg, 'lab 1, ' + at);
            const taken = [];
            for (const socket of IDS) {
                const hole = corners(svg, 'socket-' + socket), over = corners(svg, 'over-' + socket), s = extent(hole), p = extent(over), k = s.w / SIZE[socket][2], touch = FIT[`${id} ${socket}`], why = `${at} over the ${NAME[socket]} socket`;
                near(k, 5.2, why + ': the scale', 0.01); near(s.h / k, SIZE[socket][3], why + ': height of the socket', 0.01); near(p.w / k, SIZE[id][0], why + ': width of the plug', 0.01); near(p.h / k, SIZE[id][1], why + ': height of the plug', 0.01);
                const big = SIZE[id][0] > SIZE[socket][2] || SIZE[id][1] > SIZE[socket][3];
                assert.deepEqual(words(svg, 'word-' + socket), [touch ? touch + ' touch' : big ? 'too big' : 'too small'], why);
                if (touch) {
                    assert(along(over).every(q => inside(q, hole, 0.15 * k)), why + ': the outline sticks out of the socket'); taken.push([NAME[socket], touch]);
                    const lit = readContacts(svg, socket, [['contact', false], ['touch', true]], k, true).filter(c => c.lit).map(c => c.name).sort();
                    assert.deepEqual(lit, contactsOf(id).filter(c => socket === 'oval' || contactsOf(socket).includes(c)).sort(), why + ': the lit contacts');
                } else assert.equal(boxes(svg, 'touch-' + socket).length, 0, why + ': a contact is lit');
                count.pairs++;
            }
            const all = contactsOf(id).length;
            assert.equal(page.text('match-result'), `The ${at} plug fits ${taken.length} of the 8 sockets. ` + (taken.length === 1 ? `All ${all} contacts touch in the ${taken[0][0]} socket.` : `${taken[0][1]} contacts touch in the ${taken[0][0]} socket and ${taken[1][1]} in the ${taken[1][0]} socket.`), at);
        }
        page.press('match-reset');
        // The names of the cables, as the data sheets of the maker print them.
        assert.deepEqual(table(html, 'Name in the store').map(r => r[1]), ['USB 2.0, A to B', 'USB 3.0, A to B', 'Mini USB', 'Micro USB', 'USB 3.0, A to Micro B', 'USB C']);
        for (const [cable, name] of table(html, 'Name in the store')) for (const [short, plug] of [['A to B', /A and USB [23] B$/], ['Micro', /Micro-B$/], ['Mini', /Mini-B$/], ['USB 3.0', /^USB 3 type A and USB 3/], ['USB 2.0', /^USB 2 type A and USB 2/], ['USB C', /oval/]]) if (name.includes(short)) assert(plug.test(cable), `${name} is not ${cable}`);

        // The game. The answers come from the tables of the standard.
        const ROUND = [['a', '4'], ['b', '2'], ['fb', '5'], ['micro', '4'], ['fmicro', '1'], ['fa', '7'], ['oval', 'A5'], ['oval', 'A1']], JOBS = { power: '5 V', ground: 'ground', data: 'D+ and D−', fast: 'fast pairs', id: 'ID', only: 'oval only' };
        ROUND.forEach(([plug, name], turn) => {
            assert.equal(page.text('job-result'), `Round ${turn + 1} of 8. One contact has a white frame. Which job does it have? Tap your answer.`);
            const right = jobFor(signalOf(plug, name));
            for (const job of Object.keys(JOBS)) {
                page.press('job-' + job); const svg = page.svg('job-view'), text = page.text('job-result'), [zoom, below] = [svg.split('<g id="job-zoom">')[1].split('</g>')[0], svg.replace(/<g id="job-zoom">[\s\S]*?<\/g>/, '')], why = `round ${turn + 1}, ${JOBS[job]}`; looks(svg, why);
                const big = extent(corners(zoom, 'plug-' + plug)).w / SIZE[plug][0], drawn = readContacts(zoom, plug, [['contact', false], ['lit', true]], big, false), [frame] = boxes(zoom, 'frame'), [fx, fy] = middle(frame), framed = drawn.filter(c => Math.abs(c.x - fx) < frame.width / 2 && Math.abs(c.y - fy) < frame.height / 2);
                assert.deepEqual(framed.map(c => c.name), [name], why + ': the frame'); assert.equal(framed[0].lit, job === right, why + ': the framed contact is ' + (framed[0].lit ? 'lit' : 'dark'));
                assert(text.startsWith(job === right ? 'Right, ' : `Not ${JOBS[job]}. `), `${why}: ${text}`);
                for (const id of IDS) {
                    const k = extent(corners(below, 'plug-' + id)).w / SIZE[id][0], lit = readContacts(below, id, [['contact', false], ['lit', true]], k, false).filter(c => c.lit).map(c => c.name).sort(), want = contactsOf(id).filter(c => jobFor(signalOf(id, c)) === job).sort();
                    assert.deepEqual(lit, want, `${why}: the lit contacts of ${NAME[id]}`); assert.deepEqual(words(below, 'count-' + id), [want.length ? want.length + ' lit' : 'none'], `${why}: the number below ${NAME[id]}`);
                }
                count.jobs++;
            }
            page.press('job-next');
        });
        page.press('job-reset');
        // The table with all numbers against the same signals.
        const ROW = { '5 V': s => s === 'VBUS', 'D−': s => s === 'D-', 'D+': s => s === 'D+', ground: s => s === 'GND', ID: s => s === 'ID', 'fast pair to the computer': s => /X/.test(s), 'second ground': s => s === 'GND_DRAIN', 'fast pair to the device': s => /X/.test(s) };
        const rows = table(html, 'Mini and Micro'); assert.equal(rows.length, 8);
        for (const [wire, ab, mm] of rows) for (const [cell, signals, toComputer] of [[ab, SIGNAL_A, /RX/], [mm, SIGNAL_MICRO, /TX/]]) {
            // The computer receives what comes in at the A plug (StdA_SSRX). The device sends it (MicB_SSTX).
            const key = wire.split(',')[0], want = Object.keys(signals).filter(c => ROW[key](signals[c]) && (!/pair/.test(key) || toComputer.test(signals[c]) === /computer/.test(key)));
            assert.equal(cell, want.length ? want.join(' and ') : 'none', `row "${wire}"`);
        }

        // The A plug on its way in. Blades 7.41 and 6.41 mm in front of a wall at 8.65 mm (USB 2.0 p. 99), springs 8.88 - 4.98 mm behind the edge (p. 95), 4.50 mm in the USB 3 socket (legacy connectors p. 11),
        // extra springs 1.68 mm in front of the wall (p. 18) and extra blades from 0.60 mm (p. 12).
        const depth = [], slider = marked(html.replace('id="push-depth"', 'data-mark="x"'), 'x', 'input')[0], [min, max, step] = ['min', 'max', 'step'].map(k => Number(attr(slider, k)));
        for (let i = 0; min + i * step <= max + 1e-9; i++) depth.push(Number((min + i * step).toFixed(1)));
        assert.equal(depth.length, 45);
        for (const plug of [false, true]) for (const socket of [false, true]) {
            page.set('push-plug', plug); page.set('push-socket', socket);
            const spring = socket ? 4.5 : 8.88 - 4.98, first = { power: 8.65 - 7.41 + spring, data: 8.65 - 6.41 + spring, extra: plug && socket ? 8.65 - 1.68 + 0.6 : Infinity };
            for (const d of depth) {
                page.set('push-depth', d); const svg = page.svg('push-view'), text = page.text('push-result'), why = `${d} mm, USB ${plug ? 3 : 2} plug, USB ${socket ? 3 : 2} socket`, power = d >= first.power - 1e-9, data = d >= first.data - 1e-9, extra = d >= first.extra - 1e-9; looks(svg, why);
                // The drawing: a blade touches when its upper end has reached the ball of the spring.
                const blades = [...boxes(svg, 'blade'), ...boxes(svg, 'blade-on')].sort((a, b) => a.x - b.x), balls = [...marked(svg, 'spring', 'circle'), ...marked(svg, 'spring-on', 'circle')].map(t => [Number(attr(t, 'cx')), Number(attr(t, 'cy'))]).sort((a, b) => a[0] - b[0]);
                assert.deepEqual([blades.length, balls.length], [4, 4], why); blades.forEach((b, i) => { near(middle(b)[0], balls[i][0], why + ': a spring is not above its blade', 0.005); assert.equal(b.y <= balls[i][1] + 1e-6, i === 0 || i === 3 ? power : data, `${why}: the drawn contact ${i + 1}`); });
                assert.equal(boxes(svg, 'blade-on').length, 2 * power + 2 * data, why + ': yellow blades'); assert.equal(marked(svg, 'spring-on', 'circle').length, 2 * power + 2 * data, why + ': yellow springs');
                const extras = [...marked(svg, 'fast', 'line'), ...marked(svg, 'fast-on', 'line')], partners = boxes(svg, 'socket-blade'); assert.deepEqual([extras.length, partners.length], [plug ? 5 : 0, socket ? 5 : 0], why + ': the extra contacts'); assert.equal(marked(svg, 'fast-on', 'line').length, extra ? 5 : 0, why);
                if (plug && socket) extras.forEach((t, i) => assert.equal(Math.min(Number(attr(t, 'y1')), Number(attr(t, 'y2'))) <= partners[i].y + partners[i].height + 1e-6, extra, why + ': the drawn extra contact')); assert.equal(marked(svg, 'lamp-on', 'circle').length, +power + data + extra, why + ': lamps');
                assert.equal(text, `At ${d.toFixed(1)} mm, ` + (!power ? 'nothing touches yet.' : !data ? '5 V and ground touch. D+ and D− do not touch yet.' : extra ? 'all nine contacts touch.' : !plug && !socket ? 'all four contacts touch.' : 'the first four contacts touch. The five extra ones ' + (plug && socket ? 'do not touch yet.' : 'have no partner.')), why); count.depths++;
            }
        }
        const A2 = 8.65 - 7.41 + 8.88 - 4.98, up = x => (Math.ceil(x / step - 1e-9) * step).toFixed(1);
        says(html, [`5 V and ground touch at ${A2.toFixed(2)} mm. D+ and D− follow at ${(A2 + 1).toFixed(2)} mm, which is 1.00 mm later.`, `0.60 mm deeper, so 5 V touches at ${(A2 + 0.6).toFixed(2)} mm`, `last, at ${(8.65 - 1.68 + 0.6).toFixed(2)} mm`, `so it shows ${up(A2)}, ${up(A2 + 1)} and ${up(8.65 - 1.68 + 0.6)} mm`, `add up to ${(0.19 + 0.31 + 0.2 + 0.25).toFixed(2)} mm`, `${(10000 / 2 / 365).toFixed(1)} years at two insertions a day`,
            `The opening is ${SIZE.b[3]} mm high, and the plug is ${SIZE.fb[1].toFixed(2)} mm high`, `It is ${SIZE.mini[1]} mm high, but the opening has only ${SIZE.micro[3]} mm`, `A Mini-B plug is ${SIZE.mini[1]} mm high, and a Micro-B plug is ${SIZE.micro[1]} mm high`, 'A USB 2 type A or B plug has four, and the USB 3 version has nine.', 'Mini-B and USB 2 Micro-B have five, and USB 3 Micro-B has ten.']);

        // The first two pictures, the three cables and the names at the contacts.
        const first = page.svg('plug-printer'), kp = extent(corners(first, 'plug-fb')).w / SIZE.fb[0]; near(extent(corners(first, 'socket-b')).w / SIZE.b[2], kp, 'the first two pictures have two scales', 0.01); assert.equal(readContacts(first, 'fb', [['contact', false]], kp, false).length, 9); assert(extent(corners(first, 'plug-fb')).h > extent(corners(first, 'socket-b')).h, 'the first plug fits');
        const which = page.svg('plug-which'), hole = extent(corners(which, 'socket-micro')), scale = hole.w / SIZE.micro[2], cables = [...which.matchAll(/<text x="([\d.]+)"[^>]*>(cable \d)</g)].map(m => [Number(m[1]), m[2]]).sort((a, b) => a[0] - b[0]), order = ['mini', 'micro', 'fmicro'].map(id => { const e = extent(corners(which, 'plug-' + id)); near(e.w / SIZE[id][0], scale, 'the scale of a cable', 0.01); return [e.x0, e.x1, id]; });
        cables.forEach(([x, name], i) => { assert.equal(name, 'cable ' + (i + 1)); const plug = order.find(o => o[0] <= x && x <= o[1])[2], fits = !!FIT[plug + ' micro']; assert.equal(fits, name === 'cable 2', name); });
        const names = page.svg('plug-names'), LABEL = { VBUS: '5 V', 'D-': 'D−', 'D+': 'D+', GND: 'ground', ID: 'ID' };
        for (const id of ['a', 'b', 'micro']) { const k = extent(corners(names, 'plug-' + id)).w / SIZE[id][0], spots = readContacts(names, id, [['contact', false]], k, false), ends = marked(names, 'to-' + id, 'line').map(t => [Number(attr(t, 'x1')), Number(attr(t, 'y1')), Number(attr(t, 'x2')), Number(attr(t, 'y2'))]); assert.equal(ends.length, spots.length);
            for (const c of spots) { const line = ends.find(e => Math.hypot(e[0] - c.x, e[1] - c.y) < 1.5), [label] = words(names, `name-${id}-${c.name}`), tag = marked(names, `name-${id}-${c.name}`, 'text')[0]; assert(line, `${id}: no line to contact ${c.name}`); assert.equal(label, LABEL[signalOf(id, c.name)], `${id}: the name at contact ${c.name}`); assert(Math.abs(Number(attr(tag, 'x')) - line[2]) < 6 && Math.abs(Number(attr(tag, 'y')) - line[3]) < 16, `${id}: the line of contact ${c.name} ends beside another name`); } }
        // ID is open in the Micro-B plug and joined to ground in the Micro-A plug: Micro-USB p. 10.
        const [device, host] = page.svg('plug-id').split('<svg').slice(1); assert.deepEqual([marked(device, 'id-open', 'circle').length, marked(device, 'id-joined', 'path').length, marked(host, 'id-open', 'circle').length, marked(host, 'id-joined', 'path').length], [1, 0, 0, 1], 'the ID contact');
        // Practice. A cable has a wire for each contact that has a partner at the other end and that is not ID.
        return { 'study-36-1-p1': contactsOf('fa').filter(c => ['data', 'fast'].includes(jobFor(signalOf('fa', c)))).length, 'study-36-1-p2': 1 / 50 * 1000 };
    },
    2(page, html) {
        const SHOWN = s => s === '.' ? '' : s === 'GND' ? 'gnd' : s === 'VBUS' ? '5 V' : s === 'VCONN' ? 'chip' : s === 'D-' ? 'D−' : s.replace(/^([TR]X\d)[+-]$/, '$1'), row = s => s.split(' ').map(SHOWN);
        // The lab names a fast pair by its set and leaves the violet contacts without a name. The drawing in the closed section names only these.
        const violet = n => /^(?:chip|SBU\d)$/.test(n), merged = r => r.map(n => violet(n) ? '' : n.replace(/^[TR]X/, 'fast ')).filter((n, i, all) => n && !(n.startsWith('fast') && all[i - 1] === n));
        /* A ring around the tongue: socket, plug, opening and tongue lie inside each other. The contacts of the plug are in the opening, and each one is right beside its partner on the tongue. Only the plug turns. */
        const ring = (svg, why, moves) => {
            const order = ['socket', 'plug', 'opening', 'tongue'].map(m => { const found = boxes(svg, m); assert.equal(found.length, 1, `${why}: ${m}`); return found[0]; }), holds = (o, i) => i.x >= o.x && i.y >= o.y && i.x + i.width <= o.x + o.width && i.y + i.height <= o.y + o.height;
            for (let i = 0; i < 3; i++) assert(holds(order[i], order[i + 1]), `${why}: the ${['plug', 'opening', 'tongue'][i]} is not inside the ${['socket', 'plug', 'opening'][i]}`);
            const all = m => ['same', 'swapped', 'empty'].flatMap(k => boxes(svg, `${m}-${k}`)).sort((a, b) => a.x - b.x), [, , opening, tongue] = order;
            for (const m of ['upper', 'lower']) { const [own, other] = [all(m), all('plug-' + m)]; assert.deepEqual([own.length, other.length], [12, 12], `${why}: the ${m} row`); own.forEach((c, i) => { const p = other[i], gap = m === 'upper' ? c.y - p.y - p.height : p.y - c.y - c.height; assert(holds(tongue, c) && holds(opening, p), `${why}: a contact of the ${m} row is on the wrong part`); near(p.x, c.x, `${why}: the ${m} row does not line up`); assert(gap > 0 && gap < 5, `${why}: the contacts of the ${m} row do not face each other`); }); }
            if (!moves) return; const turning = svg.split('<g id="flip-plug">')[1].split('</g>')[0]; for (const m of ['plug', 'opening', 'dot', 'plug-upper-name', 'plug-lower-name']) assert(turning.includes(`data-mark="${m}"`), `${why}: ${m} does not turn with the plug`); for (const m of ['socket', 'tongue', 'upper-name', 'lower-name']) assert(!turning.includes(`data-mark="${m}"`), `${why}: ${m} turns with the plug`);
            assert(turning.includes('>the plug<') && svg.includes('>tongue of the socket<') && svg.includes('>metal shell of the socket<'), why + ': the names of the parts');
        };
        let meet = 0;
        for (const kind of ['flat', 'oval']) for (const turned of [false, true]) {
            page.press('flip-reset'); page.press('flip-' + kind); if (turned) page.press('flip-turn');
            const svg = page.svg('flip-view'), text = page.text('flip-result'), why = `${kind} plug${turned ? ', turned over' : ''}`; looks(svg, why); count.turns++;
            if (kind === 'flat') {
                const [shell] = boxes(svg, 'socket'), k = shell.width / 12.5, [plug] = boxes(svg, 'plug'), [plastic] = boxes(svg, 'plastic'), [tongue] = boxes(svg, 'tongue');
                near(shell.height / k, 5.12, why + ': height of the socket', 0.01); near(plug.width / k, 12, why + ': width of the plug', 0.01); near(plug.height / k, 4.5, why + ': height of the plug', 0.01); near(tongue.width / k, 11.1, why + ': width of the tongue', 0.01); near(tongue.height / k, 1.84, why + ': height of the tongue', 0.01);
                assert(plug.y > shell.y && plug.y + plug.height < shell.y + shell.height, why + ': the shell of the plug is not in the socket');
                const hits = Math.min(plastic.y + plastic.height, tongue.y + tongue.height) - Math.max(plastic.y, tongue.y) > 0.05 * k; assert.equal(hits, turned, why + ': plastic and tongue'); assert.deepEqual(words(svg, 'word'), [hits ? 'does not fit' : 'fits'], why); assert.equal(/does not go in/.test(text), hits, why);
                assert.deepEqual(words(svg, 'plug-name').length, 4); const x = name => Number(attr(marked(svg, 'plug-name', 'text')[['5 V', 'D−', 'D+', 'gnd'].indexOf(name)], 'x')); assert.equal(x('5 V') < x('gnd'), !turned, why + ': side of the 5 V');
                continue;
            }
            ring(svg, why, true); assert.equal(Number(attr(marked(svg, 'dot', 'circle')[0], 'cx')) > 160, !turned, why + ': the white dot');
            const S = { A: row(OVAL_SOCKET.A), B: row(OVAL_SOCKET.B) }, P = { A: row(OVAL_PLUG.A), B: row(OVAL_PLUG.B) }, back = r => [...r].reverse(), upper = S.A, lower = back(S.B), [top, low] = turned ? [P.B, back(P.A)] : [P.A, back(P.B)];
            for (const [mark, want] of [['upper', upper], ['lower', lower], ['plug-upper', top], ['plug-lower', low]]) assert.deepEqual(words(svg, mark + '-name'), merged(want), `${why}: the names of ${mark}`);
            // A frame marks a contact that meets a different name than its own. Before the turn, no contact has one.
            for (const [mark, own, other] of [['upper', upper, top], ['lower', lower, low], ['plug-upper', top, upper], ['plug-lower', low, lower]]) {
                const drawn = [...svg.matchAll(new RegExp(`<rect\\b[^>]*data-mark="${mark}-(same|swapped|empty)"[^>]*>`, 'g'))].map(m => [Number(attr(m[0], 'x')), m[1]]).sort((a, b) => a[0] - b[0]);
                assert.deepEqual(drawn.map(d => d[1]), own.map((n, i) => !n ? 'empty' : turned && other[i] && other[i] !== n ? 'swapped' : 'same'), `${why}: the frames of ${mark}`);
                drawn.forEach((d, i) => { if (i) near(d[0] - drawn[i - 1][0], 259 / 11, `${why}: the places of ${mark}`, 0.005); });
            }
            if (turned) assert.deepEqual([...new Set([...upper, ...lower].filter((n, i) => { const o = [...top, ...low][i]; return o && o !== n; }).map(n => n.replace(/\d$/, '')))].sort(), ['CC', 'RX', 'SBU', 'TX'], 'the answer names the wrong contacts');
            const wire = [...top, ...low].indexOf('CC'); assert(text.includes(`CC ${turned ? 'now ' : ''}meets ${[...upper, ...lower][wire]}.`), why + ': the contact for CC');
            if (turned) meet = [...upper, ...lower].filter((n, i) => n && [...top, ...low][i] === n).length;
        }
        page.press('flip-reset');
        const hidden = page.svg('flip-violet'); looks(hidden, 'the violet contacts'); ring(hidden, 'the violet contacts', false); for (const [m, want] of [['upper', ['SBU1']], ['lower', ['SBU2']], ['plug-upper', ['SBU1']], ['plug-lower', ['SBU2', 'chip']]]) assert.deepEqual(words(hidden, m + '-name'), want, 'the violet contacts: ' + m); assert(!hidden.includes('-swapped'), 'the violet contacts have a frame');
        // The CC lab of 36-4 shows both voltages: 0 V at the free contact of the phone, and 5 V at the free contact of the charger.
        says(html, ['the other one stays at 0 V, because the CC wire does not reach it', 'There, the voltage falls at the contact that the CC wire reaches.', 'After the turn, ground, 5 V, D+ and D− again meet contacts with the same name. CC, the fast pairs and the violet contacts meet contacts with a different name.', `A phone reads 0 V at CC1 and ${(5 * 5.1 / 27.1).toFixed(2)} V at CC2.`]);
        // The switch goes to the set of the socket beside the CC contact in use: TX1 and RX1 with CC1.
        assert.deepEqual(page.svg('flip-switch').split('<svg').slice(1).map(s => { const t = marked(s, 'arm', 'line')[0], end = Number(attr(t, 'y2')), [set] = [...s.matchAll(/<text\b[^>]*\by="([\d.]+)"[^>]*>(fast \d)</g)].sort((a, b) => Math.abs(a[1] - end) - Math.abs(b[1] - end)), read = /CC(\d): 0\.42 V/.exec(s); return `${set[2]}, CC${read[1]}`; }), ['fast 1, CC1', 'fast 2, CC2'], 'the switch for the fast pairs');
        return { 'study-36-2-p1': meet };
    },
    4(page, html) {

        // The CC lab, from release 2.5. Resistors: Tables 4-27 to 4-29 (p. 245 and 246). Ranges in the phone: Table 4-36 (p. 254). Ranges in the charger: Table 4-38 (p. 256). There, a chip gives at most 0.617 V at the 3 A setting.
        const UP = { basic: 56, middle: 22, high: 10 }, PHONE = [[0.277, 0.612, 'the default current'], [0.746, 1.164, '1.5 A'], [1.369, 2.042, '3 A']], CHARGER = { basic: [0.272, 1.32], middle: [0.713, 1.32], high: [0.88, 2.155] };
        const found = {};
        for (const end of ['nothing', 'phone', 'charger']) for (const offer of Object.keys(UP)) for (const turned of [false, true]) for (const chip of [false, true]) {
            page.press('cc-reset'); page.specs.length = 0; page.press('cc-' + end); page.press('cc-' + offer); if (turned) page.press('cc-turned'); if (chip) page.press('cc-chip');
            const spec = page.specs.at(-1), why = `CC lab: ${end}, ${UP[offer]} kΩ${turned ? ', turned' : ''}${chip ? ', chip' : ''}`, text = page.text('cc-result');
            assert.deepEqual(checkDrawings(why, [spec]).findings, [], why); const at = voltages(spec), switches = spec.parts.filter(p => p.key === 'switch_spst').length, closed = !switches;
            assert.equal(switches, { nothing: 1, phone: 0, charger: 2 }[end], why + ': the switch'); if (end === 'charger') assert.deepEqual([at([230, 48]), at([290, 48])], [0, 5], why + ': the 5 V of the second charger'); assert(!closed || spec.parts.filter(p => p.key === 'port').length === 1, why);
            assert.deepEqual(Array.from(spec.parts).filter(p => p.key === 'resistor' && p.x === 55).map(p => p.value), [UP[offer] + ' kΩ', UP[offer] + ' kΩ'], why + ': the resistors of the charger');
            const reads = {}; for (const t of spec.texts.filter(t => / V$/.test(t.text))) { const v = at([t.x, t.y + 12]); assert.equal(t.text, t.y === 36 ? `${Math.round(v)} V` : v.toFixed(2) + ' V', `${why}: the voltage at ${t.x}, ${t.y}`); reads[(t.x < 160 ? 'charger ' : 'far ') + t.y] = v; }
            assert.equal(Object.keys(reads).length, end === 'nothing' ? 3 : 5, why + ': the printed voltages');
            const cc = [reads['charger 84'], reads['charger 136']], sees = cc.filter(v => v >= CHARGER[offer][0] && v <= CHARGER[offer][1]).length; assert.equal(sees, end === 'phone' ? 1 : 0, why + ': the charger finds the wrong thing');
            if (end === 'phone') { const free = reads[turned ? 'far 84' : 'far 136']; assert(cc[0] < 5 && free === 0 && (chip || cc[1] === 5), why + ': the free contact of each end, as 36-2 describes it'); } if (end === 'nothing') assert.equal(reads['charger 36'], 0, why + ': the 5 V contacts of an empty socket');
            const bands = page.svg('cc-bands'); looks(bands, why);
            if (end === 'phone') {
                const v = reads[turned ? 'far 136' : 'far 84'], band = PHONE.findIndex(b => v >= b[0] && v <= b[1]), lit = [...bands.matchAll(/data-mark="band(-on)?"/g)].map(m => !!m[1]), edges = [...boxes(bands, 'band'), ...boxes(bands, 'band-on')].sort((a, b) => a.x - b.x);
                edges.forEach((b, i) => { near((b.x - 16) / 136, PHONE[i][0], why + ': where a range begins', 0.005); near((b.x + b.width - 16) / 136, PHONE[i][1], why + ': where a range ends', 0.005); });
                assert.deepEqual(lit, [0, 1, 2].map(i => i === band), why + ': the lit range'); assert.equal(text, `The charger finds the phone and closes the switch. The phone reads ${v.toFixed(2)} V at CC${turned ? 2 : 1} and may take ${PHONE[band][2]}.`, why); assert.equal(band, Object.keys(UP).indexOf(offer), why);
                const x = Number(attr(marked(bands, 'reading', 'line')[0], 'x1')), on = boxes(bands, 'band-on')[0], [low, high] = PHONE[band]; near((x - on.x) / on.width, (v - low) / (high - low), why + ': the place of the reading', 0.015); found[offer] = v;
            } else { assert.equal(boxes(bands, 'band-on').length + marked(bands, 'reading', 'line').length, 0, why + ': a reading without a phone'); assert((end === 'charger' ? /Neither charger finds a phone, so both switches stay open\.$/ : /leaves the switch open\.$/).test(text), `${why}: ${text}`); if (chip && end === 'nothing') { assert(text.startsWith(`CC2 falls to ${cc[1].toFixed(2)} V. This is only the chip in the cable`), why); found['chip ' + offer] = cc[1]; } }
            count.circuits++;
        }
        page.press('cc-reset');
        assert.deepEqual(table(html, 'Resistor to 5 V'), Object.entries(UP).map(([id, r], i) => [r + ' kΩ', found[id].toFixed(2) + ' V', ['default', '1.5 A', '3 A'][i]]));
        const both = 1 / (1 / 5.1 + 1), v = (r, up = 10) => 5 * r / (up + r), UNIT = 0.1; // One unit load is 0.1 A, and a port has five of them: USB 2.0, p. 171.
        for (const [offer, up] of Object.entries(UP)) { assert(found[offer] > 3 * found['chip ' + offer], offer + ': a phone gives much more than a chip'); assert(v(both, up) < CHARGER[offer][0] && v(5.1, up) >= CHARGER[offer][0] && v(5.1, up) <= CHARGER[offer][1], offer + ': one resistor for both contacts'); }
        says(html, [`CC1 falls from 5 V to ${found.basic.toFixed(2)} V`, `The phone reads ${found.middle.toFixed(2)} V for 1.5 A and ${found.high.toFixed(2)} V for 3 A.`, `brings CC2 down to ${found['chip high'].toFixed(2)} V or less. At the same setting, a phone gives much more, for example ${found.high.toFixed(2)} V at 3 A.`, 'The 5 V contacts of an empty oval socket on a laptop are at 0 V.', 'With a cable that has a chip at this end, the charger finds no device and stays off. With a cable without a chip, the gadget charges.', `A phone gives at least ${CHARGER.high[0]} V there.`, `This is up to ${5 * UNIT} A for USB 2.0`, `At a USB 2.0 port of a computer, the phone may take only ${UNIT} A at first.`, `or default, for example ${5 * UNIT} A.`, `the chip brings CC2 of the charger to ${found['chip high'].toFixed(2)} V at the 3 A setting`, `the chip in a cable gives at most ${(0.617).toFixed(2)} V, and a phone gives at least ${CHARGER.high[0]} V`, `together they make ${Math.round(both * 1000)} Ω. A 3 A charger then reads ${v(both).toFixed(2)} V`, 'would be between 0.28 V and 0.61 V', 'the band for 1.5 A ends at 1.16 V', 'The band for 3 A goes from 1.37 V to 2.04 V', 'inside the oval plug, between 5 V and CC, and it has to be 56 kΩ']);
        assert(page.tasks['study-36-4-p2'].solution.includes('from 0.75 V to 1.16 V'), 'the range in a solution');
        // The wrong resistor of the first exercise gives a voltage in the range for 1.5 A. The two values of the table next to it are wrong answers.
        { const { expected, tolerance, solution } = page.tasks['study-36-4-p1']; assert(0.85 >= PHONE[1][0] && 0.85 <= PHONE[1][1] && solution.includes(`The right one for 1.5 A has ${UP.middle} kΩ.`), 'the range of the first exercise'); for (const other of [UP.middle, UP.basic]) assert(Math.abs(other - expected) > tolerance * expected, `the first exercise accepts ${other} kΩ`); }
        assert(v(both) < 0.617 && found['chip high'] < 0.617 && found['chip high'] >= Math.max(found['chip basic'], found['chip middle']), 'the reasons in the text');
        return { 'study-36-4-p1': (5 - 0.85) / (0.85 / 5.1), 'study-36-4-p2': 3.3 * 5.1 / (12 + 5.1), 'study-36-4-p3': 330e-6 * 5100 };
    },
    3(page, html) {
        // The two ends. A lane has two fast pairs. An A, B or Micro-B plug has two pairs, with 5 or 10 Gbit/s (legacy connectors p. 4). Two oval plugs allow 80 Gbit/s (announcement of 2022).
        const PAIRS = id => contactsOf(id).filter(c => jobFor(signalOf(id, c)) === 'fast').length / 2, LADDER = [0.48, 5, 10, 20, 40, 80];
        for (const a of ['a', 'fa', 'oval']) for (const b of ['b', 'micro', 'fb', 'fmicro', 'oval']) {
            page.press('ends-computer-' + a); page.press('ends-device-' + b); const svg = page.svg('ends-view'), text = page.text('ends-result'), why = `a cable with ${NAME[a]} and ${NAME[b]}`, pairs = Math.min(PAIRS(a), PAIRS(b)), most = a === 'oval' && b === 'oval' ? 80 : pairs ? 10 : 0.48; looks(svg, why);
            assert.deepEqual([marked(svg, 'wire', 'line').length, marked(svg, 'fast', 'line').length], [4, pairs], why + ': the wires'); assert.equal(boxes(svg, 'step-on').length, LADDER.filter(r => r <= most).length, why + ': the lit rates'); assert.equal(boxes(svg, 'step').length + boxes(svg, 'step-on').length, 6);
            assert(marked(svg, 'fast', 'line').every(t => /stroke-dasharray/.test(t) === (most === 80)), why + ': only the pairs that may be missing are dashed'); assert.equal(marked(svg, 'stub', 'line').length, pairs ? 0 : Math.max(PAIRS(a), PAIRS(b)), why + ': pairs at one end only');
            for (const id of new Set([a, b])) { const pts = [...svg.matchAll(new RegExp(`<path d="([^"]*)"[^>]*data-mark="plug-${id}"`, 'g'))].map(m => extent([...m[1].matchAll(/Q (-?[\d.]+) (-?[\d.]+)/g)].map(p => [Number(p[1]), Number(p[2])]))); assert.equal(pts.length, (a === id) + (b === id), why + ': the drawn plugs'); for (const p of pts) near(p.w / p.h, SIZE[id][0] / SIZE[id][1], why + ': shape of a plug', 0.02); }
            const rate = most < 1 ? '480 Mbit/s' : most + ' Gbit/s'; assert(text.startsWith(`A cable with these plugs can charge a device and carry up to ${rate}. The plugs do not show whether `), `${why}: ${text}`);
            assert.deepEqual(words(svg, 'verdict'), ['your drive: ' + (b !== 'oval' ? 'this plug does not fit' : most === 80 ? '20 Gbit/s possible' : rate + ' at most')], why); count.cables++;
        }
        page.press('ends-reset');

        /* Lanes and Gbit/s on a lane: USB 3.2 p. 17 to 19, USB4 overview p. 6 and 9. Data in MB per second: the bits that are left after the code, counted on a second of a lane. */
        const RATES = { full: ['Full-Speed', 0, 0.012], high: ['Hi-Speed', 0, 0.48], u30: ['USB 3.0', 1, 5], u31g1: ['USB 3.1 Gen 1', 1, 5], u32g1: ['USB 3.2 Gen 1', 1, 5], u31g2: ['USB 3.1 Gen 2', 1, 10], u32g2: ['USB 3.2 Gen 2', 1, 10], g12: ['USB 3.2 Gen 1x2', 2, 5], g22: ['USB 3.2 Gen 2x2', 2, 10], u420: ['USB4 20 Gbps', 2, 10], u440: ['USB4 40 Gbps', 2, 20], u480: ['USB4 80 Gbps', 2, 40] };
        const [CODE8, CODE128] = [[8, 10], [128, 132]], data = (lanes, rate) => { const [use, sent] = rate === 5 ? CODE8 : CODE128, groups = rate * 1e9 / sent; return lanes * groups * use / 8 / 1e6; };
        const total = ([, lanes, rate]) => Math.max(lanes, 1) * rate, show = r => r < 1 ? Math.round(r * 1000) + ' Mbit/s' : r + ' Gbit/s';
        near(data(1, 10) / data(1, 5), 2.424, 'Gen 2 against Gen 1', 0.001);
        for (const zoom of [false, true]) {
            page.press('names-reset'); if (zoom) page.press('names-zoom'); page.press('names-u30');
            assert.equal(page.text('names-result'), 'The chart is empty. Tap a name.');
            for (const [id, entry] of Object.entries(RATES)) {
                page.press('names-' + id); const svg = page.svg('names-view'), text = page.text('names-result'), [name, lanes, rate] = entry, sum = total(entry), full = zoom ? 0.8 : 80, why = `${name}${zoom ? ', enlarged' : ''}`; looks(svg, why);
                const bars = boxes(svg, 'bar-' + id), cut = boxes(svg, 'cut-' + id); assert.deepEqual([bars.length, cut.length], sum > full ? [0, 1] : [Math.max(lanes, 1), 0], why + ': the bars'); near([...bars, ...cut].reduce((w, b) => w + b.width, 0) / 200, Math.min(1, sum / full), why + ': the length of the bar', 0.005);
                assert.deepEqual(words(svg, 'value-' + id), [(sum > full ? 'goes on to ' : '') + show(sum)], why);
                const slow = { full: 19 * 64 * 1000 / 1e6, high: 13 * 512 * 8000 / 1e6 }[id]; // USB 2.0, Tables 5-9 and 5-10
                assert.equal(text, lanes === 0 ? `${name}: one pair for both directions. It sends ${show(rate)}, which is at most ${slow.toFixed(1)} MB/s of data.` : `${name}: ${lanes === 1 ? `1 lane with ${rate} Gbit/s.` : `2 lanes with ${rate} Gbit/s each, ${sum} Gbit/s in total.`} ${id === 'u480' ? 'It uses a different code, so this chart gives no limit in MB/s.' : `At most ${comma(data(lanes, rate))} MB/s of data.`}`, why); count.names++;
            }
            looks(page.svg('names-view'), 'all names');
            for (const id of Object.keys(RATES)) page.press('names-' + id); assert.equal(page.text('names-result'), 'The chart is empty. Tap a name.');
        }
        page.press('names-reset');
        // The answers below the chart.
        const list = Object.values(RATES), same = sum => list.filter(e => total(e) === sum).map(e => e[0]);
        assert.deepEqual(same(5), ['USB 3.0', 'USB 3.1 Gen 1', 'USB 3.2 Gen 1']); assert.deepEqual(same(10), ['USB 3.1 Gen 2', 'USB 3.2 Gen 2', 'USB 3.2 Gen 1x2']);
        says(html, ['USB 3.1 Gen 1 and USB 3.2 Gen 1.', 'USB 3.2 Gen 1x2. It sends 5 Gbit/s on each lane.', `${0.48 / 0.012} times, because 480 ÷ 12 = 40.`, `so 10 Gbit/s would be ${comma(10000 / 8)} MB per second. But for USB 3.2 Gen 2, the sentence below the chart says only ${comma(data(1, 10))}.`, `That leaves ${data(1, 5)} MB/s.`, `it brings ${(data(1, 10) / data(1, 5)).toFixed(2)} times the data`, `From 10 Gbit/s to ${comma(data(1, 10))} MB/s`]);
        // The two bars of the codes are drawn to scale.
        page.svg('code-share').split('<svg').slice(1).forEach((s, i) => { const [use] = boxes(s, 'data'), [extra] = boxes(s, 'extra'), [bits, all] = [CODE8, CODE128][i]; near(use.width / (use.width + extra.width), bits / all, 'the share of data in code ' + (i + 1), 0.002); near(use.x + use.width, extra.x, 'the two parts of a bar'); assert(s.includes(`>${bits} bits of data<`) && s.includes(`>${all - bits} extra bits<`), 'the words of code ' + (i + 1)); });

        /* A port and a drive: USB 3.2, Table 7-14 (p. 176), one line for each port and one entry for each drive, in the order Gen 1, Gen 2, Gen 1x2, Gen 2x2. */
        const NAMES = { g1: [1, 5], g2: [1, 10], g12: [2, 5], g22: [2, 10] }, ORDER = Object.keys(NAMES), AGREE = { g1: 'g1 g1 g1 g1', g2: 'g1 g2 g1 g2', g12: 'g1 g1 g12 g12', g22: 'g1 g2 g12 g22' }, agree = (port, drive) => NAMES[AGREE[port].split(' ')[ORDER.indexOf(drive)]];
        for (const [port, p] of Object.entries(NAMES)) for (const [drive, d] of Object.entries(NAMES)) {
            const [lanes, rate] = agree(port, drive); assert.deepEqual([lanes, rate], [Math.min(p[0], d[0]), Math.min(p[1], d[1])], 'the text promises the smaller number of lanes and the lower rate');
            page.press('agree-port-' + port); page.press('agree-drive-' + drive); const svg = page.svg('agree-view'), why = `port ${port}, drive ${drive}`; looks(svg, why);
            const common = boxes(svg, 'common'); assert.equal(common.length, lanes, why + ': common lanes'); for (const b of common) near(b.height, 2 * rate, why + ': thickness of a lane'); for (const [side, own] of [['port', p], ['drive', d]]) { const used = boxes(svg, side + '-lane'), idle = boxes(svg, side + '-idle'); assert.deepEqual([used.length, idle.length, boxes(svg, side + '-none').length], [lanes, own[0] - lanes, 2 - own[0]], `${why}: lanes of the ${side}`); for (const b of [...used, ...idle]) near(b.height, 2 * own[1], `${why}: thickness at the ${side}`); }
            assert.deepEqual(words(svg, 'sum'), [`${lanes} × ${rate} = ${lanes * rate} Gbit/s`], why); assert.equal(page.text('agree-result'), `They agree on ${lanes === 1 ? '1 lane with ' + rate + ' Gbit/s' : '2 lanes with ' + rate + ' Gbit/s each'}. That is ${comma(data(lanes, rate))} MB/s at most.`, why); count.agreed++;
        }
        page.press('agree-reset');
        const best = p => { const [l, r] = agree(p, 'g22'); return l * r; }; assert.deepEqual(['g1', 'g2', 'g12', 'g22'].map(best), [5, 10, 10, 20]);
        says(html, ['Only a port with Gen 2x2. With Gen 2 or Gen 1x2, the link runs at 10 Gbit/s, and with Gen 1 at only 5 Gbit/s.', 'The link then gets the smaller number of lanes and the lower rate on each lane.', 'Gen 2 and Gen 1x2. One of them has a single lane, and the other one sends only 5 Gbit/s on each lane.']);
        // The table for the drawer. A plug with four or five contacts has no fast pair, and an A, B or Micro-B plug of USB 3 has one lane.
        assert(IDS.every(id => (contactsOf(id).length < 6) === (PAIRS(id) === 0)) && ['fa', 'fb', 'fmicro'].every(id => PAIRS(id) === 2));
        assert.deepEqual(table(html, 'You see').map(r => r[1].replace(/&nbsp;/g, ' ')), ['480 Mbit/s at most', '10 Gbit/s at most', 'that rate', 'nothing yet, so time one copy']);
        // A socket of USB 3 type A has one lane, so the port has Gen 2 at best.
        assert.equal(PAIRS('fa') / 2, NAMES.g2[0]); const [l, r] = agree('g2', 'g22');
        near(90000 / data(1, 10), 74.3, 'the time with Gen 2', 1e-3); assert(page.tasks['study-36-3-p1'].solution.includes(' 74.3 s'));
        return { 'study-36-3-p1': 90000 / data(2, 5) / 60, 'study-36-3-p2': 450e6 * 8 * 10 / 8 / 1e9, 'study-36-3-p3': l * r };
    }
};
const RIGHT = { 1: [/^No, the plug is too tall$/, /^Only the plug of cable 2$/, /^It joins contact 4 to ground$/], 2: [/^By the voltage at CC1 and CC2 \(red\)$/, /^The CC wire is at CC2$/, /^Copying only works one way up$/], 3: [/^All three are equal$/, /^Drive B, because Gen 2 is twice as fast$/], 4: [/^A resistor inside the cable$/, /^Up to 3 A$/] };

function check(n, html = lesson(n), library = LIBRARY) {
    const page = open(html, library);
    const starts = [...html.matchAll(/<p class="lab-result"[^>]*id="([^"]+)">([^<]*)<\/p>/g)].map(([, id, text]) => [id, text, page.text(id)]);
    for (const id of new Set([...html.matchAll(/<div (?:class="[^"]*" )?id="([^"]+)"><\/div>/g)].map(m => m[1]))) for (const [svg] of page.svg(id).matchAll(/<svg[\s\S]*?<\/svg>/g)) if (/class="ga"/.test(svg)) looks(svg, `36-${n}, ${id}`);
    const answers = checks[n](page, html);
    // Before a script runs, the page already has the text of the starting state.
    for (const [id, printed, real] of starts) { assert.equal(real, printed, `36-${n}: ${id} says something else at the start`); count.starts++; }
    assert.deepEqual(Object.keys(page.tasks).sort(), Object.keys(answers).sort(), `36-${n}: questions and checks do not match`);
    for (const [id, value] of Object.entries(answers)) { near(page.tasks[id].expected, value, id, 5e-4); assert(html.includes(`id="${id}"`), id + ' has no place on the page'); count.answers++; }
    const questions = [...html.matchAll(/<div class="checkpoint" data-kind="\w+" data-answer="(\w)">([\s\S]*?)<\/ol>/g)];
    assert.equal(questions.length, RIGHT[n].length, `36-${n}: choice questions`);
    questions.forEach(([, key, body], i) => { const right = new RegExp(`<li data-k="${key}">([^<]*)`).exec(body)[1].replace(/&nbsp;/g, ' ').trim(); assert(RIGHT[n][i].test(right), `36-${n}: the right option of question ${i + 1} is "${right}"`); });
    for (const [, m, l] of html.matchAll(/href="#module-(\d+)\/lesson-(\d+)"/g)) { assert(fs.existsSync(path.join(ROOT, `lessons/module-${m.padStart(2, '0')}/lesson-${l.padStart(2, '0')}.html`)), `36-${n}: no lesson ${m}-${l}`); count.links++; }
    for (const [tag] of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) assert((attr(tag, 'max') - attr(tag, 'min')) / attr(tag, 'step') <= 80, `36-${n}: too many steps on ${attr(tag, 'id')}`);
    // No logo and no trident. The name of a trademark needs its owner, and the plug has its short name.
    assert(/<p>USB Type-C(?:,| and) USB-C(?: and USB4)? are registered trademarks of USB Implementers Forum\.<\/p>/.test(html), `36-${n}: the trademark line`); assert(!/<img\b/.test(html), `36-${n}: a picture file`);
    assert.equal(html.split('Further study')[0].split('USB-C').length, 2, `36-${n}: the oval plug is called USB-C once`); assert(!/\b(?:fast|old) (?:A|B|Micro-B|Mini-B) (?:plug|socket)/.test(html), `36-${n}: a plug has an old name`); assert(!/USB [23] A\b/.test(html), `36-${n}: an A plug has two names`);
}
const zero = () => ({ drawings: 0, pairs: 0, jobs: 0, depths: 0, turns: 0, circuits: 0, cables: 0, names: 0, agreed: 0, answers: 0, links: 0, starts: 0 });
count = zero(); for (const n of [1, 2, 3, 4]) check(n);
// Every page that builds the course has to load the drawings of the plugs.
for (const file of ['index.html', 'tools/build-standalone.js', 'tools/validate-schematics.js']) assert(fs.readFileSync(path.join(ROOT, file), 'utf8').includes('usb-plugs.js'), file + ' does not load assets/usb-plugs.js');
const total = count; count = zero();

let refused = 0;
const broken = (n, from, to, why) => { const html = lesson(n); assert.equal(html.split(from).length, 2, 'planted mistake not placed: ' + from); assert.throws(() => check(n, html.replace(from, () => to)), why, 'accepted: ' + to); refused++; };
const wrongPlugs = (n, from, to, why) => { assert.equal(LIBRARY.split(from).length, 2, 'planted mistake not placed: ' + from); assert.throws(() => check(n, lesson(n), LIBRARY.replace(from, () => to)), why, 'accepted: ' + to); refused++; };
wrongPlugs(1, "outline: box(8.34, 2.56)", "outline: box(8.34, 2.86)", /height of the socket/);
wrongPlugs(1, "fa: ['a', 'fa'], b: ['b']", "fa: ['a', 'fa'], b: ['b', 'fb']", /USB 3 B over the USB 2 B socket|outline sticks out/);
wrongPlugs(1, "fb: ['b', 'fb']", "fb: ['fb']", /USB 2 B over the USB 3 B socket/);
wrongPlugs(1, "...row([9, 8, 7, 6, 5], -2, 1, 1.6, 0.55, 0.7)", "...row([5, 6, 7, 8, 9], -2, 1, 1.6, 0.55, 0.7)", /the frame/);
wrongPlugs(1, "row([5, 4, 3, 2, 1], -1.6, 0.8, 1.35, 0.4, 0.7)", "row([5, 4, 3, 2, 1], -1.6, 0.7, 1.35, 0.4, 0.7)", /wrong distance/);
wrongPlugs(1, "const FIVE = { 1: 'power', 2: 'data', 3: 'data', 4: 'id', 5: 'ground'", "const FIVE = { 1: 'power', 2: 'data', 3: 'data', 4: 'ground', 5: 'id'", /round/);
wrongPlugs(1, "8: 'only', 9: 'power', 10: 'fast', 11: 'fast', 12: 'ground' }", "8: 'fast', 9: 'power', 10: 'fast', 11: 'fast', 12: 'ground' }", /round/);
broken(1, "['b', '2', 11, 'If it breaks", "['b', '1', 11, 'If it breaks", /round 2/);
broken(1, '<tr><td>ground, black</td><td>4</td><td>5</td></tr>', '<tr><td>ground, black</td><td>4</td><td>4</td></tr>', /row "ground, black"/);
broken(1, 'fast pair to the computer</td><td>5 and 6</td><td>6 and 7<', 'fast pair to the computer</td><td>5 and 6</td><td>9 and 10<', /row "fast pair to the computer"/);
broken(1, 'spring = socket.checked ? 4.5 : 3.9,', 'spring = socket.checked ? 4.5 : 4.5,', /mm, USB 2 plug, USB 2 socket/);
broken(1, 'POWER = WALL - 7.41, DATA = WALL - 6.41', 'POWER = WALL - 6.41, DATA = WALL - 7.41', /mm, USB 2 plug, USB 2 socket/);
broken(1, 'd - FAST >= BLADE - 1e-9', 'd - FAST >= -1e-9', /mm, USB 3 plug, USB 3 socket/);
broken(1, 'step="0.2" value="0"', 'step="0.2" value="5.6"', /says something else at the start/);
broken(1, "[['mini', 44, 1], ['micro', 134, 2]", "[['mini', 44, 2], ['micro', 134, 1]", /cable/);
broken(1, "const FOUR = { 1: '5 V', 2: 'D−', 3: 'D+', 4: 'ground' }", "const FOUR = { 1: '5 V', 2: 'D+', 3: 'D−', 4: 'ground' }", /the name at contact/);
broken(1, 'data-kind="predict" data-answer="c"', 'data-kind="predict" data-answer="a"', /the right option of question 1/);
broken(1, 'expected: 6, tolerance', 'expected: 8, tolerance', /study-36-1-p1/);
broken(1, 'which is 13.7 years', 'which is 27.4 years', /the text does not say/);
broken(1, "view(false, 'computer'", "view(true, 'computer'", /the ID contact/);
broken(1, 'over = (px, py) => at(dx - px, dy + py)', 'over = (px, py) => at(dx + px, dy + py)', /sticks out of the socket/);
broken(1, '<td>USB 2 type A and Mini-B</td>', '<td>USB 3 type A and USB 2 B</td>', /is not/);
broken(2, "const SOCKET = { A: ['gnd', 'TX1', 'TX1', '5 V', 'CC1'", "const SOCKET = { A: ['gnd', 'TX1', 'TX1', '5 V', 'CC2'", /the names of upper/);
broken(2, 'swapped = label === simple && turned && partners[i]', 'swapped = label === simple && partners[i]', /the frames of/);
// The plug as a block inside a hollow socket, contacts that turn away from each other, a tongue that turns with the plug, and a frame with 180 degrees in the wrong place.
broken(2, 'A.rect(5.5, 7, 309, 172, {', 'A.rect(40, 62, 240, 62, {', /is not inside/);
broken(2, "row(up, top, 58, 81, 'upper', label)", "row(up, top, 74, 90, 'upper', label)", /do not face each other|labels/);
broken(2, 'A.circle(left ? 32 : 288', 'A.circle(left ? 288 : 288', /the white dot/);
broken(2, "violet = name => kindOf(name) === 'rest' ? name : ''", "violet = name => ''", /the violet contacts/);
broken(2, "['CC1: 0 V', 'CC2: 0.42 V'] : ['CC1: 0.42 V', 'CC2: 0 V']", "['CC1: 0.42 V', 'CC2: 0 V'] : ['CC1: 0 V', 'CC2: 0.42 V']", /the switch for the fast pairs/);
broken(2, 'expected: 10, tolerance', 'expected: 12, tolerance', /study-36-2-p1/);
broken(2, '0 V at CC1 and 0.94 V at CC2', '0 V at CC1 and 1.04 V at CC2', /the text does not say/);
broken(2, 'Y(0.64), 11.1 * k, 1.84 * k', 'Y(2.7), 11.1 * k, 1.84 * k', /plastic and tongue|labels/);
broken(4, "basic: [56, 'default'", "basic: [36, 'default'", /the resistors of the charger/);
broken(4, "{ key: 'resistor', x: 265, y: 96, value: '5.1 kΩ'", "{ key: 'resistor', x: 265, y: 96, value: '4.7 kΩ'", /the voltage at/);
broken(4, 'turned ? [[[80, 96], [172, 96], [172, 148], [240, 148]], [[214, 96], [240, 96]]]', 'turned ? [[[80, 96], [240, 96]], [[214, 148], [240, 148]]]', /the voltage at|CC lab/);
broken(4, 'on: found(cc1) || found(cc2)', 'on: true', /the switch/);
broken(4, "{ key: 'switch_spst', x: 257, y: 48, mirror: true }, ", '', /the switch|findings|CC lab/);
broken(4, "{ key: 'vcc', x: 295, y: 38, label: '5 V', labelPos: 'left', labelDx: 4, labelDy: 2 },", '', /the 5 V of the second charger|CC lab/);
broken(4, 'gives at most 0.62 V, and a phone gives at least 0.88 V', 'gives at most 0.80 V, and a phone gives at least 0.85 V', /the text does not say/);
broken(4, "middle: [22, '1.5 A', 0.713, 1.32]", "middle: [12, '1.5 A', 0.713, 1.32]", /the resistors of the charger/);
broken(4, "[0.75, 1.16, '1.5 A']", "[0.98, 1.16, '1.5 A']", /the lit range|where a range begins/);
broken(4, "[0.75, 1.16, '1.5 A']", "[0.7, 1.16, '1.5 A']", /where a range begins/);
broken(4, '<td>0.94 V</td><td>1.5 A</td>', '<td>1.04 V</td><td>1.5 A</td>', /Expected values/);
broken(4, 'they make 836 Ω', 'they make 860 Ω', /the text does not say/);
broken(4, 'for example 1.69 V at 3 A', 'for example 0.42 V at 3 A', /the text does not say/);
broken(4, 'may take only 0.1 A at first', 'may take only 0.5 A at first', /the text does not say/);
broken(4, 'expected: 24.9, tolerance: 0.02', 'expected: 24.9, tolerance: 0.12', /the first exercise accepts 22 kΩ/);
broken(4, 'expected: 24.9,', 'expected: 22,', /the first exercise accepts 22 kΩ|study-36-4-p1/);
broken(2, 'CC now meets CC2.', 'CC now meets CC1.', /the contact for CC/);
broken(2, 'There, the voltage falls at the contact', 'There, the voltage rises at the contact', /the text does not say/);
broken(2, "svg: view(false, 'The phone reads", "svg: view(true, 'The phone reads", /the switch for the fast pairs/);
broken(4, 'expected: 1.683,', 'expected: 1.5,', /study-36-4-p3/);
broken(4, 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="b"', /the right option of question 2/);
broken(2, 'data-kind="choose" data-answer="b"', 'data-kind="choose" data-answer="c"', /the right option of question 2/);
broken(3, 'pairs === 2 ? 10 : 80', 'pairs === 2 ? 20 : 80', /the lit rates/);
broken(3, "dash: open ? '8 4.615' : ''", "dash: ''", /only the pairs that may be missing/);
broken(3, "FITS[s.device === 'oval' ? r.top : 0]", 'FITS[r.top]', /a cable with/);
broken(3, 'Math.min(pairsOf(s.computer), pairsOf(s.device)); return', 'Math.max(pairsOf(s.computer), pairsOf(s.device)); return', /the wires/);
broken(3, 'rate === 5 ? 8 / 10 : 128 / 132', 'rate === 5 ? 8 / 10 : 128 / 130', /USB 3\.1 Gen 2/);
broken(3, "['u31g2', ['USB 3.1', 'Gen 2'], 1, 10]", "['u31g2', ['USB 3.1', 'Gen 2'], 2, 5]", /USB 3\.1 Gen 2/);
broken(3, 'full = zoom ? 0.8 : 80,', 'full = zoom ? 0.8 : 40,', /the length of the bar|the bars|labels/);
broken(3, "high: '53.2'", "high: '60.0'", /Hi-Speed/);
broken(3, 'svg: bar(8, 10,', 'svg: bar(8, 12,', /the share of data in code 1/);
broken(3, 'it brings 2.42 times the data', 'it brings 2 times the data', /the text does not say/);
broken(3, 'lanes = Math.min(portLanes, driveLanes)', 'lanes = Math.max(portLanes, driveLanes)', /port g1, drive g12|common lanes/);
broken(3, 'rate = Math.min(portRate, driveRate)', 'rate = portRate', /port g2, drive g1/);
broken(3, 'expected: 4.5, tolerance', 'expected: 3.6, tolerance', /study-36-3-p2/);
broken(3, '<td>10 Gbit/s at most</td>', '<td>20 Gbit/s at most</td>', /Expected values/);
broken(3, 'expected: 1.5, tolerance', 'expected: 1, tolerance', /study-36-3-p1/);
wrongPlugs(1, "name: 'USB 3 type A'", "name: 'USB 3 A'", /USB 3 type A/);
broken(3, 'data-kind="predict" data-answer="d"', 'data-kind="predict" data-answer="c"', /the right option of question 1/);

// ---------------------------------------------------------------- a real browser
async function browser() {
    const { chromium } = require('playwright'), http = require('http');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    let planted = null, plantedIn = 'lesson-02.html';
    // The page brings the answer to a tap into view by itself. With "still", it does not.
    let still = false;
    const server = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (still && f.endsWith('checkpoints.js')) { const code = fs.readFileSync(f, 'utf8'), help = 'if (!earlier && typeof Router'; assert.equal(code.split(help).length, 2, 'planted mistake not placed: ' + help); a.writeHead(200, { 'content-type': 'text/javascript' }); a.end(code.replace(help, () => 'if (false && typeof Router')); return; } if (planted && f.endsWith(plantedIn)) { a.writeHead(200, { 'content-type': 'text/html' }); a.end(planted); return; } if (!f.startsWith(ROOT) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }); let presses = 0, places = 0, reasons = 0, least = Infinity;
    /* Letters of 9 pixels, no letter outside its drawing, and nothing that makes the page scroll sideways. The page pushes two names apart that would touch, so each name in a lab also has to stay where the lesson put it. */
    const looksRight = (page, where) => page.evaluate(() => {
        const root = document.querySelector('.lesson-content'), bad = []; let pane = root; while (pane && !(/auto|scroll/.test(getComputedStyle(pane).overflowY) && pane.scrollHeight > pane.clientHeight + 5)) pane = pane.parentElement; pane = pane || document.scrollingElement;
        if (Math.max(pane.scrollWidth - pane.clientWidth, document.documentElement.scrollWidth - innerWidth) > 0) bad.push('the page scrolls sideways');
        for (const s of root.querySelectorAll('svg')) {
            const box = s.getBoundingClientRect(); if (!s.viewBox.baseVal || !s.viewBox.baseVal.width || !box.width) continue;
            if (s.closest('.card') && box.right > s.closest('.card').getBoundingClientRect().right + 1) bad.push('a drawing is wider than its card');
            for (const t of s.querySelectorAll('text')) { if (!t.textContent.trim()) continue; const r = t.getBoundingClientRect(), high = parseFloat(getComputedStyle(t).fontSize) * box.width / s.viewBox.baseVal.width; if (high < 9) bad.push(`"${t.textContent}" is ${high.toFixed(1)} px high`); if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) bad.push(`"${t.textContent}" is partly outside its drawing`); if (s.closest('.lab-drawing')) { const b = t.getBBox(), at = { start: 0, middle: 0.5, end: 1 }[getComputedStyle(t).textAnchor], p = new DOMPoint(b.x + b.width * at, b.y + b.height / 2), from = p.matrixTransform(t.parentNode.getScreenCTM()), to = p.matrixTransform(t.getScreenCTM()), far = Math.hypot(from.x - to.x, from.y - to.y); if (far > 3) bad.push(`the page moved "${t.textContent}" by ${far.toFixed(1)} px`); } }
        }
        return [...new Set(bad)];
    }).then(bad => assert.deepEqual(bad, [], where));
    /* On a phone with the question at the top of the screen, the whole reason under the tapped option has to be in view. After a wrong answer, the reason of the right option opens too and pushes the later ones down. */
    const reasonsBelow = async n => {
        const late = [], room = [];
        for (let k = 0; k < 4; k++) {
            const page = await app.newPage({ viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' }); await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-36/lesson-${n}`); await page.waitForSelector('.lesson-content .checkpoint .cp-head'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
            for (let q = 0; q < RIGHT[n].length; q++) {
                const place = part => page.evaluate(([q, k, part]) => { const li = document.querySelectorAll('.lesson-content .checkpoint')[q].querySelectorAll('.cp-options > li')[k], r = (part ? li.querySelector(part) : li).getBoundingClientRect(); return { x: r.left, top: r.top, bottom: r.bottom, high: r.height }; }, [q, k, part]);
                await page.evaluate(q => document.querySelectorAll('.lesson-content .checkpoint')[q].scrollIntoView({ block: 'start', behavior: 'instant' }), q); await page.waitForTimeout(250);
                const option = await place(''), name = `question ${q + 1}, option ${'abcd'[k]}`; assert(option.top > 50 && option.bottom <= 664, `36-${n}, ${name}: the option is not in view`); await page.mouse.click(option.x + 40, option.top + option.high / 2); await page.waitForTimeout(450);
                const why = await place('.cp-why'); assert(why.high > 20, `36-${n}, ${name}: no reason appears`); room.push(664 - why.bottom); if (why.top < 50 || why.bottom > 664) late.push(`${name}: the reason ends at ${Math.round(why.bottom)} of 664 pixels`);
            }
            await page.close();
        }
        reasons += room.length; if (room.length) least = Math.min(least, ...room); return late;
    };
    try {
        for (const width of [390, 1043, 1280]) for (const n of [1, 2, 3, 4]) {
            // Without the movement of a turning plug, each picture is complete right after the tap.
            const page = await app.newPage({ viewport: { width, height: width === 390 ? 664 : 844 }, reducedMotion: 'reduce' }), where = `36-${n} at ${width} px`, errors = []; page.on('pageerror', e => errors.push(e.message));
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-36/lesson-${n}`); await page.waitForSelector({ 1: '#match-view svg', 2: '#flip-view svg', 3: '#ends-view svg', 4: '#cc-view svg' }[n]); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
            await looksRight(page, where);
            for (let lab = 0; lab < await page.locator('.lesson-content .response-lab').count(); lab++) {
                const state = () => page.evaluate(i => {
                    const l = document.querySelectorAll('.lesson-content .response-lab')[i], top = l.getBoundingClientRect().top, bar = document.elementFromPoint(innerWidth / 2, 5), of = e => { const r = e.getBoundingClientRect(); return [r.left, r.top - top, r.width, r.height].map(Math.round).join(' '); }, controls = [...l.querySelectorAll('.lab-header button, .bp-button, input')];
                    return { places: controls.map(of), below: Math.round(l.querySelector('.lab-result').getBoundingClientRect().bottom), above: Math.round(l.querySelector('.bp-button, input').getBoundingClientRect().top), window: innerHeight, answer: l.querySelector('.lab-result').textContent, name: l.getAttribute('aria-label'), count: controls.length, bar: !!bar && l.contains(bar), hidden: controls.filter(c => { const r = c.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.bottom < innerHeight && r.top > 60 && !(c.contains(hit) || hit && hit.closest('label') && hit.closest('label').contains(c)); }).length };
                }, lab);
                await page.evaluate(i => document.querySelectorAll('.lesson-content .response-lab')[i].scrollIntoView({ block: 'start', behavior: 'instant' }), lab); await page.waitForTimeout(350);
                const before = await state(), at = `${where}, "${before.name}"`;
                /* On a phone, the controls and the whole answer have to be on the screen at the same time. The controls stay where they are when the answer changes. */
                const see = async what => { const now = await state(); assert.deepEqual(now.places, before.places, `${at}: ${what} moves a control`); assert.equal(now.hidden, 0, `${at}: something covers a control after ${what}`); if (width === 390) assert(now.above > 50 && now.below <= now.window, `${at}: after ${what}, the answer ends at ${now.below} of ${now.window} pixels`); await looksRight(page, `${at}, ${what}`); presses++; return now.answer; };
                await see('the start'); const answers = new Set();
                const ids = await page.evaluate(i => [...document.querySelectorAll('.lesson-content .response-lab')[i].querySelectorAll('.bp-button')].map(b => b.id), lab), tap = async (id, after = '') => { const b = page.locator('#' + id); if (!await b.isDisabled()) { await b.click(); answers.add(await see(after + id)); } };
                for (const id of ids) await tap(id);
                // The CC lab has the longest answers when several settings come together, so every button is tried after every other one.
                if (ids.includes('cc-phone')) for (const first of ids) for (const second of ids) if (first !== second) { await tap(first); await tap(second, first + ' and '); }
                for (const id of await page.evaluate(i => [...document.querySelectorAll('.lesson-content .response-lab')[i].querySelectorAll('input[type=checkbox]')].map(b => b.id), lab)) { await page.click(`label[for="${id}"]`); answers.add(await see(id)); }
                for (const id of await page.evaluate(i => [...document.querySelectorAll('.lesson-content .response-lab')[i].querySelectorAll('input[type=range]')].map(b => b.id), lab)) for (const key of ['End', 'ArrowLeft', 'Home']) { await page.focus('#' + id); await page.keyboard.press(key); answers.add(await see(`${id}, ${key}`)); }
                assert(answers.size > 2, at + ': the answer hardly ever changes'); places += before.count;
                await page.locator('.lesson-content .response-lab').nth(lab).locator('.lab-header button').click(); assert.equal((await state()).answer, before.answer, at + ': Reset');
            }
            await page.evaluate(() => document.querySelectorAll('.lesson-content details').forEach(d => { d.open = true; })); await page.waitForTimeout(200); await looksRight(page, where + ', everything open');
            if (n === 4) { await page.locator('#study-36-4-d1').scrollIntoViewIfNeeded(); await looksRight(page, where + ', the fault'); }
            for (const [id, value] of { 1: [['study-36-1-p1', '6']], 2: [['study-36-2-p1', '10']], 3: [['study-36-3-p3', '10']], 4: [['study-36-4-p2', '0.98']] }[n]) { await page.fill(`#${id}-answer`, value); await page.click(`#${id} .exercise-check`); assert(/Correct!/.test(await page.textContent(`#${id}-feedback`)), `${where}: ${value} is refused in ${id}`); }
            assert.deepEqual(errors, [], where); await page.close();
            if (width === 390) assert.deepEqual(await reasonsBelow(n), [], `36-${n}: with the question at the top of the screen, a reason is not in view`);
        }
        // A longer option makes a second line, and the last reason of the camera question then ends below the screen, if the page does not bring it into view.
        { const text = lesson(2), short = 'Copying only works one way up'; assert.equal(text.split(short).length, 2); planted = text.replace(short, () => 'Copying works with only one side of the plug up').replace('Both ways work just as before', () => 'Copying works both ways, and nothing is lost').replace('Charging only works one way up', () => 'Charging works with only one side of the plug up').replace('Copying works both ways, but slower', () => 'Copying works both ways, but at half the rate'); const [seen, room] = [reasons, least]; still = true; assert((await reasonsBelow(2)).length > 0, 'accepted: a reason below the screen'); planted = null; still = false; [reasons, least] = [seen, room]; }
        // Two lines of a name with too little room between them.
        { const text = lesson(1), room = 'y + i * 17, s,'; assert.equal(text.split(room).length, 2); planted = text.replace(room, () => 'y + i * 14, s,'); plantedIn = 'lesson-01.html'; const page = await app.newPage({ viewport: { width: 1043, height: 844 }, reducedMotion: 'reduce' }); await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-36/lesson-1`); await page.waitForSelector('#match-view svg'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500); await assert.rejects(looksRight(page, 'planted'), /the page moved "Micro-B"/, 'accepted: a name that the page has moved'); await page.close(); planted = null; plantedIn = 'lesson-02.html'; }
        /* The page moves a name when it touches something. It measures the names as soon as the drawing changes. If the plug already turns at that moment, the names end up at the wrong contacts.
           So after two turns, every name has to be where it was at the start. */
        const turnTwice = async width => {
            const page = await app.newPage({ viewport: { width, height: 844 }, reducedMotion: 'no-preference' }), off = [];
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-36/lesson-2`); await page.waitForSelector('#flip-view svg'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
            const names = () => page.evaluate(() => { const box = document.querySelector('#flip-view svg').getBoundingClientRect(); return [...document.querySelectorAll('#flip-view svg text')].map(t => { const r = t.getBoundingClientRect(); return [t.textContent, r.left - box.left, r.top - box.top]; }); });
            for (const kind of ['flat', 'oval']) { await page.click('#flip-' + kind); await page.waitForTimeout(1000); const before = await names(); assert(before.length > 5, 'no names in the drawing'); for (let i = 0; i < 2; i++) { await page.click('#flip-turn'); await page.waitForTimeout(1000); } const after = await names(); assert.deepEqual(after.map(n => n[0]), before.map(n => n[0])); after.forEach(([name, x, y], i) => { if (Math.hypot(x - before[i][1], y - before[i][2]) > 1.5) off.push(`${kind} plug: "${name}"`); }); }
            await page.close(); return off;
        };
        for (const width of [390, 1043]) assert.deepEqual(await turnTwice(width), [], `after two turns at ${width} px, a name has moved`);
        const good = lesson(2), frame = 'requestAnimationFrame(() => { plug.style'; assert.equal(good.split(frame).length, 2); planted = good.replace(frame, () => '(now => now())(() => { plug.style'); assert((await turnTwice(1043)).length > 0, 'accepted: a plug that already turns while the page measures its names'); planted = null;
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
    console.log(`PASS - in a browser at 3 widths: ${presses} settings of the labs watched, ${places} controls stay where they are, and at 390 by 664 pixels each answer is on the screen together with the controls. ${reasons} reasons of the choice questions are in view with the question at the top, the tightest with ${Math.round(least)} pixels left.`);
}

console.log(`PASS - lessons 36-1 to 36-4: ${total.pairs} pairs of plug and socket, ${total.jobs} answers of the game, ${total.depths} depths, ${total.turns} plugs turned, ${total.circuits} circuits solved, ${total.cables} cables, ${total.names} names, ${total.agreed} ports with drives, ${total.drawings} drawings, ${total.starts} starting texts, ${total.answers} answers worked out again, ${total.links} links. ${refused} planted mistakes refused.`);
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
