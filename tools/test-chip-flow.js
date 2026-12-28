'use strict';
// The map of the chip design flow in assets/chip-lab.js, against the list in tools/fixtures/chip-flow.json.
// 1. Every box and every note of the list is there, in order, with its name and a text of its own.
//    The panel of a numbered box says what goes in, what comes out and what checks it.
// 2. A link leads to a lesson that exists and uses the two terms on record. A box without a lesson promises none.
// 3. The drawing holds every entry once, marks the open one, and has no label out of place, whichever entry is open.
//    Its letters are large enough for a phone, because the page enlarges small ones after the drawing is done.
// 4. The arrows start and end at the right boxes. The three ways back run through 2, 5 and 13 boxes.
// 5. Next step and Back walk through all boxes, and from a note they return to the box beside it.
// 6. The lesson explains the names on the map before the map, and box 16 says what its three checks look at.
// Planted mistakes have to be refused.
// node tools/test-chip-flow.js --browser also measures the labels of the map on the page at four widths.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');

const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r/g, '');
const LIST = JSON.parse(read('tools/fixtures/chip-flow.json')), LAB = read('assets/chip-lab.js'), MODELS = read('assets/component-models.js');
const FIRST = 'lessons/module-34/lesson-01.html', BOXES = 19;
const FACTS = /<b>Goes in:<\/b> ([^<]+)<br><b>Comes out:<\/b> ([^<]+)<br><b>Checked by:<\/b> ([^<]+)<\/span>/;
const PHONE = 344, SMALLEST = 12;                          // the width of the map on a phone of 390 px, and the size below which the page enlarges a label
const pad = n => String(n).padStart(2, '0'), fileOf = id => { const [m, l] = id.split('-'); return `lessons/module-${pad(m)}/lesson-${pad(l)}.html`; };
const words = s => s.trim().split(/\s+/).length, plain = s => s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const PROMISE = /in preparation|coming soon|under construction|not (?:yet )?available|\bwill (?:follow|come|be added|be explained)\b|later (?:lesson|release)|planned lesson|next release/i;
const near = (a, b) => Math.abs(a - b) <= 3.5;
// One plain sentence for each name, ahead of the map.
const NAMES = { clk: /clk is the clock signal/, reset: /A 1 at reset sends/, req: /at req, short for request/, HDL: /An HDL is a hardware description language/, RTL: /RTL, short for register-transfer level, says/, cell: /A cell is a ready-made/, pin: /A pin is a point/, net: /a net is one connection/, netlist: /The netlist lists/ };
const CHECKS = [/DRC measures the shapes/, /LVS compares the wiring with the netlist/, /ERC looks for open gate inputs/, /Sign-off means/];

/* Open lesson 34-1 with this version of the shared script. */
function open(lab, html) {
    const { context, document } = createLessonContext(html);
    vm.runInContext(MODELS, context);
    vm.runInContext(lab, context);
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    return { lab: context.ChipLab, host: document.getElementById('chip-flow-map'), catalogue: context.CURRICULUM };
}

/* The boxes of a drawing with their frames, and all red lines. */
function boxes(svg) {
    const out = {};
    for (const [, id, body] of svg.matchAll(/<g role="button" tabindex="0" data-box="([^"]+)"[^>]*>([\s\S]*?)<\/g>/g)) {
        assert(!out[id], id + ' is drawn twice');
        const r = /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/.exec(body).slice(1).map(Number);
        out[id] = { x1: r[0], y1: r[1], x2: r[0] + r[2], y2: r[1] + r[3], body, labels: [...body.matchAll(/<text x="[\d.]+" y="([\d.]+)" font-size="([\d.]+)"[^>]*>([^<]*)</g)].map(t => ({ y: +t[1], size: +t[2], s: t[3] })), text: [...body.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(t => t[1]) };
    }
    return out;
}
/* The corners of a path made of M, H and V. */
function corners(d) {
    let x = 0, y = 0;
    return [...d.matchAll(/([MHV])\s*([\d.]+)(?:[ ,]([\d.]+))?/g)].map(([, c, a, b]) => { if (c === 'M') { x = +a; y = +b; } else if (c === 'H') x = +a; else y = +a; return [x, y]; });
}
const beside = ([x, y], b) => y > b.y1 && y < b.y2 && (near(x, b.x1) || near(x, b.x2));

function check(lab = LAB, html = read(FIRST), other = {}) {
    const page = open(lab, html), { FLOW, MAIN, RETURNS } = page.lab;
    const flow = Array.from(FLOW), lessonText = id => other[id] || plain(read(fileOf(id)));
    // 1. The entries.
    assert.equal(MAIN, BOXES, 'number of boxes');
    assert.deepEqual(flow.map(f => f.id), LIST.map(f => f.id), 'the entries of the map differ from the list');
    const texts = new Set();
    flow.forEach((f, i) => {
        const want = LIST[i];
        assert.equal(f.name, want.name, 'name of ' + f.id);
        for (const w of f.lines.join(' ').toLowerCase().split(' ')) assert(want.name.toLowerCase().includes(w), `"${w}" in the box ${f.id} is not in its name`);
        const n = words(f.text); assert(n >= 20 && n <= 60, `${f.id}: ${n} words in the panel`);
        assert(!texts.has(f.text), f.id + ' repeats the text of another panel'); texts.add(f.text);
        assert(!PROMISE.test(f.text + ' ' + (f.link ? f.link.text : '')), f.id + ' makes a promise');
        assert.equal(f.beside ? LIST.findIndex(w => w.id === f.beside) + 1 : undefined, want.beside, f.id + ' stands beside another box');
        const facts = FACTS.exec(page.lab.panel(f));
        assert.equal(!!facts, i < BOXES, f.id + ': only a numbered box has the lines on input, output and check');
        if (facts) {
            assert.deepEqual(facts.slice(1), want.facts, 'input, output and check of ' + f.id);
            for (const s of facts.slice(1)) assert(words(s) <= 9, `${f.id}: "${s}" is not a short line`);
            for (const [, k] of facts[1].matchAll(/box (\d+)/g)) assert(+k <= i, `box ${i + 1} gets its input from box ${k}, which comes later`);
            const by = /^box (\d+)$/.exec(facts[3]); if (by) assert(+by[1] > i + 1 && [5, 8, 16].includes(+by[1]), `box ${i + 1} is checked by box ${by[1]}`);
        }
        // 2. The links.
        assert.equal(f.link ? f.link.id : null, want.lesson, 'link of ' + f.id);
        if (!f.link) return;
        assert(fs.existsSync(path.join(ROOT, fileOf(f.link.id))), `${f.id} leads to lesson ${f.link.id}, which does not exist`);
        const [m, l] = f.link.id.split('-').map(Number), module = page.catalogue.modules.find(x => x.id === m);
        assert(module && module.lessons.some(x => x.id === l), `lesson ${f.link.id} is not in the catalogue`);
        assert(f.link.text.startsWith(`Lesson ${f.link.id} `), 'the link of ' + f.id + ' names another lesson');
        assert.equal(want.terms.length, 2, f.id + ' needs two terms');
        for (const t of want.terms) assert(new RegExp(t, 'i').test(lessonText(f.link.id)), `lesson ${f.link.id} does not mention "${t}", but the box ${f.id} leads there`);
        assert(page.lab.panel(f).includes(`href="#module-${m}/lesson-${l}"`), 'the panel of ' + f.id + ' has no link');
    });
    // 3. The drawing, with each entry open once.
    let drawings = 0;
    for (const id of [undefined, ...LIST.map(f => f.id)]) {
        const svg = page.lab.flow({ open: id }), drawn = boxes(svg);
        assert.deepEqual(Object.keys(drawn).sort(), LIST.map(f => f.id).sort(), 'the drawing does not hold every entry');
        assert.deepEqual(faults(svg), [], 'the map with ' + id + ' open');
        for (const key in drawn) assert.equal(/stroke-width="2\.4"/.test(drawn[key].body), key === id, key + ' is marked while ' + id + ' is open');
        LIST.slice(0, BOXES).forEach((f, i) => assert.equal(drawn[f.id].text[0], String(i + 1), 'number in the box ' + f.id));
        const scale = PHONE / +/viewBox="0 0 ([\d.]+) /.exec(svg)[1];
        for (const [, size, s] of svg.matchAll(/<text[^>]*font-size="([\d.]+)"[^>]*>([^<]*)</g)) assert(size * scale >= SMALLEST, `"${s}" is ${(size * scale).toFixed(1)} px high on a phone, and the page would enlarge it`);
        // A line of text needs about 1.08 times its size above the base line and 0.26 times below it.
        for (const key in drawn) for (const t of drawn[key].labels) assert(t.y - 1.08 * t.size >= drawn[key].y1 && t.y + 0.26 * t.size <= drawn[key].y2, `no room for "${t.s}" in the box ${key}`);
        drawings++;
    }
    // 4. The arrows. Forward from box to box, and three red ones back to the RTL.
    const svg = page.lab.flow(), drawn = boxes(svg), at = LIST.slice(0, BOXES).map(f => drawn[f.id]);
    const lines = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)].map(m => m.slice(1).map(Number));
    const paths = [...svg.matchAll(/<path d="([^"]+)"([^>]*)>/g)].map(m => [corners(m[1]), m[2], m[1]]).filter(p => !/Z/i.test(p[2]) && p[0].length > 2);
    const red = paths.filter(p => p[1].includes('#fb7185'));
    for (let i = 0; i < BOXES - 1; i++) {
        const a = at[i], b = at[i + 1], x = (a.x1 + a.x2) / 2;
        const down = lines.some(l => near(l[0], x) && near(l[1], a.y2) && near(l[2], (b.x1 + b.x2) / 2) && near(l[3], b.y1));
        const across = paths.some(p => !red.includes(p) && beside(p[0][0], a) && beside(p[0].at(-1), b));
        assert(down || across, `no arrow from box ${i + 1} to box ${i + 2}`);
    }
    const back = [['A', 'verify', 2], ['B', 'logic-check', 5], ['C', 'signoff', 13]];
    assert.equal(red.length, back.length, 'number of red arrows');
    back.forEach(([letter, from, count], i) => {
        const a = LIST.findIndex(f => f.id === from) + 1, r = RETURNS[i];
        assert.equal(a - 4 + 1, count);
        assert.deepEqual([r.letter, r.from, r.to, r.boxes], [letter, a, 4, count], 'arrow ' + letter);
        assert(red.some(p => beside(p[0][0], drawn[from]) && beside(p[0].at(-1), drawn.rtl)), `no red arrow from ${from} to the RTL`);
    });
    // 5. The buttons.
    const frame = page.host.children[0], [picture, side] = frame.children, [bar, say] = side.children, [prev, count, next] = bar.children;
    const press = el => (el._listeners.get('click') || []).forEach(f => f({ type: 'click', target: el, preventDefault() {} }));
    const choose = id => (picture._listeners.get('click') || []).forEach(f => f({ type: 'click', preventDefault() {}, target: { closest: () => ({ getAttribute: () => id }) } }));
    const shown = () => LIST.find(f => say.innerHTML.startsWith(`<strong>${f.name}</strong>`)).id;
    assert.equal(shown(), 'spec'); assert(prev.disabled && !next.disabled, 'buttons at the first box');
    for (let i = 1; i < BOXES; i++) { press(next); assert.equal(shown(), LIST[i].id, 'Next step after box ' + i); assert.equal(count.textContent, `Box ${i + 1} of ${BOXES}`); }
    assert(next.disabled && !prev.disabled, 'buttons at the last box');
    for (let i = BOXES - 2; i >= 0; i--) { press(prev); assert.equal(shown(), LIST[i].id, 'Back from box ' + (i + 2)); }
    LIST.forEach((f, i) => {
        choose(f.id); assert.equal(shown(), f.id, 'a click on ' + f.id);
        assert(new RegExp(`data-box="${f.id}"[^>]*>\\s*<rect[^>]*stroke-width="2\\.4"`).test(picture.innerHTML), f.id + ' is not marked after a click');
        if (i < BOXES) return;
        press(prev); assert.equal(shown(), LIST[f.beside - 1].id, 'Back from ' + f.id);
        choose(f.id); press(next); assert.equal(shown(), LIST[f.beside].id, 'Next step from ' + f.id);
    });
    // 6. The names.
    const card = html.indexOf('<div id="chip-words"></div>'), said = plain(/A\.panels\('chip-words', \[([\s\S]*?)\], \{/.exec(html)[1]).replace(/ ([.,])/g, '$1');
    assert(card > 0 && card < html.indexOf('id="chip-flow-map"'), 'the names come after the map');
    for (const w in NAMES) assert(NAMES[w].test(said), 'no sentence explains ' + w);
    for (const c of CHECKS) assert(c.test(flow.find(f => f.id === 'signoff').text), 'box 16 does not explain ' + c);
    return { drawings, links: flow.filter(f => f.link).length };
}

const { drawings, links } = check();

// Planted mistakes, each in a copy of the shared script or of the lesson.
let planted = 0;
const swap = (text, from, to) => { assert.equal(text.split(from).length, 2, 'planted mistake not placed: ' + from); return text.replace(from, () => to); };
const refuse = (from, to, why) => { assert.throws(() => check(swap(LAB, from, to)), why, 'not refused: ' + to); planted++; };
refuse("{ id: 'route', name: 'Signal routing'", "{ id: 'routes', name: 'Signal routing'", /entries of the map differ/);
refuse("name: 'Placement'", "name: 'Cell placement'", /name of place/);
refuse("link: lesson('32-8', 'Lesson 32-8 checks", "link: lesson('32-9', 'Lesson 32-9 checks", /link of timing/);
refuse('It fixes the size and shape of the chip, and it gives each block a place, its pins and its rows for the cells.', 'It will be explained in another part of the course, together with the rows and the pins of a block.', /plan makes a promise/);
refuse('tick5 is one block, and our drawing gives it 4 rows.', 'This lesson is in preparation.', /plan makes a promise/);
refuse("text: 'A large chip is cut into blocks that are small enough for one team and one run of the tools. A good cut crosses few nets. The whole of tick5 would be a tiny part of one block.'", "text: 'A large chip is cut into blocks.'", /words in the panel/);
refuse('ERC looks for open gate inputs', 'ERC comes last', /box 16 does not explain/);
refuse("lesson('34-5', 'Lesson 34-5 shows", "lesson('34-4', 'Lesson 34-4 shows", /link of flop/);
refuse("back(`M${l2 + BOX.w} ${mid(15)}", "back(`M${l2 + BOX.w} ${mid(14)}", /no red arrow from signoff/);
refuse("{ letter: 'C', from: 16, to: 4,", "{ letter: 'C', from: 16, to: 5,", /arrow C/);
refuse('boxes: r.from - r.to + 1', 'boxes: r.from - r.to', /arrow A/);
refuse('if (i === 7) continue;', 'if (i === 7 || i === 11) continue;', /no arrow from box 12/);
refuse('number(at.id) - 1 + d :', 'number(at.id) - 1 + 2 * d :', /Next step after box 1/);
refuse('number(at.beside) - 1 + (d > 0 ? 1 : 0)', 'number(at.beside) - 1', /Next step from drc/);
refuse("['Inside box 7', [['wires', 110], ['flop', 170]]]", "['Inside box 7', [['wires', 110]]]", /does not hold every entry/);
refuse("['wires', 110], ['flop', 170]", "['wires', 60], ['flop', 170]", /the map with/);
refuse('const SIZE = 12.7, ROW = 15;', 'const SIZE = 10.5, ROW = 11.5;', /the page would enlarge it/);
refuse('one: 27, two: 38, gap: 10', 'one: 27, two: 27, gap: 10', /no room for "System" in the box spec/);
refuse("'14 cells and 16 nets', 'box 8'", "'14 cells and 15 nets', 'box 8'", /input, output and check of synthesis/);
refuse("['the structure from box 2', 'a page of Verilog', 'box 5']", "['the structure from box 2', 'a page of Verilog', 'box 3']", /input, output and check of rtl/);
refuse('i) => `<b>${t}:</b> ${FACTS[f.id][i]}`', 'i) => `<b>${t}:</b> ${FACTS[f.id][2 - i]}`', /input, output and check of spec/);
refuse('text}${facts(f)}`', 'text}`', /only a numbered box has the lines/);
{   // A text that two panels share.
    const text = /id: 'lvs'[\s\S]*?text: ('[^']+')/.exec(LAB)[1], own = /id: 'erc'[\s\S]*?text: ('[^']+')/.exec(LAB)[1];
    refuse(own, text, /repeats the text/);
}
refuse("lesson('34-7', 'Lesson 34-7 shows the layout", "lesson('29-7', 'Lesson 29-7 shows the layout", /link of layout/);
refuse("lesson('34-8', 'Lesson 34-8 shows how cells", "lesson('34-8', 'Lesson 34-7 shows how cells", /the link of place names another lesson/);
assert.throws(() => check(LAB, read(FIRST), { '32-10': 'A lesson about something else.' }), /does not mention "scan"/); planted++;
assert.throws(() => check(LAB, read(FIRST), { '34-7': 'polysilicon, metal 1, a mask and the LVS check of a netlist' }), /does not mention "wafer"/); planted++;
assert.throws(() => check(LAB, swap(read(FIRST), 'A pin is a point where a wire joins a cell, and a net', 'Pins join wires and cells, and a net')), /no sentence explains pin/); planted++;
assert.throws(() => check(LAB, swap(swap(read(FIRST), '<div id="chip-words"></div>', ''), '<div id="chip-six-forms"></div>', '<div id="chip-words"></div><div id="chip-six-forms"></div>')), /the names come after the map/); planted++;

console.log(`PASS - the map of the chip design flow: ${LIST.length} entries, ${links} links to lessons that use the terms on record, ${drawings} drawings, 21 arrows, both buttons. ${planted} planted mistakes refused.`);

/* Runs on the page. Every label of a box stays inside it, a label outside the boxes touches none of them, and no two labels meet. */
const measure = () => {
    const svg = document.querySelector('#chip-flow-map svg'), out = [], at = e => e.getBoundingClientRect(), all = [...svg.querySelectorAll('text')], frame = at(svg);
    const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
    svg.querySelectorAll('[data-box]').forEach(g => {
        const b = at(g.querySelector('rect'));
        all.forEach(t => {
            const r = at(t);
            if (t.parentNode === g) { if (r.left < b.left + 1 || r.right > b.right - 1 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5) out.push(`"${t.textContent}" leaves the box ${g.dataset.box}`); }
            else if (!t.closest('[data-box]') && meet(r, b)) out.push(`"${t.textContent}" lies on the box ${g.dataset.box}`);
        });
    });
    all.forEach((t, i) => { const r = at(t); if (r.left < frame.left - 1 || r.right > frame.right + 1) out.push(`"${t.textContent}" leaves the map`); all.slice(i + 1).forEach(u => { if (meet(r, at(u))) out.push(`"${t.textContent}" lies on "${u.textContent}"`); }); });
    if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
    return { out, labels: all.length };
};
async function browser() {
    const { chromium } = require('playwright'), http = require('http');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
    try {
        const visit = async (width, lab) => {
            const page = await app.newPage({ viewport: { width, height: 844 } });
            if (lab) await page.route('**/assets/chip-lab.js*', r => r.fulfill({ contentType: 'text/javascript', body: lab }));
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-34/lesson-1`);
            await page.waitForSelector('#chip-flow-map svg'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
            return page;
        };
        let seen = 0;
        for (const width of [360, 390, 1043, 1280]) {
            const page = await visit(width), next = page.locator('#chip-flow-map .ga-step-next');
            for (let i = 1; i <= BOXES; i++) {
                const { out, labels } = await page.evaluate(measure); seen += labels;
                assert(labels > 50, 'the labels of the map were not found'); assert.deepEqual(out, [], `the map at ${width} px, box ${i}`);
                if (i < BOXES) { await next.click(); await page.waitForTimeout(60); }
            }
            assert(await next.isDisabled(), `Next step at ${width} px does not end at box ${BOXES}`);
            await page.close();
        }
        // Small letters in low boxes: the drawing looks right until the page enlarges them.
        const page = await visit(390, swap(swap(LAB, 'const SIZE = 12.7, ROW = 15;', 'const SIZE = 10.5, ROW = 11.5;'), 'one: 27, two: 38, gap: 10', 'one: 27, two: 27, gap: 10')), { out } = await page.evaluate(measure);
        assert(out.some(s => /"specification" leaves the box spec/.test(s)), 'not refused: small letters in low boxes');
        console.log(`Browser: ${seen} labels of the map measured at 360, 390, 1043 and 1280 px with each of the ${BOXES} boxes open, 1 planted mistake refused`);
    } finally { await app.close(); server.close(); }
}
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + (e.stack || e)); process.exit(1); });
