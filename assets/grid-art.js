/* grid-art.js - a small drawing kit for the power-grid lessons (Module 27).

   Every function returns SVG markup, so a figure is a plain function of its
   numbers: it can be redrawn when a control moves, and tested without a browser
   (tools/test-grid-figures.js checks every figure drawn with it).

   What does NOT belong here: circuits. A one-line or schematic goes through
   ComponentModels.diagram(), whose symbols and nets have their own checks. The
   result is an SVG string too, so panels() and steps() below accept it.

   Sizes. A figure is drawn in its own units and scaled to the column, so a
   label that is 13 units high in a 320-unit panel is readable on a phone, and
   the same label in a 600-unit drawing is not. Use panels of about 300 units,
   which stack on a phone, and 15-unit text in the rare wide drawing. */
(function (root) {
    'use strict';

    const INK = {
        text: '#e6edf3', soft: '#9fb0c0', faint: '#3b4d66', wire: '#6ee7ff',
        hot: '#fb7185', warn: '#fbbf24', ok: '#34d399', violet: '#a78bfa',
        steel: '#8aa0b8', fill: '#16233a', earth: '#1c2a3d', water: '#123a5a', bg: '#0b0f16'
    };
    const n = v => { const r = Math.round(v * 100) / 100; return Object.is(r, -0) ? 0 : r; };
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const join = parts => parts.flat(Infinity).filter(Boolean).join('');
    /* o.mark names an element so that a test can find it and measure it. */
    const mark = o => o.mark ? ` data-mark="${esc(o.mark)}"` : '';
    const stroke = (o, color, width) => ` stroke="${o.color || color}" stroke-width="${o.width || width}"` +
        (o.dash ? ` stroke-dasharray="${o.dash}"` : '') + (o.opacity ? ` opacity="${o.opacity}"` : '');

    // ---------- Basic marks ----------
    /* Text carries a dark outline so a line passing behind it does not make it
       unreadable. Inside a filled box pass plain: true. */
    function text(x, y, s, o = {}) {
        const size = o.size || 13;
        return [].concat(s).map((line, i) =>
            `<text x="${n(x)}" y="${n(y + i * size * 1.25)}" font-size="${size}" text-anchor="${o.anchor || 'middle'}" fill="${o.color || INK.text}"` +
            (o.bold ? ' font-weight="600"' : '') + mark(o) +
            // In a style, because schematic-normalize.js brightens dark stroke attributes.
            (o.plain ? '' : ` style="paint-order:stroke;stroke:${INK.bg};stroke-width:3px;stroke-linejoin:round"`) +
            `>${esc(line)}</text>`).join('');
    }
    /* A solid arrowhead with its tip at (x, y), pointing along (dx, dy). */
    function head(x, y, dx, dy, color, size = 8) {
        const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, bx = x - ux * size, by = y - uy * size, w = size * 0.42;
        return `<polygon points="${n(x)},${n(y)} ${n(bx - uy * w)},${n(by + ux * w)} ${n(bx + uy * w)},${n(by - ux * w)}" fill="${color}"/>`;
    }
    /* arrow: 'end', 'start' or 'both'. */
    function line(x1, y1, x2, y2, o = {}) {
        const c = o.color || INK.soft;
        return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"${stroke(o, INK.soft, 1.6)} stroke-linecap="round"${mark(o)}/>` +
            (o.arrow === 'end' || o.arrow === 'both' ? head(x2, y2, x2 - x1, y2 - y1, c) : '') +
            (o.arrow === 'start' || o.arrow === 'both' ? head(x1, y1, x1 - x2, y1 - y2, c) : '');
    }
    const path = (d, o = {}) => `<path d="${d}" fill="${o.fill || 'none'}"${stroke(o, INK.soft, 1.8)} stroke-linecap="round" stroke-linejoin="round"${mark(o)}/>`;
    const poly = (pts, o = {}) => path('M ' + pts.map(p => `${n(p[0])} ${n(p[1])}`).join(' L ') + (o.close ? ' Z' : ''), o);
    const rect = (x, y, w, h, o = {}) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${o.r === undefined ? 3 : o.r}" fill="${o.fill || 'none'}"${stroke(o, 'none', 1.6)}${mark(o)}/>`;
    const circle = (x, y, r, o = {}) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${o.fill || 'none'}"${stroke(o, 'none', 1.6)}${mark(o)}/>`;

    /* A dimension: arrows at both ends and a label beside the middle.
       side: 'left' | 'right' for an upright one, 'over' | 'under' for a flat one. */
    function dim(x1, y1, x2, y2, label, o = {}) {
        const size = o.size || 13, rows = [].concat(label), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const side = o.side || (Math.abs(x2 - x1) < Math.abs(y2 - y1) ? 'right' : 'over');
        const top = my - (rows.length - 1) * size * 0.625 + size * 0.35;
        const at = { right: [mx + 8, top, 'start'], left: [mx - 8, top, 'end'], over: [mx, my - 7 - (rows.length - 1) * size * 1.25, 'middle'], under: [mx, my + size + 5, 'middle'] }[side];
        return line(x1, y1, x2, y2, { color: o.color || INK.warn, width: 1.4, dash: o.dash, arrow: 'both', mark: o.mark }) +
            text(at[0], at[1], rows, { size, anchor: at[2], color: o.color || INK.warn, bold: o.bold });
    }
    /* A labelled block. Circuit parts have symbols of their own; this is for
       things that do not: a step, a company, a control room. */
    function box(x, y, w, h, label, o = {}) {
        const size = o.size || 13, rows = [].concat(label);
        return rect(x, y, w, h, { fill: o.fill || INK.fill, color: o.color || INK.steel, r: 6, width: o.width, dash: o.dash, mark: o.mark }) +
            text(x + w / 2, y + h / 2 - (rows.length - 1) * size * 0.625 + size * 0.35, rows, { size, plain: true, color: o.ink, bold: o.bold });
    }

    // ---------- Scenery ----------
    const ground = (x1, x2, y, depth = 12) => rect(x1, y, x2 - x1, depth, { fill: INK.earth, r: 0 }) + line(x1, y, x2, y, { color: INK.soft, width: 1.6, mark: 'ground' });
    const water = (x1, x2, y, depth = 18) => rect(x1, y, x2 - x1, depth, { fill: INK.water, r: 0 }) + line(x1, y, x2, y, { color: '#4aa8e0', width: 1.6, mark: 'ground' });
    /* A hanging conductor. The parabola S = wL^2/8T is exactly a quadratic curve
       whose control point lies 2S below the middle of the chord. */
    const hang = (x1, y1, x2, y2, sag, o = {}) => path(`M ${n(x1)} ${n(y1)} Q ${n((x1 + x2) / 2)} ${n((y1 + y2) / 2 + 2 * sag)} ${n(x2)} ${n(y2)}`, Object.assign({ color: INK.wire, width: 2.2 }, o));
    /* A string of insulator discs hanging from (x, y). */
    function insulator(x, y, length, discs = 5, o = {}) {
        const gap = length / (discs + 1), w = o.size || 5;
        let s = line(x, y, x, y + length, { color: INK.steel, width: 1.4 });
        for (let i = 1; i <= discs; i++) s += line(x - w, y + i * gap, x + w, y + i * gap, { color: o.color || '#c9d7e6', width: 2.6 });
        return `<g data-art="insulator">${s}</g>`;
    }

    /* The same string pulled level by the wire, as at the end of a line section:
       from (x, y) to the right, or to the left with dir = -1. */
    const strain = (x, y, length, dir = 1, discs = 3, o = {}) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${-90 * dir})">${insulator(0, 0, length, discs, o)}</g>`;

    /* Pictures of things, each drawn 100 units tall on its own ground line and
       scaled to the height asked for, so a 14 ft truck really is 14 ft tall on
       the drawing's scale. x is the middle, y the ground. */
    const art = (name, x, y, h, body) => `<g data-art="${name}" data-height="${n(h)}" transform="translate(${n(x)} ${n(y)}) scale(${n(h) / 100})">${body}</g>`;
    const fine = { vector: ' vector-effect="non-scaling-stroke"' };
    const shape = (d, fill, color = INK.steel, width = 1.4) => `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${fine.vector}/>`;
    const disc = (x, y, r, fill, color = INK.steel) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${color}" stroke-width="1.4"${fine.vector}/>`;
    const truck = (x, y, h) => art('truck', x, y, h,
        shape('M -96 -100 H 34 V -18 H -96 Z', '#24364f') +
        shape('M 40 -78 H 68 L 88 -50 L 97 -45 V -18 H 40 Z', '#31486a') +
        shape('M 52 -70 H 66 L 80 -50 H 52 Z', '#0b1a2c') +
        shape('M -96 -18 H 97', 'none') +
        [-70, -42, 66].map(c => disc(c, -13, 13, '#0b0f16') + disc(c, -13, 5, INK.steel)).join(''));
    const person = (x, y, h, color = '#c9d7e6') => art('person', x, y, h,
        disc(0, -91, 9, color, color) +
        shape('M -11 -78 H 11 L 14 -40 H 8 L 8 0 H 1 L 0 -36 L -1 0 H -8 L -8 -40 H -14 Z', color, color));
    const loco = (x, y, h) => art('locomotive', x, y, h,
        shape('M -36 -14 V -84 Q -34 -100 0 -100 Q 34 -100 36 -84 V -14 Z', '#31486a') +
        shape('M -26 -80 H -4 V -60 H -26 Z', '#0b1a2c') + shape('M 4 -80 H 26 V -60 H 4 Z', '#0b1a2c') +
        disc(0, -90, 4, INK.warn, INK.warn) + shape('M -36 -38 H 36', 'none', INK.warn, 2) +
        shape('M -38 -14 H 38 L 30 -5 H -30 Z', '#24364f') + shape('M -26 -5 V 0 M 26 -5 V 0', 'none', INK.steel, 4));
    const boat = (x, y, h) => art('boat', x, y, h,
        shape('M -90 -26 H 92 L 70 0 H -78 Z', '#31486a') + shape('M -30 -26 V -62 H 22 L 40 -26 Z', '#24364f') +
        shape('M -22 -56 H 17 L 26 -36 H -22 Z', '#0b1a2c') + shape('M -8 -62 V -100', 'none', INK.steel, 2));
    const sailboat = (x, y, h) => art('sailboat', x, y, h,
        shape('M 0 -100 V -12', 'none', '#c9d7e6', 2) + shape('M 3 -97 Q 34 -50 33 -18 H 3 Z', '#c9d7e6') +
        shape('M -3 -90 Q -14 -45 -24 -18 H -3 Z', '#9fb0c0') + shape('M -34 -12 H 38 L 26 0 H -24 Z', '#31486a'));
    /* A support seen from beside the line: a narrow tapered lattice mast.
       hang: the wire attaches at height h, at the foot of an insulator string of
       this length, and the steel reaches that much higher. A bare top is only
       for a mast that carries nothing or a shield wire. */
    function mast(x, y, h, o = {}) {
        if (o.hang) return mast(x, y, h + o.hang, Object.assign({}, o, { hang: 0 })) +
            insulator(x, y - h - o.hang, o.hang - 1, o.discs || 3, { size: o.size || 4 }) + circle(x, y - h, 2.6, { fill: INK.wire, mark: 'clamp' });
        const w = o.base || 18, t = o.top || 7, bays = o.bays || Math.max(3, Math.round(h / 26)), half = k => (w + (t - w) * k) / 2;
        let s = poly([[x - w / 2, y], [x - t / 2, y - h], [x + t / 2, y - h], [x + w / 2, y]], { color: INK.steel, width: 1.6 });
        for (let i = 0; i < bays; i++) {
            const a = i / bays, b = (i + 1) / bays;
            s += line(x - half(a), y - h * a, x + half(b), y - h * b, { color: INK.steel, width: 1 }) + line(x + half(a), y - h * a, x - half(b), y - h * b, { color: INK.steel, width: 1 });
        }
        return `<g data-art="mast">${s}</g>`;
    }
    /* Two supports seen along the line, where the conductors are clear of the
       steel. hframe: one circuit, three phases level, the middle one between the
       poles. double: two circuits, one each side of a lattice body, the phases
       one above another. phases(kind, x, y, h) says where the conductors hang
       and shields(...) where the two shield wires sit. */
    const SHAPE = {
        hframe: { top: 0.86, drop: 0.1, arms: [[0.86, 0.4]] },
        double: { drop: 0.09, arms: [[0.86, 0.2], [0.70, 0.27], [0.54, 0.2]] }
    };
    const arms = (kind, h) => SHAPE[kind].arms.map(a => [a[0] * h, a[1] * h]);
    const phases = (kind, x, y, h) => arms(kind, h).flatMap(([up, out]) => (kind === 'hframe' ? [-1, 0, 1] : [-1, 1]).map(i => [x + i * out, y - up + SHAPE[kind].drop * h]));
    const shields = (kind, x, y, h) => kind === 'hframe' ? [[x - 0.2 * h, y - h], [x + 0.2 * h, y - h]] : [[x - 0.14 * h, y - h], [x + 0.14 * h, y - h]];
    function tower(kind, x, y, h) {
        const steel = (pts, width = 1.6) => poly(pts, { color: INK.steel, width });
        let s = '';
        if (kind === 'hframe') {
            const p = 0.2 * h, a = 0.4 * h + 4, up = SHAPE.hframe.top * h;
            s = steel([[x - p, y], [x - p, y - h]], 4) + steel([[x + p, y], [x + p, y - h]], 4) + steel([[x - a, y - up], [x + a, y - up]], 4) +
                steel([[x - p, y - 0.36 * h], [x + p, y - 0.72 * h]], 1.2) + steel([[x + p, y - 0.36 * h], [x - p, y - 0.72 * h]], 1.2);
        } else {
            const half = k => (0.13 - 0.09 * k) * h, body = 0.9;
            s = steel([[x - half(0), y], [x - half(1), y - body * h], [x + half(1), y - body * h], [x + half(0), y]]);
            for (let i = 0; i < 7; i++) {
                const a = i / 7, b = (i + 1) / 7, at = k => y - k * body * h;
                s += steel([[x - half(a), at(a)], [x + half(b), at(b)]], 1) + steel([[x + half(a), at(a)], [x - half(b), at(b)]], 1);
            }
            arms(kind, h).forEach(([up, out]) => [-1, 1].forEach(i => { const w = half(up / h / body); s += steel([[x + i * w, y - up - 0.05 * h], [x + i * out, y - up], [x + i * w, y - up]], 1.4); }));
            [-1, 1].forEach(i => { s += steel([[x + i * half(1), y - body * h], [x + i * 0.14 * h, y - h], [x, y - body * h]], 1.4); });
        }
        return `<g data-art="tower">${s}</g>` + phases(kind, x, y, h).map(p => insulator(p[0], p[1] - SHAPE[kind].drop * h, SHAPE[kind].drop * h, 4, { size: h * 0.018 + 2 })).join('');
    }
    /* Earth symbol: the IEC three-bar ground, for pictures of equipment. */
    const earth = (x, y, o = {}) => `<g data-art="earth">${[10, 6.5, 3].map((w, i) => line(x - w, y + i * 4, x + w, y + i * 4, { color: o.color || INK.ok, width: 1.8 })).join('')}</g>`;

    /* The wide flat USB plug from above, with the top of its shell left out and the opening at the bottom.
       Places and lengths in millimeters come from the drawing on p. 99 of the USB 2.0 specification. */
    function flatPlug() {
        const mm = 15, middle = 160, base = 72, shell = 6 * mm, mouth = base + 8.65 * mm;
        const contacts = [['ground', -3.5, 7.41], ['D+', -1, 6.41], ['D−', 1, 6.41], ['5 V', 3.5, 7.41]];
        return svg(320, 232, 'The wide flat USB plug from above. From left to right its contacts are ground, D+, D− and 5 V. The two outer ones reach closer to the opening.',
            rect(middle - 104, 6, 208, 26, { fill: INK.fill, color: INK.steel, width: 1.4 }), text(middle, 24, 'grip and cable', { size: 12.5, color: INK.soft }),
            rect(middle - shell, 32, 2 * shell, base - 32, { fill: '#24364f', color: 'none', r: 0 }), rect(middle - shell, base, 2 * shell, mouth - base - 4, { fill: INK.fill, color: 'none', r: 0, mark: 'shell' }),
            [-shell, shell].map(x => line(middle + x, 32, middle + x, mouth, { color: INK.steel, width: 3 })),
            contacts.map(([name, x, length]) => rect(middle + (x - 0.5) * mm, base, mm, length * mm, { fill: '#c9d7e6', color: INK.steel, width: 1, r: 0, mark: 'contact' }) + text(middle + x * mm, mouth + 19, name, { size: 12.5, plain: true, bold: true, mark: 'contact-name' })));
    }

    // ---------- Frames ----------
    /* A complete figure. title is read out by screen readers, so say what the
       picture shows, not what it is called. max is its widest size on screen. */
    function svg(w, h, title, ...parts) {
        return `<svg viewBox="0 0 ${n(w)} ${n(h)}" class="ga" role="img" aria-label="${esc(title)}" style="max-width:${n(w * 1.35)}px">${join(parts)}</svg>`;
    }
    const hostOf = host => typeof host === 'string' ? document.getElementById(host) : host;
    /* Small pictures side by side, each with a short caption. They stack on a
       phone. list: [{ svg, title, text }]; text may hold simple HTML.
       o.min is the narrowest a picture may get, o.cols the most in one row. */
    function panels(host, list, o = {}) {
        const el = hostOf(host);
        if (!el) return;
        const cols = o.cols || (list.length <= 3 ? list.length : list.length === 4 ? 2 : 3);   // no short last row
        el.innerHTML = `<div class="ga-panels" style="--ga-min:${o.min || 250}px;--ga-cols:${cols}">` + list.map(p =>
            `<figure class="ga-panel">${p.svg}<figcaption>${p.title ? `<strong>${p.title}</strong>` : ''}${p.text || ''}</figcaption></figure>`).join('') + '</div>';
    }
    const make = (tag, cls, txt) => { const e = document.createElement(tag); e.className = cls; if (txt) e.textContent = txt; return e; };
    /* Room in say for the longest of these texts at the present width, so that a longer text does not push the buttons down. */
    function roomFor(frame, say, texts) {
        if (typeof ResizeObserver === 'undefined') return;
        let width = 0;
        function settle() {
            if (!say.clientWidth) return;
            const probe = say.cloneNode(false);
            probe.removeAttribute('aria-live');
            probe.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${say.clientWidth}px`;
            frame.appendChild(probe);
            const tallest = Math.max(...texts().map(t => { probe.innerHTML = t; return probe.offsetHeight; }));
            probe.remove();
            say.style.minHeight = tallest + 'px';
        }
        new ResizeObserver(() => { if (say.clientWidth !== width) { width = say.clientWidth; settle(); } }).observe(frame);
        root.document.fonts?.ready.then(settle);
    }
    /* One picture that advances a step at a time.
       list: [{ title, text, svg }]. Returns a function that shows step i.
       beside: on a phone held sideways, the picture stands beside the text. For pictures up to 360 units wide.
       least: the least height of the picture there, in pixels, so that its letters stay readable. */
    function steps(host, list, o = {}) {
        const el = hostOf(host);
        if (!el) return () => {};
        const frame = make('div', o.beside ? 'ga-steps lab-beside' : 'ga-steps'), pic = make('div', 'ga-step-picture'), bar = make('div', 'ga-step-bar'), say = make('div', 'ga-step-text');
        const back = make('button', 'ga-step-button', 'Back'), next = make('button', 'ga-step-button ga-step-next', 'Next'), where = make('span', 'ga-step-count');
        if (o.least) frame.setAttribute('style', `--least:${o.least}px`);
        back.type = next.type = 'button';
        bar.setAttribute('data-clear-navigation', '');   // the round next-lesson button makes room for this row
        say.setAttribute('aria-live', 'polite');
        let at = 0;
        const caption = s => `<strong>${s.title}</strong> ${s.text || ''}`;
        function show(i) {
            at = Math.max(0, Math.min(list.length - 1, i));
            const s = list[at];
            pic.innerHTML = s.svg;
            say.innerHTML = caption(s);
            where.textContent = `${o.word || 'Step'} ${at + 1} of ${list.length}`;
            back.disabled = at === 0;
            next.disabled = at === list.length - 1;
            if (o.onshow) o.onshow(at);
        }
        back.addEventListener('click', () => show(at - 1));
        next.addEventListener('click', () => show(at + 1));
        [back, where, next].forEach(e => bar.appendChild(e));
        [pic, say, bar].forEach(e => frame.appendChild(e));
        el.innerHTML = '';
        el.appendChild(frame);
        show(0);
        roomFor(frame, say, () => list.map(caption));
        return show;
    }

    // ---------- A picture with numbered parts ----------
    /* The markers, and the route as far as the reader has walked. picked is the number of the chosen part, 0 for none. */
    function partMarks(spec, { picked = 0, steps = 0 } = {}) {
        const walk = (spec.path || []).slice(0, steps), place = k => spec.parts[k - 1].at;
        const toward = (p, q, d) => { const k = d / Math.hypot(q[0] - p[0], q[1] - p[1]); return p.map((v, i) => v + (q[i] - v) * k); };
        // A leg begins and ends beside a marker, so that no line runs through a number.
        const legs = walk.slice(1).map((to, i) => {
            const run = [place(walk[i]), ...((spec.via || {})[to] || []), place(to)], end = run[run.length - 1], before = run[run.length - 2], tip = toward(end, before, 16), way = [end[0] - before[0], end[1] - before[1]];
            const line = [toward(run[0], run[1], 13), ...run.slice(1, -1), toward(end, before, 21)];
            return poly(line, { color: INK.bg, width: 7, mark: 'route' }) + head(...toward(end, before, 14), ...way, INK.bg, 16) + poly(line, { color: INK.warn, width: 3 }) + head(...tip, ...way, INK.warn, 11);
        });
        return legs.join('') + spec.parts.map(({ at: [x, y] }, i) => {
            const on = i + 1 === picked;
            return `<g data-marker="${i + 1}">` + circle(x, y, 18, { fill: 'transparent' }) + '<g class="ga-part-dot">' +
                circle(x, y, 11, on ? { fill: INK.bg, color: INK.warn, width: 3 } : { fill: '#fff', color: INK.bg, width: 1.6 }) +
                text(x, y + 5.4, i + 1, { size: 15, bold: true, plain: true, color: on ? '#fff' : INK.bg }) + '</g></g>';
        }).join('');
    }
    const partsSvg = (spec, state) => svg(480, 320, spec.alt, `<image href="${esc(spec.image)}" width="480" height="320"/>`, `<g data-mark="parts">${partMarks(spec, state)}</g>`);

    /* A photo or an AI picture of equipment with numbered markers, the list of its parts, an explanation of the chosen part, a walk and a quiz.
       spec: { image, alt, credit, parts: [{ name, at: [x, y], does, spot, fails }], path, via, quiz }, plain values only.
       A part's number is its place in the list, and the picture is 480 by 320 units. path: part numbers in the order
       of the current. via: { 4: [[x, y]] }, bends on the way to part 4. credit: { kind: 'ai' } or { kind: 'photo', id },
       which tools/test-part-pictures.js compares with the record of the picture. The lesson writes the credit under it. */
    function parts(host, spec) {
        const el = hostOf(host);
        if (!el) return;
        const list = spec.parts, walk = spec.path || [], capital = s => s[0].toUpperCase() + s.slice(1);
        const frame = make('div', 'ga-parts'), pic = make('div', 'ga-part-picture'), say = make('div', 'ga-part-about'), bar = make('div', 'ga-step-bar ga-part-bar'), names = make('ol', 'ga-part-list');
        const back = make('button', 'ga-step-button', 'Back'), where = make('span', 'ga-step-count'), next = make('button', 'ga-step-button ga-step-next', 'Next'), ask = make('button', 'ga-step-button ga-part-quiz');
        const hint = make('p', 'ga-part-hint', 'Choose a number in the picture or a name in the list.');
        const title = words => `<p class="ga-part-title">${esc(words)}</p>`;
        const about = p => title(capital(p.name)) + '<dl>' + [['Purpose', p.does], ['What to look for', p.spot], ['What can go wrong', p.fails]].map(([what, words]) => `<dt>${what}</dt><dd>${esc(words)}</dd>`).join('') + '</dl>';
        // The quiz asks for each part once, in a fixed order that does not follow the numbers.
        const order = list.map((_, i) => i + 1).sort((a, b) => a * 5 % 13 - b * 5 % 13);
        let picked = 0, step = 0, quiz = null;

        pic.innerHTML = partsSvg(spec);
        const marks = pic.querySelector('[data-mark="parts"]');   // the photo stays, only the marks are drawn again on it
        const rows = list.map((p, i) => {
            const item = make('li', ''), row = make('button', 'ga-part-row');
            row.appendChild(make('span', 'ga-part-number', String(i + 1)));
            row.appendChild(make('span', 'ga-part-name', capital(p.name)));
            row.addEventListener('click', () => choose(i + 1));
            item.appendChild(row);
            names.appendChild(item);
            return row;
        });
        function show(words) {
            marks.innerHTML = partMarks(spec, { picked, steps: step });
            say.innerHTML = words;
            frame.className = quiz ? 'ga-parts is-quiz' : 'ga-parts';
            rows.forEach((row, i) => row.setAttribute('aria-current', String(i + 1 === picked)));
            where.textContent = quiz ? `Question ${quiz.at + 1} of ${list.length}` : (spec.walk || 'Follow the current') + '\n' + (step ? `Step ${step} of ${walk.length}` : `${walk.length} steps`);
            back.hidden = !!quiz || !walk.length;
            where.hidden = next.hidden = !quiz && !walk.length;
            back.disabled = step < 2;
            next.disabled = quiz ? !quiz.right : step === walk.length;
            next.textContent = quiz || step ? 'Next' : 'Start';      // for a part outside the walk, the button begins it
            ask.textContent = quiz ? 'End the quiz' : 'Quiz me';
            hint.textContent = quiz ? 'Choose a number in the picture or in the list.' : 'Choose a number in the picture or a name in the list.';
        }
        function go(i) { step = i; picked = walk[i - 1]; show(about(list[picked - 1])); }
        function question(answer) { show(title(`Find the ${list[order[quiz.at] - 1].name}.`) + (answer ? `<p>${esc(answer)}</p>` : '')); }
        function choose(i) {
            const p = list[i - 1];
            if (!quiz) { step = i === walk[0] ? 1 : 0; picked = i; show(about(p)); return; }   // the first part of the walk is its first step
            if (quiz.right) return;
            picked = i;
            if (i === order[quiz.at]) { quiz.right = true; quiz.first += !quiz.missed; question(`Right. ${p.does}`); }
            else { quiz.missed = true; question(`You chose the ${p.name}. ${p.spot}`); }
        }
        function ahead() {
            if (!quiz) { go(step + 1); return; }
            picked = 0;
            if (quiz.at + 1 < list.length) { quiz = { at: quiz.at + 1, first: quiz.first }; question(); return; }
            const score = `You found ${quiz.first} of ${list.length} on the first try.`;
            quiz = null;
            show(title(score));
        }
        const start = () => choose(walk[0] || 1);
        back.addEventListener('click', () => go(step - 1));
        next.addEventListener('click', ahead);
        ask.addEventListener('click', () => { quiz = quiz ? null : { at: 0, first: 0 }; step = picked = 0; if (quiz) question(); else start(); });
        pic.addEventListener('click', e => { const m = e.target.closest('[data-marker]'); if (m) choose(Number(m.getAttribute('data-marker'))); });

        [back, next, ask, ...rows].forEach(b => { b.type = 'button'; });
        [bar, names].forEach(e => e.setAttribute('data-clear-navigation', ''));   // the round next-lesson button makes room for them
        say.setAttribute('aria-live', 'polite');
        [back, where, next, ...(spec.quiz ? [ask] : [])].forEach(e => bar.appendChild(e));
        [pic, say, ...(walk.length || spec.quiz ? [bar] : []), hint, names].forEach(e => frame.appendChild(e));
        el.innerHTML = '';
        el.appendChild(frame);
        start();
        roomFor(frame, say, () => list.map(about));
    }

    /**
     * A chart is drawn at a fixed width and shrunk to fit the screen, and its
     * text shrinks with it: 10 px becomes 5 on a phone. Multiply chart font
     * sizes by this. It is 1 at full width and never more than 2.
     */
    function textScale(canvas) {
        return Math.max(1, Math.min(2, canvas.width / (canvas.clientWidth || canvas.width)));
    }

    /** Draw a chart again when its width on the screen changes, for textScale. */
    function redraw(canvas, draw) {
        if (!canvas || typeof ResizeObserver === 'undefined') return;
        let scale = textScale(canvas);
        const observer = new ResizeObserver(() => {
            if (canvas.isConnected === false) {
                observer.disconnect();
                return;
            }
            const now = textScale(canvas);
            if (Math.abs(now - scale) < 0.02) return;
            scale = now;
            draw();
        });
        observer.observe(canvas);
    }

    // One input, one output. Keep the axes fixed while the reader moves the marker.
    function prediction(id, axis, unit, decimals, lo, hi, evaluate) {
        const input = document.getElementById(id + '-x');
        const output = document.getElementById(id + '-answer');
        const host = document.getElementById(id + '-graph');
        host.setAttribute('data-clear-navigation', '');   // the round next-lesson button would cover the end of the axis
        const samples = Array.from({ length: 121 }, (_, i) => evaluate(lo + (hi - lo) * i / 120));
        const bottom = Math.min(0, ...samples), top = Math.max(0, ...samples);
        const X = x => 64 + 214 * (x - lo) / (hi - lo);
        const Y = y => 150 - 108 * (y - bottom) / (top - bottom);
        const number = value => String(Number((Math.abs(value) >= 1000 ? Math.round(value) : Number((value * (1 + 1e-12)).toPrecision(4))).toFixed(decimals))).replace('-', '−');
        const curve = poly(samples.map((y, i) => [64 + 214 * i / 120, Y(y)]), { color: INK.wire, width: 2.5 });
        const ticks = [...new Set([top, 0, bottom])].map(y => {
            // If zero nearly coincides with a limit, keep the line but omit its label.
            const nearLimit = y === 0 && [top, bottom].some(v => v && Math.abs(Y(v) - Y(0)) < 18);
            return line(64, Y(y), 278, Y(y), { color: y ? INK.faint : INK.soft, width: 1 }) +
                (nearLimit ? '' : text(54, Y(y) + 4, y ? String(+y.toFixed(2)).replace('-', '−') : '0', { anchor: 'end' }));
        });
        function show() {
            const x = +input.value, y = evaluate(x);
            const answer = number(y) + (/^[%°]$/.test(unit) ? '' : ' ') + unit;
            document.getElementById(id + '-x-val').textContent = String(x);
            output.textContent = answer;
            host.innerHTML = svg(304, 202, axis + ' at ' + x + ' gives ' + answer,
                ticks, line(64, 42, 64, 150, { color: INK.soft, width: 1 }), text(54, 22, unit, { anchor: 'end', mark: 'unit' }),
                text(64, 170, String(lo)), text(278, 170, String(hi)), text(171, 192, axis),
                text(152, 20, x + ' → ' + answer, { color: INK.warn, bold: true, size: 15 }),
                line(X(x), Y(y), X(x), 150, { color: INK.warn, dash: '3 4' }), curve,
                circle(X(x), Y(y), 5, { color: INK.bg, fill: INK.warn, mark: 'answer' }));
        }
        input.addEventListener('input', show);
        show();
    }

    // Two time tracks share an x axis. Each series is [time fraction, physical value].
    // Repeated x values preserve vertical switching edges with no interpolation.
    // Grow in discrete steps from the original physical range. For ripple
    // on a DC bias keep a local scale, for unipolar pulses preserve zero.
    function scopeRange(original,current) {
        const low=Math.min(...original), high=Math.max(...original);
        const min=Math.min(...current), max=Math.max(...current);
        const center=(high+low)/2;
        const span=high-low;
        let size=span>1e-10?span:Math.max(Math.abs(center)*0.1,0.1);
        if(low===0 && min>=0){
            while(max>size*(1+1e-10))size*=2;
            return [0,size];
        }
        if(high===0 && max<=0){
            while(-min>size*(1+1e-10))size*=2;
            return [-size,0];
        }
        while(Math.max(max-center,center-min)>size*(0.5+1e-10))size*=2;
        return [center-size/2,center+size/2];
    }

    // A fixed scale lets the eye compare two settings. If a trace needs more room, the scale widens
    // just enough to hold it. A larger signal is then never drawn smaller than before.
    function widen([lo,hi],values) {
        const slack=1e-9*(hi-lo);
        let min=Math.min(...values), max=Math.max(...values);
        if(lo===-hi){max=Math.max(max,-min);min=-max;}
        return [min<lo-slack?min:lo,max>hi+slack?max:hi];
    }
    // Auto fit: the smallest scale that holds the starting trace and the current one.
    function closeUp([lo,hi],values) {
        let min=Math.min(...values), max=Math.max(...values);
        if(lo===-hi){max=Math.max(max,-min);min=-max;}
        const least=1e-6*(hi-lo);
        return max-min>least?[min,max]:[min-(hi-lo)/20,max+(hi-lo)/20];
    }
    // Charts that the reader has switched to Auto fit. A lesson draws its charts again at every slider move.
    // The sliders go back to their start when a lesson opens, and so do the scales.
    const fitted=new Set();
    root.addEventListener?.('hashchange',()=>fitted.clear(),true);
    const FIT=['Auto fit','Use fixed scale'];
    const FIT_TIP=['Adjust vertical limits to see small signals','Restore the full vertical range'];

    /* Two traces over one time axis. Give each track the scale that holds a whole slider sweep as range.
       fit: the starting trace is small on that scale, so offer Auto fit. same: both tracks share one scale. */
    function scope(title, duration, tracks, {fit=false,same=false}={}) {
        if(!fit) return drawScope(title,duration,tracks,false,same);
        const key=esc([root.location?.hash,...tracks.map(t=>t.label)].join(' ')), near=fitted.has(key);
        return `<div class="ga-scope${near?' is-near':''}" data-scope="${key}" data-clear-navigation>`+
            `<div class="ga-scope-fixed">${drawScope(title,duration,tracks,false,same)}</div>`+
            `<div class="ga-scope-near">${drawScope(title,duration,tracks,true,same)}</div>`+
            `<button type="button" class="plot-range" title="${FIT_TIP[+near]}" aria-label="${FIT[+near]}, ${esc(title)}">${FIT[+near]}</button></div>`;
    }
    root.document?.addEventListener?.('click',event=>{
        const button=event.target.closest?.('.ga-scope .plot-range');
        if(!button) return;
        const box=button.closest('.ga-scope'), key=esc(box.dataset.scope), near=!fitted.has(key);
        if(near) fitted.add(key); else fitted.delete(key);
        box.classList.toggle('is-near',near);
        button.textContent=FIT[+near];
        button.title=FIT_TIP[+near];
        button.setAttribute('aria-label',button.getAttribute('aria-label').replace(FIT[+!near],FIT[+near]));
    });

    function drawScope(title, duration, tracks, near, same) {
        if(tracks.length!==2) throw Error('A scope needs two tracks');
        const layers=[];
        const samplesOf=t=>[...t.points,...(t.reference||[])].map(p=>p[1]);
        const fixed=tracks.map(t=>t.range&&widen(t.range,same?tracks.flatMap(samplesOf):samplesOf(t)));
        const scales=near?tracks.map(t=>t.range&&closeUp(t.range,same?tracks.flatMap(samplesOf):samplesOf(t))):fixed;
        let changed=false, scaled='';   // said in the name of the drawing too
        for(const [i,series] of tracks.entries()){
            const {points,label,unit,reference,range}=series;
            const height=70+(series.extraHeight||0);
            const color=i?INK.wire:INK.warn, top=36+i*124;
            const values=points.map(p=>p[1]);
            for(const samples of reference?[points,reference]:[points]){
                if(samples.length<2 || samples.some(([t,v])=>!Number.isFinite(t+v)||t<0||t>1))
                    throw Error('Invalid waveform sample');
            }
            const [lo,hi]=scales[i] || (reference?scopeRange(reference.map(p=>p[1]),values):
                [Math.min(...values),Math.max(...values)]);
            const span=hi-lo || Math.max(Math.abs(lo)*0.05,0.01);
            const y=v=>top+2+height*(.5-(v-(lo+hi)/2)/span);
            const fmt=v=>Number(v.toPrecision(4)).toString();
            layers.push(text(16,top-12,label+' ('+unit+')',{anchor:'start',size:14,color,bold:true}));
            const grew=range && (fixed[i][0]<range[0] || fixed[i][1]>range[1]);
            const fits=near && range && !(fmt(lo)===fmt(fixed[i][0]) && fmt(hi)===fmt(fixed[i][1]));
            if(fits || grew) layers.push(text(297,top-12,scaled=fits?'auto fit':'scale grew',{anchor:'end',size:13,color:INK.soft}));
            for(let j=0;j<=4;j++) layers.push(line(65+58*j,top,65+58*j,top+height+4,{width:1,color:INK.faint}));
            for(const v of hi===lo?[lo]:[lo,hi]) layers.push(
                text(56,y(v)+4,fmt(v),{anchor:'end',size:13}),line(65,y(v),297,y(v),{width:1,color:INK.faint}));
            if(lo<0 && hi>0){
                layers.push(line(65,y(0),297,y(0),{width:1,color:INK.steel,dash:'2 4'}));
                const taken=[lo,hi,...(series.level!=null?[series.level]:[])];
                if(taken.every(v=>Math.abs(y(v)-y(0))>14)) layers.push(text(56,y(0)+4,'0',{anchor:'end',size:13}));
            }
            if(series.level!=null){
                const at=y(series.level);
                layers.push(text(56,at+4,fmt(series.level),{anchor:'end',size:13}),
                    line(65,at,297,at,{width:1,color:INK.steel,dash:'2 4'}));
            }
            const channel=i?'output':'input';
            const map=samples=>samples.map(([t,v])=>[65+232*t,y(v)]);
            const live=map(points);
            if(reference){
                const base=map(reference);
                if(base.length!==live.length||base.some(([x,y],j)=>n(x)!==n(live[j][0])||n(y)!==n(live[j][1]))){
                    layers.push(poly(base,{color:INK.violet,width:1.8,dash:'5 4',mark:'reference-'+channel}));
                    changed=true;
                }
            }
            layers.push(poly(live,{color,width:2.2,mark:channel}));
        }
        const extra=tracks[1].extraHeight||0;
        const compare=tracks.some(tr=>tr.reference);
        const note=changed?'Starting waveform':'Same as the starting waveform';
        if(compare){
            if(changed)layers.push(line(63,285+extra,96,285+extra,{color:INK.violet,width:2,dash:'5 4'}));
            layers.push(text(changed?175:158,289+extra,note,{size:14,color:changed?INK.violet:INK.soft}));
        }
        return svg(316,(compare?305:273)+extra,title+' · '+duration+(scaled?' · '+scaled:'')+(compare?' · '+note:''),layers,
            text(181,260+extra,duration,{size:13,color:INK.soft}));
    }

    // Two linear capacitor-current intervals per period. Integrate charge exactly
    // within each interval. Include the current zeroes to capture voltage extrema.
    // full holds the two fixed scales: the highest switch voltage in V and the highest ripple in mV.
    function switchScope(title, f, d, voltage, currents, capacitance, reference, full) {
        let q=0;
        const samples=[], pulses=[];
        for(const [i,[a,b]] of currents.entries()){
            const dt=i?1-d:d, start=i?d:0;
            const positions=Array.from({length:41},(_,j)=>j/40);
            if(a*b<0) positions.push(a/(a-b));
            for(const u of positions.sort((a,b)=>a-b)){
                samples.push([start+dt*u,(q+dt*(a*u+(b-a)*u*u/2))/(f*capacitance)]);
            }
            q+=dt*(a+b)/2;
            pulses.push([start,voltage[i]],[start+dt,voltage[i]]);
        }
        const vv=samples.map(p=>p[1]),min=Math.min(...vv),max=Math.max(...vv);
        const current={f,pulses,ripple:samples.map(([t,v])=>[t,1000*(v-min)])};
        const initial=reference||current;
        // Compare on one clock. At slow settings widen it only far enough
        // to retain at least one complete live period, including its extrema.
        let duration=2/initial.f;
        while(duration*f<1-1e-10)duration*=2;
        function repeat(wave,channel){
            const path=[],cycles=duration*wave.f;
            for(let i=0;i<Math.ceil(cycles-1e-10);i++){
                for(const [t,v] of wave[channel]){
                    const x=(i+t)/cycles;
                    if(x>1){
                        const [prev,y]=path[path.length-1];
                        if(prev<1)path.push([1,y+(v-y)*(1-prev)/(x-prev)]);
                        return path;
                    }
                    path.push([x,v]);
                }
            }
            return path;
        }
        const graph=scope(title,'Time   0 to '+Number((duration*1e6).toPrecision(4))+' µs',[
            {label:'Switch node',unit:'V',range:[0,full[0]],points:repeat(current,'pulses'),reference:repeat(initial,'pulses')},
            {label:'Output above trough',unit:'mV',range:[0,full[1]],points:repeat(current,'ripple'),reference:repeat(initial,'ripple')}
        ],{fit:true});
        return {graph,pp:max-min,initial};
    }

    // The reader can start on any lesson. Use the very same symbols as its diagrams.
    const meanings = {
        port: ['Connection point', 'The hollow ring is where the wires in this view end. If it has a name, the name says what connects there.'],
        breaker: ['Circuit breaker', 'The square is a switch that can interrupt a fault. A slash across it means closed, so current can flow. An empty square means open.'],
        xfmr_2w: ['Power transformer', 'Two overlapping circles link AC circuits, usually at different voltages.'],
        busbar: ['Bus', 'The thick bar joins circuits at a common electrical node.'],
        fuse: ['Fuse', 'The link melts to break the circuit on sufficient overcurrent.'],
        disconnect: ['Disconnect', 'An isolating switch. Fault interruption belongs to a breaker or fuse.'],
        ct: ['Current transformer', 'A CT supplies a scaled current for protection or metering.'],
        pt: ['Voltage transformer', 'A PT supplies a scaled copy of the line voltage.'],
        relay_device: ['Protective relay', 'The number gives its function. For example, 51 detects time overcurrent and can request a trip.'],
        generator: ['Generator', 'The G marks a machine that supplies electrical power.'],
        arrester: ['Surge arrester', 'Limits a voltage surge by diverting current.'],
        motor: ['Motor', 'Converts electrical power to motion.'],
        meter: ['Meter', 'Measures the quantity named on the drawing.'],
        lamp: ['Lamp', 'An electrical load that produces light.'],
        ground: ['Ground', 'The voltage reference for this circuit.'],
        battery: ['Battery', 'Supplies DC power from stored energy.'],
        switch_spst: ['Switch', 'Opens or closes one path. A gap shows an open contact.'],
        transformer: ['Transformer', 'Coupled windings transfer energy through a changing magnetic field.'],
        isource: ['Current source', 'The arrow defines positive current.'],
        acsource: ['AC source', 'The wave marks an alternating voltage.'],
        vsource: ['Voltage source', 'The signs show the voltage reference polarity.'],
        resistor: ['Resistor', 'Opposes current and dissipates heat.'],
        inductor: ['Inductor', 'Stores energy in a magnetic field and opposes changes in current.'],
        capacitor: ['Capacitor', 'Stores energy in an electric field and opposes changes in voltage.']
    };

    // words: a lesson can describe a symbol in its own terms, { battery: ['Battery', '…'] }.
    function symbolGuide(keys, junctions, words = {}) {
        const entries = keys.map(k => {
            const [name, job] = words[k] || meanings[k] || [root.ComponentModels.get(k).name, root.ComponentModels.get(k).study.what];
            const icon = root.ComponentModels.symbolSVG(k, {width:64,height:64,padding:k==='port'?10:5,color:INK.wire});
            return {k, name, job, icon};
        });
        if (junctions) entries.splice(keys.includes('port') ? keys.indexOf('port')+1 : 0, 0, {
            k:'junction', name:'Junction', job:'A solid dot joins the branches electrically.',
            icon:svg(64,64,'Three connected branches',line(10,32,54,32,{color:INK.wire}),line(32,32,32,54,{color:INK.wire}),circle(32,32,4,{fill:INK.wire,color:INK.wire}))
        });
        const rows = list => '<dl>'+list.map(({k,name,job,icon}) =>
            '<div data-part="'+esc(k)+'"><dt><span aria-hidden="true">'+icon+'</span>'+esc(name)+'</dt><dd>'+esc(job)+'</dd></div>').join('')+'</dl>';
        const intro=keys.some(k=>['busbar','xfmr_2w','breaker'].includes(k)) ?
            '<p>In a one-line diagram a single line can represent all three phases. Follow the labels from one device to the next.</p>' : '';
        return '<h4>How to read the symbols</h4>'+intro+rows(entries.slice(0,6))+
            (entries.length>6?'<details><summary>More symbols in this lesson ('+(entries.length-6)+')</summary>'+rows(entries.slice(6))+'</details>':'');
    }

    function installSymbolGuide(content) {
        const first=content.querySelector('.lesson-content .cm-symbol');
        if (!first || content.querySelector('.grid-symbols')) return;
        const keys=[...new Set(Array.from(content.querySelectorAll('.lesson-content .cm-symbol'),
            node=>Array.from(node.classList).find(c=>c.startsWith('cm-') && c!=='cm-symbol').slice(3)))];
        const guide=document.createElement('aside');
        guide.className='grid-symbols';
        guide.setAttribute('aria-label','Symbols in this lesson');
        guide.innerHTML=symbolGuide(keys,!!content.querySelector('.lesson-content svg circle[r="3.5"][stroke="none"]'));
        let anchor=first.closest('svg');
        while (anchor.parentElement && !anchor.parentElement.matches('.card,.lesson-content')) anchor=anchor.parentElement;
        anchor.before(guide);
    }

    // Compact, stacked signal paths. A return arrow names the quantity
    // reaching the first stage, not a second forward path.
    function sequence(title, stages, feedback) {
        const last = stages.length - 1, marks = [];
        stages.forEach(([name, detail], i) => {
            const y = 14 + 78 * i, color = i === last ? INK.ok : i ? INK.wire : INK.warn;
            if (i) marks.push(line(148, y - 24, 148, y - 1, { color: INK.wire, arrow: 'end' }));
            marks.push(rect(18, y, 260, 54, { r: 7, color, fill: INK.fill }),
                text(148, y + 21, name, { bold: true, size: 15, color, plain: true }),
                text(148, y + 41, detail, { size: 14, plain: true }));
        });
        if (feedback) {
            const end = 41 + last * 78;
            marks.push(poly([[278,end],[302,end],[302,41]], { color: INK.violet }),
                line(302,41,278,41,{ color: INK.violet, arrow: 'end' }),
                text(160,end+56,feedback,{ size:14,color:INK.violet,bold:true }));
        }
        return svg(320, (feedback ? 112 : 82) + last * 78, title, marks);
    }

    // Axes are in lesson units. Provide exact corners for switching edges
    // or a function of x for a smooth response. Never clamp bad samples.
    // names: other words for the numbers below the x axis. more: a function that draws on the chart, with the two scales.
    // note: a second line for the name of the last trace.
    function profile(title, xLabel, yLabel, xs, ys, traces, band, { names = xs, more, note } = {}) {
        const scale = (ticks, a, b) => v => a + (b-a)*(v-ticks[0])/(ticks[ticks.length-1]-ticks[0]);
        const X = scale(xs,48,292), Y = scale(ys,174,40);
        const marks = [text(16,22,yLabel,{ anchor:'start', bold:true, size:14 }),
            text(170,217,xLabel,{ bold:true, size:14 })];
        if (band) marks.push(rect(X(band[0]),40,X(band[1])-X(band[0]),134,{fill:INK.warn,opacity:0.16,r:0,mark:'interval'}));
        xs.forEach((x, i) => marks.push(line(X(x),40,X(x),174,{color:x===0?INK.soft:INK.faint,width:1}),
            text(X(x),194,names[i],{size:14})));
        for (const y of ys) marks.push(line(48,Y(y),292,Y(y),{color:y===0?INK.soft:INK.faint,width:1}),
            text(39,Y(y)+5,y,{anchor:'end',size:14}));
        traces.forEach(([name, samples], i) => {
            const color = [INK.wire,INK.warn,INK.ok,INK.violet][i], dash = i===1?'6 4':'';
            const points = typeof samples === 'function' ? Array.from({length:241}, (_,j) => {
                const x = xs[0] + (xs[xs.length-1]-xs[0])*j/240;
                return [x,samples(x)];
            }) : samples;
            const scaled = points.map(([x,y]) => [X(x),Y(y)]);
            if (scaled.some(([x,y]) => !(x>=47.99 && x<=292.01 && y>=39.99 && y<=174.01))) {
                throw new RangeError(title + ' outside axes');
            }
            const y = 240+21*i;
            marks.push(poly(scaled,{color,dash,width:2.5,mark:'trace-'+i}),
                line(24,y,54,y,{color,dash,width:2.5}),
                text(64,y+5,name,{anchor:'start',size:14,color,bold:true}));
        });
        if (more) marks.push(more(X, Y));
        if (note) marks.push(text(64,245+21*traces.length,note,{anchor:'start',size:14,color:[INK.wire,INK.warn,INK.ok,INK.violet][traces.length-1],bold:true}));
        return svg(320,232+21*(traces.length+(note?1:0)),title,marks);
    }

    /* A chart that follows the sliders of a lesson. The axes never move. Trace 0 is the curve as the sliders are now,
       trace 1 the same curve as it was at the start, and trace 2 the line that the curve is compared with. A dot marks at
       on the curve. The gap between the dot and trace 2 is drawn, and the words of gap name it. mark is a place on the
       axis with a name. An arrow says that it lies beyond the end. A curve that leaves the axes ends at their edge. */
    function follow(title, xLabel, yLabel, xs, ys, { now, start, base, at, gap, mark: place, names }) {
        const lo = xs[0], hi = xs[xs.length - 1], low = ys[0], high = ys[ys.length - 1], y = now[1](at), foot = base[1](at);
        const fits = v => v >= low - 1e-9 && v <= high + 1e-9;      // a curve that ends on an edge is still inside
        const within = ([name, f]) => [name, Array.from({ length: 241 }, (_, j) => lo + (hi - lo) * j / 240).map(x => [x, f(x)]).filter(([, v]) => fits(v))];
        const seen = at >= lo && at <= hi && fits(y), end = Math.max(low, Math.min(high, foot));
        return profile(title, xLabel, yLabel, xs, ys, [now, start, base].map(within), undefined, { names, more: (X, Y) => {
            const [where, name] = place || [lo, ''], right = where > (lo + hi) / 2, inside = place && where >= lo && where <= hi;
            return (inside ? line(X(where), 40, X(where), 174, { color: INK.soft, dash: '2 4', mark: 'place' }) : '') +
                (name ? text(right ? X(Math.min(where, hi)) - 5 : X(Math.max(where, lo)) + 5, 168, where > hi ? name + ' →' : where < lo ? '← ' + name : name, { anchor: right ? 'end' : 'start', color: INK.soft, mark: 'place-name' }) : '') +
                (seen ? line(X(at), Y(end), X(at), Y(y), { color: INK.violet, width: 4, mark: 'gap' }) + circle(X(at), Y(y), 5, { color: INK.bg, fill: INK.violet, mark: 'dot' }) : '') +
                text(292, 22, gap, { anchor: 'end', bold: true, size: 14, color: INK.violet, mark: 'gap-name' });
        } });
    }

    const api = {
        profile, follow, sequence,
        installSymbolGuide, symbolGuide, textScale, redraw, prediction, scopeRange, scope, switchScope,
        INK, text, head, line, path, poly, rect, circle, dim, box, ground, water, hang, insulator, strain,
        truck, person, loco, boat, sailboat, mast, tower, phases, shields, earth, flatPlug, svg, panels, steps, roomFor, parts, partsSvg
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.GridArt = api;
})(typeof window !== 'undefined' ? window : globalThis);
