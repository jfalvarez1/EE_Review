#!/usr/bin/env node
'use strict';

// Optional Playwright sweep. Run from the repository root with Chromium or
// BROWSER_CHANNEL=msedge. Writes JSON to stdout, diagnostics to stderr.
// Example: node tools/figure-browser-audit.js 03 06. Omit numbers for all.
// Include --strict to fail on layout problems as well as browser errors.
// A label intersection is a review candidate. Canvas pixels need visual review.
// Report the smallest observed canvas font separately from SVG geometry.
// --strict-canvas also fails on unlabelled canvases or text below 11 CSS px.
// This samples drawing commands and can include earlier animation frames.
// --strict also looks at four phone sizes in a touch browser.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const root = process.cwd();
// The page loads one thing from outside, the script that draws its formulas. Each file is fetched once.
const LIBRARY = 'https://cdn.jsdelivr.net/npm/mathjax@3/', library = new Map();
const strict = process.argv.includes('--strict');
const strictCanvas = process.argv.includes('--strict-canvas');
const wanted = process.argv.slice(2).filter(v=>v!=='--strict' && v!=='--strict-canvas').map(Number);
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
// iPhone Pro Max, Pixel Pro, Pixel 9 and 10, and a large phone held sideways.
const PHONES = [[440,763],[412,816],[360,732],[932,394]];

// Record text in a test browser before figure-quality.js virtualizes the
// backing store. Keep scale factors, not DPR-specific font sizes. A rotated
// axis uses both components of the transformed vertical font vector.
function watchCanvasLabels() {
    const context = CanvasRenderingContext2D.prototype;
    const transform = context.getTransform;
    const width = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,'width').get;
    const height = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,'height').get;
    const samples = new WeakMap();
    for (const name of ['fillText','strokeText']) {
        const draw = context[name];
        context[name] = function(...args) {
            const result = draw.apply(this,args);
            const canvas = this.canvas, w = width.call(canvas), h = height.call(canvas);
            const size = Number(/([\d.]+)px/.exec(this.font)?.[1]);
            if (!w || !h || !size || !this.globalAlpha || !String(args[0]).trim()) return result;
            const m = transform.call(this);
            const dx = size*m.c/w, dy = size*m.d/h;
            if (dx || dy) {
                // Changing the backing store discards the entire old frame.
                // Reusing its transform with a new phone layout would measure
                // text that has already been erased. Keep every font on the
                // current surface, including labels drawn before animation.
                let seen = samples.get(canvas);
                if (!seen || seen.width !== w || seen.height !== h) {
                    seen = new Map();
                    seen.width = w;
                    seen.height = h;
                }
                const key = dx.toFixed(6)+','+dy.toFixed(6);
                if (!seen.has(key) && seen.size < 256)
                    seen.set(key,{dx,dy,example:String(args[0]).slice(0,54)});
                samples.set(canvas,seen);
            }
            return result;
        };
    }
    window.readCanvasLabels = (canvas,box) => {
        const seen = samples.get(canvas);
        if (!seen) return null;
        let least = Infinity, example;
        for (const row of seen.values()) {
            const size = Math.hypot(row.dx * box.width,row.dy * box.height);
            if (size < least) { least = size; example = row.example; }
        }
        return {min:Math.round(least*100)/100,example};
    };
}

function inspect() {
    const root = document.querySelector('.lesson-content'), problems = [];
    const canvasLabels = [];
    let checked = 0;
    for (const e of root.querySelectorAll('svg,canvas,img')) {
        if (e.parentNode.closest('svg')) continue;
        const b = e.getBoundingClientRect();
        if (b.width < 55 || b.height < 30) continue;
        const name = e.id || e.parentNode.closest('[id]')?.id || e.getAttribute('aria-label')?.slice(0,30) || 'fig'+checked;
        checked++;
        if (e.localName === 'canvas') {
            const label = window.readCanvasLabels(e,b);
            canvasLabels.push({name,min:label?.min ?? null,example:label?.example ?? ''});
        }
        if (b.right > innerWidth + 2 || b.left < -2) {
            let parent = e.parentElement;
            while (parent && parent !== root && !/scroll|auto/.test(getComputedStyle(parent).overflowX))
                parent = parent.parentElement;
            problems.push([name, parent && parent !== root ? 'scroll' : 'outside', Math.round(b.left), Math.round(b.right)]);
        }
        // Nested overflow can obscure the right half of a figure even
        // when its own bounds are completely inside the browser window.
        for (let p=e.parentElement; p && p!==root; p=p.parentElement) {
            const css = getComputedStyle(p);
            if (!/auto|scroll|hidden|clip/.test(css.overflowX)) continue;
            const a = p.getBoundingClientRect(), x = a.left+p.clientLeft;
            if (b.left<x-2 || b.right>x+p.clientWidth+2) {
                problems.push([name,'inner',p.clientWidth,Math.round(b.width)]);
                break;
            }
        }
        if (e.matches('svg.circuit-diagram') && !e.querySelector('.cm-symbol') && !e.closest('.bv-panel')) {
            if (e.dataset.figureStyle!=='course' || getComputedStyle(e).filter!=='none')
                problems.push([name,'old style']);
            const stale = [...e.querySelectorAll('text,line,path,polygon,polyline')].some(node=>{
                const s=getComputedStyle(node);
                const ink=node.localName==='text' ? s.fill : s.stroke;
                return ['rgb(52, 152, 219)','rgb(231, 76, 60)','rgb(39, 174, 96)','rgb(79, 195, 247)','rgb(76, 175, 80)'].includes(ink);
            });
            if (stale) problems.push([name,'old ink']);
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
        // The page enlarges small letters on a phone. A label that then no longer has room in its box stands across the edge.
        if (e.localName !== 'svg' || e.closest('.bv-panel')) continue;
        const boxes = [...e.querySelectorAll('rect')].filter(r => !r.closest('defs,marker,clipPath')).map(r => ({a:r.getBoundingClientRect(), css:getComputedStyle(r)}))
            .filter(({a, css}) => a.width >= 24 && a.height >= 11 && css.visibility !== 'hidden' && Number(css.opacity) > 0.2);
        const edged = ({css}) => css.stroke !== 'none' && parseFloat(css.strokeWidth) > 0, filled = ({css}) => css.fill !== 'none' && !/, 0\)$/.test(css.fill);
        for (const {box:c, text} of labels) {
            // Letters fill about the middle half of the height of a label.
            const top = c.top + c.height*0.22, bottom = c.bottom - c.height*0.22;
            for (const [i, one] of boxes.entries()) {
                const {a} = one;
                if (!edged(one) || Math.min(c.right,a.right) - Math.max(c.left,a.left) <= 2 || Math.min(bottom,a.bottom) - Math.max(top,a.top) <= 1.5) continue;
                const over = Math.max(a.left-c.left, c.right-a.right, a.top-top, bottom-a.bottom);
                if (over <= 2) continue;
                // A smaller box in front may hold the label, and a name may stand in the middle of a dashed line.
                if (boxes.slice(i+1).some(b => filled(b) && b.a.left <= c.left+2 && b.a.right >= c.right-2 && b.a.top <= top+2 && b.a.bottom >= bottom-2)) continue;
                const x = (c.left+c.right)/2, y = (c.top+c.bottom)/2;
                if (one.css.strokeDasharray !== 'none' && Math.min(Math.abs(x-a.left), Math.abs(x-a.right), Math.abs(y-a.top), Math.abs(y-a.bottom)) <= 3) continue;
                problems.push([name, 'label across a box', text, +over.toFixed(1)]);
            }
        }
    }
    // A heading is one line of text. As a flex or grid box it would set each subscript and formula apart.
    for (const h of root.querySelectorAll('h1,h2,h3,h4,h5'))
        if (h.children.length && /flex|grid/.test(getComputedStyle(h).display) && [...h.childNodes].some(n => n.nodeType === 3 && n.data.trim()))
            problems.push([h.textContent.trim().slice(0,30),'split heading']);
    // A table that continues to the side must say so, and only that table.
    for (const table of root.querySelectorAll('table')) {
        if (!table.getClientRects().length) continue;
        let box = table;
        while (box !== root && !/auto|scroll/.test(getComputedStyle(box).overflowX)) box = box.parentElement;
        const over = box !== root && box.scrollWidth > box.clientWidth + 1, says = [...new Set([table,box,table.closest('.table-wrap') || table])].filter(e => /sideways/.test(getComputedStyle(e,'::before').content)).length;
        if (says !== Number(over)) problems.push([table.id || table.className || 'table', over ? 'no scroll hint' : 'needless scroll hint', box.clientWidth, box.scrollWidth]);
    }
    // Every formula is drawn, none is left as its source.
    const source = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (source.nextNode()) {
        const node = source.currentNode;
        if (/\\\(|\\\[/.test(node.data) && !node.parentElement.closest('script,noscript,style,textarea,pre,code,svg,mjx-container,.no-mathjax')) problems.push([node.data.trim().slice(0,30),'formula not drawn']);
    }
    // A formula must begin inside the box that it scrolls in. What lies left of the box cannot be reached.
    for (const formula of root.querySelectorAll('mjx-container')) {
        const inner = formula.querySelector('mjx-math,svg'), at = inner && inner.getBoundingClientRect();
        if (!at || !at.width) continue;
        let box = formula;
        while (box !== root && getComputedStyle(box).overflowX === 'visible') box = box.parentElement;
        const edge = box.getBoundingClientRect().left - box.scrollLeft;
        if (at.left < edge - 2) problems.push([formula.textContent.slice(0,30),'cut beginning',Math.round(edge - at.left)]);
        // A long formula gets smaller letters. One that still scrolls must say so.
        if (formula.getAttribute('display') === 'true') {
            const over = formula.scrollWidth > formula.clientWidth + 1, says = /sideways/.test(getComputedStyle(formula,'::before').content);
            if (over !== says) problems.push([formula.textContent.slice(0,30), over ? 'formula without scroll hint' : 'needless scroll hint', formula.clientWidth, formula.scrollWidth]);
            if (parseFloat(getComputedStyle(formula).fontSize) < 12.9) problems.push([formula.textContent.slice(0,30),'small formula',getComputedStyle(formula).fontSize]);
        }
        // The period behind a formula stays with it.
        const next = formula.nextSibling, mark = next && next.nodeType === 3 && /^[.,;:!?)%]/.test(next.data) && document.createRange();
        if (!mark || formula.getAttribute('display') === 'true') continue;
        mark.setStart(next,0); mark.setEnd(next,1);
        const dot = mark.getBoundingClientRect(), whole = formula.getBoundingClientRect();
        if (dot.width && dot.left < whole.right - 3 && dot.top > whole.top + 4) problems.push([formula.textContent.slice(0,30),'period on its own line',next.data.slice(0,10)]);
    }
    // The two links at the foot of the lesson must not read as one sentence.
    const foot = [...document.querySelectorAll('.lesson-nav > *')].map(e => e.getBoundingClientRect());
    if (foot.length !== 2 || (foot[1].left < foot[0].right + 12 && foot[1].top < foot[0].bottom)) problems.push(['.lesson-nav','links run together',foot.length]);
    // A row of a table that fills most of a phone screen has a sentence in a column of two words.
    for (const row of root.querySelectorAll('tr'))
        if (row.getBoundingClientRect().height > 600 && !row.querySelector('svg,canvas,img')) problems.push([row.textContent.trim().replace(/\s+/g,' ').slice(0,30),'tall table row',Math.round(row.getBoundingClientRect().height)]);
    // A value and its unit belong on one line. tools/test-unit-spaces.js looks for units that assets/unit-spaces.js does not know.
    const value = /\d[ \t\r\n\u00a0]+(?=(?:[kMGTmµμunpf]?(?:V|A|Ω|[Oo]hms?|Hz|W|F|H|s|S|J|m|g|VA|VAR|Wh|Ah|bps|Bd|SPS|C|T|rad)|[A-Za-zµμΩ]+\/[A-Za-z√]+|°C|dB[a-zA-Z]*|ppm|mil|oz|LSBs?|bits?|pu|ft|KB|aF|UI|FIT|AWG|inch(?:es)?|lbs?|lm|lux|psi|pf)(?![A-Za-z0-9]))/g;
    const words = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), range = document.createRange();
    while (words.nextNode()) {
        const node = words.currentNode;
        if (!/\d\s/.test(node.data) || node.parentElement.closest('script,style,pre,code,textarea,option,svg,mjx-container') || !node.parentElement.getClientRects().length) continue;
        // The page does not show the source of a formula, and MathJax sets its spaces.
        const formulas = [...node.data.matchAll(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$/g)];
        for (const m of node.data.matchAll(value)) {
            if (formulas.some(f => m.index >= f.index && m.index < f.index + f[0].length)) continue;
            const line = at => { range.setStart(node, at); range.setEnd(node, at + 1); return range.getBoundingClientRect(); };
            const number = line(m.index), start = m.index + m[0].length, unit = line(start);
            // A browser may also end a line after the slash of V/µs.
            const whole = node.data.slice(start).match(/^[A-Za-zµμΩ]+\/\u2060?[A-Za-zµμ√]+/), end = whole ? line(start + whole[0].length - 1) : unit;
            if (Math.max(unit.top, end.top) > number.top + number.height / 2) problems.push([node.data.slice(Math.max(0, m.index - 20), m.index + m[0].length + 8).replace(/\s+/g, ' '), 'split value']);
        }
    }
    // A box the reader types in must be on screen, not past the edge of a scrolling table.
    // It must also show its whole value, and a slider needs room to move.
    // A canvas does not take every list of fonts and then measures with a narrower one, so the text itself is measured.
    const pen = document.createElement('canvas').getContext('2d'), ruler = document.createElement('span');
    ruler.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
    const wide = text => { ruler.textContent = text; return ruler.getBoundingClientRect().width; };
    for (const e of root.querySelectorAll('input,select,textarea')) {
        const b = e.getBoundingClientRect();
        if (!b.width || !b.height || getComputedStyle(e).visibility === 'hidden') continue;
        let hidden = b.right > innerWidth+2 || b.left < -2;
        for (let p=e.parentElement; p && p!==root && !hidden; p=p.parentElement) {
            if (!/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) continue;
            const x = p.getBoundingClientRect().left+p.clientLeft;
            hidden = b.left<x-2 || b.right>x+p.clientWidth+2;
        }
        if (hidden) problems.push([e.id || e.dataset.probe || e.className || e.localName,'hidden input',Math.round(b.left),Math.round(b.right)]);
        const css = getComputedStyle(e), name = e.id || e.dataset.probe || e.className || e.localName;
        // A finger moves farther on a knob than the knob is wide. data-reach is this way in pixels, and test-synth-lab --browser drags each knob to see whether it is true.
        const way = e.closest('.sd-dial') ? Number(e.dataset.reach) || 0 : Math.max(b.width, b.height);
        if (e.type === 'range' && way < 100) problems.push([name,'narrow slider',Math.round(way)]);
        if (/^(text|number)$/.test(e.type) && e.value && e.scrollWidth > e.clientWidth + 1)
            problems.push([name,'cut value',e.value,e.clientWidth]);
        if (e.localName !== 'select' || !e.options.length) continue;
        // A list reports no overflow, so measure its longest entry. The marker of the browser takes about 16 px. A drawn arrow stands in the padding.
        pen.font = css.font;
        for (const part of ['fontFamily','fontSize','fontWeight','fontStyle','letterSpacing']) ruler.style[part] = css[part];
        document.body.append(ruler);
        const room = e.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - (css.appearance === 'none' ? 0 : 16);
        const longest = [...e.options].map(o => o.text).sort((a, b) => wide(b) - wide(a))[0];
        if (wide(longest) > room + 1) problems.push([name,'cut value',longest,Math.round(room)]);
        ruler.remove();
    }
    return {checked, problems, canvasLabels, title:root.querySelector('h1,h2,h3')?.textContent.slice(0,46)};
}

/**
 * The round button to the next lesson must make room for whatever can be tapped and for a figure with data-clear-navigation. It must not be away without such a reason.
 * Look at each row of step buttons at the lower edge of the window, at the top of the lesson after it, at three places on the way down, and where two controls and a figure pass the button.
 */
async function coveredSteps(places) {
    const pane = document.getElementById('content'), root = document.getElementById('lesson-content'), fab = document.getElementById('next-lesson-fab'), problems = [];
    const PLAIN = 'a[href],button,input,select,textarea,summary,label', free = [...document.querySelectorAll('[data-clear-navigation]')];
    const near = (e, by) => { const f = fab.getBoundingClientRect(); return [...e.getClientRects()].some(r => f.left < r.right + by && f.right > r.left - by && f.top < r.bottom + by && f.bottom > r.top - by); };
    const under = e => { const f = fab.getBoundingClientRect(); return near(e, 0) && [...e.getClientRects()].some(r => { const x = [Math.max(r.left, f.left), Math.min(r.right, f.right)], y = [Math.max(r.top, f.top), Math.min(r.bottom, f.bottom)]; return x[1] - x[0] > 2 && y[1] - y[0] > 2 && document.elementsFromPoint((x[0] + x[1]) / 2, (y[0] + y[1]) / 2).some(o => e.contains(o)); }); };
    // The page asks Router.controlUnderArrow(). The audit asks it too, and it looks for itself. So a mistake in that function is still found.
    const seen = () => [...root.querySelectorAll(PLAIN + ',[role="button"],[tabindex]')].some(e => near(e, 9)) || [...root.querySelectorAll('svg, svg *, canvas')].some(e => near(e, 9) && /pointer|grab|resize|move|crosshair/.test(getComputedStyle(e).cursor));
    const arrow = async name => {
        if (fab.hidden) return;
        if (shown()) {
            const covered = [...root.querySelectorAll(PLAIN)].find(under);
            if (covered) problems.push([name,'next lesson covers a control',(covered.innerText || covered.id || covered.localName).slice(0,40)]);
            if (free.some(e => near(e, 0))) problems.push([name,'next lesson covers a figure']);
            return;
        }
        const reason = () => free.some(inView) || Router.controlUnderArrow() && seen();
        if (reason()) return;
        // It waits for a moment before it comes back.
        for (let i = 0; i < 10 && !shown() && !reason(); i++) await new Promise(done => setTimeout(done, 50));
        if (!shown() && !reason()) problems.push([name,'next lesson gone']);
    };
    const bars = [...document.querySelectorAll('.lesson-content .ga-step-bar')];
    const shown = () => !fab.hidden && getComputedStyle(fab).visibility !== 'hidden';
    const settle = () => new Promise(done => setTimeout(() => requestAnimationFrame(() => setTimeout(done, 30)), 60));
    const inView = e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    for (const bar of bars) {
        const name = bar.closest('[id]').id;
        pane.scrollBy({top:bar.getBoundingClientRect().bottom - innerHeight + 24,behavior:'instant'});
        await settle();
        if (!inView(bar)) problems.push([name,'steps out of reach']);
        const f = fab.getBoundingClientRect();
        for (const b of bar.querySelectorAll('button')) {
            const r = b.getBoundingClientRect();
            if (shown() && f.left < r.right && f.right > r.left && f.top < r.bottom && f.bottom > r.top) problems.push([name,'covered button',b.textContent]);
        }
        pane.scrollTo({top:0,behavior:'instant'});
        await settle();
        await arrow(name);
    }
    // The button stays away for a moment after the last control. That moment must not hide a mistake at the next place, so it is put back before each move. Without a move, the page would not look again.
    const go = async (y, name) => { const from = pane.scrollTop, last = fab.classList.contains('is-away'); fab.classList.remove('is-away'); pane.scrollTo({top:y,behavior:'instant'}); if (last && pane.scrollTop === from) fab.classList.add('is-away'); await settle(); await arrow(name); };
    if (places) {
        for (const part of [0, 0.5, 1]) await go((pane.scrollHeight - pane.clientHeight) * part, 'at ' + Math.round(100 * part) + '% of the way down');
        const f = fab.getBoundingClientRect(), passes = e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.left < f.right - 4 && r.right > f.left + 4; };
        const controls = [...root.querySelectorAll(PLAIN)].filter(e => !e.closest('[data-clear-navigation]') && passes(e));
        for (const e of new Set([controls[0], controls[controls.length >> 1], free.find(passes)])) if (e) { const r = e.getBoundingClientRect(); await go(pane.scrollTop + (r.top + r.bottom - f.top - f.bottom) / 2, 'where ' + (e.id || e.localName) + ' passes the round button'); }
    }
    pane.scrollTo({top:0,behavior:'instant'});
    return problems;
}

/** The whole lesson must not slide to the side. A long formula inside a sentence or a box with a fixed width does that. */
function sideways() {
    const root = document.querySelector('.lesson-content');
    let pane = root;
    while (pane && !(/auto|scroll/.test(getComputedStyle(pane).overflowY) && pane.scrollHeight > pane.clientHeight + 5)) pane = pane.parentElement;
    if (!pane || pane.scrollWidth <= pane.clientWidth + 1) return [];
    const edge = pane.getBoundingClientRect().left + pane.clientWidth;
    const wide = [...root.querySelectorAll('mjx-container, table, svg, canvas, img, pre, input')].find(e => e.getBoundingClientRect().right > edge + 1);
    return [[wide ? wide.textContent.trim().slice(0,30) || wide.localName : 'lesson','lesson scrolls sideways',pane.clientWidth,pane.scrollWidth]];
}

/** A box with a fixed width can reach past its card on a small phone before the lesson begins to slide. */
function stickingOut() {
    const out = [], root = document.querySelector('.lesson-content');
    const scrolls = e => /auto|scroll/.test(getComputedStyle(e).overflowX);
    for (const e of root.querySelectorAll('div,section,figure,nav,label,ul,ol,p,pre,table,svg,input,select,button,canvas,img')) {
        const box = e.getBoundingClientRect(), css = getComputedStyle(e), parent = e.parentElement;
        if (!box.width || !box.height || /absolute|fixed/.test(css.position) || parseFloat(css.marginRight) < 0 || parent.closest('svg,mjx-container')) continue;
        // Inside a box that scrolls, a wide child is meant to be wide.
        let a = parent;
        while (a !== root && !scrolls(a)) a = a.parentElement;
        if (a !== root) continue;
        const outer = getComputedStyle(parent), edge = parent.getBoundingClientRect().right - parseFloat(outer.paddingRight) - parseFloat(outer.borderRightWidth);
        if (box.right > edge + 2) out.push([e.id || e.getAttribute('class') || e.localName,'box wider than its card',Math.round(box.width),Math.round(box.right - edge)]);
    }
    return out.slice(0,4);
}

/** The hint above a formula or a table that scrolls. Its end must not be cut off. */
function cutHints() {
    const pen = document.createElement('canvas').getContext('2d'), out = [];
    for (const box of document.querySelectorAll('.lesson-content [data-wide]')) {
        const css = getComputedStyle(box,'::before'), text = css.content.replace(/^"|"$/g,'');
        if (!/sideways/.test(text) || (css.whiteSpace !== 'nowrap' && parseFloat(css.width) <= box.clientWidth)) continue;
        pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
        const need = Math.ceil(pen.measureText(text).width);
        if (need > box.clientWidth) out.push([text.slice(0,30),'scroll hint cut off',box.clientWidth,need]);
    }
    return out.slice(0,4);
}

/** Only for a touch screen. Safari zooms the page into a box with small text, and a finger misses a small control. */
function touchFindings() {
    const out = [], name = e => e.id || e.dataset.probe || e.getAttribute('class') || e.getAttribute('aria-label') || e.localName;
    for (const e of document.querySelectorAll('input,select,textarea,button,summary')) {
        const b = e.getBoundingClientRect(), css = getComputedStyle(e);
        if (!b.width || !b.height || css.visibility === 'hidden') continue;
        // The list of nets beside a board has up to 52 short rows. The keys of the oscilloscope have a test of their own, 44 px on an upright phone and 24 px on the wide panel (test-scope-lab --browser). Both stay above the 24 px of the rule below.
        if (/^(button|select|summary)$/.test(e.localName) && b.height < 43.5 && e.closest('.lesson-content') && !e.closest('.bv-legend') && !e.matches('.key7,.push7,.half7')) out.push([name(e),'too low for a finger',Math.round(b.width),Math.round(b.height)]);
        const typed = !/^(button|summary)$/.test(e.localName) && !/^(range|checkbox|radio|button|submit|reset|color|file|image|hidden)$/.test(e.type);
        if (typed && parseFloat(css.fontSize) < 16) out.push([name(e),'small input text',css.fontSize]);
        if ((e.localName === 'button' || e.localName === 'select' || e.type === 'range') && Math.min(b.width, b.height) < 23.5)
            out.push([name(e),'small touch area',Math.round(b.width),Math.round(b.height)]);
    }
    return out;
}

async function openPage(browser, options, errors) {
    const page = await browser.newPage({...options, serviceWorkers:'block'});
    await page.addInitScript(watchCanvasLabels);
    await page.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.href.startsWith(LIBRARY)) {
            if (!library.has(u.href)) library.set(u.href, route.fetch().then(async r => ({status:r.status(),headers:r.headers(),body:await r.body()})));
            return library.get(u.href).then(file => route.fulfill(file), error => { console.error('No formulas: '+error.message.slice(0,120)); return route.abort(); });
        }
        if (u.origin !== 'http://localhost') return route.abort();
        const file = path.resolve(root,'.'+u.pathname);
        if (!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
        return route.fulfill({path:file});
    });
    page.on('pageerror', e => errors.push(e.message.slice(0,160)));
    return page;
}

async function openLesson(page, m, l) {
    await page.goto('http://localhost/index.html#module-'+m+'/lesson-'+l,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('.lesson-content :is(h1,h2,h3)',{timeout:7000});
    await page.waitForFunction(() => window.MathJax && MathJax.typesetPromise && MathJax.startup && MathJax.startup.promise,null,{timeout:20000});
    await page.evaluate(async () => {
        document.querySelectorAll('.lesson-content details').forEach(e=>e.open=true);
        // The lesson has asked for its formulas already. A second, empty request ends after the first.
        await MathJax.startup.promise;
        await new Promise(done=>setTimeout(done,120));
        await MathJax.typesetPromise([document.createElement('p')]);
        await document.fonts.ready;
        const container = document.querySelector('.lesson-content');
        await Promise.all([...container.querySelectorAll('img,svg image')].map(async node=>{
            const image = node.localName==='img' ? node : new Image();
            image.loading='eager';
            if (node!==image) image.src=node.href.baseVal;
            try { await image.decode(); }
            catch (error) { throw Error('Could not decode '+image.src.slice(0,110)); }
            if (!image.naturalWidth || !image.naturalHeight) throw Error('Empty picture '+image.src.slice(0,110));
        }));
    });
}

async function run(browser, results) {
    const errors = [];
    const page = await openPage(browser, {viewport:{width:1043,height:844}}, errors);
    const phone = strict && await openPage(browser, {viewport:{width:PHONES[0][0],height:PHONES[0][1]}, isMobile:true, hasTouch:true, deviceScaleFactor:2}, errors);
    while (queue.length) {
        const [m,l] = queue.shift();
        errors.length = 0;
        try {
            await page.setViewportSize({width:1043,height:844});
            await openLesson(page, m, l);
            for (const w of [1280,1043,390]) {
                await page.setViewportSize({width:w,height:844});
                await page.waitForTimeout(300);
                const view = await page.evaluate(inspect);
                view.problems.push(...await page.evaluate(coveredSteps, w !== 1043), ...await page.evaluate(sideways));
                // Many phones are only 360 pixels wide.
                if (w === 390) {
                    await page.setViewportSize({width:360,height:844});
                    await page.waitForTimeout(200);
                    view.problems.push(...await page.evaluate(sideways), ...await page.evaluate(stickingOut), ...await page.evaluate(cutHints),
                        ...(await page.evaluate(inspect)).problems.filter(p => p[1] === 'label across a box').map(([name, what, ...rest]) => [name, what + ' at 360 px', ...rest]));
                }
                results.push({m,l,w,...view,errors:errors.slice()});
            }
            if (phone) {
                errors.length = 0;
                await phone.setViewportSize({width:PHONES[0][0],height:PHONES[0][1]});
                await openLesson(phone, m, l);
                for (const [w, h] of PHONES) {
                    await phone.setViewportSize({width:w,height:h});
                    await phone.waitForTimeout(300);
                    const view = await phone.evaluate(inspect);
                    for (const find of [sideways, stickingOut, cutHints, touchFindings]) view.problems.push(...await phone.evaluate(find));
                    view.problems.push(...await phone.evaluate(coveredSteps, true));
                    results.push({m,l,w,h,...view,errors:errors.slice()});
                }
            }
        } catch(e) {
            results.push({m,l,error:e.message.slice(0,160)});
        }
        await page.goto('about:blank');
        if (phone) await phone.goto('about:blank');
    }
    await page.close();
    if (phone) await phone.close();
}

(async () => {
    const results = [], expected = queue.length*(3 + (strict ? PHONES.length : 0));
    const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL});
    try {
        await Promise.all(Array.from({length:3},()=>run(browser,results)));
        results.sort((a,b) => a.m-b.m || a.l-b.l || b.w-a.w);
        console.log(JSON.stringify(results));
        const errors = results.filter(r => r.error || r.errors.length);
        console.error(results.length+' views, '+errors.length+' errors, '+results.reduce((n,r)=>n+(r.checked||0),0)+' figures');
        const flagged = results.filter(r=>r.problems?.length);
        console.error(flagged.length+' views with layout findings');
        const canvases = results.flatMap(r=>r.canvasLabels||[]);
        const small = canvases.filter(c=>c.min !== null && c.min < 11);
        const unknown = canvases.filter(c=>c.min === null);
        console.error(canvases.length+' canvas views, '+small.length+' below 11 CSS px, '+unknown.length+' without detected text');
        if (results.length !== expected || errors.length || (strict && flagged.length) ||
            (strictCanvas && (small.length || unknown.length))) process.exitCode=1;
    } finally {
        await browser.close();
    }
})().catch(e => { console.error(e); process.exitCode=1; });
