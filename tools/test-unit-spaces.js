#!/usr/bin/env node
'use strict';
/**
 * A VALUE STAYS ON ONE LINE WITH ITS UNIT
 *
 * assets/unit-spaces.js turns the space between a number and its unit into a
 * non-breaking space. This test tries its rule on single sentences and then on
 * every lesson, also on the text in the scripts. It has a list of units of its
 * own, and it stops at an unknown unit with a slash, a Greek letter or a capital
 * in second place. It cannot find a unit that looks like a word, such as baud.
 * The browser audit measures the lines on the page.
 */
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const { join, arrow } = require('../assets/unit-spaces.js');

// ~ stands for the non-breaking space.
for (const [text, want] of [
    ['R = 50 Ω here', 'R = 50~Ω here'], ['4.7 kΩ and 10 nF', '4.7~kΩ and 10~nF'], ['at 25 °C', 'at 25~°C'], ['1 + 1 + 1 µF', '1 + 1 + 1~µF'],
    ['5 nV/√Hz', '5~nV/√Hz'], ['2 V/µs, 3 dBm', '2~V/µs, 3~dBm'], ['10\n    kHz', '10~kHz'], ['24 bits', '24~bits'], ['±30 cents or 1 cent', '±30~cents or 1~cent'], ['265 µS, 635 μS', '265~µS, 635~μS'], ['½ W', '½~W'], ['5 A.', '5~A.'],
    ['1 GSa/s, 62.8 krad/s', '1~GSa/s, 62.8~krad/s'], ['133 KB', '133~KB'], ['8 cal/cm², 1 lb/ft', '8~cal/cm², 1~lb/ft'], ['12 inches', '12~inches'], ['50 ohms, 10 kohm', '50~ohms, 10~kohm'], ['25.6 GBd at 0.5 UI', '25.6~GBd at 0.5~UI'], ['115200 baud, 48 MIPS, 5 mL', '115200~baud, 48~MIPS, 5~mL'], ['6 in/ns, 6 in two', '6~in/ns, 6 in two'],
    ['5 mm × 3 mm', '5~mm × 3~mm'], ['1.6 pu', '1.6~pu'], ['5 more', '5 more'], ['3 steps', '3 steps'], ['2 Values', '2 Values'], ['in 1995 Shannon', 'in 1995 Shannon'],
    ['\\(5 V\\) or 5 V', '\\(5 V\\) or 5~V'], ['\\[ 10 kHz \\]', '\\[ 10 kHz \\]'], ['$$2 A$$', '$$2 A$$'], ['3 × 4 = 12', '3 × 4 = 12'], ['no number V', 'no number V']
]) assert.equal(join(text).replace(/\u00a0/g, '~').replace(/\u2060/g, ''), want, JSON.stringify(text));
assert.equal(join(join('50 Ω')), join('50 Ω'), 'a second pass changes nothing');
// The menu search has to find each title as a reader types it, although the page has changed its spaces and hyphens.
{
    const source = require('fs').readFileSync(require('path').join(__dirname, '../assets/curriculum.js'), 'utf8');
    const search = /const plain = (text => .+);/.exec(source), titles = [...source.matchAll(/^\s+title: '((?:[^'\\]|\\.)*)'/gm)].map(m => m[1].replace(/\\(.)/g, '$1'));
    assert(search && titles.length > 500, 'the menu search or the titles were not found');
    const missed = code => { const plain = new Function('return ' + code)(); return titles.filter(t => plain(join(t)) !== t.toLowerCase().replace(/\s+/g, ' ').trim()); };
    assert.deepEqual(missed(search[1]), [], 'the menu search does not find these titles');
    assert(missed(search[1].replace(".replace(/\\u2060/g, '')", '')).length >= 2, 'a search that trips over the invisible mark was accepted');
}
// A browser may end a line after a slash when a Greek letter or a root follows. _ stands for the mark that forbids it.
for (const [text, want] of [['Slew rate (V/µs)', 'Slew rate (V/_µs)'], ['5 nV/√Hz', '5~nV/_√Hz'], ['100 A/μs', '100~A/_μs'], ['3 V/s and/or', '3~V/s and/or'], ['\\(V/µ\\)', '\\(V/µ\\)'],
    ['See Lesson 32-5.', 'See Lesson 32-_5.'], ['Industrial 4-20 mA Loop', 'Industrial 4-_20~mA Loop'], ['Lessons 20-15 and 20-16', 'Lessons 20-_15 and 20-_16'], ['a 2-input gate', 'a 2-input gate'],
    ['a TO-92 or a SOT-23-5 package', 'a TO-_92 or a SOT-_23-_5 package'], ['PDIP-8 and SOIC-8', 'PDIP-_8 and SOIC-_8'], ['a TO-DO list of 3', 'a TO-DO list of 3'], ['AUTO-2 mode', 'AUTO-2 mode'], ['\\(3-2\\)', '\\(3-2\\)']]) {
    assert.equal(join(text).replace(/\u00a0/g, '~').replace(/\u2060/g, '_'), want, JSON.stringify(text));
    assert.equal(join(join(text)), join(text), 'a second pass changes nothing in ' + text);
}

// The C arrow of short code must not break after its hyphen. Listings and long code may.
for (const [textContent, listing, want] of [['SCB->AIRCR', null, 'nowrap'], ['a - b', null, undefined], ['SCB->AIRCR', {}, undefined], ['p->' + 'x'.repeat(40), null, undefined]]) {
    const code = { textContent, style: {}, closest: () => listing };
    arrow(code);
    assert.equal(code.style.whiteSpace, want, textContent);
}

// Every value in the lessons, found with another list of units.
const VALUE = /\d\s+((?:[kMGTmµμunpf]?(?:V|A|Ω|[Oo]hms?|Hz|W|F|H|s|S|J|m|g|VA|VAR|Wh|Ah|bps|Bd|SPS|C|T|rad)|°C|dB[a-zA-Z]*|ppm|mil|oz|LSBs?|bits?|pu|ft|KB|aF|UI|FIT|cents?|AWG|inch(?:es)?|lbs?|lm|lux|psi|pf)(?![A-Za-z0-9]))/g;
// A slash, a Greek letter or a capital in second place looks like a unit. These are known and are none.
const LOOKS = /\d\s+((?:[A-Za-z]*[Ωµμ°√²³][A-Za-zΩµμ°√²³/]*|[A-Za-z]+\/[A-Za-z√]+|[A-Za-z][A-Z][a-z]?)(?![A-Za-z0-9]))/g, NO_UNIT = new Set('RC NC VT UL US DC HS IC ICs IB CT CTs PTs TQ CM FB √'.split(' '));
const letters = { '&deg;': '°', '&Omega;': 'Ω', '&micro;': 'µ', '&mu;': 'μ', '&nbsp;': '\u00a0', '&minus;': '−' };
let values = 0; const left = [];
for (const module of fs.readdirSync(path.join(root, 'lessons'))) for (const lesson of fs.readdirSync(path.join(root, 'lessons', module))) {
    if (!lesson.endsWith('.html')) continue;
    const strings = (all, code) => [...code.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)].map(s => '<x>' + s[2]).join('') + '<x>';
    const html = read('lessons/' + module + '/' + lesson).replace(/<(style|svg|pre|code|textarea|option)\b[\s\S]*?<\/\1>/g, '<x>').replace(/<script\b[^>]*>([\s\S]*?)<\/script>/g, strings).replace(/&\w+;/g, e => letters[e] || e);
    for (const part of html.split(/<[^>]*>/)) {
        const plain = part.replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$/g, ' ');
        values += [...plain.matchAll(VALUE)].length;
        const joined = join(plain);
        for (const m of [...joined.matchAll(VALUE), ...joined.matchAll(LOOKS)]) if (!/\u00a0/.test(m[0]) && !NO_UNIT.has(m[1])) left.push(module.slice(7) + '-' + lesson.slice(7, -5) + ': ' + m[0].replace(/\s+/g, ' '));
    }
}
assert(values > 9000, 'only ' + values + ' values found in the lessons');
assert.deepEqual(left.slice(0, 10), [], left.length + ' values can still split. Add a new unit to assets/unit-spaces.js, and a word that is no unit to NO_UNIT here');

// The page must load it, before the scripts that write text, and the lesson loader must use it.
const page = read('index.html');
assert(page.includes('assets/unit-spaces.js') && page.indexOf('assets/unit-spaces.js') < page.indexOf('assets/curriculum.js'), 'index.html does not load it');
assert(/UnitSpaces\.run\(content\);\s+this\.returnToPlace\(content\)/.test(read('assets/curriculum.js')), 'the lesson loader does not use it');
assert(read('tools/build-standalone.js').includes("'assets/unit-spaces.js'"), 'the single-file copy leaves it out');
console.log('PASS - ' + values + ' values in the lessons stay on one line with their unit.');
