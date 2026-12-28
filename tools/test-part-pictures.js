#!/usr/bin/env node
'use strict';

// Pictures of equipment with numbered parts, drawn by GridArt.parts() in assets/grid-art.js,
// and the records of all pictures in assets/figures/grid (tools/fixtures/grid-pictures.json).
//
//   - a marker lies inside the picture, apart from the others, with a number that a phone can show;
//   - each part says what it does, how to spot it and what happens when it fails, in plain sentences;
//   - the walk and the quiz use every part correctly, and every wrong answer gets its own reason;
//   - every picture has a record with its checksum, so a new file loses the sign-off of the old one;
//   - the page says that a picture is AI-made, or names the photographer and the license;
//   - the offline build packs the picture.
//
// No check can see whether a marker sits on the part that it names or whether a sentence is true.
// The person who signs the record looks at that.
//
//   node tools/test-part-pictures.js             without a browser
//   node tools/test-part-pictures.js --browser   also in a real browser at 390, 1043 and 1280 pixels
const assert = require('assert/strict'), crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { execFileSync } = require('child_process');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const ROOT = path.dirname(__dirname), FOLDER = 'assets/figures/grid/', PHONE = 330;
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const RECORDS = JSON.parse(read('tools/fixtures/grid-pictures.json')).pictures;
const SOURCE = read('assets/grid-art.js'), STYLES = read('assets/styles.css');

// These eight pictures are older than the records, and nobody has signed them. The list holds their checksums too,
// so another picture under the same name needs a sign-off. Do not add a name here.
const UNSIGNED = {
    'control-room.jpg': 'e45d1791af50', 'line-765kv.jpg': '40dbc37250e5', 'line-span.jpg': '2ccb5dbcf2c6', 'pole-transformer.jpg': 'ff3652ba0e39',
    'power-transformer.jpg': '5b7b386c6b9f', 'substation-bus.jpg': 'd24fa7353924', 'turbine-hall.jpg': '9a8216952f7a', 'wind-solar-storage.jpg': '635365fde503'
};

// ---------- Records ----------
const filled = v => typeof v === 'string' && v.trim() !== '', day = v => /^\d{4}-\d\d-\d\d$/.test(v || '') && !Number.isNaN(Date.parse(v));
/* What is wrong with the record of a picture. bytes is the picture itself. */
function recordFaults(name, record, bytes) {
    if (!record) return ['has no record in tools/fixtures/grid-pictures.json'];
    const bad = [], sum = crypto.createHash('sha256').update(bytes).digest('hex');
    if (!['ai', 'photo'].includes(record.kind)) bad.push(`has the unknown kind "${record.kind}"`);
    if (record.sha256 !== sum) bad.push('is another file than the one on record: check it part by part, then record its new checksum');
    const old = Object.hasOwn(UNSIGNED, name) && sum.startsWith(UNSIGNED[name]) && record.kind === 'ai' && !record.reviewer && !record.date;
    if (!old && !(filled(record.reviewer) && day(record.date))) bad.push('has no sign-off: the record needs a reviewer and a date');
    if (record.kind === 'photo') {
        for (const key of ['id', 'page', 'photographer', 'license', 'licenseLink', 'retrieved', 'changes']) if (!filled(record[key])) bad.push(`is a photo without "${key}" in its record`);
        for (const key of ['page', 'licenseLink']) if (filled(record[key]) && !/^https:\/\//.test(record[key])) bad.push(`has no address under "${key}"`);
        if (filled(record.retrieved) && !day(record.retrieved)) bad.push('has no date under "retrieved"');
    }
    return bad;
}
/* A text that shows a picture has to say where the picture comes from. */
function creditFaults(name, text, record = RECORDS[name]) {
    if (!record) return ['has no record in tools/fixtures/grid-pictures.json'];
    if (record.kind !== 'photo') return /AI-made illustration/.test(text) ? [] : ['is not marked as an AI-made illustration'];
    return ['photographer', 'license'].filter(key => !filled(record[key]) || !text.includes(record[key])).map(key => `is shown without its ${key}`);
}

// ---------- Files ----------
/* Width and height from the header of a JPEG. */
function jpegSize(b) {
    if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null;
    for (let i = 2; i + 9 < b.length;) {
        if (b[i] !== 0xff) return null;
        const kind = b[i + 1];
        if (kind === 0xff) { i++; continue; }
        if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
        i += 2 + b.readUInt16BE(i + 2);
    }
    return null;
}
function fileFaults(src, bytes) {
    if (!/^assets\/figures\/grid\/[a-z0-9-]+\.jpg$/.test(src)) return ['is not a file in assets/figures/grid'];
    if (!bytes) return ['is missing'];
    const bad = [], size = jpegSize(bytes);
    if (bytes.length > 250 * 1024) bad.push(`is ${Math.round(bytes.length / 1024)} KB, over 250`);
    if (!size) return [...bad, 'is not a JPEG'];
    if (size[0] * 2 !== size[1] * 3) bad.push(`is ${size.join(' by ')}, not 3:2`);
    if (size[0] < 960) bad.push(`is only ${size[0]} pixels wide`);
    return bad;
}

// ---------- The numbered parts ----------
const plain = v => ['string', 'number', 'boolean'].includes(typeof v) || (v && typeof v === 'object' && Object.values(v).every(plain));
const inside = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && p[0] >= 0 && p[0] <= 480 && p[1] >= 0 && p[1] <= 320;
// The reader stands outside the fence, so no sentence may begin with an order such as "Open the cabinet".
const ORDER = /(?:^|[.!?] )(?:Approach|Climb|Enter|Go|Grab|Lean|Measure|Open|Reach|Remove|Stand|Test|Touch|Walk)\b/;
function specFaults(spec) {
    const bad = [], known = (o, keys, what) => Object.keys(o).filter(k => !keys.includes(k)).forEach(k => bad.push(`${what} has the unknown entry "${k}"`));
    if (!plain(spec)) bad.push('the description holds something other than plain values');
    known(spec, ['image', 'alt', 'credit', 'parts', 'path', 'via', 'walk', 'quiz'], 'the description');
    if (!filled(spec.alt) || spec.alt.length < 60) bad.push('the description for a screen reader is shorter than 60 characters');
    if (!spec.credit || !['ai', 'photo'].includes(spec.credit.kind)) bad.push('the description does not say what kind of picture it is');
    const list = Array.isArray(spec.parts) ? spec.parts : [], n = list.length;
    if (n < 3 || n > 12) bad.push(`${n} parts, not 3 to 12`);
    list.forEach((p, i) => {
        const who = `part ${i + 1}`;
        known(p, ['name', 'at', 'does', 'spot', 'fails'], who);
        if (!filled(p.name) || p.name.length > 32) bad.push(`${who} has no name of at most 32 characters`);
        for (const key of ['does', 'spot', 'fails']) {
            if (!filled(p[key])) { bad.push(`${who} has no "${key}"`); continue; }
            const words = p[key].trim().split(/\s+/).length;
            if (!p[key].endsWith('.')) bad.push(`${who}: "${key}" does not end with a period`);
            if (words > 30) bad.push(`${who}: "${key}" has ${words} words, over 30`);
            if (/[–—;]| - |--/.test(p[key])) bad.push(`${who}: "${key}" has a dash or a semicolon`);
            if (ORDER.test(p[key])) bad.push(`${who}: "${key}" tells the reader to do something at the equipment`);
        }
        if (!inside(p.at) || p.at[0] < 18 || p.at[0] > 462 || p.at[1] < 18 || p.at[1] > 302) bad.push(`marker ${i + 1} lies outside the picture or closer than 18 units to its edge`);
        else list.slice(0, i).forEach((q, k) => {
            const gap = inside(q.at) ? Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) : 99;
            if (gap < 38) bad.push(`markers ${k + 1} and ${i + 1} are ${gap.toFixed(0)} units apart, under 38`);
        });
    });
    // Two parts with one name, or with one way to spot them, make two right answers in the quiz.
    for (const key of ['name', 'spot']) if (new Set(list.map(p => String(p[key]).toLowerCase())).size !== n) bad.push(`two parts have the same "${key}"`);
    if (spec.path !== undefined) {
        if (!Array.isArray(spec.path) || spec.path.length < 2) bad.push('the path has fewer than two parts');
        else {
            spec.path.filter(k => !Number.isInteger(k) || k < 1 || k > n).forEach(k => bad.push(`the path names part ${k} of ${n}`));
            if (new Set(spec.path).size !== spec.path.length) bad.push('the path names a part twice');
        }
    }
    for (const [k, bends] of Object.entries(spec.via || {})) {
        if (!(spec.path || []).slice(1).includes(Number(k))) bad.push(`there are bends on the way to part ${k}, which the path does not reach`);
        if (!Array.isArray(bends) || !bends.length || !bends.every(inside)) bad.push(`a bend on the way to part ${k} lies outside the picture`);
    }
    if (spec.quiz !== undefined && spec.quiz !== true) bad.push('quiz is either true or left out');
    return bad;
}

/* Every GridArt.parts() call of a lesson with its host. The lesson runs as it stands. */
function calls(html, file) {
    const { context, document, runQueuedTasks } = createLessonContext(html), found = [], { parts } = context.GridArt;
    applyControlDefaults(html, document);
    context.GridArt.parts =(host, spec) => { found.push({ host, spec: JSON.parse(JSON.stringify(spec)), plain: plain(spec) }); return parts(host, spec); };
    for (const script of extractScripts(html)) { new vm.Script(script, { filename: file }).runInContext(context); runQueuedTasks(); }
    return found;
}
/* Everything that is wrong with the pictures of one lesson. */
function lessonFaults(html, found, records = RECORDS) {
    const bad = [], code = extractScripts(html).join('\n'), written = (code.match(/\.parts\(/g) || []).length;
    if (found.length < written) bad.push(`${written} calls of GridArt.parts, but only ${found.length} ran`);
    if (/assets\/figures\/grid\/(?![a-z0-9-]+\.jpg)/.test(html)) bad.push('the path of a picture is put together, so neither this check nor the offline build finds it');
    for (const name of new Set([...html.matchAll(/assets\/figures\/grid\/([a-z0-9-]+\.jpg)/g)].map(m => m[1]))) creditFaults(name, html, records[name] || null).forEach(f => bad.push(name + ' ' + f));
    for (const { host, spec, plain: simple } of found) {
        const name = String(spec.image).slice(FOLDER.length), file = path.join(ROOT, String(spec.image)), add = f => bad.push(`#${host}: ${f}`), record = records[name];
        if (!simple) add('the description holds something other than plain values');
        fileFaults(String(spec.image), fs.existsSync(file) && fs.statSync(file).isFile() ? fs.readFileSync(file) : null).forEach(f => add('the picture ' + f));
        specFaults(spec).forEach(add);
        if (record && spec.credit && (spec.credit.kind !== record.kind || spec.credit.id !== record.id)) add('the description and the record name different sources for the picture');
        // The note right under the picture carries the credit. A second picture in the lesson cannot borrow it.
        const note = typeof host === 'string' && new RegExp(`id="${host}"[^>]*>\\s*</div>\\s*<p class="fig-note">([\\s\\S]*?)</p>`).exec(html);
        if (!note) add('has no note right under it'); else creditFaults(name, note[1].replace(/\s+/g, ' '), record || null).forEach(add);
    }
    return bad;
}

// ---------- The drawing and its controls ----------
/* GridArt with a small document. source can hold a planted mistake. */
function load(source = SOURCE) {
    const { context, document } = createLessonContext('');
    new vm.Script(source).runInContext(context);
    return { A: context.GridArt, document };
}
const numbers = marks => [...marks.matchAll(/<g data-marker="(\d+)">([\s\S]*?)<\/g><\/g>/g)].map(([, k, body]) => {
    const dot = body.match(/<circle [^>]*r="11"[^>]*>/)[0], label = /<text x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)"[^>]*fill="([^"]*)"[^>]*>([^<]*)</.exec(body);
    const at = key => new RegExp(`\\s${key}="([^"]*)"`).exec(dot)[1];
    return { k: Number(k), x: Number(at('cx')), y: Number(at('cy')), fill: at('fill'), ring: Number(at('stroke-width')), tap: Number(/r="(\d+)" fill="transparent"/.exec(body)?.[1]), label: { x: Number(label[1]), y: Number(label[2]), size: Number(label[3]), ink: label[4], text: label[5] } };
});
/* The ends of each leg of the route. */
const legs = marks => [...marks.matchAll(/<path d="M ([^"]*)"[^>]*data-mark="route"/g)].map(m => { const p = m[1].split(' L ').map(q => q.split(' ').map(Number)); return p; });
const words = html => html.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();

function drawing({ A }, spec) {
    const near = (a, b, d) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= d;
    for (let picked = 0; picked <= spec.parts.length; picked++) {
        const svg = A.partsSvg(spec, { picked }), list = numbers(svg);
        assert(svg.includes(`viewBox="0 0 480 320"`) && svg.includes(`<image href="${spec.image}" width="480" height="320"/>`), 'the picture fills the drawing');
        assert.deepEqual(list.map(m => m.k), spec.parts.map((_, i) => i + 1), 'one marker for each part, in order');
        for (const m of list) {
            assert.deepEqual([m.x, m.y], spec.parts[m.k - 1].at, `marker ${m.k} is not at its place`);
            assert.equal(m.label.text, String(m.k), `marker ${m.k} shows another number`);
            assert(m.label.size * PHONE / 480 >= 9, `the number is ${(m.label.size * PHONE / 480).toFixed(1)} pixels high on a phone`);
            assert(m.label.x === m.x && Math.abs(m.label.y - m.label.size * 0.36 - m.y) < 0.6, `the number ${m.k} is not in the middle of its marker`);
            assert(m.tap >= 18, `marker ${m.k} has no room for a finger`);
            const on = m.k === picked;
            assert.deepEqual([m.ring === 3, m.fill === m.label.ink, m.fill === '#fff'], [on, false, !on], `marker ${m.k} does not show whether it is chosen`);
        }
    }
    (spec.path || []).forEach((_, i) => {
        const route = legs(A.partsSvg(spec, { steps: i + 1 }));
        assert.equal(route.length, i, `the route after step ${i + 1}`);
        route.forEach((leg, k) => {
            const [from, to] = [spec.path[k], spec.path[k + 1]], ends = [spec.parts[from - 1].at, spec.parts[to - 1].at];
            assert(near(leg[0], ends[0], 24) && near(leg[leg.length - 1], ends[1], 24), `the route does not run from part ${from} to part ${to}`);
            assert(!near(leg[0], ends[0], 11) && !near(leg[leg.length - 1], ends[1], 11), 'the route runs into a number');
            assert.deepEqual(leg.slice(1, -1), (spec.via || {})[to] || [], `the bends on the way to part ${to}`);
        });
    });
    assert.equal(legs(A.partsSvg(spec, { picked: 1 })).length, 0, 'a route without a walk');
}

/* Use the picture as a reader does: rows, markers, walk and quiz. Returns the number of actions. */
function operate(kit, spec) {
    const host = kit.document.createElement('div'), n = spec.parts.length, walk = spec.path || [];
    kit.A.parts(host, spec);
    const all = e => [e, ...(e.children || []).flatMap(all)], by = c => all(host).filter(e => String(e.className || '').split(' ').includes(c)), one = c => { assert.equal(by(c).length, 1, 'one .' + c); return by(c)[0]; };
    const frame = one('ga-parts'), picture = one('ga-part-picture'), say = one('ga-part-about'), rows = by('ga-part-row');
    let done = 0;
    const click = (e, target = e) => { assert(!e.disabled && !e.hidden, `"${e.textContent}" cannot be used here`); done++; e._listeners.get('click').forEach(f => f({ target })); };
    const tap = k => click(picture, { closest: q => q === '[data-marker]' ? { getAttribute: () => String(k) } : null });
    const text = () => words(say.innerHTML), chosen = () => rows.map((r, i) => String(r.getAttribute('aria-current')) === 'true' ? i + 1 : 0).filter(Boolean);
    const drawn = () => { const marks = picture.querySelector('[data-mark="parts"]').innerHTML; return { on: numbers(marks).filter(m => m.ring === 3).map(m => m.k), route: legs(marks).length }; };
    const button = name => all(host).find(e => /ga-step-button/.test(e.className) && e.textContent === name);
    const shows = (k, route, what) => {
        const p = spec.parts[k - 1];
        assert.deepEqual([chosen(), drawn()], [[k], { on: [k], route }], what);
        for (const key of ['does', 'spot', 'fails']) assert(text().includes(p[key]), `${what}: the text leaves out "${key}"`);
        spec.parts.forEach(q => { if (q !== p) assert(!text().includes(q.spot), `${what}: the text describes another part too`); });
    };
    assert.equal(say.getAttribute('aria-live'), 'polite', 'a screen reader hears the explanation');
    assert.deepEqual(rows.map(r => r.children.map(c => c.textContent.toLowerCase())), spec.parts.map((p, i) => [String(i + 1), p.name.toLowerCase()]), 'the list names the parts in the order of their numbers');
    assert(one('ga-part-hint').textContent.length > 20, 'the page tells what to do');
    const first = walk[0] || 1, count = () => by('ga-step-count')[0].textContent;
    shows(first, 0, 'the start');     // an empty space under the picture would look broken
    for (let k = 1; k <= n; k++) { click(rows[k - 1]); shows(k, 0, `row ${k}`); }
    for (let k = 1; k <= n; k++) { tap(k); shows(k, 0, `marker ${k}`); }
    if (!walk.length) assert(!button('Next') || button('Next').hidden, 'a walk without a path');
    else {
        const [back, next] = [button('Back'), button('Next') || button('Start')], aside = spec.parts.findIndex((_, i) => !walk.includes(i + 1)) + 1 || walk[walk.length - 1];
        tap(aside); assert(back.disabled && !next.disabled && count() === `${spec.walk || 'Follow the current'}\n${walk.length} steps`, 'the walk waits beside another part');
        walk.forEach((k, i) => { click(next); shows(k, i, `step ${i + 1}`); assert.equal(count(), `${spec.walk || 'Follow the current'}\nStep ${i + 1} of ${walk.length}`, 'the step count'); });
        assert(next.disabled, 'the walk ends at its last part');
        for (let i = walk.length - 1; i > 0; i--) { click(back); shows(walk[i - 1], i - 1, `back to step ${i}`); }
        assert(back.disabled, 'there is no step before the first one');
        // The first part of the walk is its first step, however it was chosen. So Next always changes something.
        click(next); tap(first); shows(first, 0, 'a tap on the first part'); click(next); shows(walk[1], 1, 'the step after it');
        click(next); tap(aside); shows(aside, 0, 'a tap ends the walk');
    }
    if (!spec.quiz) assert(!button('Quiz me'), 'a quiz that nobody asked for');
    // wrongAt(i): how many wrong parts to try at question i.
    else for (const wrongAt of [() => 0, i => i ? n - 1 : 0, i => i % 2]) {
        const asked = [];
        let right = 0;
        click(button('Quiz me'));
        for (let i = 0; i < n; i++) {
            const question = text(), k = spec.parts.findIndex(p => question === `Find the ${p.name}.`) + 1, next = button('Next');
            assert(k, 'unknown question: ' + question);
            assert.deepEqual([frame.className.includes('is-quiz'), chosen(), next.disabled, by('ga-step-count')[0].textContent], [true, [], true, `Question ${i + 1} of ${n}`], 'a question gives nothing away');
            asked.push(k);
            const others = spec.parts.map((_, j) => j + 1).filter(j => j !== k).slice(0, wrongAt(i));
            others.forEach((j, t) => { (t % 2 ? tap(j) : click(rows[j - 1])); assert.equal(text(), `Find the ${spec.parts[k - 1].name}. You chose the ${spec.parts[j - 1].name}. ${spec.parts[j - 1].spot}`, 'the reason under a wrong answer'); assert(next.disabled, 'a wrong answer does not lead on'); });
            tap(k);
            assert.equal(text(), `Find the ${spec.parts[k - 1].name}. Right. ${spec.parts[k - 1].does}`, 'the reason under the right answer');
            right += !others.length;
            click(next);
        }
        assert.deepEqual([...asked].sort((a, b) => a - b), spec.parts.map((_, i) => i + 1), 'each part is asked once');
        assert(asked.some((k, i) => i && k < asked[i - 1]) && asked[0] !== 1 && asked.every((k, i) => !i || Math.abs(k - asked[i - 1]) !== 1 || n < 6), 'the order of the questions follows the numbers: ' + asked);
        assert.deepEqual([text(), chosen()], [`You found ${right} of ${n} on the first try.`, []], 'the score');
        assert(!frame.className.includes('is-quiz') && button('Quiz me'), 'the names come back after the quiz');
        click(rows[0]); shows(1, 0, 'a part after the quiz');
    }
    if (spec.quiz) { click(button('Quiz me')); click(button('End the quiz')); assert(!frame.className.includes('is-quiz'), 'the quiz can be left'); shows(first, 0, 'after leaving the quiz'); }
    return done;
}
/* Rules of the stylesheet that the page depends on. */
function styleFaults(css) {
    const bad = [], rule = name => (new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}').exec(css) || [])[1] || '';
    if (!/visibility:\s*hidden/.test(rule('.is-quiz .ga-part-name'))) bad.push('the quiz does not hide the names');
    if (!(Number(/min-height:\s*(\d+)px/.exec(rule('.ga-part-row'))?.[1]) >= 44)) bad.push('a row of the list is lower than 44 pixels');
    return bad;
}

// ---------- Offline build ----------
/* The single file for readers without a connection must hold each of these pictures. */
function offline(images) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'part-pictures-')), out = path.join(dir, 'course.html');
    try {
        execFileSync(process.execPath, [path.join(__dirname, 'build-standalone.js'), '--out', out], { cwd: ROOT, stdio: 'pipe' });
        const page = fs.readFileSync(out, 'utf8');
        return images.filter(src => page.includes(src) || !page.includes(fs.readFileSync(path.join(ROOT, src)).toString('base64'))).map(src => src + ' is not in the offline build');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// ---------- A sample and its planted mistakes ----------
const sample = () => ({
    image: FOLDER + 'substation-bus.jpg',
    alt: 'A sample picture for this test. It has six parts in two rows, and a path leads through four of them.',
    credit: { kind: 'ai' },
    parts: [[60, 80], [160, 90], [260, 80], [360, 90], [160, 200], [360, 200]].map((at, i) => {
        const name = ['line entrance', 'disconnect switch', 'circuit breaker', 'power transformer', 'surge arrester', 'control house'][i];
        return { name, at, does: `It does job ${i + 1}.`, spot: `It has look ${i + 1}.`, fails: `It stops with fault ${i + 1}.` };
    }),
    path: [1, 2, 3, 4], via: { 3: [[210, 60]] }, quiz: true
});
const photoRecord = bytes => ({ kind: 'photo', sha256: crypto.createHash('sha256').update(bytes).digest('hex'), reviewer: 'A. Reader', date: '2026-12-27', id: 'agency-1', page: 'https://example.org/1', photographer: 'Sample Agency', license: 'CC BY 2.0', licenseLink: 'https://creativecommons.org/licenses/by/2.0/', retrieved: '2026-12-27', changes: 'cropped' });

function planted() {
    let refused = 0;
    const refuse = (faults, want, what) => { assert(faults.some(f => want.test(f)), `not noticed: ${what}. Found: ${JSON.stringify(faults)}`); refused++; };
    const spec = (change, want, what) => { const s = sample(); change(s); refuse(specFaults(s), want, what); };
    assert.deepEqual(specFaults(sample()), [], 'the sample itself is right');
    spec(s => { s.parts[0].at = [500, 80]; }, /marker 1 lies outside/, 'a marker outside the picture');
    spec(s => { s.parts[0].at = [60, 8]; }, /marker 1 lies outside/, 'a marker over the edge');
    spec(s => { s.parts[1].at = [80, 80]; }, /markers 1 and 2 are 20 units apart/, 'two markers 20 units apart');
    spec(s => { delete s.parts[2].fails; }, /part 3 has no "fails"/, 'a part that does not say what happens when it fails');
    spec(s => { s.parts[2].fail = s.parts[2].fails; }, /unknown entry "fail"/, 'a misspelled entry');
    spec(s => { s.path = [1, 9]; }, /path names part 9 of 6/, 'a path to a part that is not there');
    spec(s => { s.path = [1, 2, 1]; }, /part twice/, 'a path that comes back');
    spec(s => { s.via = { 5: [[210, 60]] }; }, /part 5, which the path does not reach/, 'bends on the way to nowhere');
    spec(s => { s.via = { 3: [[210, 330]] }; }, /bend on the way to part 3 lies outside/, 'a bend outside the picture');
    spec(s => { s.parts[1].name = s.parts[0].name; }, /same "name"/, 'two parts with one name');
    spec(s => { s.parts[1].spot = s.parts[0].spot; }, /same "spot"/, 'two parts with one description');
    spec(s => { s.parts[1].does = 'It opens the circuit; it cannot stop a fault.'; }, /dash or a semicolon/, 'a semicolon');
    spec(s => { s.parts[1].does = 'It opens the circuit — slowly.'; }, /dash or a semicolon/, 'a dash');
    spec(s => { s.parts[1].does = 'It opens the circuit'; }, /period/, 'a sentence without its period');
    spec(s => { s.parts[1].does = 'It works ' + 'very '.repeat(30) + 'well.'; }, /33 words/, 'a long sentence');
    spec(s => { s.parts[1].spot = 'It is gray. Open the cabinet to see it.'; }, /tells the reader/, 'an order to open something');
    spec(s => { s.parts.length = 2; }, /2 parts/, 'a picture with two parts');
    spec(s => { s.alt = 'A substation.'; }, /60 characters/, 'a short description');
    spec(s => { delete s.credit; }, /what kind of picture/, 'a picture without a source');

    // Records. The bytes of an old picture stand for any picture.
    const name = 'substation-bus.jpg', bytes = fs.readFileSync(path.join(ROOT, FOLDER, name)), other = Buffer.concat([bytes, Buffer.from([0])]), photo = photoRecord(bytes), without = (o, key) => { const c = { ...o }; delete c[key]; return c; };
    assert.deepEqual([recordFaults(name, RECORDS[name], bytes), recordFaults('new.jpg', photo, bytes)], [[], []], 'the records themselves are right');
    refuse(recordFaults('new.jpg', undefined, bytes), /no record/, 'a photo without a record');
    refuse(recordFaults(name, RECORDS[name], other), /another file/, 'a replaced picture');
    refuse(recordFaults(name, { ...RECORDS[name], sha256: photoRecord(other).sha256 }, other), /no sign-off/, 'a replaced picture with a new checksum and no sign-off');
    refuse(recordFaults('new.jpg', { ...photo, kind: 'ai', reviewer: '' }, bytes), /no sign-off/, 'a new picture that nobody signed');
    refuse(recordFaults('new.jpg', { ...photo, date: 'soon' }, bytes), /no sign-off/, 'a sign-off without a date');
    for (const key of ['id', 'page', 'photographer', 'license', 'licenseLink', 'retrieved', 'changes']) refuse(recordFaults('new.jpg', without(photo, key), bytes), new RegExp(`without "${key}"`), 'a photo record without ' + key);

    // Files.
    const resized = (w, h) => { const b = Buffer.from(bytes), i = b.indexOf(Buffer.from([0xff, 0xc2])); assert(i > 0); b.writeUInt16BE(h, i + 5); b.writeUInt16BE(w, i + 7); return b; };
    assert.deepEqual(fileFaults(FOLDER + name, bytes), []);
    refuse(fileFaults(FOLDER + name, resized(1200, 900)), /not 3:2/, 'a picture in another shape');
    refuse(fileFaults(FOLDER + name, resized(900, 600)), /only 900 pixels/, 'a small picture');
    refuse(fileFaults(FOLDER + name, Buffer.concat([bytes, Buffer.alloc(200 * 1024)])), /KB, over 250/, 'a heavy picture');
    refuse(fileFaults(FOLDER + name, Buffer.from('GIF89a, not a JPEG')), /not a JPEG/, 'another kind of file');
    refuse(fileFaults('assets/figures/board/swd-header.jpg', bytes), /not a file in/, 'a picture from another folder');

    // Lessons.
    const lesson = (spec, note) => `<div id="host" class="ga-figure"></div>\n<p class="fig-note">${note}</p><script>GridArt.parts('host', ${JSON.stringify(spec)});</script>`;
    const judge = (html, records) => lessonFaults(html, calls(html, 'sample'), records), said = 'AI-made illustration of a substation.';
    assert.deepEqual(judge(lesson(sample(), said)), [], 'the sample lesson is right');
    refuse(judge(lesson(sample(), 'A substation.')), /not marked as an AI-made/, 'an AI picture whose lesson does not say so');
    refuse(judge(lesson(sample(), 'A substation.') + `<p>${said}</p>`), /#host: is not marked as an AI-made/, 'an AI picture with the sentence far away');
    refuse(judge(lesson({ ...sample(), image: FOLDER + 'new.jpg' }, said)), /new\.jpg has no record/, 'a picture without a record in a lesson');
    refuse(judge(lesson({ ...sample(), credit: { kind: 'photo', id: 'agency-1' } }, said)), /different sources/, 'an AI picture that is called a photo');
    refuse(judge(lesson(sample(), said).replace("figures/grid/", "figures/grid/' + '")), /put together/, 'a path that the offline build cannot find');
    refuse(judge(lesson(sample(), said) + '<script>if (false) GridArt.parts();</script>'), /only 1 ran/, 'a call that the check does not reach');
    const real = { [name]: photo }, credit = 'Photo: Sample Agency, CC BY 2.0.', taken = { ...sample(), credit: { kind: 'photo', id: 'agency-1' } };
    assert.deepEqual(judge(lesson(taken, credit), real), [], 'the sample photo is right');
    refuse(judge(lesson(taken, 'Photo: CC BY 2.0.'), real), /without its photographer/, 'a photo without its photographer');
    refuse(judge(lesson(taken, 'Photo: Sample Agency.'), real), /without its license/, 'a photo without its license');
    refuse(judge(lesson(taken, said), real), /without its photographer/, 'a photo with the sentence for an AI picture');

    // The component itself.
    const work = source => { const kit = load(source); drawing(kit, sample()); return operate(kit, sample()); };
    const code = (from, to, what) => { assert.equal(SOURCE.split(from).length, 2, 'the planted mistake does not fit: ' + from); assert.throws(() => work(SOURCE.replace(from, () => to)), { name: 'AssertionError' }, 'not noticed: ' + what); refused++; };
    work();
    code('You chose the ${p.name}. ${p.spot}', 'You chose the ${p.name}. ${list[order[quiz.at] - 1].spot}', 'a wrong answer that gets the reason of the right one');
    code('Right. ${p.does}', 'Right.', 'a right answer without its reason');
    code('quiz.first += !quiz.missed;', 'quiz.first++;', 'a score that counts every try');
    code('a * 5 % 13 - b * 5 % 13', 'a - b', 'questions in the order of the numbers');
    code('const on = i + 1 === picked', 'const on = i === picked', 'the wrong marker turns dark');
    code('next.disabled = quiz ? !quiz.right :', 'next.disabled = quiz ? false :', 'a question that can be skipped');
    code("quiz ? 'ga-parts is-quiz' : 'ga-parts'", "'ga-parts'", 'a quiz that shows the names');
    code('step = i === walk[0] ? 1 : 0; picked = i;', 'picked = i;', 'a route that stays after a tap');
    refuse(styleFaults(STYLES.replace(/(\.is-quiz \.ga-part-name\s*\{[^}]*)hidden/, '$1visible')), /does not hide/, 'a stylesheet that shows the names in the quiz');
    refuse(styleFaults(STYLES.replace(/(\.ga-part-row\s*\{[^}]*min-height:\s*)44px/, '$130px')), /lower than 44/, 'a stylesheet with low rows');
    // Every length of list has a quiz order of its own.
    for (let n = 3; n <= 12; n++) {
        const s = { ...sample(), path: undefined, via: undefined, parts: Array.from({ length: n }, (_, i) => ({ name: 'part ' + 'abcdefghijkl'[i], at: [40 + 40 * i % 400, 60], does: `It does ${i}x.`, spot: `It looks like ${i}x.`, fails: `It fails like ${i}x.` })) };
        delete s.path; delete s.via; operate(load(), s);
    }
    return refused;
}

// ---------- A real browser ----------
async function browser(shown) {
    const { chromium } = require('playwright'), app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
    let views = 0;
    try {
        for (const width of [390, 1043, 1280]) for (const { file, host, spec } of shown) {
            const [, m, l] = /module-(\d+)\/lesson-(\d+)/.exec(file).map(Number), at = `${m}-${l} #${host} at ${width} px`;
            const page = await app.newPage({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
            await page.route('**/*', route => {
                const u = new URL(route.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname));
                return u.origin === 'http://localhost' && f.startsWith(ROOT + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile() ? route.fulfill({ path: f }) : route.abort();
            });
            const errors = [];
            page.on('pageerror', e => errors.push(e.message));
            await page.goto(`http://localhost/index.html#module-${m}/lesson-${l}`);
            const box = page.locator('#' + host), n = spec.parts.length, row = k => box.locator('.ga-part-row').nth(k - 1), marker = k => box.locator(`[data-marker="${k}"]`), press = name => box.getByRole('button', { name, exact: true });
            await box.locator('.ga-part-list').waitFor();
            await box.scrollIntoViewIfNeeded();
            await page.waitForTimeout(400);
            const look = () => box.evaluate(e => {
                const svg = e.querySelector('svg'), mid = r => [(r.left + r.right) / 2, (r.top + r.bottom) / 2], pane = document.getElementById('content');
                return {
                    text: e.querySelector('.ga-part-about').innerText.replace(/\s+/g, ' '), current: [...e.querySelectorAll('.ga-part-row')].map((r, i) => r.getAttribute('aria-current') === 'true' ? i + 1 : 0).filter(Boolean),
                    bar: e.querySelector('.ga-step-bar')?.getBoundingClientRect().top - e.getBoundingClientRect().top, lines: new Set([...e.querySelectorAll('.ga-step-button')].filter(b => b.offsetParent).map(b => Math.round(b.getBoundingClientRect().top))).size, sideways: Math.max(document.documentElement.scrollWidth - innerWidth, pane.scrollWidth - pane.clientWidth),
                    numbers: [...svg.querySelectorAll('[data-marker] text')].map(t => { const c = mid(t.getBoundingClientRect()), d = mid(t.parentNode.querySelector('circle').getBoundingClientRect()), m = t.getScreenCTM(); return { size: parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.c, m.d), off: Math.hypot(c[0] - d[0], c[1] - d[1]), moved: t.hasAttribute('transform') }; }),
                    frame: svg.getAttribute('viewBox'), rows: [...e.querySelectorAll('.ga-part-row')].map(r => r.getBoundingClientRect().height), columns: new Set([...e.querySelectorAll('.ga-part-row')].map(r => Math.round(r.getBoundingClientRect().left))).size,
                    bold: [...e.querySelectorAll('.ga-part-row')].map((r, i) => Number(getComputedStyle(r).fontWeight) >= 600 ? i + 1 : 0).filter(Boolean), route: svg.querySelectorAll('[data-mark="route"]').length,
                    hidden: [...e.querySelectorAll('.ga-part-name')].every(x => getComputedStyle(x).visibility === 'hidden')
                };
            });
            const loaded = await box.evaluate(async e => { const i = new Image(); i.src = e.querySelector('image').href.baseVal; await i.decode(); return i.naturalWidth; });
            assert(loaded >= 960, at + ': the picture has not loaded');
            const start = await look();
            assert.equal(start.sideways, 0, at + ': the page scrolls sideways');
            assert.deepEqual(start.current, [(spec.path || [1])[0]], at + ': the part at the start');
            assert(start.lines < 2, at + ': the buttons need more than one row');
            assert.equal(start.columns, width < 600 ? 1 : 2, at + ': columns of the list');
            assert(start.rows.every(h => h >= 44), `${at}: rows of ${start.rows} px`);
            // schematic-normalize.js enlarges a label under 12 pixels and moves it. A number has to stay in its marker.
            const steady = v => { assert.equal(v.frame, '0 0 480 320', at + ': the page has changed the drawing'); v.numbers.forEach((t, i) => { assert(t.size >= 12, `${at}: number ${i + 1} is ${t.size.toFixed(1)} px high`); assert(!t.moved && t.off < 2.5, `${at}: number ${i + 1} is not in the middle of its marker`); }); };
            steady(start);
            const shows = async (k, what) => { const v = await look(); assert.deepEqual([v.current, v.bold], [[k], [k]], `${at}: ${what}`); for (const key of ['does', 'spot', 'fails']) assert(v.text.includes(spec.parts[k - 1][key]), `${at}: ${what} does not say "${key}"`); steady(v); assert(!(Math.abs(v.bar - start.bar) >= 1), `${at}: the buttons jump by ${v.bar - start.bar} px at ${what}`); return v; };
            for (let k = 1; k <= n; k++) { await marker(k).click(); await shows(k, 'a tap on marker ' + k); }
            for (let k = n; k >= 1; k--) { await row(k).focus(); await page.keyboard.press(k % 2 ? 'Enter' : 'Space'); await shows(k, 'a key on row ' + k); }
            if (spec.path) {
                await marker(spec.path[0]).click();
                for (let i = 1; i < spec.path.length; i++) { await press('Next').click(); const v = await shows(spec.path[i], 'step ' + (i + 1)); assert.equal(v.route, i, at + ': legs of the route'); }
                await press('Back').click(); await shows(spec.path[spec.path.length - 2], 'Back');
            }
            if (spec.quiz) {
                await press('Quiz me').click();
                for (let i = 0; i < n; i++) {
                    const q = await look(), k = spec.parts.findIndex(p => q.text.trim() === `Find the ${p.name}.`) + 1, wrong = k % n + 1;
                    assert(k && q.hidden, `${at}: question ${i + 1} is "${q.text}", names hidden: ${q.hidden}`);
                    if (!i) { await marker(wrong).click(); const v = await look(); assert(v.text.includes(`You chose the ${spec.parts[wrong - 1].name}. ${spec.parts[wrong - 1].spot}`), at + ': a wrong tap'); steady(v); }
                    await marker(k).click(); assert((await look()).text.includes(`Right. ${spec.parts[k - 1].does}`), at + ': a right tap');
                    await press('Next').click();
                }
                assert((await look()).text.startsWith(`You found ${n - 1} of ${n} on the first try.`), at + ': the score');
            }
            // Bring each button to the lower edge of the window, where the round next-lesson button floats.
            const covered = await box.evaluate(async e => {
                const pane = document.getElementById('content'), out = [];
                for (const b of e.querySelectorAll('button')) {
                    if (!b.offsetParent) continue;
                    pane.scrollBy({ top: b.getBoundingClientRect().bottom - innerHeight + 12, behavior: 'instant' });
                    await new Promise(done => setTimeout(() => requestAnimationFrame(() => setTimeout(done, 30)), 60));
                    const r = b.getBoundingClientRect();
                    for (const x of [r.left + 6, (r.left + r.right) / 2, r.right - 6]) if (!b.contains(document.elementFromPoint(x, (r.top + r.bottom) / 2))) out.push(b.textContent);
                }
                return [...new Set(out)];
            });
            assert.deepEqual(covered, [], at + ': something lies over a button');
            assert.deepEqual(errors, [], at + ': errors on the page');
            views++;
            await page.close();
        }
    } finally { await app.close(); }
    assert.equal(views, shown.length * 3, 'views');
    console.log(`Browser: ${shown.length} picture(s) at 390, 1043 and 1280 px: size, numbers, taps, keys, walk, quiz, nothing over a button.`);
}

module.exports = { creditFaults, recordFaults, RECORDS };
if (require.main === module) (async () => {
    process.chdir(ROOT);
    const bad = [], files = fs.readdirSync(path.join(ROOT, FOLDER)), shown = [];
    for (const name of files) recordFaults(name, RECORDS[name], fs.readFileSync(path.join(ROOT, FOLDER, name))).forEach(f => bad.push(`${name} ${f}`));
    Object.keys(RECORDS).filter(name => !files.includes(name)).forEach(name => bad.push(`${name} has a record and no file`));
    let lessons = 0, actions = 0;
    for (const dir of fs.readdirSync(path.join(ROOT, 'lessons'))) for (const f of fs.readdirSync(path.join(ROOT, 'lessons', dir))) {
        const file = `lessons/${dir}/${f}`, html = f.endsWith('.html') ? read(file) : '';
        lessons += !!html;
        if (!html.includes('assets/figures/grid') && !/\.parts\(/.test(html)) continue;
        const found = calls(html, file);
        lessonFaults(html, found).forEach(x => bad.push(file + ' ' + x));
        shown.push(...found.map(x => ({ file, ...x })));
    }
    if (lessons < 400) bad.push(`only ${lessons} lessons were read`);
    if (!shown.length) bad.push('no lesson uses GridArt.parts');
    bad.push(...styleFaults(STYLES));
    if (bad.length) { console.error(bad.join('\n') + `\nFAIL - ${bad.length} faults in the pictures with numbered parts.`); process.exit(1); }
    for (const { spec } of shown) { drawing(load(), spec); actions += operate(load(), spec); }
    const refused = planted(), missing = offline([...new Set(shown.map(x => x.spec.image))]);
    assert.deepEqual(missing, []);
    if (process.argv.includes('--browser')) await browser(shown);
    console.log(`PASS - ${files.length} pictures on record, ${shown.length} with numbered parts, ${actions} taps and clicks, ${refused} planted mistakes refused.`);
})().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
