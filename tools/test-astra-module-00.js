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

// Compare every setting with an independent sum or an actual iteration count.
const caseData = {};
for (const pattern of [/const caseControls=\{[\s\S]*?\n\};/, /function caseSettings\(stored\)\{[\s\S]*?\n\}/,
    /function costCase\(hours\)\{[\s\S]*?\n\}/, /function timingCase\(limit,delay\)\{[\s\S]*?\n\}/]) {
    vm.runInNewContext(source.match(pattern)[0], caseData);
}
assert(links.every(group => group.length > 0), 'An FE topic has lost its course links');
assert.equal(caseData.caseSettings({hours: -100}).hours, 4000);
assert.equal(caseData.caseSettings({delay: 0}).delay, 0);
for (let hours = 0; hours <= 8000; hours += 100) {
    let expected = -180;
    for (let year = 1; year <= 5; year++) expected += hours * 0.012 / (1.08 ** year);
    assert(Math.abs(caseData.costCase(hours).net - expected) < 1e-9);
}
for (const [limit, n] of [1, 16, 512, 1024, 1025, 2048].entries()) {
    let task = 18;
    for (let i = 1; i < n; i *= 2) task += 6;
    for (let delay = 0; delay <= 40; delay++) {
        assert.equal(caseData.timingCase(limit, delay).bound, task + delay);
    }
}
console.log('Verified 81 operating times and 246 timing budgets.');

// Optional end-to-end check in isolated browser contexts. Run with --browser,
// or --live to verify the deployment. Never touches the reader's profile.
async function checkHome(live) {
    const {chromium} = require('playwright');
    const channel = process.env.BROWSER_CHANNEL;
    const browser = await chromium.launch(channel ? {channel} : {});
    const base = live ? 'https://jfalvarez1.github.io/EE_Review/' : 'http://localhost/index.html';
    const root = path.resolve(__dirname, '..');
    try {
        for (const width of [390, 1043, 1280]) {
            const p = await browser.newPage({viewport: {width, height: 900}});
            const errors = [];
            p.on('pageerror', err => errors.push(err.message));
            p.setDefaultTimeout(12000);
            if (!live) await p.route('**/*', route => {
                const u = new URL(route.request().url());
                const file = path.resolve(root, '.' + u.pathname);
                if (u.origin !== 'http://localhost' || !file.startsWith(root + path.sep) ||
                    !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
                return route.fulfill({path: file});
            });
            const open = async (hash = '') => {
                await p.goto('about:blank');
                await p.goto(base + hash, {waitUntil: 'domcontentloaded'});
            };
            const home = async () => {
                await p.locator('.returning').waitFor();
                assert.equal(new URL(p.url()).hash, '');
                assert(await p.locator('[data-action="resume"]').isVisible());
                assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            };
            await open();
            await p.locator('.arrival17').waitFor();
            await open();
            await home();
            // Reproduce a returning reader whose last visit predates the goal chooser.
            await p.evaluate(() => {
                CourseStorage.clear();
                AD.setLastVisited('module-27/lesson-0');
                AD.toggleLessonDone(27, 0);
            });
            await open();
            await home();
            assert.match(await p.locator('.returning .current18 h2').innerText(), /^27\.0/);
            assert.match(await p.locator('.returning .current18 p').innerText(), /^1 of /);
            await p.reload({waitUntil: 'domcontentloaded'});
            await home();
            await p.locator('[data-action="resume"]').click();
            await p.locator('#lesson-content h2').filter({hasText: 'AC Power'}).first().waitFor();
            assert.equal(new URL(p.url()).hash, '#module-27/lesson-0');
            assert.equal(await p.locator('#mark-complete').innerText(), 'Mark Incomplete');
            await p.goBack();
            await home();
            await p.locator('[data-action="choose18-fe"]').click();
            await p.locator('.focus17').waitFor();
            await open('#study/fe/4');
            await p.locator('.fe-case > summary').click();
            await p.locator('#case-hours').press('Home');
            await p.locator('.case-result strong').filter({hasText: '$180.00 shortfall'}).waitFor();
            await p.locator('.home-link').click();
            await home();
            await open();
            await home();
            await p.locator('[data-action="resume"]').click();
            await p.locator('#case-hours').waitFor();
            assert.equal(await p.locator('#case-hours').inputValue(), '0');
            await open('#module-27/lesson-0');
            await p.locator('#lesson-content h2').filter({hasText: 'AC Power'}).first().waitFor();
            for (const view of ['#study/fe/4', '#study/ref']) {
                await open(view);
                const resources = p.locator('.exam-resources');
                await resources.waitFor();
                assert.equal(await resources.locator('a').first().getAttribute('href'),
                    'https://help.ncees.org/article/87-ncees-exam-reference-handbooks');
                assert.equal(await resources.locator('a').last().getAttribute('href'),
                    'https://account.ncees.org/reference-handbooks/');
                if (view.includes('/fe/')) await p.locator('.source17 summary').click();
                assert(await p.locator('.exam-guide a').isVisible());
                assert.equal(await p.locator('.exam-guide a').getAttribute('href'),
                    'https://ncees.org/exams/pe-exam/electrical-and-computer/');
                assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            }
            await open('#study/search');
            await p.locator('.efind input').fill('PE handbook');
            await p.locator('#eed-results button').first().click();
            await p.locator('.exam-resources').waitFor();
            assert.equal(new URL(p.url()).hash, '#study/ref');
            assert.deepEqual(errors, []);
            await p.close();
            console.log(width, 'px passed first visit, saved lesson, resume, history, FE, home and deep links');
        }
    } finally {
        await browser.close();
    }
}
if (process.argv.includes('--browser') || process.argv.includes('--live')) {
    checkHome(process.argv.includes('--live')).catch(e => { console.error(e); process.exitCode = 1; });
}
