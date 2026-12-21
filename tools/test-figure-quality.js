#!/usr/bin/env node
'use strict';

// Figures on a wide screen and on a phone. Three things made them ugly on every
// page at once, and all three are settled in shared code, never in a lesson:
//
//   typeface   canvas labels came out in a typewriter face, or in Times New Roman
//              where a lesson asked for a bare `ui-sans-serif`;
//   width      the lesson column had no maximum width, so on a 2560 px screen a
//              small drawing floated in a card 2200 px wide;
//   sharpness  a canvas was drawn on a fixed grid of pixels and stretched to fit.
//
// The shared code is assets/figure-quality.js and the column rule in
// assets/styles.css. This file checks them twice:
//
//   node tools/test-figure-quality.js              the rules of the shared code,
//                                                  on a stand-in canvas. Fast, no
//                                                  browser: this is the audit's part.
//   node tools/test-figure-quality.js --browser    the real pages in a headless
//                                                  Edge or Chrome at 1280 x 900,
//                                                  2560 x 1440 and a phone. Slow.
//       [--base http://localhost:8131/]            a server that is already running
//       [--all] [--only 22-4,5-19]                 every lesson, or the named ones
//       [--browser-path <exe>]
//
// Each case below names the lesson habit it stands for.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.dirname(__dirname);
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SHIM = 'assets/figure-quality.js';

// ---------------------------------------------------------------------------
// A stand-in for the browser: a canvas with a size in CSS pixels, and a 2D
// context that keeps a list of what was painted, in real (backing store) pixels.
// It copies the browser in the points the shared code leans on:
//   - setting width or height empties the canvas and resets the context;
//   - a canvas with no CSS width is as wide as its backing store;
//   - getImageData, putImageData and isPointInPath ignore the transform.
// ---------------------------------------------------------------------------
function world(options = {}) {
    const W = { dpr: options.dpr || 1, canvases: [], observers: [], frames: [], fontBody: options.fontBody === undefined ? '' : options.fontBody, warnings: [] };
    const DEFAULTS = { fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', globalAlpha: 1, globalCompositeOperation: 'source-over', lineCap: 'butt', shadowBlur: 0 };
    const NAMED = { white: '#ffffff', black: '#000000', red: '#ff0000' };

    class CanvasRenderingContext2D {
        constructor(canvas) { this.canvas = canvas; this._reset(); }
        _reset() { this._m = [1, 0, 0, 1, 0, 0]; this._stack = []; this._s = { ...DEFAULTS }; this._dash = []; this._path = []; this._clip = false; }
        _pt(x, y) { const m = this._m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
        _box(x, y, w, h) { const a = this._pt(x, y), b = this._pt(x + w, y + h); return { x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) }; }
        _scale() { const m = this._m; return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])); }
        _paint(rec) { this.canvas._painted.push({ ...rec, fill: this._s.fillStyle, stroke: this._s.strokeStyle, clip: this._clip }); }
        save() { this._stack.push({ m: this._m.slice(), s: { ...this._s }, dash: this._dash.slice(), clip: this._clip }); }
        restore() { const t = this._stack.pop(); if (t) { this._m = t.m; this._s = t.s; this._dash = t.dash; this._clip = t.clip; } }
        _mul(k) { const m = this._m; this._m = [m[0] * k[0] + m[2] * k[1], m[1] * k[0] + m[3] * k[1], m[0] * k[2] + m[2] * k[3], m[1] * k[2] + m[3] * k[3], m[0] * k[4] + m[2] * k[5] + m[4], m[1] * k[4] + m[3] * k[5] + m[5]]; }
        scale(x, y) { this._mul([x, 0, 0, y, 0, 0]); }
        translate(x, y) { this._mul([1, 0, 0, 1, x, y]); }
        rotate(r) { this._mul([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]); }
        transform(a, b, c, d, e, f) { this._mul([a, b, c, d, e, f]); }
        setTransform(a, b, c, d, e, f) { if (a && typeof a === 'object') this._m = [a.a, a.b, a.c, a.d, a.e, a.f]; else if (a === undefined) this._m = [1, 0, 0, 1, 0, 0]; else this._m = [a, b, c, d, e, f]; }
        resetTransform() { this._m = [1, 0, 0, 1, 0, 0]; }
        getTransform() { const m = this._m; return { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }; }
        reset() { this._reset(); this.canvas._painted = []; }
        beginPath() { this._path = []; }
        closePath() {}
        moveTo(x, y) { this._path.push(this._pt(x, y)); }
        lineTo(x, y) { this._path.push(this._pt(x, y)); }
        arc(x, y, r) { if (r < 0) throw new RangeError('IndexSizeError: the radius is negative'); this._path.push(this._pt(x, y)); }
        rect(x, y, w, h) { this._path.push(this._pt(x, y), this._pt(x + w, y + h)); }
        stroke() { this._paint({ op: 'stroke', pts: this._path.map(p => p.slice()), lineWidth: this._s.lineWidth * this._scale() }); }
        fill() { this._paint({ op: 'fill', pts: this._path.map(p => p.slice()) }); }
        clip() { this._clip = true; }
        clearRect(x, y, w, h) { const b = this._box(x, y, w, h), c = this.canvas; if (b.x0 <= 0 && b.y0 <= 0 && b.x1 >= c._w && b.y1 >= c._h && !this._clip) c._painted = []; else this._paint({ op: 'clearRect', ...b }); }
        fillRect(x, y, w, h) { this._paint({ op: 'fillRect', ...this._box(x, y, w, h), alpha: this._s.globalAlpha }); }
        strokeRect(x, y, w, h) { this._paint({ op: 'strokeRect', ...this._box(x, y, w, h) }); }
        fillText(s, x, y) { const p = this._pt(x, y), px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(this._s.font)[1]); this._paint({ op: 'fillText', s: String(s), x: p[0], y: p[1], px: px * this._scale(), font: this._s.font }); }
        strokeText(s, x, y) { this.fillText(s, x, y); }
        measureText(s) { return { width: String(s).length * 6 }; }
        setLineDash(d) { this._dash = d.slice(); }
        getLineDash() { return this._dash.slice(); }
        createLinearGradient() { return { addColorStop() {}, gradient: true }; }
        createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
        getImageData(x, y, w, h) { this.canvas._reads.push({ x, y, w, h }); return { width: w, height: h, data: new Uint8ClampedArray(4), from: this.canvas, at: { x, y, w, h } }; }
        putImageData(img, x, y) { this._paint({ op: 'putImageData', x, y, w: img.width, h: img.height }); }
        drawImage(img, ...a) {
            // (dx, dy) | (dx, dy, dw, dh) | (sx, sy, sw, sh, dx, dy, dw, dh): source in the image's own pixels
            const iw = img._w || img.width, ih = img._h || img.height;
            const src = a.length === 8 ? { x: a[0], y: a[1], w: a[2], h: a[3] } : { x: 0, y: 0, w: iw, h: ih };
            const d = a.length === 8 ? a.slice(4) : a.length === 4 ? a : [a[0], a[1], iw, ih];
            this._paint({ op: 'drawImage', img, src, ...this._box(d[0], d[1], d[2], d[3]), copied: (img._painted || []).length });
        }
        isPointInPath(x, y) { this.canvas._hits.push([x, y]); return false; }
    }
    // The stand-in's own helpers are not part of a real context: fix them, so the shared code passes over them.
    for (const name of Object.getOwnPropertyNames(CanvasRenderingContext2D.prototype)) if (name[0] === '_')
        Object.defineProperty(CanvasRenderingContext2D.prototype, name, { value: CanvasRenderingContext2D.prototype[name], configurable: false, writable: false, enumerable: false });
    for (const name of Object.keys(DEFAULTS)) Object.defineProperty(CanvasRenderingContext2D.prototype, name, {
        configurable: true, enumerable: true,
        get() { return this._s[name]; },
        set(v) {
            if (name === 'fillStyle' || name === 'strokeStyle') { if (typeof v === 'string') v = NAMED[v] || v.toLowerCase(); }
            else if (name === 'font' && !/\d+(\.\d+)?px\s+\S/.test(String(v))) return;        // the browser ignores a font it cannot read
            this._s[name] = v;
        }
    });

    class HTMLCanvasElement {
        constructor() {
            this._w = 300; this._h = 150; this._ctx = null; this._painted = []; this._reads = []; this._hits = []; this._attrs = {};
            this.style = { width: '', height: '' };
            this.isConnected = false;
            // CSS: width 'auto' (as wide as its backing store), a number of px, or { of: container px, share }
            this.css = { width: 'auto', height: 'auto', maxWidth: null, hidden: false, border: 0, padding: 0 };
            this.ownerDocument = document;
        }
        getContext(type) { if (type !== '2d') return null; if (!this._ctx) this._ctx = new CanvasRenderingContext2D(this); return this._ctx; }
        _wipe() { this._painted = []; if (this._ctx) this._ctx._reset(); }
        _cssWidth() {
            if (!this.isConnected || this.css.hidden) return 0;
            const inline = /^([\d.]+)px$/.exec(this.style.width);
            let w = inline ? parseFloat(inline[1]) : this.css.width === 'auto' ? this._w : typeof this.css.width === 'function' ? this.css.width() : this.css.width;
            if (this.css.maxWidth !== null) w = Math.min(w, typeof this.css.maxWidth === 'function' ? this.css.maxWidth() : this.css.maxWidth);
            return w;
        }
        _cssHeight() {
            if (!this.isConnected || this.css.hidden) return 0;
            return this.css.height === 'auto' ? this._cssWidth() * this._h / this._w : this.css.height;
        }
        getBoundingClientRect() { const e = 2 * (this.css.border + this.css.padding), w = this._cssWidth(), h = this._cssHeight(); return { left: 0, top: 0, width: w ? w + e : 0, height: h ? h + e : 0 }; }
        get clientWidth() { return Math.round(this._cssWidth() + 2 * this.css.padding); }
        get clientHeight() { return Math.round(this._cssHeight() + 2 * this.css.padding); }
        getAttribute(n) { return n in this._attrs ? this._attrs[n] : null; }
        hasAttribute(n) { return n in this._attrs; }
        setAttribute(n, v) { this._attrs[n] = String(v); }
    }
    const size = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 ? n : NaN; };
    Object.defineProperty(HTMLCanvasElement.prototype, 'width', { configurable: true, enumerable: true, get() { return this._w; }, set(v) { const n = size(v); this._w = Number.isNaN(n) ? 300 : n; this._wipe(); } });
    Object.defineProperty(HTMLCanvasElement.prototype, 'height', { configurable: true, enumerable: true, get() { return this._h; }, set(v) { const n = size(v); this._h = Number.isNaN(n) ? 150 : n; this._wipe(); } });

    class ResizeObserver {
        constructor(cb) { this.cb = cb; this.targets = new Set(); W.observers.push(this); }
        observe(t) { this.targets.add(t); }
        unobserve(t) { this.targets.delete(t); }
        disconnect() { this.targets.clear(); }
    }
    const document = {
        documentElement: { tagName: 'HTML' },
        createElement(tag) { if (tag !== 'canvas') throw new Error('the stand-in makes canvases only'); return new HTMLCanvasElement(); },
        querySelectorAll(sel) { return sel === 'canvas' ? W.canvases.filter(c => c.isConnected) : []; }
    };
    const listeners = {};
    const window = {
        HTMLCanvasElement, CanvasRenderingContext2D, ResizeObserver, document,
        get devicePixelRatio() { return W.dpr; },
        getComputedStyle(el) {
            if (el === document.documentElement) return { getPropertyValue: n => n === '--font-body' ? W.fontBody : '' };
            const b = (el.css ? el.css.border : 0) + 'px', p = (el.css ? el.css.padding : 0) + 'px';
            return { borderLeftWidth: b, borderRightWidth: b, borderTopWidth: b, borderBottomWidth: b, paddingLeft: p, paddingRight: p, paddingTop: p, paddingBottom: p, getPropertyValue: () => '' };
        },
        requestAnimationFrame(fn) { W.frames.push(fn); return W.frames.length; },
        addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
        console: { warn: (...a) => W.warnings.push(a.join(' ')), error: (...a) => W.warnings.push(a.join(' ')), log() {} }
    };
    window.window = window;
    Object.assign(window, options.globals || {});

    W.window = window; W.document = document;
    /** A canvas on the page: its attributes, then its CSS. */
    W.canvas = (w, h, css = {}, attrs = {}) => {
        const c = new HTMLCanvasElement();
        c._w = w; c._h = h; Object.assign(c.css, css); Object.assign(c._attrs, attrs);
        c.isConnected = css.connected !== false; delete c.css.connected;
        W.canvases.push(c); return c;
    };
    /** The browser tells the page that these canvases changed size, then paints a frame. */
    W.settle = (...targets) => {
        for (let round = 0; round < 4; round++) {
            for (const o of W.observers) { const hit = (targets.length ? targets : [...o.targets]).filter(t => o.targets.has(t)); if (hit.length) o.cb(hit.map(target => ({ target })), o); }
            const run = W.frames.splice(0); run.forEach(fn => fn(0));
            if (!W.frames.length) break;
        }
    };
    W.fire = type => (listeners[type] || []).forEach(fn => fn({ type }));
    W.observed = c => W.observers.some(o => o.targets.has(c));
    W.load = () => {
        new vm.Script(read(SHIM), { filename: SHIM }).runInContext(vm.createContext(window));
        const FQ = window.FigureQuality;
        // Objects made inside the page are copied, so that they compare equal to ones written here.
        return FQ && Object.assign({}, FQ, { backing: c => ({ ...FQ.backing(c) }), scale: c => ({ ...FQ.scale(c) }) });
    };
    return W;
}

// ---------------------------------------------------------------------------
let checks = 0;
const failures = [];
function test(name, fn) {
    try { fn(); checks++; }
    catch (e) { failures.push(name + '\n      ' + String(e && e.message ? e.message : e).split('\n').slice(0, 4).join('\n      ')); }
}
const near = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} +/- ${tol}`);
const texts = c => c._painted.filter(p => p.op === 'fillText');
const SITE_FONT = (/--font-body:\s*([^;]+);/.exec(read('assets/styles.css')) || [])[1];

function logic() {
    assert(fs.existsSync(path.join(ROOT, SHIM)), SHIM + ' does not exist');
    assert(SITE_FONT, 'assets/styles.css no longer defines --font-body');

    // ---- 1. typeface -------------------------------------------------------
    test('a typewriter label is drawn in the site typeface, same size', () => {
        const W = world({ fontBody: ' ' + SITE_FONT + ' ' }), FQ = W.load();
        const c = W.canvas(600, 300), ctx = c.getContext('2d');
        ctx.font = '12px monospace';
        assert.strictEqual(ctx.font, '12px ' + SITE_FONT.trim());
        ctx.font = 'bold 14px monospace';
        assert.strictEqual(ctx.font, 'bold 14px ' + SITE_FONT.trim());
        ctx.font = 'italic 11.5px ui-monospace, monospace';
        assert.strictEqual(ctx.font, 'italic 11.5px ' + SITE_FONT.trim());
        assert.strictEqual(FQ.fontFor('italic small-caps 600 13px/1.2 "Courier New", monospace'), 'italic small-caps 600 13px/1.2 ' + SITE_FONT.trim());
    });
    test('a bare ui-sans-serif (Times New Roman in Chromium on Windows) gets the whole stack', () => {
        const W = world({ fontBody: SITE_FONT }); W.load();
        const ctx = W.canvas(600, 300).getContext('2d');
        for (const f of ['11px ui-sans-serif', 'bold 12px ui-sans-serif', '10px ui-mono', '15px system-ui', '9px sans-serif', '12px ui-sans-serif, system-ui, sans-serif']) {
            ctx.font = f;
            assert.strictEqual(ctx.font, f.replace(/px .*/, 'px ') + SITE_FONT, f);
        }
    });
    test('the stack ends in families every system has, and matches the stylesheet', () => {
        const W = world({ fontBody: '' }), FQ = W.load();          // stylesheet not readable: the built-in copy is used
        assert.strictEqual(FQ.siteFamilies(), SITE_FONT.trim(), 'the copy of --font-body inside ' + SHIM + ' has drifted from assets/styles.css');
        assert.match(FQ.siteFamilies(), /Helvetica, Arial, sans-serif$/);
        const W2 = world({ fontBody: 'Inter, sans-serif' }), FQ2 = W2.load();
        assert.strictEqual(FQ2.siteFamilies(), 'Inter, sans-serif', 'the stylesheet value wins when it can be read');
    });
    test('mapping twice changes nothing, and what is not a font is left alone', () => {
        const W = world({ fontBody: SITE_FONT }), FQ = W.load();
        const once = FQ.fontFor('bold 12px monospace');
        assert.strictEqual(FQ.fontFor(once), once);
        assert.strictEqual(FQ.fontFor('caption'), 'caption');
        assert.strictEqual(FQ.fontFor(''), '');
        assert.strictEqual(FQ.fontFor(null), null);
    });
    test('a canvas marked data-canvas-font="as-written" keeps its fixed-width digits', () => {
        const W = world({ fontBody: SITE_FONT }); W.load();
        const ctx = W.canvas(600, 300, {}, { 'data-canvas-font': 'as-written' }).getContext('2d');
        ctx.font = '12px ui-monospace, Consolas, monospace';
        assert.strictEqual(ctx.font, '12px ui-monospace, Consolas, monospace');
    });

    // ---- 3. sharpness ------------------------------------------------------
    const full = { width: () => 898, height: 'auto' };                           // .canvas-wrap canvas { width: 100%; height: auto }
    test('desktop 1280: a 980-unit canvas shown 898 px wide gets 898 real pixels and still reads 980', () => {
        const W = world({ dpr: 1 }), FQ = W.load();
        const c = W.canvas(980, 400, full), ctx = c.getContext('2d');
        assert.deepStrictEqual([c.width, c.height], [980, 400], 'the lesson must see its own units');
        assert.deepStrictEqual(FQ.backing(c), { width: 898, height: 367 });
        near(FQ.backing(c).width / (c.getBoundingClientRect().width * W.dpr), 1, 0.01, 'blur ratio');
        ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, c.width, c.height);
        const r = c._painted[0];
        near(r.x1, 898, 0.01, 'right edge of a full-size fill'); near(r.y1, 367, 0.01, 'bottom edge');
    });
    test('2560 wide: shown at 1166 px, it is drawn on 1166 pixels, text and lines scaled up, not stretched', () => {
        const W = world({ dpr: 1 }), FQ = W.load();
        const c = W.canvas(980, 400, { width: () => 1166, height: 'auto' }), ctx = c.getContext('2d');
        assert.deepStrictEqual(FQ.backing(c), { width: 1166, height: 476 });
        ctx.font = '11px monospace'; ctx.fillText('Vout', 490, 200);
        ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(980, 400); ctx.stroke();
        const t = texts(c)[0], s = c._painted[1];
        near(t.px, 11 * 1166 / 980, 0.01, 'text height in real pixels'); near(t.x, 583, 0.01, 'text x');
        near(s.lineWidth, 2 * 1166 / 980, 0.01, 'line width'); near(s.pts[1][0], 1166, 0.01, 'line end');
    });
    test('phone, device scale 3: 358 px wide means 1074 real pixels', () => {
        const W = world({ dpr: 3 }), FQ = W.load();
        const c = W.canvas(980, 400, { width: () => 358, height: 'auto' }), ctx = c.getContext('2d');
        assert.deepStrictEqual(FQ.backing(c), { width: 1074, height: 438 });
        near(FQ.backing(c).width / (358 * 3), 1, 0.001, 'blur ratio on the phone');
        assert.deepStrictEqual([c.width, c.height], [980, 400]);
        ctx.clearRect(0, 0, c.width, c.height); ctx.font = '12px monospace'; ctx.fillText('x', 980, 400);
        near(texts(c)[0].x, 1074, 0.01, 'the far corner maps to the far corner');
    });
    test('a lesson that sets canvas.width again starts clean and still draws at full resolution', () => {
        const W = world({ dpr: 3 }), FQ = W.load();
        const c = W.canvas(980, 400, { width: () => 358, height: 'auto' }), ctx = c.getContext('2d');
        ctx.fillText('old', 10, 10);
        c.width = 980;                                             // the classic "clear the canvas"
        assert.strictEqual(c._painted.length, 0, 'the canvas is emptied');
        assert.deepStrictEqual([c.width, FQ.backing(c).width], [980, 1074]);
        ctx.fillRect(0, 0, 980, 400);
        near(c._painted[0].x1, 1074, 0.01, 'the scale is put back after the reset');
        c.height = 200;                                            // a different shape: measured again
        assert.deepStrictEqual([c.width, c.height], [980, 200]);
        assert.deepStrictEqual(FQ.backing(c), { width: 1074, height: 219 });
    });
    test('module 1 habit: canvas.width = canvas.clientWidth on every draw', () => {
        const W = world({ dpr: 3 }), FQ = W.load();
        const c = W.canvas(900, 320, { width: () => 358, height: 320 }), ctx = c.getContext('2d');
        for (let i = 0; i < 3; i++) {
            c.width = Math.max(300, Math.round(c.clientWidth || c.width));
            assert.strictEqual(c.width, 358);
            assert.deepStrictEqual(FQ.backing(c), { width: 1074, height: 960 });
            ctx.fillRect(0, 0, c.width, c.height);
            near(c._painted[0].x1, 1074, 0.01, 'fill'); near(c._painted[0].y1, 960, 0.01, 'fill');
        }
    });
    test('setTransform, resetTransform and getTransform work in the lesson\'s units', () => {
        const W = world({ dpr: 2 }); W.load();
        const c = W.canvas(400, 200, { width: () => 400, height: 'auto' }), ctx = c.getContext('2d');
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillRect(10, 10, 10, 10);
        near(c._painted[0].x0, 20, 1e-9, 'identity still means the lesson\'s own grid');
        ctx.setTransform(2, 0, 0, 2, 50, 20); ctx.fillRect(0, 0, 10, 10);
        near(c._painted[1].x0, 100, 1e-9, 'translate part'); near(c._painted[1].x1, 140, 1e-9, 'scale part'); near(c._painted[1].y0, 40, 1e-9, 'y');
        const t = ctx.getTransform();
        assert.deepStrictEqual([t.a, t.b, t.c, t.d, t.e, t.f], [2, 0, 0, 2, 50, 20], 'getTransform gives back what was set');
        ctx.setTransform(t); ctx.fillRect(0, 0, 10, 10);
        near(c._painted[2].x1, 140, 1e-9, 'a matrix read and set again');
        ctx.resetTransform(); ctx.fillRect(0, 0, 400, 200);
        near(c._painted[3].x1, 800, 1e-9, 'resetTransform returns to the full canvas');
        ctx.translate(100, 0); ctx.rotate(Math.PI / 2); ctx.scale(2, 2); ctx.resetTransform(); ctx.fillRect(0, 0, 1, 1);
        near(c._painted[4].x1, 2, 1e-9, 'after translate, rotate and scale');
    });
    test('save and restore keep the scale; a rotated axis title lands where it did', () => {
        const W = world({ dpr: 3 }); W.load();
        const c = W.canvas(600, 300, { width: () => 300, height: 'auto' }), ctx = c.getContext('2d');   // 1.5 real pixels a unit
        ctx.save(); ctx.translate(15, 150); ctx.rotate(-Math.PI / 2); ctx.font = '12px monospace'; ctx.fillText('Voltage (V)', 0, 0); ctx.restore();
        ctx.fillText('after', 600, 300);
        near(texts(c)[0].x, 22.5, 1e-6, 'rotated label x'); near(texts(c)[0].y, 225, 1e-6, 'rotated label y'); near(texts(c)[0].px, 18, 1e-6, 'rotated label size');
        near(texts(c)[1].x, 900, 1e-6, 'after restore');
    });
    test('getImageData and putImageData speak the lesson\'s pixels', () => {
        const W = world({ dpr: 3 }); W.load();
        const c = W.canvas(600, 300, { width: () => 300, height: 'auto' }), ctx = c.getContext('2d');
        ctx.fillRect(0, 0, 600, 300);
        const img = ctx.getImageData(0, 0, c.width, c.height);
        assert.deepStrictEqual([img.width, img.height], [600, 300], 'the picture read back is as large as the lesson thinks the canvas is');
        ctx.putImageData(img, 0, 0);
        const back = c._painted[c._painted.length - 1];
        assert.strictEqual(back.op, 'drawImage', 'put back by scaling, since one of its pixels is 1.5 real ones');
        near(back.x1, 900, 1e-6, 'covers the whole canvas'); near(back.y1, 450, 1e-6, 'covers the whole canvas');
        const part = ctx.getImageData(100, 50, 20, 10);
        assert.deepStrictEqual([part.width, part.height], [20, 10]);
    });
    test('partial putImageData preserves pixels outside the dirty rectangle', () => {
        const W = world({ dpr: 2 }); W.load();
        const c = W.canvas(240, 120, { width: () => 240, height: 'auto' }), ctx = c.getContext('2d');
        const img = ctx.createImageData(40, 30);
        ctx.fillRect(0, 0, 240, 120);
        ctx.putImageData(img, 2, 3, 5, 6, 15, 10);
        const writes = c._painted.slice(-2);
        assert.deepStrictEqual(writes.map(p => [p.op, p.x0, p.y0, p.x1, p.y1]), [
            ['clearRect', 14, 18, 44, 38], ['drawImage', 14, 18, 44, 38]
        ]);
        ctx.putImageData(img, 2, 3, 10, 9, -20, -30);
        const last = c._painted[c._painted.length - 1];
        assert.deepStrictEqual([last.x0, last.y0, last.x1, last.y1], [4, 6, 24, 24]);
        const count = c._painted.length;
        ctx.putImageData(img, 2, 3, 41, 0, 10, 10);
        assert.strictEqual(c._painted.length, count, 'a rectangle wholly outside the image does nothing');
    });
    test('drawImage from another canvas uses its logical size', () => {
        const W = world({ dpr: 2 }); W.load();
        const src = W.canvas(200, 100, { width: () => 200, height: 'auto' }), sctx = src.getContext('2d');      // 400 x 200 real
        const dst = W.canvas(400, 200, { width: () => 400, height: 'auto' }), ctx = dst.getContext('2d');      // 800 x 400 real
        sctx.fillRect(0, 0, 200, 100);
        ctx.drawImage(src, 10, 10);
        let d = dst._painted[0];
        near(d.x1 - d.x0, 400, 1e-6, 'drawn 200 units wide, not 400'); assert.deepStrictEqual(d.src, { x: 0, y: 0, w: 400, h: 200 });
        ctx.drawImage(src, 0, 0, 100, 50);
        d = dst._painted[1]; near(d.x1 - d.x0, 200, 1e-6, 'explicit size is the lesson\'s');
        ctx.drawImage(src, 50, 25, 100, 50, 0, 0, 100, 50);
        d = dst._painted[2]; assert.deepStrictEqual(d.src, { x: 100, y: 50, w: 200, h: 100 }, 'a source rectangle is in the source\'s units');
    });
    test('isPointInPath takes the lesson\'s coordinates', () => {
        const W = world({ dpr: 2 }); W.load();
        const c = W.canvas(400, 200, { width: () => 400, height: 'auto' }), ctx = c.getContext('2d');
        ctx.beginPath(); ctx.rect(0, 0, 10, 10); ctx.isPointInPath(5, 6);
        assert.deepStrictEqual(c._hits[0], [10, 12]);
    });
    test('a canvas the lesson sizes for devicePixelRatio itself is not scaled twice', () => {
        const W = world({ dpr: 3 }), FQ = W.load();
        const c = W.canvas(300, 150, { width: () => 358, height: 200 }), ctx = c.getContext('2d');
        const dpr = W.window.devicePixelRatio;
        c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillRect(0, 0, 358, 200);
        assert.deepStrictEqual(FQ.backing(c), { width: 1074, height: 600 });
        assert.deepStrictEqual(FQ.scale(c), { x: 1, y: 1 });
        near(c._painted[0].x1, 1074, 1e-9, 'one scale, the lesson\'s own'); near(c._painted[0].y1, 600, 1e-9, 'one scale');
        const c2 = W.canvas(300, 150, { width: () => 358, height: 200 }), ctx2 = c2.getContext('2d');
        c2.width = 1074; c2.height = 600; ctx2.scale(dpr, dpr); ctx2.fillRect(0, 0, 358, 200);
        near(c2._painted[0].x1, 1074, 1e-9, 'the ctx.scale(dpr, dpr) habit');
    });
    test('a canvas with no CSS width keeps the size on the page it had', () => {
        const W = world({ dpr: 1.25 }), FQ = W.load();
        const c = W.canvas(500, 300), ctx = c.getContext('2d');   // shown 500 x 300, as its attributes say
        near(c.getBoundingClientRect().width, 500, 0.01, 'width on the page'); near(c.getBoundingClientRect().height, 300, 0.01, 'height on the page');
        assert.deepStrictEqual(FQ.backing(c), { width: 625, height: 375 });
        ctx.fillRect(0, 0, 500, 300); near(c._painted[0].x1, 625, 1e-9, 'drawn on all of it');
        // the phone rule: max-width 100%, height auto
        const W2 = world({ dpr: 3 }), FQ2 = W2.load();
        let room = 358;
        const p = W2.canvas(600, 300, { maxWidth: () => room }); p.getContext('2d').fillRect(0, 0, 600, 300);
        near(p.getBoundingClientRect().width, 358, 0.01, 'phone, upright'); assert.deepStrictEqual(FQ2.backing(p), { width: 1074, height: 537 });
        room = 800; W2.settle(p);                                 // the phone is turned: 800 px of room, but the canvas is a 600 px canvas
        near(p.getBoundingClientRect().width, 600, 0.01, 'turned: no wider than the lesson made it');
        assert.deepStrictEqual(FQ2.backing(p), { width: 1800, height: 900 });
        near(p._painted[0].x1, 1800, 1e-6, 'and redrawn');
        // the same on a desktop, where one CSS pixel is one real pixel: squeezed to 898, then given room
        const W3 = world({ dpr: 1 }), FQ3 = W3.load();
        let col = 898;
        const q = W3.canvas(980, 400, { maxWidth: () => col }); q.getContext('2d').fillRect(0, 0, 980, 400);
        near(q.getBoundingClientRect().width, 898, 0.01, 'squeezed by max-width'); assert.deepStrictEqual(FQ3.backing(q), { width: 898, height: 367 });
        col = 1100; W3.settle(q);
        near(q.getBoundingClientRect().width, 980, 0.01, 'grows back to the lesson\'s width, and no further');
        assert.deepStrictEqual(FQ3.backing(q), { width: 980, height: 400 });
        // a width the lesson writes itself is the lesson's business
        const W4 = world({ dpr: 2 }), FQ4 = W4.load();
        const own = W4.canvas(400, 200); own.style.width = '300px'; own.getContext('2d');
        assert.strictEqual(own.style.width, '300px'); assert.deepStrictEqual(FQ4.backing(own), { width: 600, height: 300 });
    });
    test('a canvas stretched to a fixed height keeps its shape of today, sharp', () => {
        const W = world({ dpr: 2 }), FQ = W.load();
        const c = W.canvas(800, 300, { width: () => 1000, height: 300 }), ctx = c.getContext('2d');
        assert.deepStrictEqual(FQ.backing(c), { width: 2000, height: 600 });
        ctx.fillRect(0, 0, 800, 300); near(c._painted[0].x1, 2000, 1e-9, 'x'); near(c._painted[0].y1, 600, 1e-9, 'y');
    });
    test('borders and padding are not part of the picture', () => {
        const W = world({ dpr: 1 }), FQ = W.load();
        const c = W.canvas(600, 300, { width: () => 600, height: 300, border: 1, padding: 8 }); c.getContext('2d');
        assert.deepStrictEqual(FQ.backing(c), { width: 600, height: 300 });
        assert.deepStrictEqual(FQ.scale(c), { x: 1, y: 1 });
    });

    // ---- drawn while hidden, shown later; resize; rotation -------------------
    const scene = (ctx, c) => {
        ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.strokeStyle = '#6ee7ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, c.height); ctx.lineTo(c.width, 0); ctx.stroke();
        ctx.save(); ctx.translate(20, 100); ctx.rotate(-Math.PI / 2); ctx.font = 'bold 12px monospace'; ctx.fillStyle = 'white'; ctx.fillText('gain', 0, 0); ctx.restore();
        ctx.font = '11px ui-sans-serif'; ctx.fillStyle = '#9fb0c0'; ctx.fillText('corner', c.width, c.height);
    };
    test('drawn inside a closed <details>, sharp when it is opened', () => {
        const W = world({ dpr: 3, fontBody: SITE_FONT }), FQ = W.load();
        const c = W.canvas(980, 400, { width: () => 358, height: 'auto', hidden: true }), ctx = c.getContext('2d');
        scene(ctx, c);
        assert.deepStrictEqual(FQ.backing(c), { width: 980, height: 400 }, 'nothing to measure yet: as the lesson made it');
        assert.strictEqual(c._painted.length, 4);
        c.css.hidden = false; W.settle(c);                         // the reader opens it
        assert.deepStrictEqual(FQ.backing(c), { width: 1074, height: 438 });
        assert.deepStrictEqual([c.width, c.height], [980, 400]);
        assert.strictEqual(c._painted.length, 4, 'the same four things are on the canvas again');
        const [bg, line, gain, corner] = c._painted, k = 1074 / 980;
        near(bg.x1, 1074, 1e-6, 'background'); assert.strictEqual(bg.fill, '#0d1117');
        near(line.pts[1][0], 1074, 1e-6, 'line'); near(line.lineWidth, 2 * k, 0.01, 'line width'); assert.strictEqual(line.stroke, '#6ee7ff');
        near(gain.x, 20 * k, 1e-6, 'rotated label'); near(gain.px, 12 * k, 0.01, 'label size'); assert.strictEqual(gain.fill, '#ffffff'); assert.strictEqual(gain.font, 'bold 12px ' + SITE_FONT);
        near(corner.x, 1074, 1e-6, 'last label'); assert.strictEqual(corner.fill, '#9fb0c0');
        // and the lesson can go on drawing where it left off
        ctx.fillText('later', 0, 0); assert.strictEqual(c._painted[4].fill, '#9fb0c0', 'the context is as the lesson left it');
    });
    test('window made wider, then the phone turned: redrawn at each new size', () => {
        const W = world({ dpr: 1 }), FQ = W.load();
        let room = 898;
        const c = W.canvas(980, 400, { width: () => room, height: 'auto' }), ctx = c.getContext('2d');
        scene(ctx, c);
        room = 980; W.settle(c);
        assert.deepStrictEqual(FQ.backing(c), { width: 980, height: 400 }); assert.strictEqual(c._painted.length, 4); near(c._painted[3].x, 980, 1e-6, 'redrawn');
        room = 600; W.settle(c);
        assert.deepStrictEqual(FQ.backing(c), { width: 600, height: 245 }); near(c._painted[3].x, 600, 1e-6, 'redrawn smaller');
        W.dpr = 2; W.fire('resize'); W.settle();                    // browser zoom: same CSS size, twice the pixels
        assert.deepStrictEqual(FQ.backing(c), { width: 1200, height: 490 }); near(c._painted[3].x, 1200, 1e-6, 'redrawn after zoom');
    });
    test('only the picture since the last full clear is kept, so a redraw loop does not pile up', () => {
        const W = world({ dpr: 1 }), FQ = W.load();
        let room = 898;
        const c = W.canvas(980, 400, { width: () => room, height: 'auto' }), ctx = c.getContext('2d');
        const line = frame => {
            ctx.clearRect(0, 0, c.width, c.height);
            ctx.strokeStyle = '#00ff00'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(frame, frame); ctx.stroke();
        };
        line(0);
        const one = FQ.kept(c);
        for (let frame = 1; frame < 50; frame++) line(frame);
        assert.strictEqual(FQ.kept(c), one, 'as many steps kept after 50 frames as after one');
        room = 500; W.settle(c);
        assert.strictEqual(c._painted.length, 1, 'one line, the last frame');
        near(c._painted[0].pts[1][0], 49 * 500 / 980, 1e-6, 'the last frame'); assert.strictEqual(c._painted[0].stroke, '#00ff00', 'in the colour that was set');
        // a background fill is a full clear too
        const filled = frame => { ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = '#ffffff'; ctx.fillText('f' + frame, 10, 10); };
        filled(0);
        const two = FQ.kept(c);
        for (let frame = 1; frame < 50; frame++) filled(frame);
        assert.strictEqual(FQ.kept(c), two, 'as many steps kept after 50 filled frames as after one');
        // a see-through fill is not: the frames before it still show
        for (let frame = 0; frame < 5; frame++) { ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'; ctx.fillRect(0, 0, c.width, c.height); ctx.fillText('g' + frame, 10, 10); }
        room = 980; W.settle(c);
        assert.strictEqual(texts(c).length, 6, 'the last solid frame and five faded ones');
    });
    test('a clear inside save() or under a clip does not forget the state around it', () => {
        const W = world({ dpr: 1 }), FQ = W.load();
        let room = 898;
        const c = W.canvas(980, 400, { width: () => room, height: 'auto' }), ctx = c.getContext('2d');
        ctx.fillStyle = '#ff0000'; ctx.save(); ctx.fillStyle = '#00ff00';
        ctx.clearRect(0, 0, c.width, c.height); ctx.fillText('inner', 1, 1);
        ctx.restore(); ctx.fillText('outer', 2, 2);
        room = 500; W.settle(c);
        assert.deepStrictEqual(texts(c).map(t => t.fill), ['#00ff00', '#ff0000'], 'restore still finds the red that was saved');
    });
    test('a drawing call that throws is not remembered, so the redraw is whole and quiet', () => {
        const W = world({ dpr: 1 }); W.load();
        let room = 898;
        const c = W.canvas(980, 400, { width: () => room, height: 'auto' }), ctx = c.getContext('2d');
        ctx.fillText('a', 1, 1);
        assert.throws(() => ctx.arc(10, 10, -5, 0, 7), /IndexSizeError/, 'the lesson still gets the browser\'s error');
        ctx.fillText('b', 2, 2);
        room = 500; W.settle(c);
        assert.deepStrictEqual(texts(c).map(t => t.s), ['a', 'b']);
        assert.deepStrictEqual(W.warnings, [], 'nothing to warn about');
    });
    test('a drawing too long to keep is carried over as pixels, with the context state', () => {
        const W = world({ dpr: 1 }), FQ = W.load();
        let room = 898;
        const c = W.canvas(980, 400, { width: () => room, height: 'auto' }), ctx = c.getContext('2d');
        ctx.strokeStyle = '#ff0000'; ctx.lineWidth = 3; ctx.font = '13px monospace';
        for (let i = 0; i < FQ.LIMIT + 10; i++) ctx.lineTo(i % 980, 5);     // an animation that never clears
        ctx.stroke();
        assert.strictEqual(FQ.kept(c), -1, 'given up keeping it');
        room = 600; W.settle(c);
        assert.deepStrictEqual(FQ.backing(c), { width: 600, height: 245 });
        const p = c._painted[0];
        assert.strictEqual(p.op, 'drawImage', 'the old pixels are stretched over'); near(p.x1, 600, 1e-6, 'over the whole canvas'); assert(p.copied > 0, 'and they are the old picture');
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(980, 400); ctx.stroke();
        const s = c._painted[1];
        assert.strictEqual(s.stroke, '#ff0000', 'colour kept'); near(s.lineWidth, 3 * 600 / 980, 1e-3, 'line width kept, at the new scale'); near(s.pts[1][0], 600, 1e-6, 'new scale');
        assert.strictEqual(ctx.font.slice(0, 5), '13px ', 'font kept');
        // the next full clear starts a fresh, short record
        ctx.clearRect(0, 0, c.width, c.height); ctx.fillText('fresh', 5, 5);
        assert(FQ.kept(c) > 0 && FQ.kept(c) < 40, 'keeping again: ' + FQ.kept(c));
    });
    test('putImageData and pictures of other canvases are carried over as pixels too', () => {
        const W = world({ dpr: 1 }), FQ = W.load();
        let room = 898;
        const c = W.canvas(980, 400, { width: () => room, height: 'auto' }), ctx = c.getContext('2d');
        const other = W.canvas(100, 100, { width: () => 100, height: 'auto' }); other.getContext('2d').fillRect(0, 0, 5, 5);
        ctx.drawImage(other, 0, 0);
        assert.strictEqual(FQ.kept(c), -1, 'its source can change, so it cannot be redrawn from a record');
        room = 600; W.settle(c);
        assert.strictEqual(c._painted[0].op, 'drawImage'); assert.strictEqual(c._painted[0].img !== other, true, 'a copy of the old pixels, not the other canvas again');
    });
    test('nothing is redrawn, and nothing flickers, when the size did not change', () => {
        const W = world({ dpr: 3 }), FQ = W.load();
        const c = W.canvas(980, 400, { width: () => 358, height: 'auto' }), ctx = c.getContext('2d');
        scene(ctx, c);
        const before = c._painted;
        W.settle(c); W.fire('resize'); W.settle();
        assert.strictEqual(c._painted, before, 'the same pixels, untouched');
    });
    test('a canvas that left the page is let go', () => {
        const W = world({ dpr: 1 }); W.load();
        const c = W.canvas(980, 400, full); c.getContext('2d');
        assert(W.observed(c), 'watched while it is on the page');
        c.isConnected = false; W.settle(c);
        W.canvas(980, 400, full).getContext('2d');                 // the next lesson arrives
        assert(!W.observed(c), 'no longer watched');
    });
    test('a canvas made in script and added to the page afterwards is picked up', () => {
        const W = world({ dpr: 2 }), FQ = W.load();
        const c = W.document.createElement('canvas'); W.canvases.push(c);
        c.width = 180; c.height = 60; c.css.width = () => 180; c.css.height = 60;
        const ctx = c.getContext('2d'); ctx.fillRect(0, 0, c.width, c.height);
        assert.deepStrictEqual(FQ.backing(c), { width: 180, height: 60 });
        c.isConnected = true; W.settle();
        assert.deepStrictEqual(FQ.backing(c), { width: 360, height: 120 }); near(c._painted[0].x1, 360, 1e-6, 'redrawn');
    });
    test('a very large canvas is held to a pixel budget, both ways alike', () => {
        const W = world({ dpr: 3 }), FQ = W.load();
        const c = W.canvas(2000, 2000, { width: () => 2000, height: 'auto' }); c.getContext('2d');
        const b = FQ.backing(c);
        assert(b.width * b.height <= FQ.MAX_PIXELS, b.width + ' x ' + b.height); near(b.width / b.height, 1, 0.01, 'shape kept');
    });

    // ---- ways out ----------------------------------------------------------
    test('data-canvas-scale="off" leaves a canvas exactly as today', () => {
        const W = world({ dpr: 3, fontBody: SITE_FONT }), FQ = W.load();
        const c = W.canvas(980, 400, { width: () => 358, height: 'auto' }, { 'data-canvas-scale': 'off' }), ctx = c.getContext('2d');
        ctx.fillRect(0, 0, c.width, c.height);
        assert.deepStrictEqual(FQ.backing(c), { width: 980, height: 400 }); near(c._painted[0].x1, 980, 1e-9, 'unscaled');
        ctx.setTransform(2, 0, 0, 2, 0, 0); assert.strictEqual(ctx.getTransform().a, 2);
        assert(!W.observed(c), 'not watched');
        ctx.font = '12px monospace'; assert.strictEqual(ctx.font, '12px ' + SITE_FONT, 'the typeface is a separate switch');
    });
    test('window.FIGURE_QUALITY_OFF turns the whole thing off', () => {
        const W = world({ dpr: 3, fontBody: SITE_FONT, globals: { FIGURE_QUALITY_OFF: true } }), FQ = W.load();
        const c = W.canvas(980, 400, { width: () => 358, height: 'auto' }), ctx = c.getContext('2d');
        ctx.font = '12px monospace'; ctx.fillRect(0, 0, c.width, c.height);
        assert.strictEqual(ctx.font, '12px monospace'); near(c._painted[0].x1, 980, 1e-9, 'unscaled'); assert.strictEqual(FQ, undefined);
    });
    test('a context that is not 2D is left alone', () => {
        const W = world({ dpr: 3 }), FQ = W.load();
        const c = W.canvas(300, 150, { width: () => 100, height: 'auto' });
        assert.strictEqual(c.getContext('webgl'), null);
        assert.strictEqual(c.width, 300); c.width = 640; assert.strictEqual(c.width, 640); assert.deepStrictEqual(FQ.backing(c), { width: 640, height: 150 });
    });
    test('where there is no canvas at all (the Node harness of the other tests) the file does nothing', () => {
        const sandbox = { console }; sandbox.window = sandbox;
        new vm.Script(read(SHIM), { filename: SHIM }).runInContext(vm.createContext(sandbox));
        assert.strictEqual(sandbox.FigureQuality, undefined);
        new vm.Script(read(SHIM), { filename: SHIM }).runInContext(vm.createContext({}));       // not even a window
    });

    // ---- 2. width, and the plumbing around the file --------------------------
    const css = read('assets/styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
    test('the lesson column has a maximum width, is centred, and leaves 1280 and phones alone', () => {
        const max = /--content-max:\s*(\d+)px/.exec(css);
        assert(max, 'no --content-max in :root');
        const px = Number(max[1]);
        // 1280 window: 1280 - 300 sidebar - 2 x 24 padding = 932. A cap under that would change that window.
        assert(px >= 932, `--content-max is ${px}px: under 932 it would narrow the page in a 1280 px window`);
        assert(px <= 1200, `--content-max is ${px}px: a drawing 500 px wide would float in it`);
        const rule = /(^|\})\s*#lesson-content\s*,\s*\.content-header\s*\{([^}]*)\}/.exec(css);
        assert(rule, 'no rule that caps #lesson-content and .content-header together');
        assert.match(rule[2], /max-width:\s*var\(--content-max\)/); assert.match(rule[2], /margin-left:\s*auto/); assert.match(rule[2], /margin-right:\s*auto/);
        assert(css.indexOf(rule[0]) < css.indexOf('@media (max-width: 980px)'), 'the cap must come before the phone rules, which it must not override');
    });
    test('the page loads the file first, and the offline build packs it', () => {
        const index = read('index.html'), first = /<script src="([^"?]+)/.exec(index);
        assert.strictEqual(first && first[1], SHIM, 'it must run before any script can ask for a canvas context');
        assert.match(index, /<script src="assets\/figure-quality\.js\?v=\w+"><\/script>/);
        assert.match(read('tools/build-standalone.js'), /'assets\/figure-quality\.js'/);
    });
    test('the drawing kits do not default to a typewriter face or to a family the browser cannot find', () => {
        assert.doesNotMatch(read('assets/schematic-svg.js'), /opts\.fontFamily \|\| 'monospace'/, 'SchematicSVG.text()');
        assert.doesNotMatch(read('assets/board-viewer.js'), /'font-family': 'monospace'/, 'board viewer labels');
        for (const f of ['assets/ad-framework.js', 'assets/widgets.js', 'assets/grid-art.js', 'assets/component-models.js', 'assets/schematic-svg.js', 'assets/link-power-model.js', 'assets/practical-schematics.js'])
            assert.doesNotMatch(read(f), /px ui-sans-serif['"`]|font-family="ui-sans-serif"/, f + ' asks for a bare ui-sans-serif');
    });

    if (failures.length) {
        failures.forEach(f => console.error('  x ' + f));
        console.error(`FAIL - ${failures.length} of ${checks + failures.length} figure-quality rules do not hold.`);
        process.exit(1);
    }
    console.log(`PASS - ${checks} figure-quality rules hold: site typeface on canvases, capped lesson column, canvases drawn at screen resolution.`);
}

if (process.argv.includes('--browser')) {
    require('./figure-quality-browser.js').run(process.argv.slice(2))
        .catch(e => { console.error('FAIL - ' + (e && e.message ? e.message : e)); process.exit(1); });
} else {
    try { logic(); }
    catch (e) { console.error('FAIL - ' + (e && e.message ? e.message : e)); process.exit(1); }
}
