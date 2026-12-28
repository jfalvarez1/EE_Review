#!/usr/bin/env node
/**
 * TAPS IN A LESSON
 *
 * Two mistakes that were on the site. The round arrow to the next lesson lay on an answer, so a tap on the answer opened
 * the next lesson. And the reason of a choice question, the text of a fold or the verdict of an exercise opened below the screen, so the tap seemed to do nothing.
 *
 *   node tools/test-lesson-taps.js             the code of the arrow and of the scrolling, on a page made of boxes
 *   node tools/test-lesson-taps.js --browser   the real pages, on a phone of 390 by 664 pixels and at 1280 by 900 with a mouse
 *   node tools/test-lesson-taps.js --browser 27-42,35-9   the same for other lessons
 *
 * The browser part also plants mistakes. It loads some pages with one line of the course taken out and has to notice each of them.
 */
'use strict';

const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.join(__dirname, '..'), read = file => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
// Questions, folds, fault exercises, calculators, a prediction chart, four drawings in which the reader taps or drags something, and an animation that never stops (2-5).
const LESSONS = '35-8 35-9 5-6 11-12 20-17 27-3 33-3 10-12 10-3 34-1 34-7 2-5'.split(' ');
// Exercises, design tasks, fault exercises and tables for a simulation. The first two of each kind in a lesson are operated.
const WIDGETS = '5-6 5-7 13-1 33-9 35-9'.split(' ');

/* ---------- Without a browser ---------- */

/** A page made of boxes, 390 by 664 pixels. The round arrow stands at 314 to 366 across and 588 to 640 down. The router of the course runs on this page. */
function boxPage(source) {
    let frames = [], timers = [], looks = 0, panels = null;
    const listeners = [], classes = new Set(), boxes = [], rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
    const arrow = rect(314, 588, 52, 52), parts = list => list.split(/, (?![^(]*\))/);
    const fab = { hidden: false, style: {}, contains: e => e === fab, getBoundingClientRect: () => arrow, querySelector: () => ({}), setAttribute() {}, classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) } };
    const content = { contains: e => e === content || boxes.includes(e), querySelectorAll: list => boxes.filter(e => parts(list).includes(e.kind)) };
    const watcher = name => class { constructor(f) { this.row = [name, f]; if (name === 'panels') panels = f; } observe() { listeners.push(this.row); } disconnect() { listeners.splice(0, listeners.length, ...listeners.filter(l => l !== this.row)); } };
    const listen = (type, f, options) => { const row = [type, f]; listeners.push(row); options.signal.addEventListener('abort', () => listeners.splice(listeners.indexOf(row), 1)); };
    const world = {
        window: { addEventListener: listen }, console, AbortController, IntersectionObserver: watcher('panels'), ResizeObserver: watcher('size'), MutationObserver: watcher('change'),
        requestAnimationFrame: f => frames.push(f), setTimeout: (f, ms) => timers.push([f, ms]), clearTimeout: id => { if (id) timers[id - 1] = null; }, getComputedStyle: e => ({ cursor: e.cursor || 'auto' }), innerHeight: 664, matchMedia: () => ({ matches: false }),
        document: {
            addEventListener: listen, getElementById: id => id === 'next-lesson-fab' ? fab : null,
            elementsFromPoint: (x, y) => { looks++; return [...(classes.has('is-away') ? [] : [fab]), ...boxes.filter(e => !e.closed && x > e.box.left && x < e.box.right && y > e.box.top && y < e.box.bottom), content]; }
        }
    };
    vm.runInNewContext(source, world);
    const router = world.window.Router, run = which => { const now = timers.map((t, i) => t && which(t[1]) ? i : -1).filter(i => i >= 0).map(i => { const [f] = timers[i]; timers[i] = null; return f; }); now.forEach(f => f()); };
    return {
        router, away: () => classes.has('is-away'), frames: () => frames.length, looks: () => looks, listeners: () => listeners.length, open: () => router.clearLessonFigures(content),
        put(kind, place, more = {}) { const e = { kind, box: rect(...place), matches: list => parts(list).includes(kind), contains: o => o === e, getBoundingClientRect: () => e.box, ...more }; boxes.push(e); return e; },
        fire(type) { listeners.filter(l => l[0] === type).forEach(l => l[1]([])); }, panel: (on, target) => panels([{ isIntersecting: on, target }]),
        frame() { const now = frames; frames = []; looks = 0; now.forEach(f => f()); }, // Two kinds of time: 100 ms between two looks after changes, and a longer wait before the arrow comes back.
        pause() { run(ms => ms === 100); }, rest() { run(ms => { assert(ms === 100 || ms > 100 && ms <= 500, 'the arrow waits for ' + ms + ' ms'); return ms !== 100; }); }
    };
}

function checkCode(source) {
    const HERE = [20, 600, 350, 40], opened = (kind, place, more) => { const p = boxPage(source), e = kind && p.put(kind, place, more); p.open(); p.frame(); return [p, e]; };
    // Everything that reacts to a tap moves the arrow away. A small one at the edge of the arrow does it too.
    for (const kind of ['a[href]', 'button', 'input', 'select', 'textarea', 'summary', 'label', '[role="button"]', '[tabindex]:not([tabindex="-1"], mjx-container)'])
        for (const place of [HERE, [360, 610, 13, 13], [20, 636, 350, 6], [300, 582, 10, 10]]) assert(opened(kind, place)[0].away(), kind + ' at ' + place + ' lies under the arrow');
    for (const cursor of ['pointer', 'grab', 'ew-resize', 'crosshair']) for (const kind of ['svg', 'canvas']) assert(opened(kind, HERE, { cursor })[0].away(), kind + ' with the pointer ' + cursor + ' lies under the arrow');
    // Everything else leaves it where it is.
    for (const [kind, place, more] of [['button', [20, 500, 350, 60]], ['button', [20, 600, 270, 40]], ['p', HERE], ['svg', HERE], ['canvas', HERE], ['button', HERE, { closed: true }]]) assert(!opened(kind, place, more)[0].away(), 'the arrow makes room for nothing: ' + kind + ' at ' + place);
    // It looks again after each kind of change, once in each frame, and it comes back a moment after its place is free.
    for (const type of ['scroll', 'resize', 'size', 'change']) {
        const [p, e] = opened('button', [20, 100, 350, 40]); assert(!p.away()); e.box = { left: 20, top: 600, right: 370, bottom: 640, width: 350, height: 40 };
        p.fire(type); p.fire(type); p.fire('scroll'); assert.equal(p.frames(), 1, 'more than one look in a frame after ' + type); p.frame(); assert(p.away(), 'the arrow does not notice: ' + type); assert(p.looks() < 40, p.looks() + ' places in one look');
        e.box = { left: 20, top: 100, right: 370, bottom: 140, width: 350, height: 40 }; p.fire(type); p.pause(); p.frame(); assert(p.away(), 'the arrow blinks'); p.rest(); assert(!p.away(), 'the arrow does not come back');
        // While it waits, the next button arrives.
        e.box = { left: 20, top: 600, right: 370, bottom: 640, width: 350, height: 40 }; p.fire(type); p.pause(); p.frame(); e.box = { left: 20, top: 100, right: 370, bottom: 140, width: 350, height: 40 }; p.fire(type); p.pause(); p.frame(); e.box = { left: 20, top: 600, right: 370, bottom: 640, width: 350, height: 40 }; p.rest(); assert(p.away(), 'the arrow comes back on a button');
    }
    // A running animation changes something in every frame. On a slow phone, a look in each frame would cost too much. So there is one look at once and one after a pause, and the last change is not lost.
    {
        const [p, e] = opened('button', [20, 100, 350, 40]); let looks = 0; for (let i = 0; i < 6; i++) { p.fire('change'); looks += p.frames(); p.frame(); } assert.equal(looks, 1, looks + ' looks in 6 frames of an animation');
        e.box = { left: 20, top: 600, right: 370, bottom: 640, width: 350, height: 40 }; p.fire('change'); p.frame(); p.pause(); assert.equal(p.frames(), 1, 'the last change of an animation is lost'); p.frame(); assert(p.away()); p.fire('scroll'); assert.equal(p.frames(), 1, 'the page does not look while it scrolls');
        p.pause(); p.frame(); p.pause(); p.frame(); p.pause(); assert.equal(p.frames(), 0, 'the page looks again and again without a change');
    }
    // A figure with data-clear-navigation stays free as a whole, also where nothing can be tapped.
    { const p = boxPage(source), figure = p.put('[data-clear-navigation]', [20, 100, 350, 200], { matches: () => false }); p.open(); p.frame(); assert(!p.away()); p.panel(true, figure); p.frame(); assert(p.away(), 'data-clear-navigation has no effect'); p.panel(false, figure); p.frame(); p.rest(); assert(!p.away()); }
    // The page watches the box around a chart. This box can also hold a table, and the arrow comes back when only the table is left on the screen.
    {
        const p = boxPage(source), box = { querySelectorAll: list => list === '.ga-scope' ? [chart] : [] }, chart = p.put('[data-clear-navigation]', [20, 100, 350, 200], { matches: s => s === '.ga-scope', parentElement: { closest: () => box } });
        p.open(); p.panel(true, box); p.frame(); assert(p.away(), 'a chart does not move the arrow away'); chart.box = { left: 20, top: -210, right: 370, bottom: -10, width: 350, height: 200 };
        p.fire('scroll'); p.frame(); p.rest(); assert(!p.away(), 'the arrow waits for the table below a chart'); chart.box = { left: 20, top: 640, right: 370, bottom: 840, width: 350, height: 200 }; p.fire('scroll'); p.frame(); assert(p.away(), 'the arrow does not notice the chart again');
    }
    // The next page starts with the arrow, and nothing of the old page goes on.
    { const [p] = opened('button', HERE); assert(p.away()); p.router.updateNextFab(null, null); assert(!p.away(), 'the next page starts without the arrow'); assert.equal(p.listeners(), 0, 'the old lesson still listens'); p.frame(); assert(!p.away()); }

    // How far the page moves after a tap: the tapped element begins at the first number, the answer ends at the second. The screen is 664 high, and the arrow begins at 588.
    const { router } = boxPage(source), moved = (tapped, end, first) => router.answerDistance(tapped, end, 664, 588, first);
    for (const [tapped, end] of [[600, 664], [100, 300], [0, 664], [600, 640]]) assert.equal(moved(tapped, end), 0, 'the page moves although the answer is in view: ' + tapped + ' to ' + end);
    for (const [tapped, end] of [[620, 700], [620, 851], [500, 1000], [300, 700]]) { const by = moved(tapped, end); assert(end - by <= 588 && end - by >= 570, 'the answer ends at ' + (end - by)); assert(tapped - by >= 0, 'the tapped element leaves the screen'); }
    for (const [tapped, end] of [[620, 1700], [300, 2000], [12, 900]]) { const top = tapped - moved(tapped, end); assert(top >= 0 && top <= 12, 'a long answer starts with the tapped element at ' + top); }
    for (const [tapped, end] of [[4, 900], [-30, 700]]) assert.equal(moved(tapped, end), 0, 'the page moves although the tapped element is at the top already');
    // Hints between the button and the verdict. The button stays if it can. If the verdict begins too far below it, the first line of the verdict counts.
    for (const [tapped, end, first] of [[620, 1700, 700], [300, 1000, 800], [600, 1300, 1160]]) { const top = tapped - moved(tapped, end, first); assert(top >= 0 && top <= 12, 'the pressed button leaves the screen without need: ' + top); }
    for (const [tapped, end, first] of [[620, 2300, 1500], [300, 1100, 900]]) { const by = moved(tapped, end, first); assert(first - by <= 588 && first - by >= 570, 'the first line of the verdict ends at ' + (first - by)); }
    assert.equal(moved(620, 700, 690), moved(620, 700), 'a short verdict moves the page further than its end');
    // Right after the tap, another part of the page can add a button below the reason, as the live circuits do. The page has to count it.
    { const p = boxPage(source), button = p.put('button', HERE), end = p.put('p', [20, 640, 350, 60]); let by = 0; p.router.scrollerOf = () => ({ getBoundingClientRect: () => ({ top: 0, bottom: 664 }), scrollBy: o => { by += o.top; } }); p.router.showAnswer(button, end); end.box = { left: 20, top: 640, right: 370, bottom: 760, width: 350, height: 120 }; p.frame(); assert(by > 0 && 760 - by <= 588, 'the end of the answer is measured before the page has finished it: ' + by); }
}

const router = read('assets/curriculum.js'), questions = read('assets/checkpoints.js'), styles = read('assets/styles.css');
checkCode(router);
// Planted mistakes. Each of them has to be refused, or the check above is worth nothing.
let planted = 0;
for (const [old, wrong] of [
    ['input, select, textarea, summary, label,', 'input, select, textarea, summary,'], ['a[href], button,', 'button,'], ['[role="button"], [tabindex]', '[tabindex]'], [", svg, canvas'", "'"], ['/pointer|grab|resize|move|crosshair/', '/pointer/'], ['(!drawing || /', '(true || /'],
    ['arrow.left - 8', 'arrow.left + 8'], ["document.addEventListener('scroll', queue", "document.addEventListener('scrollend', queue"], ["if (!queued) { queued = true; requestAnimationFrame(look); }", 'requestAnimationFrame(look);'],
    ['if (onFigure() || onControl()) {', 'if (onControl()) {'], ['back = 0; if (!stop.signal.aborted && !onFigure() && !onControl()) fab', 'back = 0; fab'], ['!boxes.has(e) || ', 'true || '], ['if (box) boxes.add(box);', ''], ['}, 300);', '}, 0);'], ['stop.abort(); clearTimeout(back);', ''], ['if (pause) { again = true; return; }', ''], ['if (again) { again = false; changed(); }', ''], ['if (again) { again = false; changed(); }', 'changed();'], ["fab.classList.remove('is-away');\n        const next", 'const next'],
    ['return end <= edge ? 0 :', 'return'], ['Math.min(end + gap - free, Math.max(tapped - gap, first + gap - free))', 'end + gap - free'], ['Math.min(end + gap - free,', 'Math.min(end - edge,'], ['Math.max(tapped - gap, first + gap - free)', 'tapped - gap'], ['Math.max(tapped - gap, first + gap - free)', 'first + gap - free'],
    ['requestAnimationFrame(() => {\n            const pane = this.scrollerOf(tapped)', '(f => f())(() => {\n            const pane = this.scrollerOf(tapped)']
]) {
    assert.equal(router.split(old).length, 2, 'no single place for the planted mistake: ' + old); let refused = false;
    try { checkCode(router.replace(old, () => wrong)); } catch (e) { refused = true; }
    assert(refused, 'a planted mistake is accepted: ' + old + ' became ' + wrong); planted++;
}
// The parts that only the browser can show are at least there.
assert.match(styles, /^\.next-fab\.is-away:not\(:focus-visible\) \{ visibility:hidden; \}/m, 'the arrow does not hide, or a keyboard user loses it');
// A rule for a single lesson hid the arrow in 29-11 also where nothing lay under it.
assert.equal((styles.match(/\.next-fab[^{}]*\{[^{}]*visibility:\s*hidden/g) || []).length, 1, 'a second rule hides the arrow. Use data-clear-navigation');
assert.match(questions, /earlier = true;\n\s*if \(win\) win\.click\(\);\n\s*earlier = false;/, 'an answer from an earlier visit would move the page while it loads');

/* ---------- The real pages ---------- */

/** Runs in the page. Each control is brought to the places where a reader meets it, and the arrow must not lie on it. */
async function underTheArrow() {
    const root = document.getElementById('lesson-content'), fab = document.getElementById('next-lesson-fab'), pane = document.getElementById('content'), out = { controls: 0, first: [], later: [], gone: [], silent: [], blinks: 0 };
    if (fab.hidden) return out;
    const later = ms => new Promise(done => setTimeout(done, ms)), frames = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0))));
    const shown = () => getComputedStyle(fab).visibility !== 'hidden', F = fab.getBoundingClientRect(), most = () => pane.scrollHeight - pane.clientHeight;
    root.querySelectorAll('details').forEach(d => { d.open = true; }); await later(500);
    // This list belongs to the test. A part of a drawing is on it by the name of its data, not by its role or its mouse pointer.
    const all = [...root.querySelectorAll('a[href], button, input, select, textarea, summary, label, .cp-options > li, svg [data-marker], svg [data-cap], svg [data-box], svg [data-step], #bypass-canvas svg')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    const name = e => (e.closest('[id]').id + ' ' + e.localName + ' ' + (e.getAttribute('aria-label') || e.innerText || e.type || '')).replace(/\s+/g, ' ').slice(0, 70);
    // Where the arrow lies on a control, it is what the finger meets in the middle of the overlap.
    const covered = e => shown() && [...e.getClientRects()].some(r => { const x0 = Math.max(r.left, F.left), x1 = Math.min(r.right, F.right), y0 = Math.max(r.top, F.top), y1 = Math.min(r.bottom, F.bottom); if (x1 - x0 < 2 || y1 - y0 < 2) return false; const list = document.elementsFromPoint((x0 + x1) / 2, (y0 + y1) / 2); return fab.contains(list[0]) && list.some(o => e.contains(o)); });
    // The arrow stays away for a moment after the last control. So it is put back before each move, or that moment would hide a mistake at the next control.
    const go = async y => { if (Math.abs(pane.scrollTop - y) < 1) { await later(400); return; } fab.classList.remove('is-away'); pane.scrollTop = y; await frames(); };
    // An element that listens to a tap, but is no control and shows nothing, is invisible for the arrow and for the reader. A formula listens for its own menu only. A figure with data-clear-navigation is free as a whole.
    const CONTROL = 'a[href], button, input, select, textarea, summary, label, [role="button"]', hand = e => /pointer|grab|resize|move|crosshair/.test(getComputedStyle(e).cursor);
    for (const e of window.listeners || []) if (root.contains(e) && e !== root && e.getClientRects && e.getClientRects().length && !e.closest(CONTROL + ', mjx-container, [data-clear-navigation]') && !e.querySelector(CONTROL) && !hand(e) && ![...e.querySelectorAll('svg, svg *')].some(hand)) out.silent.push(name(e));
    for (const e of all) {
        out.controls++; pane.scrollTop = 0; const r = e.getBoundingClientRect(); if (r.right <= F.left || r.left >= F.right) continue;
        // The reader comes from above. First the control is just in view at the lower edge. Then its middle passes the arrow.
        const first = Math.max(0, Math.ceil(r.bottom - innerHeight + 4)), middle = r.top + r.height / 2, places = [first, ...[F.bottom - 4, (F.top + F.bottom) / 2, F.top + 4].map(y => Math.round(middle - y))].filter(y => y >= first && y <= most());
        for (const [i, y] of places.entries()) { await go(y); if (covered(e)) { (i ? out.later : out.first).push(name(e)); break; } }
    }
    // Twelve places on the way down. The page stands still there. The arrow must not blink, and it has to be there where nothing is near it.
    for (let k = 0; k <= 12; k++) {
        pane.scrollTop = most() * k / 12; await later(700); let changes = 0, away = fab.classList.contains('is-away'); const watch = new MutationObserver(() => { const now = fab.classList.contains('is-away'); if (now !== away) changes++; away = now; }); watch.observe(fab, { attributes: true }); await later(500); watch.disconnect(); out.blinks += changes;
        // A drawing is a reason only where it reacts to a tap.
        const near = r => r.left < F.right + 9 && r.right > F.left - 9 && r.top < F.bottom + 9 && r.bottom > F.top - 9, view = r => r.bottom > 0 && r.top < innerHeight && r.width > 0;
        const reason = all.some(e => [...e.getClientRects()].some(near)) || [...root.querySelectorAll('[data-clear-navigation]')].some(e => view(e.getBoundingClientRect()) || e.closest('[id]') && view(e.closest('[id]').getBoundingClientRect())) || [...root.querySelectorAll('[role="button"], [tabindex], svg, svg *, canvas')].some(e => near(e.getBoundingClientRect()) && (e.matches('[role], [tabindex]') || hand(e)));
        if (!shown() && !reason) out.gone.push(Math.round(pane.scrollTop));
    }
    return out;
}

/** Runs in the page before the tap: the element stands just in view at the lower edge, or as high as wanted. */
function bring([kind, i, above]) {
    const e = [...document.querySelectorAll(kind)][i], pane = document.getElementById('content'); pane.scrollTop = 0; pane.scrollTop = Math.max(0, e.getBoundingClientRect().bottom - innerHeight + above);
    if (!window.moves) { window.moves = []; for (const f of ['scrollBy', 'scrollTo', 'scrollIntoView']) { const real = Element.prototype[f]; Element.prototype[f] = function (o) { window.moves.push(f + ' ' + (o && o.behavior)); return real.apply(this, arguments); }; } }
    window.moves.length = 0; const r = e.getBoundingClientRect(); return { x: r.left + Math.min(r.width, 120) / 2, y: r.bottom - Math.min(r.height, 24) / 2, top: pane.scrollTop };
}

/** Runs in the page after the tap: where the tapped element and its answer are. */
function answer([kind, i]) {
    // On a phone, the lesson begins below the menu bar, so its top is not the top of the screen.
    const e = [...document.querySelectorAll(kind)][i], question = e.closest('.checkpoint'), pane = document.getElementById('content');
    // A right choice shows its reason. A wrong one shows a second reason under the right option and a line below all options. A fold shows itself.
    const ends = question ? [e, ...(e.classList.contains('is-answer') ? [] : question.querySelectorAll('.is-answer, .cp-feedback'))].map(o => o.getBoundingClientRect().bottom) : [e.parentElement.getBoundingClientRect().bottom];
    return { open: question ? question.classList.contains('cp-done') : e.parentElement.open, tapped: Math.round(e.getBoundingClientRect().top - Math.max(0, pane.getBoundingClientRect().top)), end: Math.round(Math.max(...ends)), height: innerHeight, moves: window.moves.slice(), top: pane.scrollTop };
}

/** Runs in the page: the taps on the widgets of a lesson, in the order in which a reader makes them. Each has a kind, a button, the boxes of its answer, and what is typed or chosen before it. */
function widgetTaps(kinds) {
    const root = document.getElementById('lesson-content'), taps = [], name = e => { if (!e.dataset.tap) e.dataset.tap = 't' + document.querySelectorAll('[data-tap]').length; return '[data-tap="' + e.dataset.tap + '"]'; };
    const first = list => [...root.querySelectorAll(list)].filter(e => e.getClientRects().length).slice(0, 2), add = (kind, box, button, answers, before) => { if (kinds.includes(kind) && button && button.checkVisibility()) taps.push({ kind, box: name(box), button: name(button), answers: answers.map(name), before }); };
    for (const box of first('.exercise:not(.exercise-worked):has(.exercise-check)')) {
        const [check, hint, answer, ...parts] = ['.exercise-check', '.exercise-hint', '.exercise-solution', '.exercise-feedback', '.exercise-actions', '.exercise-hint-text'].map(c => box.querySelector(c));
        // Three wrong answers bring the hint and the buttons, the fourth one is right.
        for (const before of ['wrong', 'wrong', 'wrong', 'right']) add('exercise', box, check, parts, before);
        // The two buttons are hidden until then.
        for (const [b, c] of [[hint, '.exercise-hint-text'], [answer, '.exercise-solution-text']]) if (b.style.display !== 'none' && kinds.includes('exercise')) taps.push({ kind: 'exercise', box: name(box), button: name(b), answers: [name(box.querySelector(c))], before: 'close' });
    }
    for (const box of first('.exercise-worked')) for (const [b, c] of [['.exercise-hint', '.exercise-hint-text'], ['.exercise-solution', '.exercise-solution-text']]) add('exercise', box, box.querySelector(b), [box.querySelector(c)], 'close');
    for (const box of first('.design-brief')) {
        const [check, hint, approach, hints, results, body] = ['.db-check', '.db-hint', '.db-approach', '.db-hints', '.db-results', '.db-approach-body'].map(c => box.querySelector(c)), many = hint ? Number(/\d+/.exec(hint.textContent)[0]) : 0;
        add('design task', box, check, [results], ''); for (let i = 0; i < many; i++) add('design task', box, hint, [hints], 'last'); add('design task', box, check, [results], 'wrong'); add('design task', box, approach, [body], 'close');
    }
    for (const box of first('.fault-find')) { const verdict = box.querySelector('.ff-verdict'), commit = box.querySelector('.ff-commit'); add('fault exercise', box, commit, [verdict], ''); box.querySelectorAll('.ff-cause input').forEach((_, i) => add('fault exercise', box, commit, [verdict], i)); }
    for (const box of first('.sim-check:has(.sc-check)')) { const verdict = box.querySelector('.sc-verdict'); add('simulation', box, box.querySelector('.sc-check'), [verdict], ''); add('simulation', box, box.querySelector('.sc-check'), [verdict], 'wrong'); add('simulation', box, box.querySelector('.sc-why'), [box.querySelector('.sc-whys')], 'close'); }
    return taps;
}

/** Runs in the page before such a tap. */
function typeFirst(tap) {
    const box = document.querySelector(tap.box), button = document.querySelector(tap.button);
    if (!window.realCheck) { window.realCheck = AD.checkAnswerText; AD.checkAnswerText = (...a) => window.pretend ? { ok: true } : window.realCheck(...a); }
    window.pretend = tap.before === 'right';
    if (tap.before === 'close') document.querySelector(tap.answers[0]).style.display = document.querySelector(tap.answers[0]).matches('.exercise-hint-text, .exercise-solution-text') ? 'none' : '';
    if (tap.kind === 'fault exercise' && tap.before !== '') { const choice = box.querySelectorAll('.ff-cause input')[tap.before]; if (choice.disabled) return false; choice.checked = true; }
    if (tap.before === 'wrong' || tap.before === 'right' || tap.before === '' && tap.kind !== 'fault exercise') for (const e of box.querySelectorAll('.exercise-input input, .db-input, .sc-input')) if (e.localName === 'select') e.selectedIndex = tap.before ? 1 : 0; else e.value = tap.before ? '987654' : '';
    if (tap.before === 'wrong') box.querySelectorAll('.exercise-choices input').forEach((e, i) => { e.checked = i === 0; });
    return button.checkVisibility() && !button.disabled;
}

/** Runs in the page after such a tap: the pressed button, and the first line and the end of its answer. */
function verdictPlace(tap) {
    const pane = document.getElementById('content'), top = Math.max(0, pane.getBoundingClientRect().top), arrow = document.getElementById('next-lesson-fab'), boxes = tap.answers.map(a => document.querySelector(a)).map(e => tap.before === 'last' ? e.lastElementChild : e).filter(e => e && e.checkVisibility() && e.getBoundingClientRect().height > 0);
    if (!boxes.length || !boxes[0].textContent.trim()) return null;
    const walk = document.createTreeWalker(boxes[0], NodeFilter.SHOW_TEXT, n => n.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP), line = document.createRange(); line.selectNodeContents(walk.nextNode());
    return { tapped: Math.round(document.querySelector(tap.button).getBoundingClientRect().top - top), first: Math.round(line.getClientRects()[0].bottom), end: Math.round(Math.max(...boxes.map(e => e.getBoundingClientRect().bottom))), height: innerHeight, free: arrow.hidden ? innerHeight : Math.round(arrow.getBoundingClientRect().top), view: top, moves: window.moves.slice(), top: pane.scrollTop };
}

async function checkBrowser(lessons, widgets) {
    const { chromium } = require('playwright'), http = require('node:http'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }), bad = [], sums = {}, address = id => `http://127.0.0.1:${server.address().port}/index.html#module-${id.replace('-', '/lesson-')}`;
    const visit = async (width, height, id, calm = 'reduce', change) => { const guest = await app.newContext({ viewport: { width, height }, hasTouch: width === 390, isMobile: width === 390, reducedMotion: calm }), p = await guest.newPage(), errors = [];
        await p.addInitScript(() => { window.listeners = new Set(); const real = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (type) { if (/^(click|pointerdown|mousedown|touchstart)$/.test(type) && this instanceof Element) window.listeners.add(this); return real.apply(this, arguments); }; });
        if (change) await p.route('**/' + change[0] + '*', route => { const text = read(change[0]); assert.equal(text.split(change[1]).length, 2, 'no single place for the planted mistake: ' + change[1]); return route.fulfill({ contentType: types[path.extname(change[0])], body: text.replace(change[1], () => change[2]) }); });
        p.on('pageerror', e => errors.push(e.message)); p.errors = errors; await p.goto(address(id)); await p.waitForSelector('.lesson-content[data-lesson] h2'); await p.waitForTimeout(900); return p; };
    const touch = (p, width, at) => width === 390 ? p.touchscreen.tap(at.x, at.y) : p.mouse.click(at.x, at.y);
    const jobs = [];
    // Each button of a widget is pressed at the lower edge of the screen, one after the other, as a reader does it.
    const press = async (width, height, id, kinds, change) => {
        const p = await visit(width, height, id, 'reduce', change), list = [], below = []; let n = 0; const taps = await p.evaluate(widgetTaps, kinds);
        for (const [i, tap] of taps.entries()) {
            const what = `tap ${i + 1}, ${tap.kind}: `; if (!await p.evaluate(typeFirst, tap)) continue;
            const at = await p.evaluate(bring, [tap.button, 0, 4]); await p.waitForTimeout(60); await touch(p, width, at); await p.waitForTimeout(140); const now = await p.evaluate(verdictPlace, tap); n++;
            if (!now) { list.push(what + 'no answer appears'); continue; }
            const start = now.first - now.tapped, room = now.free - now.view;
            if (now.first > now.height) { below.push(i); list.push(what + 'the first line of the answer ends ' + (now.first - now.height) + ' px below the screen'); }
            // An answer longer than the screen begins at the top, with the button above it if there is room for both.
            else if (now.end > now.height && now.tapped > 12 && start - now.view < room - 60) { below.push(i); list.push(what + 'the answer ends ' + (now.end - now.height) + ' px below the screen'); }
            if (now.tapped < 0 && now.moves.length && start - now.view < room - 60) list.push(what + 'the pressed button leaves the screen at the top');
            if (now.moves.length > 1) list.push(what + 'the page scrolls ' + now.moves.length + ' times'); if (now.moves.some(m => /smooth/.test(m))) list.push(what + 'the page glides although the reader wants no motion'); if (now.moves.length && now.end + now.top - at.top <= now.height) list.push(what + 'the page moves without need');
        }
        if (p.errors.length) list.push(p.errors[0]);
        // The page comes back with the answers of this visit, and it begins at its top.
        if (!change && n) { const [m, l] = id.split('-'); for (const hash of ['#module-1/lesson-1', `#module-${m}/lesson-${l}`]) { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForSelector(`.lesson-content[data-module="${Number(hash.match(/\d+/)[0])}"], .lesson-content[data-module="${hash.match(/\d+/)[0].padStart(2, '0')}"]`); await p.waitForTimeout(600); } const y = await p.evaluate(() => document.getElementById('content').scrollTop); if (y > 2) list.push('a page with old verdicts starts at ' + y); }
        await p.context().close(); return { n, below: below.length, list };
    }, KINDS = ['exercise', 'design task', 'fault exercise', 'simulation'], verdicts = {};
    for (const [width, height] of [[390, 664], [1280, 900]]) for (const id of widgets) jobs.push(async () => { const r = await press(width, height, id, KINDS); bad.push(...r.list.map(t => id + ' at ' + width + ' px, ' + t)); if (r.n) verdicts[width + ' ' + id] = r; });
    // Planted mistakes, one for each widget and one for the hints that stand between a button and its verdict. The page without the line has to be refused.
    const PLANTED = [['exercise', '5-7', 'assets/widgets.js', "this.showAnswer(this.type === 'numeric' ? checkBtn.parentElement : checkBtn, end);", ''], ['exercise', '5-7', 'assets/widgets.js', 'this.showAnswer(solBtn, el, el);', ';'],
        ['design task', '5-7', 'assets/design-brief.js', 'self.check(); show(checkBtn, results);', 'self.check();'], ['design task', '5-7', 'assets/design-brief.js', 'self.showApproach(); if (!approach.hidden) show(approachBtn, approach);', 'self.showApproach();'],
        ['fault exercise', '35-9', 'assets/design-brief.js', 'self.commit(); show(commitBtn, verdict);', 'self.commit();'], ['simulation', '5-7', 'assets/design-brief.js', 'self.compare(); show(cb, verdict); });', 'self.compare(); });'],
        ['design task', '5-7', 'assets/curriculum.js', 'Math.max(tapped - gap, first + gap - free)', 'tapped - gap']];
    let noticed = 0; if (!process.argv[process.argv.indexOf('--browser') + 1]) for (const [kind, id, file, line, wrong] of PLANTED) jobs.push(async () => { const r = await press(390, 664, id, [kind], [file, line, wrong]); if (r.list.some(t => /below the screen/.test(t))) noticed++; else bad.push('a planted mistake is accepted: ' + file + ' without ' + line); });
    for (const [width, height] of [[390, 664], [1280, 900]]) for (const id of lessons) jobs.push(async () => {
        const where = id + ' at ' + width + ' px: ', note = text => bad.push(where + text), sum = sums[width + ' ' + id] = { controls: 0, first: 0, later: 0, answers: 0, below: 0 };
        const p = await visit(width, height, id), arrow = await p.evaluate(underTheArrow);
        sum.controls = arrow.controls; sum.first = arrow.first.length; sum.later = arrow.later.length;
        for (const [list, text] of [[arrow.first, 'as soon as it is in view'], [arrow.later, 'while the reader scrolls on']]) if (list.length) note('the arrow lies on ' + list.length + ' controls ' + text + ', such as ' + list.slice(0, 2).join(' and '));
        if (arrow.silent.length) note('these elements react to a tap and do not show it with a role or a mouse pointer: ' + arrow.silent.join(' and '));
        if (arrow.gone.length) note('the arrow is gone although nothing lies near it, at ' + arrow.gone); if (arrow.blinks) note('the arrow changes ' + arrow.blinks + ' times while the page stands still');
        // Every option of every question and every fold, each on a fresh page.
        const counts = await p.evaluate(() => ({ '.cp-options > li': document.querySelectorAll('.cp-options > li').length, '.lesson-content summary': document.querySelectorAll('.lesson-content summary').length }));
        if (p.errors.length) note(p.errors[0]); await p.context().close(); let page = null;
        for (const [kind, n] of Object.entries(counts)) for (let i = 0; i < n; i++) for (const above of [4, 330]) {
            if (page && kind[1] === 'c') { await page.context().close(); page = null; } page = page || await visit(width, height, id);
            // A closed fold inside another one has no place yet.
            if (!await page.evaluate(([kind, i]) => { const e = document.querySelectorAll(kind)[i]; return e.getClientRects().length > 0 && e.getBoundingClientRect().height > 0 && e.checkVisibility({ visibilityProperty: true }) && !(e.closest('summary') && e.parentElement.open); }, [kind, i])) continue;
            const at = await page.evaluate(bring, [kind, i, above]); await page.waitForTimeout(80); await touch(page, width, at); await page.waitForTimeout(kind[1] === 'c' ? 160 : 260); const now = await page.evaluate(answer, [kind, i]), what = (kind[1] === 'c' ? 'option ' : 'fold ') + (i + 1) + ' tapped ' + above + ' px above the edge: '; sum.answers++;
            if (!now.open) { note(what + 'nothing opened'); continue; }
            // In view as a whole, or, for a text longer than the screen, from the top.
            if (now.end > now.height && now.tapped > 12) { sum.below++; note(what + 'the answer ends ' + (now.end - now.height) + ' px below the screen'); }
            if (now.tapped < 0 && now.moves.length) note(what + 'the tapped element leaves the screen at the top'); if (now.moves.length > 1) note(what + 'the page scrolls ' + now.moves.length + ' times'); if (now.moves.some(m => /smooth/.test(m))) note(what + 'the page glides although the reader wants no motion');
            // The page moved, but the answer would have been in view without it.
            if (now.moves.length && now.end + now.top - at.top <= now.height) note(what + 'the page moves without need'); if (kind[1] !== 'c') await page.evaluate(([kind, i]) => { document.querySelectorAll(kind)[i].parentElement.open = false; }, [kind, i]);
        }
        if (page) { if (page.errors.length) note(page.errors[0]); await page.context().close(); }
    });
    // The keyboard, a visit with motion, and a page that comes back with an old answer.
    jobs.push(async () => {
        const p = await visit(1280, 900, '20-17', 'no-preference'); await p.keyboard.press('Tab');
        const kept = await p.evaluate(async () => { const fab = document.getElementById('next-lesson-fab'), pane = document.getElementById('content'), wait = () => new Promise(done => setTimeout(done, 500)); fab.focus({ preventScroll: true }); const option = document.querySelector('.cp-options > li'); pane.scrollTop += option.getBoundingClientRect().bottom - fab.getBoundingClientRect().bottom; await wait(); const on = document.activeElement === fab && fab.matches(':focus-visible') && getComputedStyle(fab).visibility === 'visible'; fab.blur(); await wait(); return [on, getComputedStyle(fab).visibility]; });
        if (!kept[0]) bad.push('a keyboard user loses the arrow while the page scrolls'); if (kept[1] !== 'hidden') bad.push('the arrow stays on the option after the keyboard user has left it');
        const at = await p.evaluate(bring, ['.cp-options > li', 0, 4]); await touch(p, 1280, at); await p.waitForTimeout(700); const now = await p.evaluate(answer, ['.cp-options > li', 0]); if (now.end > now.height || now.moves.join() !== 'scrollBy smooth') bad.push('with motion, the answer ends at ' + now.end + ' of ' + now.height + ' after ' + now.moves);
        const right = await p.evaluate(() => [...document.querySelectorAll('.cp-options > li')].findIndex(e => e.dataset.k === e.closest('.checkpoint').dataset.answer)); await p.context().close();
        const q = await visit(390, 664, '20-17'); await touch(q, 390, await q.evaluate(bring, ['.cp-options > li', right, 4])); await q.waitForTimeout(200);
        // A new visit, not Back or a reload. Those two return to the old place and would hide the mistake.
        for (const hash of ['#module-20/lesson-16', '#module-20/lesson-17']) { await q.evaluate(h => { location.hash = h; }, hash); await q.waitForSelector(`.lesson-content[data-lesson="${hash.slice(-2)}"] h2`); await q.waitForTimeout(400); } await q.waitForSelector('.cp-done'); await q.waitForTimeout(900);
        const start = await q.evaluate(() => document.getElementById('content').scrollTop); if (start > 2) bad.push('a page with an old answer starts at ' + start); await q.context().close();
        // On a phone, the arrow keeps the focus after a tap. It still has to make room in the next lesson.
        const r = await visit(390, 664, '20-16'), f = await r.evaluate(() => { const b = document.getElementById('next-lesson-fab').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }); await touch(r, 390, f); await r.waitForFunction(() => location.hash === '#module-20/lesson-17' && document.querySelector('.cp-options')); await r.waitForTimeout(900);
        const after = await r.evaluate(underTheArrow); if (after.first.length + after.later.length) bad.push('after a tap on the arrow, it lies on ' + (after.first.length + after.later.length) + ' controls of the next lesson'); await r.context().close();
    });
    try { const work = async () => { for (let job; (job = jobs.shift());) await job(); }; await Promise.all([work(), work(), work(), work()]); } finally { await app.close(); server.close(); server.closeAllConnections(); }
    for (const [key, s] of Object.entries(sums)) console.log(key.replace(' ', ' px, lesson ').padEnd(22) + `${s.controls} controls: ${s.first} under the arrow at first sight, ${s.later} more while scrolling. ${s.answers} answers: ${s.below} end below the screen`);
    for (const [key, r] of Object.entries(verdicts)) console.log(key.replace(' ', ' px, lesson ').padEnd(22) + `${r.n} taps on exercises and tasks: ${r.below} answers below the screen`);
    assert.deepEqual(bad, [], bad.length + ' problems\n' + bad.join('\n'));
    console.log(`PASS: at both widths, the arrow leaves every control of ${lessons.length} lessons free, comes back and does not blink, and every answer comes into view with at most one move, also in the exercises and tasks of ${widgets.length} lessons` + (noticed ? `. ${noticed} planted mistakes are refused` : ''));
}

console.log(`PASS: the round arrow makes room for whatever can be tapped, an answer below the screen comes into view, and ${planted} planted mistakes are refused`);
const asked = process.argv.includes('--browser') && process.argv[process.argv.indexOf('--browser') + 1];
if (process.argv.includes('--browser')) checkBrowser(asked ? asked.split(',') : LESSONS, asked ? asked.split(',') : WIDGETS).catch(e => { console.error(e.message || e); process.exitCode = 1; });
