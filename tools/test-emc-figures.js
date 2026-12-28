#!/usr/bin/env node
'use strict';

// Module 22 (EMI/EMC design): the pictures and the numbers behind them.
//
// Each lesson is run as it stands. Every menu option and both ends of every
// slider are tried, and every picture that comes out (GridArt.svg and
// ComponentModels.diagram) is measured with the rules of test-grid-figures:
// labels inside the drawing, apart, clear of lines and readable on a phone.
//
// The numbers are checked against the physics worked out again here, never
// against the lesson's own arithmetic, so a lesson and its test cannot be
// wrong together. Where a formula stops being valid the lesson must say so
// instead of printing a number, and that is tested too.
//
//   node tools/test-emc-figures.js          all lessons that have been redrawn
//   node tools/test-emc-figures.js 1 4      some lessons
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.dirname(__dirname);
process.chdir(ROOT);                                       // the lesson harness reads assets/ from the working folder
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults, labels } = require('./test-grid-figures');
const SYMBOLS = fs.readFileSync(path.join(ROOT, 'assets', 'component-models.js'), 'utf8');

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const number = s => parseFloat(String(s).replace('−', '-').replace(/,/g, ''));
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const label = svg => (attr(svg.match(/<svg\b[^>]*>/)[0], 'aria-label') || '').slice(0, 60);

/* Open a lesson: run its scripts and keep every picture it draws. */
function open(n) {
    const rel = `lessons/module-22/lesson-0${n}.html`, html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const { context, document, runQueuedTasks } = createLessonContext(html);
    new vm.Script(SYMBOLS).runInContext(context);          // the shared harness leaves the circuit symbols out
    const seen = new Map();
    let setting = 'as opened';
    const keep = s => { if (typeof s === 'string' && !seen.has(s)) seen.set(s, setting); return s; };
    const svg = context.GridArt.svg, diagram = context.ComponentModels.diagram;
    context.GridArt.svg = (...a) => keep(svg(...a));
    context.ComponentModels.diagram = spec => keep(diagram(spec));
    const controls = [];
    for (const m of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) controls.push([attr(m[0], 'id'), attr(m[0], 'value'), [attr(m[0], 'min'), attr(m[0], 'max')]]);
    for (const m of html.matchAll(/(<select\b[^>]*>)([\s\S]*?)<\/select>/g)) {
        const options = [...m[2].matchAll(/<option\b[^>]*>/g)], values = options.map(o => attr(o[0], 'value')).filter(v => v !== null);
        const start = options.find(o => /\sselected\b/.test(o[0]));
        if (values.length) controls.push([attr(m[1], 'id'), start ? attr(start[0], 'value') : values[0], values]);
    }
    controls.forEach(([id, value]) => { document.getElementById(id).value = value; });
    for (const script of extractScripts(html)) { new vm.Script(script, { filename: rel }).runInContext(context); runQueuedTasks(); }
    const set = (id, value) => {
        const el = document.getElementById(id);
        assert(!el.__virtual, `${rel}: no control #${id}`);
        el.value = String(value);
        const heard = ['input', 'change'].flatMap(type => el._listeners.get(type) || []);
        assert(heard.length, `${rel}: #${id} has no handler`);
        setting = `${id} = ${value}`;
        heard.forEach(f => f({ type: 'input', target: el }));
        runQueuedTasks();
    };
    const reset = () => controls.forEach(([id, value]) => set(id, value));
    /* Every option of every menu and both ends of every slider, one control at a time. */
    const sweep = () => { for (const [id, value, tries] of controls) { tries.forEach(v => set(id, v)); set(id, value); } };
    const text = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.textContent || String(el.innerHTML || '').replace(/<[^>]+>/g, '')); };
    const inner = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.innerHTML || ''); };
    return { rel, html, context, document, seen, set, reset, sweep, text, inner };
}

/* What every redrawn lesson must satisfy, whatever it teaches. */
function common(L, hosts) {
    assert.doesNotMatch(L.html, /<canvas\b/, `${L.rel}: a canvas is left`);
    assert.doesNotMatch(L.html, /new SchematicSVG\(/, `${L.rel}: an old SchematicSVG sketch is left`);
    assert.doesNotMatch(L.html, /monospace/, `${L.rel}: typewriter text is left`);
    hosts.forEach(id => assert.match(L.inner(id), /<svg\b/, `${L.rel}: #${id} holds no picture`));
    L.sweep();
    assert(L.seen.size >= hosts.length, `${L.rel}: only ${L.seen.size} pictures were drawn`);
    const wrong = [];
    for (const [svg, when] of L.seen) faults(svg).forEach(f => wrong.push(`${when}, "${label(svg)}": ${f}`));
    assert(!wrong.length, `${L.rel}: ${wrong.length} faults in ${L.seen.size} pictures\n  ` + wrong.slice(0, 25).join('\n  '));
    // A rule is shown with where it holds and where it breaks.
    assert.match(L.html, /Holds when/, `${L.rel}: no rule says when it holds`);
    assert.match(L.html, /Breaks when/, `${L.rel}: no rule says where it breaks`);
    assert.match(L.html, /<div class="sources">/, `${L.rel}: no Sources`);
    return L.seen.size;
}
const figure = (L, word) => { const hit = [...L.seen.keys()].filter(s => new RegExp(word, 'i').test(label(s) + s.match(/aria-label="([^"]*)"/)[1])); assert(hit.length, `${L.rel}: no picture about "${word}"`); return hit[hit.length - 1]; };

const MU0 = 4e-7 * Math.PI, EPS0 = 8.854187817e-12, C0 = 299792458;
const tests = {};

// ---------------------------------------------------------------- 22-1 Shielding effectiveness
tests[1] = () => {
    const L = open(1);
    const drawn = common(L, ['se-figure', 'aperture-figure', 'compare-figure', 'shield-enclosure', 'shield-details']);

    // The sheet itself, from the wave impedances and not from the 168 dB shortcut.
    const sheet = (sigma, mur, t, f, zw) => {
        const delta = 1 / Math.sqrt(Math.PI * f * MU0 * mur * sigma), eta = Math.sqrt(2 * Math.PI * f * MU0 * mur / sigma);
        return { delta, R: Math.max(0, 20 * Math.log10(zw / (4 * eta))), A: 20 * Math.log10(Math.E) * t / delta };
    };
    const far = Math.sqrt(MU0 / EPS0);
    /* The whole sheet with no shortcut: a line section of impedance eta and length t between two
       regions of impedance zw. Insertion loss from its ABCD matrix, |A + B/zw + C zw + D| / 2. */
    const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], add = (...v) => v.reduce((a, b) => [a[0] + b[0], a[1] + b[1]]);
    const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const exp = a => [Math.exp(a[0]) * Math.cos(a[1]), Math.exp(a[0]) * Math.sin(a[1])];
    const slab = (sigma, mur, t, f, zw) => {
        const delta = 1 / Math.sqrt(Math.PI * f * MU0 * mur * sigma), eta = [1 / (sigma * delta), 1 / (sigma * delta)];
        const up = exp([t / delta, t / delta]), down = exp([-t / delta, -t / delta]);
        const ch = [(up[0] + down[0]) / 2, (up[1] + down[1]) / 2], sh = [(up[0] - down[0]) / 2, (up[1] - down[1]) / 2];
        const sum = add(ch, ch, div(mul(eta, sh), zw), div(mul(zw, sh), eta));
        return 20 * Math.log10(Math.hypot(sum[0], sum[1]) / 2);
    };
    L.reset();                                             // copper, 1 mm, 1 MHz, plane wave
    let want = sheet(5.8e7, 1, 1e-3, 1e6, far);
    close(number(L.text('skin-depth')), want.delta * 1e6, 0.2, '22-1 skin depth of copper at 1 MHz, µm');
    close(number(L.text('refl-loss')), want.R, 0.8, '22-1 plane-wave reflection loss');
    close(number(L.text('abs-loss')), want.A, 0.8, '22-1 absorption loss');
    // A thin sheet far from the source: the bounce inside it makes the total flat with frequency, 20 log(377 sigma t / 2).
    L.set('shield-thick', 0.1); L.set('shield-freq', 1);
    close(number(L.text('total-se')), 20 * Math.log10(far * 5.8e7 * 1e-4 / 2), 0.8, '22-1 0.1 mm of copper at 10 Hz, plane wave');
    close(number(L.text('total-se')), slab(5.8e7, 1, 1e-4, 10, [far, 0]), 0.8, '22-1 the same from the line model');
    // A magnetic source 0.1 m away at 10 kHz: a low wave impedance, so little reflects.
    L.reset(); L.set('field-type', 'magnetic'); L.set('shield-freq', 4);
    want = sheet(5.8e7, 1, 1e-3, 1e4, 2 * Math.PI * 1e4 * MU0 * 0.1);
    close(number(L.text('refl-loss')), want.R, 0.8, '22-1 magnetic near-field reflection loss at 10 kHz');
    close(number(L.text('total-se')), slab(5.8e7, 1, 1e-3, 1e4, [0, 2 * Math.PI * 1e4 * MU0 * 0.1]), 0.8, '22-1 copper against a magnetic source at 10 kHz');
    // Copper does nothing against a slow magnetic field; a high-permeability sheet does, and never less than nothing.
    L.set('shield-freq', 1);
    close(number(L.text('total-se')), slab(5.8e7, 1, 1e-3, 10, [0, 2 * Math.PI * 10 * MU0 * 0.1]), 0.8, '22-1 copper against a magnetic source at 10 Hz');
    assert(number(L.text('total-se')) < 3, '22-1 copper is shown shielding a 10 Hz magnetic field: ' + L.text('total-se'));
    L.set('shield-material', 'mumetal');
    close(number(L.text('total-se')), slab(1.6e6, 20000, 1e-3, 10, [0, 2 * Math.PI * 10 * MU0 * 0.1]), 0.8, '22-1 mu-metal against a magnetic source at 10 Hz');
    assert(number(L.text('refl-loss')) >= 0, '22-1 a negative reflection loss is printed: ' + L.text('refl-loss'));
    L.set('shield-material', 'copper');
    // The same source at 1 GHz: 0.1 m is beyond lambda/2pi (48 mm), so it is far field.
    L.set('shield-freq', 9);
    want = sheet(5.8e7, 1, 1e-3, 1e9, far);
    assert.match(L.text('se-note'), /far field/i, '22-1 a near-field formula is used at 1 GHz, where 0.1 m is far field');
    close(number(L.text('refl-loss')), want.R, 0.8, '22-1 reflection loss at 1 GHz falls back to the plane wave');
    // A number past anything an enclosure reaches is not printed as if it were real.
    assert.match(L.text('total-se'), /over 200|more than 200/i, '22-1 a total of hundreds of dB is printed as a result');
    // Mu-metal and steel: permeability is a low-frequency figure.
    L.reset(); L.set('shield-material', 'mumetal');
    assert.match(L.text('se-note'), /60 Hz/, '22-1 mu-metal is drawn as if its permeability held at every frequency');

    // One opening: 20 log(lambda / 2L), the same for every shape (the largest dimension counts).
    L.reset();                                             // slot, 10 mm, one, 100 MHz
    const one = (f, l) => 20 * Math.log10(C0 / f / (2 * l));
    close(number(L.text('se-single')), one(1e8, 0.01), 0.8, '22-1 one 10 mm slot at 100 MHz');
    for (const shape of ['round', 'mesh']) { L.set('aperture-type', shape); close(number(L.text('se-single')), one(1e8, 0.01), 0.8, `22-1 a ${shape} opening has an unexplained bonus`); }
    // Several openings: between 10 log n (powers add) and 20 log n (fields add in step).
    L.reset(); L.set('aperture-qty', 10);
    const range = L.text('se-total').match(/-?\d+(\.\d+)?/g).map(Number);
    assert(range.length >= 2, '22-1 ten openings give one number, not a range: ' + L.text('se-total'));
    close(Math.min(...range), one(1e8, 0.01) - 20, 0.8, '22-1 ten openings, fields in step');
    close(Math.max(...range), one(1e8, 0.01) - 10, 0.8, '22-1 ten openings, powers adding');
    // Where the estimate has run out it says so.
    L.set('aperture-size', 100); L.set('aperture-freq', 9); L.set('aperture-qty', 100);
    assert.match(L.text('se-total'), /none|no shielding/i, '22-1 a wall of 100 mm slots at 1 GHz still shows a shielding number: ' + L.text('se-total'));

    // The enclosure: one cross-section that names each part and each leak once.
    const box = figure(L, 'Cross-section of a shielded enclosure');
    const names = labels(box).map(l => l.s);
    assert.deepStrictEqual(names.filter((s, i) => names.indexOf(s) !== i), [], '22-1 the enclosure repeats a label');
    for (const word of ['gasket', 'honeycomb', 'filter', 'seam', 'cable', 'board']) assert(names.some(s => new RegExp(word, 'i').test(s)), `22-1 the enclosure does not name the ${word}`);
    assert(/viewBox="0 0 (\d+)/.exec(box)[1] >= 560, '22-1 the enclosure is drawn small');
    assert(figure(L, 'pi filter'), '22-1 no filter circuit');

    // Worked answers, recomputed.
    const al = sheet(3.5e7, 1, 1e-3, 60, far), cu = sheet(5.8e7, 1, 1e-3, 1e8, far);
    assert.match(L.html, new RegExp((al.delta * 1e3).toFixed(1).replace('.', '\\.') + ' mm'), `22-1 exercise 3: aluminium skin depth at 60 Hz is ${(al.delta * 1e3).toFixed(1)} mm`);
    assert.doesNotMatch(L.html, /11\.6 mm/, '22-1 exercise 3 still says 11.6 mm');
    close(cu.delta * 1e6, 6.6, 0.05, 'copper at 100 MHz');
    assert.doesNotMatch(L.html, /4\.57×10⁸/, '22-1 exercise 1 still has the wrong intermediate product');
    assert.doesNotMatch(L.html, /10 mΩ\/m|5 mΩ\/m/, '22-1 exercise 4 still quotes gasket numbers with no source');
    assert.doesNotMatch(L.html, /40-100 dB/, '22-1 still states a typical enclosure figure with no source');
    assert.match(L.html, /Schmitt[\s\S]{0,200}Chapter 9/, '22-1 Schmitt is not cited by chapter');
    return drawn;
};

// ---------------------------------------------------------------- 22-4 Surge protection
tests[4] = () => {
    const L = open(4);
    const drawn = common(L, ['surge-waveform-figure', 'spd-vi-figure', 'multistage-circuit', 'multistage-figure', 'coordination-figure', 'surge-layout']);
    const nums = s => (String(s).replace(/−/g, '-').match(/-?\d+(\.\d+)?/g) || []).map(Number);

    /* The surge generator. The lesson gives a five-part circuit; it is integrated again here, with a
       different method (plain small steps), and measured as the test standard measures a waveform:
       1.2/50 us open circuit (+-30 %, +-20 %), 8/20 us short circuit (+-20 %, +-20 %), 2 ohms. */
    const g = /const GEN = \{ C: ([\d.e-]+), Rs1: ([\d.e-]+), Rm: ([\d.e-]+), Lr: ([\d.e-]+), Rs2: ([\d.e-]+) \}/.exec(L.html);
    assert(g, '22-4 the generator circuit is not stated as C, Rs1, Rm, Lr, Rs2');
    const [C, Rs1, Rm, Lr, Rs2] = g.slice(1).map(Number);
    const wave = short => {
        let vC = 1, iL = 0; const t = [], y = [], h = 1e-9;
        for (let n = 0; n < 150000; n++) {
            const dv = -(vC / Rs1 + iL) / C, di = (vC - (Rm + (short ? 0 : Rs2)) * iL) / Lr;
            vC += h * dv; iL += h * di;
            if (n % 10 === 0) { t.push((n + 1) * h); y.push(short ? iL : iL * Rs2); }
        }
        const pk = Math.max(...y), at = f => { const i = y.findIndex(v => v >= f * pk); return t[i - 1] + (t[i] - t[i - 1]) * (f * pk - y[i - 1]) / (y[i] - y[i - 1]); };
        const lo = short ? 0.1 : 0.3, a = at(lo), b = at(0.9), front = (short ? 1.25 : 1.67) * (b - a), origin = a - lo * (b - a) / (0.9 - lo);
        let k = y.indexOf(pk); while (y[k] > pk / 2) k++;
        return { pk, front, half: t[k] - origin, under: -Math.min(...y) / pk };
    };
    const oc = wave(false), sc = wave(true);
    close(oc.front * 1e6, 1.2, 0.36, '22-4 generator, open-circuit front time, µs'); close(oc.half * 1e6, 50, 10, '22-4 generator, open-circuit time to half value, µs');
    close(sc.front * 1e6, 8, 1.6, '22-4 generator, short-circuit front time, µs'); close(sc.half * 1e6, 20, 4, '22-4 generator, short-circuit time to half value, µs');
    close(oc.pk / sc.pk, 2, 0.2, '22-4 generator, open-circuit volts per short-circuit amp'); assert(sc.under <= 0.3, '22-4 the short-circuit current swings back more than 30 %');

    // The waveform card: what each test delivers at 2 kV.
    L.reset();
    close(nums(L.text('surge-ipeak'))[0], 1000, 60, '22-4 a 2 kV surge from 2 ohms'); close(nums(L.text('surge-rise'))[0], 1.2, 0.36, '22-4 front time shown'); close(nums(L.text('surge-duration'))[0], 50, 10, '22-4 time to half value shown');
    L.set('surge-zsrc', 12); close(nums(L.text('surge-ipeak'))[0], 2000 / 12, 2, '22-4 line to earth, 12 ohms');
    L.set('surge-zsrc', 42); close(nums(L.text('surge-ipeak'))[0], 2000 / 42, 1, '22-4 a data line, 42 ohms');
    L.reset(); L.set('surge-type', 'esd');
    close(nums(L.text('surge-ipeak'))[0], 7.5, 0.4, '22-4 contact discharge at 2 kV: first peak'); close(nums(L.text('surge-rise'))[0], 0.8, 0.1, '22-4 contact discharge rise time, ns');
    close(nums(L.text('surge-charge'))[0], 0.3, 0.02, '22-4 charge in a 150 pF gun at 2 kV, µC'); assert.match(L.text('surge-charge'), /μC/, '22-4 the gun charge is not in microcoulombs');
    L.set('surge-type', 'eft');
    close(nums(L.text('surge-ipeak'))[0], 40, 1, '22-4 a 2 kV fast transient into a short: 50 ohms'); close(nums(L.text('surge-rise'))[0], 5, 0.5, '22-4 fast transient rise, ns'); close(nums(L.text('surge-duration'))[0], 50, 5, '22-4 fast transient width, ns');

    // The parts, from their sheets: a 275 V varistor (430 V at 1 mA, 710 V at 100 A), an SMBJ36A (76 V at 52 A, 8/20 us), a 230 V gas tube.
    const mov = i => 430 * Math.pow(i / 1e-3, Math.log(710 / 430) / Math.log(1e5));
    L.reset(); L.set('spd-device', 'mov');
    L.set('spd-isurge', 100); close(nums(L.text('spd-vat'))[0], 710, 8, '22-4 varistor at 100 A');
    L.set('spd-isurge', 10); close(nums(L.text('spd-vat'))[0], mov(10), 8, '22-4 varistor at 10 A');
    L.set('spd-device', 'tvs'); L.set('spd-isurge', 50); close(nums(L.text('spd-vat'))[0], 42.1 + (76 - 42.1) * 50 / 52, 1, '22-4 TVS at 50 A');
    L.set('spd-isurge', 1000); assert.match(L.text('spd-vat'), /beyond|above its|fails/i, '22-4 a TVS voltage is printed at 1000 A, twenty times its rating: ' + L.text('spd-vat'));
    L.set('spd-device', 'gdt'); assert.match(L.text('spd-vat'), /10 V/, '22-4 a fired gas tube sits at its arc voltage: ' + L.text('spd-vat'));

    // Two stages. Each case is judged by a relation the answer must satisfy, worked out here.
    const tvs = i => 42.1 + (76 - 42.1) * i / 52;
    L.reset();                                             // 230 V tube, 10 µH, 0.5 ohm, TVS, 2 kV
    let s1 = nums(L.text('stage1-clamp')), s2 = nums(L.text('stage2-clamp'));
    assert.match(L.text('stage1-clamp'), /fires/, '22-4 the tube does not fire at 2 kV with 10 µH: ' + L.text('stage1-clamp'));
    assert(s1[0] > 230 && s1[0] < 800, '22-4 let-through of a 230 V tube on a 2 kV front: ' + s1[0]);
    close(s2[0], tvs(s2[1]), 1.5, '22-4 the TVS voltage does not follow its sheet at ' + s2[1] + ' A'); assert(s2[0] <= 60, '22-4 the default chain exceeds 60 V');
    assert.match(L.text('equipment-status'), /^Protected/, '22-4 default chain: ' + L.text('equipment-status'));
    const tenMicro = s2[1];
    L.set('decouple-value', 1); s2 = nums(L.text('stage2-clamp'));
    assert(s2[1] > 52 && s2[1] > 5 * tenMicro, '22-4 with 1 µH the tube fires late, so the TVS must carry far more: ' + s2[1] + ' A');
    assert.match(L.text('equipment-status'), /^Not protected/, '22-4 1 µH: ' + L.text('equipment-status'));
    L.reset(); L.set('input-surge', 500);                  // a small surge that never fires the tube
    assert.match(L.text('stage1-clamp'), /does not fire/, '22-4 at 500 V: ' + L.text('stage1-clamp')); assert.match(L.text('equipment-status'), /^Not protected/, '22-4 500 V: ' + L.text('equipment-status'));
    L.reset(); L.set('stage1-type', 'mov');                // a clamping first stage: the inductor only delays the current
    s1 = nums(L.text('stage1-clamp')); close(s1[0], mov(s1[1]), 0.02 * s1[0], '22-4 the varistor voltage does not follow its sheet at ' + s1[1] + ' A');
    assert.match(L.text('equipment-status'), /^Not protected/, '22-4 varistor and inductor: ' + L.text('equipment-status'));
    L.set('decouple-r', 100); s1 = nums(L.text('stage1-clamp')); s2 = nums(L.text('stage2-clamp'));
    close(s2[1], (s1[0] - s2[0]) / 100, 0.08 * s2[1], '22-4 with 100 ohms the TVS current is the voltage difference over the resistance');
    assert.match(L.text('equipment-status'), /^Protected/, '22-4 varistor and 100 ohms: ' + L.text('equipment-status'));
    assert.match(L.text('decouple-r-val'), /^100 Ω/, '22-4 resistance slider at its maximum'); L.set('decouple-r', 0); assert.match(L.text('decouple-r-val'), /^0 Ω/, '22-4 resistance slider at its minimum');
    L.reset(); assert.match(L.text('decouple-r-val'), /^0\.5 Ω/, '22-4 resistance slider default');
    L.set('stage2-type', 'none'); s1 = nums(L.text('stage1-clamp')); s2 = nums(L.text('stage2-clamp'));
    close(s2[0], s1[0], 0.08 * s1[0], '22-4 with no second stage the load sees what the tube lets through'); assert.match(L.text('equipment-status'), /^Not protected/, '22-4 no second stage');
    L.set('stage2-type', 'mov-s'); assert.match(L.text('equipment-status'), /^Not protected/, '22-4 a 56 V varistor clamps near 100 V, above the 60 V limit: ' + L.text('equipment-status'));

    // The gas tube on a ramp: the maker's two impulse points, and what they ask of the series part.
    L.reset(); L.set('surge-dvdt', 1000);
    close(nums(L.text('peak-letthrough'))[0], 600, 1, '22-4 230 V tube at 1 kV/µs'); close(nums(L.text('fire-time'))[0], 0.6, 0.01, '22-4 time to fire at 1 kV/µs, µs');
    close(nums(L.text('resistor-need'))[0], (600 - 76) / 52, 0.1, '22-4 series resistance for a 52 A TVS'); close(nums(L.text('decoupling-need'))[0], Math.pow(600 - 76, 2) / (2 * 1e9 * 52) * 1e6, 0.05, '22-4 series inductance for a 52 A TVS, µH');
    L.set('surge-dvdt', 100); close(nums(L.text('peak-letthrough'))[0], 450, 1, '22-4 230 V tube at 100 V/µs'); close(nums(L.text('fire-time'))[0], 4.5, 0.05, '22-4 time to fire at 100 V/µs, µs');
    L.set('coord-gdt', 'gdt90'); close(nums(L.text('peak-letthrough'))[0], 250, 1, '22-4 90 V tube at 100 V/µs');
    L.set('surge-dvdt', 3000); assert.match(L.text('peak-letthrough'), /extrapolat/i, '22-4 past 1 kV/µs the sheet gives no point, and the page does not say so');

    // Words that were wrong or had no source.
    assert.doesNotMatch(L.html, /1(?:\s|&nbsp;)?ns rise|1 ns rise/, '22-4 contact discharge rises in 0.8 ns, not 1 ns');
    assert.doesNotMatch(L.html, /70 kA|100 kA|Spark Gap|2\.5:1|1\.4:1/, '22-4 the selection table still has figures with no source');
    assert.doesNotMatch(L.html, /fixed attenuation/, '22-4 the text still describes the old model');
    for (const word of ['SLVA711', '2036', 'MOV-20D', 'SMBJ36', 'Clamping voltage is quoted']) assert(L.html.includes(word), `22-4 "${word}" is missing`);
    return drawn;
};

// ---------------------------------------------------------------- 22-2 PCB layout for EMC
// (22-2 tests go between this line and the next marker)
tests[2] = () => {
    const L = open(2);
    const drawn = common(L, ['stackup-figure', 'loop-figure', 'decap-figure', 'return-figure', 'zone-figure']);
    const digits = s => { const m = /-?\d[\d.]*/.exec(String(s).replace('−', '-')); assert(m, `no number in "${s}"`); return parseFloat(m[0]); };
    const plain = s => !/\d\s*(dB|nH|Ω)/.test(s);

    // --- the loop: E = 120 pi^2 I A f^2 / (c^2 r), far field of a small loop in free space, r = 3 m
    const field = (mm, h, mA, f) => 20 * Math.log10(120 * Math.PI * Math.PI * (mA * 1e-3) * (mm * h * 1e-6) * f * f / (C0 * C0 * 3) / 1e-6);
    // FCC 47 CFR 15.109(a), Class B at 3 m, microvolts per metre; the tighter limit applies at a band edge
    const limit = f => 20 * Math.log10(f <= 88e6 ? 100 : f <= 216e6 ? 150 : f <= 960e6 ? 200 : 500);
    L.reset();
    close(digits(L.text('loop-area')), 75, 0.01, 'loop area, 50 mm by 1.5 mm');
    close(digits(L.text('e-field')), field(50, 1.5, 10, 1e8), 0.15, 'field of the opening loop at 100 MHz');
    close(digits(L.text('class-b')), 43.5, 0.06, 'Class B limit at 100 MHz (150 microvolts per metre)');
    close(digits(L.text('margin')), limit(1e8) - field(50, 1.5, 10, 1e8), 0.2, 'margin at 100 MHz');
    L.set('loop-current', 100); L.set('loop-height', 5);
    close(digits(L.text('e-field')), field(50, 5, 100, 1e8), 0.15, 'field with 100 mA and 5 mm');
    assert.match(L.text('margin'), /over/i, 'a loop 20 dB above the limit must be reported as over it');
    L.reset(); L.set('loop-freq', 7.9);                    // 79.4 MHz: the 30-88 MHz band, 100 microvolts per metre
    close(digits(L.text('class-b')), 40, 0.06, 'Class B limit at 79 MHz');
    L.set('loop-freq', 7.3);                               // 20 MHz: far field at 3 m, but below the first limit
    close(digits(L.text('e-field')), field(50, 1.5, 10, Math.pow(10, 7.3)), 0.15, 'field at 20 MHz');
    assert.match(L.text('class-b'), /none/i, 'there is no radiated limit below 30 MHz');
    assert(plain(L.text('margin')), `a margin is printed where there is no limit: "${L.text('margin')}"`);
    L.set('loop-freq', 6);                                 // 1 MHz: 3 m is inside lambda / 2 pi = 48 m
    assert(plain(L.text('e-field')), `a far field is printed at 1 MHz, where 3 m is in the near field: "${L.text('e-field')}"`);
    L.reset(); L.set('loop-freq', 9); L.set('trace-len', 200);   // 200 mm at 1 GHz: longer than a wavelength on the board
    assert(plain(L.text('e-field')), `the small-loop formula is used on a trace 200 mm long at 1 GHz: "${L.text('e-field')}"`);
    assert(plain(L.text('margin')), `a margin is printed for a loop that is not small: "${L.text('margin')}"`);
    assert.match(L.inner('loop-note'), /λ\/10|tenth/, 'the note must say why no number is given');
    L.reset();
    figure(L, 'loop area of 75 mm²');                      // the loop picture names its area

    // --- the mounted capacitor: three inductances in series with C and a fixed ESR
    const H_TOP = 0.2, PITCH = 1.0, DRILL = 0.3, ESR = 0.02;       // mm, mm, mm, ohms: the board the lesson states
    const mounted = (esl, trace, vias) => esl + trace * (50 * Math.sqrt(3.25) / 299.792458).toFixed(2) + 0.4 * H_TOP * Math.log(2 * PITCH / DRILL) / vias;   // nH
    const zmag = (f, l, c) => Math.hypot(ESR, 2 * Math.PI * f * l * 1e-9 - 1 / (2 * Math.PI * f * c));
    const l0 = mounted(1, 5, 1);
    close(digits(L.text('total-ind')), l0, 0.02, 'mounted inductance as opened');
    close(digits(L.text('srf')), 1 / (2 * Math.PI * Math.sqrt(l0 * 1e-9 * 1e-7)) / 1e6, 0.06, 'self-resonant frequency, MHz');
    close(digits(L.text('z-100')), zmag(1e8, l0, 1e-7), 0.02, 'impedance at 100 MHz');
    const band = L.text('eff-range').match(/[\d.]+\s*(?:kHz|MHz|GHz)/g);
    assert(band && band.length === 2, `the band below 1 ohm needs two frequencies: "${L.text('eff-range')}"`);
    const inHz = s => parseFloat(s) * { kHz: 1e3, MHz: 1e6, GHz: 1e9 }[s.replace(/[\d.\s]/g, '')];
    band.map(inHz).forEach(f => close(zmag(f, l0, 1e-7), 1, 0.02, `impedance at the band edge ${f} Hz`));
    L.set('via-count', 4);
    close(digits(L.text('total-ind')), mounted(1, 5, 4), 0.02, 'four vias on each pad');
    L.set('cap-trace', 0); L.set('cap-esl', 0.5); L.set('cap-val', -9);
    close(digits(L.text('total-ind')), mounted(0.5, 0, 4), 0.02, 'no trace, 0.5 nH part');
    close(digits(L.text('srf')), 1 / (2 * Math.PI * Math.sqrt(mounted(0.5, 0, 4) * 1e-9 * 1e-9)) / 1e6, 2, 'SRF of 1 nF, MHz');
    L.reset();
    figure(L, 'mounted inductance of ' + l0.toFixed(2).replace('.', '\\.') + ' nH');   // both capacitor pictures carry the total
    assert.doesNotMatch(L.html, /traceLen \* 1e-9/, 'a trace over a plane is not 1 nH per mm');
    assert.doesNotMatch(L.html, /Two parallel vias halve/, "a capacitor's two vias carry opposite currents: they are a loop, not two paths in parallel");

    // --- the return path and the slot: L = 5 D ln(D / W) nH, D and W in inches (Johnson and Graham, eq. 5.3)
    const slot = mm => 5 * (mm / 25.4) * Math.log(mm / 0.2);
    L.set('plane-gap', 'large'); L.set('ret-freq', 8);
    close(digits(L.text('ret-loop')), slot(10), 0.06, 'inductance of a 10 mm slot under a 0.2 mm trace');
    close(digits(L.text('emi-risk')), 2 * Math.PI * 1e8 * slot(10) * 1e-9, 0.06, 'its reactance at 100 MHz');
    assert.match(L.text('emi-risk'), /above/i, '4.8 ohms is above the 2.5 ohm mark');
    L.set('plane-gap', 'small');
    close(digits(L.text('ret-loop')), slot(2), 0.03, 'inductance of a 2 mm slot');
    assert.match(L.text('emi-risk'), /below/i, '0.57 ohms is below the 2.5 ohm mark');
    L.set('ret-freq', 4);                                  // 10 kHz: the return current is spread, the detour formula does not apply
    assert(plain(L.text('ret-loop')), `a detour inductance is printed at 10 kHz: "${L.text('ret-loop')}"`);
    L.set('ret-freq', 8); L.set('gap-via', 'yes');
    assert(plain(L.text('ret-loop')), `the slot formula is used although the return has a plane below: "${L.text('ret-loop')}"`);
    L.reset(); L.set('ret-freq', 3); const slow = L.text('ret-path');
    L.set('ret-freq', 9);
    assert.notStrictEqual(L.text('ret-path'), slow, 'the frequency slider must change the return path');
    assert.match(slow, /resistance/i, 'at 1 kHz resistance decides');
    assert.match(L.text('ret-path'), /inductance|impedance/i, 'at 1 GHz inductance decides');
    assert.doesNotMatch(L.html, /&lt;1 MHz:/, 'the changeover is near 100 kHz, not 1 MHz');
    L.reset();
    figure(L, 'return current');

    // --- the board: three views, three different pictures
    const views = ['zones', 'currents', 'coupling'].map(v => { L.set('zone-show', v); return L.inner('zone-figure'); });
    assert(new Set(views).size === 3, 'the three board views must differ');

    // --- the worked answers
    assert.doesNotMatch(L.html, /950 μV\/m|59\.5 dBμV\/m/, 'exercise 1 forgot to divide by the 3 m distance');
    assert.match(L.html, /316 μV\/m/, 'exercise 1: 1.316e-14 x (1.5e8)^2 x 160e-6 x 0.02 / 3 = 316 microvolts per metre');
    close(20 * Math.log10(1.316e-14 * 2.25e16 * 160e-6 * 0.02 / 3 / 1e-6), 50.0, 0.05, 'exercise 1 in dB');
    assert.match(L.html, /50\.0 dBμV\/m/, 'exercise 1: 50.0 dB above a microvolt per metre');
    assert.doesNotMatch(L.html, /slots radiate significantly even at λ\/10/, 'exercise 4: a slot matters through its inductance long before it is an antenna');

    // --- sources: the edition and the section, and nothing barred
    assert.match(L.html, /Bogatin[\s\S]{0,400}2nd ed/, 'Bogatin is cited with its edition');
    ['7.13', '13.14', '13.15', '11.16'].forEach(s => assert(L.html.includes('§' + s) || L.html.includes(s + ','), `Bogatin section ${s} is not cited`));
    assert.match(L.html, /Johnson[\s\S]{0,200}Graham[\s\S]{0,400}5\.3/, 'Johnson and Graham section 5.3 is cited');
    assert.match(L.html, /15\.109/, 'the limit is cited to 47 CFR 15.109');
    assert.doesNotMatch(L.html, /altium\.com|wikimedia|wikipedia/i, 'a barred link is used');
    return drawn;
};

// ---------------------------------------------------------------- 22-3 Common-mode chokes
// (22-3 tests go between this line and the next marker)
tests[3] = () => {
    const L = open(3);
    const drawn = common(L, ['modes-figure', 'cmchoke-figure', 'build-figure', 'imp-figure', 'usb-figure', 'cmchoke-circuit']);
    const dB = v => 20 * Math.log10(v);
    const all = s => (String(s).replace(/−/g, '-').match(/-?\d+(\.\d+)?/g) || []).map(Number);
    const scaled = (s, units) => { const m = new RegExp('(-?\\d+(?:\\.\\d+)?)\\s*(' + Object.keys(units).join('|') + ')').exec(String(s)); assert(m, `no value with a unit in "${s}"`); return parseFloat(m[1]) * units[m[2]]; };
    const henries = s => scaled(s, { mH: 1e-3, 'μH': 1e-6, nH: 1e-9 }), ohms = s => scaled(s, { 'kΩ': 1e3, 'Ω': 1 }), hertz = s => scaled(s, { GHz: 1e9, MHz: 1e6, kHz: 1e3 });
    /* A maker's curve between two points read off it: straight on log-log paper. */
    const between = (a, b, f, log) => { const u = Math.log(f / a[0]) / Math.log(b[0] / a[0]); return log ? a[1] * Math.pow(b[1] / a[1], u) : a[1] + u * (b[1] - a[1]); };

    // --- the visualizer: a series impedance Z between a 50 ohm source and a 50 ohm load loses |1 + Z/100|
    assert.doesNotMatch(L.html, /setInterval/, '22-3 the picture is still animated on a timer');
    L.reset(); L.set('signal-type', 'common'); L.set('cm-imp', 600); L.set('cm-freq', 8); L.set('cm-k', 0.975);
    let got = all(L.text('cm-atten'));
    close(got[0], dB(Math.hypot(1, 6)), 0.06, '22-3 600 ohm of pure inductance in a 50 + 50 ohm fixture (15.7 dB, not 20 log(600/50) = 21.6)');
    close(got[1], dB(7), 0.06, '22-3 600 ohm of pure resistance in a 50 + 50 ohm fixture (16.9 dB)');
    close(ohms(L.text('dm-imp')), 600 * 4 * (1 - 0.975) / (1 + 0.975), 0.2, '22-3 what the signal sees: 2L(1-k) against L(1+k)/2');
    close(henries(L.text('cm-l')), 600 / (2 * Math.PI * 1e8), 3e-9, '22-3 inductance for 600 ohm at 100 MHz');
    L.set('cm-freq', 6);
    close(henries(L.text('cm-l')), 600 / (2 * Math.PI * 1e6), 3e-7, '22-3 the frequency slider changes nothing: inductance for 600 ohm at 1 MHz');
    L.set('cm-k', 0.999);
    close(ohms(L.text('dm-imp')), 600 * 4 * 0.001 / 1.999, 0.02, '22-3 leakage with k = 0.999');
    assert.doesNotMatch(L.html, /Excellent \(passes through\)|id="sig-quality"/, '22-3 the canned "signal quality" words are still there');

    // --- the winding on a ring: L0 = mu0 N^2 h ln(OD/ID) / 2 pi, times the maker's measured permeability
    L.reset();                                              // Fair-Rite 75, 10 turns, 10 mm ring (hole 5 mm, height 4 mm), 1 pF
    const L0 = MU0 / (2 * Math.PI) * 100 * 0.004 * Math.LN2;
    close(henries(L.text('inductance')), L0 * 4957.4, 3e-6, '22-3 10 turns of Fair-Rite 75 on a 10 x 5 x 4 mm ring at 10 kHz');
    const rows75 = [[1.52e6, 2088.9, 3192.9], [2.01e6, 1108.0, 2996.8], [2.31e6, 633.2, 2766.3], [2.66e6, 233.0, 2440.2], [3.05e6, -45.5, 2060.9]];   // maker's mu', mu''
    let peak = 0;
    for (let i = 0; i < rows75.length - 1; i++) for (let u = 0; u <= 1; u += 0.02) {
        const a = rows75[i], b = rows75[i + 1], f = a[0] * Math.pow(b[0] / a[0], u), w = 2 * Math.PI * f, m1 = a[1] + u * (b[1] - a[1]), m2 = a[2] + u * (b[2] - a[2]);
        const r = w * L0 * m2, x = w * L0 * m1, c = w * 1e-12;                       // core impedance r + jx, shunted by 1 pF
        peak = Math.max(peak, Math.hypot(r, x) / Math.hypot(1 - c * x, c * r));
    }
    close(ohms(L.text('peak-z')), peak, peak * 0.03, '22-3 peak impedance of that winding');
    close(hertz(L.text('peak-z')), 2.45e6, 0.3e6, '22-3 where it peaks');
    L.set('turns', 2); L.set('wind-c', 0.2);                // two turns and 0.2 pF: the winding capacitance is out of the way, the material shows
    L.set('core-mat', 'nizn'); close(hertz(L.text('eff-range')), 7.1e6, 0.1e6, '22-3 Fair-Rite 43 turns lossy where its mu\'\' overtakes mu\' (394 against 394 at 7.11 MHz)');
    L.set('core-mat', 'nizn61'); close(hertz(L.text('eff-range')), 47.4e6, 0.6e6, '22-3 Fair-Rite 61 turns lossy just below 47.5 MHz (85.2 against 85.0)');
    L.reset();
    close(hertz(L.text('eff-range')), 1.11e6, 0.03e6, '22-3 Fair-Rite 75 turns lossy between 1.07 and 1.15 MHz');
    assert.match(L.text('eff-range'), /^inductive to /, '22-3 the three regions are not named in order: ' + L.text('eff-range'));
    assert.match(L.text('eff-range'), /capacitive/, '22-3 nothing says the winding ends up capacitive: ' + L.text('eff-range'));
    const one = henries(L.text('inductance'));
    L.set('turns', 20); close(henries(L.text('inductance')) / one, 4, 0.05, '22-3 twice the turns is four times the inductance');
    L.set('turns', 10); L.set('core-od', 20); close(henries(L.text('inductance')) / one, 2, 0.03, '22-3 a ring twice the size (same proportions) is twice the inductance');
    L.reset(); L.set('core-mat', 'nizn');
    close(henries(L.text('inductance')), L0 * 816.0, 5e-7, '22-3 Fair-Rite 43 at 10 kHz');
    L.set('wind-c', 0.2); const high = hertz(L.text('peak-z'));
    L.set('wind-c', 10); assert(hertz(L.text('peak-z')) < high, '22-3 more winding capacitance does not bring the peak down in frequency');
    L.reset(); L.set('core-mat', 'nizn61');
    close(henries(L.text('inductance')), L0 * 123.6, 1e-7, '22-3 Fair-Rite 61 at 1 MHz, where its data starts');
    assert.doesNotMatch(L.html, /Nanocrystalline \(μ=30000\)|Ae = |Q = 10/, '22-3 the invented core figures are still there');

    // --- USB: the makers' own curves, the cable's quarter wave, and a refusal where a curve ends
    assert.match(L.html, /USB 3\.2 Gen 1 \(5 Gb\/s\)/, '22-3 the 5 Gb/s rate is not called USB 3.2 Gen 1');
    assert.match(L.html, /USB 3\.2 Gen 2 \(10 Gb\/s\)/, '22-3 the 10 Gb/s rate is not called USB 3.2 Gen 2');
    assert.doesNotMatch(L.html, /USB 3\.0 \(5 Gbps\)|USB 3\.2 \(10 Gbps\)|id="emi-sev"/, '22-3 the old USB names or the invented severity factor are still there');
    L.reset(); L.set('usb-ver', 'usb2'); L.set('usb-part', '744231091'); L.set('cable-len', 2);
    close(hertz(L.text('req-cmz')), C0 / 8, 2e5, '22-3 a 2 m cable is a quarter wave at 37.5 MHz');
    close(ohms(L.text('req-cmz')), between([30, 35.7], [50, 54.3], 37.47, true), 1.5, '22-3 the 90 ohm part gives about 43 ohm there');
    got = all(L.text('max-il'));
    close(got[1], dB(1 + between([200, 8.51], [300, 12.6], 240, true) / 180), 0.03, '22-3 loss of a 480 Mb/s signal at 240 MHz, from Z(diff) in a 90 + 90 ohm loop');
    L.set('usb-ver', 'usb3');
    assert.doesNotMatch(L.text('max-il'), /dB/, '22-3 a loss at 2.5 GHz is printed for a part whose curves end at 1.8 GHz: ' + L.text('max-il'));
    assert.match(L.text('max-il'), /1\.8 GHz/, '22-3 the refusal does not say where the data ends: ' + L.text('max-il'));
    L.set('usb-part', '7442335900');
    close(all(L.text('max-il'))[0], 1.78, 0.08, '22-3 maker\'s Sdd21 of the 8 GHz part at 2.5 GHz');
    close(all(L.text('rec-part'))[0], -between([7000, -2.63], [8000, -2.85], 7500, false), 0.08, '22-3 and at the third harmonic, 7.5 GHz');
    L.set('usb-ver', 'usb32');
    close(all(L.text('max-il'))[0], 2.36, 0.08, '22-3 the same part at 5 GHz');
    assert.doesNotMatch(L.text('rec-part'), /dB/, '22-3 a loss at 15 GHz is printed although the curve ends near 12 GHz: ' + L.text('rec-part'));
    L.set('usb-part', '744233121');
    close(all(L.text('max-il'))[0], 4.05, 0.08, '22-3 the 4.5 GHz part at 5 GHz');
    assert.match(L.text('max-il'), /cut-off/, '22-3 nothing says 5 GHz is past the part\'s 4.5 GHz cut-off: ' + L.text('max-il'));

    // --- data-sheet figures, worked answers and sources
    [/744231091/, /370 mA/, /7442335900/, /8 GHz/, /7442335600/, /10 GHz/, /744233121/, /4\.5 GHz/].forEach(r => assert.match(L.html, r, '22-3 the table of real parts lacks ' + r));
    assert.doesNotMatch(L.html, /500 mA \(USB power delivery\)|1-10 kΩ @ 1(?:\s|&nbsp;)?MHz|30-60(?:\s|&nbsp;)?Ω @ 5(?:\s|&nbsp;)?GHz/, '22-3 an unsourced requirement is still in the page');
    assert.match(L.html, /16\.9 dB/, '22-3 exercise 2: 600 ohm between 50 and 50 ohm is 20 log 7 = 16.9 dB');
    assert.match(L.html, /9\.5 dB/, '22-3 exercise 2: the same choke in a 300 ohm loop gives 20 log 3 = 9.5 dB');
    assert.match(L.html, /159 mA/, '22-3 exercise 4: 0.4 T x 50 mm / (mu0 x 5000 x 20 turns) = 159 mA of unbalanced current');
    close(0.4 * 0.05 / (MU0 * 5000 * 20) * 1e3, 159.2, 0.1, 'exercise 4');
    assert.doesNotMatch(L.html, /DC flows same direction in both windings/, '22-3 exercise 4 still says the supply current adds in the core');
    assert.match(L.html, /I₁ \+ I₂/, '22-3 the net current a clamp reads (I1 + I2) is not told apart from the per-wire value');
    assert.match(L.html, /3\.6 μA/, '22-3 the current that reaches the FCC Class B limit at 100 MHz on a 1 m cable');
    close(150e-6 * 3 / (MU0 * 1e8 * 1) * 1e6, 3.58, 0.01, 'the 3.6 uA figure');
    assert.match(L.html, /15\.109/, '22-3 the FCC rule is not cited by section');
    assert.match(L.html, /Schmitt[\s\S]{0,400}Chapter 12/, '22-3 Schmitt is not cited by chapter');
    assert.match(L.html, /Bogatin[\s\S]{0,500}11\.16/, '22-3 Bogatin is not cited by section');
    assert.match(L.html, /fair-rite\.com/, '22-3 the ferrite data is not credited to its maker');
    assert.match(L.html, /ANP146a/, '22-3 the winding styles are not credited to the note they were checked against');
    assert.doesNotMatch(L.html, /clearance (for )?mains|HDMI/, '22-3 a claim no opened source makes is back (mains clearance, HDMI)');
    assert.match(L.html, /usb\.org/, '22-3 the USB names are not credited to USB-IF');
    assert.doesNotMatch(L.html, /altium\.com|wikipedia|wikimedia/i, '22-3 a link that is not allowed');
    return drawn;
};

// ---------------------------------------------------------------- 22-5 Conducted emissions
// (22-5 tests go between this line and the next marker)
tests[5] = () => {
    const L = open(5);
    const drawn = common(L, ['limits-figure', 'lisn-figure', 'lisn-reading', 'spectrum-figure', 'cmdm-figure', 'filter-circuits', 'filter-figure']);
    const dbuv = v => 20 * Math.log10(v / 1e-6);
    // Complex arithmetic for the circuits, written again here.
    const add = (...v) => v.reduce((a, b) => [a[0] + b[0], a[1] + b[1]]), mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const par = (a, b) => div(mul(a, b), add(a, b)), mag = a => Math.hypot(a[0], a[1]);
    const zl = (l, f) => [0, 2 * Math.PI * f * l], zc = (c, f) => [0, -1 / (2 * Math.PI * f * c)];
    // 47 CFR 15.107: Class B quasi-peak 66 to 56 dBuV falling with log f to 500 kHz, 56 to 5 MHz, 60 to 30 MHz; average 10 dB lower.
    const classB = f => { const qp = f < 5e5 ? 66 - 10 * Math.log10(f / 1.5e5) / Math.log10(5e5 / 1.5e5) : f <= 5e6 ? 56 : 60; return { qp, av: qp - 10 }; };
    const both = s => { assert.doesNotMatch(s, /NaN|Infinity|undefined/, '22-5 a readout shows a broken number: ' + s); return s; };

    // --- The LISN card: its readouts were fixed text that never followed the controls.
    L.reset();                                             // 1 MHz, 55 dBuV, differential mode
    close(number(both(L.text('line-meas'))), 55, 0.6, '22-5 line reading, differential noise alone');
    close(number(both(L.text('neutral-meas'))), 55, 0.6, '22-5 neutral reading, differential noise alone');
    assert.match(L.text('limit-status'), /FAIL/, '22-5 55 dBuV at 1 MHz passes Class B: ' + L.text('limit-status'));
    assert.match(L.text('limit-status'), /\b9 dB/, '22-5 55 dBuV at 1 MHz is 9 dB over the 46 dBuV average limit: ' + L.text('limit-status'));
    L.set('emission-mode', 'both');                        // common mode at the level, differential 6 dB lower and in step on the line
    close(number(L.text('line-meas')), 55 + 20 * Math.log10(1.5), 0.6, '22-5 line reading, both modes');
    close(number(L.text('neutral-meas')), 55 + 20 * Math.log10(0.5), 0.6, '22-5 neutral reading, both modes');
    L.set('emission-mode', 'cm');
    close(number(L.text('neutral-meas')), 55, 0.6, '22-5 neutral reading, common mode alone');
    L.set('noise-level', 40);
    assert.match(L.text('limit-status'), /PASS/, '22-5 40 dBuV at 1 MHz fails: ' + L.text('limit-status'));
    L.set('noise-level', 46);                              // exactly on the limit: a pass, and no "0.0 dB under"
    assert.match(L.text('limit-status'), /PASS.*exactly on/, '22-5 a reading on the limit is not called a pass with no margin: ' + L.text('limit-status'));
    L.set('noise-level', 55); L.set('noise-freq', 300);    // the sloping part of the limit
    assert.match(L.text('limit-status'), new RegExp('\\b' + Math.round(55 - classB(3e5).av) + ' dB'), '22-5 the limit at 300 kHz is not on the log-frequency slope: ' + L.text('limit-status'));
    const lisn = f => mag(par(add(zl(50e-6, f), zc(1e-6, f)), add([50, 0], zc(0.1e-6, f))));
    for (const k of [150, 1000, 30000]) { L.set('noise-freq', k); close(number(both(L.text('lisn-z'))), lisn(k * 1e3), 0.6, `22-5 LISN impedance at ${k} kHz`); }
    assert(lisn(1.5e5) < 40 && lisn(3e7) > 49.5, '22-5 the test itself: the LISN is not 50 ohms at 150 kHz');

    // --- The spectrum: harmonics of a trapezoid, worked here by numerical integration, through the stated circuits.
    L.reset();
    assert.doesNotMatch(L.html, /Math\.random/, '22-5 a picture is drawn with random numbers');
    const src = { D: 0.35, I: 1, ESR: 0.05, V: 325, Cpar: 20e-12, Ldm: 47e-6, Cx: 470e-9, Lcm: 10e-3, Cy: 4.7e-9 };
    const harmonic = (amp, n, fsw, tr) => {                // peak amplitude of harmonic n of a trapezoid 0..amp
        const T = 1 / fsw, N = 40000, wide = src.D * T;    // pulse width at half height
        let re = 0, im = 0;
        for (let i = 0; i < N; i++) {
            const t = (i + 0.5) * T / N;
            const v = t < tr ? amp * t / tr : t < wide ? amp : t < wide + tr ? amp * (1 - (t - wide) / tr) : 0;
            re += v * Math.cos(2 * Math.PI * n * t / T); im += v * Math.sin(2 * Math.PI * n * t / T);
        }
        return 2 * Math.hypot(re, im) / N;
    };
    const port = (n, fsw, tr, filter) => {                 // volts rms on one LISN port: differential and common
        const f = n * fsw, dmOn = filter === 'basic' || filter === 'full', cmOn = filter === 'cm' || filter === 'full';
        const across = dmOn ? par([100, 0], zc(src.Cx, f)) : [100, 0], series = dmOn ? add([src.ESR, 0], zl(src.Ldm, f)) : [src.ESR, 0];
        const dm = harmonic(src.I * src.ESR, n, fsw, tr) * mag(div(across, add(series, across))) / 2 / Math.SQRT2;
        const branch = cmOn ? add(zl(src.Lcm, f), [25, 0]) : [25, 0], shunt = cmOn ? par(zc(2 * src.Cy, f), branch) : branch;
        const cm = harmonic(src.V, n, fsw, tr) * mag(mul(div(shunt, add(zc(src.Cpar, f), shunt)), div([25, 0], branch))) / Math.SQRT2;
        return dm + cm;                                    // worst case: in step on one line
    };
    close(number(both(L.text('fund-level'))), dbuv(port(1, 1e5, 20e-9, 'none')), 0.8, '22-5 level of the 100 kHz fundamental');
    close(number(L.text('noise-bw')), 1 / (Math.PI * 20e-9) / 1e6, 0.1, '22-5 the edge corner 1/(pi tr), MHz');
    for (const filter of ['none', 'basic', 'cm', 'full']) {
        L.set('input-filter', filter);
        let worst = Infinity;
        for (let n = 1; n * 1e5 <= 3e7; n++) if (n * 1e5 >= 1.5e5) worst = Math.min(worst, classB(n * 1e5).av - dbuv(port(n, 1e5, 20e-9, filter)));
        close(number(both(L.text('margin')).replace('+', '')), worst, 1, `22-5 worst margin with filter "${filter}"`);
        assert.match(L.text('margin'), worst >= 0 ? /PASS/ : /FAIL/, `22-5 the verdict with filter "${filter}" contradicts its margin: ` + L.text('margin'));
        if (filter === 'basic' || filter === 'cm') assert(worst < 0, `22-5 the test itself: one filter alone should not pass (${filter})`);
    }
    assert(/harmonic/i.test(label(figure(L, 'harmonic'))), '22-5 no picture of the harmonics');

    // --- Line and neutral into common and differential parts (TI SNVA489, equation 1).
    L.reset();                                             // 55 and 52 dBuV, 30 degrees apart
    const vl = [Math.pow(10, 55 / 20), 0], vn = [Math.pow(10, 52 / 20) * Math.cos(Math.PI / 6), Math.pow(10, 52 / 20) * Math.sin(Math.PI / 6)];
    close(number(both(L.text('cm-level'))), 20 * Math.log10(mag(add(vl, vn)) / 2), 0.15, '22-5 common-mode level');
    close(number(both(L.text('dm-level'))), 20 * Math.log10(mag(add(vl, [-vn[0], -vn[1]])) / 2), 0.15, '22-5 differential-mode level');
    assert.match(L.text('dominant-mode'), /Common/, '22-5 dominant mode');
    // The phasor drawing is scaled to its panel: it sat small in one corner of an empty panel before.
    const span = () => { const xs = [], ys = []; for (const m of figure(L, 'phasor').matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"[^>]*stroke-width="(?:2\.4|3|4)"/g)) { if (+m[2] < 58 && +m[4] < 58) continue; xs.push(+m[1], +m[3]); ys.push(+m[2], +m[4]); }   // the rows above 58 are the legend's keys
        assert(xs.length >= 4, '22-5 the phasor drawing has no arrows'); return { w: Math.max(...xs) - Math.min(...xs), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
    for (const deg of [30, 0, 90, 135, 180]) { L.set('phase-angle', deg); const s = span();
        assert(s.w > 200 && s.x0 >= 10 && s.x1 <= 320 && s.y0 >= 60 && s.y1 <= 245, `22-5 the phasor drawing at ${deg} degrees does not fill its panel or leaves it: ${JSON.stringify(s)}`); }
    L.set('neutral-level', 55); L.set('phase-angle', 0);   // equal and in step: no differential part at all
    assert.match(both(L.text('dm-level')), /none/i, '22-5 equal, in-step readings still show a differential level: ' + L.text('dm-level'));
    both(L.text('cmdm-ratio'));
    L.set('phase-angle', 180);
    assert.match(both(L.text('cm-level')), /none/i, '22-5 equal, opposite readings still show a common-mode level: ' + L.text('cm-level'));

    // --- The filter: each mode through its own circuit, with the LISN as the load.
    L.reset();                                             // 1 mH, 100 nF, 2.2 nF, 10 uH
    const lowpass = (l, c, damp, f) => { const w = 2 * Math.PI * f; return -20 * Math.log10(Math.hypot(1 - w * w * l * c, w * damp)); };
    close(number(L.text('dm-corner')), 159.2, 0.3, '22-5 differential corner, kHz');
    close(number(L.text('cm-corner')), 75.9, 0.2, '22-5 common-mode corner, kHz');
    close(number(both(L.text('dm-atten'))), lowpass(10e-6, 100e-9, 10e-6 / 100, 1e6), 0.6, '22-5 differential change at 1 MHz');
    close(number(both(L.text('cm-atten'))), lowpass(1e-3, 4.4e-9, 25 * 4.4e-9, 1e6), 0.6, '22-5 common-mode change at 1 MHz');
    close(number(L.text('dm-peak').replace('+', '')), 20 * Math.log10(10 / Math.sqrt(1 - 1 / 400)), 0.3, '22-5 the differential filter peaks by its Q at the corner');
    assert.match(L.inner('filter-note') + L.text('filter-note'), /inside/i, '22-5 a corner at 159 kHz, inside the measured band, is not flagged');
    close(number(L.text('y-leak')), 2 * Math.PI * 50 * 2.2e-9 * 230 * 1e3, 0.01, '22-5 Y capacitor current at 230 V 50 Hz, mA');
    L.set('cm-choke', 0);                                  // Y capacitors alone into 25 ohms: one RC corner
    close(number(both(L.text('cm-corner'))), 1 / (2 * Math.PI * 25 * 4.4e-9) / 1e6, 0.03, '22-5 with no choke the corner is the RC one, MHz');
    close(number(both(L.text('cm-atten'))), -10 * Math.log10(1 + Math.pow(2 * Math.PI * 1e6 * 25 * 4.4e-9, 2)), 0.6, '22-5 with no choke, change at 1 MHz');
    L.set('cm-choke', 10); L.set('y-cap', 10);             // 78 dB on paper: more than ideal parts can promise
    assert.match(L.text('cm-atten'), /paper|parasitic/i, '22-5 78 dB of attenuation is printed as if real parts gave it: ' + L.text('cm-atten'));

    // --- The circuits are drawn with symbols, and the old box drawings are gone.
    assert.doesNotMatch(L.html, /AD\.Schematic\./, '22-5 an old box-and-line template is left');
    for (const word of ['LISN', 'differential', 'common', 'whole filter']) assert(figure(L, word), `22-5 no circuit about ${word}`);

    // --- Words: worked answers recomputed, dated and unsourced claims gone.
    const corner = 5e6 / Math.pow(10, 35 / 40), cap = 1 / (4 * Math.PI * Math.PI * corner * corner * 10e-6);
    assert.match(L.html, new RegExp(Math.round(corner / 1e3) + ' kHz'), `22-5 exercise 2: 35 dB at 5 MHz needs a corner at ${Math.round(corner / 1e3)} kHz`);
    assert.match(L.html, new RegExp((cap * 1e9).toFixed(1).replace('.', '\\.') + ' nF'), `22-5 exercise 2: with 10 uH that is ${(cap * 1e9).toFixed(1)} nF`);
    assert.doesNotMatch(L.html, /890 kHz|3\.2 nF/, '22-5 exercise 2 still has the corner for 30 dB');
    assert.doesNotMatch(L.html, /since 2017/, '22-5 still dates the FCC limits to 2017 (15.107 was last amended in 2002)');
    assert.doesNotMatch(L.html, /CISPR 22\/32/, '22-5 still names CISPR 22 as current');
    assert.doesNotMatch(L.html, /Typical limit is 4\.7 nF|&lt;3\.5 mA for Class I|<3\.5 mA for Class I/, '22-5 exercise 3 still gives one leakage limit for every product');
    for (const cite of ['15.107', 'SLYY136', 'SLYP757', 'SNVA489', '5990-6152']) assert(L.html.includes(cite), `22-5 Sources lack ${cite}`);
    assert.match(L.html, /Schmitt[\s\S]{0,300}Chapter 12/, '22-5 Schmitt is not cited by chapter');
    return drawn;
};

// ---------------------------------------------------------------- 22-6 Radiated emissions
// (22-6 tests go between this line and the next marker)
tests[6] = () => {
    const L = open(6);
    /* Settings the one-at-a-time sweep never reaches: every picture drawn here is measured by common() too. */
    const both = (pairs, i = 0) => { if (i === pairs.length) return; pairs[i][1].forEach(v => { L.set(pairs[i][0], v); both(pairs, i + 1); }); };
    both([['antenna-type', ['loop', 'cable']], ['antenna-size', [1, 50]], ['antenna-freq', [30, 1000]], ['antenna-current', [0.1, 100]]]);
    L.reset(); both([['cable-mitigation', ['none', 'ferrite', 'shield', 'filter']], ['cable-length', [0.1, 3]], ['cable-freq', [30, 500]], ['cm-current', [1, 1000]]]);
    L.reset(); both([['encl-material', ['steel', 'plastic', 'none']], ['seam-treatment', ['none', 'gasket', 'finger', 'welded']], ['seam-length', [1, 50]], ['aperture-size', [0.1, 10]]]);
    L.reset(); both([['clock-freq', [10, 200]], ['clock-rise', [0.5, 2, 10]], ['loop-area', [0.1, 10]], ['shielding', ['0', '40']]]);
    L.reset();
    const drawn = common(L, ['antenna-figure', 'spectrum-figure', 'cable-figure', 'enclosure-figure', 'limits-figure']);
    const R = 3, dB = v => 20 * Math.log10(v * 1e6);       // every field is quoted 3 m away, in dBµV/m
    /* 47 CFR 15.109(a), microvolts per metre at 3 m; the tighter limit at a band edge (15.109(c)). */
    const fcc = f => 20 * Math.log10(f <= 88e6 ? 100 : f <= 216e6 ? 150 : f <= 960e6 ? 200 : 500);
    /* A small loop in free space, from the field of a magnetic dipole: eta0 (2 pi / lambda)^2 I A / (4 pi r). */
    const loop = (f, area, i) => 120 * Math.PI * Math.PI * f * f * area * i / (C0 * C0 * R);
    /* An open-ended thin wire on a large plane, standing-wave current whose largest value is i:
       60 i / r times tan(pi h / lambda) below a quarter wave, then the largest lobe of the dipole pattern. */
    const lobe = hl => { let best = 0; for (let t = 0.001; t < Math.PI; t += 0.001) best = Math.max(best, Math.abs(Math.cos(2 * Math.PI * hl * Math.cos(t)) - Math.cos(2 * Math.PI * hl)) / Math.sin(t)); return best; };
    const wire = (f, h, i) => 60 * i * (h * f / C0 <= 0.25 ? Math.tan(Math.PI * h * f / C0) : lobe(h * f / C0)) / R;

    // --- the loop: 10 cm square, 10 mA, 100 MHz
    L.reset();
    let want = dB(loop(1e8, 0.01, 0.01));
    close(number(L.text('field-3m')), want, 0.15, '22-6 a 10 cm loop with 10 mA at 100 MHz');
    close(number(L.text('limit-margin')), want - fcc(1e8), 0.15, '22-6 its margin against FCC Class B at 100 MHz (150 µV/m, not 100)');
    assert.match(L.text('limit-margin'), /over/i, '22-6 a field 29 dB above the limit is not called over: ' + L.text('limit-margin'));
    // A loop 2 m round at 1 GHz is not a small loop: no number.
    L.set('antenna-size', 50); L.set('antenna-freq', 1000);
    assert.match(L.text('field-3m'), /not computed/i, '22-6 the small-loop formula is used for a loop 6.7 wavelengths round: ' + L.text('field-3m'));
    assert.doesNotMatch(L.text('limit-margin'), /\d/, '22-6 a margin is printed for a loop the formula cannot handle: ' + L.text('limit-margin'));
    assert.doesNotMatch(L.html, /value="slot"/, '22-6 the slot is still given a field from a current, which a slot does not have');
    // --- a short cable: 10 cm, 10 mA, 30 MHz
    L.reset(); L.set('antenna-type', 'cable'); L.set('antenna-freq', 30);
    close(number(L.text('field-3m')), dB(wire(30e6, 0.1, 0.01)), 0.15, '22-6 a 10 cm cable with 10 mA at 30 MHz');
    close(wire(30e6, 0.1, 0.01), 60 * Math.PI * 30e6 * 0.1 * 0.01 / (C0 * R), 4e-6, 'a short open-ended wire on a plane: 60 pi f L I / (c r), which is 6.28e-7 f L I / r');

    // --- the clock spectrum: 50 MHz, 2 ns (10-90 %), 1 cm2, 20 mA peak, half duty
    assert.match(L.html, /20 mA/, '22-6 the clock current behind the spectrum is not stated');
    const sinc = x => x === 0 ? 1 : Math.sin(x) / x;
    const level = (n, f0, tr, area) => { const edge = tr / 0.8, c = 2 * 0.02 * 0.5 * Math.abs(sinc(n * Math.PI / 2)) * Math.abs(sinc(n * Math.PI * edge * f0)); return dB(loop(n * f0, area, c / Math.SQRT2)); };
    const spectrum = (f0, tr, area) => { const all = []; for (let n = 1; n * f0 <= 1e9; n++) if (n * f0 >= 30e6 && n % 2) all.push({ n, level: level(n, f0, tr, area), margin: fcc(n * f0) - level(n, f0, tr, area) }); return all; };
    L.reset();
    let lines = spectrum(50e6, 2e-9, 1e-4), worst = lines.reduce((a, b) => b.margin < a.margin ? b : a);
    close(number(L.text('re-peak')), Math.max(...lines.map(h => h.level)), 0.15, '22-6 the strongest harmonic of a 50 MHz clock');
    assert.strictEqual(worst.n, 3, 'the third harmonic is nearest the limit');
    assert.match(L.text('re-worst'), /3rd @ 150 MHz/, '22-6 the harmonic nearest the limit: ' + L.text('re-worst'));
    assert.match(L.text('re-status'), /PASS/, '22-6 a 1 cm2 loop passes: ' + L.text('re-status'));
    close(number(L.text('re-bw')), 0.8 / (Math.PI * 2e-9) / 1e6, 0.6, '22-6 the knee is 1/(pi x full edge), the full edge being the 10-90 % time over 0.8');
    const before = number(L.text('re-peak'));
    L.set('loop-area', 10);
    close(number(L.text('re-peak')) - before, 20, 0.15, '22-6 ten times the loop area is 20 dB, not 10');
    assert.match(L.text('re-status'), /FAIL/, '22-6 a 10 cm2 loop fails: ' + L.text('re-status'));
    // An edge longer than half the period cannot exist.
    L.reset(); L.set('clock-freq', 200); L.set('clock-rise', 10);
    assert.match(L.text('re-status'), /not computed/i, '22-6 a 200 MHz clock is given a 10 ns rise time: ' + L.text('re-status'));
    assert.doesNotMatch(L.text('re-peak'), /\d/, '22-6 a level is printed for an impossible clock: ' + L.text('re-peak'));
    assert.doesNotMatch(L.html, /Math\.random/, '22-6 the spectrum still has random noise drawn on it');

    // --- the cable: 1 m, 5 µA, 100 MHz
    L.reset();
    want = dB(wire(1e8, 1, 5e-6));
    close(number(L.text('cable-field')), want, 0.15, '22-6 a 1 m cable with 5 µA at 100 MHz');
    close(number(L.text('cable-resonance')), C0 / 4 / 1e6, 0.1, '22-6 quarter-wave frequency of a 1 m cable, MHz');
    close(number(L.text('eff-length')), 1e8 / C0, 0.002, '22-6 electrical length of 1 m at 100 MHz');
    // A ferrite whose impedance equals the cable's common-mode impedance halves the current: 6 dB.
    L.set('cable-mitigation', 'ferrite');
    close(number(L.text('cable-mitigated')), want - 20 * Math.log10(2), 0.15, '22-6 a ferrite equal to the cable impedance');
    // 3 m of cable at 500 MHz: the 3 m antenna is inside its near field (2 L^2 / lambda = 30 m).
    L.reset(); L.set('cable-length', 3); L.set('cable-freq', 500);
    assert.match(L.text('cable-note'), /near field|not in the far field/i, '22-6 no warning that 3 m is inside the near field of a 3 m cable at 500 MHz');
    close(number(L.text('cable-field')), dB(wire(5e8, 3, 5e-6)), 0.2, '22-6 a 3 m cable at 500 MHz');

    // --- the enclosure at 300 MHz: 2 cm opening, 20 cm of untreated seam
    L.reset();
    const slot = (f, l) => 20 * Math.log10(C0 / f / (2 * l));
    close(number(L.text('aperture-se')), slot(3e8, 0.02), 0.6, '22-6 a 2 cm opening at 300 MHz');
    close(number(L.text('seam-se')), slot(3e8, 0.2), 0.6, '22-6 a 20 cm seam at 300 MHz');
    close(number(L.text('net-se')), slot(3e8, 0.2), 0.6, '22-6 the weakest leak sets the net figure');
    assert.match(L.text('material-se'), /over 200/i, '22-6 1 mm of steel is given a small round figure: ' + L.text('material-se'));
    assert(8.686 * 1e-3 * Math.sqrt(Math.PI * 30e6 * MU0 * 1e7) > 200, 'steel 1 mm absorbs over 200 dB at 30 MHz even with a permeability of 1');
    // A treated seam is closed: no bonus in decibels is invented for it.
    L.set('seam-treatment', 'gasket');
    assert.match(L.text('seam-se'), /closed|no slot/i, '22-6 a gasket is still given a decibel bonus: ' + L.text('seam-se'));
    close(number(L.text('net-se')), slot(3e8, 0.02), 0.6, '22-6 with the seam closed the opening sets the net figure');
    // Half a wavelength of open seam shields nothing.
    L.reset(); L.set('seam-length', 50);
    assert.match(L.text('seam-se'), /none/i, '22-6 a 50 cm seam at 300 MHz still shows a number: ' + L.text('seam-se'));
    assert.match(L.text('net-se'), /none/i, '22-6 net shielding with a half-wave seam: ' + L.text('net-se'));
    // A thin conductive coating far from the source: 20 log(1 + 377 / 2 Rs).
    L.reset(); L.set('encl-material', 'plastic');
    close(number(L.text('material-se')), 20 * Math.log10(1 + Math.sqrt(MU0 / EPS0) / 2), 0.15, '22-6 a coating of 1 ohm per square');
    L.set('encl-material', 'none');
    assert.match(L.text('net-se'), /none/i, '22-6 a plastic box shields: ' + L.text('net-se'));

    // --- limits, worked answers and sources
    assert.match(L.html, /39\.1/, '22-6 FCC Class A is not given at its own distance, 10 m (90 µV/m = 39.1 dBµV/m)');
    assert.match(L.html, /15\.109/, '22-6 the FCC rule is not cited by section');
    assert.match(L.html, /86\.8 dBμV\/m/, '22-6 exercise 1: 21.9 mV/m is 86.8 dBµV/m');
    assert.doesNotMatch(L.html, /26\.8 dBμV\/m|21\.9 μV\/m/, '22-6 exercise 1 is still a factor of 1000 low');
    close(dB(loop(1e8, 0.01, 0.05)), 86.8, 0.05, 'exercise 1');
    assert.match(L.html, /9\.5 dB/, '22-6 exercise 4: two equal ferrites give 20 log 3 = 9.5 dB');
    assert.doesNotMatch(L.html, /10-12 dB/, '22-6 exercise 4 still adds ferrites in decibels');
    // |1 + z| = 2 for one ferrite leaves |1 + 2z| anywhere from 3 (in phase) to 5 (an inductive ferrite
    // against a capacitive path, z = -3), so "never 12 dB" is false; and |1 + z| < 1 makes matters worse.
    close(20 * Math.log10(Math.hypot(1, 2 * Math.sqrt(3))), 11.14, 0.01, 'two 6 dB ferrites at right angles to the path');
    close(20 * Math.log10(Math.abs(1 + 2 * -3)), 13.98, 0.01, 'two 6 dB inductive ferrites on a capacitive path');
    assert.doesNotMatch(L.html, /never 12/, '22-6 two ferrites are said never to reach 12 dB, which reactances of opposite sign can');
    assert.match(L.html, /worse than no ferrite/, '22-6 nothing says an inductive ferrite on a capacitive path can raise the current');
    assert.doesNotMatch(L.html, /SE_single - 10 × log/, '22-6 several openings are still given one figure');
    assert.match(L.html, /Schmitt[\s\S]{0,400}Chapter 5/, '22-6 Schmitt is not cited by chapter');
    assert.match(L.html, /Bogatin[\s\S]{0,400}11\.16/, '22-6 Bogatin is not cited by section');
    assert.doesNotMatch(L.html, /altium\.com|wikipedia|wikimedia/i, '22-6 a link that is not allowed');
    return drawn;
};

// ---------------------------------------------------------------- run
module.exports = { open };
if (require.main !== module) return;
const wanted = process.argv.slice(2).map(Number);
let failed = 0, pictures = 0;
for (const n of Object.keys(tests).map(Number).filter(n => !wanted.length || wanted.includes(n))) {
    try { const drawn = tests[n](); pictures += drawn; console.log(`22-${n}: ${drawn} pictures, numbers and scope notes pass`); }
    catch (e) { failed++; console.error(`22-${n}: FAIL - ${e.message}`); }
}
if (failed) { console.error(`FAIL - ${failed} lesson(s).`); process.exit(1); }
console.log(`PASS - ${pictures} EMC pictures: labels inside, apart, clear of lines and readable on a phone; numbers agree with the physics.`);
