/**
 * DesignBriefWidget - the reader designs it, and the design gets checked.
 *
 * Why this exists
 * ---------------
 * A survey of the course found 58% of lessons asked the reader to do nothing
 * at all, and only 7% gave any way to tell whether an answer was right. That
 * makes a knowledge base, not an engineer. The claim this course wants to make
 * is that by the end you will HAVE DESIGNED things - so there has to be
 * something that takes your numbers and tells you, with reasons, whether they
 * work.
 *
 * The shape is deliberately "a team of engineers next to you": it answers when
 * asked, guides in steps rather than all at once, and makes you commit to an
 * answer before it tells you anything.
 *
 *   - You get a BRIEF with real targets and the constraints you must respect.
 *   - You enter YOUR values. Nothing is revealed until you check them.
 *   - Every criterion is judged separately, and a failure says what physically
 *     goes wrong - not "incorrect".
 *   - Hints come one at a time, on request, and asking is recorded but not
 *     punished.
 *   - The worked approach unlocks after an attempt, so it is a comparison
 *     rather than a substitute.
 *
 * Usage:
 *
 *   new DesignBriefWidget('host-id', {
 *       id: 'led-driver',
 *       title: 'Design the LED driver',
 *       brief: 'Drive one LED at 20 mA from a 12 V rail...',
 *       // `why` is optional: one short reason for this requirement, shown under it.
 *       given: [ {label: 'Supply', value: '12 V'}, {label: 'Pin current', value: '4 mA or less', why: '...'}, ... ],
 *       e24: true,                                   // optional, "What are E24 values?" opens under the list
 *       figure: ComponentModels.diagram({...}),       // optional, drawn under the brief
 *       // A value arrives in the unit of its box: 4k7 in a box marked kΩ is 4.7.
 *       // With `options` the box is a list, for readers who have not met standard values.
 *       inputs: [ {id:'R', label:'Series resistor', unit:'Ω', hint:'nearest E24'},
 *                 {id:'R2', label:'R2', unit:'kΩ', options:['4.7 kΩ', '10 kΩ']} ],
 *       hints: [ 'What voltage is across the resistor?', ... ],
 *       // Return one entry per criterion. `pass` decides; `why` is shown when
 *       // it fails, `note` when it passes.
 *       check: function (v) {
 *           return [ {name:'LED current', pass: ..., got: ..., want: ..., why: ...} ];
 *       },
 *       approach: [ {step:'...', detail:'...'}, ... ],
 *       solution: 'A 470 Ohm 1/4 W resistor...'
 *   });
 */
(function () {
    'use strict';

    // After a tap, the answer comes into view, at least with its first line. Hints or a list of results can stand between the button and the answer.
    // Only a tap or the Enter key calls this. What the page fills in from an earlier visit moves nothing.
    function show(tapped, answer) {
        if (typeof Router !== 'undefined') Router.showAnswer(tapped, answer, answer);
    }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // Accept 4k7, 4.7k, 4700, 1M, 100n, 2u2 - the way engineers actually type.
    var SUFFIX = { p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, m: 1e-3,
                   k: 1e3, K: 1e3, M: 1e6, G: 1e9, R: 1 };

    function parseValue(raw) {
        if (raw == null) return NaN;
        var s = String(raw).trim().replace(/\s+/g, '').replace(/,/g, '');
        if (!s) return NaN;
        // Strip a trailing unit letter that is not a multiplier.
        s = s.replace(/(ohms?|Ω|F|H|Hz|A|V|W|s)$/i, '');
        if (!s) return NaN;

        // 4k7 / 2u2 / 1R5 - the multiplier stands in for the decimal point.
        var infix = /^(-?\d*)([pnuµmkKMGR])(\d*)$/.exec(s);
        if (infix) {
            var whole = infix[1] || '0';
            var frac = infix[3] || '';
            var num = parseFloat(whole + (frac ? '.' + frac : ''));
            return num * SUFFIX[infix[2]];
        }

        var suffixed = /^(-?\d+(?:\.\d+)?)([pnuµmkKMGR])$/.exec(s);
        if (suffixed) return parseFloat(suffixed[1]) * SUFFIX[suffixed[2]];

        var plain = parseFloat(s);
        return isFinite(plain) ? plain : NaN;
    }

    // The value typed into a box, in the unit that stands beside the box.
    function readField(text, unit) {
        if (!window.AD || !window.AD.answerReadings) return parseValue(text);
        var found = window.AD.answerReadings(text, unit || '').filter(isFinite);
        return found.length ? found[0] : NaN;
    }

    // Resistors are sold in these steps, times a power of ten.
    var E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];

    /** Is a value in the E24 series, and which values of the series lie next to it? The unit does not matter. */
    function e24(value) {
        if (!(value > 0) || !isFinite(value)) return { ok: false, below: NaN, above: NaN };
        var power = Math.floor(Math.log10(value)) - 1, list = [];
        [power - 1, power, power + 1].forEach(function (p) {
            E24.forEach(function (step) { list.push(Number(step + 'e' + p)); });
        });
        var slack = value * 1e-9;
        return {
            ok: list.some(function (x) { return Math.abs(x - value) <= slack; }),
            below: Math.max.apply(null, list.filter(function (x) { return x <= value + slack; })),
            above: Math.min.apply(null, list.filter(function (x) { return x >= value - slack; }))
        };
    }

    /** A rounded number, with as many more digits as it takes to stand on the right side of its limit: 2.003 above a limit of 2, and 1.798 below a limit of 1.8. */
    function shown(value, limit, digits) {
        var out;
        do { out = Number(value.toPrecision(digits++)); } while (((out <= limit) !== (value <= limit) || (out >= limit) !== (value >= limit)) && digits < 16);
        return out;
    }

    /** A number for a sum on the page, with as many digits as it takes for the sum to give the printed result.
     *  `sum` returns the printed result for a number. */
    function operand(value, sum) {
        var digits = 3, result = sum(value);
        while (digits < 9 && sum(Number(value.toPrecision(digits))) !== result) digits++;
        return String(Number(value.toPrecision(digits)));
    }

    function storageKey(id) { return 'design:' + id; }

    function loadState(id) {
        var saved = window.CourseStorage.readObject(storageKey(id));
        var state = { values: Object.create(null), passed: saved.passed === true,
            solved: saved.solved === true, again: saved.again === true };
        // Which readings a fault exercise has shown, and which causes were tried.
        ['used', 'wrong'].forEach(function (key) {
            if (Array.isArray(saved[key])) {
                state[key] = saved[key].filter(function (x) { return typeof x === 'string'; });
            }
        });
        ['attempts', 'hintsUsed', 'probesUsed'].forEach(function (key) {
            state[key] = Number.isSafeInteger(saved[key]) && saved[key] >= 0 ? saved[key] : 0;
        });
        ['passedAt', 'at'].forEach(function (key) {
            state[key] = typeof saved[key] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved[key])
                ? saved[key] : null;
        });
        if (saved.values && typeof saved.values === 'object' && !Array.isArray(saved.values)) {
            Object.keys(saved.values).forEach(function (key) {
                var value = saved.values[key];
                if (typeof value === 'string' || (typeof value === 'number' && isFinite(value))) {
                    state.values[key] = String(value);
                }
            });
        }
        return state;
    }

    function saveState(id, state) {
        return window.CourseStorage.write(storageKey(id), JSON.stringify(state));
    }

    /** Every completed design, for the portfolio view. */
    function completedDesigns() {
        var out = [];
        try {
            var keys = window.CourseStorage.keys();
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                if (k && k.indexOf('design:') === 0) {
                    var s = loadState(k.slice(7));
                    if (s.passed) out.push({ id: k.slice(7), at: s.passedAt || null,
                                             attempts: s.attempts || 0,
                                             hintsUsed: s.hintsUsed || 0 });
                }
            }
        } catch (e) { /* ignore */ }
        return out;
    }

    function DesignBriefWidget(host, opts) {
        this.host = typeof host === 'string' ? document.getElementById(host) : host;
        if (!this.host) return;
        this.o = opts || {};
        this.id = this.o.id || (this.host.id || 'design');
        this.state = loadState(this.id);
        this.hintsShown = 0;
        this.attempted = !!this.state.attempts;
        this.render();
    }

    DesignBriefWidget.prototype.render = function () {
        var o = this.o, self = this;
        var st = this.state;

        var givenHtml = (o.given || []).map(function (g) {
            return '<div class="db-given"><span class="db-given-k">' + g.label +
                   '</span><span class="db-given-v">' + g.value + '</span>' +
                   (g.why ? '<span class="db-given-why">' + g.why + '</span>' : '') + '</div>';
        }).join('');
        var reasons = (o.given || []).some(function (g) { return g.why; });

        var inputsHtml = (o.inputs || []).map(function (f) {
            var saved = (st.values && st.values[f.id] != null) ? st.values[f.id] : '';
            return '<label class="db-field">' +
                   '<span class="db-field-label">' + f.label +
                   (f.unit && !f.options ? ' <span class="db-unit">(' + esc(f.unit) + ')</span>' : '') +
                   '</span>' +
                   (f.options
                    ? '<select class="db-input db-select" data-field="' + esc(f.id) + '">' +
                      '<option value="">Choose a value</option>' +
                      f.options.map(function (value) {
                          return '<option' + (value === saved ? ' selected' : '') + '>' + esc(value) + '</option>';
                      }).join('') + '</select>'
                    : '<input type="text" class="db-input" data-field="' + esc(f.id) + '" ' +
                      'value="' + esc(saved) + '" ' +
                      'placeholder="' + esc(f.placeholder || '') + '" ' +
                      'autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">') +
                   (f.hint ? '<span class="db-field-hint">' + esc(f.hint) + '</span>' : '') +
                   '</label>';
        }).join('');

        var nHints = (o.hints || []).length;

        this.host.className = 'design-brief' + (st.passed ? ' db-solved' : '');
        this.host.innerHTML =
            '<div class="db-head">' +
                '<span class="db-tag">Design task</span>' +
                '<h4 class="db-title">' + esc(o.title || 'Design brief') + '</h4>' +
                (st.passed ? '<span class="db-badge">Completed</span>' : '') +
            '</div>' +
            '<div class="db-brief">' + (o.brief || '') + '</div>' +
            (o.figure ? '<div class="db-figure">' + o.figure + '</div>' : '') +
            (givenHtml ? '<div class="db-givens' + (reasons ? ' db-reasons' : '') + '">' + givenHtml + '</div>' : '') +
            (o.e24 ? '<details class="db-e24"><summary>What are E24 values?</summary><p>Resistors are sold in fixed steps. ' +
                     'The first two digits of an E24 value are ' + E24.slice(0, -1).join(', ') + ' or ' + E24[E24.length - 1] + '. ' +
                     'So 4.7\u00a0Ω, 470\u00a0Ω and 47\u00a0kΩ are all E24 values.</p></details>' : '') +
            '<div class="db-fields">' + inputsHtml + '</div>' +
            '<div class="db-actions">' +
                '<button type="button" class="db-check primary">Check my design</button>' +
                (nHints ? '<button type="button" class="db-hint">Ask for a hint' +
                          ' <span class="db-hint-count">(' + nHints + ')</span></button>' : '') +
                '<button type="button" class="db-approach"' +
                    (this.attempted ? '' : ' disabled') +
                    '>How an engineer would approach it' +
                    (this.attempted ? '' : '<span class="db-locked"> (after your first check)</span>') + '</button>' +
            '</div>' +
            '<div class="db-hints" aria-live="polite"></div>' +
            '<div class="db-results" aria-live="polite"></div>' +
            '<div class="db-approach-body" hidden></div>';

        var checkBtn = this.host.querySelector('.db-check'), results = this.host.querySelector('.db-results');
        checkBtn.addEventListener('click', function () { self.check(); show(checkBtn, results); });

        var hintBtn = this.host.querySelector('.db-hint');
        if (hintBtn) hintBtn.addEventListener('click', function () {
            if (self.nextHint()) show(hintBtn, self.host.querySelector('.db-hints').lastElementChild);
        });

        var approachBtn = this.host.querySelector('.db-approach'), approach = this.host.querySelector('.db-approach-body');
        approachBtn.addEventListener('click', function () { self.showApproach(); if (!approach.hidden) show(approachBtn, approach); });

        // Enter in any field checks, the way a calculator would.
        this.host.querySelectorAll('input.db-input').forEach(function (el) {
            el.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') { e.preventDefault(); self.check(); show(el, results); }
            });
        });

        // A result belongs to the values it was worked out from.
        this.host.querySelectorAll('.db-input').forEach(function (el) {
            el.addEventListener('input', function () { self.markStale(); });
            el.addEventListener('change', function () { self.markStale(); });
        });

        if (st.passed) this.check(true);
    };

    DesignBriefWidget.prototype.markStale = function () {
        if (!this.judged) return;
        this.values();
        var box = this.host.querySelector('.db-results'), note = box.querySelector('.db-stale');
        var changed = JSON.stringify(this._raw) !== this.judged;
        if (changed && !note) {
            box.insertAdjacentHTML('afterbegin', '<div class="db-stale">You changed a value. The results below are for the old values. Check again.</div>');
        } else if (!changed && note) note.remove();
    };

    DesignBriefWidget.prototype.values = function () {
        var v = {}, raw = {}, units = {};
        (this.o.inputs || []).forEach(function (f) { units[f.id] = f.unit; });
        this.host.querySelectorAll('.db-input').forEach(function (el) {
            var k = el.getAttribute('data-field');
            raw[k] = el.value;
            v[k] = readField(el.value, units[k]);
        });
        this._raw = raw;
        return v;
    };

    DesignBriefWidget.prototype.nextHint = function () {
        var hints = this.o.hints || [];
        if (this.hintsShown >= hints.length) return false;
        var box = this.host.querySelector('.db-hints');
        var i = this.hintsShown++;
        var d = document.createElement('div');
        d.className = 'db-hint-item';
        d.innerHTML = '<span class="db-hint-n">' + (i + 1) + '</span><span>' + hints[i] + '</span>';
        box.appendChild(d);

        this.state.hintsUsed = Math.max(this.state.hintsUsed || 0, this.hintsShown);
        saveState(this.id, this.state);

        var btn = this.host.querySelector('.db-hint');
        var left = hints.length - this.hintsShown;
        // Not `disabled`: that would throw a keyboard reader back to the top of the page.
        if (left <= 0) { btn.setAttribute('aria-disabled', 'true'); btn.textContent = 'No more hints'; }
        else btn.querySelector('.db-hint-count').textContent = '(' + left + ')';
        return true;
    };

    DesignBriefWidget.prototype.check = function (silent) {
        var o = this.o;
        var v = this.values();
        var box = this.host.querySelector('.db-results');

        // An empty box, an entry that is no number, or a part that cannot exist. Nothing is judged until every box holds a usable value.
        var raw = this._raw, refused = [];
        (o.inputs || []).forEach(function (f) {
            var typed = String(raw[f.id] == null ? '' : raw[f.id]).trim(), say = '';
            if (!typed) say = f.options ? 'choose a value.' : 'enter a value' + (f.unit ? ' in ' + esc(f.unit) : '') + '.';
            else if (!isFinite(v[f.id])) say = 'this entry could not be read. Type a number, with a point for decimals.';
            else if (v[f.id] <= 0 && !f.options) say = 'the value has to be larger than 0.'; // a list may offer 0 for a part left out
            if (say) refused.push('<li><strong>' + f.label + '</strong>: ' + say + '</li>');
        });
        if (refused.length) {
            this.judged = null;
            box.innerHTML = '<div class="db-verdict db-incomplete"><ul>' + refused.join('') + '</ul></div>';
            return;
        }

        var results;
        try {
            results = o.check ? o.check(v, this._raw) : [];
        } catch (e) {
            box.innerHTML = '<div class="db-verdict db-incomplete">Could not evaluate ' +
                            'those values.</div>';
            if (window.console) console.error('DesignBrief check threw:', e);
            return;
        }
        if (!results || !results.length) return;

        var passed = results.every(function (r) { return r.pass; });

        if (!silent) {
            this.state.attempts = (this.state.attempts || 0) + 1;
            this.state.values = this._raw;
            this.attempted = true;
            var ab = this.host.querySelector('.db-approach');
            if (ab && ab.disabled) { ab.disabled = false; ab.textContent = 'How an engineer would approach it'; }
            if (passed && !this.state.passed) {
                this.state.passed = true;
                this.state.passedAt = new Date().toISOString().slice(0, 10);
            }
            saveState(this.id, this.state);
        }

        var rows = results.map(function (r) {
            var cls = r.pass ? 'db-ok' : 'db-bad';
            return '<div class="db-crit ' + cls + '">' +
                   '<span class="db-crit-mark">' + (r.pass ? '&#10003;' : '&#10007;') + '</span>' +
                   '<div class="db-crit-body">' +
                     '<div class="db-crit-name">' + r.name + '</div>' +
                     (r.got != null || r.want != null
                        ? '<div class="db-crit-nums">' +
                          (r.got != null ? 'yours: <strong>' + esc(r.got) + '</strong>' : '') +
                          (r.want != null ? '<span class="db-crit-sep">·</span>needs: <strong>' +
                                            esc(r.want) + '</strong>' : '') +
                          '</div>'
                        : '') +
                     ((!r.pass && r.why) ? '<div class="db-crit-why">' + r.why + '</div>' : '') +
                     ((r.pass && r.note) ? '<div class="db-crit-note">' + r.note + '</div>' : '') +
                   '</div></div>';
        }).join('');

        var nFail = results.filter(function (r) { return !r.pass; }).length;
        var verdict = passed
            ? '<div class="db-verdict db-pass"><strong>This design works.</strong> ' +
              'It meets ' + (results.length === 1 ? 'the requirement' : results.length === 2 ? 'both requirements' :
                  'all ' + results.length + ' requirements') +
              (this.state.attempts > 1 ? ' after ' + this.state.attempts + ' attempts' : '') +
              '. Open “How an engineer would approach it” and compare it with yours.</div>'
            : '<div class="db-verdict db-fail"><strong>' + (results.length === 1 ? 'The requirement is' : nFail + ' of ' + results.length +
              ' requirements ' + (nFail === 1 ? 'is' : 'are')) + ' not met.</strong> ' + (nFail === 1 ? 'The reason is' : 'The reasons are') + ' below. Change a value and check again.</div>';

        box.innerHTML = verdict + '<div class="db-crits">' + rows + '</div>';
        this.judged = JSON.stringify(this._raw);
        this.host.classList.toggle('db-solved', passed);
    };

    DesignBriefWidget.prototype.showApproach = function () {
        var o = this.o;
        var box = this.host.querySelector('.db-approach-body');
        if (!box.hidden) { box.hidden = true; return; }

        var steps = (o.approach || []).map(function (s, i) {
            return '<li><strong>' + esc(s.step) + '</strong>' +
                   (s.detail ? '<div class="db-step-detail">' + s.detail + '</div>' : '') +
                   '</li>';
        }).join('');

        box.innerHTML =
            (steps ? '<ol class="db-steps">' + steps + '</ol>' : '') +
            (o.solution ? '<div class="db-solution"><strong>One good answer:</strong> ' +
                          o.solution + '</div>' : '');
        box.hidden = false;
    };

    DesignBriefWidget.parseValue = parseValue;
    DesignBriefWidget.e24 = e24;
    DesignBriefWidget.shown = shown;
    DesignBriefWidget.operand = operand;
    DesignBriefWidget.completed = completedDesigns;

    window.DesignBriefWidget = DesignBriefWidget;

    /* ====================================================================
     * SimCheckWidget - "you simulated it; here is how to know it is right"
     * ====================================================================
     * 168 lessons tell the reader what to build in Circuit Toy and what to
     * watch. Three of them said what they should SEE. That is the same gap
     * most textbooks leave: run the simulation, and it is entirely on you to
     * decide whether the result means anything.
     *
     * So this gives the numbers a correct build produces, with tolerances, and
     * checks what the reader actually measured against them. Then it goes
     * further and asks them to PERTURB it - attach a load here, inject a
     * source there - and states what should happen, because a circuit you have
     * only seen at one operating point is a circuit you do not yet understand.
     *
     *   new SimCheckWidget('host', {
     *       id: 'buck-sim',
     *       intro: 'Run a transient of 2 ms in 1 us steps.',
     *       probes: [
     *           { id:'vout', label:'V(out), settled', expect:1.8, unit:'V',
     *             tol:0.05, why:'Set by the divider: 0.6 x (1 + R2/R3).' }
     *       ],
     *       experiments: [
     *           { action:'Attach a 3.6 ohm load at OUT',
     *             expect:'V(out) sags by under 20 mV and recovers in ~50 us',
     *             why:'That is the loop bandwidth doing its job...' }
     *       ]
     *   });
     */
    function SimCheckWidget(host, opts) {
        this.host = typeof host === 'string' ? document.getElementById(host) : host;
        if (!this.host) return;
        this.o = opts || {};
        this.id = this.o.id || (this.host.id || 'simcheck');
        this.state = loadState('sim:' + this.id);
        this.render();
    }

    SimCheckWidget.prototype.render = function () {
        var o = this.o, self = this, st = this.state;

        var probeRows = (o.probes || []).map(function (p) {
            var saved = (st.values && st.values[p.id] != null) ? st.values[p.id] : '';
            var tolTxt = p.tol != null
                ? '(&plusmn;' + (p.tolPct ? p.tol * 100 + '%' : p.tol) + ')'
                : '';
            // Some quantities cannot honestly be predicted to a number - a
            // collector current set by I_S varies three to one between two
            // transistors out of the same bag. Pretending otherwise would
            // teach the reader to distrust a correct result. So a probe can
            // ask to be RECORDED rather than judged, and the checks that
            // follow are built on ratios of it, which are solid.
            var unit = p.unit || '';
            var expCell = p.record
                ? '<span class="sc-record">write down what you get' +
                  (unit[0] === '(' ? ' ' + esc(unit) : unit && unit !== '×' ? ', in ' + esc(unit) : '') + '</span>'
                : '<strong>' + esc(p.expect) + '</strong> ' + esc(p.unit || '') +
                  (tolTxt ? ' <span class="sc-tol">' + tolTxt + '</span>' : '');
            return '<tr>' +
                '<td class="sc-what">' + p.label +
                    (p.node ? ' <span class="mono sc-node">' + esc(p.node) + '</span>' : '') +
                '</td>' +
                '<td class="sc-expect">' + expCell + '</td>' +
                '<td class="sc-yours">' +
                    '<input type="text" class="sc-input" data-probe="' + esc(p.id) + '" ' +
                    'value="' + esc(saved) + '" placeholder="your value" ' +
                    'autocomplete="off" spellcheck="false">' +
                '</td>' +
                '<td class="sc-mark" data-mark="' + esc(p.id) + '"></td>' +
                '</tr>';
        }).join('');

        var expHtml = (o.experiments || []).map(function (e, i) {
            return '<li class="sc-exp">' +
                '<div class="sc-exp-do"><span class="sc-exp-n">' + (i + 1) + '</span>' +
                    esc(e.action) + '</div>' +
                '<div class="sc-exp-expect"><strong>Expect:</strong> ' + e.expect + '</div>' +
                (e.why ? '<details class="sc-exp-why"><summary>Why</summary>' +
                         '<div>' + e.why + '</div></details>' : '') +
                '</li>';
        }).join('');

        this.host.className = 'sim-check' + (st.passed ? ' sc-solved' : '');
        this.host.innerHTML =
            '<div class="sc-head">' +
                '<span class="sc-tag">Verify it</span>' +
                '<h4 class="sc-title">' + esc(o.title || 'Check your simulation') + '</h4>' +
                (st.passed ? '<span class="sc-badge">Checks matched</span>' : '') +
            '</div>' +
            (o.intro ? '<div class="sc-intro">' + o.intro + '</div>' : '') +
            (probeRows
                ? '<div class="table-wrap"><table class="data-table sc-table">' +
                  '<thead><tr><th>Measure</th><th>A correct build gives</th>' +
                  '<th>Yours</th><th></th></tr></thead>' +
                  '<tbody>' + probeRows + '</tbody></table></div>' +
                  '<div class="sc-actions">' +
                    '<button type="button" class="sc-check primary">Compare</button>' +
                    '<button type="button" class="sc-why">Why these numbers</button>' +
                  '</div>' +
                  '<div class="sc-verdict"></div>' +
                  '<div class="sc-whys" hidden></div>'
                : '') +
            (expHtml
                ? '<h5 class="sc-exp-head">Now change the circuit</h5>' +
                  '<p class="sc-exp-lead">' + (o.experiments.length === 1
                      ? 'Say what you expect from the change before you read what happens.'
                      : 'Say what you expect from a change before you ' +
                  'read what happens. Then read the next step. If it does not build ' +
                  'on your change, put the circuit back as it was.') + '</p>' +
                  '<ol class="sc-exps">' + expHtml + '</ol>'
                : '');

        var cb = this.host.querySelector('.sc-check');
        var verdict = this.host.querySelector('.sc-verdict'), whys = this.host.querySelector('.sc-whys');
        if (cb) cb.addEventListener('click', function () { self.compare(); show(cb, verdict); });
        var wb = this.host.querySelector('.sc-why');
        if (wb) wb.addEventListener('click', function () { self.toggleWhy(); if (!whys.hidden) show(wb, whys); });

        this.host.querySelectorAll('.sc-input').forEach(function (el) {
            el.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') { e.preventDefault(); self.compare(); show(el, verdict); }
            });
        });
    };

    SimCheckWidget.prototype.toggleWhy = function () {
        var box = this.host.querySelector('.sc-whys');
        if (!box) return;
        if (!box.hidden) { box.hidden = true; return; }
        box.innerHTML = (this.o.probes || []).map(function (p) {
            return '<div class="sc-why-item"><strong>' + p.label + '</strong> &mdash; ' +
                   (p.why || 'No derivation given.') + '</div>';
        }).join('');
        box.hidden = false;
    };

    // "4.3 mA" and "4.3" are the same reading in a row marked mA.
    function readProbe(text, unit, want) {
        var list = window.AD.answerReadings(text, unit).filter(isFinite);
        return list.length ? list.reduce(function (a, b) { return Math.abs(b - want) < Math.abs(a - want) ? b : a; }) : NaN;
    }
    SimCheckWidget.readProbe = readProbe;

    SimCheckWidget.prototype.compare = function () {
        var o = this.o, self = this;
        var raw = {}, results = [];

        (o.probes || []).forEach(function (p) {
            var el = self.host.querySelector('.sc-input[data-probe="' + p.id + '"]');
            var text = el ? el.value : '';
            raw[p.id] = text;
            var want = parseValue(p.expect);
            var got = readProbe(text, p.unit, want);
            var mark = self.host.querySelector('[data-mark="' + p.id + '"]');

            if (!String(text).trim()) {
                if (mark) { mark.textContent = ''; mark.className = 'sc-mark'; }
                results.push({ id: p.id, state: 'blank' });
                return;
            }
            if (p.record) {
                if (mark) { mark.textContent = '●'; mark.className = 'sc-mark sc-noted'; }
                results.push({ id: p.id, state: 'noted' });
                return;
            }
            if (!isFinite(got)) {
                if (mark) { mark.textContent = '?'; mark.className = 'sc-mark sc-noted'; }
                results.push({ id: p.id, state: 'unread', label: p.label,
                               say: window.AD.unreadMessage(text, p.unit).replace(/([^.])$/, '$1.') });
                return;
            }
            var tol = p.tol != null ? p.tol : Math.abs(want) * 0.05;
            var limit = p.tolPct ? Math.abs(want) * p.tol : tol;
            var ok = Math.abs(got - want) <= limit;

            if (mark) {
                mark.textContent = ok ? '✓' : '✗';
                mark.className = 'sc-mark ' + (ok ? 'sc-ok' : 'sc-bad');
            }
            results.push({ id: p.id, state: ok ? 'ok' : 'bad', got: got, want: want,
                           label: p.label, unit: p.unit || '', why: p.why });
        });

        var filled = results.filter(function (r) { return r.state !== 'blank'; });
        var bad = filled.filter(function (r) { return r.state === 'bad'; });
        var unread = filled.filter(function (r) { return r.state === 'unread'; });
        var box = this.host.querySelector('.sc-verdict');

        if (!filled.length) {
            box.innerHTML = '<div class="sc-msg sc-none">Enter at least one measurement ' +
                            'from your run and compare again.</div>';
            return;
        }

        this.state.values = raw;
        this.state.passed = filled.length === (o.probes || []).length && !bad.length && !unread.length;
        if (this.state.passed) this.state.passedAt = new Date().toISOString().slice(0, 10);
        saveState('sim:' + this.id, this.state);
        this.host.classList.toggle('sc-solved', !!this.state.passed);

        if (!bad.length && !unread.length) {
            // Empty rows are neither right nor wrong, so the message never counts them as misses.
            var judged = filled.filter(function (r) { return r.state === 'ok'; }).length;
            var noted = filled.length - judged, one = judged === 1, changes = (o.experiments || []).length;
            var empty = (o.probes || []).length - filled.length, change = changes === 1 ? 'change' : 'changes';
            var limits = (o.probes || []).filter(function (p) { return !p.record; }).length;
            var said = !judged
                ? '<strong>' + (noted === 1 ? 'Your reading is' : 'Your readings are') + ' saved.</strong> ' +
                  'This page does not check ' + (noted === 1 ? 'it' : 'them') + '.'
                : judged === limits
                ? '<strong>' + (one ? 'The checked value is within its limits' : (limits === 2 ? 'Both' : 'All ' + limits) + ' checked values are within their limits') + '.</strong>'
                : '<strong>No mismatch so far.</strong> You filled in ' + judged + ' of the ' + limits + ' checked rows, and ' +
                  (one ? 'it is within its limits.' : 'they are within their limits.');
            box.innerHTML = '<div class="sc-msg sc-pass">' + said +
                (judged ? ' With another part model or other run settings you may read different values.' : '') +
                (empty ? ' Fill in the empty ' + (empty === 1 ? 'row' : 'rows') + (changes ? ', then try the ' + change + '.' : '.') : changes ? ' Now try the ' + change + '.' : '') + '</div>';
            return;
        }

        // An entry that could not be read says nothing about the circuit.
        var one = unread.length === 1;
        box.innerHTML = (bad.length ? '<div class="sc-msg sc-fail"><strong>' + bad.length +
            ' measurement' + (bad.length === 1 ? ' does' : 's do') + ' not match.</strong> ' +
            'Compare the model parameters, run settings, component values and connections. ' +
            'A difference does not by itself identify a wiring fault. The reference ' +
            'values and their derivations follow.</div>' : '') +
            (unread.length ? '<div class="sc-msg sc-none"><strong>' + unread.length + (one ? ' entry' : ' entries') +
                ' could not be read.</strong> ' + (one ? 'It was not compared. Correct it' : 'They were not compared. Correct them') +
                ' and press Compare again.</div>' : '') +
            '<ul class="sc-diffs">' + bad.map(function (r) {
                var off = r.want !== 0 ? ((r.got - r.want) / Math.abs(r.want) * 100) : 0, unit = (/^[%°×]$/.test(r.unit) ? '' : ' ') + esc(r.unit);
                return '<li><strong>' + r.label + '</strong>: you have ' +
                       r.got + unit + ', it should be ' + r.want +
                       unit + (r.want !== 0 ? ' (' + (off > 0 ? '+' : '') + off.toFixed(0) + '%)' :
                           ' (difference ' + (r.got > 0 ? '+' : '') + r.got + unit + ')') +
                       (r.why ? '<div class="sc-diff-why">' + r.why + '</div>' : '') +
                       '</li>';
            }).concat(unread.map(function (r) {
                return '<li><strong>' + r.label + '</strong>: ' + esc(r.say.charAt(0).toLowerCase() + r.say.slice(1)) + '</li>';
            })).join('') + '</ul>';
    };

    SimCheckWidget.completed = function () {
        var out = [];
        try {
            var keys = window.CourseStorage.keys();
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                if (k && k.indexOf('design:sim:') === 0) {
                    var s = loadState(k.slice(7));
                    if (s.passed) out.push({ id: k.slice(11), at: s.passedAt || null });
                }
            }
        } catch (e) { /* ignore */ }
        return out;
    };

    window.SimCheckWidget = SimCheckWidget;

    /* ====================================================================
     * FaultFindWidget - a symptom, a meter, and no free information
     * ====================================================================
     * Thirteen percent of lessons ever asked the reader to find a fault, and
     * the ones that did handed over the cause in the next paragraph. That is
     * not troubleshooting; it is reading about troubleshooting.
     *
     * On a bench, information costs something. You cannot see the whole
     * circuit at once - you pick a node, you put a probe on it, you get one
     * number, and that number either narrows the field or wastes a minute. The
     * skill being taught is choosing the probe that splits the possibilities
     * roughly in half, and stopping when you know rather than when you have
     * measured everything.
     *
     * So this widget shows a symptom, offers a set of test points, and reveals
     * one reading at a time on request. Then the reader must COMMIT to a
     * diagnosis before anything is confirmed. It records how many probes it
     * took, because that is the number a bench engineer is actually judged on,
     * and it says what each unused probe would have told them - so a lucky
     * guess still gets the reasoning.
     *
     *   new FaultFindWidget('host', {
     *       id: 'buck-no-output',
     *       title: 'The 3.3 V rail is at 0.4 V',
     *       symptom: 'A board that worked yesterday...',
     *       probes: [
     *           { id:'vin', label:'V(IN) at the input cap', reading:'12.0 V',
     *             note:'The input rail is fine.' }
     *       ],
     *       causes: [
     *           { id:'fb', text:'The feedback divider is open', correct:true,
     *             why:'An open upper divider resistor makes the...' }
     *       ],
     *       lesson: 'Optional closing paragraph.',
     *
     *       // All optional:
     *       figure: ComponentModels.diagram({...}),
     *       notes: 'after',     // a reading shows its value only; what it means comes with the answer
     *       order: [ {probe:'vin', why:'...'} ]       // a good order, shown with the right answer
     *       // and in a probe, healthy:'12.0 V' puts the value of a working circuit beside the reading
     *   });
     *
     * Each reading appears in the button that asks for it, and its room is there from the start. A box below the
     * buttons stood outside the screen of a phone, so the button seemed to do nothing.
     *
     * With notes:'after' the `why` of a wrong cause has to say what that cause WOULD give, and never what a test
     * point shows. The reader sees it before taking every reading.
     */
    function FaultFindWidget(host, opts) {
        this.host = typeof host === 'string' ? document.getElementById(host) : host;
        if (!this.host) return;
        this.o = opts || {};
        this.id = this.o.id || (this.host.id || 'fault');
        this.state = loadState('fault:' + this.id);
        this.render();
    }

    // Readings and causes are saved by name, so a lesson can put them in another order later.
    function nameOf(item, i) { return item.id || String(i); }

    function placesOf(list, names) {
        return (names || []).map(function (name) {
            return (list || []).findIndex(function (item, i) { return nameOf(item, i) === name; });
        }).filter(function (i) { return i >= 0; });
    }

    function readings(n) { return (n || 'no') + ' reading' + (n === 1 ? '' : 's'); }

    FaultFindWidget.prototype.save = function () {
        var o = this.o;
        this.state.used = this.used.map(function (i) { return nameOf(o.probes[i], i); });
        this.state.wrong = this.wrong.map(function (i) { return nameOf(o.causes[i], i); });
        saveState('fault:' + this.id, this.state);
        this.host.querySelector('.ff-again').hidden = false;
    };

    FaultFindWidget.prototype.render = function () {
        var o = this.o, self = this, st = this.state;
        this.done = false;
        this.last = null;
        this.used = placesOf(o.probes, st.used);
        this.wrong = placesOf(o.causes, st.wrong);

        var probeBtns = (o.probes || []).map(function (p, i) {
            return '<div class="ff-test"><button type="button" class="ff-probe" data-probe="' + i + '">' +
                   '<span class="ff-probe-what">' + p.label + '</span>' +
                   '<span class="ff-reading"><span class="ff-reading-val">' + p.reading + '</span>' +
                   (p.healthy ? ' <span class="ff-reading-healthy">working circuit: ' + p.healthy + '</span>' : '') +
                   '</span></button>' +
                   (p.note && o.notes !== 'after' ? '<div class="ff-reading-note" data-note="' + i + '" hidden>' + p.note + '</div>' : '') +
                   '</div>';
        }).join('');

        var causeOpts = (o.causes || []).map(function (c, i) {
            return '<label class="ff-cause"><input type="radio" name="ff-' +
                   esc(self.id) + '" value="' + i + '"><span>' + c.text +
                   '</span></label>';
        }).join('');

        this.host.className = 'fault-find' + (st.solved ? ' ff-solved' : '');
        this.host.innerHTML =
            '<div class="ff-head">' +
                '<span class="ff-tag">Find the fault</span>' +
                '<h4 class="ff-title">' + esc(o.title || 'Something is wrong') + '</h4>' +
                (st.solved ? '<span class="ff-badge">Solved with ' + readings(st.probesUsed) + '</span>' : '') +
            '</div>' +
            '<div class="ff-symptom">' + (o.symptom || '') + '</div>' +
            (o.figure ? '<div class="db-figure">' + o.figure + '</div>' : '') +
            '<h5 class="ff-sub">What do you measure?</h5>' +
            '<p class="ff-lead">Press a button to see the reading. Take as few readings as ' +
            'you can and still be sure.' + (o.about ? ' ' + o.about : '') + '</p>' +
            '<div class="ff-probes' + (o.notes === 'after' ? '' : ' ff-noted') + '">' + probeBtns + '</div>' +
            '<div class="ff-said" aria-live="polite"></div>' +
            '<h5 class="ff-sub">What is the cause?</h5>' +
            '<div class="ff-causes">' + causeOpts + '</div>' +
            '<div class="ff-actions">' +
                '<button type="button" class="ff-commit primary">Check my answer</button>' +
                '<button type="button" class="ff-again"' +
                    (this.used.length || this.wrong.length || (st.solved && !st.again) ? '' : ' hidden') +
                    '>Start again</button>' +
            '</div>' +
            '<div class="ff-verdict" aria-live="polite"></div>';

        this.host.querySelectorAll('.ff-probe').forEach(function (b) {
            b.addEventListener('click', function () {
                self.takeReading(parseInt(b.getAttribute('data-probe'), 10), b);
            });
        });
        var commitBtn = this.host.querySelector('.ff-commit'), verdict = this.host.querySelector('.ff-verdict');
        commitBtn.addEventListener('click', function () { self.commit(); show(commitBtn, verdict); });
        this.host.querySelector('.ff-again')
            .addEventListener('click', function () { self.startAgain(); });

        // What the reader did on an earlier visit.
        this.used.forEach(function (i) { self.showReading(i); });
        this.wrong.forEach(function (i) { self.markTried(i); });
        if (st.solved && !st.again) {
            var right = (o.causes || []).findIndex(function (c) { return c.correct; });
            if (right >= 0) this.showVerdict(right);
        }
    };

    FaultFindWidget.prototype.takeReading = function (i) {
        if (this.used.indexOf(i) !== -1) return;
        // Once the answer is shown, every reading is on the page. A look at one more does not count.
        if (this.done) {
            if (!this.host.querySelector('.ff-probe[data-probe="' + i + '"]').classList.contains('ff-taken')) this.showReading(i, true);
            return;
        }
        this.used.push(i);
        this.showReading(i, true);
        this.save();
        // The text under a wrong answer covers the new reading too.
        if (this.last != null) this.showVerdict(this.last);
    };

    // `aloud` is for a reading that was just taken. A screen reader says it, but not the readings of an earlier visit.
    FaultFindWidget.prototype.showReading = function (i, aloud) {
        var p = this.o.probes[i], noted = p.note && this.o.notes !== 'after', btn = this.host.querySelector('.ff-probe[data-probe="' + i + '"]');
        // Not `disabled`: that would throw a keyboard reader back to the top of the page.
        btn.setAttribute('aria-disabled', 'true');
        btn.classList.add('ff-taken');
        if (noted) {
            var note = this.host.querySelector('.ff-reading-note[data-note="' + i + '"]'); note.hidden = false;
            if (aloud) show(btn, note);
        }
        if (aloud) this.host.querySelector('.ff-said').innerHTML = p.label + ': ' + p.reading + '. ' +
            (p.healthy ? 'Working circuit: ' + p.healthy + '. ' : '') + (noted ? p.note : '');
    };

    FaultFindWidget.prototype.markTried = function (i) {
        var radio = this.host.querySelector('.ff-cause input[value="' + i + '"]');
        radio.checked = false;
        radio.disabled = true;
        radio.parentNode.classList.add('ff-tried');
    };

    // Clears the readings and the tries. The badge stays: the fault was found once.
    FaultFindWidget.prototype.startAgain = function () {
        this.state.used = [];
        this.state.wrong = [];
        this.state.again = true;
        saveState('fault:' + this.id, this.state);
        this.render();
        this.host.querySelector('.ff-probe').focus();
    };

    FaultFindWidget.prototype.commit = function () {
        var o = this.o;
        var picked = this.host.querySelector('input[name="ff-' + this.id + '"]:checked');
        var box = this.host.querySelector('.ff-verdict');

        if (!picked) {
            box.innerHTML = '<div class="ff-msg ff-none">Choose a cause first.</div>';
            return;
        }

        var i = parseInt(picked.value, 10);
        if (o.causes[i].correct) {
            if (this.done) return;
            // The badge shows the latest run, as the text below it does.
            this.state.probesUsed = this.used.length;
            if (!this.state.solved) {
                this.state.solved = true;
                this.state.at = new Date().toISOString().slice(0, 10);
            }
            this.state.again = false;
        } else {
            this.wrong.push(i);
            this.markTried(i);
        }
        this.save();
        this.showVerdict(i);
    };

    FaultFindWidget.prototype.showVerdict = function (i) {
        var o = this.o, self = this;
        var box = this.host.querySelector('.ff-verdict');
        var chosen = o.causes[i];
        var right = !!chosen.correct;
        var n = this.used.length;
        this.done = right;
        this.last = right ? null : i;

        if (right) {
            // The answer is on the page now, so there is nothing left to choose.
            this.host.querySelectorAll('.ff-cause input').forEach(function (radio) {
                radio.checked = Number(radio.value) === i;
                radio.disabled = true;
            });
            this.host.querySelectorAll('.ff-cause')[i].classList.add('ff-found');
            var b = this.host.querySelector('.ff-badge');
            if (!b) {
                b = document.createElement('span');
                b.className = 'ff-badge';
                this.host.querySelector('.ff-head').appendChild(b);
            }
            // Not n: a record of the first version holds the count, but no list of readings.
            b.textContent = 'Solved with ' + readings(this.state.probesUsed);
        }

        // Every probe's meaning, taken or not: a lucky guess still has to see
        // the reasoning, and an unused probe is the more interesting lesson.
        // While the search goes on, notes:'after' explains only what was taken.
        var held = o.notes === 'after' && !right, unused = (o.probes || []).length - n;
        // With the right answer, the readings of the good order are explained above the others.
        var above = right ? placesOf(o.probes, (o.order || []).map(function (step) { return step.probe; })) : [];
        var rows = (o.probes || []).map(function (p, k) {
            var taken = self.used.indexOf(k) !== -1;
            if (held && !taken || above.indexOf(k) !== -1) return '';
            return '<div class="ff-why-row' + (taken ? ' ff-was-taken' : '') + '">' +
                   '<span class="ff-why-mark">' + (taken ? '&#9679;' : '&#9675;') + '</span>' +
                   '<div><strong>' + p.label + '</strong>: ' +
                   '<span class="mono">' + p.reading + '</span>' +
                   (p.note ? '<div class="ff-reading-note">' + p.note + '</div>' : '') +
                   '</div></div>';
        }).join('');

        box.innerHTML =
            (right
                ? '<div class="ff-msg ff-right"><strong>Right.</strong> ' + chosen.why + '</div>'
                : '<div class="ff-msg ff-wrong"><strong>Not this one.</strong> ' + chosen.why +
                  (held && !n ? ' You have not taken a reading yet. Take one and compare it with this.'
                              : ' Compare that with your readings, then choose again.') + '</div>') +
            (right ? this.orderHtml() : '') +
            (rows ? '<h5 class="ff-sub">' + (held ? 'What your readings tell you' : above.length ? 'What the other readings tell you' : 'What each reading tells you') + '</h5>' +
                    '<div class="ff-whys">' + rows + '</div>' : '') +
            (held && n && unused ? '<p class="ff-lead">There ' + (unused === 1 ? 'is one reading' : 'are ' + unused + ' readings') + ' that you have not taken yet.</p>' : '') +
            (right && o.lesson ? '<div class="ff-lesson">' + o.lesson + '</div>' : '');

        this.host.classList.toggle('ff-solved', right || this.state.solved);
    };

    // A good order of measurements, and how the reader's own number compares with it.
    FaultFindWidget.prototype.orderHtml = function () {
        var o = this.o, order = o.order || [], n = this.used.length;
        if (!order.length) return '';
        var count = ['', 'One reading is', 'Two readings are', 'Three readings are', 'Four readings are'][order.length] || order.length + ' readings are';
        return '<h5 class="ff-sub">' + count + ' enough, if ' + (order.length === 1 ? 'it is the right one' : 'they are the right ones') + '</h5>' +
            '<p class="ff-lead">You took ' + readings(n) + '.' +
            (n < order.length ? ' That cannot rule out every other cause.' : '') + '</p>' +
            '<ol class="ff-order">' + order.map(function (step) {
                var p = o.probes[placesOf(o.probes, [step.probe])[0]];
                return '<li><strong>' + p.label + '</strong>: <span class="mono">' + p.reading + '</span>. ' + step.why + '</li>';
            }).join('') + '</ol>';
    };

    FaultFindWidget.completed = function () {
        var out = [];
        try {
            var keys = window.CourseStorage.keys();
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                if (k && k.indexOf('design:fault:') === 0) {
                    var s = loadState(k.slice(7));
                    if (s.solved) out.push({ id: k.slice(13), at: s.at || null,
                                             probesUsed: s.probesUsed });
                }
            }
        } catch (e) { /* ignore */ }
        return out;
    };

    window.FaultFindWidget = FaultFindWidget;
})();
