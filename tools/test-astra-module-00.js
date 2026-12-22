#!/usr/bin/env node
// Keep the study desk tied to the real lesson catalogue, including lesson 27-0.
// Recheck the ranges against NCEES when adopting a new FE specification.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const globals = {window: {}};
vm.runInNewContext(read('assets/curriculum.js'), globals);
const catalogue = globals.window.CURRICULUM;
const source = read('assets/study.js');
new vm.Script(source);
const topics = JSON.parse(source.match(/const feSpec17=.*topics:(\[[\s\S]*?\n\])};/)[1]);
const links = JSON.parse(source.match(/const relatedFE=(\[[\s\S]*?\n\]);/)[1]);
const subjects = JSON.parse(source.match(/const subjectInfo=(.*);/)[1]);
const ranges = '11–17 4–6 4–6 5–8 4–6 11–17 5–8 5–8 7–11 8–12 4–6 6–9 5–8 4–6 8–12 5–8 4–6'.split(' ');
const answers = ['5 V', '3 s', 'Record the gap and escalate it', '$1,000', '4R',
    '8 V', '220 µs', '3 kHz', '−5', '6.65 kW', '+⅓', '0.1', '10 kHz',
    'Destination MAC address', '125 MHz', '65,536', 'Θ(log n)'];
assert.deepEqual(topics.map(topic => topic[1]), ranges);
assert.equal(links.length, topics.length);
for (const [i, [title, , , question, choices, correct, explanation]] of topics.entries()) {
    assert(question && explanation, title);
    assert.equal(choices.split('|')[correct], answers[i], title);
}
function checkLink(key, title) {
    const [moduleId, lessonId] = key.split(/[.-]/).map(Number);
    const lesson = catalogue.getLesson(moduleId, lessonId);
    assert(lesson, 'Missing study link ' + key);
    if (title) assert.equal(lesson.title, title, 'Stale lesson title at ' + key);
}
for (const key of links.flat()) checkLink(key);
assert(links.flat().includes('27.0'));
assert(subjects.length >= 18);
for (const subject of subjects) {
    for (const [key, title] of subject[3]) checkLink(key, title);
}
const cutoff = 1 / (2 * Math.PI * 10000 * 22e-9);
const gain = 1 / Math.hypot(1, 7000 / cutoff);
for (const result of [Math.round(cutoff) + ' Hz', Math.round(gain * 1000) + ' mV peak',
    (20 * Math.log10(gain)).toFixed(1).replace('-', '−') + ' dB']) {
    assert(source.includes(result), 'Check the FE sampling example for ' + result);
}
console.log('Checked %d FE topic ranges and answers, %d subject guides and their lesson links.', topics.length, subjects.length);
