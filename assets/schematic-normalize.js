// Normalize manual SVG schematics so they follow supply-rail conventions
// (e.g., VCC/VDD/VEE/VSS use flat-bar symbols).
(function() {
    const SVG_NS = 'http://www.w3.org/2000/svg';

    const POSITIVE_LABEL = /^(?:\+?VCC|\+?VDD|V\+|\+V)(?:\b|[^\w])/i;
    const NEGATIVE_LABEL = /^(?:VEE|VSS|V-|\-VEE|\-VSS)(?:\b|[^\w])/i;

    function getNum(el, attr) {
        const raw = el.getAttribute(attr);
        const val = raw == null ? NaN : Number(raw);
        return Number.isFinite(val) ? val : NaN;
    }

    function isVertical(line) {
        const x1 = getNum(line, 'x1');
        const x2 = getNum(line, 'x2');
        const y1 = getNum(line, 'y1');
        const y2 = getNum(line, 'y2');
        if (![x1, x2, y1, y2].every(Number.isFinite)) return false;
        return Math.abs(x1 - x2) <= 0.5 && Math.abs(y2 - y1) >= 6;
    }

    function barExists(svg, cx, y, tol = 0.5) {
        const lines = svg.querySelectorAll('line');
        for (const line of lines) {
            const x1 = getNum(line, 'x1');
            const x2 = getNum(line, 'x2');
            const y1 = getNum(line, 'y1');
            const y2 = getNum(line, 'y2');
            if (![x1, x2, y1, y2].every(Number.isFinite)) continue;
            if (Math.abs(y1 - y2) > tol) continue;
            if (Math.abs(y1 - y) > tol) continue;
            const minX = Math.min(x1, x2);
            const maxX = Math.max(x1, x2);
            if (cx >= minX - 1 && cx <= maxX + 1) return true;
        }
        return false;
    }

    function addBar(svg, line, direction) {
        const x = getNum(line, 'x1');
        const y1 = getNum(line, 'y1');
        const y2 = getNum(line, 'y2');
        if (![x, y1, y2].every(Number.isFinite)) return;

        const y = direction === 'down' ? Math.max(y1, y2) : Math.min(y1, y2);
        if (barExists(svg, x, y)) return;

        const bar = document.createElementNS(SVG_NS, 'line');
        bar.setAttribute('x1', String(x - 8));
        bar.setAttribute('x2', String(x + 8));
        bar.setAttribute('y1', String(y));
        bar.setAttribute('y2', String(y));

        const cls = line.getAttribute('class');
        if (cls) bar.setAttribute('class', cls);
        const stroke = line.getAttribute('stroke');
        if (stroke) bar.setAttribute('stroke', stroke);
        const strokeWidth = line.getAttribute('stroke-width');
        if (strokeWidth) bar.setAttribute('stroke-width', strokeWidth);

        bar.setAttribute('data-auto', 'rail-bar');
        line.parentNode.insertBefore(bar, line.nextSibling);
    }

    function normalizeSvg(svg) {
        const texts = svg.querySelectorAll('text');
        const lines = Array.from(svg.querySelectorAll('line')).filter(isVertical);

        texts.forEach(text => {
            const raw = (text.textContent || '').trim();
            if (!raw) return;
            const token = raw.split(/\s|\(/)[0];
            const isPositive = POSITIVE_LABEL.test(token);
            const isNegative = NEGATIVE_LABEL.test(token);
            if (!isPositive && !isNegative) return;

            const tx = getNum(text, 'x');
            const ty = getNum(text, 'y');
            if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;

            let best = null;
            let bestDx = Infinity;
            for (const line of lines) {
                const x = getNum(line, 'x1');
                const y1 = getNum(line, 'y1');
                const y2 = getNum(line, 'y2');
                if (![x, y1, y2].every(Number.isFinite)) continue;
                const dx = Math.abs(x - tx);
                if (dx > 12) continue;
                const topY = Math.min(y1, y2);
                const botY = Math.max(y1, y2);
                if (isPositive && ty > botY + 25) continue;
                if (isNegative && ty < topY - 5) continue;
                if (dx < bestDx) {
                    best = line;
                    bestDx = dx;
                }
            }

            if (best) {
                addBar(svg, best, isNegative ? 'down' : 'up');
            }
        });
    }

    // ===== CONTRAST NORMALISATION =====
    //
    // Many lesson diagrams were authored against a white page and stroke their
    // geometry in #333. On this app's #0b0f16 background that is a contrast
    // ratio of 1.5:1 - the outlines simply are not there, and a MOSFET reduces
    // to a couple of faint rectangles. 106 lesson files were affected.
    //
    // Rather than rewrite thousands of attributes in place, remap them at load:
    // keep the author's hue and saturation, raise lightness until the stroke is
    // legible. Shape fills are left alone - a dark fill is usually a deliberate
    // panel, and lightening it would wreck the design.

    const PAGE_BG = [0x0b, 0x0f, 0x16];
    const MIN_CONTRAST = 3.2;
    const NEUTRAL_INK = '#c8d4e0';   // for greys, which have no hue to preserve

    function hexToRgb(hex) {
        if (typeof hex !== 'string') return null;
        const h = hex.trim().replace(/^#/, '');
        if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(h)) return null;
        const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
        return [parseInt(full.slice(0, 2), 16),
                parseInt(full.slice(2, 4), 16),
                parseInt(full.slice(4, 6), 16)];
    }

    function relLum(rgb) {
        const f = v => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
    }

    const BG_LUM = relLum(PAGE_BG);

    function contrastVsBg(rgb) {
        const l = relLum(rgb);
        const hi = Math.max(l, BG_LUM), lo = Math.min(l, BG_LUM);
        return (hi + 0.05) / (lo + 0.05);
    }

    function rgbToHsl(rgb) {
        const r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const l = (max + min) / 2;
        if (max === min) return [0, 0, l];
        const d = max - min;
        const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        let h;
        if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        else if (max === g) h = ((b - r) / d + 2) / 6;
        else h = ((r - g) / d + 4) / 6;
        return [h, s, l];
    }

    function hslToRgb(h, s, l) {
        if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
        const hue2rgb = (p, q, t) => {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1 / 6) return p + (q - p) * 6 * t;
            if (t < 1 / 2) return q;
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
            return p;
        };
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        return [Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
                Math.round(hue2rgb(p, q, h) * 255),
                Math.round(hue2rgb(p, q, h - 1 / 3) * 255)];
    }

    function toHex(rgb) {
        return '#' + rgb.map(v => Math.max(0, Math.min(255, v))
                                    .toString(16).padStart(2, '0')).join('');
    }

    /**
     * getComputedStyle hands back "rgb(0, 0, 0)" or "rgba(0, 0, 0, 0)", not a
     * hex string, and brighten() only speaks hex. Convert what we can and
     * ignore the rest - a fully transparent fill is deliberate and must not be
     * turned into visible ink.
     */
    function normaliseColour(c) {
        if (!c || typeof c !== 'string') return null;
        if (c[0] === '#') return c;
        const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+))?/i.exec(c);
        if (!m) return null;
        if (m[4] !== undefined && parseFloat(m[4]) < 0.05) return null;
        return toHex([Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])]);
    }

    const brightenCache = Object.create(null);

    function brighten(hex) {
        if (hex in brightenCache) return brightenCache[hex];
        const rgb = hexToRgb(hex);
        let out = null;
        if (rgb && contrastVsBg(rgb) < MIN_CONTRAST) {
            const hsl = rgbToHsl(rgb);
            if (hsl[1] < 0.15) {
                out = NEUTRAL_INK;               // grey: no hue worth keeping
            } else {
                let l = hsl[2];
                let candidate = null;
                for (let i = 0; i < 40 && l < 0.92; i++) {
                    l += 0.02;
                    const c = hslToRgb(hsl[0], Math.min(1, hsl[1] * 1.15), l);
                    if (contrastVsBg(c) >= MIN_CONTRAST) { candidate = c; break; }
                }
                out = candidate ? toHex(candidate) : NEUTRAL_INK;
            }
        }
        brightenCache[hex] = out;
        return out;
    }

    /**
     * The colour a text element really sits on: the dark page with every filled
     * shape under the text blended over it, in drawing order.
     *
     * Returns the colour rather than a boolean, because knowing there IS a
     * panel is only half the problem: text on a pale callout box needs DARK
     * ink, and once a stylesheet started supplying a light default fill for
     * unstyled labels, leaving those alone made them vanish into the panel
     * instead of into the page. Both directions have to be handled.
     */
    function backdrop(svg, textEl) {
        let tb;
        try { tb = textEl.getBBox(); } catch (e) { return PAGE_BG; }
        if (!tb || !tb.width) return PAGE_BG;
        // Each symbol sits in a group that is moved into place, so the label and a
        // shape are measured in different coordinates. Compare them on the page.
        const at = onPage(textEl, tb.x + tb.width / 2, tb.y + tb.height / 2);
        const shapes = svg.querySelectorAll('rect, circle, ellipse, polygon, path');
        let seen = PAGE_BG;
        for (const s of shapes) {
            const f = s.getAttribute('fill');
            if (!f || f === 'none') continue;
            const rgb = hexToRgb(f);
            if (!rgb) continue;
            let b;
            try { b = s.getBBox(); } catch (e) { continue; }
            let under = insideFill(svg, s, at);
            if (under === null) {
                const p = onPage(s, b.x, b.y), q = onPage(s, b.x + b.width, b.y + b.height);
                under = at.x >= Math.min(p.x, q.x) && at.x <= Math.max(p.x, q.x) &&
                        at.y >= Math.min(p.y, q.y) && at.y <= Math.max(p.y, q.y);
            }
            if (!under) continue;
            const a = solidity(s, svg);
            seen = seen.map((v, i) => v * (1 - a) + rgb[i] * a);
        }
        return seen;
    }

    /** How solid a shape's fill is, 0 to 1, with the opacity of the groups around it. */
    function solidity(s, svg) {
        const part = (el, name, prop) => {
            let v;
            try { v = getComputedStyle(el)[prop]; } catch (e) { /* use the attribute */ }
            if (v === undefined || v === '') v = el.getAttribute(name);
            return v === null || v === '' || isNaN(Number(v)) ? 1 : Number(v);
        };
        let a = part(s, 'fill-opacity', 'fillOpacity') * part(s, 'opacity', 'opacity');
        for (let g = s.parentNode; g && g !== svg && g.getAttribute; g = g.parentNode) a *= part(g, 'opacity', 'opacity');
        return a;
    }

    /** Where a point in an element's own coordinates lands on the page. */
    function onPage(el, x, y) {
        const m = el.getScreenCTM && el.getScreenCTM();
        return m ? { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f } : { x, y };
    }

    /** Is a point on the page inside a shape's true outline? Null if the browser cannot say. */
    function insideFill(svg, s, at) {
        if (!s.isPointInFill) return null;
        try {
            const m = s.getScreenCTM && s.getScreenCTM();
            if (!m || !svg.createSVGPoint) return s.isPointInFill(at);
            const p = svg.createSVGPoint();
            p.x = at.x; p.y = at.y;
            return s.isPointInFill(p.matrixTransform(m.inverse()));
        } catch (e) { return null; }
    }

    const PANEL_INK = '#1b2430';

    function contrast(a, b) {
        const l1 = relLum(a), l2 = relLum(b);
        const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
        return (hi + 0.05) / (lo + 0.05);
    }

    function normalizeContrast(svg) {
        const nodes = svg.querySelectorAll('*');
        for (const el of nodes) {
            const tag = el.tagName;

            const stroke = el.getAttribute && el.getAttribute('stroke');
            if (stroke && stroke !== 'none') {
                const fixed = brighten(stroke);
                if (fixed) {
                    el.style.stroke = fixed;
                    el.setAttribute('data-contrast-fixed', stroke);
                }
            }

            // Text is ink, so its fill gets the same treatment. Shape fills do
            // not - those are usually intentional panels.
            //
            // But dark text sitting on a LIGHT panel is already legible, and
            // lightening it makes it disappear. Check what the text is actually
            // drawn on before touching it.
            if (tag === 'text' || tag === 'tspan') {
                // The attribute is the usual case. But 2376 labels across 61
                // lessons carry class="label" and NO fill attribute, and for a
                // long time no stylesheet defined that class - so SVG fell back
                // to its initial value, black, and the text was invisible on
                // this background. Reading the computed fill catches that, and
                // catches the next class somebody forgets to define.
                let fill = el.getAttribute('fill');
                if (!fill || fill === 'none') {
                    try { fill = getComputedStyle(el).fill; } catch (e) { fill = null; }
                    fill = normaliseColour(fill);
                }
                if (fill && fill !== 'none') {
                    // Only intervene when the current colour fails against what
                    // is really behind the text. Keep its hue where that works;
                    // otherwise use whichever ink, dark or pale, reads better.
                    const panel = backdrop(svg, el);
                    const rgb = hexToRgb(fill);
                    if (rgb && contrast(rgb, panel) < MIN_CONTRAST) {
                        let ink = brighten(fill);
                        if (!ink || contrast(hexToRgb(ink), panel) < MIN_CONTRAST) {
                            ink = contrast(hexToRgb(PANEL_INK), panel) > contrast(hexToRgb(NEUTRAL_INK), panel) ? PANEL_INK : NEUTRAL_INK;
                        }
                        el.style.fill = ink;
                        el.setAttribute('data-contrast-fixed', fill);
                    }
                }
            }
        }
    }

    // Legacy drawings often place a final label beyond the authored viewBox.
    // Expand the viewport to the measured ink; never move a wire or label.
    function fitContent(svg) {
        if (svg.ownerSVGElement || svg.closest('mjx-container')) return;
        const v = svg.viewBox && svg.viewBox.baseVal;
        if (!v || !v.width || !v.height) return;
        try {
            const b = svg.getBBox();
            if (!b.width || !b.height) return;
            const pad = 10;
            const left = Math.min(v.x, b.x - pad), top = Math.min(v.y, b.y - pad);
            const right = Math.max(v.x + v.width, b.x + b.width + pad);
            const bottom = Math.max(v.y + v.height, b.y + b.height + pad);
            svg.setAttribute('viewBox', `${left} ${top} ${right - left} ${bottom - top}`);
        } catch (e) { /* Hidden diagrams are measured when they become visible. */ }
    }

    function containDrawing(svg) {
        if (svg.ownerSVGElement || svg.closest('mjx-container') || !svg.closest('#lesson-content')) return;
        if (svg.parentElement.classList.contains('schematic-scroll')) return;
        const shell = document.createElement('div');
        shell.className = 'schematic-scroll';
        const v = svg.viewBox && svg.viewBox.baseVal;
        if (v && v.width && !svg.hasAttribute('width') && !svg.closest('.bv-panel')) {
            shell.style.maxWidth = Math.max(340,Math.round((svg.dataset.figureStyle ? 1.6 : 1.35)*v.width))+'px';
        }
        svg.parentNode.insertBefore(shell, svg);
        shell.appendChild(svg);
    }

    // Work in rendered pixels. Keep short pin markings close to their symbols.
    // A caption may extend the view vertically. It never needs a wider column.
    function arrangeLabels(boxes, width, height, obstacles = []) {
        const placed = [], result = [];
        const gap = 1.35;
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        function intersects(a, b, g) {
            return a.x < b.x+b.w+g && a.x+a.w+g > b.x &&
                   a.y < b.y+b.h+g && a.y+a.h+g > b.y;
        }
        const order = boxes.map((_,i)=>i).sort((a,b) =>
            (boxes[a].rank||0)-(boxes[b].rank||0) || boxes[a].y-boxes[b].y);
        for (const i of order) {
            const box = boxes[i], {w,h} = box;
            const left = 2, right = width-w-2;
            const start = clamp(box.x,left,right);
            const keep = obstacles.filter(o=>!box.original || !intersects(box.original,o,-0.5));
            let best, cost = Infinity;
            function tryAt(x,y) {
                x = clamp(x,left,right);
                let score = (x-start)**2 + (y-box.y)**2;
                if (score >= cost) return;
                const rect = {x,y,w,h};
                if (placed.some(b=>intersects(rect,b,gap-0.01))) return;
                for (const o of keep) {
                    if (intersects(rect,o,0.4)) score += 72;
                }
                if (score < cost) { cost = score; best = rect; }
            }
            tryAt(start,box.y);
            if (cost) {
                const top = box.y;
                const xs = [start], ys = [top];
                for (const b of placed.concat(keep)) {
                    if (b.x+b.w < start-42 || b.x > start+w+42 || b.y+b.h < top-42 || b.y > top+h+42) continue;
                    const d = b.x+b.w+gap, u = b.x-w-gap;
                    if (Math.abs(d-start)<42) xs.push(d);
                    if (Math.abs(u-start)<42) xs.push(u);
                    ys.push(b.y-h-gap,b.y+b.h+gap);
                }
                // Try translations along a single axis before moving in two.
                for (const y of ys) tryAt(start,y);
                for (const x of xs) tryAt(x,top);
                if (cost > 36) for (const x of xs) for (const y of ys) tryAt(x,y);
                if (!best) tryAt(start,Math.max(height,...placed.map(b=>b.y+b.h))+gap);
            }
            placed.push(best);
            result[i] = best;
        }
        return result;
    }

    const measurements = new WeakMap();
    const watched = new WeakSet();
    const originals = new WeakMap();
    function restore(svg, last) {
        if (!last) return;
        if (svg.getAttribute('viewBox') === last.fitted) {
            svg.setAttribute('viewBox',last.authored);
            svg.style.aspectRatio = last.ratio;
        }
        for (const t of last.labels) {
            if (wrapped.has(t)) {
                const prev = wrapped.get(t);
                if (t.textContent===prev.value) t.replaceChildren(...prev.nodes);
                wrapped.delete(t);
            }
            const saved = originals.get(t);
            if (!saved) continue;
            if (t.getAttribute('transform') === saved.fitted) {
                if (saved.original === null) t.removeAttribute('transform');
                else t.setAttribute('transform',saved.original);
            }
            originals.delete(t);
        }
    }

    // Positions are local to each SVG. Transform a text node in its parent's
    // coordinate system, including when the author rotated or mirrored a part.
    function applyLabel(t, source, destination, factor, vertical = factor) {
        const original = t.getAttribute('transform');
        const parent = DOMMatrix.fromMatrix(t.parentNode.getScreenCTM());
        const anchor = new DOMMatrix().translate(destination.x,destination.y)
            .scale(factor,vertical).translate(-source.x,-source.y);
        const matrix = parent.inverse().multiply(anchor).multiply(t.getScreenCTM());
        const fitted = 'matrix('+[matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f].join(' ')+')';
        originals.set(t,{original,fitted});
        t.setAttribute('transform',fitted);
    }

    // Wrap only plain prose that cannot fit a complete row. Preserve the exact
    // string, including whitespace, for selection and assistive technology.
    const wrapped = new WeakMap();
    function wrapCaption(el, limit) {
        if (!el.hasAttribute('x') || (el.children.length &&
            !(el.children.length===1 && el.firstChild===el.firstElementChild &&
              el.firstChild.matches('tspan[font-weight]:not([x]):not([dy])')))) return;
        const value = el.textContent, words = value.match(/\S+\s*/g);
        if (!words || words.length<2) return;
        const rows = [];
        let line = '', start = 0;
        for (const word of words) {
            const length = el.getSubStringLength(start,(line+word).trimEnd().length);
            if (line && length>limit) {
                rows.push(line);
                start += line.length;
                line = '';
            }
            line += word;
        }
        rows.push(line);
        if (rows.length===1) return;
        const prefix = el.firstElementChild;
        wrapped.set(el,{value,nodes:[...el.childNodes]});
        el.replaceChildren(...rows.map((part,i)=>{
            const span = document.createElementNS(SVG_NS,'tspan');
            span.setAttribute('x',el.getAttribute('x'));
            span.setAttribute('dy',i ? '1.25em' : '0');
            if (i===0 && prefix && part.startsWith(prefix.textContent)) {
                span.append(prefix.cloneNode(true),part.substring(prefix.textContent.length));
            } else span.textContent = part;
            return span;
        }));
    }

    // Bring hand-authored SVGs onto the same palette as GridArt. Read the
    // source ink, retain the signal families and keep wiring geometry intact.
    // Inline figures remain on the migration list until the model replaces them.
    const figureInk = new Map(Object.entries({
        '3498db':'6ee7ff','2980b9':'6ee7ff','4fc3f7':'6ee7ff','00bcd4':'6ee7ff',
        '27ae60':'34d399','1e8449':'34d399','4caf50':'34d399','28a745':'34d399',
        'e74c3c':'fb7185','ff6b6b':'fb7185','c0392b':'fb7185','dc3545':'fb7185',
        'f39c12':'fbbf24','ff9800':'fbbf24','ffc107':'fbbf24','9b59b6':'bd9bff',
        '8e44ad':'bd9bff','b0b0b0':'c1d0df','808080':'aebed0','888888':'aebed0',
        '555555':'8299b3','444444':'8299b3','333333':'acbfd4'
    }));
    function legacyPaint(value, label) {
        const rgb = hexToRgb(normaliseColour(value));
        if (!rgb) return value;
        const key = toHex(rgb).slice(1).toLowerCase();
        if (figureInk.has(key)) return '#'+figureInk.get(key);
        if (label && contrastVsBg(rgb) < 6) return '#d5e1ed';
        return brighten('#'+key) || value;
    }
    function styleDiagram(svg) {
        if (!svg.classList.contains('circuit-diagram') || svg.querySelector('.cm-symbol') || svg.closest('.bv-panel')) return;
        svg.dataset.figureStyle='course';
        for (const el of svg.querySelectorAll('line,path,circle,polyline,polygon,ellipse,rect,text,tspan,g')) {
            const label = el.localName==='text' || el.localName==='tspan';
            const stroke = el.getAttribute('stroke');
            if (stroke && stroke!=='none') el.style.stroke=legacyPaint(stroke,false);
            const fill = el.getAttribute('fill');
            if (label) {
                const original = fill || normaliseColour(getComputedStyle(el).fill);
                if (!original || original==='none') continue;
                const ink=legacyPaint(original,true);
                // A light face (for example a small white instrument dial)
                // still needs the original dark text picked by normalizeContrast.
                const rgb=hexToRgb(ink);
                if (rgb && (el.closest('[data-panel]') || contrast(rgb,backdrop(svg,el))>=MIN_CONTRAST)) el.style.fill=ink;
                continue;
            }
            if (el.dataset.panel) {
                el.style.fill='#16233a';
            } else if (fill && fill!=='none') {
                if (['#1a1a2e','#0d1117','#121212'].includes(fill.toLowerCase())) el.style.fill='#101b2b';
                else if (figureInk.has(fill.slice(1).toLowerCase()) && (el.localName==='circle' || el.closest('marker') || el.localName==='polygon'))
                    el.style.fill=legacyPaint(fill,false);
            }
        }
    }

    function darkPanels(svg) {
        if (!svg.matches('svg.circuit-diagram') || svg.querySelector('.cm-symbol')) return;
        // Light note boxes scattered through the older inline figures can be
        // smaller than their own text. Use the same dark palette inside and out.
        for (const el of svg.querySelectorAll('rect,polygon')) {
            const fill = hexToRgb(el.getAttribute('fill'));
            if (!fill || relLum(fill)<0.64) continue;
            const r = el.getBBox();
            if (r.width<25 || r.height<13) continue;
            const max = Math.max(...fill);
            const shade = fill.map((v,j)=>Math.round([24,40,60][j]*(1+(v-max)/96)));
            el.style.fill='rgb('+shade.join(',')+')';
            el.dataset.panel='ink';
        }
    }

    function darkInk(svg) {
        if (!svg.querySelector('[data-panel]')) return;
        for (const t of svg.querySelectorAll('text')) {
            const ink = hexToRgb(normaliseColour(getComputedStyle(t).fill));
            if (ink && contrastVsBg(ink)<5.5) t.style.fill=NEUTRAL_INK;
        }
    }

    // A note is a rounded box followed by prose, with no connected wire.
    // Reflow it as a unit below the circuit if its enlarged lines no longer
    // fit. Never detach a block, pin, legend key or electrical symbol.
    function noteGroups(svg, labels, boxes, rect) {
        const notes = [];
        for (const panel of svg.querySelectorAll('rect[data-panel][rx]')) {
            if (panel.closest('defs,marker,clipPath') || panel.hasAttribute('transform')) continue;
            const p = rect(panel.getBoundingClientRect());
            const inside = (x,y)=>x>p.x-2 && x<p.x+p.w+2 && y>p.y-2 && y<p.y+p.h+2;
            const ids = [];
            for (let t=panel.nextElementSibling; t && t.localName==='text'; t=t.nextElementSibling) {
                const i = labels.indexOf(t);
                if (i<0) break;
                const b = boxes[i].original;
                if (!inside(b.x+b.w/2,b.y+b.h/2)) break;
                ids.push(i);
            }
            if (!ids.some(i=>labels[i].textContent.length>16) ||
                (ids.length===1 && labels[ids[0]].textContent.length<42)) continue;
            const connected = [...svg.querySelectorAll('line,path,polyline,circle')].some(el=>{
                const r = rect(el.getBoundingClientRect());
                return inside(r.x,r.y) || inside(r.x+r.w,r.y+r.h);
            });
            if (connected) continue;
            const rows = ids.map(i=>boxes[i]);
            if (rows.every(b=>b.w<=p.w-5) && rows.reduce((n,b)=>n+b.h+2,3)<=p.h) continue;
            notes.push({panel,p,ids});
        }
        return notes;
    }

    function layoutDrawing(svg, force) {
        if (!svg.isConnected || svg.closest('mjx-container') || svg.ownerSVGElement) return;
        const last = measurements.get(svg);
        const width = svg.getBoundingClientRect().width;
        if (width < 54 || (!force && last && Math.abs(width-last.width)<0.25)) return;
        restore(svg,last);
        const v = svg.viewBox && svg.viewBox.baseVal;
        if (!v || !v.width || !v.height) return;
        const frame = svg.getBoundingClientRect(), matrix = svg.getScreenCTM();
        if (!frame.height || !matrix || !matrix.a || !matrix.d) return;
        const rect = r=>({x:r.left-frame.left,y:r.top-frame.top,w:r.width,h:r.height});
        const labels = [], boxes = [];
        for (const el of svg.querySelectorAll('text')) {
            let b = rect(el.getBoundingClientRect());
            const m = el.getScreenCTM();
            if (!b.w || !b.h || !m) continue;
            const style = getComputedStyle(el);
            if (style.visibility === 'hidden') continue;
            const pixels = parseFloat(style.fontSize)*Math.hypot(m.c,m.d);
            if (!(pixels>0)) continue;
            const factor = Math.max(1,(svg.dataset.figureStyle ? 13 : 12)/pixels);
            if (b.w*factor > width-6 && !m.b && !m.c && !el.closest('.bv-panel')) {
                wrapCaption(el,(width-12)/(Math.abs(m.a)*factor));
                b = rect(el.getBoundingClientRect());
            }
            const w = b.w*factor, h = b.h*factor;
            const anchor = style.textAnchor;
            const at = anchor==='start'?0:anchor==='end'?1:0.5;
            const rank = /^[+−–\-±]$/.test(el.textContent.trim()) ? -2 : b.w<14 ? -1 : 0;
            labels.push(el);
            boxes.push({x:b.x+(b.w-w)*at,y:b.y+(b.h-h)/2,w,h,rank,original:b,factor});
        }
        const state = {width,labels,authored:svg.getAttribute('viewBox'),ratio:svg.style.aspectRatio};
        measurements.set(svg,state);
        if (!boxes.length) return;
        const crowded = boxes.some((a,i)=>boxes.slice(0,i).some(b=>
            Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>2 &&
            Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>2));
        if (!crowded && !boxes.some(b=>b.factor>1 || b.x<0 || b.x+b.w>width)) return;
        const walls = [];
        if (!svg.closest('.bv-panel')) {
            for (const el of svg.querySelectorAll('line,rect,circle,polyline,polygon,path')) {
                if (el.closest('defs,marker,clipPath')) continue;
                const r = rect(el.getBoundingClientRect());
                if (r.h<2 || r.w<2 || (r.w<26 && r.h<26)) walls.push(r);
            }
        }
        const notes = noteGroups(svg,labels,boxes,rect);
        const grouped = new Set(notes.flatMap(n=>n.ids));
        const free = boxes.map((_,i)=>i).filter(i=>!grouped.has(i));
        const placed = arrangeLabels(free.map(i=>boxes[i]),width,frame.height,walls);
        let top = 0, bottom = frame.height;
        for (const [index,z] of placed.entries()) {
            const i = free[index];
            const b = boxes[i], from = b.original;
            if (b.factor!==1 || z.x!==from.x || z.y!==from.y) {
                applyLabel(labels[i],{x:frame.left+from.x,y:frame.top+from.y},
                    {x:frame.left+z.x,y:frame.top+z.y},b.factor);
            }
            top = Math.min(top,z.y-2);
            bottom = Math.max(bottom,z.y+z.h+2);
        }
        for (const {panel,p,ids} of notes) {
            const first = bottom+6;
            bottom = first+6;
            for (const i of ids) {
                const {original:b,w,h,factor} = boxes[i];
                applyLabel(labels[i],{x:frame.left+b.x,y:frame.top+b.y},
                    {x:frame.left+(width-w)/2,y:frame.top+bottom},factor);
                bottom += h+3;
            }
            bottom += 3;
            applyLabel(panel,{x:frame.left+p.x,y:frame.top+p.y},
                {x:frame.left+3,y:frame.top+first},(width-6)/p.w,(bottom-first)/p.h);
            labels.push(panel);
            bottom += 4;
        }
        if (top<0 || bottom>frame.height) {
            svg.setAttribute('viewBox',[v.x,v.y+top/matrix.d,v.width,
                v.height+(bottom-frame.height-top)/matrix.d].join(' '));
            svg.style.aspectRatio = v.width+' / '+v.height;
        }
        state.fitted = svg.getAttribute('viewBox');
    }

    const resizer = typeof ResizeObserver === 'function' ? new ResizeObserver(records=>{
        for (const {target} of records) layoutDrawing(target,false);
    }) : null;

    function fit(svg, updated) {
        if (!svg.closest('#lesson-content') || svg.ownerSVGElement || svg.closest('mjx-container')) return;
        if (!watched.has(svg)) {
            watched.add(svg);
            if (!svg.classList.contains('ga')) {
                normalizeSvg(svg);
                darkPanels(svg);
                normalizeContrast(svg);
                darkInk(svg);
                styleDiagram(svg);
                fitContent(svg);
                containDrawing(svg);
            }
            if (resizer) resizer.observe(svg);
        }
        layoutDrawing(svg,updated);
    }

    let mounted;
    const redraw = typeof MutationObserver === 'function' ? new MutationObserver(records=>{
        const pending = new Set();
        for (const record of records) {
            if (record.target.localName==='text' && wrapped.has(record.target) &&
                record.target.textContent===wrapped.get(record.target).value) continue;
            if (record.target.ownerSVGElement) pending.add(record.target.ownerSVGElement);
            if (record.target.localName === 'svg') pending.add(record.target);
            for (const node of record.addedNodes) {
                if (node.nodeType !== 1 || !node.isConnected) continue;
                if (node.localName === 'svg') pending.add(node);
                else for (const svg of node.querySelectorAll('svg')) pending.add(svg);
            }
        }
        for (const svg of pending) if (svg.isConnected) fit(svg,true);
    }) : null;

    function run(root) {
        if (!root) return;
        if (redraw && root.id === 'lesson-content' && mounted !== root) {
            redraw.disconnect();
            mounted = root;
            redraw.observe(root,{subtree:true,childList:true,characterData:true});
        }
        for (const svg of root.querySelectorAll('svg')) fit(svg,false);
    }

    // A breakpoint can change the type scale without resizing a capped SVG.
    if (typeof window.addEventListener==='function') {
        let pending;
        window.addEventListener('resize',()=>{
            if (!mounted || pending) return;
            pending = requestAnimationFrame(()=>{
                pending = null;
                for (const svg of mounted.querySelectorAll('svg')) fit(svg,true);
            });
        });
    }

    window.SchematicNormalizer = { run, normalizeContrast, brighten, fitContent, arrangeLabels, legacyPaint };
})();
