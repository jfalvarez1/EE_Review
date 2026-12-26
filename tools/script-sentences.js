'use strict';
// The sentences inside the scripts of a lesson: questions, answers, hints, labels. Several checks read them.
const assert = require('node:assert/strict');

// Every string of a script, read character by character. The code inside ${…} is read as code, comments and regular expressions are skipped.
function literals(js) {
    const out = []; let i = 0, last = '';
    const string = quote => {
        let text = ''; i++;
        while (i < js.length && js[i] !== quote) {
            if (js[i] === '\\') { text += js.slice(i, i + 2); i += 2; }
            else if (quote === '`' && js[i] === '$' && js[i + 1] === '{') { text += 'x'; i += 2; code('}'); i++; }
            else text += js[i++];
        }
        i++; last = 'x'; out.push(text);
    };
    const code = end => {
        let depth = 0; last = '';
        while (i < js.length) {
            const c = js[i], d = js[i + 1];
            if (end && c === end && !depth) return;
            if (c === '/' && d === '/') { while (i < js.length && js[i] !== '\n') i++; }
            else if (c === '/' && d === '*') i = js.indexOf('*/', i) + 2;
            else if (c === '/' && /[(,=:[!&|?{};\n>]|^$/.test(last)) { let set = false; i++; while (js[i] !== '/' || set) { if (js[i] === '\\') i++; else if (js[i] === '[') set = true; else if (js[i] === ']') set = false; i++; } i++; last = 'x'; }
            else if (c === '"' || c === "'" || c === '`') string(c);
            else { if (c === '{') depth++; if (c === '}') depth--; if (!/\s/.test(c)) last = c; i++; }
        }
    };
    code(''); return out;
}
// The sentences of a script: strings that hold a space, and labels of one word. Ids and addresses are not read.
const sentences = js => literals(js).filter(s => /\s/.test(s.trim()) && !/^https?:/.test(s)).concat([...js.matchAll(/\b(?:label|sub|text|title|name|category)\s*:\s*(['"])([^'"\s\\]+)\1/g)].map(m => m[2]));
// The same, with the pieces that a script joins with + put together first, so that no sentence breaks in the middle.
const whole = js => sentences(js.replace(/(?<!\\)'\s*\+\s*'|(?<!\\)"\s*\+\s*"/g, ''));

assert.deepEqual(literals("say('a b' + `c ${f('d e')} g`); x = y / 2; // 'no'\nz = /'/;"), ['a b', 'd e', 'c x g']);
assert.deepEqual(whole("say('one ' +\n   'two', \"it's\" + \" three\")"), ['one two', "it's three"]);

module.exports = { literals, sentences, whole };
