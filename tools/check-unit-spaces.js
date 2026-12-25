#!/usr/bin/env node
'use strict';
/**
 * A SPACE BETWEEN A NUMBER AND ITS UNIT, AND NO MORE DIGITS THAN A READER CAN USE
 *
 * The course once mixed "10kΩ" and "10 kΩ". This finds the first kind in the text of the lessons, in the
 * strings of their scripts, in exercises.js and in curriculum.js, so that it does not come back.
 * Not seen: values inside formulas, <pre> and <code> (only formula boxes, <pre class="formulas">, are read),
 * whole seconds, hours and grams with one digit or none after the point (1s, 1000h, 400g), and "48V-to-1V".
 * Left alone: comments, code, regular expressions, C-rates (0.5C), cell counts (4S),
 * decades (1970s), names (4H-SiC), and the algebra listed in LESSONS and ONLY.
 *
 * Then every page is opened, and the text of its elements and the words of its charts are read, at the start,
 * with each slider at both ends and with every choice of a menu. PRINTS lists the algebra found there.
 *
 * 76 lessons print through a small helper named show(), with four digits unless the call asks for six.
 * Lessons 24-4, 24-6 and 24-7 have their own version (CHOSEN).
 *
 *   node tools/check-unit-spaces.js
 */
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const tree = path.join(__dirname, '..');
const BARE = 'kg|oz|[kMG]?bps|[kM]bit\\/s|[kMG]SPS|V|A|Ω|Hz|W|dB|dBm|dBV|dBc|dBi|mm|cm|nm|ppm|mil|VA|Vpp|Vrms|VAR|VAr|mAh|Ah|Wh|kWh|MS\\/s|kS\\/s|SPS|(?:°|&deg;|\\\\u00[bB]0)C';
// Both signs for micro count (µ and the Greek letter μ), and an ohm sign written as \u03a9 in a string.
const UNIT = `(?:[kMGTmµμunpf](?:Hz|V|A|Ω|\\\\u03[aA]9|W|F|H|s|S|J|C|VA|Vpp|Vrms|m)|\\\\u03[aA]9|${BARE})`;
const OMEGA = '(?:[kMGm]?&Omega;|&micro;(?:[AVFHsSWCJ]|m)\\b|&mu;(?:[AVFHsSWCJ]|m)\\b)';
// These letters mean other things too: all 1s, the 1970s, 4H-SiC, ±2g, a 10K resistor. As units they need a decimal point or two digits.
const SHORT = '(?<=\\.\\d+|\\d\\d)(?<!\\b\\d{4})s|(?<=\\.\\d+)[hg]|(?<!\\b[34])H(?!ex)|J|(?<=\\b(?:0|77|[23]\\d\\d))K';
// Before the number: no letter, digit, point or hash, and no entity that is a letter (&beta;1V). A minus, plus, ±, <, slash or bracket is fine, and so is a sign written as a code (the six characters \u2248).
const BEFORE = '(?:(?<=\\\\u[\\da-fA-F]{4})|(?<![\\w.#&$\\\\]|\\d,|[A-Za-z]-|&(?!(?:lt|gt|le|ge|asymp|minus|plusmn|times|nbsp|thinsp|ndash|mdash|rarr|larr|rArr|middot|radic|divide|sim|ldquo|quot);)[a-zA-Z]+;))';
const VALUE = new RegExp(`${BEFORE}(\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?)((?:${UNIT}|${SHORT})(?![\\w-]|&[a-zA-Z]+;?\\w)|${OMEGA})`, 'g');
// Algebra and names that only look like units, by lesson. 29-6 counts trace widths W, 26-6 the sampling frequency fs.
const LESSONS = ['25/11', '31/10', '31/13', '32/04', '32/06'], ALWAYS = /^87V$|^51-2A$|^2VA$/, ONLY = { '29/06': /^[235]W$/, '10/06': /^3W$/, '26/06': /^7fs$/, '09/02': /^200A$/, '20/09': /^2J$/, '27/06': /^2H$/, '29/01': /h$/, '29/03': /h$/, '29/04': /^2H$/, '31/12': /^(?:0\.7|0\.05|12)s$/, 'curriculum.js': /^2H$/ }, needed = new Set();
const exception = (lesson, value) => { if (!ONLY[lesson]?.test(value)) return false; needed.add(lesson); return true; };
const SPAN = new RegExp('(?<![\\w.])(\\d[\\d.]*)((?:[kMmµnp]?(?:Hz|V|A|W|Ω)))-(\\d[\\d.]*)((?:[kMmµnp]?(?:Hz|V|A|W|Ω)))(?![\\w-])', 'g');
const report = [];
const note = (where, before, after) => { if (before !== after) report.push([where, before, after]); };
const around = (s, i, n) => s.slice(Math.max(0, i - 28), i + n + 14).replace(/\s+/g, ' ');

// A symbol with a subscript is no unit: 2V<sub>T</sub> is two times V_T. With pp, pk, rms or DC below it, it is one.
const symbol = after => /^<sub>(?!(?:pp|pk|p-p|rms|RMS|DC)<)/.test(after || "");
function values(text, gap, where, after) {
    text = text.replace(SPAN, (all, a, ua, b, ub, at) => { const now = a + gap + ua + ' to ' + b + gap + ub; note(where, around(text, at, all.length), now); return now; });
    const lesson = where.split(' ')[0]; if (LESSONS.includes(lesson)) return text;
    // The other way round: algebra from ONLY must not turn into a unit. 2H is twice the inertia constant, 2 H would be two henry.
    if (ONLY[lesson]) for (const m of text.matchAll(/(?<![\w.])(\d[\d.]*)(?:&nbsp;|\u00a0| )([A-Za-z]{1,2})(?![\w])/g)) if (ONLY[lesson].test(m[1] + m[2])) note(where, around(text, m.index, m[0].length), m[1] + m[2] + ' (algebra, no unit)');
    return text.replace(VALUE, (all, number, unit, at) => { if (ALWAYS.test(all) || text.slice(at - 3, at) === '51-' || exception(lesson, all) || (at + all.length === text.length && symbol(after))) return all; note(where, around(text, at, all.length), number + gap + unit); return number + gap + unit; });
}
function html(text, where) {
    // Text between tags only. Code, preformatted text and formulas stay.
    let skip = 0; const TAIL = new RegExp(`^(${UNIT})(?![\\w(.-]|&[a-zA-Z]+;?\\w)`);
    return text.split(/(<!--[\s\S]*?-->|<[a-zA-Z/][^>]*>|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$)/).map((part, i, all) => {
        if (i % 2) { part = part.replace(/^(<input\b[^>]*\bvalue=")(\d[^"]*)/, (all, head, value) => head + values(value, ' ', where + ' field')); if (/^<(code|pre|style|textarea|kbd|sub)\b/i.test(part)) skip++; else if (/^<\/(code|pre|style|textarea|kbd|sub)>/i.test(part)) skip--; if (/^<pre class="formulas"/.test(part)) skip--; if (part === '</pre>' && skip < 0) skip = 0; return part; }
        // A number in its own tag: <span id="x">12</span>V.
        if (!skip && /^<\/(span|strong|em|b|output)>$/.test(all[i - 1] || '') && /(?:^|[^\w.])\d[\d,.]*$/.test(all[i - 2] || '')) part = part.replace(TAIL, (u, unit) => { note(where + ' label', all[i - 2] + all[i - 1] + part.slice(0, 20), '&nbsp;' + unit); return '&nbsp;' + unit; });
        return skip > 0 ? part : values(part, '&nbsp;', where + ' text', (all[i + 1] || '') + (all[i + 2] || '') + '<');
    }).join('');
}
// Splits a script into code, comments, regular expressions and strings.
function strings(js, change) {
    let out = '', i = 0, last = '';
    const take = n => { out += js.slice(i, i + n); i += n; };
    const string = quote => {
        let j = i + 1, piece = '', parts = []; const flush = () => { parts.push(change(piece, quote)); piece = ''; };
        while (j < js.length && js[j] !== quote) {
            if (js[j] === '\\') { piece += js.slice(j, j + 2); j += 2; }
            else if (quote === '`' && js[j] === '$' && js[j + 1] === '{') {
                flush(); let depth = 1, k = j + 2; const start = k;
                while (k < js.length && depth) { if ('\'"`'.includes(js[k])) { const q = js[k++]; while (js[k] !== q) k += js[k] === '\\' ? 2 : 1; } else if (js[k] === '{') depth++; else if (js[k] === '}') depth--; k++; }
                parts.push('${' + strings(js.slice(start, k - 1), change) + '}'); piece = '\u0000'; j = k;
            } else piece += js[j++];
        }
        flush(); out += quote + parts.join('').replace(/\u0000/g, '') + quote; i = j + 1; last = 'x';
    };
    while (i < js.length) {
        const c = js[i], d = js[i + 1];
        if (c === '/' && d === '/') take((js.indexOf('\n', i) + 1 || js.length + 1) - 1 - i || 1);
        else if (c === '/' && d === '*') take(js.indexOf('*/', i) + 2 - i);
        else if (c === '/' && /[(,=:[!&|?{};\n]|^$/.test(last)) { let j = i + 1, set = false; while (js[j] !== '/' || set) { if (js[j] === '\\') j++; else if (js[j] === '[') set = true; else if (js[j] === ']') set = false; j++; } take(j + 1 - i); last = 'x'; }
        else if (c === '\'' || c === '"' || c === '`') string(c);
        else { if (!/\s/.test(c)) last = c; take(1); }
    }
    return out;
}
const START = new RegExp(`^(\u0000?)(${UNIT})(?![\\w(.-])`);
function script(js, where) {
    return strings(js, (piece, quote) => {
        // A unit right after a printed number: ${x}V and x.toFixed(1) + 'V'.
        let s = piece.replace(START, (all, mark, unit, at) => {
            if (!mark) return all; note(where + ' after ${}', all.replace('\u0000', '}') + piece.slice(all.length, all.length + 20), ' ' + unit); return mark + ' ' + unit;
        });
        if (/<\w/.test(s)) s = s.split(/(<[a-zA-Z/][^>]*>)/).map((p, i, all) => i % 2 ? p : values(p, ' ', where + ' string', (all[i + 1] || '') + (all[i + 2] || '') + '<')).join(''); else s = values(s, ' ', where + ' string');
        return s;
    }).replace(new RegExp(`(\\)|[\\w\\]])(\\s*\\+\\s*)(['"])(${UNIT})(?![\\w(.-])`, 'g'), (all, a, plus, quote, unit, at, whole) => { if (unit === 'A' && /^ [\w]/.test(whole.slice(at + all.length))) return all; note(where + ' after +', around(whole, at, all.length + 8), quote + ' ' + unit); return a + plus + quote + ' ' + unit; });
}
// The rule has to find the fault it is for, and nothing else.
const found = (text, kind) => { report.length = 0; (kind === 'script' ? script : html)(text, '00/00'); return report.length; };
for (const text of ['A 10kΩ resistor', 'R = 4.7k&Omega;', 'at 100kHz.', '±5V', 'a 3V-5V supply', '<td>20mA</td>', 'gain of 20dB', '2V<sub>pp</sub>', '<strong>5V</strong>', 'at 25°C', 'up to 85&deg;C', '40°C/W', '<p>below fL < 20Hz</p>', 'I = 6.67&nbsp;W/5V', 'a ripple &lt;20mV', '&plusmn;15V supplies', 'VCC: <span id="x">12</span>V', '<pre class="formulas">Rs = 20mΩ</pre>', 'after 0.02s', 'at 300K', '1.44J', 'L = 10H', 'copper 2oz', '100Mbps']) assert.equal(found(text), 1, 'not found: ' + text);
for (const text of ['A 10&nbsp;kΩ resistor', '10 kΩ', 'charge at 0.5C', 'a 4S pack', 'the 1970s', '4H-SiC', '<code>10kHz</code>', '\\(5V\\)', 'a 2N3904', '100k', '2V<sub>T</sub>', 'about 2V<sub>ov</sub> + 1&nbsp;V', '25&nbsp;°C', 'a 45° angle', '10&nbsp;ppm/°C', '&beta;1V', '<pre>5V</pre>', 'all 1s', 'a &plusmn;2g sensor', 'a 10K resistor', 'an 0201s row', '<strong>2</strong> V']) assert.equal(found(text), 0, 'wrong hit: ' + text);
for (const text of ["say('It takes 5ms')", "x.toFixed(1) + 'V'", 'say(`${x}mA`)', "t + '°C'", "say('at 25\\u00b0C')"]) assert.equal(found(text, 'script'), 1, 'not found: ' + text);
for (const text of ["say('It takes 5 ms')", "x.toFixed(1) + ' V'", '/10kΩ/.test(x)', '// 10kΩ', "'M' + x + ' ' + y"]) assert.equal(found(text, 'script'), 0, 'wrong hit: ' + text);
report.length = 0;
let files = 0; const products = [], percents = [];
for (const dir of fs.readdirSync(path.join(tree, 'lessons'))) for (const f of fs.readdirSync(path.join(tree, 'lessons', dir)).filter(f => f.endsWith('.html'))) {
    const old = fs.readFileSync(path.join(tree, 'lessons', dir, f), 'utf8'), where = dir.slice(7) + '/' + f.slice(7, 9);
    old.split(/(<script\b[^>]*>[\s\S]*?<\/script>)/).map((part, i) => {
        if (i % 2 === 0) return html(part, where);
        const m = /^(<script\b[^>]*>)([\s\S]*)(<\/script>)$/.exec(part); return /type="(?!text\/javascript|module)/.test(m[1]) ? part : m[1] + script(m[2], where) + m[3];
    });
    // The other way round: 24V<sub>T</sub> is a product. With the space of a value it would read as 24 volts.
    for (const m of old.matchAll(/\d&nbsp;[VIRP]<sub>(?!(?:pp|pk|p-p|rms|RMS|DC|AC|DD)<)[^<]*<\/sub>/g)) products.push(where + ': ' + m[0]);
    // Percent signs stay close to their number.
    for (const m of old.replace(/<script\b[\s\S]*?<\/script>|<[a-zA-Z/][^>]*>/g, '\n').matchAll(/.{0,20}\d(?:&nbsp;| )%/g)) percents.push(where + ': ' + m[0]);
    files++;
}
assert.deepEqual(percents, [], 'a space before a percent sign');
assert.deepEqual(products, [], 'a product is written like a value');
for (const f of ['exercises.js', 'curriculum.js']) { script(fs.readFileSync(path.join(tree, 'assets', f), 'utf8'), f); files++; }
if (report.length) {
    for (const [where, text, now] of report.slice(0, 60)) console.log(`  ${where}: "${text}" should have "${now.replace('&nbsp;', ' ')}"`);
    console.log(`FAIL - ${report.length} values without a space before the unit.`); process.exit(1);
}
assert(files > 500, 'only ' + files + ' files were read');

const PRINTS = { '31/10': /\dV (?:\+|=|and)/, '31/13': /4A\/\(nπ\)/, '32/06': /4A \+ 2B/ };
const SHOWN = new RegExp(VALUE.source, 'g');
const { render } = require('./test-diagram-geometry.js'), { SHOW } = require('./validate-schematics.js');
// Three lessons choose the digits of each value themselves.
const CHOSEN = ['module-24/lesson-04.html', 'module-24/lesson-06.html', 'module-24/lesson-07.html'];
let shows = 0; const own = [];
for (const dir of fs.readdirSync(path.join(tree, 'lessons'))) for (const f of fs.readdirSync(path.join(tree, 'lessons', dir))) { const src = fs.readFileSync(path.join(tree, 'lessons', dir, f), 'utf8'); if (/\bshow = \(id, x, unit/.test(src)) { shows++; if (!src.includes(SHOW)) own.push(dir + '/' + f); } }
assert.deepEqual(own.sort(), CHOSEN, 'show() with another number of digits'); assert(shows >= 76, 'only ' + shows + ' lessons with show()');
const glued = new Map(), allowed = new Set(); let pages = 0, looks = 0;
// A reading that should be zero must not print what the computer leaves over, such as 6.123e-17.
const scan = (where, id, text) => { const left = /.{0,24}\de-1\d\b.{0,8}/.exec(text); if (left && !glued.has(where + id)) glued.set(where + id, '  ' + where + ' #' + id + ': a residue of the calculation, ' + left[0]); const percent = /.{0,24}\d(?:&nbsp;|\u00a0| )%/.exec(text); if (percent && !glued.has(where + id)) glued.set(where + id, '  ' + where + ' #' + id + ': a space before the percent sign, ' + percent[0]); for (const m of text.matchAll(SHOWN)) { const near = text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 14).replace(/\s+/g, ' '); if (exception(where, m[0])) continue; if (PRINTS[where] && PRINTS[where].test(near)) allowed.add(where); else if (!glued.has(where + id)) glued.set(where + id, `  ${where} #${id}: "${near}"`); } };
for (const dir of fs.readdirSync(path.join(tree, 'lessons'))) for (const f of fs.readdirSync(path.join(tree, 'lessons', dir)).filter(f => f.endsWith('.html'))) {
    const src = fs.readFileSync(path.join(tree, 'lessons', dir, f), 'utf8'), where = dir.slice(7) + '/' + f.slice(7, 9); if (!src.includes('<script')) continue;
    const page = render('lessons/' + dir + '/' + f), ids = [...src.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]), get = id => page.document.getElementById(id); pages++;
    const look = () => { looks++; for (const id of ids) { const el = get(id); if (!el) continue; scan(where, id, String(el.innerHTML || '').replace(/<sub>(?!(?:pp|pk|p-p|rms|RMS|DC)<)/g, '_').replace(/<[^>]+>/g, ' ')); scan(where, id, String(el.textContent || '')); if (el.getContext) for (const o of el.getContext('2d').operations) if (o.startsWith('fillText(')) scan(where, id, o.slice(9)); } };
    const put = (el, value) => { el.value = value; for (const kind of ['input', 'change']) for (const fn of (el._listeners && el._listeners.get(kind)) || []) fn({ target: el }); };
    look();
    for (const [tag] of src.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) { const has = n => (new RegExp('\\b' + n + '="([^"]*)"').exec(tag) || [])[1], el = has('id') && get(has('id')); if (!el) continue; const home = el.value; for (const v of [has('min'), has('max')]) if (v !== undefined) { put(el, v); look(); } put(el, home); }
    for (const [, tag, inner] of src.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/g)) { const id = (/\bid="([^"]+)"/.exec(tag) || [])[1], el = id && get(id); if (!el) continue; const home = el.value; for (const m of inner.matchAll(/<option\b[^>]*\bvalue="([^"]*)"/g)) { put(el, m[1]); look(); } put(el, home); }
}
assert.deepEqual([...glued.values()], [], 'printed values without a space before the unit, or with a residue');
assert.deepEqual([...allowed].sort(), Object.keys(PRINTS).sort(), 'listed as algebra, but nothing there prints it');
assert.deepEqual([...needed].sort(), Object.keys(ONLY).sort(), 'listed in ONLY, but the lesson no longer has it: did its algebra turn into a unit?');
assert(pages > 480 && looks > 4000, `only ${pages} pages in ${looks} looks`);
// Two close values beside their difference need six digits, or the difference does not follow from them.
const PARTS = { G: 1e9, M: 1e6, k: 1e3, m: 1e-3, 'µ': 1e-6, n: 1e-9 }, SUMS = [['module-08/lesson-09', { 'cp-cfly': 4.4 }, 'ideal', 'loaded', 'drop'], ['module-26/lesson-03', { 'ct-n': 75 }, 'shared', 'idle', 'delta'], ['module-26/lesson-09', { 'temp-bias': 80 }, 'spread', 'target', 'gap']];
const reader = (lesson, sets) => {
    const page = render('lessons/' + lesson + '.html');
    for (const id in sets) { const el = page.document.getElementById(id); el.value = String(sets[id]); for (const fn of el._listeners.get('input')) fn({ target: el }); }
    return id => { const m = /^(-?[\d.]+)[ \u00a0]([GMkmµn]?)V/.exec(page.document.getElementById(id).textContent); assert(m, lesson + ' ' + id); return m[1] * (PARTS[m[2]] || 1); };
};
const agree = (lesson, a, b, c) => assert(Math.abs(a - b - c) < 0.01 * Math.abs(c), `${lesson}: ${a} V minus ${b} V is not ${c} V`);
for (const [lesson, sets, a, b, c] of SUMS) { const volts = reader(lesson, sets); agree(lesson, volts(a), volts(b), volts(c)); }
{ const volts = reader('module-24/lesson-01', { 'rp-vin': 12, 'rp-iload': 0.1 }); agree('24-1', 12, volts('delivered'), volts('drop')); }
{ const volts = reader('module-23/lesson-03', { 'sup-vth': 2.9, 'sup-hyst': 0.5 }); agree('23-3', volts('rising'), 2.9, volts('width')); }
{ const [cold, hot] = [-40, 125].map(t => reader('module-08/lesson-02', { 'bg-temp': t })); agree('8-2', hot('ref'), cold('ref'), hot('span')); }
{ const volts = reader('module-18/lesson-07', { 'bridge-strain': 1000 }); agree('18-7', volts('common'), 2.5, 0.0025); }
console.log(`No value without a space before its unit in ${files} files, nor in what ${pages} pages print at ${looks} settings of their controls.`);
