#!/usr/bin/env node
'use strict';

// Optional Playwright sweep. Run from the repository root with Chromium or
// BROWSER_CHANNEL=msedge. Writes JSON to stdout, diagnostics to stderr.
// Example: node tools/figure-browser-audit.js 03 06. Omit numbers for all.
// A label intersection is a review candidate. Canvas pixels need visual review.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const root = process.cwd();
const wanted = process.argv.slice(2).map(Number);
const queue = [];
for (const dir of fs.readdirSync('lessons').filter(d => /^module-\d+$/.test(d))) {
    const m = Number(dir.split('-')[1]);
    if (wanted.length && !wanted.includes(m)) continue;
    for (const file of fs.readdirSync('lessons/'+dir)) {
        const match = /^lesson-(\d+)\.html$/.exec(file);
        if (match) queue.push([m, Number(match[1])]);
    }
}
if (!queue.length) throw Error('No matching lessons');

function inspect() {
    const root = document.querySelector('.lesson-content'), problems = [];
    let checked = 0;
    for (const e of root.querySelectorAll('svg,canvas')) {
        if (e.parentNode.closest('svg')) continue;
        const b = e.getBoundingClientRect();
        if (b.width < 55 || b.height < 30) continue;
        const name = e.id || e.parentNode.closest('[id]')?.id || e.getAttribute('aria-label')?.slice(0,30) || 'fig'+checked;
        checked++;
        if (b.right > innerWidth + 2 || b.left < -2) {
            let parent = e.parentElement;
            while (parent && parent !== root && !/scroll|auto/.test(getComputedStyle(parent).overflowX))
                parent = parent.parentElement;
            problems.push([name, parent && parent !== root ? 'scroll' : 'outside', Math.round(b.left), Math.round(b.right)]);
        }
        const labels = [];
        for (const a of e.querySelectorAll('text')) {
            const box = a.getBoundingClientRect(), matrix = a.getScreenCTM();
            if (!box.width || !box.height || !matrix || getComputedStyle(a).visibility === 'hidden') continue;
            const size = parseFloat(getComputedStyle(a).fontSize) * Math.hypot(matrix.c, matrix.d);
            labels.push({box, size, text:a.textContent.slice(0,60)});
        }
        if (!labels.length) continue;
        const min = Math.min(...labels.map(t=>t.size));
        if (min < 10.8) problems.push([name,'small', +min.toFixed(1)]);
        for (const [j,{box:c, text}] of labels.entries()) {
            if (c.left < b.left-1.5 || c.right > b.right+1.5 || c.top < b.top-3 || c.bottom > b.bottom+3)
                problems.push([name, 'label edge', text]);
            for (let k=0; k<j; k++) {
                const d = labels[k].box;
                const dx = Math.min(c.right,d.right) - Math.max(c.left,d.left);
                const dy = Math.min(c.bottom,d.bottom) - Math.max(c.top,d.top);
                if (dx>3 && dy>4) problems.push([name, 'overlap', text, labels[k].text]);
            }
        }
    }
    return {checked, problems, title:root.querySelector('h1,h2,h3')?.textContent.slice(0,46)};
}

async function run(browser, results) {
    const page = await browser.newPage({viewport:{width:1043,height:844}, serviceWorkers:'block'});
    await page.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin !== 'http://localhost') return route.abort();
        const file = path.resolve(root,'.'+u.pathname);
        if (!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
        return route.fulfill({path:file});
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0,160)));
    while (queue.length) {
        const [m,l] = queue.shift();
        errors.length = 0;
        try {
            await page.setViewportSize({width:1043,height:844});
            await page.goto('http://localhost/index.html#module-'+m+'/lesson-'+l,{waitUntil:'domcontentloaded'});
            await page.waitForSelector('.lesson-content :is(h1,h2,h3)',{timeout:7000});
            await page.evaluate(async () => {
                document.querySelectorAll('.lesson-content details').forEach(e=>e.open=true);
                await document.fonts.ready;
            });
            for (const w of [1043,390]) {
                await page.setViewportSize({width:w,height:844});
                await page.waitForTimeout(250);
                results.push({m,l,w,...await page.evaluate(inspect),errors:errors.slice()});
            }
        } catch(e) {
            results.push({m,l,error:e.message.slice(0,160)});
        }
        await page.goto('about:blank');
    }
    await page.close();
}

(async () => {
    const results = [], expected = queue.length*2;
    const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL});
    try {
        await Promise.all(Array.from({length:3},()=>run(browser,results)));
        results.sort((a,b) => a.m-b.m || a.l-b.l || b.w-a.w);
        console.log(JSON.stringify(results));
        const errors = results.filter(r => r.error || r.errors.length);
        console.error(results.length+' views, '+errors.length+' errors, '+results.reduce((n,r)=>n+(r.checked||0),0)+' figures');
        if (results.length !== expected || errors.length) process.exitCode=1;
    } finally {
        await browser.close();
    }
})().catch(e => { console.error(e); process.exitCode=1; });
