#!/usr/bin/env node
'use strict';
/**
 * THE STANDING RULES FOR THE WORDS OF THE COURSE, AND FOR THE LESSON BEHIND EACH INTERVIEW CASE
 *
 * AGENTS.md lists the standing rules. Most of them have a check of their own. These did not:
 *
 *   1. American spelling, in the text and in the sentences of the scripts.
 *   2. No canned phrases ("pro tip", "it is worth noting", "understanding X is essential", "what bites you").
 *   3. No paragraph over 100 words, and no run of plain paragraphs over 320. Entries of a source list are exempt.
 *   4. No more dashes, semicolons, stock phrases ("that is the whole trick", "note how") and answers over 100 words
 *      than on record. New lessons have none. The record can only go down. The pages and scripts outside the lessons count too.
 *   5. The lesson behind an interview case teaches the topic of the case. Cases marked "open" still wait for it, and
 *      there can only be fewer of them. A term that fits many lessons says nothing, so it is refused.
 *   6. Every tool named in AGENTS.md exists, and the checks in its table run in the audit.
 *      Its list of browser parts names each script that has one, and counts them right.
 *
 *   node tools/check-course-rules.js            the gate
 *   node tools/check-course-rules.js --accept   lowers the record of rule 4 after a cleanup, never raises it
 */
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { literals, whole } = require('./script-sentences');
const ROOT = path.join(__dirname, '..'), RECORD = path.join(__dirname, 'fixtures', 'course-rules.json');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');

// ---------------------------------------------------------------- the words of a page
const ENTITY = { nbsp: ' ', mdash: '—', ndash: '–', minus: '−', amp: '&', lt: '<', gt: '>', quot: '"', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
const sign = name => ENTITY[name] ?? (/^#/.test(name) ? String.fromCodePoint(/^#x/i.test(name) ? parseInt(name.slice(2), 16) : +name.slice(1)) : 'x');
const plain = html => html.replace(/<\/?(?:sub|sup)\b[^>]*>/g, ' ').replace(/<[^>]*>/g, '').replace(/&([a-z]+\d*|#\d+|#x[\da-f]+);/gi, (all, name) => sign(name)).replace(/\\u(2014|2013|00a0)/g, (all, code) => String.fromCodePoint(parseInt(code, 16))).replace(/\s+/g, ' ');
const body = html => html.replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>|<(pre|code)\b[\s\S]*?<\/\1>/g, ' ');
const pageText = html => plain(body(html).replace(/<script\b[\s\S]*?<\/script>/g, ' ').replace(/<\/h\d>/g, ' ¦ ').replace(/<\/(?:p|li|td|th|div|summary|label|option|button|figcaption|dt|dd)>/g, ' \n').replace(/<br\s*\/?>/g, ' '));
const scripts = html => [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const scriptText = html => scripts(html).flatMap(whole).map(plain).join(' ¦ ');
// Words that a script writes into a drawing one at a time: text(86, 25, 'Serializer'), or a list of them: ['magnetize', 'demagnetize'].
const LIST = /\[\s*(?:(?:'[^'\\\n]*'|"[^"\\\n]*")\s*,?\s*)+\]/g;
const drawn = html => scripts(html).flatMap(js => [...js.matchAll(/\b(?:fillText|strokeText|text|label)\s*\((?:[^'"()]*,)?\s*(['"])([^'"\s\\]+)\1/g)].map(m => m[2]).concat([...js.matchAll(LIST)].flatMap(m => literals(m[0])).filter(w => !/[\s/]/.test(w)))).join(' ¦ ');
const labels = html => [...body(html).matchAll(/\b(?:alt|aria-label|title|placeholder)="([^"]*)"/g)].map(m => plain(m[1])).join(' ¦ ');

// ---------------------------------------------------------------- 1. spelling
const BRITISH = new RegExp('(?<![\\w#.$/-])(?:[a-z]+-|de|re|un)?(?:' + [
    'ageing|way round(?!-)|alumini?um(?<!aluminum)|acknowledgements?|analogues?|learnt|spelt|(?:channel|dial|equal|fuel|marshal|total|tunnel)l(?:ed|ing)|artefacts?|behaviours?|behavioural|cancell(?:ed|ing)|catalogue[ds]?|(?:centi|milli|kilo|micro|nano)?metres?|centred?|centres|colour\\w*|defence|draughts?|favour\\w*|fibres?|grey(?:ed|s|er)?|harbours?',
    'honour\\w*|judgement\\w*|label(?:led|ling)|level(?:led|ling)|licence[ds]?|litres?|maths|model(?:led|ling)|mould\\w*|neighbour\\w*|offence|practise[ds]?|practising|programmes?|sceptic\\w*|signalling|spanners?|sulphur\\w*|travell(?:ed|ing|er)|tyres?|vapours?',
    'analys(?:e|ed|er|ers|ing)|paralys(?:e|ed|ing)|whilst|manoeuvre\\w*|fulfils?|kerbs?|cheques?',
    '(?:author|carbon|central|character|common|critic|custom|digit|emphas|energ|equal|ferm|final|general|ideal|initial|internal|ion|linear|local|magnet|maxim|memor|minim|modern|neutral|normal|optim|organ|oxid|penal|polar|priorit|categor|crystall|discret|metall|parametr|quant|random|real|recogn|section|serial|special|stabil|standard|summar|symbol|synchron|synthes|util|vapor|visual)is(?:e|es|ed|er|ers|ing|ation|ations)'
].join('|') + ')(?![\\w$])', 'gi');
// Plural nouns and words that only look British. A file name of this repository keeps its spelling.
const FINE_WORD = /^(?:analyses|realism|organism|centred?(?=x)|minimis|ionis)$/i;
const FINE_NAME = /analyse-kicad-pcb/;

// ---------------------------------------------------------------- 2. canned phrases
const CANNED = /\b(?:pro[- ]tips?|note that(?! is)|worth noting|important to (?:note|remember|understand)|it should be noted|keep in mind|understanding [^.;:!?¦]{2,140}? (?:helps?|enables?|prevents?)|must master|master oscillator|(?:is|are) essential for|industry-sourced|crucial(?:ly)?|vital(?:ly)?|game.changer|(?:key )?takeaways?|in conclusion|in summary|to summarize|moreover|furthermore|additionally|leverag(?:e|es|ed|ing)|highest-leverage|seamless(?:ly)?|delv(?:e|es|ing)|utilize[sd]?|utilizing|unlock(?:s|ing)? (?:many|new|your|the (?:power|potential|secrets?))|unleash\w*|holistic|cutting[- ]edge|state[- ]of[- ]the[- ]art|supercharge\w*|deep[- ]dives?|dive (?:in|into|deeper)|when it comes to|plays? an? (?:vital|key|crucial|important) role|(?:in|into) the world of|look no further|here's the (?:thing|catch|kicker)|at its core|comprehensive|in today's|ever-evolving|a testament to|rest assured|embark\w*|journey|tapestry|not only [^.;]{3,60} but also|understanding [^.;:!?¦]{2,140}? (?:is|are) (?:absolutely )?(?:critical|essential|key|fundamental|important)|(?:choosing the right|proper|accurate) [^.;:!?¦]{2,60}? (?:is|are) (?:critical|essential|fundamental)|master(?:ing)? (?:the |these |scope|power|ADC|thermal|electromagnetic)[^.;¦]{3,60}|revolutioni\w+|countless|bridges? the gap|informed decisions?|optimal choices?|provides? insights?|invaluable|insidious|punch ?lines?|workhorses?|(?:design|layout|measurement|debug(?:ging)?|keysight|tektronix) tips?(?=:)|what bites you|(?:one|spec|limit|constraint) that (?:actually |will )?bites?|(?:the )?(?:whole )?lesson exists for)\b/gi;

// ---------------------------------------------------------------- 3. long passages
const LONGEST = 100, RUN = 320;
const count = html => (plain(html.replace(/\\\([\s\S]*?\\\)/g, ' x ')).match(/\S*[A-Za-z0-9]\S*/g) || []).length;
function passages(html) {
    const found = []; let run = 0;
    const text = html.replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<script\b[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '<figure>');
    for (const m of text.matchAll(/<(p|li|td|dd|div|blockquote)\b([^>]*)>((?:(?!<\/?(?:p|div|li|td|dd|ul|ol|table|h[1-6]|details|figure|blockquote)\b)[\s\S])*)<\/\1>|<(?:h[1-6]|ul|ol|table|figure|canvas|input|select|button|details|summary|div)\b/g)) {
        if (!m[1]) { run = 0; continue; }
        const n = count(m[3]); if (!n) continue; run = /^(?:p|div)$/.test(m[1]) ? run + n : 0;
        // A source with a note on what it was used for, <span class="from">, is reference material.
        if (n > LONGEST && !/class="from"/.test(m[3])) found.push(`${n} words in one paragraph: "${plain(m[3]).trim().slice(0, 70)}"`);
        if (run > RUN) { found.push(`${run} words of plain paragraphs in a row, up to "${plain(m[3]).trim().slice(0, 50)}"`); run = 0; }
    }
    return found;
}

// ---------------------------------------------------------------- 4. dashes, semicolons, stock phrases and long answers
// A lone dash is the sign for "no value yet". A short dash or a hyphen between two words does the work of a long one. CSS inside a string is not a sentence.
const DASH = /[^\s¦>]\s*—\s*(?=[^\s¦<])|[a-z]{3}[)”"]?\s+[–-]\s+(?=[a-z(“"])/g, SEMICOLON = /[^\s¦];\s+(?=[a-z0-9(“"])(?![\w-]+\s*:)/gi;
// Phrases that are fine once and a habit by now. The lessons still have many, so they are counted and not refused.
const STOCK = /\b(?:(?:the|its|their) (?:whole|entire) (?:trick|point|story|argument|game|idea|secret|reason|purpose|content|subject|derivation|mechanism|difference|diagnosis|job)|single most|difference between an? [^.;¦]{3,90}? that (?:works?|survives?|passes)\b[^.;¦]{0,50}? and\b|honest(?:ly|y)?|no amount of|not optional|worth (?:(?:knowing|seeing|internalizing|remembering|reading|watching|doing) (?:once|because|that|before|the)|stating|memorizing|carrying|separating|recognizing|having|keeping|saying)|real-world|note (?:the|how|it|what|where|which|also|this|these|they|you))\b/gi;
const KINDS = ['dashes between words', 'semicolons', 'stock phrases', 'answers over 100 words'], NONE = KINDS.map(() => 0);
const noMath = text => text.replace(/\\{1,2}\[[\s\S]*?\\{1,2}\]|\\{1,2}\([\s\S]*?\\{1,2}\)/g, 'x');
const marks = html => { const text = noMath([pageText(html), labels(html), scriptText(html)].join(' ¦ ')); return [DASH, SEMICOLON, STOCK].map(kind => (text.match(kind) || []).length).concat(scripts(html).flatMap(whole).filter(s => count(s) > LONGEST).length); };

function writing(name, html) {
    const all = [pageText(html), labels(html), scriptText(html), drawn(html)].join(' ¦ '), found = [];
    for (const m of all.matchAll(BRITISH)) { const near = all.slice(Math.max(0, m.index - 24), m.index + m[0].length + 18); if (!FINE_WORD.test(m[0]) && !FINE_NAME.test(near)) found.push(`${name}: British spelling "${m[0]}" in "${near.trim()}"`); }
    for (const m of all.matchAll(CANNED)) found.push(`${name}: canned phrase "${m[0]}" in "${all.slice(Math.max(0, m.index - 24), m.index + m[0].length + 24).trim()}"`);
    for (const p of passages(html)) found.push(`${name}: ${p}`);
    return found;
}

// ---------------------------------------------------------------- the rules find the faults they are for
const planted = (html, words) => { const found = writing('test', html); assert(found.length === 1 && words.test(found[0]), `planted mistake not found once: ${html.slice(0, 60)} → ${JSON.stringify(found)}`); };
planted('<p>The colour of the wire</p>', /British/); planted('<p>Analyse the loop</p>', /British/); planted('<p>a diode the wrong way round</p>', /British/); planted('<p>a normalised gain</p>', /British/); planted('<img alt="Two metres of cable">', /British/);
planted("<script>say('The behaviour changes')</script>", /British/); planted('<p>an aluminium case</p>', /British/); planted('<p>an over-equalised link</p>', /British/); planted("<script>draw({ label: 'Serialiser' })</script>", /British/);
planted('<p>Pro tip: check the pins</p>', /canned/); planted('<p>It is important to note the sign</p>', /canned/); planted("<script>x = 'Note that it drops'</script>", /canned/); planted('<p>This is crucial.</p>', /canned/);
planted('<p>Understanding the loop gain is essential for stable circuits.</p>', /canned/); planted('<p>Choosing the right capacitor is critical.</p>', /canned/); planted('<p>Mastering these skills helps.</p>', /canned/); planted('<h3>What bites you</h3>', /canned/); planted('<strong>Design Tip:</strong> keep it short', /canned/); planted("<script>x = 'the workhorse of power'</script>", /canned/);
planted('<p>The analogue input</p>', /British/); planted('<p>Prioritise the loop</p>', /British/); planted("<script>GridArt.text(86, 25, 'Serialiser')</script>", /British/); planted('<script>const links = ["charge","demagnetise"];</script>', /British/); planted('<p>Pro-tip: check it</p>', /canned/); planted('<p>It should be noted: it drops</p>', /canned/); planted("<script>x = 'It is worth ' +\n 'noting: it drops'</script>", /canned/);
planted('<div class="notice">' + 'word '.repeat(101) + '</div>', /101 words/); planted('<dl><dd>' + 'word '.repeat(101) + '</dd></dl>', /101 words/); planted(('<p>' + 'word '.repeat(90) + '</p><div></div>').repeat(4), /360 words/);
planted('<p>' + 'word '.repeat(101) + '</p>', /101 words/); planted(('<p>' + 'word '.repeat(90) + '</p>').repeat(4), /360 words/);
const clean = '<p>One way</p><p>Round-trip</p><p>An analysis of the center. The aluminum gauge is earthed. Two analyses agree, and the promised noise is precise. The proper value is 5 V. An accurate meter is on loan. A master clock drives the chain, and the tip is hot.</p><p>' + 'word '.repeat(100) + '</p><h3>x</h3><ul><li><span class="from">' + 'word '.repeat(150) + "</span></li></ul><script>const colour = 'grey', id = 'centre-line'; // the colour</script>";
assert.deepEqual(writing('test', clean), [], 'a wrong hit in clean text');
assert.deepEqual(literals("a = /'x/; // it's\nb = 'one two' + `p ${f('q r', { s: `t` })} u` /* 'v' */"), ['one two', 'q r', 't', 'p x u'], 'the strings of a script');
assert.deepEqual(marks('<p>one — two; three &mdash; four</p><b>—</b>'), [2, 1, 0, 0]); assert.deepEqual(marks("<script>s = 'color: red; width: 3px'; t = 'a \\u2014 b'</script>"), [1, 0, 0, 0]); assert.deepEqual(marks("<p>That is the whole trick. It is not optional.</p><script>s = 'the honest answer'</script>"), [0, 0, 3, 0]);
assert.deepEqual(marks('<p>slow – it settles, slow - it settles, slow &#8212; it settles, 5 – 7 V, x - y</p>'), [3, 0, 0, 0]); assert.deepEqual(marks('<p>It is 5 V; the load takes 2 A; 3 W are lost. 2 cm&sup2; of \\(a; b\\)</p>'), [0, 2, 0, 0]); assert.deepEqual(marks('<img alt="one — two"><p>Note how it drops.</p>'), [1, 0, 1, 0]);
assert.deepEqual(marks("<script>answer = '" + 'word '.repeat(60) + "' + '" + 'word '.repeat(60) + "'</script>"), [0, 0, 0, 1]);

// ---------------------------------------------------------------- the course
const accept = process.argv.includes('--accept'), faults = [], notes = [];
const record = JSON.parse(fs.readFileSync(RECORD, 'utf8')), now = {}; let lessons = 0;
function weigh(id, html) {
    const found = marks(html), old = record.marks[id] || NONE; if (found.some(Boolean)) now[id] = found;
    assert.equal(old.length, KINDS.length, id + ': the record needs one number for each kind');
    KINDS.forEach((kind, k) => { if (found[k] > old[k]) faults.push(`${id}: ${found[k]} ${kind}, ${old[k]} on record. New text has none`); });
    if (found.some((n, k) => n < old[k])) notes.push(id);
}
const pages = {};
for (const dir of fs.readdirSync(path.join(ROOT, 'lessons'))) for (const file of fs.readdirSync(path.join(ROOT, 'lessons', dir)).filter(f => f.endsWith('.html'))) {
    const html = read(`lessons/${dir}/${file}`), id = +dir.slice(7) + '-' + +file.slice(7, 9); lessons++;
    faults.push(...writing(id, html)); weigh(id, html);
    // The reading list names books and pages on a topic. That does not teach it.
    pages[id] = pageText(html.replace(/<h\d[^>]*>\s*(?:Sources?|References?|Further (?:reading|study))\b[\s\S]*?(?=<h\d|<script|$)/gi, ' ')) + ' ' + scriptText(html);
}
assert(lessons >= 588, `only ${lessons} lessons were read`);
for (const file of fs.readdirSync(path.join(ROOT, 'assets')).filter(f => f.endsWith('.js'))) { const html = `<script>${read('assets/' + file).replace(/<\/script>/g, '')}</script>`; faults.push(...writing('assets/' + file, html)); weigh('assets/' + file, html); }
for (const file of ['index.html', 'components.html']) { faults.push(...writing(file, read(file))); weigh(file, read(file)); }
for (const id of Object.keys(record.marks)) if (!now[id] && !notes.includes(id)) notes.push(id);
// The documents: spelling only. Code and addresses in them are not text.
for (const file of ['README.md', 'AGENTS.md', 'CONTRIBUTING.md', 'SECURITY.md', ...fs.readdirSync(path.join(ROOT, 'docs')).filter(f => f.endsWith('.md')).map(f => 'docs/' + f)]) for (const m of read(file).replace(/```[\s\S]*?```|`[^`]*`|\]\([^)]*\)|https?:\S+/g, ' ').matchAll(BRITISH)) if (!FINE_WORD.test(m[0])) faults.push(`${file}: British spelling "${m[0]}"`);

// ---------------------------------------------------------------- 5. interview cases
const sets = JSON.parse(read('assets/study.js').match(/const interviewSets=(\[[\s\S]*?\n\]);/)[1]), topics = { ...record.interviews }; let cases = 0; const open = [];
const MOST = 20, lacks = (terms, text) => terms.filter(t => !new RegExp(t, 'i').test(text));
for (const [title, link] of sets.flatMap(set => set[4])) {
    const entry = topics[title]; delete topics[title]; cases++;
    if (!entry) { faults.push(`interview case "${title}": tools/fixtures/course-rules.json has no terms for it. Name two that its lesson must teach`); continue; }
    const [m, l] = link.split('.');
    assert(entry.teaches.length >= 2, `"${title}": name at least two terms`);
    const missing = lacks(entry.teaches, pages[+m + '-' + +l]), fits = Object.values(pages).filter(text => !lacks(entry.teaches, text).length).length;
    if (fits > MOST) faults.push(`interview case "${title}": its terms ${entry.teaches.join(' and ')} fit ${fits} lessons. Name terms that belong to its topic`);
    if (entry.open) { open.push(title); if (!missing.length) faults.push(`interview case "${title}": lesson ${m}-${l} teaches it now. Remove "open"`); }
    else if (missing.length) faults.push(`interview case "${title}": lesson ${m}-${l} does not mention ${missing.join(' or ')}. Extend the lesson or link a better one`);
}
for (const title of Object.keys(topics)) faults.push(`tools/fixtures/course-rules.json names the interview case "${title}", which does not exist`);
assert.deepEqual(lacks(['GaN', 'dead time'], 'the dead time of a silicon switch'), ['GaN'], 'a lesson without the topic has to be found');
assert(cases >= 78, `only ${cases} interview cases were read`);
if (open.length > record.open.cases) faults.push(`${open.length} interview cases wait for their lesson, ${record.open.cases} on record. Extend the lesson, do not mark the case "open"`);
if (open.length < record.open.cases) notes.push('the open interview cases');

// ---------------------------------------------------------------- 6. the rules themselves
// Only the list of the audit counts, without its comments: a check that is commented out does not run.
const gating = text => { const list = text.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ''), from = list.indexOf('const GATING = ['); assert(from >= 0, 'tools/audit.js has no list GATING'); return list.slice(from, list.indexOf('\n];', from)); };
assert(!gating("const GATING = [\n    // ['a.js', 'x'],\n    ['b.js', 'y']\n];\n['c.js']").match(/a\.js|c\.js/), 'a check that is commented out does not count');
const rules = read('AGENTS.md'), audit = gating(read('tools/audit.js')), table = rules.split('\n').filter(line => /^\|/.test(line)).join('\n');
const named = [...new Set([...rules.matchAll(/tools\/([\w-]+\.(?:js|py))/g)].map(m => m[1]))], gates = [...new Set([...table.matchAll(/`((?:check|test|validate)-[\w-]+)`/g)].map(m => m[1]))];
for (const file of named) if (!fs.existsSync(path.join(__dirname, file))) faults.push(`AGENTS.md names tools/${file}, which does not exist`);
for (const gate of gates) if (!audit.includes(`'${gate}.js'`)) faults.push(`AGENTS.md says that ${gate} enforces a rule, but tools/audit.js does not run it`);
assert(gates.length >= 15, `the table of rules in AGENTS.md names only ${gates.length} checks`);
// The audit skips the browser parts, so a script that is not in this list is run by nobody.
const inWords = n => ['twenty', 'thirty', 'forty', 'fifty'][Math.floor(n / 10) - 2] + (n % 10 ? '-' + 'one two three four five six seven eight nine'.split(' ')[n % 10 - 1] : '');
const parts = fs.readdirSync(__dirname).filter(f => /^(?:test|check)-.*\.js$/.test(f) && /argv\.includes\('--browser'\)/.test(read('tools/' + f))), told = [...rules.matchAll(/`node tools\/([\w-]+\.js) --browser`/g)].map(m => m[1]);
for (const file of parts) if (!told.includes(file)) faults.push(`tools/${file} has a browser part that AGENTS.md does not list`);
for (const [i, file] of told.entries()) if (!parts.includes(file) || told.indexOf(file) !== i) faults.push(`AGENTS.md lists the browser part of tools/${file}, which has none or is listed twice`);
if (!rules.toLowerCase().includes(inWords(parts.length) + ' scripts have a second part') || !rules.includes('skip all ' + inWords(parts.length + 1) + ',')) faults.push(`AGENTS.md counts the browser parts wrong. There are ${inWords(parts.length)}, and ${inWords(parts.length + 1)} with the strict browser audit`);
// The table does not name the test of each lesson of Module 39, so nothing else would miss one.
for (const file of fs.readdirSync(__dirname).filter(f => /^test-music-.*\.js$/.test(f))) if (!audit.includes(`'${file}'`)) faults.push(`tools/${file} does not run in the audit`);

if (accept) {
    for (const id of Object.keys(record.marks)) { record.marks[id] = record.marks[id].map((n, k) => Math.min(n, (now[id] || NONE)[k])); if (!record.marks[id].some(Boolean)) delete record.marks[id]; }
    record.open.cases = Math.min(record.open.cases, open.length);
    const part = o => '{\n' + Object.entries(o).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n }';
    fs.writeFileSync(RECORD, '{\n' + Object.entries(record).map(([k, v]) => ` ${JSON.stringify(k)}: ${part(v)}`).join(',\n') + '\n}\n'); console.log(`Record lowered for ${notes.length} lessons.`);
} else if (notes.length) faults.push(`fewer dashes, semicolons, stock phrases, long answers or open cases than on record in ${notes.slice(0, 8).join(', ')}${notes.length > 8 ? ' …' : ''}. Keep the gain: node tools/check-course-rules.js --accept`);
if (faults.length) { for (const f of faults.slice(0, 60)) console.log('  ' + f); console.log(`FAIL - ${faults.length} breaches of the standing rules.`); process.exit(1); }
const total = Object.values(now).reduce((a, n) => a.map((x, k) => x + n[k]), NONE);
console.log(`PASS - ${lessons} lessons follow the rules for words. ${total[0]} old dashes, ${total[1]} old semicolons, ${total[2]} old stock phrases and ${total[3]} answers over 100 words are left. ${cases} interview cases, ${open.length} of them wait for their lesson. ${gates.length} checks in AGENTS.md run in the audit.`);
