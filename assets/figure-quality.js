/**
 * FIGURE QUALITY - sharp canvases in the site's own typeface, on every screen.
 *
 * Lessons draw on <canvas> in fixed units: `const W = canvas.width` (980 for
 * most), `ctx.font = '11px monospace'`, and so on, in about 270 lesson files.
 * Two things made those drawings ugly on every page at once:
 *
 *   1. TYPEFACE. '11px monospace' is a typewriter face, and a bare
 *      '11px ui-sans-serif' is not a family Chromium knows on Windows, so it
 *      fell back to Times New Roman.
 *   2. SHARPNESS. A canvas holds a fixed grid of pixels. The stylesheet then
 *      stretches it to the column (blurry on a wide screen) or squeezes it
 *      onto a phone whose screen has three real pixels for each CSS pixel
 *      (blurry again).
 *
 * This file settles both for every lesson without editing one. It must be the
 * first script on the page, because it changes what a canvas hands out.
 *
 * 1. Typeface. Whenever any script sets `ctx.font`, the family list is
 *    replaced by the site's text stack (--font-body in styles.css). Size,
 *    weight, style and line height are kept: 'bold 14px monospace' becomes
 *    'bold 14px ui-sans-serif, system-ui, ...'.
 *
 *        To keep the families a lesson wrote (a table of digits that must line
 *        up in a fixed-width face), mark the canvas:
 *            <canvas id="x" width="600" height="300" data-canvas-font="as-written">
 *        and name real families with a generic one last:
 *            ctx.font = '12px ui-monospace, Consolas, Menlo, monospace';
 *
 * 2. Sharpness. A lesson goes on seeing the size it wrote: canvas.width is
 *    still 980 and it still draws from 0 to 980. Underneath, the real pixel
 *    grid (the backing store) is made as large as the canvas is on screen,
 *    times devicePixelRatio, and the context is scaled to match, so text and
 *    lines are drawn at the screen's resolution instead of being stretched.
 *    The drawing steps since the last full clear are remembered, so when the
 *    canvas changes size on screen (a <details> opens, the window is resized,
 *    a phone is turned) the picture is drawn again at the new size.
 *
 *        Lessons need to do nothing. A lesson that already sizes its canvas
 *        for devicePixelRatio is left as it is: its size already matches.
 *        To leave one canvas exactly as the browser would have it:
 *            <canvas ... data-canvas-scale="off">
 *        To switch the whole file off (to compare, or in an emergency), set
 *        this in a script placed before it in index.html:
 *            window.FIGURE_QUALITY_OFF = true;
 *
 *    What a lesson can rely on, each with a case in tools/test-figure-quality.js:
 *      - canvas.width / canvas.height read and write the lesson's own units;
 *        writing them empties the canvas and resets the context, as always;
 *      - setTransform(), resetTransform() and getTransform() work in those
 *        units; save(), restore(), scale(), rotate(), translate() are untouched;
 *      - getImageData() and putImageData() exchange pictures in those units
 *        (resampled, so a round trip is not bit-exact while a canvas is scaled);
 *      - drawImage(anotherCanvas, ...) uses that canvas's logical size;
 *      - the canvas keeps the size and place on the page it had before.
 *    What cannot be redrawn from memory is carried over as pixels instead,
 *    which looks as it did before this file existed until the lesson draws
 *    again: a drawing of more than LIMIT steps that never clears the canvas,
 *    and one that uses putImageData() or drawImage() from a canvas or video.
 *
 * window.FigureQuality has the few things a test or a lesson may want:
 * backing(canvas), scale(canvas), refit(canvas), fontFor(font), siteFamilies().
 */
(function (win) {
    'use strict';

    if (!win || win.FIGURE_QUALITY_OFF || win.FigureQuality) return;
    var Canvas = win.HTMLCanvasElement, Context = win.CanvasRenderingContext2D, doc = win.document;
    // The Node harnesses of the other tests have no canvas: nothing to do there.
    if (!Canvas || !Context || !doc || typeof WeakMap !== 'function') return;
    var CP = Canvas.prototype, P = Context.prototype;
    var widthOf = Object.getOwnPropertyDescriptor(CP, 'width'), heightOf = Object.getOwnPropertyDescriptor(CP, 'height');
    if (!widthOf || !widthOf.set || !heightOf || !heightOf.set || typeof CP.getContext !== 'function') return;
    var NEEDED = ['save', 'restore', 'setTransform', 'getTransform', 'clearRect', 'fillRect', 'drawImage', 'getImageData', 'putImageData'];
    for (var k = 0; k < NEEDED.length; k++) if (typeof P[NEEDED[k]] !== 'function') return;

    var wGet = widthOf.get, wSet = widthOf.set, hGet = heightOf.get, hSet = heightOf.set;
    var slice = Array.prototype.slice, NONE = [];
    var warn = function (what, e) { try { if (win.console && win.console.warn) win.console.warn('figure-quality: ' + what, e || ''); } catch (x) { /* no console */ } };

    // =======================================================================
    // 1. TYPEFACE
    // =======================================================================

    // A copy of --font-body, used only until the stylesheet can be read. The
    // test fails if the two drift apart.
    var BUILT_IN = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    var families = null, seen = Object.create(null), seenCount = 0;

    function siteFamilies() {
        if (families) return families;
        var v = '';
        try { v = String(win.getComputedStyle(doc.documentElement).getPropertyValue('--font-body') || '').trim(); } catch (e) { v = ''; }
        if (v && v.indexOf('(') < 0) { families = v; return v; }      // var(...) and the like mean nothing to a canvas
        return BUILT_IN;
    }

    // Everything in a CSS font up to and including the size (and line height);
    // what follows is the family list.
    var UP_TO_SIZE = /^\s*((?:[^,'"]*?\s)?\d*\.?\d+(?:px|pt|pc|in|cm|mm|q|em|rem|ex|ch|vw|vh|vmin|vmax|%)(?:\s*\/\s*[^\s,'"]+)?)\s+\S/i;

    /** The same font in the site's typeface. A value that is not "... <size> <family>" is returned as it came. */
    function fontFor(value) {
        if (typeof value !== 'string') return value;
        var hit = seen[value];
        if (hit !== undefined) return hit;
        var m = UP_TO_SIZE.exec(value), out = m ? m[1] + ' ' + siteFamilies() : value;
        if (families && seenCount < 400) { seen[value] = out; seenCount++; }
        return out;
    }

    // =======================================================================
    // 2. SHARPNESS
    // =======================================================================

    // What is kept for each 2D canvas:
    //   lw, lh   its size as the lesson sees it;        bw, bh   the real pixel grid
    //   sx, sy   real pixels for one of the lesson's units
    //   ops      the drawing steps since the last full clear, [name, arguments, ...],
    //            or null when they can no longer be repeated
    //   depth    how many save() are open;              clipAt   where a clip() began, or -1
    var states = new WeakMap();
    var KEY = typeof Symbol === 'function' ? Symbol('figureQuality') : '__figureQuality';
    var LIMIT = 30000;               // drawing steps remembered for one canvas
    var MAX_PIXELS = 8e6;            // real pixels for one canvas: 32 MB, half of what an iPhone allows

    var nGetContext = CP.getContext;
    var nSave = P.save, nRestore = P.restore, nClip = P.clip, nClearRect = P.clearRect, nFillRect = P.fillRect;
    var nSetTransform = P.setTransform, nGetTransform = P.getTransform, nResetTransform = P.resetTransform, nReset = P.reset;
    var nDrawImage = P.drawImage, nGetImageData = P.getImageData, nPutImageData = P.putImageData, nGetLineDash = P.getLineDash;

    // Methods that only ask a question or make an object: nothing to remember.
    var ASKS = { constructor: 1, getImageData: 1, measureText: 1, getLineDash: 1, getTransform: 1, isPointInPath: 1, isPointInStroke: 1,
        createLinearGradient: 1, createRadialGradient: 1, createConicGradient: 1, createPattern: 1, createImageData: 1,
        getContextAttributes: 1, isContextLost: 1 };
    // Methods with a wrapper of their own, further down.
    var OWN = { save: 1, restore: 1, clip: 1, clearRect: 1, fillRect: 1, setTransform: 1, resetTransform: 1, reset: 1, drawImage: 1, putImageData: 1 };

    /** Remember one drawing step. */
    function note(s, name, args) {
        var ops = s.ops;
        if (ops === null || s.busy) return;
        ops.push(name, args);
        if (ops.length > 2 * LIMIT) s.ops = null;      // never cleared: too long to keep
    }

    // Every settable property (fillStyle, lineWidth, font, ...) and every plain
    // drawing method is passed on to the browser and remembered on the way.
    var props = [], byName = Object.create(null);
    Object.getOwnPropertyNames(P).forEach(function (name) {
        var d = Object.getOwnPropertyDescriptor(P, name);
        if (!d || !d.configurable) return;
        if (typeof d.set === 'function' && typeof d.get === 'function') {
            var prop = { name: name, get: d.get, set: d.set };
            props.push(prop); byName[name] = prop;
            Object.defineProperty(P, name, {
                configurable: true, enumerable: d.enumerable, get: d.get,
                set: name === 'font' ? function (value) {
                    var c = this.canvas;
                    if (!(c && c.getAttribute && c.getAttribute('data-canvas-font') === 'as-written')) value = fontFor(value);
                    var s = this[KEY];
                    if (s !== undefined) note(s, prop, value);
                    d.set.call(this, value);
                } : function (value) {
                    var s = this[KEY];
                    if (s !== undefined) note(s, prop, value);
                    d.set.call(this, value);
                }
            });
        } else if (typeof d.value === 'function' && !ASKS[name] && !OWN[name]) {
            var native = d.value;
            P[name] = function () {
                var out = native.apply(this, arguments), s = this[KEY];      // a call that throws is not remembered
                if (s !== undefined) note(s, name, arguments.length ? slice.call(arguments) : NONE);
                return out;
            };
        }
    });
    if (!byName.font) return;        // not a canvas this file understands
    var setProp = function (ctx, name, value) { if (byName[name]) { try { byName[name].set.call(ctx, value); } catch (e) { /* not settable here */ } } };

    /** The scale that turns the lesson's units into real pixels. */
    function base(s) { nSetTransform.call(s.ctx, s.sx, 0, 0, s.sy, 0, 0); }

    /** The context as it stands now, as steps that set it up again. */
    function snapshot(s) {
        var ctx = s.ctx, ops = [], i, v;
        for (i = 0; i < props.length; i++) {
            try { v = props[i].get.call(ctx); } catch (e) { continue; }
            ops.push(props[i], v);
        }
        if (nGetLineDash) { v = nGetLineDash.call(ctx); if (v && v.length) ops.push('setLineDash', [v]); }
        v = nGetTransform.call(ctx);
        ops.push('setTransform', [v.a / s.sx, v.b / s.sy, v.c / s.sx, v.d / s.sy, v.e / s.sx, v.f / s.sy]);
        return ops;
    }

    /** Run remembered steps again, at whatever the scale is now. */
    function play(s, ops) {
        var ctx = s.ctx, i, n, failed = null;
        s.busy = true;
        for (i = 0; i < ops.length; i += 2) {
            n = ops[i];
            try { if (typeof n === 'string') ctx[n].apply(ctx, ops[i + 1]); else n.set.call(ctx, ops[i + 1]); }
            catch (e) { failed = failed || e; }
        }
        s.busy = false;
        if (failed) warn('part of a canvas could not be drawn again at its new size', failed);
    }

    // ---- save, restore, clip: only counted --------------------------------
    P.save = function () {
        var s = this[KEY];
        if (s !== undefined) { s.depth++; note(s, 'save', NONE); }
        return nSave.call(this);
    };
    P.restore = function () {
        var s = this[KEY];
        if (s !== undefined) {
            if (s.depth > 0) { s.depth--; if (s.clipAt > s.depth) s.clipAt = -1; }
            note(s, 'restore', NONE);
        }
        return nRestore.call(this);
    };
    if (typeof nClip === 'function') P.clip = function () {
        var s = this[KEY];
        if (s !== undefined) { if (s.clipAt < 0) s.clipAt = s.depth; note(s, 'clip', slice.call(arguments)); }
        return nClip.apply(this, arguments);
    };

    // ---- a full clear starts the memory again -------------------------------
    // Only when nothing is open around it: inside save() or under a clip, the
    // steps before the clear are still needed to get back to that state.
    function covers(s, ctx, x, y, w, h) {
        if (s.busy || s.depth !== 0 || s.clipAt >= 0) return false;
        if (x > 0 || y > 0 || !(w > 0) || !(h > 0)) return false;            // most rectangles: no further work
        var t = nGetTransform.call(ctx);
        if (t.b !== 0 || t.c !== 0 || !(t.a > 0) || !(t.d > 0)) return false;
        return t.a * x + t.e <= 0.5 && t.d * y + t.f <= 0.5 && t.a * (x + w) + t.e >= s.bw - 0.5 && t.d * (y + h) + t.f >= s.bh - 0.5;
    }
    /** An opaque colour, at full strength, painted over what is there. */
    function solid(ctx) {
        var f = byName.fillStyle ? byName.fillStyle.get.call(ctx) : null;
        return typeof f === 'string' && f.charAt(0) === '#' &&
            (!byName.globalAlpha || byName.globalAlpha.get.call(ctx) === 1) &&
            (!byName.globalCompositeOperation || byName.globalCompositeOperation.get.call(ctx) === 'source-over');
    }
    P.clearRect = function (x, y, w, h) {
        var s = this[KEY];
        if (s !== undefined) { if (covers(s, this, x, y, w, h)) s.ops = snapshot(s); note(s, 'clearRect', [x, y, w, h]); }
        return nClearRect.apply(this, arguments);
    };
    P.fillRect = function (x, y, w, h) {
        var s = this[KEY];
        if (s !== undefined) { if (covers(s, this, x, y, w, h) && solid(this)) s.ops = snapshot(s); note(s, 'fillRect', [x, y, w, h]); }
        return nFillRect.apply(this, arguments);
    };

    // ---- transforms, in the lesson's units ----------------------------------
    var pick = function (a, b, otherwise) { return typeof a === 'number' ? a : typeof b === 'number' ? b : otherwise; };
    P.setTransform = function (a, b, c, d, e, f) {
        var s = this[KEY];
        if (s === undefined) return nSetTransform.apply(this, arguments);
        if (a !== null && typeof a === 'object') {                            // a DOMMatrix, or { a, b, c, d, e, f }
            var m = a;
            a = pick(m.a, m.m11, 1); b = pick(m.b, m.m12, 0); c = pick(m.c, m.m21, 0); d = pick(m.d, m.m22, 1); e = pick(m.e, m.m41, 0); f = pick(m.f, m.m42, 0);
        } else if (arguments.length === 0) { a = 1; b = 0; c = 0; d = 1; e = 0; f = 0; }
        note(s, 'setTransform', [a, b, c, d, e, f]);
        return nSetTransform.call(this, a * s.sx, b * s.sy, c * s.sx, d * s.sy, e * s.sx, f * s.sy);
    };
    if (typeof nResetTransform === 'function') P.resetTransform = function () {
        var s = this[KEY];
        if (s === undefined) return nResetTransform.call(this);
        note(s, 'resetTransform', NONE);
        return nSetTransform.call(this, s.sx, 0, 0, s.sy, 0, 0);
    };
    P.getTransform = function () {
        var t = nGetTransform.call(this), s = this[KEY];
        if (s === undefined || (s.sx === 1 && s.sy === 1)) return t;
        t.a /= s.sx; t.c /= s.sx; t.e /= s.sx; t.b /= s.sy; t.d /= s.sy; t.f /= s.sy;
        return t;
    };
    if (typeof nReset === 'function') P.reset = function () {
        var s = this[KEY], out = nReset.call(this);
        if (s !== undefined) { s.ops = []; s.depth = 0; s.clipAt = -1; base(s); }
        return out;
    };

    // ---- pictures in and out, in the lesson's units --------------------------
    // These three ignore the transform in the browser, so the scale has to be
    // applied by hand.
    var spare = function (w, h) {
        var c = doc.createElement('canvas');
        wSet.call(c, w); hSet.call(c, h);
        return c;
    };
    /** Something whose picture can change later: a canvas or a video. */
    var changes = function (image) { return !!image && (typeof image.getContext === 'function' || typeof image.play === 'function'); };

    P.drawImage = function (image) {
        var s = this[KEY], a = arguments, from = image && typeof image === 'object' ? states.get(image) : undefined;
        if (s !== undefined && !s.busy) {
            if (changes(image)) s.ops = null; else note(s, 'drawImage', slice.call(a));
        }
        if (from === undefined || (from.sx === 1 && from.sy === 1)) return nDrawImage.apply(this, a);
        if (a.length === 3) return nDrawImage.call(this, image, a[1], a[2], from.lw, from.lh);
        if (a.length >= 9) return nDrawImage.call(this, image, a[1] * from.sx, a[2] * from.sy, a[3] * from.sx, a[4] * from.sy, a[5], a[6], a[7], a[8]);
        return nDrawImage.apply(this, a);
    };
    P.getImageData = function (x, y, w, h) {
        var s = this[KEY];
        if (s === undefined || (s.sx === 1 && s.sy === 1)) return nGetImageData.apply(this, arguments);
        var gw = Math.max(1, Math.round(Math.abs(w))), gh = Math.max(1, Math.round(Math.abs(h)));
        var x0 = w < 0 ? x + w : x, y0 = h < 0 ? y + h : y;
        var c = spare(gw, gh), sctx = nGetContext.call(c, '2d');
        nDrawImage.call(sctx, this.canvas, x0 * s.sx, y0 * s.sy, gw * s.sx, gh * s.sy, 0, 0, gw, gh);
        return arguments.length > 4 ? nGetImageData.call(sctx, 0, 0, gw, gh, arguments[4]) : nGetImageData.call(sctx, 0, 0, gw, gh);
    };
    P.putImageData = function (image, x, y) {
        var s = this[KEY];
        if (s === undefined || (s.sx === 1 && s.sy === 1) || (arguments.length !== 3 && arguments.length < 7)) {
            var result = nPutImageData.apply(this, arguments);
            if (s !== undefined && !s.busy) s.ops = null;
            return result;
        }
        // A partial write replaces only the requested pixels, including transparent ones.
        // Normalise negative extents and intersect the rectangle with the source image.
        var left = 0, top = 0, right = image.width, bottom = image.height;
        if (arguments.length >= 7) {
            var dx = Math.trunc(arguments[3]), dy = Math.trunc(arguments[4]);
            var xEnd = dx + Math.trunc(arguments[5]), yEnd = dy + Math.trunc(arguments[6]);
            left = Math.max(0, Math.min(dx, xEnd)); top = Math.max(0, Math.min(dy, yEnd));
            right = Math.min(right, Math.max(dx, xEnd)); bottom = Math.min(bottom, Math.max(dy, yEnd));
        }
        var w = right - left, h = bottom - top;
        if (!(w > 0 && h > 0)) return;
        var c = spare(w, h), sctx = nGetContext.call(c, '2d');
        nPutImageData.call(sctx, image, -left, -top);
        if (!s.busy) s.ops = null;
        x = Math.trunc(x) + left; y = Math.trunc(y) + top;
        nSave.call(this);
        nSetTransform.call(this, 1, 0, 0, 1, 0, 0);
        setProp(this, 'globalAlpha', 1); setProp(this, 'globalCompositeOperation', 'source-over');
        setProp(this, 'shadowColor', 'rgba(0, 0, 0, 0)'); setProp(this, 'filter', 'none');
        nClearRect.call(this, x * s.sx, y * s.sy, w * s.sx, h * s.sy);
        nDrawImage.call(this, c, x * s.sx, y * s.sy, w * s.sx, h * s.sy);
        nRestore.call(this);
    };
    ['isPointInPath', 'isPointInStroke'].forEach(function (name) {
        var native = P[name];
        if (typeof native !== 'function') return;
        P[name] = function (a, b, c, d) {
            var s = this[KEY];
            if (s === undefined || (s.sx === 1 && s.sy === 1)) return native.apply(this, arguments);
            if (a !== null && typeof a === 'object') return arguments.length > 3 ? native.call(this, a, b * s.sx, c * s.sy, d) : native.call(this, a, b * s.sx, c * s.sy);
            return arguments.length > 2 ? native.call(this, a * s.sx, b * s.sy, c) : native.call(this, a * s.sx, b * s.sy);
        };
    });

    // ---- how large the canvas is on screen, and how many pixels that takes ----
    var px = function (v) { var n = parseFloat(v); return n > 0 ? n : 0; };
    /** The drawing area in CSS pixels, without border and padding. Nothing while the canvas is hidden. */
    function shown(c) {
        var r = c.getBoundingClientRect(), w = r.width, h = r.height;
        if (!(w > 0 && h > 0)) return null;
        var cs = win.getComputedStyle(c);
        w -= px(cs.borderLeftWidth) + px(cs.borderRightWidth) + px(cs.paddingLeft) + px(cs.paddingRight);
        h -= px(cs.borderTopWidth) + px(cs.borderBottomWidth) + px(cs.paddingTop) + px(cs.paddingBottom);
        return w >= 1 && h >= 1 ? { w: w, h: h } : null;
    }
    function wanted(s, d) {
        var dpr = win.devicePixelRatio > 0 ? win.devicePixelRatio : 1;
        var w = Math.max(1, Math.round(d.w * dpr)), h = Math.max(1, Math.round(d.h * dpr));
        if (w * h > MAX_PIXELS) { var f = Math.sqrt(MAX_PIXELS / (w * h)); w = Math.max(1, Math.floor(w * f)); h = Math.max(1, Math.floor(h * f)); }
        if (Math.abs(w - s.lw) <= 1 && Math.abs(h - s.lh) <= 1) { w = s.lw; h = s.lh; }    // a pixel of rounding: as the lesson made it
        return { w: w, h: h };
    }

    /**
     * Give the canvas the pixels its place on screen calls for.
     *
     * The page is measured with the canvas at the size the lesson gave it, so
     * the layout is the one the page always had. A canvas with no CSS width is
     * as wide as its pixel grid; enlarging the grid would enlarge it on the
     * page, so that one is given the lesson's width as an inline style (a
     * max-width from the stylesheet still applies to it).
     *
     * Changing the grid empties the canvas. With `keep`, the picture is drawn
     * again from the remembered steps, or carried over as pixels if they are gone.
     */
    function fit(s, keep) {
        var c = s.canvas, ctx = s.ctx, touched = false, state = null, old = null;
        var size = function (w, h) {
            if (wGet.call(c) !== w) { wSet.call(c, w); touched = true; }
            if (hGet.call(c) !== h) { hSet.call(c, h); touched = true; }
        };
        if (keep && s.ops === null) {
            state = snapshot(s);
            try { old = spare(s.bw, s.bh); nDrawImage.call(nGetContext.call(old, '2d'), c, 0, 0); } catch (e) { old = null; }
        }
        var bw = s.lw, bh = s.lh;
        if (s.lw >= 1 && s.lh >= 1) {
            // The page as the lesson laid it out: its own grid, and no width of ours.
            if (s.pinned !== null) { if (c.style.width === s.pinned) c.style.width = ''; s.pinned = null; }
            size(s.lw, s.lh);
            var d = shown(c);
            if (d) {
                if (!c.style.width || c.style.width === 'auto') {
                    // Does the width on the page follow the grid? Halve the grid and look.
                    wSet.call(c, Math.max(1, Math.floor(d.w / 2))); touched = true;
                    var probe = shown(c);
                    wSet.call(c, s.lw);
                    if (!probe || Math.abs(probe.w - d.w) > 0.5) {
                        s.pinned = s.lw + 'px'; c.style.width = s.pinned;
                        d = shown(c) || d;
                    }
                }
                var t = wanted(s, d);
                size(t.w, t.h);
                bw = t.w; bh = t.h;
            }
        }
        if (!touched) wSet.call(c, bw);                  // always leave an empty canvas and a fresh context
        s.bw = bw; s.bh = bh;
        s.sx = s.lw >= 1 ? bw / s.lw : 1; s.sy = s.lh >= 1 ? bh / s.lh : 1;
        s.depth = 0; s.clipAt = -1;
        if (keep && s.ops === null) {
            if (old) { try { nDrawImage.call(ctx, old, 0, 0, bw, bh); } catch (e) { warn('a canvas lost its picture when it changed size', e); } }
            base(s);
            if (state) play(s, state);
        } else {
            base(s);
            if (keep) play(s, s.ops);
        }
    }

    /** The lesson wrote canvas.width or canvas.height. */
    function resize(s, value, isWidth) {
        var c = s.canvas, get = isWidth ? wGet : hGet, set = isWidth ? wSet : hSet;
        set.call(c, value);                              // the browser reads the value, empties the canvas, resets the context
        var n = get.call(c), same = n === (isWidth ? s.lw : s.lh), real = isWidth ? s.bw : s.bh;
        if (isWidth) s.lw = n; else s.lh = n;
        s.ops = []; s.depth = 0; s.clipAt = -1;
        if (s.plot) s.plot.reset();
        if (!same) { fit(s, false); return; }
        if (real !== n) set.call(c, real);               // same size as before: nothing moved on the page
        base(s);
    }
    Object.defineProperty(CP, 'width', {
        configurable: true, enumerable: widthOf.enumerable,
        get: function () { var s = states.get(this); return s ? s.lw : wGet.call(this); },
        set: function (value) { var s = states.get(this); if (s) resize(s, value, true); else wSet.call(this, value); }
    });
    Object.defineProperty(CP, 'height', {
        configurable: true, enumerable: heightOf.enumerable,
        get: function () { var s = states.get(this); return s ? s.lh : hGet.call(this); },
        set: function (value) { var s = states.get(this); if (s) resize(s, value, false); else hSet.call(this, value); }
    });

    // ---- watching for a change of size on screen -----------------------------
    var live = [], waiting = [], scheduled = false;
    // Taken now, before the router wraps it to cancel a lesson's timers on navigation.
    var nextFrame = typeof win.requestAnimationFrame === 'function' ? win.requestAnimationFrame.bind(win) : function (fn) { return win.setTimeout(fn, 16); };

    function later(s) {
        if (s.queued) return;
        s.queued = true; waiting.push(s);
        if (!scheduled) { scheduled = true; nextFrame(frame); }
    }
    // Sizes are changed in a frame of their own, never inside the observer's
    // callback: resizing what is being observed there makes the browser report
    // a "ResizeObserver loop" error.
    function frame() {
        scheduled = false;
        var list = waiting; waiting = [];
        for (var i = 0; i < list.length; i++) {
            list[i].queued = false;
            try { check(list[i]); } catch (e) { warn('a canvas could not be measured', e); }
        }
    }
    function check(s) {
        var c = s.canvas;
        if (!c.isConnected) return;                      // gone with its lesson, or not on the page yet
        if (!s.watched) watch(s);
        if (s.lw < 1 || s.lh < 1) return;
        var d = shown(c);
        if (!d) return;                                  // hidden: it keeps what it has until it is shown
        var t = wanted(s, d);
        if (Math.abs(t.w - s.bw) <= 1 && Math.abs(t.h - s.bh) <= 1) { s.tries = 0; return; }
        if (s.tries >= 8) return;                        // a layout that will not settle: stop chasing it
        s.tries++;
        fit(s, true);
        if (s.plot) s.plot.request();
    }
    var observer = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) { var s = states.get(entries[i].target); if (s) later(s); }
    }) : null;
    function watch(s) {
        // Canvases of the lesson before this one are let go here.
        for (var i = live.length - 1; i >= 0; i--) if (!live[i].canvas.isConnected) {
            if (observer) observer.unobserve(live[i].canvas);
            live[i].watched = false; live.splice(i, 1);
        }
        if (!s.canvas.isConnected) { later(s); return; } // made in script: look again once it may be on the page
        if (s.watched) return;
        s.watched = true; live.push(s);
        if (observer) {
            try { observer.observe(s.canvas, { box: 'device-pixel-content-box' }); }      // also fires on browser zoom
            catch (e) { observer.observe(s.canvas); }
        }
    }
    if (typeof win.addEventListener === 'function') win.addEventListener('resize', function () {
        for (var i = 0; i < live.length; i++) { live[i].tries = 0; later(live[i]); }
    });

    // ---- where it starts: the first getContext('2d') of a canvas --------------
    CP.getContext = function (type) {
        var ctx = nGetContext.apply(this, arguments), s;
        if (!ctx || type !== '2d' || !(ctx instanceof Context)) return ctx;
        s = states.get(this);
        if (s) { if (!s.watched) later(s); return s.plot ? s.plot.context : ctx; }
        if (this.getAttribute && this.getAttribute('data-canvas-scale') === 'off') return ctx;
        s = { canvas: this, ctx: ctx, lw: wGet.call(this), lh: hGet.call(this), bw: 0, bh: 0, sx: 1, sy: 1,
            ops: [], depth: 0, clipAt: -1, busy: false, queued: false, watched: false, pinned: null, tries: 0 };
        s.bw = s.lw; s.bh = s.lh;
        try {
            states.set(this, s); ctx[KEY] = s;
            fit(s, false);
            watch(s);
            if (win.LessonPlots) {
                s.plot = win.LessonPlots.create(this, function (height, draw) {
                    // Only the plot owns the CSS height. Logical dimensions stay
                    // available to the calculation, even on the narrowest phone.
                    s.canvas.style.setProperty('height', height + 'px', 'important');
                    var box = shown(s.canvas);
                    if (!box) return;
                    var target = wanted(s, box);
                    if (target.w !== s.bw || target.h !== s.bh) fit(s, false);
                    s.busy = true;
                    nSave.call(ctx);
                    try {
                        nSetTransform.call(ctx, s.bw / box.w, 0, 0, s.bh / box.h, 0, 0);
                        draw(ctx);
                    } finally {
                        nRestore.call(ctx);
                        s.busy = false;
                    }
                });
            }
        } catch (e) {                                    // leave this one canvas as the browser would have it
            warn('a canvas was left unscaled', e);
            states.delete(this);
            try { delete ctx[KEY]; wSet.call(this, s.lw); hSet.call(this, s.lh); } catch (x) { /* nothing more to try */ }
        }
        return s.plot ? s.plot.context : ctx;
    };

    // Only the width-aware plotters opt in. They can recompute axes, keys
    // and ticks from the same data on resize. Other canvases keep their
    // authored logical coordinates, including hit targets and annotations.
    function responsivePlot(draw) {
        if (typeof win.ResizeObserver !== 'function') return draw;
        var plots = new WeakMap();
        function size(canvas, spec) {
            var w = canvas.getBoundingClientRect().width;
            if (!w) return false;
            var next = Math.min(spec.width, Math.round(w * 1.18));
            if (next === canvas.width) return false;
            canvas.width = next;
            return true;
        }
        var resizer = new win.ResizeObserver(function (entries) {
            entries.forEach(function (entry) {
                var canvas = entry.target, spec = plots.get(canvas);
                if (canvas.isConnected && spec && size(canvas, spec)) draw(canvas, spec.data);
            });
        });
        return function (canvas, data) {
            if (canvas && canvas.style && canvas.style.minWidth && canvas.getBoundingClientRect) {
                var spec = plots.get(canvas);
                if (!spec) {
                    spec = { width: canvas.width };
                    plots.set(canvas, spec);
                    resizer.observe(canvas);
                }
                spec.data = data;
                size(canvas, spec);
            }
            return draw(canvas, data);
        };
    }

    win.FigureQuality = {
        responsivePlot: responsivePlot,
        /** The font a canvas will really use for this `ctx.font` value. */
        fontFor: fontFor,
        siteFamilies: siteFamilies,
        /** The real pixel grid of a canvas. `canvas.width` is the lesson's own number. */
        backing: function (canvas) { return { width: wGet.call(canvas), height: hGet.call(canvas) }; },
        /** Real pixels for one of the lesson's units. */
        scale: function (canvas) { var s = states.get(canvas); return s ? { x: s.sx, y: s.sy } : { x: 1, y: 1 }; },
        /** Drawing steps remembered for a canvas, or -1 when it can only be carried over as pixels. */
        kept: function (canvas) { var s = states.get(canvas); return s && s.ops ? s.ops.length / 2 : -1; },
        /** Measure a canvas again now, for a lesson that moved or resized it by hand. */
        refit: function (canvas) { var s = states.get(canvas); if (s) { s.tries = 0; check(s); } },
        LIMIT: LIMIT,
        MAX_PIXELS: MAX_PIXELS
    };
})(typeof window !== 'undefined' ? window : null);
