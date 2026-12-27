'use strict';
/* A larger signal has to look larger. This test moves every slider of every lesson that draws a two-trace
 * scope (GridArt.scope and GridArt.switchScope) from one end to the other, three times: with the other
 * sliders at their start, at their lowest and at their highest value. It measures the curves in the finished
 * drawing. When the signal grows, its drawn height may not shrink, and the other way around. No curve may
 * leave its grid. With the other sliders at their start, the printed limits may not change either, except where
 * the chart says "scale grew". A starting trace below 18% of its grid needs an Auto fit button. Auto fit has to
 * scale the starting trace and the current trace of a channel by the same factor. It may not make them smaller.
 * The printed limits have to belong to the curve. The limits also stay the same in every corner of the sliders and
 * for every menu entry and typed value, unless the chart says "scale grew". Three charts that are no scopes have the
 * same rule, see AXES. The Auto fit button is pressed once in a copy of the kit. A slider with more than 61 positions
 * is moved in larger steps. A lesson names Auto fit if and only if one of its charts has the button.
 * A slider end that moves every trace by less than the width of its line is on record in HIDDEN. Its caption has
 * to say where to look. test-astra-response-labs sweeps the signal labs of practical-schematics.js.
 *   node tools/test-scope-scales.js [--list]     --list prints every fault and every sweep from the start that widens a scale */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const { render } = require('./test-diagram-geometry.js');
const list = process.argv.includes('--list');
const HEIGHT = 70;      // drawing units of one grid, see drawScope() in assets/grid-art.js
const SMALL = 0.18;     // a starting trace below this share of its grid needs Auto fit
const LINE = 2.2;       // width of a trace
const HIDDEN = ['06-11 id 1', '06-11 id 30', '06-11 rdson 5', '06-11 rdson 100', '23-08 audio-bias 50'];
// Charts drawn without scope(): lesson, host, a part of the drawing's name, and which of its numbers stand on an axis.
const AXES = [['05/lesson-21', 'foldback-plot', '', () => true], ['06/lesson-11', 'gate-interval', '', (x, y) => y > 250], ['12/lesson-15', 'sens-canvas', 'white noise', () => true]];
const WIDENS = 3;       // sweeps from the start that leave the fixed scale, on record. More of them are a mistake.
const LISTEN = `<script>(function () { const G = window.GridArt, scope = G.scope, converter = G.switchScope; document.scopes = [];
    G.scope = function (title, duration, tracks) { const svg = scope.apply(G, arguments);
        document.scopes.push({ title: title, svg: svg, tracks: tracks.map(function (t) { const v = t.points.map(function (p) { return p[1]; }); return { name: t.label + ' (' + t.unit + ')', low: Math.min.apply(null, v), high: Math.max.apply(null, v), size: Math.max.apply(null, v) - Math.min.apply(null, v), extra: t.extraHeight || 0 }; }) }); return svg; };
    G.switchScope = function (title, f, d, voltage) { const r = converter.apply(G, arguments);
        document.scopes.push({ title: title, svg: r.graph, tracks: [{ name: 'Switch node (V)', low: Math.min(voltage[0], voltage[1]), high: Math.max(voltage[0], voltage[1]), size: Math.abs(voltage[0] - voltage[1]), extra: 0 }, { name: 'Output above trough (mV)', low: 0, high: 1000 * r.pp, size: 1000 * r.pp, extra: 0 }] }); return r; }; })();</script>`;

/** Upper and lower edge of one curve in a finished drawing, or null if it is not drawn. */
function curve(svg, mark) {
    const tag = (svg.match(/<path [^>]+>/g) || []).find(p => p.includes('data-mark="' + mark + '"'));
    if (!tag) return null;
    const y = / d="([^"]+)"/.exec(tag)[1].match(/-?[\d.]+/g).map(Number).filter((n, i) => i % 2);
    return [Math.min(...y), Math.max(...y)];
}
/** The curves of one look at the page. A chart with Auto fit holds two drawings, the fixed one first. */
function curves(scopes) {
    const seen = new Map(), out = new Map();
    for (const { svg, tracks } of scopes) tracks.forEach((t, i) => {
        const n = (seen.get(t.name) || 0) + 1; seen.set(t.name, n);
        const views = svg.split('</svg>').slice(0, -1), channel = i ? 'output' : 'input', edge = 38 + i * 124;
        assert(views.length === 1 || views.length === 2 && svg.includes('class="plot-range"'), t.name + ': one drawing, or two with a button');
        views.forEach((view, k) => {
            const at = curve(view, channel), start = curve(view, 'reference-' + channel);
            assert(at, channel + ' is missing from the drawing');
            const outside = Math.max(...[at, start].filter(Boolean).map(([top, bottom]) => Math.max(edge - top, bottom - edge - HEIGHT - t.extra)));
            const half = view.split('data-mark="input"')[i];
            // The highest and the lowest number beside the grid are its limits. The data has to stand where they put it.
            const marks = [...half.matchAll(/<text x="56" y="([-\d.]+)"[^>]*>([^<]+)</g)].map(m => [Number(m[1]), Number(m[2])]).sort((a, b) => a[0] - b[0]);
            const hi = marks[0][1], lo = marks[marks.length - 1][1], place = v => edge + (HEIGHT + t.extra) * (hi - v) / (hi - lo);
            if (marks.length > 1) assert(hi > lo && Math.abs(place(t.high) - at[0]) < 0.6 && Math.abs(place(t.low) - at[1]) < 0.6, t.name + ': the limits ' + lo + ' to ' + hi + ' do not belong to the curve');
            assert(k || !half.includes('>auto fit<'), t.name + ': the fixed drawing says auto fit');
            out.set(t.name + (n > 1 ? ' ' + n : '') + (k ? ', Auto fit' : ''), {
                size: t.size, drawn: at[1] - at[0], first: start && start[1] - start[0], outside, near: k === 1, fit: views.length === 2, share: (at[1] - at[0]) / (HEIGHT + t.extra),
                wider: half.includes('>scale grew<'), limits: [...half.matchAll(/<text x="56"[^>]*>([^<]+)</g)].map(m => m[1]).join(' to ')
            });
        });
    });
    return out;
}
/** How far a chart moves its traces away from the starting ones, in the view that shows it best. Null while both agree. */
function shift(svg) {
    const path = (view, mark) => {
        const tag = (view.match(/<path [^>]+>/g) || []).find(p => p.includes('data-mark="' + mark + '"'));
        const n = tag ? / d="([^"]+)"/.exec(tag)[1].match(/-?[\d.]+/g).map(Number) : [];
        return n.filter((x, i) => i % 2 === 0).map((x, i) => [x, n[2 * i + 1]]);
    };
    const toLine = ([x, y], [a, b], [c, d]) => {
        const l = (c - a) ** 2 + (d - b) ** 2, t = l && Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l));
        return Math.hypot(x - a - t * (c - a), y - b - t * (d - b));
    };
    const away = (from, to) => {
        let far = 0; const step = Math.max(1, Math.floor(from.length / 150));
        for (let i = 0; i < from.length; i += step) {
            let near = Infinity;
            for (let j = 1; j < to.length; j++) near = Math.min(near, toLine(from[i], to[j - 1], to[j]));
            far = Math.max(far, near);
        }
        return far;
    };
    if (!svg.includes('>Starting waveform<')) return null;
    let most = 0;
    for (const view of svg.split('</svg>').slice(0, -1)) for (const channel of ['input', 'output']) {
        const now = path(view, channel), start = path(view, 'reference-' + channel);
        if (start.length) most = Math.max(most, away(now, start), away(start, now));
    }
    return most;
}
/** Two drawings that disagree about which signal is larger. */
const reversed = (a, b) => Math.abs(b.size - a.size) > 0.02 * Math.max(a.size, b.size) && Math.abs(b.drawn - a.drawn) > 1 && (b.size - a.size) * (b.drawn - a.drawn) < 0;

const has = (tag, name) => (new RegExp('\\b' + name + '="([^"]*)"').exec(tag) || [])[1];
const fire = el => { for (const kind of ['input', 'change']) for (const fn of (el._listeners && el._listeners.get(kind)) || []) fn({ target: el }); };
const slidersOf = (src, doc) => [...src.matchAll(/<input\b[^>]*type="range"[^>]*>/g)].map(([tag]) => {
    const el = has(tag, 'id') && doc.getElementById(has(tag, 'id'));
    return el && { id: has(tag, 'id'), el, home: el.value, min: +has(tag, 'min'), max: +has(tag, 'max'), step: +has(tag, 'step') || 1 };
}).filter(Boolean);
/** Every mix of the slider ends (and starts, up to five sliders), every menu entry, and typed values five times smaller and larger. */
function corners(src, doc, sliders, found) {
    const draw = () => { doc.scopes.length = 0; for (const s of triggers) fire(s.el); return curves(doc.scopes); };
    const picture = s => { doc.scopes.length = 0; fire(s.el); return doc.scopes.map(x => x.svg).join(''); };
    const active = sliders.filter(s => { const start = picture(s), moved = ['min', 'max'].some(e => { s.el.value = String(s[e]); return picture(s) !== start; }); s.el.value = s.home; fire(s.el); return moved; });
    const drawn = new Set(), triggers = active.filter(s => { fire(s.el); picture(s); const fresh = doc.scopes.map(x => x.title.replace(/[\d.]+/g, '#')).filter(t => !drawn.has(t)); fresh.forEach(t => drawn.add(t)); return fresh.length; });
    if (!triggers.length) return;
    const first = draw();
    const look = where => {
        let now; try { now = draw(); } catch (e) { found.faults.push(['corner', where, '', e.message]); return; }
        found.looks++;
        for (const [name, t] of now) {
            if (t.outside > 0.6) found.faults.push(['corner', where, name, 'leaves its grid by ' + t.outside.toFixed(1)]);
            if (!t.near && !t.wider && first.has(name) && t.limits !== first.get(name).limits) found.faults.push(['corner', where, name, 'its limits change from ' + first.get(name).limits + ' to ' + t.limits]);
        }
    };
    const ends = active.length > 5 ? ['min', 'max'] : ['home', 'min', 'max'];
    for (let n = 0; n < ends.length ** active.length; n++) {
        active.forEach((s, i) => { s.el.value = String(s[ends[Math.floor(n / ends.length ** i) % ends.length]]); });
        look(active.map(s => s.id + ' ' + s.el.value).join(', '));
    }
    active.forEach(s => { s.el.value = s.home; });
    const others = [...src.matchAll(/<select\b[^>]*>[\s\S]*?<\/select>/g)].map(([tag]) => [has(tag, 'id'), [...tag.matchAll(/<option\b[^>]*value="([^"]*)"/g)].map(m => m[1])])
        .concat([...src.matchAll(/<input\b[^>]*type="(?:text|number)"[^>]*>/g)].map(([tag]) => [has(tag, 'id'), [0.2, 5].map(k => String(k * has(tag, 'value')))]));
    for (const [id, values] of others) {
        const el = id && doc.getElementById(id); if (!el) continue;
        const home = el.value;
        for (const value of values) { el.value = value; fire(el); look(id + ' ' + value); }
        el.value = home; fire(el);
    }
    doc.scopes.length = 0;
}
/** The numbers on the axes of a chart that is no scope, at every value of every slider. */
function axes([lesson, host, name, onAxis], mutate = s => s) {
    const src = mutate(fs.readFileSync('lessons/module-' + lesson + '.html', 'utf8')), doc = render('lessons/module-' + lesson + '.html', () => src).document, faults = [];
    const read = () => {
        const view = doc.getElementById(host).innerHTML.split('</svg>').slice(0, -1).filter(v => v.includes(name)).pop();
        assert(view, lesson + ' has no chart in ' + host);
        return { grew: view.includes('scale grew'), numbers: [...view.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"[^>]*>(-?[\d.]+)</g)].filter(m => onAxis(+m[1], +m[2])).map(m => m[3]).join(' ') };
    };
    const start = read(); assert(start.numbers && !start.grew, lesson + ' ' + host + ' has no numbers at the start');
    for (const s of slidersOf(src, doc)) {
        for (let v = s.min; v <= s.max + 1e-9; v += s.step) { s.el.value = String(Number(v.toFixed(8))); fire(s.el); const now = read(); if (now.grew === (now.numbers === start.numbers)) faults.push([lesson, s.id + ' ' + s.el.value, 'axis numbers ' + now.numbers + ' instead of ' + start.numbers]); }
        s.el.value = s.home; fire(s.el);
    }
    // Every mix of start and ends. A typed value counts as a slider that goes from a fifth of its start to five times as much.
    const typed = [...src.matchAll(/<input\b[^>]*type="(?:text|number)"[^>]*>/g)].map(([tag]) => { const el = doc.getElementById(has(tag, 'id')), home = el.value; return { id: has(tag, 'id'), el, home, min: 0.2 * home, max: 5 * home }; });
    const all = [...slidersOf(src, doc), ...typed];
    for (let n = 0; n < 3 ** all.length; n++) {
        all.forEach((s, i) => { s.el.value = String([s.home, s.min, s.max][Math.floor(n / 3 ** i) % 3]); });
        all.forEach(s => fire(s.el));
        if (!doc.getElementById(host).innerHTML.includes('</svg>')) continue;   // the page refuses these values
        const now = read();
        if (now.grew === (now.numbers === start.numbers)) faults.push([lesson, all.map(s => s.id + ' ' + s.el.value).join(', '), 'axis numbers ' + now.numbers + ' instead of ' + start.numbers]);
    }
    return faults;
}
/** Press Auto fit in a copy of the kit. The next drawing has to keep the choice until the lesson changes. */
function button(kit) {
    const on = {}, window = { location: { hash: '#module-1/lesson-1' }, addEventListener: (k, f) => { on[k] = f; }, document: { addEventListener: (k, f) => { on[k] = f; } } };
    vm.runInNewContext(kit, { window });
    const track = label => ({ label, unit: 'V', range: [-5, 5], points: [[0, 0], [1, 0.5]], reference: [[0, 0], [1, 1]] }), draw = () => window.GridArt.scope('Test', '1 ms', [track('A'), track('B')], { fit: true });
    const before = draw(), state = { near: false, label: /aria-label="([^"]*Test)"/.exec(before)[1] }; assert(!before.includes('is-near'));
    const box = { dataset: { scope: /data-scope="([^"]*)"/.exec(before)[1] }, classList: { toggle: (c, yes) => { state.near = yes; } } };
    const target = { closest: s => s === '.ga-scope' ? box : target, getAttribute: () => state.label, setAttribute: (k, v) => { state.label = v; } };
    on.click({ target }); assert(state.near && target.textContent === 'Use fixed scale' && state.label === 'Use fixed scale, Test', 'the button does not switch the drawing');
    assert(draw().includes('is-near'), 'the choice is lost at the next slider move');
    on.click({ target }); assert(!state.near && target.textContent === 'Auto fit' && !draw().includes('is-near'), 'the button does not switch back');
    on.click({ target }); on.hashchange(); assert(!draw().includes('is-near'), 'the choice outlives the lesson');
}

function sweep(file, mutate = s => s) {
    const original = fs.readFileSync(file, 'utf8'), src = mutate(original);
    const doc = render(file, () => src.replace('<script', () => LISTEN + '<script')).document;
    const found = { charts: doc.scopes.length, button: doc.scopes.some(s => s.svg.includes('class="plot-range"')), controls: 0, looks: 0, faults: [], widens: [], hidden: [] };
    for (const [name, t] of curves(doc.scopes)) if (!t.near && !t.fit && t.size > 0 && t.share < SMALL)
        found.faults.push(['start', '', '', name, 'fills only ' + (100 * t.share).toFixed(0) + '% of its grid and has no Auto fit']);
    const sliders = slidersOf(src, doc);
    corners(src, doc, sliders, found);
    for (const others of ['home', 'min', 'max']) for (const s of sliders) {
        for (const o of sliders) if (o !== s) o.el.value = String(o[others]);
        const count = Math.round((s.max - s.min) / s.step), jump = Math.max(1, Math.ceil(count / (others === 'home' ? 60 : 24)));
        let before = null, moved = false, still = new Map(), widens = false;
        for (let n = 0; n <= count; n += n < count && n + jump > count ? count - n : jump) {
            const value = Number((s.min + n * s.step).toFixed(8)); s.el.value = String(value); doc.scopes.length = 0; fire(s.el);
            if (!doc.scopes.length) { before = null; continue; }
            moved = true; found.looks++;
            if (others === 'home' && (n === 0 || n === count)) for (const { svg, title } of doc.scopes) {
                const far = shift(svg);
                if (far !== null && far < LINE) found.hidden.push([s.id + ' ' + value, title, far.toFixed(1)]);
            }
            let now; try { now = curves(doc.scopes); } catch (e) { found.faults.push([s.id, value, value, others, e.message]); break; }
            for (const [name, t] of now) {
                assert(Number.isFinite(t.size + t.drawn), file + ' ' + name);
                if (t.outside > 0.6) found.faults.push([s.id, value, value, name, 'leaves its grid by ' + t.outside.toFixed(1)]);
                if (t.near) {
                    const fixed = now.get(name.replace(/, Auto fit$/, ''));
                    if (t.drawn < fixed.drawn - 0.5) found.faults.push([s.id, value, value, name, 'Auto fit makes the trace smaller']);
                    if (fixed.first > 1 && fixed.drawn > 1 && Math.abs(t.drawn / t.first / (fixed.drawn / fixed.first) - 1) > 0.03) found.faults.push([s.id, value, value, name, 'the two traces have different scales']);
                    continue;
                }
                const old = before && before.curves.get(name);
                if (old && reversed(old, t)) found.faults.push([s.id, before.value, value, name, old.size.toPrecision(4) + ' → ' + t.size.toPrecision(4) + ', drawn ' + old.drawn.toFixed(0) + ' → ' + t.drawn.toFixed(0) + ', others at ' + others]);
                if (others !== 'home') continue;
                if (t.wider) widens = true;
                else {
                    const first = still.get(name) || t.limits; still.set(name, first); assert(first, name + ' has no printed limits');
                    if (t.limits !== first) found.faults.push([s.id, value, value, name, 'its limits change from ' + first + ' to ' + t.limits]);
                }
            }
            before = { value, curves: now };
        }
        if (moved && others === 'home') found.controls++;
        if (widens) found.widens.push(s.id);
        s.el.value = s.home;
        for (const o of sliders) o.el.value = o.home;
        doc.scopes.length = 0; fire(s.el);
    }
    return found;
}

if (require.main === module) {
    // The old scales, planted again, have to be found.
    const plant = (file, from, to) => {
        const r = sweep(file, s => { assert(s.includes(from), 'no place to plant in ' + file); return s.replace(from, to); });
        assert(r.faults.length, file + ' passes with the old scale ' + to);
    };
    // A scale that doubles in one corner only, false limits, a dead button and a forgotten choice.
    plant('lessons/module-12/lesson-14.html', 'function track(label,unit,pp,ref,top) {', 'function track(label,unit,pp,ref,top) { if(dc<70&&pole>50&&v<50)while(top<pp*.5)top*=2;');
    const sample = () => { const file = 'lessons/module-08/lesson-07.html', src = fs.readFileSync(file, 'utf8'); return render(file, () => src.replace('<script', () => LISTEN + '<script')).document.scopes; };
    curves(sample());
    for (const spoil of [s => s.replace(/>5</g, '>10<').replace(/>-5</g, '>-10<'), s => s.replace(/>5</g, '>x<').replace(/>-5</g, '>5<').replace(/>x</g, '>-5<')])
        assert.throws(() => curves(sample().map(x => ({ ...x, svg: spoil(x.svg) }))), /do not belong/);
    const kit = fs.readFileSync('assets/grid-art.js', 'utf8'); button(kit);
    for (const [from, to] of [["box.classList.toggle('is-near',near);", ''], ['if(near) fitted.add(key); else fitted.delete(key);', '']]) {
        assert.equal(kit.split(from).length, 2, 'no place to plant ' + from);
        assert.throws(() => button(kit.replace(from, () => to)));
    }
    const loose = AXES.flatMap(a => axes(a)); assert(!loose.length, loose.slice(0, 5).map(x => x.join(' | ')).join('\n'));
    assert(axes(AXES[2], s => { const from = 'const limit=3*Math.max(45,', to = 'const limit=3*Math.max(nv>2000?40:45,'; assert(s.includes(from)); return s.replace(from, to); }).length, 'a noise axis that changes without a word passes');
    // A scale that grows without a word, when two controls are away from their start.
    for (const [chart, from, to] of [[AXES[1], "maxMV>600 && A.text(276,188,'scale grew'", "false && A.text(276,188,'scale grew'"], [AXES[2], "(limit>135?', scale grew':'')", "''"]])
        assert(axes(chart, s => { assert(s.includes(from), 'no place to plant ' + from); return s.replace(from, () => to); }).length, 'a scale of ' + chart[0] + ' grows without a word');
    plant('lessons/module-01/lesson-14.html', "unit:'V',range:[-2,2]", "unit:'V',range:peak>1?[-4,4]:[-2,2]");
    plant('lessons/module-08/lesson-07.html', 'const range=[-5,5];', 'const range=a<=2?[-2,2]:[-5,5];');
    plant('lessons/module-08/lesson-05.html', 'range:[-32,32],', '');
    plant('lessons/module-24/lesson-03.html', 'range=[0,24];', 'range=[0,supply<=12?12:24];');
    plant('lessons/module-12/lesson-15.html', '],{fit:true})', '])');
    // A scale so large that no slider moves the trace visibly.
    assert(sweep('lessons/module-08/lesson-07.html', s => s.replace('const range=[-5,5];', 'const range=[-5000,5000];')).hidden.length, 'a hidden trace passes');
    const named = file => /Auto fit/.test(fs.readFileSync(file, 'utf8')), silent = sweep('lessons/module-23/lesson-08.html', s => s.replace('],{fit:true,same:true})', '],{same:true})'));
    assert(named('lessons/module-23/lesson-08.html') && !silent.button, 'a lesson without its Auto fit button passes');
    let lessons = 0, charts = 0, controls = 0, looks = 0; const faults = [], widens = [], hidden = [];
    for (const dir of fs.readdirSync('lessons')) for (const f of fs.readdirSync(path.join('lessons', dir)).filter(f => f.endsWith('.html'))) {
        const file = 'lessons/' + dir + '/' + f, id = dir.slice(7) + '-' + f.slice(7, 9);
        if (!/\b(scope|switchScope)\(/.test(fs.readFileSync(file, 'utf8'))) continue;
        const r = sweep(file); lessons++; charts += r.charts; controls += r.controls; looks += r.looks;
        assert(r.charts, file + ' calls the scope, but no chart was seen');
        if (named(file) !== r.button) faults.push([id, '', 'the text names Auto fit and no chart has the button, or the other way around']);
        for (const x of r.faults) faults.push([id, ...x]);
        for (const x of r.widens) widens.push(id + ' ' + x);
        for (const x of r.hidden) hidden.push([id + ' ' + x[0], x[1], x[2]]);
    }
    if (list) console.log('Sweeps that widen a scale: ' + widens.join(', ') + '\nSlider ends that move no trace by the width of its line:\n' + hidden.map(x => '  ' + x.join(' | ')).join('\n'));
    const unseen = [...new Set(hidden.map(x => x[0]))];
    for (const x of unseen) if (!HIDDEN.includes(x)) faults.push([x, '', 'moves no trace by the width of its line. Show it, or say in the caption where to look and add it to HIDDEN']);
    for (const x of HIDDEN) if (!unseen.includes(x)) faults.push([x, '', 'is visible now. Take it out of HIDDEN']);
    if (faults.length) {
        for (const x of list ? faults : faults.slice(0, 20)) console.log('  ' + x.join(' | '));
        console.log(`FAIL - ${faults.length} faults at ${new Set(faults.map(x => x[0] + ' ' + x[1])).size} sliders. ${lessons} lessons, ${charts} charts, ${controls} sliders, ${looks} looks.`);
        process.exit(1);
    }
    assert(widens.length <= WIDENS, 'these sweeps leave the fixed scale: ' + widens.join(', '));
    console.log(`PASS - in ${charts} scope charts of ${lessons} lessons a larger signal never looks smaller, at ${looks} settings of ${controls} sliders. ${widens.length} sweeps from the start widen a scale, ${HIDDEN.length} slider ends are on record as too small to see. 15 planted mistakes refused.`);
}
module.exports = { sweep, curves, reversed };
