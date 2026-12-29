#!/usr/bin/env node
/**
 * LAYOUT INVARIANTS THAT A LATER RULE CAN SILENTLY UNDO
 *
 * The phone layout was broken for a long time by one line:
 *
 *     #sidebar, #main, .main-content { position: relative; z-index: 1; }
 *
 * It was added with the theme, and it sits AFTER the `max-width: 980px` block
 * that gives the sidebar `position: fixed` so it can slide off-canvas. At equal
 * specificity a later rule wins, so on every phone the sidebar went back into
 * the flex flow and kept its full 300px while being translated out of sight.
 * The lesson got 91 pixels of a 390px screen - one word per line - and nothing
 * anywhere reported a problem.
 *
 * That class of bug is invisible to every other check here: the CSS is valid,
 * the markup is valid, and the page renders. It is only wrong.
 *
 * So this asserts a few things about the stylesheet that must remain true, and
 * says why each one matters. It is deliberately small - a general CSS cascade
 * simulator would be a different project - and every rule below is a defect
 * that actually happened or a guard that actually prevents one.
 *
 *   node tools/check-css.js
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.dirname(__dirname);

// Comments are stripped before anything is matched. The first version of this
// tool reported its OWN explanatory comment - which names #sidebar and quotes
// `position: relative` while describing the bug - as an instance of the bug.
// Replaced with blanks rather than removed so byte offsets stay meaningful.
const RAW = fs.readFileSync(path.join(ROOT, 'assets/styles.css'), 'utf8');
const CSS = RAW.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const findings = [];
const ok = [];

/** Where does the mobile block start and end? */
function mediaBlock(query) {
    const at = CSS.indexOf('@media ' + query);
    if (at === -1) return null;
    let depth = 0, i = CSS.indexOf('{', at);
    if (i === -1) return null;
    for (let j = i; j < CSS.length; j++) {
        if (CSS[j] === '{') depth++;
        else if (CSS[j] === '}') { depth--; if (depth === 0) return { start: at, end: j }; }
    }
    return null;
}

// ---------------------------------------------------------------------------
// 1. Nothing after the mobile block may re-position the sidebar.
// ---------------------------------------------------------------------------
const mobile = mediaBlock('(max-width: 980px)');
if (!mobile) {
    findings.push({
        id: 'NO MOBILE BLOCK',
        detail: 'The `@media (max-width: 980px)` block is gone. That block is what ' +
                'takes the 300px sidebar out of the flow on a phone.'
    });
} else {
    const after = CSS.slice(mobile.end);
    // A rule that names #sidebar outside a media query and sets `position`.
    const re = /(^|\})([^{}]*#sidebar[^{}]*)\{([^}]*)\}/g;
    let m, offenders = [];
    while ((m = re.exec(after)) !== null) {
        const selector = m[2].trim();
        const body = m[3];
        // A pseudo-element is a separate box. `#sidebar::after { position: ... }`
        // positions the decoration, not the sidebar, and is not this bug.
        if (/#sidebar\s*::?[a-z-]+/.test(selector)) continue;
        if (/(^|;|\s)position\s*:/.test(body)) {
            // Inside a later @media of its own is fine; only bare rules win
            // unconditionally. Approximate by checking for an unclosed @media
            // before this point.
            const before = after.slice(0, m.index);
            const opens = (before.match(/@media[^{]*\{/g) || []).length;
            const closes = (before.match(/\}/g) || []).length;
            if (opens <= closes) offenders.push(selector.replace(/\s+/g, ' '));
        }
    }
    if (offenders.length) {
        findings.push({
            id: 'SIDEBAR RE-POSITIONED AFTER THE MOBILE BLOCK',
            detail: 'These rules set `position` on #sidebar after the media query that ' +
                    'makes it fixed, and win at equal specificity:\n        ' +
                    offenders.join('\n        ') +
                    '\n      This is exactly the line that gave phones a 91px lesson. ' +
                    'Scope it to #content, or put it inside the media query.'
        });
    } else {
        ok.push('nothing re-positions #sidebar after the mobile block');
    }

    if (!/#sidebar\s*\{[^}]*position\s*:\s*fixed/.test(CSS.slice(mobile.start, mobile.end))) {
        findings.push({
            id: 'SIDEBAR NOT FIXED ON MOBILE',
            detail: 'The mobile block no longer gives #sidebar `position: fixed`, so it ' +
                    'will take its full width out of the content area on a phone.'
        });
    } else {
        ok.push('#sidebar is position:fixed inside the mobile block');
    }
}

// ---------------------------------------------------------------------------
// 2. The phone block's overflow guards must survive.
//    691 of 957 tables are not inside a .table-wrap and 196 of 502 canvases are
//    not inside a .canvas-wrap, so these element-level rules are the only thing
//    stopping wide content being clipped off the side of a phone.
// ---------------------------------------------------------------------------
const phone = mediaBlock('(max-width: 760px)');
if (!phone) {
    findings.push({
        id: 'NO PHONE BLOCK',
        detail: 'The `@media (max-width: 760px)` block is gone. It carries the rules that ' +
                'let wide tables scroll and scale oversized canvases and SVGs.'
    });
} else {
    const body = CSS.slice(phone.start, phone.end);
    const need = [
        [/#lesson-content\s+table\s*\{[^}]*overflow-x\s*:\s*auto/,
         'tables scroll instead of losing their right-hand columns'],
        [/#lesson-content[^{]*canvas[^{]*\{[^}]*max-width\s*:\s*100%/,
         'oversized canvases scale down'],
        [/font-size\s*:\s*16px/,
         'inputs are 16px, below which iOS Safari zooms the page and stays zoomed']
    ];
    need.forEach(([re, why]) => {
        if (re.test(body)) ok.push(why);
        else findings.push({ id: 'PHONE GUARD MISSING', detail: why });
    });
}

// ---------------------------------------------------------------------------
// 3. The viewport meta must not disable pinch-zoom.
//    A dense schematic on a phone is unreadable without it.
// ---------------------------------------------------------------------------
const vp = /<meta[^>]*name="viewport"[^>]*>/i.exec(INDEX);
if (!vp) {
    findings.push({ id: 'NO VIEWPORT META', detail: 'index.html has no viewport meta tag.' });
} else if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1/.test(vp[0])) {
    findings.push({
        id: 'PINCH-ZOOM DISABLED',
        detail: 'The viewport meta blocks zooming. Reading a dense schematic on a phone ' +
                'depends on it.'
    });
} else {
    ok.push('pinch-zoom is not disabled');
}

// ---------------------------------------------------------------------------
// 4. The drawer must still be dismissible.
// ---------------------------------------------------------------------------
if (/sidebar-backdrop/.test(CSS) && /sidebar-backdrop/.test(INDEX)) {
    ok.push('the mobile drawer has a backdrop to tap');
} else {
    findings.push({
        id: 'NO DRAWER BACKDROP',
        detail: 'Without it the drawer can only be closed with the button that opened it.'
    });
}

// ---------------------------------------------------------------------------
// 5. A style must not turn a unit into another unit.
//    Table headings and result labels were shown in capitals. "A (mΩ)" became
//    "A (MΩ)", so milliohms read as megohms, and mA read as MA. Capitals are
//    only for labels with a fixed wording that never holds a unit.
// ---------------------------------------------------------------------------
// The drawn oscilloscope types its capitals in the text, so no style needs an exception now.
const FIXED_LABELS = [];
const SHEET = fs.readFileSync(path.join(path.dirname(__dirname), 'assets', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rulesOf = css => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim().replace(/\s+/g, ' '), m[2]]);
const inCapitals = css => rulesOf(css).filter(([, body]) => /text-transform:\s*(?:uppercase|capitalize)/.test(body)).map(([name]) => name);
// The search has to find a rule that is there, and the stylesheet has to be more than a few rules.
const reads = inCapitals('.a { color: red } @media (max-width: 9px) { .b,\n .c { x: y; text-transform:uppercase } }').join() === '.b, .c' && rulesOf(SHEET).length > 300;
const OTHERS = ['assets/study.css', 'components.html'].map(f => fs.readFileSync(path.join(path.dirname(__dirname), f), 'utf8'));
const capitals = [SHEET, ...OTHERS].flatMap(inCapitals);
const extra = capitals.filter(s => !FIXED_LABELS.includes(s));
if (!extra.length && reads) {
    ok.push(capitals.length ? 'capitals only on ' + capitals.length + ' labels with a fixed wording' : 'no text is turned into capitals');
} else {
    findings.push({
        id: 'UNITS IN CAPITALS',
        detail: reads ? extra.join(' | ') + ' shows text of the lessons in capitals. mΩ would read as MΩ.' : 'This check no longer reads the stylesheet.'
    });
}

// ---------------------------------------------------------------------------
// 6. No colored bar down the left side of a heading, a note, a card or an answer.
//    The owner does not want this stock look. A bar can be a border on the left
//    only, a hard inner shadow, a narrow gradient or a thin element at the edge.
//    The lines in STRUCTURE separate two columns or draw grid paper and stay.
// ---------------------------------------------------------------------------
const STRUCTURE = ['assets/study.css border-left:1px solid var(--line)', 'assets/study.css linear-gradient(90deg,#659ee322 1px,transparent 1px) center center/26px 26px', 'assets/styles.css linear-gradient(90deg, rgba(110, 231, 255, 0.030) 1px, transparent 1px)'];
const sideBars = (name, source) => {
    const s = source.replace(/\/\*[\s\S]*?\*\//g, ''), found = [];
    const add = re => { for (const m of s.matchAll(re)) found.push(name + ' ' + m[0].trim().replace(/\s+/g, ' ')); };
    add(/border-(?:left|inline-start)(?:-width|-color|-style)?\s*:\s*(?!\s*(?:0(?:px)?|none|transparent|inherit)\s*(?:[;}"'!]|$))[^;}"'\n]+/g);
    add(/\bborder(?:Left|InlineStart)(?:Width|Color|Style)?\s*[=:]\s*(?!\s*['"]?(?:0|none)\b)[^;,}\n]+/g);
    add(/border-width\s*:\s*0 0 0 [^;}"'\n]+/g);
    add(/inset\s+[1-9][\d.]*px\s+0(?:px)?\s+0(?:px)?(?=\s+(?!0(?:px)?\b|[1-9]))[^;,}"'\n]+/g);
    add(/(?<!repeating-)linear-gradient\(\s*(?:90deg|to right)\s*,\s*[^,()]*(?:\([^)]*\))?\s*(?:0(?:px|%)?\s+)?[1-8]px\s*,[^;}"'\n]+/g);
    for (const [rule, body] of rulesOf(s)) if (/::?(?:before|after)\b/.test(rule) && /\b(?:left|right)\s*:\s*0/.test(body) && /\bwidth\s*:\s*[1-8]px/.test(body) && (/\btop\s*:/.test(body) && /\bbottom\s*:/.test(body) || /\bheight\s*:\s*\d+%/.test(body))) found.push(name + ' ' + rule);
    return found;
};
const BARS = ['.a{border-left:4px solid var(--x)}', '.a{border-inline-start: 3px solid red}', '<p style="border-left: 3px solid #fb923c">', "e.style.borderLeft = '3px solid red'", '.a{border-style:solid;border-width:0 0 0 3px}', '.a{box-shadow:inset 3px 0 0 var(--x)}',
    '.a{background:linear-gradient(90deg, var(--x) 4px, transparent 4px)}', '.a::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px}', '.a:before{left:0;width:4px;height:100%}', '.a::after{top:0;right:0;width:2px;height:100%}'];
const PLAIN = ['.a{border-left:0}', '.a{border-left: none;}', '.a{border:1px solid red}', '.a{box-shadow:inset 0 0 0 1px red}', '.a{box-shadow:inset 4px 0 9px red}', '.a::before{left:0;top:0;bottom:0;right:0}', "e.style.borderLeft = '0'"];
const blind = BARS.filter(x => !sideBars('x', x).length).concat(PLAIN.filter(x => sideBars('x', x).length));
const HOME = path.dirname(__dirname), listed = [];
for (const f of fs.readdirSync(path.join(HOME, 'assets'))) if (/\.(?:css|js)$/.test(f)) listed.push('assets/' + f);
for (const f of fs.readdirSync(HOME)) if (f.endsWith('.html')) listed.push(f);
for (const m of fs.readdirSync(path.join(HOME, 'lessons'))) if (/^module-/.test(m)) for (const l of fs.readdirSync(path.join(HOME, 'lessons', m))) if (l.endsWith('.html')) listed.push('lessons/' + m + '/' + l);
const bars = listed.flatMap(f => sideBars(f, fs.readFileSync(path.join(HOME, f), 'utf8'))).filter(x => !STRUCTURE.includes(x));
if (!bars.length && !blind.length && listed.length > 400) {
    ok.push('no bar down the left side of anything, in ' + listed.length + ' files');
} else {
    findings.push({ id: 'BAR ON THE LEFT', detail: blind.length ? 'The search is wrong about: ' + blind.join(' | ') : bars.length ? bars.length + ' places: ' + bars.slice(0, 12).join(' | ') : 'Only ' + listed.length + ' files were read.' });
}

// ---------------------------------------------------------------------------
// 7. No boxes tinted green, blue, amber and purple beside each other. The color
//    said nothing about the content. .plain-col shows such notes as columns.
//    The search looks for a pale color set in the lesson itself. A neutral
//    background, a drawing and a colored word are not meant.
// ---------------------------------------------------------------------------
const tints = html => [...html.matchAll(/<(?:div|section|aside|p)\b[^>]*\bstyle="([^"]*)"/g)].filter(([, style]) => {
    if (!/\bpadding\s*:/.test(style)) return false;
    const c = /\bbackground(?:-color)?\s*:\s*rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*0?\.[0-3]\d*\s*\)/.exec(style), h = /\bbackground(?:-color)?\s*:\s*#([\da-f]{2})([\da-f]{2})([\da-f]{2})[0-5][\da-f]\b/i.exec(style);
    if (!c && !h) return false;
    const rgb = c ? c.slice(1).map(Number) : h.slice(1).map(x => parseInt(x, 16)); return Math.max(...rgb) - Math.min(...rgb) > 60;
}).map(m => m[0]);
const TINTED = ['<div style="background: rgba(52,211,153,0.1); padding: 15px;">', '<div class="a" style="padding:8px; background-color:rgba(251, 191, 36, .2)">', '<div style="background:#34d39922; padding: 8px">'];
const NEUTRAL = ['<div style="background: rgba(0,0,0,0.3); padding: 15px;">', '<div style="background: rgba(52,211,153,0.1); height: 4px;">', '<span style="background: rgba(52,211,153,0.1); padding: 2px;">', '<div style="padding: 15px;">', '<div style="background:#34d399; padding: 8px">', '<div style="background:#1a1a2e33; padding: 8px">'];
const colorBlind = TINTED.filter(x => !tints(x).length).concat(NEUTRAL.filter(x => tints(x).length));
const lessonFiles = listed.filter(f => f.startsWith('lessons/'));
const tinted = lessonFiles.map(f => [f, tints(fs.readFileSync(path.join(HOME, f), 'utf8')).length]).filter(([, n]) => n);
if (!tinted.length && !colorBlind.length && lessonFiles.length > 400) {
    ok.push('no tinted boxes in ' + lessonFiles.length + ' lessons');
} else {
    findings.push({ id: 'TINTED BOXES', detail: colorBlind.length ? 'The search is wrong about: ' + colorBlind.join(' | ') : tinted.map(([f, n]) => f + ': ' + n).join(' | ') || 'Only ' + lessonFiles.length + ' lessons were searched.' });
}

// ---------------------------------------------------------------------------
// 8. Nothing glows and nothing moves by itself. A pulsing button and shining
//    titles are the same stock look. A ring of 1px around a control is no glow.
// ---------------------------------------------------------------------------
const shine = css => rulesOf(css).flatMap(([rule, body]) => [
    /\banimation[^;]*\binfinite\b/.test(body) && 'moves without end',
    /text-shadow\s*:(?!\s*none)/.test(body) && 'glowing text',
    [...body.matchAll(/box-shadow\s*:\s*([^;}]+)/g)].some(m => m[1].split(/,(?![^(]*\))/).some(s => /^\s*(?:inset\s+)?0(?:px)?\s+0(?:px)?\s+(?:[4-9]|\d\d+)px/.test(s))) && 'glowing box'
].filter(Boolean).map(what => rule + ' (' + what + ')'));
const SHINY = ['.a{animation:pulse 3s ease-in-out infinite}', '.a{text-shadow:0 0 6px red}', '.a{box-shadow:0 0 12px rgba(1, 2, 3, .4)}', '.a{box-shadow:0 1px 2px red,inset 0 0 14px rgba(1,2,3,.4)}'];
const DULL = ['.a{animation:in .2s ease-out}', '.a{text-shadow:none}', '.a { text-shadow: none; }', '.a{box-shadow:0 0 0 1px red}', '.a{box-shadow:0 10px 30px rgba(0,0,0,.4)}', '.a{transition:color .2s}'];
const dim = SHINY.filter(x => !shine(x).length).concat(DULL.filter(x => shine(x).length));
// A lesson can also bring its own style, in a style element, in an attribute or from its script.
const own = html => shine([...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n') + [...html.matchAll(/\bstyle=\\?["']([^"']*)/g)].map(m => '.style{' + m[1] + '}').join('\n') + [...html.matchAll(/\.style\.(boxShadow|textShadow|animation)\s*=\s*(["'`])(.*?)\2/g)].map(m => '.script{' + m[1].replace(/[A-Z]/g, c => '-' + c.toLowerCase()) + ':' + (m[3] || 'none') + '}').join('\n'));
for (const x of ['<p style="box-shadow:0 0 24px #6ee7ff">', "e.style.boxShadow = '0 0 9px red'", '<style>.b{text-shadow:0 0 3px red}</style>']) if (!own(x).length) dim.push(x);
for (const x of ['<p style="box-shadow:0 2px 4px #000">', "e.style.boxShadow = ''"]) if (own(x).length) dim.push(x);
const glows = [SHEET, ...OTHERS].flatMap(shine).concat(lessonFiles.flatMap(f => own(fs.readFileSync(path.join(HOME, f), 'utf8')).map(what => f + ': ' + what)));
if (!glows.length && !dim.length) ok.push('nothing glows or moves by itself');
else findings.push({ id: 'GLOW OR MOVEMENT', detail: dim.length ? 'The search is wrong about: ' + dim.join(' | ') : glows.join(' | ') });

// ---------------------------------------------------------------------------
// 9. No label that only says that something is important. The label names the
//    subject, or there is none.
// ---------------------------------------------------------------------------
const stock = html => html.match(/>\s*(?:The )?(?:Key|Critical|Core|Main|Crucial|Important) (?:Insights?|Points?|Takeaways?|Observations?|Relationships?|Ideas?|Notes?)\s*:?\s*<|>\s*(?:Very )?(?:Important|Attention|Remember|Note|Critical|Crucial)(?: (?:this|that|well))?\s*[:!]+\s*</gi) || [];
const EMPTY = ['<strong>Important:</strong>', '<b>Remember!</b>', '<strong>Key Insight:</strong>', '<h3>Key Takeaways</h3>', '<h4>The Critical Insight</h4>', '<div class="k">Key Point</div>', '<strong>Remember this:</strong>', '<b>Note:</b>'];
const CLEAR = ['<th>Important</th>', '<p>Important: the pin is live.</p>', '<h4>Three points on the load line</h4>', '<p>The key point is the pole.</p>', '<h4>Step 2: Calculate Key Points</h4>'];
const deaf = EMPTY.filter(x => !stock(x).length).concat(CLEAR.filter(x => stock(x).length));
const labels = lessonFiles.map(f => [f, stock(fs.readFileSync(path.join(HOME, f), 'utf8'))]).filter(([, l]) => l.length);
if (!labels.length && !deaf.length) ok.push('no label such as Key Insight in ' + lessonFiles.length + ' lessons');
else findings.push({ id: 'EMPTY LABEL', detail: deaf.length ? 'The search is wrong about: ' + deaf.join(' | ') : labels.map(([f, l]) => f + ': ' + l.join(' ')).join(' | ') });

// ---------------------------------------------------------------------------
// 10. The option that a reader picks keeps its green or red while the mouse
//     rests on it. A rule for the mouse once hid the color on every question.
// ---------------------------------------------------------------------------
const resting = [...CSS.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)].filter(m => /\.cp-done/.test(m[1]) && /:hover/.test(m[1])).flatMap(m => m[1].split(/,(?![^(]*\))/)).map(s => s.trim()).filter(s => /:hover/.test(s));
const hides = resting.filter(s => !s.includes(':not(.is-answer)') || !s.includes(':not(.is-picked)'));
if (!hides.length && /\.cp-options > li\.is-answer\s*\{/.test(CSS)) ok.push('a picked option keeps its color under the mouse');
else findings.push({ id: 'COLOR LOST UNDER THE MOUSE', detail: hides.join(' | ') || 'No rule marks the right option.' });

// ---------------------------------------------------------------------------
// 11. Three things a phone needs. The hanging indent of .eq must not move a
//     formula out of its box, a cell with a sentence gets a wide column, and the
//     period behind a formula stays with it. The browser audit measures them.
// ---------------------------------------------------------------------------
const bare = CSS.replace(/\/\*[\s\S]*?\*\//g, ''), router = fs.readFileSync(path.join(HOME, 'assets/curriculum.js'), 'utf8'), holds = fs.readFileSync(path.join(HOME, 'assets/unit-spaces.js'), 'utf8');
const lost = [
    [/\.eq mjx-container\s*\{[^}]*text-indent:\s*0/.test(bare), 'a formula in .eq inherits the indent'],
    [/td\[data-long\]\s*\{[^}]*min-width:\s*1[89]\d|td\[data-long\]\s*\{[^}]*min-width:\s*2\d\d/.test(bare) && /toggleAttribute\('data-long'/.test(router), 'a cell with a sentence has no width of its own'],
    // Inside :is() the strongest selector counts for all of them, so the text for a table must not name formulas.
    [[...bare.matchAll(/([^{}]+)\{([^}]*)\}/g)].every(([, who, what]) => !/Scroll this table/.test(what) || !/mjx-container/.test(who)) && /mjx-container\[data-wide\]::before\s*\{[^}]*Scroll sideways to see all of it/.test(bare), 'a wide formula is called a table'],
    [/className = 'math-end'/.test(holds) && /matches\('mjx-container'\)[^\n]*forEach\(hold\)/.test(holds), 'nothing holds the period behind a formula'],
    [/mjx-container mjx-assistive-mml\s*\{[^}]*width:\s*1px !important/.test(bare), 'the hidden copy of a formula takes up room and makes the lesson slide']
].filter(([fine]) => !fine).map(([, what]) => what);
if (!lost.length) ok.push('formulas and long table cells keep their place on a phone');
else findings.push({ id: 'PHONE LAYOUT', detail: lost.join(' | ') });

// ---------------------------------------------------------------------------
// 12. No decoration that says nothing: an emoji in a heading, a label or a
//     button, a color written into a heading or a table cell, a tinted note.
//     And no fixed number of columns in a lesson, because a phone has room for
//     one. A script may color a cell, since some mark a value over its limit.
// ---------------------------------------------------------------------------
const PICTURE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
const COLORED = /(?:^|;)\s*(?:color|background(?:-color|-image)?)\s*:/;
const decor = html => {
    const still = html.replace(/<script\b[\s\S]*?<\/script>/g, ''), found = [];
    for (const [, tag, inner] of html.matchAll(/<(h[1-6]|button|summary|th|strong)\b[^>]*>([\s\S]{0,300}?)<\/\1>/g)) if (PICTURE.test(inner)) found.push('emoji in ' + tag);
    for (const [, tag, style] of html.matchAll(/<(h[1-6])\b[^>]*\bstyle="([^"]*)"/g)) if (COLORED.test(style)) found.push('color in ' + tag);
    for (const [, tag, style] of still.matchAll(/<(td|th|tr)\b[^>]*\bstyle="([^"]*)"/g)) if (COLORED.test(style)) found.push('color in ' + tag);
    for (const [, style] of still.matchAll(/\bstyle="([^"]*)"/g)) if (/grid-template-columns\s*:\s*(?:repeat\(\s*[2-9]\s*,|[\d.]+(?:fr|px|%)\s+[\d.])/.test(style)) found.push('fixed columns');
    for (const [, style] of still.matchAll(/<div\b[^>]*\bclass="notice"[^>]*\bstyle="([^"]*)"/g)) if (COLORED.test(style) || /border(?:-[a-z]+)?\s*:/.test(style)) found.push('styled note');
    return found;
};
const DECOR = ['<h3>\u{1F52C} Simulator Labs</h3>', '<strong>\u26A1 Fast</strong>', '<h3 style="margin: 0; color: #f59e0b;">A</h3>', '<script>x = \'<h4 style="color:red">A</h4>\'</script>', '<td style="color: #34d399;">Yes</td>', '<tr style="background: rgba(1,2,3,0.1)">', '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 9px">', '<div style="grid-template-columns: repeat(3, 1fr)">', '<div class="notice" style="background: #222">', '<div class="notice" style="border-color: red">'];
const BARE = ['<h3>Gain \u2192 bandwidth</h3>', '<h3 style="margin: 0">A</h3>', '<td style="text-align: center">1</td>', '<script>x = \'<td style="color:\' + c + \'">\'</script>', '<div style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr))">', '<div class="notice" style="margin-top: 15px">', '<p style="color: var(--muted)">A</p>'];
const misread = DECOR.filter(x => !decor(x).length).concat(BARE.filter(x => decor(x).length));
const decorated = lessonFiles.map(f => [f, decor(fs.readFileSync(path.join(HOME, f), 'utf8'))]).filter(([, l]) => l.length);
const noteRules = rulesOf(SHEET).filter(([name]) => name.split(',').some(s => /(?:^|\s)\.notice$/.test(s.trim()))).map(([, body]) => body).join(';');
const plainNote = /border/.test(noteRules) && !/background(?:-color|-image)?\s*:(?!\s*(?:none|transparent))/.test(noteRules);
if (!decorated.length && !misread.length && plainNote) ok.push('no emoji, colored headings or cells, fixed columns or tinted notes');
else findings.push({ id: 'DECORATION', detail: misread.length ? 'The search is wrong about: ' + misread.join(' | ') : !plainNote ? 'The style of .notice has a background or is gone.' : decorated.map(([f, l]) => f + ': ' + [...new Set(l)].join(', ')).join(' | ') });

// ---------------------------------------------------------------------------
// 13. A browser drops a rule that it cannot read, without a word. The short form
//     of a grid with named areas must not contain repeat(). Such a rule once
//     left two pictures lying on top of each other.
// ---------------------------------------------------------------------------
const unread = css => rulesOf(css).filter(([, body]) => /grid(?:-template)?\s*:[^;]*["'][^;]*\brepeat\(/.test(body)).map(([name]) => name);
const DROPPED = ['.a{grid-template:"a b" auto / repeat(2, 1fr)}', ".a { display: grid; grid: 'a b' auto / repeat(2, minmax(0, 1fr)); gap: 2px }"], READ = ['.a{grid-template:"a b" auto / 1fr 1fr}', '.a{grid-template-areas:"a b";grid-template-columns:repeat(2,1fr)}', '.a{grid-template:auto / repeat(2,1fr)}'];
const unsure = DROPPED.filter(x => !unread(x).length).concat(READ.filter(x => unread(x).length)), dropped = [SHEET, ...OTHERS].flatMap(unread);
if (!dropped.length && !unsure.length) ok.push('no grid rule that a browser drops');
else findings.push({ id: 'RULE THE BROWSER DROPS', detail: unsure.length ? 'The search is wrong about: ' + unsure.join(' | ') : dropped.join(' | ') });

// ---------------------------------------------------------------------------
// A displayed formula hides what sticks out of its box, and letters stick out
// by a pixel or two. Without room above and below, more than half of the
// formulas of the course lost the edge of a letter.
// ---------------------------------------------------------------------------
function cramped(css) {
    const rooms = rulesOf(css).filter(([names]) => names.split(',').some(s => s.trim() === 'mjx-container[display="true"]')).flatMap(([, body]) => [...body.matchAll(/(?:^|;)\s*padding(?:-block|-top|-bottom)?\s*:\s*([^;!]+)/g)].map(m => parseFloat(m[1])));
    return !rooms.length || rooms.some(px => !(px >= 3));
}
const ROOMY = ['mjx-container[display="true"] { padding-block: 3px; margin: 0 }'], TIGHT = ['mjx-container[display="true"] { margin: 0 }', ROOMY[0] + ' @media (max-width: 9px) { mjx-container[display="true"] { padding: 0 } }', 'mjx-container[display="true"] { padding-block: 1px }'];
const misjudged = TIGHT.filter(x => !cramped(x)).concat(ROOMY.filter(cramped));
if (!cramped(SHEET) && !misjudged.length) ok.push('room for the letters above and below a displayed formula');
else findings.push({ id: 'FORMULA WITHOUT ROOM', detail: misjudged.length ? 'The search is wrong about: ' + misjudged.join(' | ') : 'mjx-container[display="true"] needs padding-block: 3px in every rule that sets its padding' });

// ---------------------------------------------------------------------------
// 14. A phone keeps :hover on the button that was touched last. When :hover has
//     the same background as the chosen button, a button that does nothing looks
//     as if it were on. Such a :hover has to stand in @media (hover: hover).
//     A link is left out, because a touch opens it and it is then the chosen one.
// ---------------------------------------------------------------------------
const CHOSEN = /(?:\[(?:aria-(?:pressed|selected|checked|current)|data-on)(?:="[a-z]+")?\]|\.(?:active|is-active|is-on|selected))$/;
function touched(css) {
    let rest = css.replace(/\/\*[\s\S]*?\*\//g, '');
    for (let at; (at = rest.search(/@media[^{]*\(hover:\s*hover\)[^{]*\{/)) >= 0;) {
        let i = rest.indexOf('{', at) + 1;
        for (let depth = 1; depth && i < rest.length; i++) depth += rest[i] === '{' ? 1 : rest[i] === '}' ? -1 : 0;
        rest = rest.slice(0, at) + rest.slice(i);
    }
    const looks = rulesOf(rest).flatMap(([names, body]) => { const m = /(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/.exec(body); return m ? names.split(',').map(s => [s.trim(), m[1].replace(/\s+/g, '')]) : []; });
    const chosen = looks.filter(([name]) => CHOSEN.test(name)).map(([name, look]) => name.replace(CHOSEN, '') + '|' + look);
    return looks.filter(([name, look]) => name.endsWith(':hover') && !/(?:^|[\s>+~])a:hover$/.test(name) && chosen.includes(name.slice(0, -6) + '|' + look)).map(([name]) => name);
}
const LIT = ['.a button:hover, .a button[aria-pressed="true"] { background: rgba(1, 2, 3, .1); }', '.b:hover{color:red;background:#123}.b.active { background: #123 }'], UNLIT = ['.a button[data-on="true"] { background: #123 } @media (hover: hover) { .a button:hover { background: #123; } }', '.b:hover { background: #111 } .b.active { background: #123 }', '.c:hover { background: #123 } .d.active { background: #123 }', '.e a[aria-current], .e a:hover { background: #123 }'];
const unlit = LIT.filter(x => !touched(x).length).concat(UNLIT.filter(x => touched(x).length)), lit = [SHEET, ...OTHERS].flatMap(touched);
if (!lit.length && !unlit.length) ok.push('no button that looks chosen because it was touched');
else findings.push({ id: 'LIT AFTER A TOUCH', detail: unlit.length ? 'The search is wrong about: ' + unlit.join(' | ') : lit.join(' | ') });

// ---------------------------------------------------------------------------
// 15. A phone whose screen also takes a pen can report a fine pointer, so a rule
//     for (pointer: coarse) alone leaves it with the small buttons of a desktop.
//     Each such query needs a twin that asks for (hover: none).
// ---------------------------------------------------------------------------
const penless = css => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@media([^{]*)\{/g)].flatMap(m => { const all = m[1].split(',').map(q => q.replace(/\s+/g, '')); return all.filter(q => q.includes('(pointer:coarse)') && !all.includes(q.replace('(pointer:coarse)', '(hover:none)'))); });
const PEN = ['@media (pointer: coarse) { a { color: red } }', '@media (pointer:coarse) and (max-height: 500px), (hover: none) { a { color: red } }'], PENS = ['@media (pointer: coarse), (hover: none) { a { color: red } }', '@media (hover:none) and (max-height:500px),(pointer: coarse) and (max-height: 500px) { a { color: red } }', '@media (hover: hover) { a { color: red } }'];
const penWrong = PEN.filter(x => penless(x).length !== 1).concat(PENS.filter(x => penless(x).length)), pens = [SHEET, ...OTHERS].flatMap(penless);
if (!pens.length && !penWrong.length) ok.push('every rule for a finger also reaches a phone that takes a pen');
else findings.push({ id: 'PEN SCREEN LEFT OUT', detail: penWrong.length ? 'The search is wrong about: ' + penWrong.join(' | ') : pens.join(' | ') });

// ---------------------------------------------------------------------------

console.log(ok.length + ' layout invariants hold');
ok.forEach(o => console.log('    ' + o));

if (!findings.length) {
    console.log('\nPASS - the layout rules that were hard to find are still in place.');
    process.exit(0);
}

console.log('\n' + findings.length + ' FINDINGS\n');
findings.forEach(f => console.log('  ' + f.id + '\n      ' + f.detail + '\n'));
process.exit(1);
