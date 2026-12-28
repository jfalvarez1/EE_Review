#!/usr/bin/env node
/**
 * check-operable - a lesson that a reader can only read.
 *
 * Rule 1: every lesson has a figure that answers a control. The reader moves a
 * slider or presses a button, and a drawing changes.
 * Rule 2: between two figures a lesson has at most 1,000 words.
 *
 * Older lessons that break a rule stand in tools/fixtures/operable.json. Its
 * lists can only get shorter. Take a lesson out when it passes and lower the
 * number in LISTED below. A new lesson never goes in. The exempt lessons need no
 * figure to operate, and each stands under its reason.
 *
 * node tools/check-operable.js                    rule 1 in a simulated page, about 12 seconds
 * node tools/check-operable.js --browser          opens every lesson, about 11 minutes
 * node tools/check-operable.js --browser 5-25 10-16   opens these lessons only
 *
 * The simulated page runs the scripts of a lesson, but it has no layout. It moves the
 * controls and compares what the scripts draw. Some figures it cannot judge, such as
 * a picture with parts to tap. The list "unseen" names those older lessons, and only
 * the browser part says whether they pass. A live circuit is not locked there, because
 * the questions are missing. The browser is right when the two differ.
 *
 * How the browser part looks at a lesson:
 *   - Controls are sliders, menus, check boxes, number and text fields, buttons and
 *     parts of a drawing that take the focus. Those of quizzes, exercises, design
 *     tasks, fault exercises and checklists do not count, and neither does the
 *     heading of a disclosure.
 *   - Where a question locks a control, it answers the questions first. A circuit
 *     that stays locked does not count.
 *   - It moves one control after the other and compares each svg and canvas that is
 *     at least 120 pixels wide. Letters are left out, so a new number in a drawing
 *     is no answer. A drawing that moves by itself is left out too.
 *   - Words are those of the open page. Quizzes, tables, formulas and closed
 *     disclosures do not count. Neither do the paragraphs and lists under a heading
 *     "Sources" or "Further study". An svg, canvas or picture of at least 150 by 70
 *     pixels ends a run of words.
 *
 * It cannot tell whether a figure is worth its place, or whether its answer is right.
 */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..'), record = require('./fixtures/operable.json');
process.chdir(ROOT);   // the simulated page loads the libraries from here

const LISTED = { still: 48, unseen: 54, walls: 31, exempt: 13 }, WORDS = 1000;
const REASONS = ['interview page', 'problem set', 'selection guide', 'placement quiz'];
const QUIZ = '.checkpoint, .exercise, .exercise-slot, .design-brief, .fault-find, .sim-check, .checklist, #sim-labs-container, [id^="exercise"], .ga-part-quiz';

const lessons = fs.readdirSync(path.join(ROOT, 'lessons')).filter(d => /^module-\d+$/.test(d)).flatMap(d => fs.readdirSync(path.join(ROOT, 'lessons', d))
    .map(f => /^lesson-(\d+)\.html$/.exec(f)).filter(Boolean).map(m => Number(d.slice(7)) + '-' + Number(m[1])));
const exempt = Object.values(record.exempt).flat();

function checkRecord() {
    assert.match(record.date, /^\d{4}-\d\d-\d\d$/); assert.deepEqual(Object.keys(record.exempt).sort(), [...REASONS].sort(), 'A lesson is exempt for one of these reasons only');
    for (const [name, list] of [['still', record.still], ['unseen', record.unseen], ['walls', record.walls], ['exempt', exempt]]) {
        assert.equal(list.length, LISTED[name], `The list "${name}" has ${list.length} lessons and LISTED says ${LISTED[name]}. It can only get shorter. Lower the number when a lesson leaves the list`);
        assert.equal(new Set(list).size, list.length, `A lesson stands twice in "${name}"`);
        for (const id of list) assert(lessons.includes(id), `${id} in "${name}" is no lesson`);
    }
    const once = [...record.still, ...record.unseen, ...exempt]; for (const id of once) assert.equal(once.filter(x => x === id).length, 1, id + ' stands in two of the lists "still", "unseen" and "exempt"');
    console.log(`PASS - on record since ${record.date}: ${record.still.length} lessons without a figure to operate, ${exempt.length} that need none, ${record.walls.length} with more than ${WORDS} words between two figures.`);
}

// ---------- Without a browser ----------
const PRACTICE = ['DesignBriefWidget', 'SimCheckWidget', 'FaultFindWidget', 'ExerciseWidget', 'ChecklistWidget', 'CircuitExerciseWidget'];
const NUMBERS_ONLY = ['5-25', 'a slider that changes only numbers', h => h.replace('        drawCurve(ic, betaPeak, icbo);\n', '        if (!window.drawnOnce) { window.drawnOnce = true; drawCurve(ic, betaPeak, icbo); }\n')];
const QUIZ_ONLY = ['5-25', 'no control but the buttons of a quiz', h => h.replace(/<section class="response-lab"[\s\S]*?<\/section>/, '<canvas id="lc-beta-curve" width="980" height="340"></canvas>')];
const NO_CIRCUIT = ['33-1', 'a live circuit that nobody mounts', h => h.replace('LiveCircuit.mount(', '(() => {})(')];

/* The markup without scripts, comments and the boxes of quizzes and exercises. */
function openMarkup(html) {
    let s = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<!--[\s\S]*?-->/gi, '');
    for (let m; (m = /<div\b[^>]*(?:class="[^"]*\b(?:checkpoint|exercise|exercise-slot|design-brief|fault-find|sim-check|checklist)\b|id="(?:exercise|sim-labs-container))[^>]*>/.exec(s));) {
        let depth = 0, end = s.length;
        for (const t of s.slice(m.index).matchAll(/<(\/?)div\b[^>]*>/g)) { depth += t[1] ? -1 : 1; if (!depth) { end = m.index + t.index + t[0].length; break; } }
        s = s.slice(0, m.index) + s.slice(end);
    }
    return s;
}

/* The name of the first control that changes a drawing, or null. */
function seen(id, change) {
    const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), [m, l] = id.split('-').map(n => n.padStart(2, '0'));
    const source = fs.readFileSync(`lessons/module-${m}/lesson-${l}.html`, 'utf8').replace(/\r\n/g, '\n'), html = change ? change(source) : source; assert(!change || html !== source, 'The planted mistake changed nothing');
    const { context, document, runQueuedTasks } = createLessonContext(html), made = [], create = document.createElement.bind(document);
    let practice = 0;      // above 0 while a quiz or an exercise builds itself
    document.createElement = tag => { const e = create(tag); if (!practice) made.push(e); return e; };
    for (const own of PRACTICE.map(n => context[n].prototype)) for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(own))) if (k !== 'constructor' && typeof d.value === 'function')
        own[k] = function (...args) { practice++; try { return d.value.apply(this, args); } finally { practice--; } };
    document.getElementById('exercise-container').parentElement = document.body;
    applyControlDefaults(html, document);
    for (const script of extractScripts(html)) new vm.Script(script, { filename: id }).runInContext(context);
    runQueuedTasks();

    // What is drawn, without its letters.
    const bare = s => s.replace(/<(text|title|desc)\b[\s\S]*?<\/\1>/g, '').replace(/ (?:aria-[\w-]+|tabindex)="[^"]*"/g, '');
    const shape = e => /^(text|title|desc)$/i.test(e.tagName) ? '' : e.tagName + [...(e.attributes || [])].filter(([k]) => !/^(aria-|tabindex)/.test(k)).join() + '(' + (e.children || []).map(shape).join('') + ')';
    const onCanvas = new Map();      // what each canvas shows since it was last drawn
    const look = () => [...new Set([...document._byId.values(), ...made])].map(e => {
        if (e.tagName === 'CANVAS') { const ops = e._ctx ? e._ctx.operations.splice(0).filter(o => !/^(fill|stroke)Text/.test(o)) : []; if (ops.length) onCanvas.set(e, ops.join()); return onCanvas.get(e) || ''; }
        return (/<svg/.test(e.innerHTML) ? bare(String(e.innerHTML)) : '') + (e.children || []).filter(c => /^svg$/i.test(c.tagName)).map(shape).join('');
    }).join('\n');

    const quiz = new Set(), inside = e => { quiz.add(e); (e.children || []).forEach(inside); }; made.filter(e => /\bga-part-quiz\b/.test(e.className)).forEach(inside);
    const markup = openMarkup(html), of = (tag, name) => (new RegExp('\\b' + name + '="([^"]*)"').exec(tag) || [])[1];
    const controls = [
        ...[...markup.matchAll(/<(input|select|button)\b[^>]*>/gi)].map(t => ({ kind: t[1].toLowerCase(), type: of(t[0], 'type'), step: of(t[0], 'step'), name: of(t[0], 'id'), code: of(t[0], 'onclick') || of(t[0], 'oninput') || of(t[0], 'onchange') })).filter(c => c.name || c.code).map(c => ({ ...c, e: c.name && document.getElementById(c.name) })),
        ...made.filter(e => /^(input|select|button)$/i.test(e.tagName) && !quiz.has(e)).map(e => ({ kind: e.tagName.toLowerCase(), type: e.type || e.getAttribute('type'), step: e.getAttribute('step'), name: e.id || e.textContent || e.className, e }))
    ];
    const fire = c => {
        try {
            if (c.code) new vm.Script(c.code).runInContext(context);
            if (c.e) for (const type of c.kind === 'button' ? ['click'] : ['input', 'change']) {
                const event = { type, target: c.e, currentTarget: c.e, preventDefault() {}, stopPropagation() {} };
                for (const f of [...(c.e._listeners.get(type) || []), c.e['on' + type]]) if (typeof f === 'function') f.call(c.e, event);
            }
            runQueuedTasks();
        } catch (e) { missing.push(`${id} ${c.name || c.code}: ${e.message}`); }
    };
    for (const c of controls) {
        const get = k => Number(c.e.getAttribute(k) ?? c.e[k]);
        // The same value twice shows what a redraw looks like. A button has no value, so it is pressed once.
        if (c.kind !== 'button') { fire(c); look(); fire(c); } const before = look();
        if (c.e && c.type === 'range') {
            const lo = get('min') || 0, hi = get('max') || 100, step = Number(c.step) || 1, near = lo + 0.3 * (hi - lo), v = Math.abs(near - c.e.value) < (hi - lo) / 10 ? lo + 0.8 * (hi - lo) : near;
            c.e.value = String(+(lo + Math.round((v - lo) / step) * step).toFixed(9));
        } else if (c.e && c.kind === 'select') {
            const list = new RegExp('<select\\b[^>]*\\bid="' + c.name + '"[\\s\\S]*?</select>').exec(markup), values = list ? [...list[0].matchAll(/<option\b[^>]*\bvalue="([^"]*)"/g)].map(o => o[1]) : (c.e.children || []).map(o => o.value);
            const other = values.find(v => v !== c.e.value); if (other === undefined) continue; c.e.value = other;
        } else if (c.e && /^(checkbox|radio)$/.test(c.type)) c.e.checked = !c.e.checked;
        else if (c.e && c.kind === 'input') c.e.value = String((parseFloat(c.e.value) || 1) * 1.5);
        fire(c); const after = look();
        if (after.trim() && after !== before) return String(c.name || c.code).trim().slice(0, 50);
    }
    return null;
}
/* The simulated page has no scrollIntoView and other parts of a browser. Such a control answers nothing, and the message names it. */
const missing = [];

function withoutBrowser() {
    for (const [id, what, change] of [NUMBERS_ONLY, QUIZ_ONLY, NO_CIRCUIT]) { assert(seen(id), id + ' has to pass as it is'); const answer = seen(id, change); assert.equal(answer, null, `Not seen in ${id}: ${what}. ${answer} counted as an answer`); }
    const wrong = []; let found = 0;
    for (const id of lessons) {
        if (exempt.includes(id)) continue;
        const answer = seen(id), listed = record.unseen.includes(id); if (answer) found++;
        if (record.still.includes(id)) { if (answer) wrong.push(`${id} has a figure to operate now (${answer}). Take it off the list "still"`); continue; }
        if (answer && listed) wrong.push(`${id} has a figure to operate now (${answer}). Take it off the list "unseen"`);
        if (!answer && !listed) wrong.push(`${id}: no figure answers a control. Give the lesson a slider or a button that changes a drawing${missing.filter(s => s.startsWith(id + ' ')).slice(0, 2).map(s => '. Not simulated: ' + s.slice(0, 120)).join('')}`);
    }
    if (process.env.OPERABLE_OUT && !process.argv.includes('--browser')) fs.writeFileSync(process.env.OPERABLE_OUT, wrong.join('\n'));
    assert(!wrong.length, wrong.length + ' lessons\n  ' + wrong.join('\n  '));
    console.log(`PASS - in a simulated page: ${found} lessons have a figure that answers a control. ${record.unseen.length} older ones only a browser can judge. 3 planted mistakes seen.`);
}

// ---------- In the page ----------
const wordsBetweenFigures = ([root, quiz]) => {
    const skip = quiz + ', .sources, script, style, mjx-container, button, select, table, nav';
    const figure = e => /^(svg|canvas|img)$/i.test(e.tagName) && !e.closest('mjx-container, button') && (b => b.width >= 150 && b.height >= 70)(e.getBoundingClientRect());
    let run = 0, longest = 0;
    const count = text => { run += (text.replace(/\\\(.*?\\\)|\\\[.*?\\\]/gs, ' ').match(/\S+/g) || []).length; longest = Math.max(longest, run); };
    (function walk(node) {
        let list = false;   // the paragraphs and lists below the heading of a source list
        for (const c of node.childNodes) {
            if (c.nodeType === 3) { if (c.parentElement.offsetParent) count(c.textContent); continue; }
            if (c.nodeType !== 1) continue;
            if (/^H[1-6]$/.test(c.tagName)) list = /^(sources|further study|sources and further study)$/i.test(c.textContent.trim());
            if (list && /^(P|UL|OL)$/.test(c.tagName) && !c.querySelector('svg, canvas, img')) continue;
            if (figure(c)) { run = 0; continue; }
            if (c.matches(skip) || /^(svg|canvas)$/i.test(c.tagName)) continue;
            if (c.tagName === 'DETAILS' && !c.open) { count(c.querySelector('summary')?.textContent || ''); continue; }
            walk(c);
        }
    })(document.querySelector(root));
    return longest;
};

const operate = async ([root, quiz]) => {
    const host = document.querySelector(root), wait = ms => new Promise(r => setTimeout(r, ms)), frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const shape = n => { if (n.tagName === 'CANVAS') return n.toDataURL(); const c = n.cloneNode(true); for (const e of c.querySelectorAll('text, title, desc')) e.remove(); for (const e of [c, ...c.querySelectorAll('*')]) for (const a of [...e.attributes]) if (/^(aria-|tabindex)/.test(a.name)) e.removeAttribute(a.name); return c.outerHTML; };
    const look = () => [...host.querySelectorAll('svg, canvas')].filter(n => !n.closest('mjx-container, button') && n.getBoundingClientRect().width >= 120).map(shape);
    const fire = c => { for (const t of ['input', 'change']) c.dispatchEvent(new Event(t, { bubbles: true })); };
    // A live circuit waits for the first question below it. Any answer unlocks it.
    if (host.querySelector('[aria-disabled="true"]')) { for (const q of host.querySelectorAll('.checkpoint:not(.cp-done)')) q.querySelector('[data-k]')?.click(); await wait(100); }
    const rank = c => c.type === 'range' ? 0 : c.tagName === 'SELECT' ? 1 : c.tagName === 'BUTTON' && !/reset/i.test(c.textContent) ? 2 : /checkbox|radio/.test(c.type) ? 3 : 4;
    const controls = [...host.querySelectorAll('input[type=range], input[type=checkbox], input[type=radio], input[type=number], input[type=text], select, button, [role=button], svg [tabindex="0"]')]
        .filter(c => !c.closest(quiz) && !c.closest('summary') && c.getClientRects().length && !c.disabled && c.getAttribute('aria-disabled') !== 'true').sort((a, b) => rank(a) - rank(b));
    let before = look(); await wait(260); const own = new Set(look().map((s, i) => s === before[i] ? -1 : i));
    for (const c of controls) {
        if (!c.isConnected || c.disabled) continue;
        c.scrollIntoView({ block: 'center' }); await frames(); before = look();
        if (c.type === 'range') {
            const lo = Number(c.min || 0), hi = Number(c.max || 100), step = Number(c.step) || 1, near = lo + 0.3 * (hi - lo), v = Math.abs(near - c.value) < (hi - lo) / 10 ? lo + 0.8 * (hi - lo) : near;
            c.value = String(lo + Math.round((v - lo) / step) * step); fire(c);
        } else if (c.tagName === 'SELECT') { c.selectedIndex = (c.selectedIndex + 1) % c.options.length; fire(c); }
        else if (/^(number|text)$/.test(c.type)) { c.value = String((parseFloat(c.value) || 1) * 1.5); fire(c); }
        else c.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await frames(); await wait(170);
        const after = look(); if (after.length !== before.length || after.some((s, i) => s !== before[i] && !own.has(i))) return { controls: controls.length, answer: (c.getAttribute('aria-label') || c.id || c.textContent || c.className).toString().trim().slice(0, 50) };
    }
    return { controls: controls.length, answer: null };
};

// ---------- A real browser ----------
async function browser(only) {
    for (const id of only) assert(lessons.includes(id), id + ' is no lesson');
    const { chromium } = require('playwright'), app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }), wrong = [], found = { still: [], walls: [] };
    let changed = null;   // a planted mistake: { lesson, change }
    try {
        let page;
        const fresh = async () => {
            if (page) await page.close();
            page = await app.newPage({ serviceWorkers: 'block', viewport: { width: 1280, height: 1400 } });
            // Letters on a canvas are not drawn, so a new number changes nothing.
            await page.addInitScript(() => { const C = CanvasRenderingContext2D.prototype; C.fillText = C.strokeText = () => {}; });
            await page.route('**/*', r => {
                const url = new URL(r.request().url()), file = path.resolve(ROOT, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
                if (url.origin !== 'http://localhost' || !file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return r.abort();
                const plant = changed && file.endsWith(path.join('module-' + changed.lesson[0].padStart(2, '0'), 'lesson-' + changed.lesson[1].padStart(2, '0') + '.html'));
                if (!plant) return r.fulfill({ path: file });
                const html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), body = changed.change(html); assert.notEqual(body, html, 'The planted mistake changed nothing');
                return r.fulfill({ body, contentType: 'text/html; charset=utf-8' });
            });
        };
        const measure = async (id, bare) => {
            const [m, l] = id.split('-'), root = `.lesson-content[data-module="${m}"][data-lesson="${l}"]`;
            await page.goto('http://localhost/index.html#module-' + m + '/lesson-' + l, { waitUntil: 'domcontentloaded' });
            await page.waitForSelector(root + ' h2', { state: 'attached', timeout: 20000 });
            await page.evaluate(async sel => {   // some figures are drawn when they come into view
                let pane = document.querySelector(sel); while (pane && !(/auto|scroll/.test(getComputedStyle(pane).overflowY) && pane.scrollHeight > pane.clientHeight + 5)) pane = pane.parentElement;
                pane ||= document.scrollingElement; for (let y = 0; y < pane.scrollHeight; y += 1200) { pane.scrollTop = y; await new Promise(r => setTimeout(r, 40)); } pane.scrollTop = 0; await new Promise(r => setTimeout(r, 200));
            }, root);
            if (bare) await page.evaluate(sel => document.querySelectorAll(sel + ' svg, ' + sel + ' canvas, ' + sel + ' img').forEach(n => n.remove()), root);
            const words = await page.evaluate(wordsBetweenFigures, [root, QUIZ]);
            await page.evaluate(sel => document.querySelectorAll(sel + ' details').forEach(d => { d.open = true; }), root);
            return { words, ...await page.evaluate(operate, [root, QUIZ]) };
        };

        // Planted mistakes first. Each one has to be seen, and the same lesson passes without it.
        await fresh();
        const whole = await measure('5-25'); assert(whole.answer && whole.words <= WORDS, 'Lesson 5-25 has to pass as it is: ' + JSON.stringify(whole));
        assert((await measure('33-1')).answer, 'Lesson 33-1 has to pass: its circuit answers after the question');
        const LOCKED = ['33-1', 'a live circuit that stays locked', h => h.replace(/<li data-k=/g, '<li data-was=')];
        for (const [id, what, change] of [NUMBERS_ONLY, QUIZ_ONLY, LOCKED]) {
            changed = { lesson: id.split('-'), change }; await fresh(); const r = await measure(id); assert.equal(r.answer, null, `Not seen in ${id}: ${what}. ${r.answer} counted as an answer`);
        }
        // A long paragraph counts under a heading of the lesson, and not under the heading of its source list.
        const long = heading => ({ lesson: ['5', '25'], change: h => h.replace('<h3>Further study</h3>', `<h3>${heading}</h3>\n<p>${'word '.repeat(WORDS)}</p>`) });
        changed = long('One more thing'); await fresh(); assert((await measure('5-25')).words > WORDS, 'Not seen in 5-25: a long text without a figure');
        changed = long('Further study'); await fresh(); assert((await measure('5-25')).words <= WORDS, 'The source list of 5-25 was counted');
        changed = null; await fresh(); assert((await measure('5-25', true)).words > WORDS, 'Not seen in 5-25: all figures taken out');

        await fresh();   // the same address again would keep the page without its figures
        const all = only.length ? only : lessons;
        for (const [n, id] of all.entries()) {
            if (n && n % 40 === 0) { await fresh(); console.log(`${n} of ${all.length}`); }
            let r; try { r = await measure(id); } catch (e) { await fresh(); r = await measure(id); }
            if (!r.answer && !exempt.includes(id)) { found.still.push(id); if (!record.still.includes(id)) wrong.push(`${id}: no figure answers a control (${r.controls} controls outside the quizzes)`); }
            if (r.answer && [...record.still, ...exempt].includes(id)) wrong.push(`${id} has a figure to operate now (${r.answer}). Take it off the record`);
            if (r.words > WORDS) { found.walls.push(id); if (!record.walls.includes(id)) wrong.push(`${id}: ${r.words} words between two figures, at most ${WORDS}`); }
            else if (record.walls.includes(id)) wrong.push(`${id} has at most ${r.words} words between two figures now. Take it off the list "walls"`);
        }
        if (process.env.OPERABLE_OUT) fs.writeFileSync(process.env.OPERABLE_OUT, JSON.stringify(found, null, 1));
        if (wrong.length) throw Error(wrong.length + ' differences from the record\n  ' + wrong.join('\n  '));
        console.log(`PASS - in a browser: ${all.length} lessons, ${found.still.length} without a figure to operate and ${found.walls.length} with too many words between two figures, all on record. 5 planted mistakes seen.`);
    } finally { await app.close(); }
}

checkRecord();
withoutBrowser();
if (process.argv.includes('--browser')) browser(process.argv.slice(2).filter(a => /^\d+-\d+$/.test(a))).catch(e => { console.error('FAIL - ' + e.message); process.exitCode = 1; });
