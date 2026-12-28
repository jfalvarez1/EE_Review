'use strict';
// Lessons 3-16 and 3-17 (state space, Kalman filter), 29-13 and 29-14 (board files, board test).
// 1. Every setting of the eight labs against a separate calculation. Where the lesson uses a formula, this file
//    steps through the system or searches for the answer, so one wrong formula cannot confirm itself.
// 2. The charts keep one scale and one starting trace at every setting.
// 3. The step-by-step pictures: the numbers and the bits that they print.
// 4. The AI-made pictures of boards, and those of single parts in assets/figures/parts, which any lesson can use.
// Planted mistakes have to be refused.
const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');

// One exact step of dx/dt = Ax + b, from the power series of the matrix exponential.
function stepper(A, b, dt) {
    const M = [[...A[0], b[0]], [...A[1], b[1]], [0, 0, 0]], times = (P, Q) => P.map(r => Q[0].map((_, j) => r.reduce((s, v, k) => s + v * Q[k][j], 0)));
    let E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], term = E;
    for (let n = 1; n < 30; n++) { term = times(term, M).map(r => r.map(v => v * dt / n)); E = E.map((r, i) => r.map((v, j) => v + term[i][j])); }
    return x => [E[0][0] * x[0] + E[0][1] * x[1] + E[0][2], E[1][0] * x[0] + E[1][1] * x[1] + E[1][2]];
}
// The observer of 3-16 in small steps. It returns the speed estimate over time.
function observer(wo, reading, end, dt) {
    const slope = (t, a, b) => { const e = reading(t) - a; return [b + 1.4 * wo * e, wo * wo * e]; };
    let a = 0, b = 0; const speed = [0], n = Math.round(end / dt);
    for (let i = 0; i < n; i++) {
        const t = i * dt, p = slope(t, a, b), q = slope(t + dt / 2, a + dt / 2 * p[0], b + dt / 2 * p[1]), r = slope(t + dt / 2, a + dt / 2 * q[0], b + dt / 2 * q[1]), s = slope(t + dt, a + dt * r[0], b + dt * r[1]);
        a += dt / 6 * (p[0] + 2 * q[0] + 2 * r[0] + s[0]); b += dt / 6 * (p[1] + 2 * q[1] + 2 * r[1] + s[1]); speed.push(b);
    }
    return speed;
}
const ripple = t => 0.65 * Math.sin(9 * t) + 0.35 * Math.sin(17 * t + 1.1), rippleSize = {};
// Effective value of the speed error for a ripple of size 1, over one common period (2π) after the start has died out.
function noiseSize(wo) {
    if (rippleSize[wo]) return rippleSize[wo];
    const n = 3200, dt = 2 * Math.PI / n, v = observer(wo, ripple, 8 * Math.PI, dt).slice(3 * n, 4 * n);
    return rippleSize[wo] = Math.sqrt(v.reduce((s, x) => s + x * x, 0) / n);
}
// The gain of the filter after so many rounds that it no longer changes.
const settled = (Q, R) => { let P = 1, K = 0; for (let i = 0; i < 4000; i++) { K = (P + Q) / (P + Q + R); P = K * R; } return K; };
const NOISE_IN_LESSON = html => JSON.parse('[' + /const NOISE = \[([\s\S]*?)\];/.exec(html)[1] + ']');

const expected = {
    '3-16': (wn, z) => { const next = stepper([[0, 1], [-wn * wn, -2 * z * wn]], [0, wn * wn], 0.02); let x = [0, 0], top = 0; for (let i = 0; i < 250; i++) { x = next(x); top = Math.max(top, x[0]); } return [wn * wn, 2 * z * wn, top]; },
    '3-16-obs': (wo, size) => [observer(wo, t => t + size * ripple(t), 1, 0.001).pop(), size * noiseSize(wo)],
    '3-17': (Q, R, html) => {
        let x = 10, P = 4, sum = 0;
        NOISE_IN_LESSON(html).forEach((n, k) => { if (!k) return; const real = 10 + Math.max(0, Math.min(10, k - 9)), prior = P + Q; P = 1 / (1 / prior + 1 / R); x += P / R * (real + n - x); sum += (x - real) ** 2; });
        return [settled(Q, R), Math.sqrt(sum / 30)];
    },
    '3-17-cov': (Q, R) => [(25 + Q) / (25 + Q + R), settled(Q, R)],
    // The opening is 0.80 mm long: area of the opening over the area of its four walls.
    '29-13': (w, t) => [w * 0.8 / (2 * w * t + 2 * 0.8 * t), w / t],
    '29-13-pad': (m, gap) => { const pane = 2 - m - gap / 2; return [pane, 100 * 4 * pane * pane / 16]; },
    '29-14': (fixture, each) => { let low = 0, high = 1e6; for (let i = 0; i < 80; i++) { const n = (low + high) / 2; if (300 + each * n < fixture + n) low = n; else high = n; } const n = Number(low.toFixed(6)); return [Math.round(n), Math.round(300 + each * n)]; },
    '29-14-jtag': (others, mhz) => { const full = 300 + 200 * others, short = 300 + others, ms = bits => 200 * (bits + 5) / mhz / 1000; return [full, short, ms(full), ms(short)]; }
};
const loose = { '3-16-obs': 1e-4 };
const charted = ['3-16', '3-16-obs', '3-17', '3-17-cov', '29-13', '29-14', '29-14-jtag'];

const attribute = (tag, name) => Number(new RegExp(' ' + name + '="([^"]+)"').exec(tag)[1]);
function scale(svg) {
    const ticks = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="(middle|end)" font-size="16"[^>]*>([\d.]+)</g)];
    const side = ticks.filter(t => t[3] === 'end').map(t => [Number(t[4]), Number(t[2]) - 5]), foot = ticks.filter(t => t[3] === 'middle').map(t => [Number(t[4]), Number(t[1])]);
    assert(side.length > 1 && foot.length > 1, 'no numbers on the axes');
    const line = p => { const [a, b] = [p[0], p[p.length - 1]], slope = (b[1] - a[1]) / (b[0] - a[0]); for (const [v, at] of p) assert(Math.abs(a[1] + slope * (v - a[0]) - at) < 1e-6, 'uneven axis'); return v => a[1] + slope * (v - a[0]); };
    return { x: line(foot), y: line(side), text: JSON.stringify([side, foot]) };
}

function check(name, html) {
    const { context, document } = createLessonContext(html), fields = {}, labs = [], shown = {};
    let settings = 0, numbers = 0;
    for (const [, id, min, max, step, start] of html.matchAll(/<input type="range" id="([^"]+)" min="([^"]+)" max="([^"]+)" step="([^"]+)" value="([^"]+)"/g)) {
        fields[id] = Array.from({ length: 1 + Math.round((max - min) / step) }, (_, j) => Number((Number(min) + j * step).toFixed(6)));
        const el = document.getElementById(id);
        el.value = el.defaultValue = start;
    }
    const mount = context.EngineeringLab, steps = context.GridArt.steps, panels = context.GridArt.panels;
    context.EngineeringLab = (id, model, title) => { labs.push([id, model]); mount(id, model, title); };
    context.GridArt.steps = (host, list, o) => { shown[host] = list; return steps(host, list, o); };
    context.GridArt.panels = (host, list, o) => { shown[host] = list; return panels(host, list, o); };
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    assert.equal(labs.length, 2, name + ': two labs');
    for (const [id, model] of labs) {
        const key = id.replace('study-', ''), right = expected[key];
        assert(right, id + ' has no check here');
        let seen, trace;
        for (const a of fields[id + '-a']) for (const b of fields[id + '-b']) {
            const at = id + ' at ' + a + ' and ' + b + ': ', [svg, message, values] = model(a, b, context.StudyPlot), wanted = right(a, b, html);
            assert(svg && message && !/NaN|Infinity|undefined/.test(svg + message), at + 'broken output');
            assert.equal(values.length, wanted.length, at + 'count of numbers');
            wanted.forEach((v, i) => { assert(Math.abs(values[i] - v) < (loose[key] || 1e-7), at + 'number ' + i + ' is ' + values[i] + ', not ' + v); numbers++; });
            settings++;
            if (!charted.includes(key)) continue;
            const s = scale(svg), dashed = [...svg.matchAll(/<polyline[^>]*stroke-dasharray[^>]*points="([^"]+)"/g)];
            assert.equal(s.text, seen || (seen = s.text), at + 'the scale moved');
            assert(dashed.length, at + 'no starting trace');
            assert.equal(dashed[dashed.length - 1][1], trace || (trace = dashed[dashed.length - 1][1]), at + 'the starting trace moved');
            const dot = [...svg.matchAll(/<circle[^>]*r="(?:4\.5|5)"[^>]*>/g)].map(d => [attribute(d[0], 'cx'), attribute(d[0], 'cy')]);
            const near = (i, x, y) => assert(Math.abs(dot[i][0] - s.x(x)) < 1e-6 && Math.abs(dot[i][1] - s.y(y)) < 1e-6, at + 'dot ' + i + ' is not at its value');
            if (key === '29-13') near(0, a, wanted[0]);
            if (key === '29-14-jtag') { near(0, a, wanted[2]); near(1, a, wanted[3]); }
        }
    }
    return { settings, numbers, shown };
}

const files = { '3-16': 'module-03/lesson-16', '3-17': 'module-03/lesson-17', '29-13': 'module-29/lesson-13', '29-14': 'module-29/lesson-14' };
const lesson = name => fs.readFileSync('lessons/' + files[name] + '.html', 'utf8').replace(/\r/g, '');
let settings = 0, numbers = 0; const shown = {};
for (const name of Object.keys(files)) { const done = check(name, lesson(name)); settings += done.settings; numbers += done.numbers; Object.assign(shown, done.shown); }

// The four steps of one filter round: 20 °C with variance 4, Q = 1, sensor 22 °C with variance 4.
function round(list) {
    const text = list.map(s => (s.text + ' ' + s.svg).replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ')).join(' ');
    const prior = 4 + 1, K = prior / (prior + 4), estimate = 20 + K * 2, after = 1 / (1 / prior + 1 / 4);
    for (const n of [K.toFixed(3), (K * 2).toFixed(2), estimate.toFixed(2), after.toFixed(2)]) assert(text.includes(n), 'the filter round does not print ' + n);
}
round(shown['kf-round']);

// The scan strip: play its TMS values into the state machine of IEEE 1149.1 and count the shifted bits.
const NEXT = { Idle: ['Idle', 'Select'], Select: ['Capture', 'SelectIR'], Capture: ['Shift', 'Exit1'], Shift: ['Shift', 'Exit1'], Exit1: ['Pause', 'Update'], Pause: ['Pause', 'Exit2'], Exit2: ['Shift', 'Update'], Update: ['Idle', 'Select'] };
function strip(list) {
    const words = [...list[0].svg.matchAll(/<text[^>]*>([^<]*)</g)].map(m => m[1]), clocks = [];
    for (const w of words) if (/^\d$/.test(w)) clocks.push({ n: Number(w) }); else { const c = clocks[clocks.length - 1]; if (/^TMS/.test(w)) c.tms = Number(w.slice(4)); else if (/^b\d$/.test(w)) c.bit = w; else c.state = w; }
    let state = 'Idle', bits = 0;
    clocks.forEach((c, i) => { assert.equal(c.n, i + 1); assert.equal(c.bit, state === 'Shift' ? 'b' + bits++ : undefined, 'clock ' + c.n + ' shows the wrong bit'); state = NEXT[state][c.tms]; assert.equal(c.state, state, 'clock ' + c.n + ' leads to ' + state); });
    assert.deepEqual([clocks.length, bits, state], [9, 4, 'Idle']);
}
strip(shown['dr-scan-strip']);

// Boundary scan: what the pins of IC 2 read with a break in the middle trace and a pull-up behind it.
shown['scan-open'].forEach((s, i) => {
    const cells = [...s.svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([01])</g)].map(m => [Number(m[1]), Number(m[2]), m[3]]), column = x => cells.filter(c => Math.abs(c[0] - x) < 1).sort((a, b) => a[1] - b[1]).map(c => c[2]).join('');
    const sent = i === 3 ? '000' : '111';
    assert.equal(column(90), sent, 'cells of IC 1 in step ' + (i + 1));
    assert.equal(column(210), i < 2 ? '' : sent[0] + '1' + sent[2], 'cells of IC 2 in step ' + (i + 1));
});

// The four panes of the stencil drawing: 1.9 mm in a pad of 4.6 mm.
assert(shown['qfn-three'][2].text.includes((100 * 4 * 1.9 ** 2 / 4.6 ** 2).toFixed(1) + '%'));

// Width and height from the header of a JPEG.
function jpegSize(b) {
    for (let i = 2; i + 9 < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[i + 1])) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    throw Error('not a JPEG');
}
// AI-made pictures: the file is there and small, it is not stretched, the page names its parts and says who made it, and the offline build packs it.
const picture = (html, svg, host = Object.keys(shown).find(id => shown[id].some(s => s.svg === svg)), folder = 'board') => {
    const [, src, wide, high] = /<image href="([^"]+)" width="([\d.]+)" height="([\d.]+)"/.exec(svg);
    assert(new RegExp('^assets/figures/' + folder + '/[a-z0-9-]+\\.jpg$').test(src), src + ' is in another folder');
    assert(fs.existsSync(src), src + ' is missing');
    const [w, h] = jpegSize(fs.readFileSync(src));
    assert(Math.abs(wide / high / (w / h) - 1) < 0.01, src + ' is stretched: ' + w + ' by ' + h + ' pixels in a frame of ' + wide + ' by ' + high);
    assert(fs.statSync(src).size <= 250 * 1024, src + ' is larger than 250 KB');
    assert((svg.match(/<text /g) || []).length >= 2, src + ' names fewer than two parts');
    const at = html.indexOf('id="' + host + '"');
    assert.match(html.slice(at, at + 200), /<\/div>\s*<p class="fig-note">AI-made illustration/, src + ' has no note that it is AI-made');
    return src;
};
const pictures = Object.entries(shown).flatMap(([host, list]) => list.filter(s => s.svg.includes('<image ')).map(s => [['29-13', '29-14'].find(l => lesson(l).includes('id="' + host + '"')), s.svg]));
const used = pictures.map(([l, svg]) => picture(lesson(l), svg));
assert.deepEqual([...used].sort(), fs.readdirSync('assets/figures/board').map(f => 'assets/figures/board/' + f).sort(), 'a board picture is not used exactly once');
// Pictures of single parts. Each lesson that names the folder runs once, and its panels are collected.
const partPictures = (html, found = []) => {
    const { context, document } = createLessonContext(html), { panels } = context.GridArt;
    applyControlDefaults(html, document);
    context.GridArt.panels = (host, list, o) => { list.filter(s => s.svg.includes('<image ')).forEach(s => found.push([host, s.svg])); return panels(host, list, o); };
    for (const script of extractScripts(html)) new vm.Script(script).runInContext(context);
    return found.map(([host, svg]) => picture(html, svg, host, 'parts'));
};
const partLessons = fs.readdirSync('lessons').flatMap(m => fs.readdirSync('lessons/' + m).map(f => fs.readFileSync('lessons/' + m + '/' + f, 'utf8').replace(/\r/g, ''))).filter(html => html.includes('assets/figures/parts/'));
assert.deepEqual(partLessons.flatMap(html => partPictures(html)).sort(), fs.readdirSync('assets/figures/parts').map(f => 'assets/figures/parts/' + f).sort(), 'a picture of a part is not used exactly once');
const spoiled = (from, to, why) => { const html = partLessons.find(l => l.includes('solder-joints-tht')); assert.equal(html.split(from).length, 2, 'planted mistake not placed: ' + from); assert.throws(() => partPictures(html.replace(from, () => to)), why); };
spoiled('AI-made illustration', 'Photo', /AI-made/);
spoiled('width="360" height="175"/>', 'width="360" height="270"/>', /stretched/);
spoiled('parts/solder-joints-tht.jpg', 'parts/solder-joints.jpg', /is missing/);
// The offline build replaces only a path that stands in one piece between quotes. It stops by itself when one is left over.
const inOnePiece = html => (html.match(/(["'])assets\/figures\/(?:[a-z0-9-]+\/)+[a-z0-9-]+\.(?:svg|jpg)\1/g) || []).length === (html.match(/assets\/figures\//g) || []).length;
for (const m of fs.readdirSync('lessons')) for (const f of fs.readdirSync('lessons/' + m)) assert(inOnePiece(fs.readFileSync('lessons/' + m + '/' + f, 'utf8')), m + '/' + f + ' puts the path of a picture together from pieces, and the offline build would miss it');
assert(!inOnePiece("'<image href=\"assets/figures/board/' + file + '.jpg\"/>'"), 'a path made of pieces passes');
assert.throws(() => picture(lesson(pictures[0][0]).replace(/AI-made/g, 'Real'), pictures[0][1]), /AI-made/);

// Planted mistakes.
const broken = (name, from, to, why) => {
    const html = lesson(name);
    assert.equal(html.split(from).length, 2, 'planted mistake not placed: ' + from);
    assert.throws(() => check(name, html.replace(from, () => to)), why);
};
broken('3-16', 'if (Math.abs(z - 1) <= 0.001) return 1 - Math.exp(-wn * t) * (1 + wn * t);', 'if (Math.abs(z - 1) <= 0.001) return 1 - Math.exp(-wn * t);', /number 2 is/);
broken('3-17', 'const { X, Y, gridLines } = g.axes(0, 30, 5, 30,', 'const { X, Y, gridLines } = g.axes(0, 30, 5, 30 + Q,', /the scale moved|uneven axis/);
broken('29-13', 'g.dot(X(W), Y(Math.min(1.8, ar)), 4.5, dotCol)', 'g.dot(X(W), Y(Math.min(1.8, asp / 2)), 4.5, dotCol)', /dot 0 is not at/);
assert.throws(() => strip([{ svg: shown['dr-scan-strip'][0].svg.replace('TMS 1', 'TMS 0') }]), /clock 1/);

console.log('PASS - 8 labs at ' + settings.toLocaleString('en-US') + ' settings, ' + numbers.toLocaleString('en-US') + ' numbers, ' + charted.length + ' charts with fixed scales, one filter round, one scan of 4 bits and one open joint, ' + used.length + ' board pictures and ' + partLessons.length + ' lessons with pictures of parts. 7 planted mistakes refused.');
