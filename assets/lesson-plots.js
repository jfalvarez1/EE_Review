/**
 * Responsive plots for course figures. The lesson supplies its calculated
 * paths, samples and readouts. Keep those in lesson units until layout, then
 * typeset in screen pixels and draw the vector paths directly at device DPR.
 * No bitmap stretching. No global changes for new, unregistered canvases.
 */
(function (win) {
    'use strict';
    const titles = {
        "1-1-ia-canvas": "Source loading",
        "1-1-lab-loading-canvas": "Jumper and loaded output",
        "1-2-oa-canvas": "Inverting and noninverting gain",
        "1-3-bode-canvas": "Slope vs frequency",
        "1-3-diff-canvas": "Differentiator",
        "1-3-int-canvas": "Integrator",
        "1-3-wavegen-canvas": "Triangle and square waves",
        "1-4-bw-canvas": "Open and closed loop",
        "1-4-miller-canvas": "Miller compensation",
        "1-4-sr-canvas": "Slew-rate limiting",
        "1-5-dc-canvas": "Output error contributions",
        "1-5-temp-sweep-canvas": "Offset drift",
        "1-6-psrr-freq-canvas": "Supply rejection",
        "1-7-ds-canvas": "Output error budget",
        "1-8-bode-canvas": "Loop gain and phase",
        "1-9-temp-bias-canvas": "Input bias drift",
        "1-10-loadline-canvas": "Driving a load",
        "1-15-bw-comparison-canvas": "Bandwidth vs gain",
        "1-16-cost-perf-canvas": "Price and performance",
        "1-16-noise-vs-rsource-canvas": "Input noise vs source resistance",
        "2-1-tia-canvas": "Transimpedance and noise gain",
        "2-2-cmrr-freq-canvas": "Common-mode rejection",
        "2-3-filt-canvas": "Filter response",
        "2-3-step-canvas": "Step response",
        "2-4-cmp-canvas": "Comparator thresholds",
        "2-5-pk-canvas": "Peak detector",
        "2-6-log-canvas": "Log amplifier",
        "2-8-sh-canvas": "Acquisition and droop",
        "2-9-v2i-canvas": "Compliance limit",
        "2-10-win-canvas": "Window comparator",
        "2-11-wien-canvas": "Wien bridge output",
        "2-13-mult-canvas": "Analog multiplier",
        "2-16-nb-canvas": "Output noise power",
        "3-3-bd-canvas": "Magnitude and phase",
        "3-3-pm-canvas": "Loop gain and step response",
        "3-4-bode-example-canvas": "First-order response",
        "3-4-margins-canvas": "Loop crossover",
        "3-4-stability-bode-canvas": "Phase margin",
        "3-4-step-response-canvas": "Step response vs phase margin",
        "3-5-compensation-canvas": "Compensation networks",
        "3-5-dominant-pole-canvas": "Dominant pole",
        "3-6-miller-bode-canvas": "Pole splitting",
        "3-6-pole-zero-canvas": "Pole and zero locations",
        "3-7-cap-load-canvas": "Capacitive loading",
        "3-7-rlc-load-canvas": "Load impedance",
        "3-8-buck-bode-canvas": "Buck converter plant",
        "3-8-comp-bode-canvas": "Compensated loop",
        "3-9-encirclement-canvas": "Encirclement of −1",
        "3-9-nyquist-canvas": "Nyquist plane",
        "3-9-nyquist-margins-canvas": "Distance to instability",
        "3-10-damping-lines-canvas": "Constant damping ratio",
        "3-10-root-locus-canvas": "Closed-loop roots",
        "3-10-zero-effect-canvas": "Effect of a zero",
        "4-1-pn-canvas": "Diode current vs voltage",
        "4-2-rc-canvas": "Full-wave ripple",
        "5-1-beta-ic-canvas": "Current gain",
        "5-1-early-canvas": "Early effect",
        "5-1-em-canvas": "Collector current",
        "5-2-ds-canvas": "Tangent and actual current",
        "5-2-ss-canvas": "Small-signal parameters",
        "5-3-ft-vs-ic": "Transition frequency",
        "5-3-hf-bode": "High-frequency gain",
        "5-4-cs-canvas": "Cascode bandwidth",
        "5-4-ml-canvas": "Miller approximation",
        "5-5-beta-sensitivity-canvas": "Bias sensitivity",
        "5-5-loadline-canvas": "DC load line",
        "5-6-ce-canvas": "Common-emitter stage",
        "5-6-loadline-canvas": "Collector load line",
        "5-6-miller-canvas": "Miller roll-off",
        "5-7-crossover-canvas": "Crossover distortion",
        "5-7-zout-freq-canvas": "Emitter follower impedance",
        "5-8-freq-response-canvas": "CE and CB bandwidth",
        "5-8-zin-match-canvas": "Input matching",
        "5-9-power-canvas": "Switching losses",
        "5-10-cb-canvas": "Loaded voltage gain",
        "5-10-cc-canvas": "Cascode output resistance",
        "5-11-dp-canvas": "Current steering",
        "5-12-cm-canvas": "Mirror output current",
        "5-12-cmp-canvas": "Mirror accuracy",
        "5-13-al-canvas": "Gain and headroom",
        "5-13-am-canvas": "Output bias point",
        "5-15-bode-canvas": "Band edges",
        "5-15-ft-canvas": "Current gain roll-off",
        "5-15-gbw-canvas": "Gain–bandwidth tradeoff",
        "5-16-dist-canvas": "Nonlinear response",
        "5-18-vbe-temp-canvas": "Base–emitter drift",
        "5-23-ef-zout": "Emitter follower response",
        "5-24-wb-bode": "Inductive peaking",
        "5-25-lc-beta-curve": "Low-current gain",
        "5-26-hc-ft-curve": "High-current roll-off",
        "5-27-spice-params-canvas": "Small-signal slope",
        "5-30-gm-comparison-canvas": "Transconductance",
        "5-35-runaway-canvas": "Thermal equilibrium",
        "5-35-soa-canvas": "Safe operating area",
        "5-35-thermal-canvas": "Thermal path",
        "5-35-transient-canvas": "Pulsed operation",
        "5-36-bt-canvas": "Forced current gain",
        "5-36-th-canvas": "Thermal derating",
        "5-39-cm-canvas": "Mirror error budget",
        "6-1-iv-family-canvas": "Output characteristics",
        "6-1-mos-canvas": "Drain current",
        "6-2-gm-canvas": "Transconductance",
        "6-3-cs-canvas": "Threshold sensitivity",
        "6-4-sf-canvas": "Follower gain",
        "6-5-cg-canvas": "Input impedance",
        "6-6-sq-canvas": "Square-law limits",
        "6-8-cs-canvas": "Common-source stage",
        "6-10-m5l10-vtc": "Inverter transfer",
        "6-12-qg-curve-canvas": "Gate charge",
        "6-12-sw-canvas": "Switching waveforms",
        "7-1-classa-canvas": "Class A swing",
        "7-2-classab-canvas": "Push-pull crossover",
        "7-3-rro-canvas": "Output headroom",
        "7-4-prot-canvas": "Overload response",
        "9-1-lc-canvas": "LC tank response",
        "9-2-wien-canvas": "Wien bridge output",
        "9-3-xtal-canvas": "Crystal reactance",
        "9-4-555-canvas": "Timer waveforms",
        "9-5-schmitt-canvas": "Schmitt trigger",
        "10-1-alias-canvas": "Sampling and aliasing",
        "10-1-coupling-canvas": "Input coupling",
        "10-1-cursor-canvas": "Cursor measurements",
        "10-1-gnd-canvas": "Ground lead ringing",
        "10-1-rt-canvas": "Rise time",
        "10-1-rt-error-canvas": "Rise time error",
        "10-1-scope-canvas": "Oscilloscope",
        "10-1-trigger-canvas": "Trigger position",
        "10-2-cap-derating-canvas": "Capacitor voltage bias",
        "10-2-pwr-derating-canvas": "Power derating",
        "10-2-tempco-canvas": "Resistor drift",
        "11-1-gbw-canvas": "Gain and bandwidth",
        "11-2-pwr-canvas": "Power by stage",
        "11-3-cost-canvas": "Component cost",
        "11-4-sys-canvas": "System error budget",
        "12-1-gm-re-canvas": "Small-signal slope",
        "12-2-gbw-canvas": "Amplifier bandwidth",
        "12-3-mosfet-iv-canvas": "Drain current",
        "12-4-i2c-risetime-canvas": "Bus rise time",
        "12-4-spi-timing-canvas": "SPI timing",
        "12-6-buck-efficiency-canvas": "Conversion efficiency",
        "12-7-lc-resonance-canvas": "LC resonance",
        "12-8-adc-transfer-canvas": "Quantizer transfer",
        "12-8-sampling-canvas": "Sampling",
        "12-9-thermal-canvas": "Junction temperature",
        "12-10-filter-atten-canvas": "Filter rejection",
        "12-11-bjt-canvas": "Bias and load line",
        "12-11-bjt-regions-canvas": "Transistor regions",
        "12-12-mos-canvas": "Gate charge",
        "12-13-opamp-canvas": "Amplifier response",
        "13-15-ci-canvas": "Coupled inductor currents",
        "14-1-dec-canvas": "Decoupling network",
        "14-2-fb-canvas": "Ferrite bead impedance",
        "14-3-adc-placement-canvas": "Mixed-signal placement",
        "14-3-gnd-canvas": "Signal and return",
        "14-4-boost-canvas": "Boost switching cycle",
        "14-6-fb-canvas": "Flyback currents",
        "14-7-filt-canvas": "Output filter",
        "14-8-ss-canvas": "Soft start",
        "14-9-cl-canvas": "Current limiting",
        "14-10-seq-canvas": "Supply sequence",
        "14-10-seq-methods-canvas": "Sequencing methods",
        "14-12-dis-canvas": "Discharge curve",
        "14-13-sq-canvas": "Rail overlap",
        "15-1-fg-algorithms-canvas": "Estimating charge",
        "15-1-fg-canvas": "Charge estimates",
        "15-2-bal-canvas": "Cell spread",
        "15-2-bal-equations-canvas": "Balancing energy",
        "15-3-prot-canvas": "Protection state",
        "15-5-decision-matrix-canvas": "Choosing a chemistry",
        "15-5-radar-canvas": "Chemistry tradeoffs",
        "15-5-recommend-canvas": "Application fit",
        "15-5-temp-canvas": "Capacity vs temperature",
        "15-6-balance-canvas": "Balancing states",
        "15-6-bms-arch-canvas": "Battery management",
        "15-6-bms-canvas": "Pack monitor",
        "15-6-fuelgauge-canvas": "Charge accounting",
        "15-6-prot-canvas": "Protection windows",
        "15-6-smbus-canvas": "Battery communication",
        "15-7-pk-canvas": "Pack discharge",
        "16-1-audio-canvas": "Audio passband",
        "16-2-hp-canvas": "Headphone drive",
        "16-3-pre-canvas": "Noise contributions",
        "16-4-pwd-canvas": "Pulse-width modulation",
        "17-1-dac-canvas": "DAC output",
        "17-2-adc-canvas": "Quantized signal",
        "17-3-sh-canvas": "Sample acquisition",
        "17-4-sd-canvas": "Noise shaping",
        "17-16-dnl-canvas": "Code linearity",
        "17-16-histogram-method-canvas": "Measuring linearity",
        "17-16-math-definitions-canvas": "Step size and linearity",
        "17-17-arch-canvas": "Converter mismatch",
        "17-17-arch-deep-dive-canvas": "Converter architecture",
        "17-18-test-canvas": "Histogram and DNL",
        "19-11-gd-canvas": "Gate drive",
        "27-0-ac-canvas": "Voltage, current and power",
        "27-0-pf-canvas": "Power-factor correction",
        "27-2-tl-canvas": "Line loadability",
        "27-4-sc-canvas": "Fault current",
        "27-5-pa-canvas": "Power angle",
        "27-5-pv-canvas": "Voltage stability",
        "27-6-sw-canvas": "Trip response",
        "27-7-oc-canvas": "Relay coordination",
        "27-8-rx-canvas": "Impedance zones",
        "27-11-elcc-canvas": "Peak contribution",
        "27-12-uri-canvas": "Frequency event",
        "27-13-corr-canvas": "Transmission corridor",
        "27-14-af-canvas": "Arc-flash example",
        "27-14-mad-canvas": "Approach distances",
        "27-15-cd-canvas": "Conductor ampacity",
        "27-16-sg-canvas": "Sag and clearance",
        "27-19-ms-canvas": "Meter test conditions",
        "28-2-cl-canvas": "Power and heat",
        "28-5-pa-canvas": "Output stage dissipation",
        "28-6-cd-canvas": "Reconstruction filter",
        "28-7-hp-canvas": "Headphone drive",
        "29-1-rc-canvas": "Return path",
        "29-2-st-canvas": "Layer stack",
        "29-3-im-canvas": "Controlled impedance",
        "29-4-cc-canvas": "Insulation spacing",
        "29-5-tw-canvas": "Width needed",
        "29-6-dc-canvas": "Decoupling impedance",
        "29-8-pdn-canvas": "Supply network",
        "30-1-ll-loss": "Loss components",
        "30-1-ll-eyeplot": "Received eye",
        "30-2-pm-eye": "Multilevel eye",
        "30-3-pw-canvas": "Power distribution",
        "30-4-eq-pulse": "Pulse response",
        "30-4-eq-sent": "Transmitted symbols",
        "30-4-eq-ffepulse": "Feed-forward equalization",
        "30-4-eq-gain": "Equalizer gain",
        "30-4-eq-ctlepulse": "Receiver equalization",
        "30-4-eq-steps": "Feedback decisions",
        "30-4-eq-eyeplot": "Equalized eye",
        "30-5-cb-decay": "Received swing",
        "30-5-cb-line": "Trace loss",
        "30-5-cb-level": "Signal and noise"
    };
    const scopeRange = (base, live) => Math.max(Math.abs(base), Math.abs(live)) || 1;
    const api = { titles, scopeRange, create };
    if (!win) { module.exports = api; return; }
    win.LessonPlots = api;
    const ink = '#e4edf8', muted = '#b6c8de', cyan = '#73e4ff', green = '#60e8b7', amber = '#ffc56a';
    const palette = [cyan, green, amber, '#c6a4ff', '#ff91a4', '#89baff'];
    const bg = '#0e1621', surface = '#152232', grid = '#2b3d51';
    const font = (px, weight = 500) => weight + ' ' + px + 'px ' + win.FigureQuality.siteFamilies();
    const number = id => Number(document.getElementById(id)?.value);
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const colorTable = new Map();
    function color(value, text = false) {
        if (typeof value !== 'string') return value;
        const key = value + text;
        if (colorTable.has(key)) return colorTable.get(key);
        const components = value.startsWith('#') ? value.slice(1).match(/../g).map(v => parseInt(v,16)) :
            (value.match(/[\d.]+/g) || []).map(Number);
        const [r,g,b,a=1] = components, max = Math.max(r,g,b), min = Math.min(r,g,b);
        let out = value;
        if (components.length >= 3) {
            if (!text && value==='#553333') return '#422836';
            if (!text && r===0 && g===20 && b===0 && a===.3) return '#0c1825';
            if (max-min < 38) {
                out = text ? (max > 218 && a >= .85 ? ink : muted) :
                    max < 80 && a > .65 ? grid : 'rgba(163,193,219,' + clamp(a,.18,.78) + ')';
            } else {
                // Compress neon primaries into the site's lighter channel colours.
                const rgb = [r,g,b].map(v => Math.round(76 + 166*v/max));
                out = 'rgba('+rgb.join(',')+','+(text ? 1 : a)+')';
            }
        }
        if (colorTable.size < 512) colorTable.set(key,out);
        return out;
    }

    // A small display list. A native context holds only drawing state and text
    // metrics. Geometry stays in Path2D objects, independent of the pixel grid.
    function create(canvas, paint) {
        const route = location.hash.match(/module-(\d+)\/lesson-(\d+)/);
        if (!route || !canvas.id || typeof OffscreenCanvas === 'undefined') return null;
        const key = [+route[1], +route[2], canvas.id].join('-');
        if (!titles[key]) return null;
        const pen = new OffscreenCanvas(1,1).getContext('2d');
        // One division and the center line, in physical units. Hold both through
        // a sweep so a changing amplitude cannot disappear into the grid.
        const divisions={
            '1-2-oa-canvas':[3.25,0], '1-3-int-canvas':[2.75,0],
            '1-3-diff-canvas':[2.75,0], '1-3-wavegen-canvas':[4,0],
            '1-4-sr-canvas':[2.75,0], '5-6-ce-canvas':[2.75,0],
            '13-15-ci-canvas':[75,50]
        };
        const state = {key, canvas, pen, paint, fixed:divisions[key], fit:false};
        if(state.fixed || ['5-11-dp-canvas','6-8-cs-canvas','7-1-classa-canvas',
            '14-4-boost-canvas','14-6-fb-canvas','17-2-adc-canvas','19-11-gd-canvas','27-0-ac-canvas'].includes(key)){
            const scale=document.createElement('button');
            scale.type='button';
            scale.className='plot-range';
            scale.setAttribute('aria-controls',canvas.id);
            scale.textContent='Auto fit';
            scale.title='Adjust vertical limits to see small signals';
            canvas.setAttribute('data-clear-navigation','');
            scale.setAttribute('data-clear-navigation','');
            scale.addEventListener('click',()=>{
                state.fit=!state.fit;
                scale.textContent=state.fit?'Use fixed scale':'Auto fit';
                scale.title=state.fit?'Restore the full vertical range':'Adjust vertical limits to see small signals';
                request();
            });
            canvas.after(scale);
        }
        canvas.style.setProperty('width','100%','important');
        canvas.style.setProperty('min-width','0','important');
        canvas.style.setProperty('max-width','100%','important');
        canvas.style.setProperty('max-height','none','important');
        canvas.style.display = 'block';
        canvas.style.border = 'none';
        canvas.style.borderRadius = '10px';
        canvas.setAttribute('role','img');
        let path, length, ends, dot, queued = false, clip = [];
        const clips = [];
        function reset() {
            state.paths = []; state.labels = []; state.scope = null; ends = [];
            path = new Path2D(); length = 0;
        }
        reset();
        function request() {
            if (queued) return;
            queued = true;
            queueMicrotask(() => {
                queued = false;
                if (canvas.isConnected && canvas.clientWidth && (state.paths.length || state.labels.length)) layout(state);
            });
        }
        function record(shape, filled, count, rect) {
            state.paths.push({order:state.paths.length, shape, filled, count, rect, clip, dot:!rect && count===1 ? dot : null, ends:rect || (count<=3?ends:null), transform:pen.getTransform(),
                style:filled ? pen.fillStyle : pen.strokeStyle, alpha:pen.globalAlpha,
                dash:pen.getLineDash(), width:pen.lineWidth});
            request();
        }
        function covers(x,y,w,h) {
            return x<=0 && y<=0 && w>=canvas.width && h>=canvas.height && pen.getTransform().isIdentity;
        }
        const methods = {
            canvas,
            save() { pen.save(); clips.push(clip); },
            restore() { pen.restore(); if (clips.length) clip = clips.pop(); },
            clip() { const p = new Path2D(); p.addPath(path,pen.getTransform()); clip = [...clip,p]; },
            beginPath() { path = new Path2D(); length = 0; ends=[]; dot=null; },
            stroke(p) { record(p || path,false,length); },
            fill(p) { record(p instanceof Path2D ? p : path,true,length); },
            clearRect(x,y,w,h) {
                // The Schmitt display clears its input and output separately.
                // A new upper half starts a pair, the translated lower half
                // continues it. Retaining both frames would accumulate noise.
                if (covers(x,y,w,h) || (key==='9-5-schmitt-canvas' && covers(x,y,w,2*h))) reset();
            },
            fillRect(x,y,w,h) {
                if (covers(x,y,w,h)) { reset(); return; }
                const shape = new Path2D();
                shape.rect(x,y,w,h);
                record(shape,true,0,[x,y,w,h]);
            },
            strokeRect(x,y,w,h) {
                const shape = new Path2D();
                shape.rect(x,y,w,h);
                record(shape,false,0,[x,y,w,h]);
            },
            // The layout gives every label its own clear background.
            strokeText() {},
            fillText(value,x,y) {
                const t = String(value).trim();
                if (!t) return;
                const m = pen.getTransform(), p = m.transformPoint({x,y});
                if (key==='3-3-bd-canvas' && t==='magnitude, dB') state.phaseStart=state.paths.length;
                let c=color(pen.fillStyle,true), swatch=false;
                // Pair a short swatch with the adjacent legend entry. Retain
                // real plotted points and callouts on the coordinate plane.
                // Link plots stack key samples by translating the pen on
                // phones. The sample and label are in the same local frame.
                const previous=state.paths.at(-1);
                if (key.startsWith('30-') && y===27 && previous?.ends?.[1]===22 &&
                    (x-previous.ends[0]===22 || x-previous.ends[0]===32)) {
                    c=color(previous.style,true);
                    previous.legend=true;
                    swatch=true;
                }
                if (m.isIdentity && !/^[-+−.\d]/.test(t)) {
                    const symbol=state.paths.at(-1);
                    if (symbol?.ends && !symbol.legend && symbol.transform.isIdentity) {
                        const [a,b,u,v]=symbol.ends;
                        const dx=symbol.rect?u:u-a, dy=symbol.rect?v:v-b;
                        const small=symbol.rect ? dx>=6 && dx<=38 && dy>0 && dy<=18 :
                            symbol.count===2 && dx>=8 && dx<=40 && Math.abs(dy)<1;
                        if (small && x-a-dx>=0 && x-a-dx<=14 && Math.abs(y-b-dy/2)<10) {
                            symbol.legend=true;
                            swatch=true;
                            c=color(symbol.style,true);
                        }
                    }
                }
                state.labels.push({t,x:p.x,y:p.y,rot:Math.abs(m.b)>.5,align:pen.textAlign,c,swatch});
                request();
            },
            scopeSamples(traces,div,offset,dt,unit,label) {
                const samples = traces.map(t=>Array.from(t.samples));
                const next = {samples,div,offset,dt,unit,label,names:traces.map(t=>t.name)};
                if (!state.reference) state.reference = next;
                state.scope = next;
            }
        };
        for (const name of ['moveTo','lineTo','arc','ellipse','closePath','bezierCurveTo','quadraticCurveTo','rect','arcTo','roundRect']) {
            methods[name] = (...args) => {
                path[name](...args);
                // A small full circle marks a point. The layout keeps it round.
                dot = name==='arc' && !length && args[2]<=12 && Math.abs(args[4]-args[3])>=2*Math.PI-1e-6 ? args.slice(0,3) : null;
                if (length<3 && args.length>=2) ends.push(args[0],args[1]);
                length++;
            };
        }
        const context = new Proxy(pen,{
            get(target,name) {
                if (Object.hasOwn(methods,name)) return methods[name];
                const v = target[name];
                return typeof v === 'function' ? v.bind(target) : v;
            },
            set(target,name,value) {
                target[name] = name==='font' ? win.FigureQuality.fontFor(value) : value;
                return true;
            }
        });
        return {context,request,reset() { reset(); clips.length=0; clip=[]; pen.reset(); }};
    }

    // The label under these plots is a caption and names no axis.
    const captions = ['3-10-damping-lines-canvas','5-13-am-canvas','14-8-ss-canvas','27-14-mad-canvas'];

    // Layout primitives. Measure with the same typeface as the final surface.
    function layout(s) {
        const {key,canvas,pen} = s;
        const w = canvas.clientWidth, W = canvas.width, H = canvas.height;
        const pad = w < 400 ? 11 : 18, inner = w - 2*pad;
        const actions = [], alt = [];
        let top = 13;
        function measure(t,size=13,bold=500) {
            pen.save(); pen.font = font(size,bold);
            const width = pen.measureText(t).width;
            pen.restore(); return Math.ceil(width);
        }
        function text(t,x,y,c=ink,size=13,bold=500,align='left') {
            actions.push(ctx=>{
                ctx.font=font(size,bold); ctx.textAlign=align; ctx.textBaseline='middle';
                ctx.fillStyle=c; ctx.fillText(t,x,y);
            });
        }
        function box(x,y,width,height,c,r=6) {
            actions.push(ctx=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,width,height,r);ctx.fill();});
        }
        function wrap(t,width,size=13,bold=500) {
            const lines = [];
            let line = '';
            for (const word of win.AD.keepUnits(t.trim()).split(/[ \t\n]+/)) {
                const test = line ? line+' '+word : word;
                if (measure(test,size,bold)<=width) { line=test; continue; }
                if (line) lines.push(line);
                line = '';
                for (const ch of word) {
                    if (measure(line+ch,size,bold)>width) { lines.push(line); line=''; }
                    line+=ch;
                }
            }
            if (line) lines.push(line);
            return lines;
        }
        const title = titles[key];
        alt.push(title);
        const titleLines=wrap(title,inner-4,16,650);
        for(const line of titleLines){text(line,pad,top+10,ink,16,650);top+=21;}
        top+=9;
        // A bar in front of an entry shows the color of the line, dot or area that it names. Notes have no bar and stand below the entries with one.
        const barred=item=>item.bar ?? Boolean(item.c && (![ink,muted].includes(item.c) || /^(?:dash|dott)ed\b/i.test(item.t)));
        function keyRows(rows) {
            const named=rows.filter(item=>item.t);
            for(const part of [named.filter(barred),named.filter(item=>!barred(item))]) {
                let x=pad;
                for(const item of part) {
                    alt.push(item.t);
                    const lead=barred(item)?15:0, lines=wrap(item.t,inner-lead-2);
                    for(const line of lines) {
                        const width=measure(line)+lead+2;
                        if (x>pad && x+width>w-pad) { top+=21; x=pad; }
                        if (lead && line===lines[0]) box(x,top+7,9,4,item.c || cyan,2);
                        text(line,x+lead,top+9,lead?ink:muted);
                        x+=width+13;
                    }
                }
                if(x>pad) top+=26;
            }
        }
        // The title of the vertical axis stands above the plot, the title of the horizontal axis below it.
        function axisTitle(rows,arrow,name,place) {
            let x=pad;
            if(place && rows.length>1) {
                const spots=rows.map(item=>({t:arrow+' '+item.t,c:item.c||muted,at:place(item)})).map(v=>({...v,width:measure(v.t)}));
                for(const v of spots) v.x=clamp(pad+v.at-(name==='Horizontal'?v.width/2:0),pad,w-pad-v.width);
                spots.sort((a,b)=>a.x-b.x);
                if(spots.every((v,i)=>v.width<=inner && (!i || spots[i-1].x+spots[i-1].width+14<=v.x))) {
                    for(const v of spots) text(v.t,v.x,top+9,v.c);
                    for(const item of rows) alt.push(name+' axis: '+item.t);
                    top+=23;
                    return;
                }
            }
            for(const item of rows) {
                alt.push(name+' axis: '+item.t);
                for(const line of wrap(arrow+' '+item.t,inner)) {
                    const width=measure(line);
                    if (x>pad && x+width>w-pad) {top+=19;x=pad;}
                    text(line,x,top+9,item.c||muted);
                    x+=width+18;
                }
            }
            if(x>pad) top+=23;
        }
        function cards(rows) {
            const count=Math.min(rows.length,Math.max(1,Math.floor((inner+10)/285)));
            const cw=(inner-(count-1)*10)/count;
            for(let i=0;i<rows.length;i+=count) {
                const group=rows.slice(i,i+count).map(([head,...lines])=>({
                    head:wrap(head,cw-24,14,650),body:lines.flatMap(l=>wrap(l,cw-24))
                }));
                const height=Math.max(...group.map(v=>v.head.length*20+v.body.length*19))+24;
                group.forEach(({head,body},j)=>{
                    const x=pad+j*(cw+10);
                    box(x,top,cw,height,surface);
                    let y=top+19;
                    for (const line of head) {text(line,x+12,y,palette[(i+j)%palette.length],14,650);y+=20;}
                    for (const line of body) {text(line,x+12,y,ink);y+=19;}
                    alt.push(...head,...body);
                });
                top+=height+9;
            }
        }
        function graph(height,render) {
            const y=top;
            box(pad,y,inner,height,'#0a121c');
            actions.push(ctx=>{
                ctx.save(); ctx.translate(pad,y);
                ctx.beginPath();ctx.rect(0,0,inner,height);ctx.clip();
                ctx.lineJoin='round';ctx.lineCap='round';
                render(ctx,inner,height);
                ctx.restore();
            });
            top+=height+10;
        }
        function series(height,list) {
            graph(height,(ctx,width,h)=>{
                for (let axis=0;axis<2;axis++) {
                    const n=axis?8:10;
                    for(let i=0;i<=n;i++) {
                        ctx.beginPath();ctx.strokeStyle=i===n/2?'#476280':'#22354b';ctx.lineWidth=1;
                        ctx.moveTo(axis?0:width*i/n,axis?h*i/n:0);
                        ctx.lineTo(axis?width:width*i/n,axis?h*i/n:h);ctx.stroke();
                    }
                }
                for(const {points,c,dashed} of list) {
                    ctx.strokeStyle=c;ctx.lineWidth=dashed?1.5:2;
                    ctx.setLineDash(dashed?[5,5]:[]);
                    ctx.beginPath();points.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x*width,y*h));ctx.stroke();
                }
            });
        }
        function scope() {
            const a=s.scope,b=s.reference;
            const dt=a.dt||1;
            let [span,offset]=s.fixed||[scopeRange(a.div,b.div),a.offset];
            if(s.fit){
                // Include the original samples even when the live DC bias has shifted.
                let lo=Infinity,hi=-Infinity;
                for(const channel of [...a.samples,...b.samples]){
                    for(const v of channel){lo=Math.min(lo,v);hi=Math.max(hi,v);}
                }
                if(hi>lo){offset=(hi+lo)/2;span=(hi-lo)*1.12/8;}
            }
            const duration=dt;
            const paths=[],names=[];
            for(const [i,values] of a.samples.entries()){
                const orig=b.samples[i] || [];
                const different=b.dt!==a.dt || orig.length!==values.length || values.some((v,j)=>v!==orig[j]);
                const points=(arr,time)=>arr.map((v,j)=>[time*j/((arr.length-1)*duration),.5-(v-offset)/(8*span)]);
                if (different && orig.length && (b.dt||dt)/duration>=.15 && (b.dt||dt)/duration<=3) paths.push({points:points(orig,b.dt||dt),c:'#8fa5be',dashed:true});
                paths.push({points:points(values,dt),c:palette[i]});
                names.push({t:a.names[i]||'Channel '+(i+1),c:palette[i]});
            }
            if (paths.some(p=>p.dashed)) names.push({t:'Dashed · initial setting',c:'#8fa5be'});
            if (key==='1-2-oa-canvas' && 4*span>=12) {
                for(const voltage of [12,-12]) {
                    const y=.5-voltage/(8*span);
                    paths.push({points:[[0,y],[1,y]],c:amber,dashed:true});
                }
                names.push({t:'Amber · ±12 V rails',c:amber});
            }
            keyRows(names);
            series(w<460?190:255,paths.sort((a,b)=>Number(!!b.dashed)-Number(!!a.dashed)));
            const fmt=(v,u)=>win.AD.fmtUnit(v,u);
            keyRows([{t:'One square: '+fmt(span,a.unit)+' high'+(a.dt?', '+fmt(duration,'s')+' wide':'')},...(a.dt?[]:[{t:'Three cycles'}]),
                ...(offset?[{t:'Middle line: '+fmt(offset,a.unit)}]:[]),{t:a.label}]);
        }
        // Map the source plot rectangle onto the available column. Axis
        // positions follow the same transform as the series. Tick labels are
        // decimated by measured width, leaving the endpoints in place.
        const twoRows={
            '5-15-ft-canvas':[['|β| = βDC','-20 dB/decade','|β|, level at βDC and then −20 dB per decade']],
            '27-5-pa-canvas':[['unstable if','held here']],
            '27-6-sw-canvas':[['load shed','so far','Dashed red: at these frequencies relays shed load. The percentages are the totals so far']],
            '27-13-corr-canvas':[['6-conductor bundles,','about 150 ft tall'],['twin bundles, up to two','circuits, about 175 ft tall']],
            '27-14-mad-canvas':[['Closest approach to a live overhead line,','horizontal distances to scale']]
        };
        // These marks have little room on the canvas. The key says in full which mark is meant.
        const fullNames={
            '2-16-nb-canvas':{'TOTAL':'Gray bar: total'},
            '6-6-sq-canvas':{'2n·VT':'Dashed, left: 2n·VT','Vc':'Dashed, right: Vc'},
            '27-2-tl-canvas':{'SIL':'Dashed gray: 1 × SIL'},
            '27-12-uri-canvas':{'EEA3 · 1,000 MW shed':'First yellow dot: EEA3, 1,000 MW shed','low 59.302':'Red dot: lowest point, 59.302 Hz'},
            '27-14-mad-canvas':{'no closer than this':'Thick line down to the ground: no closer than this'},
            '3-3-bd-canvas':{'exact':'Magnitude, exact'},
            '3-3-pm-canvas':{'fc':'Dashed yellow: fc, where the loop gain is 1'},
            '5-2-ss-canvas':{'gm  A/V':'gm (A/V)','rπ  Ω':'rπ (Ω)','ro  Ω':'ro (Ω)','gm·ro':'Dashed yellow: gm·ro'},
            '5-4-ml-canvas':{'RHP zero':'Dashed yellow: right-half-plane zero, see section 4','Miller 1-pole':'Miller estimate, one pole'},
            '5-7-crossover-canvas':{'NPN on':'Upper red line: the NPN conducts above it','PNP on':'Lower red line: the PNP conducts below it'},
            '5-15-ft-canvas':{'fβ':'Dashed yellow: fβ, where |β| is 3 dB lower'},
            '5-15-bode-canvas':{'fL':'Dashed blue: fL','fH':'Dashed red: fH'},
            '5-15-gbw-canvas':{'Rs = 1 kΩ, Cπ = 20 pF, Cμ = 2 pF':'Gain with Rs = 1 kΩ, Cπ = 20 pF, Cμ = 2 pF'},
            '7-3-rro-canvas':{'Rail-to-Rail Output':'Rail-to-rail output: the bar and the wave run from VOL to VOH','Standard (Emitter Follower)':'Emitter follower: the bar and the wave run from VOL to VOH'}
        };
        // Lines and dots that nothing on the canvas names. The third word is 'solid' for a curve, 'line' for a straight line, 'dot' for a dot
        // and 'dots' for dots in the colors of their curves. The entry appears only while its line or dot is drawn.
        const gray='rgba(255,255,255,0.3)';
        const lineNames={
            '1-3-bode-canvas':[[gray,'Dashed gray: 0 dB, a gain of 1']],
            '1-5-temp-sweep-canvas':[[gray,'Dashed gray: room temperature, 25 °C']],
            '1-16-cost-perf-canvas':[['#4fc3f7','Dashed blue: each higher tier adds less performance']],
            '2-3-filt-canvas':[[gray,'Dashed gray: −3 dB'],['rgba(251,146,60,0.8)','Dashed orange: cutoff frequency fc']],
            '2-4-cmp-canvas':[['rgba(251,146,60,0.6)','Dashed orange: the thresholds VTH and VTL'],[gray,'Dashed gray: Vref']],
            '2-11-wien-canvas':[['rgba(251,113,133,0.5)','Dashed red: the limits set by the supply']],
            '3-3-bd-canvas':[['#6ee7ff','Phase, exact','solid'],['rgba(251,113,133,0.35)','Dashed red, upright: the poles'],['rgba(251,113,133,0.4)','Dashed red, level: −180°, the phase margin is measured from here'],['rgba(110,231,255,0.4)','Dashed blue: the zero']],
            '3-3-pm-canvas':[['rgba(255,255,255,0.25)','Dashed gray: final value']],
            '3-4-stability-bode-canvas':[[gray,'Dashed gray: 0 dB, a loop gain of 1'],['#ff5252','Dashed red: −180°, the phase margin is measured from here']],
            '3-4-step-response-canvas':[[gray,'Dashed gray: final value']],
            '3-5-dominant-pole-canvas':[['#ff6b6b','Dashed red: −180°, the phase margin is measured from here']],
            '3-5-compensation-canvas':[['#ff6b6b','Dashed red: −180°, the phase margin is measured from here']],
            '3-6-miller-bode-canvas':[['#ff6b6b','Dashed red, upright: a pole'],['#ff6b6b','Dashed red, level: −180°, the phase margin is measured from here']],
            '3-7-cap-load-canvas':[['#ff6b6b','Dashed red, level: −180°, the phase margin is measured from here']],
            '3-8-buck-bode-canvas':[['#ff6b6b','Dashed red, level: −180°']],
            '3-9-nyquist-canvas':[['#8196ac','Dashed gray: loop gain of magnitude 1'],['#fb7185','Red dot: the point −1','dot']],
            '3-9-nyquist-margins-canvas':[['#8196ac','Dashed gray: loop gain of magnitude 1'],['#fb7185','Red dot: the point −1','dot']],
            '3-9-encirclement-canvas':[['#fb7185','Dashed red: the ray where you count the crossings']],
            '5-1-em-canvas':[['#ffd700','IC = IS × exp(VBE ÷ VT)','solid']],
            '5-1-beta-ic-canvas':[['#ffd700','β of an example transistor','solid']],
            '5-2-ss-canvas':[[gray,'Dashed gray: the bias current you chose']],
            '5-5-loadline-canvas':[['#fbbf24','Load line','line'],['rgba(110,231,255,0.9)','Light blue curve: the base current you chose','solid'],['rgba(255,255,255,0.4)','Gray curves: 0.5, 1.5 and 2 times that current','solid']],
            '5-6-loadline-canvas':[['#6ee7ff','Light blue curve: the base current at Q','solid'],['rgba(255,255,255,0.4)','Gray curves: 0.5, 1.5 and 2 times that current, as far as they fit','solid']],
            '5-8-zin-match-canvas':[['#60a5fa','Zin = 26 mV ÷ IE','solid'],['#34d399','Dashed green: your target Zin and the IE it needs']],
            '4-1-pn-canvas':[['#ffd700','Yellow dot: the current you chose','dot']],
            '5-2-ds-canvas':[['rgba(255,255,255,0.85)','Dot: the bias point','dots']],
            '5-10-cc-canvas':[['#34d399','Dot: the ro1 you chose','dots']],
            '5-12-cm-canvas':[['rgba(251,113,133,0.8)','Dashed red: the output voltage you chose']],
            '5-13-am-canvas':[['rgba(52,211,153,0.5)','Dashed green: 0.3 V from each rail']],
            '5-15-gbw-canvas':[['#fbbf24','Dashed yellow: your gain and its bandwidth']],
            '5-27-spice-params-canvas':[['#ffd700','Dot: the current you chose','dots']],
            '5-36-th-canvas':[[gray,'Dashed gray: your ambient temperature and power']],
            '6-1-iv-family-canvas':[['rgba(251,113,133,0.95)','Pink dot: the VDS you chose, at VGS = 5 V','dot']],
            '6-2-gm-canvas':[['#00bfff','Dots: the current you chose','dots']],
            '6-3-cs-canvas':[['#00bfff','Dot: the threshold voltage you chose','dots']],
            '6-4-sf-canvas':[['#ffd700','Yellow dot: the RS you chose','dot']],
            '6-5-cg-canvas':[['#ffd700','Yellow dot: the bias current you chose','dot']],
            '6-6-sq-canvas':[['#ffd700','Yellow dot: the overdrive you chose','dot']],
            '7-3-rro-canvas':[[gray,'Dashed gray: VDD and GND']],
            '12-1-gm-re-canvas':[['#ffd700','Dots: the current you chose','dots']],
            '2-10-win-canvas':[['rgba(110,231,255,0.9)','Blue dot: your input voltage','dot']],
            '6-10-m5l10-vtc':[['#00bfff','Blue dot: your input voltage','dot']],
            '10-1-rt-error-canvas':[['#32cd32','Green dots: 3, 5 and 10 times the signal bandwidth','dot']],
            '12-9-thermal-canvas':['#32cd32','#ff6b6b'].map(c=>[c,'Dot: your power and the junction temperature it gives','dot']),
            '12-11-bjt-canvas':['#ff8399','#34d399','#b9cadd'].map(c=>[c,'Dot: the operating point','dot']),
            '27-15-cd-canvas':['#34d399','#fb7185'].map(c=>[c,'Dot: your ambient temperature','dot']),
            '10-1-scope-canvas':[['rgba(255,100,100,0.55)','Red arrow and dashed red line: trigger level']],
            '10-1-cursor-canvas':[['rgba(255,100,100,0.8)','X1 and X2: time cursors'],['rgba(100,200,255,0.8)','Y1 and Y2: voltage cursors']],
            '14-10-seq-canvas':[['#888888','Dashed gray: the next rail starts']],
            '17-17-arch-canvas':[['rgba(251,113,133,0.5)','Dashed red: the limits of ±1 LSB']],
            '27-6-sw-canvas':[[gray,'Dashed gray: 60 Hz, the frequency before the trip']],
            '27-12-uri-canvas':[[gray,'Dashed gray: 60 Hz']],
            '27-14-mad-canvas':[[gray,'Dashed gray: straight down from the power line (yellow dot)']],
            '30-5-cb-decay':[['#ffce71','Dashed yellow: what arrives at your loss']]
        };
        // Axes that the lesson's own drawing leaves without a name. The third item is a label of the drawing that the name replaces.
        const two=(top,bottom)=>[['up','Top: '+top],['up','Bottom: '+bottom]], hertz=['along','Frequency (Hz)'];
        const axisNames={
            '1-3-bode-canvas':[['up','Gain'],hertz],
            '1-4-bw-canvas':[['up','Gain (dB)'],hertz],
            '1-8-bode-canvas':[...two('loop gain (dB)','loop phase (degrees)'),['along','Frequency']],
            '2-5-pk-canvas':[['along','Time',/^Time →$/]],
            '2-10-win-canvas':[['up','Output voltage'],['along','Input voltage (V)']],
            '3-3-bd-canvas':[['up','Top: magnitude (dB)',/^magnitude, dB$/],['up','Bottom: phase',/^phase$/]],
            '3-3-pm-canvas':[['up','Loop gain |T| (dB)',/^loop gain \|T\|, dB$/],['up','Step response ÷ final value',/^closed-loop step response$/]],
            '3-4-bode-example-canvas':two('gain (dB)','phase'),
            '3-4-margins-canvas':two('loop gain','phase'),
            '3-4-stability-bode-canvas':two('loop gain','phase'),
            '3-5-dominant-pole-canvas':two('gain','phase'),
            '3-5-compensation-canvas':two('gain','phase'),
            '3-6-miller-bode-canvas':two('gain','phase'),
            '3-7-cap-load-canvas':two('gain','phase'),
            '3-7-rlc-load-canvas':[['up','Impedance |Z|'],['along','Frequency (Hz)',/^\|Z\| vs Frequency$/]],
            '3-8-buck-bode-canvas':two('gain','phase'),
            '3-8-comp-bode-canvas':[['up','Loop gain']],
            '4-1-pn-canvas':[['up','Diode current']],
            '4-2-rc-canvas':[['up','Voltage']],
            '5-2-ss-canvas':[['up','Value, in the unit of each line']],
            '5-3-hf-bode':[['up','Gain']],
            '5-4-ml-canvas':[['up','Gain']],
            '5-4-cs-canvas':[['up','Gain']],
            '5-10-cc-canvas':[['up','Output resistance of the cascode']],
            '5-35-thermal-canvas':[['up','Temperature']],
            '5-10-cb-canvas':[['up','Voltage gain']],
            '5-12-cm-canvas':[['up','Output current, 0.8 × Iref to 1.2 × Iref',/^Iout scale: .*$/],['along','Output voltage, 0 V to 10 V',/^Vout: 0 - 10 V$/]],
            '5-13-am-canvas':[['up','Voltage at the output',/^the output node$/]],
            '5-24-wb-bode':[['up','Relative gain (dB)']],
            '5-26-hc-ft-curve':[['up','Relative value']],
            '5-27-spice-params-canvas':[['up','gm (mS)',/^gm \(mS\)$/]],
            '5-36-th-canvas':[['up','Highest allowed power']],
            '6-2-gm-canvas':[['up','Transconductance gm']],
            '6-3-cs-canvas':[['up','Drain current ID']],
            '6-4-sf-canvas':[['up','Voltage gain']],
            '6-5-cg-canvas':[['up','Input impedance Zin']],
            '6-6-sq-canvas':[['up','Drain current ID']],
            '9-2-wien-canvas':[['along','Time',/^Time →$/]],
            '12-1-gm-re-canvas':[['up','gm (mS) and re (Ω)']],
            '12-2-gbw-canvas':[['up','Gain'],['along','Frequency (Hz)',/^Frequency \(Hz\)$/]],
            '12-7-lc-resonance-canvas':[['up','Resonant frequency (MHz)',/^Frequency \(MHz\)$/]],
            '14-7-filt-canvas':[['up','Gain',/^LC Filter Bode Plot$/]],
            '14-8-ss-canvas':[['up','Output voltage',/^Output Voltage$/],['up','Charging current',/^Charging Current$/],['along','Time, $1',/^Time (0 to .*)$/]],
            '14-10-seq-canvas':[['up','Voltage']],
            '15-1-fg-canvas':[['up','Open-circuit voltage',/^OCV vs SOC Curve$/],['along','State of charge',/^SOC$/]],
            '17-16-dnl-canvas':two('DNL (LSB)','INL (LSB)'),
            '17-18-test-canvas':two('hits per code','DNL (LSB)')
        };
        function chart(options={}) {
            const {x=0,y=0,dw=W,dh=H,ratio=false,tall=false,labels=s.labels,paths=s.paths,halves}=options;
            const numeric = /^[-+−×]?(?:\d|\.\d)[\d.,]*(?:e[-+]?\d+)?(?:\s*(?:[mkMGTµnp]?(?:s|A|V|W|F|Hz|Ω|S)?|dB|%|°C?|j|×))?$/i;
            const ticks=[],legend=[],used=new Set();
            for(const l of labels) {
                if (l.x<x-1 || l.x>x+dw+1 || l.y<y-1 || l.y>y+dh+1) continue;
                if (l.t===title || used.has(l.t+'@'+l.x+','+l.y)) continue;
                used.add(l.t+'@'+l.x+','+l.y);
                if (!l.rot && (numeric.test(l.t)||options.pins?.test(l.t)||
                    (key==='27-12-uri-canvas' && /^\d\d:\d\d$/.test(l.t)))) {
                    ticks.push(l);
                } else {
                    // Panels above each other repeat the name of their common axis. The lowest one stands under the plot.
                    const same=legend.findIndex(v=>v.t===l.t);
                    if(same<0) legend.push(l);
                    else if(/^Time \(/.test(l.t) && Math.abs(legend[same].x-l.x)<2 && l.y>legend[same].y) legend[same]=l;
                }
            }
            for(const l of legend) {
                const name=fullNames[key]?.[l.t];
                if(name) legend[legend.indexOf(l)]={...l,t:name};
            }
            for(const [style,t,kind='dashed'] of lineNames[key]||[]) {
                const c=color(style,true), here=p=>(p.ends||[]).every((v,i)=>i%2 ? v>=y-2 && v<=y+dh+2 : v>=x-2 && v<=x+dw+2);
                const spot=kind.startsWith('dot');
                const drawnAs=paths.find(p=>color(p.style,true)===c && (spot ? p.dot && p.filled && p.dot[0]>=x && p.dot[0]<=x+dw :
                    !p.filled && Boolean(p.dash?.length)===(kind==='dashed') && (kind!=='solid' || p.count>8) && here(p)));
                if(drawnAs) legend.push({t,c:kind==='dots'?muted:c,x:spot?drawnAs.dot[0]:x+dw/2,y:y+dh/2,align:'left'});
            }
            // On a narrow screen some lessons paint a sentence in two rows. In the key it is one entry.
            for(const [first,second,whole=first+' '+second] of twoRows[key]||[]) {
                const a=legend.findIndex(l=>l.t===first), b=legend.findIndex(l=>l.t===second);
                if(a>=0 && b>=0) {legend[a]={...legend[a],t:whole};legend.splice(b,1);}
            }
            // The totals of load shed stand so close together that some would be dropped as numbers.
            if(key==='27-12-uri-canvas') {
                const shed=ticks.filter(l=>/^\d+,\d{3}(?: MW)?$/.test(l.t)).sort((a,b)=>a.x-b.x);
                for(const l of shed) ticks.splice(ticks.indexOf(l),1);
                const amounts=shed.map(l=>l.t.replace(' MW',''));
                if(amounts.length) legend.push({...shed[0],t:(amounts.length>1?'The other yellow dots, left to right: ':'The other yellow dot: ')+
                    (amounts.length>1?amounts.slice(0,-1).join(', ')+' and '+amounts.at(-1):amounts[0])+' MW shed in total'});
            }
            const given={up:[],along:[]};
            for(const [axis,name,label] of axisNames[key]||[]) {
                const at=label ? legend.findIndex(l=>label.test(l.t)) : -1;
                if(label && at<0) continue;
                const old=label ? legend.splice(at,1)[0] : {x:axis==='up'?x:x+dw/2};
                given[axis].push({...old,t:label?old.t.replace(label,name):name,c:muted});
            }
            // A rotated label names the vertical axis, and so does a label with a unit in the top left corner.
            // A single label centred under the plot names the horizontal axis. Among several labels there, the one with a unit does.
            // A colored label names a trace and stays in the key.
            const unit=/\((?:[nµmkMG]?(?:V|A|s|Hz|W|Ω|S)|dB|°C|mm|log|%[^)]*)\)/;
            const foot=captions.includes(key) ? [] : legend.filter(l=>!l.rot && l.y>y+dh*.9), named=foot.filter(l=>unit.test(l.t));
            // Panels side by side have one gray name each, at the same height.
            const level=foot.filter(l=>[ink,muted].includes(l.c)).sort((a,b)=>a.x-b.x);
            const panels=level.length>1 && level.every((l,i)=>Math.abs(l.y-level[0].y)<3 && l.align==='center' && (!i || l.x-level[i-1].x>dw*.3));
            const along=given.along.length ? given.along : panels ? level : foot.length===1 && [ink,muted].includes(foot[0].c) && Math.abs(foot[0].x-x-dw/2)<dw*.2 ? foot : named.length===1 ? named : [];
            const turned=legend.filter(l=>l.rot), corner=legend.filter(l=>unit.test(l.t) && !/^(?:freq|time)/i.test(l.t) && l.x<x+Math.max(75,dw*.12) && l.y<y+dh*.15 && [ink,muted].includes(l.c));
            const down=given.up.length ? given.up : turned.length ? turned : corner.length===1 ? corner : [];
            for(const l of [...down,...along]) if(legend.includes(l)) legend.splice(legend.indexOf(l),1);
            const left=ticks.filter(l=>l.x<x+dw*.18 && l.align==='right');
            const axisW=left.length?Math.max(...left.map(l=>measure(l.t,12)))+4:0;
            const inset=Math.max(5,axisW-inner*.05);
            const width=inner-inset-12;
            const height=ratio ? Math.min(460,width*dh/dw) :
                clamp(width*dh/dw,tall?315:191,tall?480:347);
            const sx=ratio?height/dh:width/dw, sy=height/dh;
            const ox=inset+(width-sx*dw)/2-x*sx, oy=11-y*sy;
            axisTitle(down,'↑','Vertical',l=>ox+l.x*sx);
            const occupied=[];
            const placed=[];
            // The bits of a pattern stay complete. Their columns are narrower than the space that numbers need.
            const apart=(a,b)=>/^[01]$/.test(a) && /^[01]$/.test(b) ? 1 : 6;
            const ends = a=>Math.min(a.x-x,x+dw-a.x,a.y-y,y+dh-a.y);
            const spotX=(l,tw)=>clamp(ox+l.x*sx+(l.align==='right'?-tw/2:l.align==='left'?tw/2:0),tw/2+2,inner-tw/2-2);
            const spotY=l=>clamp(oy+l.y*sy-2,9,height+13);
            // The row of numbers under a plot moves down when its first number would cover the lowest one of the vertical axis.
            const drop=new Map(), rows=new Map();
            for(const l of ticks) if(l.align!=='right') rows.set(l.y,[...(rows.get(l.y)||[]),l]);
            for(const [at,row] of rows) {
                if(row.length<3) continue;
                let need=0;
                for(const l of ticks) {
                    const gap=spotY(row[0])-spotY(l), tw=measure(l.t,12);
                    if(l.y>=at || gap>=16 || gap<4) continue;
                    if(row.some(r=>{const rw=measure(r.t,12);return Math.abs(spotX(r,rw)-spotX(l,tw))<(rw+tw)/2+6;})) need=Math.max(need,16-gap);
                }
                if(need) for(const l of row) drop.set(l,need);
            }
            const extra=Math.max(0,...[...drop].map(([l,need])=>spotY(l)+need-height-13));
            for(const l of ticks.sort((a,b)=>ends(a)-ends(b))) {
                const tw=measure(l.t,12);
                if (tw>inner-6) {legend.push(l);continue;}
                const px=spotX(l,tw), py=spotY(l)+(drop.get(l)||0);
                if (occupied.some(([ax,ay,aw,at])=>Math.abs(ay-py)<16 && Math.abs(px-ax)<(aw+tw)/2+apart(at,l.t))) {
                    if (!numeric.test(l.t) && !legend.some(v=>v.t===l.t)) legend.push(l);
                    continue;
                }
                occupied.push([px,py,tw,l.t]);
                placed.push({px,py,tw,l});
            }
            graph(Math.ceil(height+extra)+22,(ctx,bw,bh)=>{
                ctx.save();
                ctx.translate(ox,oy);ctx.scale(sx,sy);
                ctx.beginPath();ctx.rect(x,y,dw,dh);ctx.clip();
                for (const a of paths) {
                    if (a.legend) continue;
                    // The framework's old 80-unit key is now in the caption.
                    if (key==='9-1-lc-canvas' && a.rect?.[2]===80 && a.rect[3]===48) continue;
                    ctx.save();
                    if (key==='3-3-bd-canvas' && a.count>50) {
                        const phase=a.order>s.phaseStart;
                        ctx.beginPath();ctx.rect(52,phase?258:24,W-72,phase?130:190);ctx.clip();
                    }
                    for (const p of a.clip) ctx.clip(p);
                    if (a.dot && !ratio) {
                        const at=a.transform.transformPoint({x:a.dot[0],y:a.dot[1]});
                        ctx.translate(at.x,at.y);ctx.scale(1/sx,1/sy);
                        ctx.globalAlpha=a.alpha;
                        ctx.beginPath();ctx.arc(0,0,clamp(a.dot[2]*Math.sqrt(sx*sy),3.5,6),0,2*Math.PI);
                        if (a.filled) {ctx.fillStyle=color(a.style);ctx.fill();}
                        else {ctx.strokeStyle=color(a.style);ctx.lineWidth=clamp(a.width,1.65,3);ctx.stroke();}
                        ctx.restore();continue;
                    }
                    const {a:xx,b,c,d,e,f}=a.transform;
                    ctx.transform(xx,b,c,d,e,f);
                    ctx.globalAlpha=a.alpha;
                    const style=color(a.style);
                    if(a.filled){
                        if (a.rect && Math.abs(a.rect[2])>.65*dw && Math.abs(a.rect[3])>.5*dh &&
                            /^#(?:000000|0d1117|1a1a2e|243142|001[0-9a-f]{3})$/i.test(a.style)) {ctx.restore();continue;}
                        if(a.rect && typeof a.style==='string' && /^#[0-9a-f]{6}$/i.test(a.style)) {
                            const rgb=a.style.slice(1).match(/../g).map(v=>parseInt(v,16));
                            if (Math.max(...rgb)<72 && Math.max(...rgb)-Math.min(...rgb)<35) {ctx.restore();continue;}
                        }
                        ctx.fillStyle=style;ctx.fill(a.shape);
                    } else {
                        ctx.strokeStyle=style;
                        const thin=a.width<=1 && a.count<4;
                        const projected=new Path2D();
                        projected.addPath(a.shape,new DOMMatrix([sx,0,0,sy,0,0]));
                        ctx.scale(1/sx,1/sy);
                        ctx.lineWidth=thin?1:clamp(a.width,1.65,3);
                        if(a.dash.length)ctx.setLineDash(a.dash.map(v=>clamp(v,2,8)));
                        ctx.stroke(projected);
                    }
                    ctx.restore();
                }
                ctx.restore();
                ctx.font=font(12);ctx.textAlign='center';ctx.textBaseline='middle';
                for (const {px,py,tw,l} of placed) {
                    // No wider than the letters. A wider box cuts the axis beside a number.
                    ctx.fillStyle='rgba(10,18,28,.88)';ctx.fillRect(px-tw/2,py-7,tw,14);
                    ctx.fillStyle=l.c;ctx.fillText(l.t,px,py);
                }
            });
            axisTitle(along,'→','Horizontal',l=>ox+l.x*sx);
            // Gray is also the color of the grid. A gray entry has a bar if the chart has a gray curve.
            // A sentence about a part of the plot names no curve.
            const beside=/^(?:Left|Right) of /;
            const drawn=new Set(paths.filter(p=>!p.legend).map(p=>color(p.style,true)));
            const grayCurve=paths.some(p=>!p.legend && !p.filled && p.count>8 && [ink,muted].includes(color(p.style,true)));
            const entries=legend.map(l=>({...l,bar:!beside.test(l.t) && (l.swatch || ([ink,muted].includes(l.c) ? grayCurve || /^(?:dash|dott)ed\b/i.test(l.t) : drawn.has(l.c)))}));
            // Two plots side by side that use the same colors need a key each.
            if(halves) for(const [i,name] of halves.entries()) { keyRows([{t:name}]); keyRows(entries.filter(l=>Number(l.x>=x+dw/2)===i)); }
            else keyRows(entries);
        }

        function bars(items, limit) {
            for(const [i,[name,value,fraction,c]] of items.entries()) {
                const h=measure(name)+measure(value)+14>inner?41:21;
                text(name,pad,top+9,ink);
                text(value,w-pad,top+h-12,c||palette[i%palette.length],13,650,'right');
                box(pad,top+h,inner,9,grid,4);
                if(fraction>0)box(pad,top+h,inner*clamp(fraction,0,1),9,c||palette[i%palette.length],4);
                if(limit)box(pad+inner*limit-1,top+h-4,2,17,ink,1);
                top+=h+22;
                alt.push(name+' '+value);
            }
        }
        const labels=s.labels.map(l=>l.t);
        if (s.scope) scope();
        else if (!special({key,labels,s,W,H,w,chart,cards,keyRows,bars,series,graph,axisTitle})) {
            const ratio=/3-(9|10)-|27-8-rx|15-5-radar|27-0-pf/.test(key);
            const tall=/^3-|^9-5|^17-1[68]|^27-0-ac|^30-/.test(key);
            chart({ratio,tall,pins:/^(?:[XYZ][123]|[σζω]|jω|Re|Im|Q|Z[123]|[fpz][012T]|V[LU]T|V[HL]I|π)$/});
        }
        const description=alt.join(' · ');
        if (canvas.getAttribute('aria-label')!==description) canvas.setAttribute('aria-label',description);
        s.paint(Math.ceil(top)+4,ctx=>{
            ctx.fillStyle=bg;ctx.fillRect(0,0,w,Math.ceil(top)+4);
            for(const step of actions) step(ctx);
        });
    }

    function special(view) {
        const {key,labels:t,W,H,w,chart,cards,keyRows,bars,series,graph,axisTitle,s}=view;
        const curve=(c,fn,dashed=false,n=600)=>({c,dashed,points:Array.from({length:n+1},(_,i)=>[i/n,fn(i/n)])});
        // names() stands right before the series() whose curves it names, in the same order. notes() is for everything else.
        const names=(...items)=>keyRows(items.map((v,i)=>({t:v,c:palette[i%palette.length]})));
        const notes=(...items)=>keyRows(items.map(t=>({t})));
        const fmt=(v,u)=>win.AD.fmtUnit(v,u);
        const sample=(id)=>Number(document.getElementById(id).defaultValue);
        const value=v=>parseFloat(String(v).replace(/,/g,''));
        const si=v=>value(v)*({n:1e-9,'µ':1e-6,u:1e-6,m:1e-3,k:1e3,M:1e6}[String(v).match(/[\d.]\s*([nµumkM])/u)?.[1]]||1);
        function compared(rows,minimum=0,limit=0) {
            const max=Math.max(minimum,...rows.map(r=>r[2]),1e-15);
            bars(rows.map(([label,reading,n])=>[label,reading,n/max]),limit/max);
        }
        function bus(nodes,signals,plane) {
            graph(plane?145:195,(ctx,width,h)=>{
                const bw=plane?Math.min(83,width/5.5):Math.min(78,width/4);
                const gap=(width-12-bw*nodes.length)/(nodes.length-1);
                ctx.font=font(13,600);ctx.textAlign='center';ctx.textBaseline='middle';
                nodes.forEach((node,i)=>{
                    const x=6+i*(bw+gap);
                    ctx.fillStyle=surface;ctx.strokeStyle=i===2?amber:cyan;
                    ctx.beginPath();ctx.roundRect(x,plane?22:15,bw,plane?39:h-30,5);ctx.fill();ctx.stroke();
                    ctx.fillStyle=ink;ctx.fillText(node,x+bw/2,plane?42:h/2);
                    if(plane && i>0){
                        ctx.strokeStyle=green;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-gap,42);ctx.lineTo(x,42);ctx.stroke();
                        ctx.beginPath();ctx.moveTo(x-5,38);ctx.lineTo(x,42);ctx.lineTo(x-5,46);ctx.stroke();
                    }
                });
                if (plane) {
                    ctx.fillStyle='#174538';ctx.fillRect(6,92,width-12,42);
                    ctx.fillStyle=green;ctx.fillText('Solid ground plane',width/2,113);
                    const center=6+2*(bw+gap)+bw/2;
                    for(const x of [center-10,center+10]) {ctx.fillRect(x-1,61,2,36);ctx.beginPath();ctx.arc(x,97,3,0,Math.PI*2);ctx.fill();}
                } else {
                    signals.concat('Ground').forEach((signal,i)=>{
                        const y=41+i*43;
                        ctx.fillStyle=palette[i];ctx.fillRect(bw+6,y,gap,2);
                        ctx.fillText(signal,width/2,y-12);
                    });
                }
            });
        }
        function tracks(rows,axis,high=145) {
            for(const [i,[name,full,live,base]] of rows.entries()){
                const c=palette[i];
                keyRows([{t:name,c},{t:full,c:muted}]);
                const paths=[curve(c,live)];
                if(base)paths.unshift(curve('#8fa5be',base,true));
                series(high,paths);
            }
            if(axis)keyRows([{t:axis,c:muted}]);
        }
        switch (key) {
        // Keyed views for diagrams, tables and multiple plot areas. These
        // use semantic rows and measured line breaks instead of a page of
        // small print scaled down to the width of a phone.
        case '2-16-nb-canvas': {
            chart();
            const fc=10**number('nb-bw'),order=number('nb-poles');
            const power=(x,f,n)=>.95-.9/(1+(10**(10*x-1)/f)**(2*n));
            names('Noise weighting · '+fmt(fc,'Hz')+' · order '+order,'100 kHz, one pole · dashed');
            series(158,[curve(green,x=>power(x,1e5,1),true),curve(cyan,x=>power(x,fc,order))]);
            keyRows([{t:'0.1 Hz to 1 GHz · one decade per division. Half power is on the center line. A shared Butterworth filter changes integrated noise, leaving the source fractions alone.'}]);
            break;
        }
        case '11-1-gbw-canvas': {
            chart();
            // Damping of a two-pole loop with no zeros, from its phase margin. The lesson's overshoot uses the same rule.
            const pm=number('gbw-margin')*Math.PI/180,z=Math.min(1,Math.sin(pm)/(2*Math.sqrt(Math.max(Math.cos(pm),1e-9)))),wn=2*Math.PI*number('gbw-gbw')*1e6/number('gbw-gain');
            const step=(x,d)=>{
                const u=16*x,v=Math.sqrt(1-d*d);
                return 1-Math.exp(-d*u)*(Math.cos(v*u)+(v?d*Math.sin(v*u)/v:u));
            };
            keyRows([{t:'Unit step · '+number('gbw-margin')+'°',c:cyan},{t:'60° reference · dashed',c:green},{t:'Dashed gray, level: final value 1',c:muted}]);
            series(157,[curve(muted,()=>.35,true),curve(green,x=>.95-.6*step(x,.612),true),curve(cyan,x=>.95-.6*step(x,z))]);
            keyRows([{t:'0 to '+fmt(16/wn,'s')+'. The step uses the same two-pole model as the overshoot number. The bandwidth estimate above uses one pole and leaves out ringing.'}]);
            break;
        }
        case '14-12-dis-canvas': {
            // The chosen E24 resistance is already calculated in the lesson.
            const fmt=(x,u)=>{const [f,p]=[[1e3,'k'],[1,''],[1e-3,'m'],[1e-6,'µ']].find(([f])=>x>=f*.9995)||[1e-6,'µ'];return Number((x/f).toPrecision(3))+' '+p+u;};
            const v=10**number('dis-v0'),c=10**number('dis-c')*1e-6;
            const target=number('dis-vf')/100,deadline=10**number('dis-t');
            const tau=si(document.getElementById('dis-r').textContent)*c;
            const ref=1.2,top=Math.max(1.5,2**Math.ceil(Math.log2(v*1.05)));
            const at=initial=>x=>1-initial*Math.exp(-x*1.6*deadline/tau)/top;
            // At 1.2 V the comparison hides under the main curve. Above 24 V it lies flat on the axis.
            const compare=Math.abs(v/ref-1)>.05&&v<20*ref;
            keyRows([{t:'Start '+fmt(v,'V'),c:cyan},...(compare?[{t:'For comparison: start at 1.2 V, dashed',c:green}]:[]),{t:'Target '+fmt(v*target,'V'),c:amber},{t:'Dashed gray, upright: the '+fmt(deadline,'s')+' deadline',c:muted}]);
            series(210,[curve(amber,()=>1-v*target/top,true),
                {c:muted,dashed:true,points:[[.625,0],[.625,1]]},
                ...(compare?[curve(green,at(ref),true)]:[]),curve(cyan,at(v))]);
            keyRows([{t:'Voltage from 0 to '+fmt(top,'V')+' · time from 0 to '+fmt(1.6*deadline,'s')+
                '. '+(compare?'Both curves use the same R and C. ':'')+'The vertical scale expands in steps.'}]);
            break;
        }
        case '27-0-pf-canvas': {
            chart({ratio:true});
            const p=1000*number('pf-p'),v=number('pf-v'),pf=number('pf-now');
            const before=p/(Math.sqrt(3)*v*pf),after=p/(Math.sqrt(3)*v*Math.max(pf,number('pf-tgt')));
            const base=100000/(Math.sqrt(3)*480*.7);
            notes('RMS line current · balanced three-phase load');
            compared([['Before correction',fmt(before,'A'),before],['After correction',fmt(after,'A'),after],
                ['100 kW · 480 V · PF 0.70',fmt(base,'A'),base]]);
            break;
        }
        case '28-5-pa-canvas': {
            chart();
            const freq=si(document.getElementById('pa-fc').textContent);
            const initial=1/(13+100)/(2*Math.PI*22*100e-12);
            const response=(f,x)=>.95-.9/Math.hypot(1,10**(3+5*x)/f);
            names('Small signal · '+fmt(freq,'Hz')+' corner','100 Ω and 100 pF · dashed');
            series(139,[curve(green,x=>response(initial,x),true),curve(cyan,x=>response(freq,x))]);
            keyRows([{t:'1 kHz to 100 MHz · two divisions per decade · linear gain relative to DC. A one-pole illustration only. Large steps can slew-limit.'}]);
            const ambient=number('pa-ta'),pairs=number('pa-n'),rail=value(document.getElementById('pa-rails').textContent.replace('±',''));
            const total=2*rail**2/(Math.PI**2*number('pa-rl'));
            const rise=1.5*total/(2*pairs);
            bars([['Ambient',ambient+' °C',ambient/150],
                ['Junction with ideal sink',(ambient+rise).toFixed(1)+' °C',(ambient+rise)/150]]);
            keyRows([{t:'Scale ends at 150 °C. Equal sharing and a sink held at ambient give a lower bound on junction temperature at peak dissipation.'}]);
            break;
        }
        case '28-6-cd-canvas': {
            chart();
            const load=number('cd-rl'),p=number('cd-p'),r=number('cd-rds')*.001;
            const loss=2*p*r/load,ref=2*50*.05/8;
            notes('Two-device conduction loss · RMS load current squared × 2R');
            compared([['Selected',fmt(loss,'W'),loss],['50 W · 8 Ω · 50 mΩ',fmt(ref,'W'),ref]]);
            const dt=number('cd-dt');
            names('High-side off','Low-side on after '+dt+' ns');
            series(96,[
                {c:cyan,points:[[0,.08],[.15,.08],[.15,.42],[1,.42]]},
                {c:green,points:[[0,.92],[.15+dt/200,.92],[.15+dt/200,.58],[1,.58]]}
            ]);
            keyRows([{t:'One transition over 200 ns. The gap between edges is dead time. The LC values are reselected for the load, keeping the design curve fixed.'}]);
            break;
        }
        case '28-7-hp-canvas': {
            chart();
            keyRows([{t:'The upper plot switches sensitivity conventions at 100 Ω, from dB/mW to dB/V. That jump is a change of examples. Check the actual unit on the datasheet.'}]);
            const z=10**number('hp-z'),r=number('hp-zout'),swing=number('hp-swing');
            const db=x=>20*Math.log10((z*x/(z*x+r))/(z/(z+r)));
            const span=Math.max(.5,Math.ceil(db(swing)*2)/2),end=(swing-1)/5;
            names('Change vs minimum impedance','Selected peak · '+db(swing).toFixed(2)+' dB');
            const points=Array.from({length:301},(_,i)=>i*end/300).map(x=>[x,.94-.88*db(1+5*x)/span]);
            series(148,[{c:cyan,points},{c:green,dashed:true,points:[[end,.03],[end,.97]]}]);
            keyRows([{t:'Impedance from '+fmt(z,'Ω')+' to '+fmt(6*z,'Ω')+' · 0 to '+span.toFixed(1)+' dB. The trace ends at the selected impedance ratio. A zero-ohm source gives no variation.'}]);
            break;
        }
        case '29-3-im-canvas': {
            chart();
            // Use the displayed total. Multiplying rounded ps/mm can add a picosecond.
            const reading=document.getElementById('im-tpd').textContent;
            const delay=Number(reading.match(/(\d+)\s+ps over/)[1]);
            // The incident and received voltages on a matched, lossless line.
            const edge=(x,ps)=>.94-.88*clamp((4000*x-150-ps)/200,0,1);
            names('Launched edge','Received · '+Math.round(delay)+' ps later');
            series(134,[curve(cyan,x=>edge(x,0),true),curve(green,x=>edge(x,delay))]);
            keyRows([{t:'0 to 4 ns · equal swing. A matched, lossless line delays the edge. Length alone does not change its characteristic impedance.'}]);
            break;
        }
        case '14-3-adc-placement-canvas':
            cards([['1   Analog side','Sensor → amplifier → ADC input. Keep the input and reference paths short.'],
                ['2   Converter boundary','The ADC changes an analog voltage into a digital word. Keep its input facing the sensor and its data pins facing the controller.'],
                ['3   Digital side','ADC data → controller → memory or I/O. Route clocks away from the input.'],
                ['4   Continuous return plane','AGND and DGND are analog and digital ground pins. Both connect locally to the same solid plane in this example. Follow the converter data sheet.']]);
            bus(['Sensor','Amp','ADC','MCU'],['Signal','Analog','Data'],true);
            break;
        case '14-10-seq-methods-canvas':
            cards([['Power good → enable','Rail 1 valid → enable rail 2 → rail 2 valid → enable rail 3. Include the power-good delay.'],
                ['Resistor and capacitor','Supply → RC delay → enable pin. Time depends on the enable threshold and part tolerances. A delay cannot confirm the upstream voltage.'],
                ['Supervisor','Rail → voltage detector → delayed enable. Check the release threshold and what happens on a brownout.'],
                ['Sequencer','Monitor each rail and drive individual enables. Set the start order, fault response and shutdown order.']]);
            keyRows([{t:'Illustrative starts in order, with each rail scaled to its own final value.'}]);
            series(140,[0,1,2].map(i=>curve(palette[i],x=>.86-.72*clamp((x-.05-.29*i)*6,0,1))));
            keyRows([1,2,3].map((n,i)=>({t:'Rail '+n,c:palette[i]})));
            break;
        case '15-1-fg-algorithms-canvas':
            cards([['Rested voltage → charge estimate','Open-circuit voltage (OCV) depends on chemistry and temperature. A load drops terminal voltage. A flat OCV curve gives a weak estimate.'],
                ['Current → charge change','Integrate current over time. With discharge positive, subtract that charge from the initial estimate. Sensor offset accumulates.'],
                ['Model → corrected estimate','Predict terminal voltage from charge, current and internal resistance. Compare it with the measured voltage.'],
                ['Combine the evidence','Start from a known state, count charge, then use rested voltage or a verified endpoint to correct drift. Update usable capacity as the cell ages.']]);
            break;
        case '15-2-bal-equations-canvas':
            cards([['Bleed path across one cell','Cell + → switch → resistor → cell −. While enabled, the path sees the cell voltage. The mismatch between two cells is a different quantity.'],
                ['Passive · heat','Rpath = Vcell / Ibleed. At 4.2 V and 0.10 A the entire path is 42 Ω and dissipates 0.42 W. Switch and wiring resistance share the drop.'],
                ['Time · charge to remove','t = ΔQ / Iavg. Bleeding 50 mAh at an average 100 mA takes 0.5 h. A voltage difference by itself does not give ΔQ.'],
                ['Active · transfer','Higher-energy cell → converter → receiving cell or pack. Delivered energy equals input energy times efficiency. The remainder becomes heat.']]);
            break;
        case '15-5-decision-matrix-canvas':
            cards([['Start with limits','Required energy = average power × run time. Check peak current, temperature, volume and mass before scoring.'],
                ['Energy and mass','Compare usable Wh/kg at the intended current. Account for packaging, protection and the allowable charge window.'],
                ['Power and runtime','Check pulse and continuous ratings separately. Estimate sag from current × internal resistance.'],
                ['Service life and cost','Compare delivered energy over life under the same temperature, discharge depth and end-of-life criterion.'],
                ['Choose a cell','Screen the actual cell data sheet and charger requirements. A chemistry score alone cannot qualify a pack.']]);
            break;
        case '15-6-balance-canvas':
            cards([['Idle → check direction','Discharging → balancing off. Charging → compare the highest and lowest cell voltages.'],
                ['Charging → balance','In this example, a spread above 10 mV starts balancing. The bleed path diverts some charge current from high cells.'],
                ['Balance → charging','Below 5 mV, stop balancing. Between 5 and 10 mV keep the previous state to prevent chatter.'],
                ['Any state → stop','A fault or end of charge overrides the balance request. Thresholds here illustrate the state machine.']]);
            break;
        case '15-6-bms-arch-canvas':
            cards([['Cells → monitor','The analog front end measures cell taps, a current shunt and temperature sensors.'],
                ['Monitor → controller','The battery management system (BMS) estimates charge, checks limits and selects cells for balancing.'],
                ['Controller → switches','Charge and discharge gates control the pack path. Bleed switches act across individual cells.'],
                ['Controller ↔ host','Report readings and alarms to the host over a supported interface such as SMBus or CAN.']]);
            break;
        case '15-6-fuelgauge-canvas':
            cards([['Sense → integrate','For positive discharge current, charge removed in Ah = Σ I × Δt in hours. Reverse the sign when charging.'],
                ['Integrate → state of charge','Subtract removed Ah divided by usable full capacity in Ah from the starting charge fraction.'],
                ['Correct → report','Use a rested voltage estimate or a confirmed full or empty event to correct drift. Loaded voltage alone is uncertain.'],
                ['Track usable capacity','Temperature, discharge rate and aging affect how much charge the pack can deliver.']]);
            break;
        case '15-6-smbus-canvas':
            keyRows([{t:'System Management Bus · example with a shared logic supply'}]);
            bus(['Host','Gauge'],['SMBDAT','SMBCLK','SMBALERT#'],false);
            cards([['Data and clock','SMBDAT carries data in both directions. The host clocks SMBCLK. Devices can pull a line low, and a pull-up resistor returns it high.'],
                ['Optional alert','SMBALERT# is active low. A device can request attention, then the host reads its status. Use compatible logic levels and a common return.']]);
            break;
        case '15-6-prot-canvas': {
            const uv=number('prot-uvp')/1000,ov=number('prot-ovp')/1000,oc=number('prot-ocp-d'),sc=number('prot-scp'),ot=number('prot-otp');
            const range=(a,b,c)=>[a+'',b+'',c];
            bars([range('Low voltage',uv+' V',uv/5),range('High voltage',ov+' V',ov/5)]);
            bars([range('Discharge limit',oc+' A',oc/200),range('Short circuit',sc+' A',sc/200),
                range('Overtemperature',ot+' °C',ot/80)]);
            cards([['Example trip settings','Full scales are 5 V, 200 A and 80 °C.',
                uv>=ov||oc>=sc?'Check threshold order before interpreting this example.':'The controller checks each limit separately.']]);
            break;
        }
        case '15-6-bms-canvas': {
            const cells=t.flatMap((v,i)=>/^Cell \d+$/.test(v)?[[v,t[i+1],parseFloat(t[i+1])/5]]:[]);
            bars(cells);
            keyRows([{t:'Each bar spans 0 to 5 V'},...t.filter(v=>v.includes(':')||/^(IDLE|CHARGING|DISCHARGING|[-\d.]+ A)$/.test(v)).map(v=>({t:v}))]);
            break;
        }
        case '15-3-prot-canvas': {
            const v=parseFloat(t[4]),i=parseFloat(t[9]),uv=number('prot-uvp'),ov=number('prot-ovp'),oc=number('prot-ocp');
            bars([['Cell · 0 to 4.5 V',t[4],v/4.5],['Current · 0 to 20 A',t[9],i/20]]);
            bars([['Low limit · 4.5 V scale',uv+' V',uv/4.5],['High limit · 4.5 V scale',ov+' V',ov/4.5],
                ['Trip current · 20 A scale',oc+' A',oc/20]]);
            cards([['Trip thresholds','Cell window '+uv+' to '+ov+' V. Overcurrent above '+oc+' A.'],
                ['Protection switches','Charge '+t[t.indexOf('CHG')+1]+' · discharge '+t[t.indexOf('DSG')+1],t.at(-1)]]);
            break;
        }
        case '15-2-bal-canvas': {
            const cells=t.flatMap((v,i)=>/^Cell \d+$/.test(v)?[[v,t[i-1],parseFloat(t[i-1])/4.5]]:[]);
            bars(cells);
            const spread=number('bal-imbalance'),active=spread>0 && document.getElementById('bal-method').value!=='none';
            bars([['Spread · 200 mV scale',spread+' mV',spread/200],
                ['Balance path · 500 mA scale',active?number('bal-current')+' mA':'Off',active?number('bal-current')/500:0]]);
            keyRows([{t:'Cell voltage · 0 to 4.5 V'},...t.slice(2*cells.length).filter(v=>!/Highest|Lowest/.test(v)).map(v=>({t:v}))]);
            break;
        }
        case '15-5-recommend-canvas': {
            const list=[];
            for (const [i,v] of t.entries()) if(/^Score/.test(v)) {
                const score=v.split(':').at(-1);
                list.push([t[i-1]+(t[i+1]?.includes('RECOMMENDED')?' ★':''),score,Number(score)/100]);
            }
            bars(list);keyRows([{t:'★ Highest illustrative score for these preferences'},
                {t:'Energy target '+number('req-energy')+' Wh sizes the pack separately from this ranking.'}]);
            break;
        }
        case '17-16-histogram-method-canvas':
            cards([['ADC · uniform ramp','Ramp → conditioning → analog-to-digital converter → code counter. Exclude clipped endpoints. Compare each count with the expected count for a uniform stimulus.'],
                ['Histogram → code width','DNL ≈ hits / expected hits − 1. An empty bin suggests a missing code. Check that the ramp crossed it and enough samples were captured.'],
                ['DAC · measure each step','Code source → digital-to-analog converter → settled voltage measurement. Sweep adjacent codes in both directions.'],
                ['Servo alternative','Compare output against a reference. Adjust the reference to find a null, record the value and repeat for the next code. Account for comparator offset and settling.']]);
            break;
        case '17-16-math-definitions-canvas':
            cards([['One ideal step','One least significant bit (LSB) sets the ideal interval. Compare a measured DAC step or ADC code width with it.'],
                ['Differential nonlinearity','DNL = actual interval / ideal interval − 1. A 1.25 LSB interval has DNL of +0.25 LSB.'],
                ['Integral nonlinearity','INL measures deviation from the chosen straight line in LSB. Specify endpoint or best-fit reference.'],
                ['What −1 LSB means','Zero ADC code width is a missing code. A zero DAC step is flat. A negative DAC step reverses direction and has DNL below −1 LSB.']]);
            break;
        case '17-17-arch-deep-dive-canvas':
            cards([['Successive approximation','Input → comparator → bit decisions → capacitor DAC → comparator. A large carry transition exposes capacitor mismatch.'],
                ['Resistor string','A selector reads ordered taps on a resistor ladder. Positive resistances maintain tap order. Switch and buffer errors can still affect the output.'],
                ['Segmented DAC','Combine thermometer-coded upper bits with binary lower bits. Check the step when one segment hands off to the next.'],
                ['Delta-sigma','Loop filter → quantizer → feedback DAC. A one-bit DAC has only two levels. Multibit element mismatch and the rest of the converter still matter.']]);
            break;
        case '12-11-bjt-regions-canvas':
            cards([['Cutoff','Neither junction is forward biased. Collector current is close to zero apart from leakage.'],
                ['Forward active','Base–emitter forward, base–collector reverse. Collector current is approximately current gain times base current.'],
                ['Saturation','Both junctions are forward biased. The load limits collector current. Use the specified on-state voltage at the intended drive.']]);
            break;

        case '1-1-ia-canvas':
        case '1-5-dc-canvas':
        case '5-39-cm-canvas': {
            const budget=key==='5-39-cm-canvas',start=budget?1:0;
            const count=budget?4:3;
            compared(Array.from({length:count},(_,i)=>{
                const a=start+2*i;
                const reading = t[a+1];
                return [t[a], reading, si(key === '1-1-ia-canvas' ? reading.replace(/^>/, '') : reading)];
            }),budget?6.5:key==='1-1-ia-canvas'?100:.01,budget?5:0);
            notes(t.at(-1));
            if(budget) keyRows([{t:'White line · '+t[0],c:ink,bar:true}]);
            break;
        }
        case '1-7-ds-canvas': {
            notes(t[0]);
            const rows=[];
            for(let i=1;i<t.length-2;i+=3)rows.push([t[i],t[i+1],t[i+2]]);
            cards([...rows,[t.at(-2),t.at(-1)]]);
            break;
        }
        case '1-16-cost-perf-canvas':
            chart({labels:s.labels.filter(l=>/^(?:Budget|Standard|Performance|Premium|Price tier \(relative\)|Performance Index)$/.test(l.t)),pins:/^(?:Budget|Standard|Performance|Premium)$/});
            cards([['Points from left to right',[...new Set(s.labels.filter(l=>/^(?:LM|TL|NE|OPA|AD)/.test(l.t)).sort((a,b)=>a.x-b.x).map(l=>l.t))].join(' → ')]]);
            break;
        case '11-2-pwr-canvas': {
            const p=number('pwr-vsupply')*number('pwr-ibias')*1e-6;
            const count=number('pwr-stages');
            compared([['One stage',fmt(p,'W'),p],[count+' stages',fmt(p*count,'W'),p*count]],.002);
            break;
        }
        case '11-3-cost-canvas': {
            const qty=number('cost-qty');
            const cost=t.map(v=>value(v.split('$').at(-1)));
            compared(t.slice(0,3).map((v,i)=>[v.split(':')[0],'$'+cost[i].toFixed(2),cost[i]]));
            notes('Per unit',qty+' units · $'+(cost[2]*qty).toFixed(2));
            break;
        }
        case '11-4-sys-canvas':
            compared(['Sensor','Amplifier','ADC','Reference'].map((label,i)=>{
                const v=number('sys-e'+(i+1));return [label,v+'%',v];
            }),1);
            notes(t.at(-1));
            break;
        case '16-3-pre-canvas': {
            notes('Input-referred noise · RMS');
            compared([0,1,2].map(i=>[t[i],t[i+3],si(t[i+3])]),5e-7);
            const g=number('pre-gain');
            const rms=Math.sqrt(((number('pre-en')*1e-9)**2+4*1.38e-23*300*number('pre-rsrc'))*number('pre-bw')*1000);
            const out=rms*10**(g/20);
            notes('Output RMS · flat voltage gain over the noise band');
            compared([['At '+g+' dB',fmt(out,'V'),out],['40 dB reference',fmt(rms*100,'V'),rms*100]]);
            break;
        }
        case '5-9-power-canvas': {
            const loss=['p-cond','p-switch','p-total'].map(id=>document.getElementById(id).textContent);
            bars(['Conduction','Switching','Total'].map((name,i)=>[name+' loss',loss[i],value(loss[i])/value(loss[2]),['#34d399','#fbbf24','#fb7185'][i]]));
            break;
        }
        case '17-1-dac-canvas':
            bars([['Output · 0 to 5 V',t[2],value(t[2])/5],['Reference',t[1],value(t[1])/5]]);
            notes(...t.slice(3));
            break;
        case '27-4-sc-canvas':
            compared(t.filter(v=>/^[\d.]+ pu$/.test(v)).map((v,i)=>[
                ['Three-phase','Line to ground','Line to line','Double line · phase','Double line · ground'][i],v,value(v)]));
            notes('Per unit on the selected base');
            break;
        case '27-19-ms-canvas':
            compared([0,3].map(i=>[t[i],t[i+2],value(t[i+2])]));
            cards([[t[0],t[1]],[t[3],t[4]],[t[6],t.slice(7).join(' ')]]);
            break;
        case '29-4-cc-canvas':
            compared([0,3,6].map(i=>[t[i],t[i+2],value(t[i+2])]));
            cards([[t[0],t[1]],[t[3],t[4]],[t[6],t[7]]]);
            notes(...t.slice(9));
            break;
        case '14-4-boost-canvas':
        case '14-6-fb-canvas': {
            const boost=key==='14-4-boost-canvas',pre=boost?'boost-':'fb-';
            const vin=number(pre+'vin'),vo=number(pre+'vout'),fs=number(pre+'fsw')*1000;
            const duty=boost?clamp(1-.85*vin/vo,.05,.9):.45;
            const mean=boost?number('boost-iout')/1000/(1-duty):number('fb-pout')/(.85*vin*duty);
            const ripple=boost?number('boost-ripple')/100:.4;
            const ratio=vin*duty/((vo+.5)*(1-duty));
            const peak=mean*(1+ripple/2);
            const mode=boost?'ccm':document.getElementById('fb-mode').value.toLowerCase();
            const dcm=mode!=='ccm', off=mode==='dcm'?.35:1-duty;
            const span=Math.sqrt(4/(fs*sample(pre+'fsw')*1000));
            const phase=x=>(x*fs*span)%1;
            const tri=p=>p<duty?p/duty:1-(p-duty)/(1-duty);
            const primary=p=>!boost&&p>=duty?0:dcm?peak*p/duty:mean*(1+ripple*(tri(p)-.5));
            const other=p=>p<duty?0:boost?vo:dcm?peak*ratio*Math.max(0,1-(p-duty)/off):ratio*mean*(1+ripple*(tri(p)-.5));
            // At 90% duty, 2 A output and 50% ripple the boost peak is 25 A.
            // The flyback secondary peaks below 74 A at 100 W into 3 V.
            const a=s.fit?Math.max(boost?2.5:.8,peak*1.1):boost?26:7;
            const b=s.fit?Math.max(boost?15:8,(boost?vo:peak*ratio)*1.1):boost?50:75;
            tracks([[boost?'Inductor current':'Primary current','0 to '+fmt(a,'A'),x=>.96-.92*primary(phase(x))/a],
                [boost?'Switch node':'Secondary current','0 to '+fmt(b,boost?'V':'A'),x=>.96-.92*other(phase(x))/b]],
                fmt(span,'s')+' across · '+fmt(fs,'Hz')+' switching');
            if(boost) {
                cards([['Input → boost → output',...t.filter(v=>/^(Vin|Vout|Iin|Iout|Pin|Pout|D=|η)/.test(v))]]);
                if (vin>=vo || duty===.9 || duty===.05) notes('Duty limited or outside boost operation. This sketch cannot establish regulation.');
            } else cards([['Coupled windings',dcm?'Illustrative triangular currents. The peak uses the lesson’s continuous-mode estimate.':'Magnetizing current persists while the winding currents alternate.',
                ...t.filter(v=>/^(Turns ratio|Switch:|Diode:)/.test(v))]]);
            break;
        }
        case '14-8-ss-canvas':
            chart({dw:W/2+3,dh:175});
            chart({x:W/2+4,dw:W/2-4,dh:175});
            cards([t.slice(t.findIndex(v=>v.startsWith('Soft Start Method')))]);
            break;
        case '14-9-cl-canvas':
            chart({dw:W*.5});
            compared([11,13,15].map(i=>[t[i],t[i+1],value(t[i+1])]));
            notes(t.at(-1));
            break;
        case '15-1-fg-canvas':
            chart({dw:W*.49,labels:s.labels.filter(l=>l.y<H-34)});
            keyRows([{t:'Green dot: open circuit',c:color('#44ff44',true)},{t:'Red dot: at the terminals',c:color('#ff4444',true)}]);
            bars(['Actual','Voltage','Coulomb','Combined'].map(name=>{
                const readout=t[t.indexOf(name)+1];
                return [name,readout,value(readout)/100];
            }));
            notes(t.at(-1));
            const capacity=document.getElementById('fg-capacity').textContent;
            bars([['Capacity · 3 Ah nominal',capacity,parseFloat(capacity)/3]]);
            break;
        case '15-7-pk-canvas': {
            chart();
            const hours=s.canvas.runtimeHours;
            const q=number('pk-q')/1000;
            const time=h=>h>=1?h.toFixed(2)+' h':h>=1/60?Math.round(60*h)+' min':Math.round(h*3600)+' s';
            if(hours>0) bars([['3 Ah reference',time(hours*3/q),0.5],['Selected · '+q+' Ah',time(hours),q/6]]);
            else notes('No usable runtime at this load.');
            break;
        }
        case '15-5-radar-canvas':
            chart({ratio:true,x:W*.25,dw:W*.5,labels:s.labels.filter(l=>l.x>W*.25&&l.x<W*.75&&!t.slice(0,6).includes(l.t))});
            cards([['Spokes clockwise from the top',t.slice(0,6).join(' → ')]]);
            keyRows(s.labels.slice(6));
            break;
        case '29-2-st-canvas': {
            chart({labels:[]});
            cards([['Top to bottom',...t]]);
            const rise=number('st-tr')/10;
            const edge=(x,tr)=>.06+.88*Math.exp(-8*x*Math.log(9)/tr);
            names('10–90% rise · '+rise+' ns','0.5 ns reference · dashed');
            series(142,[curve(green,x=>edge(x,.5),true),curve(cyan,x=>edge(x,rise))]);
            keyRows([{t:'0 to 8 ns · normalized one-pole step. A faster edge needs more bandwidth. The stackup stays fixed.'}]);
            break;
        }

        case '5-11-dp-canvas': {
            const tail=number('dp-itail'),r=number('dp-rc'),marker=(number('dp-vdiff')+150)/300;
            const f=x=>Math.tanh((x*300-150)/52);
            const imax=s.fit?Math.max(1,tail):5,vmax=s.fit?Math.max(5,r*tail):100;
            const pin={c:amber,points:[[marker,.02],[marker,.98]],dashed:true};
            names('Collector 1','Collector 2','Selected input');
            series(150,[curve(cyan,x=>.96-.46*tail*(1+f(x))/imax),curve(green,x=>.96-.46*tail*(1-f(x))/imax),pin]);
            notes('0 to '+imax+' mA');
            keyRows([{t:'Differential output ±'+vmax+' V',c:green}]);
            series(145,[curve(green,x=>.5-.46*f(x)*tail*r/vmax),pin]);
            notes('Input −150 to +150 mV · 26 mV thermal voltage','Ideal pair · output before rail limits');
            break;
        }
        case '7-4-prot-canvas': {
            const vs=number('prot-vsupply'),lim=number('prot-ilim'),xmax=Math.max(15,vs),ymax=Math.max(1,lim);
            names('Constant','Foldback','Hiccup average');
            const fold=number('prot-fold')/100,duty=number('prot-duty')/100;
            series(207,[()=>1,x=>fold+(1-fold)*Math.min(1,2*x),()=>duty].map((fn,i)=>{
                const line=curve(palette[i],x=>.95-.86*lim*fn(x)/ymax,i===2);
                line.points.forEach(p=>p[0]*=vs/xmax);return line;
            }));
            notes('Output 0 to '+xmax+' V','Current 0 to '+ymax+' A','Curves end at the supply voltage');
            break;
        }
        case '10-1-trigger-canvas':
            chart();
            bars([['Trigger holdoff',number('trig-holdoff')+'%',number('trig-holdoff')/100]]);
            notes('Holdoff delays rearming after a trigger. It leaves the captured signal alone.');
            break;
        case '12-12-mos-canvas': {
            const q=number('mos-qg'),v=number('mos-vgs'),i=number('mos-ig'),f=number('mos-fsw')*1000;
            const time=q/i, span=Math.max(60,time*1.1);
            const vg=(u,level)=>u<.25?5*u/.25:u<.60?5:5+(level-5)*Math.min(1,(u-.6)/.4);
            names('Gate voltage','Dashed · initial 50 nC at 1 A');
            series(205,[curve(green,x=>.94-.88*vg(x*span/50,10)/15,true),
                curve(cyan,x=>.94-.88*vg(x*span/time,v)/15)]);
            notes('0 to 15 V',fmt(span*1e-9,'s')+' across',fmt(q*1e-9,'C')+' at '+fmt(i,'A'));
            // Use the logic command, since at high rates a gate may not finish charging.
                const train=(hz,c,dashed)=>{
                    const points=[[0,.18]], half=1/(2*hz*20e-6);
                    let y=.18;
                    for(let j=1;j*half<1;j++){
                        points.push([j*half,y]);
                        y=1-y;
                        points.push([j*half,y]);
                    }
                    points.push([1,y]);
                    return {points,c,dashed};
                };
                names('Drive command · 20 µs across','100 kHz · dashed');
                series(98,[train(100000,green,true),train(f,cyan,false)]);
                cards([['Illustrative constant gate current','The plateau spans 25% to 60% of the charge. Total charge time '+fmt(time*1e-9,'s')+'.'],
                ['Repeated switching','50% duty command · period '+fmt(1/f,'s')+'. '+(time*1e-9>.5/f
                    ? 'The charge time exceeds the on-time. Full gate swing and the Q × V × f power estimate may not be reached.'
                    : 'Estimated full-swing gate drive power Q × V × f = '+fmt(q*1e-9*v*f,'W')+'.')]]);
            break;
        }
        case '5-35-transient-canvas': {
            const pulse=number('pulse-dur')/1000,duty=number('duty-cycle')/100;
            const period=pulse/duty,cycles=clamp(4*Math.sqrt(.01/period),1.25,9);
            const points=[];
            for(let i=0;i<Math.ceil(cycles);i++) {
                const x=i/cycles,end=(i+duty)/cycles;
                points.push([x,.18],[end,.18]);
                if(duty<1)points.push([end,.82],[(i+1)/cycles,.82]);
            }
            notes('On time '+fmt(pulse,'s'),'Duty '+Math.round(duty*100)+'%');
            series(165,[{points,c:cyan}]);
            notes('Period '+fmt(period,'s'),fmt(cycles*period,'s')+' across');
            break;
        }
        case '28-2-cl-canvas': {
            const factor=number('cl-vcc')**2/number('cl-rl'),drive=number('cl-drive')/100,eta=number('cl-deff')/100;
            const max=Math.max(160,1.05*factor);
            const functions=[x=>1-x*x/2,x=>2*x/Math.PI-x*x/2,x=>x*x/2*(1/eta-1),x=>x*x/2];
            names('Class A heat','Class AB heat','Class D heat','Load power');
            series(225,[...functions.map((fn,i)=>curve(palette[i],x=>.97-.94*factor*fn(x)/max)),
                {points:[[drive,0],[drive,1]],c:muted,dashed:true}]);
            keyRows([{t:'0 to full swing'},{t:'0 to '+fmt(max,'W')},{t:'Dashed · selected drive',c:muted}]);
            break;
        }
        case '12-13-opamp-canvas':
            chart({labels:s.labels.map(l=>{
                if(!/^[\d.]+\s?Hz$/.test(l.t))return l;
                const freq=10**parseFloat(l.t);
                return {...l,t:freq>=1e9?freq/1e9+'G':freq>=1e6?freq/1e6+'M':freq>=1e3?freq/1e3+'k':String(freq)};
            })});
            break;
        case '6-8-cs-canvas': {
            const vdd=number('cs-vdd'),id=number('cs-id')/1000,k=number('cs-k')/1000,rd=number('cs-rd')*1000;
            const bias=vdd-id*rd,overdrive=Math.sqrt(id/k),gm=2*Math.sqrt(id*k);
            const vin=x=>.05*Math.sin(x*6*Math.PI);
            const out=x=>clamp(bias-vin(x)*gm*rd,0,vdd);
            const scale=s.fit?Math.max(12,vdd)*1.05:20;
            tracks([['Gate signal','±50 mV',x=>.5-8*vin(x)],['Drain voltage','0 to '+fmt(scale,'V'),x=>.96-.92*out(x)/scale,
                x=>.96-.92*(8-vin(x)*2*Math.sqrt(.002*.01)*2000)/scale]],
                'Three cycles · dashed drain trace at the initial bias');
            notes('Linearized gain −'+(gm*rd).toFixed(2)+' V/V','Bias '+fmt(bias,'V'));
            if (bias-.05*gm*rd<overdrive+.05 || bias+.05*gm*rd>vdd)
                cards([['Outside the small-signal range','The requested swing leaves saturation or the bias is infeasible. The trace only bounds the linear estimate at the supply rails.']]);
            break;
        }
        case '7-1-classa-canvas': {
            const v=number('classa-vcc'),i=number('classa-ibias'),a=number('classa-swing')/100;
            const f=x=>a*Math.sin(6*Math.PI*x);
            const imax=s.fit?Math.max(200,2*i):1000,vmax=s.fit?Math.max(12,v):30;
            tracks([['Collector current','0 to '+imax+' mA',x=>.95-.9*i*(1+f(x))/imax],
                ['Collector voltage','0 to '+vmax+' V',x=>.95-.45*v*(1-f(x))/vmax]],'Three cycles · current and voltage swing in opposite directions');
            break;
        }
        case '9-3-xtal-canvas':
            chart();
            break;
        case '12-4-spi-timing-canvas': {
            const freq=number('spi-freq-slider'),cycles=clamp(8*Math.sqrt(freq/10),2,14);
            const bits=['01011010','01100110'];
            const waves=['SCK','MOSI','MISO'].map((name,i)=>{
                const points=[];
                for(let j=0;j<Math.ceil(cycles*2);j++){
                    const bit=i?Number(bits[i-1][Math.floor(j/2)%8]):j%2;
                    const y=(i+.77-bit*.54)/3;
                    points.push([j/(2*cycles),y],[(j+1)/(2*cycles),y]);
                }
                return {points,c:palette[i]};
            });
            names('SCK · clock','MOSI · to peripheral','MISO · from peripheral');
            series(215,waves);
            notes(fmt(cycles/(freq*1e6),'s')+' across',fmt(1/(freq*1e6),'s')+' per clock');
            cards([['Example · mode 0','Read on each rising clock edge. Data changes on falling edges. The eight-bit pattern repeats.']]);
            break;
        }
        case '16-4-pwd-canvas': {
            const fa=number('pwd-freq'),fs=number('pwd-fsw')*1000,mod=number('pwd-mod')/100;
            const span=clamp(.002*Math.sqrt(1000/fa),1/fa,6/fa);
            const input=t=>mod*Math.sin(2*Math.PI*fa*t);
            const cut=fs/10,r=fa/cut,mag=1/Math.hypot(1-r*r,Math.SQRT2*r);
            const phase=Math.atan2(Math.SQRT2*r,1-r*r);
            names('Sine input','Filtered fundamental');
            series(178,[curve(cyan,x=>.5-.44*input(span*x)),curve(green,x=>.5-.44*mod*mag*Math.sin(2*Math.PI*fa*span*x-phase),true)]);
            const z=clamp(12e-6*Math.sqrt(4e5/fs),3/fs,10/fs);
            const points=[];
            for (let j=0;j<Math.ceil(z*fs);j++) {
                const t=.25/fa+j/fs,left=j/(fs*z),edge=left+(.5+.5*input(t))/(fs*z);
                points.push([left,.18],[edge,.18],[edge,.82],[(j+1)/(fs*z),.82]);
            }
            notes('PWM detail at the sine crest',fmt(z,'s')+' across');
            series(110,[{points,c:cyan}]);
            cards([['Upper panel · '+fmt(span,'s')+' across','Dashed output is the sine component through a second-order Butterworth low-pass at '+fmt(cut,'Hz')+'. Switching ripple omitted.'],
                ['Lower panel · enlarged','Duty = (1 + input) / 2, sampled once per carrier cycle. Levels are normalized to ±1.']]);
            break;
        }
        case '17-2-adc-canvas': {
            const v=number('adc-vref'),n=2**number('adc-bits'),f=number('adc-freq'),span=clamp(2.5/Math.sqrt(5*f),1/f,6/f);
            const sine=x=>.5+.45*Math.sin(2*Math.PI*f*span*x);
            const q=x=>(Math.floor(sine(x)*n)+.5)/n;
            const scale=s.fit?Math.max(v,3.3):5,y=a=>.97-.94*a*v/scale;
            names('Analog input','Midpoint of each code');
            series(180,[curve(cyan,x=>y(sine(x))),curve(green,x=>y(q(x)),true)]);
            notes('0 to '+fmt(scale,'V'),fmt(span,'s')+' across');
            names('Quantization error · ±½ LSB');
            const zoom=Math.asin(Math.min(1,6/(.45*n)))/(2*Math.PI*f*span);
            series(105,[curve(cyan,x=>.5-.86*(q(x*zoom)-sine(x*zoom))*n)]);
            notes('Detail of first six code crossings · '+fmt(zoom*span,'s')+' across','Input tracks the reference.');
            break;
        }
        case '17-3-sh-canvas': {
            const tau=number('sh-ron')*number('sh-chold')*1e-12;
            const acq=tau*(number('sh-bits')+1)*Math.LN2;
            const scale=Math.max(140e-9,acq*1.2);
            const y=v=>.9-.75*v/3.3;
            const charge=rc=>curve(cyan,x=>y(2.5-1.5*Math.exp(-x*scale/rc)));
            names('Hold capacitor','2.5 V target','Acquisition time');
            series(192,[{...charge(sample('sh-ron')*sample('sh-chold')*1e-12),c:muted,dashed:true},
                charge(tau),curve(green,()=>y(2.5),true),{points:[[acq/scale,0],[acq/scale,1]],c:amber}]);
            keyRows([{t:fmt(scale,'s')+' across'},{t:'Dashed gray · initial RC',c:muted},{t:'Time constant '+fmt(tau,'s')}]);
            break;
        }
        case '19-11-gd-canvas': {
            const v=number('gd-vdrv'),vt=number('gd-vth'),q=number('gd-qg')*1e-9;
            const current=Math.min(number('gd-idrv')*.001,v/number('gd-rg'));
            const ton=q/current,full=Math.max(ton*1.35,5e-6),scale=s.fit?Math.max(v,vt,3.3)*1.1:16;
            const y=a=>.96-.92*a/scale;
            keyRows([{t:'Gate voltage',c:cyan},{t:'Threshold',c:green},{t:'Dashed · initial drive',c:muted}]);
            series(189,[curve(muted,x=>y(3.3*Math.min(1,x*full/3e-6)),true),
                curve(cyan,x=>y(v*Math.min(1,x*full/ton))),curve(green,()=>y(vt),true)]);
            notes(fmt(full,'s')+' across','0 to '+fmt(scale,'V'),'Charge time '+fmt(ton,'s'));
            const occupied=2*ton*10**number('gd-fsw');
            bars([['Two edges per period',(occupied*100).toPrecision(3)+'%',occupied]]);
            if (occupied>=1) notes('The requested transitions cannot fit in one period.');
            if (v<=vt) notes('Drive does not exceed threshold');
            else notes('Threshold marks onset of conduction. Check the specified on-resistance at the actual drive.');
            break;
        }
        case '27-0-ac-canvas': {
            const v=number('ac-v'),i=number('ac-i'),p=number('ac-phi')*Math.PI/180;
            const theta=x=>4*Math.PI*x,vr=s.fit?Math.max(240,v)*1.5:720,ir=s.fit?Math.max(20,i)*1.5:150;
            const scale=s.fit?Math.max(4800,v*i)*2.1:100000,average=v*i*Math.cos(p);
            const power=x=>2*v*i*Math.cos(theta(x))*Math.cos(theta(x)-p);
            names('Voltage ±'+fmt(vr,'V'),'Current ±'+fmt(ir,'A'));
            series(145,[curve(cyan,x=>.5-.5*Math.SQRT2*v*Math.cos(theta(x))/vr),
                curve(green,x=>.5-.5*Math.SQRT2*i*Math.cos(theta(x)-p)/ir)]);
            names('Power ±'+fmt(scale,'W'),'Average '+fmt(average,'W'));
            series(145,[curve(cyan,x=>.5-.5*power(x)/scale),curve(green,()=>.5-.5*average/scale,true)]);
            notes('Two cycles · below the center line power returns to the source.');
            break;
        }
        case '5-2-ds-canvas': {
                if (w<600) { chart({dw:W/2}); chart({x:W/2,dw:W/2}); }
                else chart({halves:['Left plot','Right plot']});
                // Same normalized distortion at any bias. Compare absolute current.
                const bias=10**number('ds-ic'),ref=10**sample('ds-ic');
                const a=number('ds-amp')*.001/(1.380649e-23*300.15/1.602176634e-19);
                const most=Math.max(bias,ref)*Math.exp(a)*1e3, ten=10**Math.floor(Math.log10(most/4)), step=[1,2,2.5,5,10].map(v=>v*ten).find(v=>v>=most/4*.999), rows=Math.ceil(most/step*.999);
                axisTitle([{t:'Collector current (mA)',c:muted}],'↑','Vertical');
                graph(190,(ctx,width,height)=>{
                    ctx.font=font(12);ctx.textBaseline='middle';
                    const marks=Array.from({length:rows+1},(_,i)=>String(Number((i*step).toPrecision(4))));
                    const left=Math.max(...marks.map(v=>ctx.measureText(v).width))+14, right=width-18, high=14, low=height-28;
                    const line=(x1,y1,x2,y2,edge)=>{ctx.beginPath();ctx.strokeStyle=edge?'#476280':'#22354b';ctx.lineWidth=1;ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
                    ctx.fillStyle=muted;
                    marks.forEach((v,i)=>{const y=low-(low-high)*i/rows;line(left,y,right,y,!i);ctx.textAlign='right';ctx.fillText(v,left-7,y);});
                    for(let i=0;i<=4;i++) {const x=left+(right-left)*i/4;line(x,high,x,low,!i);ctx.textAlign='center';ctx.fillText(String(90*i),x,low+15);}
                    // The dashed line comes last. It stays visible where the two are the same.
                    for(const [amperes,c,dash] of [[bias,cyan,[]],[ref,green,[5,5]]]) {
                        ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=2;ctx.setLineDash(dash);
                        for(let i=0;i<=300;i++) ctx[i?'lineTo':'moveTo'](left+(right-left)*i/300,low-(low-high)*amperes*1e3*Math.exp(a*Math.cos(2*Math.PI*i/300))/(rows*step));
                        ctx.stroke();
                    }
                    ctx.setLineDash([]);
                });
                axisTitle([{t:'Angle of the input wave (°)',c:muted}],'→','Horizontal');
                keyRows([{t:'True current at your bias, '+fmt(bias,'A'),c:cyan},{t:'Dashed green: true current at a bias of 1 mA',c:green}]);
                return true;
            }
        case '1-4-miller-canvas':
            if (w<600) {chart({dh:H/2});chart({y:H/2,dh:H/2});return true;}
            return false;
        case '3-3-pm-canvas':
            if (w<600) {chart({dw:372});chart({x:372,dw:W-372});return true;}
            return false;
        // These two plots fill their canvas. Their numbers stand beside it.
        case '2-10-win-canvas':
        case '2-13-mult-canvas':
            chart({x:-.06*W,dw:1.07*W,dh:H+18,pins:/^(?:LOW|HIGH)$/});
            return true;
        case '4-1-pn-canvas':
        case '2-8-sh-canvas':
        case '2-9-v2i-canvas':
            if (w<600) {
                chart({dw:W/2});
                chart({x:W/2,dw:W/2});
                return true;
            }
            return false;
        default:
            return false;
        }
        return true;
    }
})(typeof window === 'undefined' ? null : window);
