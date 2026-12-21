#!/usr/bin/env node
'use strict';
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const lessons = Array.from({length: 6}, (_, i) => fs.readFileSync(
    path.join(__dirname, '..', 'lessons', 'module-22', 'lesson-0' + (i + 1) + '.html'), 'utf8'));
const failures = [];
function check(ok, why) { if (!ok) failures.push(why); }
lessons.forEach((html, i) => {
    if (html.includes('ComponentModels.diagram(')) check(html.includes('!window.ComponentModels'), '22-' + (i+1) + ' needs to handle an unavailable diagram kit');
    check(!html.includes('<strong>Bogatin, E.</strong>'), '22-' + (i+1) + ' inline book citation');
});
check(lessons[1].includes('short pair') && lessons[1].includes('field solver'), '22-2 short via pair scope');
check(lessons[5].includes('20 × 0.5229') && !lessons[5].includes('(10/3) = 10.5'), '22-6 show base-ten log step');
check(Math.abs(20 * Math.log10(10/3) - 10.46) < .005, 'far-field conversion');
check(lessons[3].includes('typical sparkover') && lessons[3].includes('not a pass'), '22-4 show model limits');
check(lessons[3].includes('10/1000') && lessons[3].includes('8/20') && lessons[3].includes('52 A'), '22-4 keep pulse ratings distinct');
check(!lessons[1].includes('is harmless'), '22-2 limit the bend advice to electrically small discontinuities');
check(!lessons[3].includes('30 to 44 us'), '22-4 use the conducting shunt in the plateau time constant');
for (const [i, html] of lessons.entries()) {
    for (const [, id] of html.matchAll(/<input type="range" id="([^"]+)"/g)) {
        check(html.includes('<label for="' + id + '">') && html.includes('<span class="range-value" id="' + id + '-val">'),
            '22-' + (i+1) + ' slider label and readout for ' + id);
    }
}
check(lessons[4].includes('60990') && !/flows through (?:whoever|the user)|Medical \(IEC 60601/.test(lessons[4]),
    '22-5 distinguish touch current from Y capacitor current');
// Pin the printed units and one dependent result per slider. Each row gives
// minimum, default and maximum. test-emc-figures.js checks the underlying models.
const { open } = require('./test-emc-figures');
{
    const usb=open(3).inner('cmchoke-circuit');
    assert.match(usb,/>USB<\/text>/,'keep the input label off the diode return');
    assert.match(usb,/>L1 choke<\/text>/,'keep the choke label clear of D+');
    assert.match(usb,/>Shared core<\/text>/,'keep the core label clear of D−');
}
const ranges = [
    [
        ['shield-thick', '0.1 mm|1.0 mm|5.0 mm', 'abs-loss', '13 dB|131 dB|over 200 dB'],
        ['shield-freq', '10 Hz|1 MHz|1 GHz', 'skin-depth', '20.9 mm|66.1 μm|2.09 μm'],
        ['aperture-size', '1 mm|10 mm|100 mm', 'se-single', '64 dB|44 dB|24 dB'],
        ['aperture-qty', '1|1|100', 'se-total', '44 dB|44 dB|4 to 24 dB'],
        ['aperture-freq', '10 Hz|100 MHz|1 GHz', 'wavelength', '30000000 m|3 m|300 mm'],
        ['comp-thick', '0.1 mm|1.0 mm|3.0 mm', 'compare-figure']
    ], [
        ['trace-len', '10 mm|50 mm|200 mm', 'loop-area', '15 mm²|75 mm²|300 mm²'],
        ['loop-height', '0.1 mm|1.5 mm|5.0 mm', 'loop-area', '5 mm²|75 mm²|250 mm²'],
        ['loop-current', '1 mA|10 mA|100 mA', 'e-field', '10.4 dB|30.4 dB|50.4 dB'],
        ['loop-freq', '1 MHz|100 MHz|1 GHz', 'class-b', 'none below|43.5 dB|54.0 dB'],
        ['cap-val', '1 nF|100 nF|10 μF', 'srf', '95.4 MHz|9.54 MHz|954 kHz'],
        ['cap-esl', '0.1 nH|1.0 nH|5.0 nH', 'total-ind', '1.89 nH|2.79 nH|6.79 nH'],
        ['cap-trace', '0 mm|5 mm|20 mm', 'total-ind', '1.15 nH|2.79 nH|7.69 nH'],
        ['via-count', '1|1|4', 'total-ind', '2.79 nH|2.79 nH|2.67 nH'],
        ['ret-freq', '1 kHz|10 MHz|1 GHz', 'ret-path', 'Spread|Directly|Directly']
    ], [
        ['cm-imp', '100 Ω|500 Ω|2000 Ω', 'cm-l', '1.59 μH|7.96 μH|31.8 μH'],
        ['cm-freq', '100 kHz|10 MHz|1 GHz', 'cm-l', '796 μH|7.96 μH|79.6 nH'],
        ['cm-k', '0.900|0.975|0.999', 'dm-imp', '105 Ω|25.3 Ω|1 Ω'],
        ['turns', '2|10|30', 'inductance', '11 μH|275 μH|2.47 mH'],
        ['core-od', '5 mm|10 mm|30 mm', 'inductance', '137 μH|275 μH|825 μH'],
        ['wind-c', '0.2 pF|1 pF|10 pF', 'peak-z', '2.29 kΩ|2.3 kΩ|2.38 kΩ'],
        ['cable-len', '0.5 m|2 m|5 m', 'req-cmz', '119 Ω at 150 MHz|42.9 Ω at 37.5 MHz|18.2 Ω at 15 MHz']
    ], [
        ['surge-vpeak', '500 V|2000 V|4000 V', 'surge-ipeak', '250 A|1000 A|2000 A'],
        ['spd-isurge', '1 A|100 A|1000 A', 'spd-vat', '581 V|710 V|Beyond'],
        ['input-surge', '500 V|2000 V|4000 V', 'stage1-clamp', '480 V · does not fire|600 V · fires|600 V · fires'],
        ['decouple-value', '1 μH|10 μH|100 μH', 'stage2-clamp', '52 A exceeded|52.8 V|43.1 V'],
        ['decouple-r', '0 Ω|0.5 Ω|100 Ω', 'stage2-clamp', '52.9 V|52.8 V|45.1 V'],
        ['surge-dvdt', '100 V/μs|1000 V/μs|3000 V/μs', 'peak-letthrough', '450 V|600 V|No extrapolation']
    ], [
        ['noise-freq', '150 kHz|1 MHz|30 MHz', 'lisn-z', '38.4 Ω|49.6 Ω|50.0 Ω'],
        ['noise-level', '20 dBμV|55 dBμV|80 dBμV', 'line-meas', '20.0 dB|55.0 dB|80.0 dB'],
        ['sw-freq', '50 kHz|100 kHz|500 kHz', 'fund-level', '89.7 dB|94.1 dB|106.6 dB'],
        ['rise-time', '5 ns|20 ns|100 ns', 'noise-bw', '63.7 MHz|15.9 MHz|3.18 MHz'],
        ['line-level', '30 dBμV|55 dBμV|70 dBμV', 'cm-level', '46.6 dB|53.3 dB|64.9 dB'],
        ['neutral-level', '30 dBμV|52 dBμV|70 dBμV', 'cm-level', '49.4 dB|53.3 dB|65.2 dB'],
        ['phase-angle', '0°|30°|180°', 'dm-level', '38.3 dB|43.4 dB|53.6 dB'],
        ['cm-choke', '0 mH (no choke)|1 mH|10 mH', 'cm-corner', '1.45 MHz|75.9 kHz|24 kHz'],
        ['x-cap', '10 nF|100 nF|1000 nF', 'dm-corner', '503 kHz|159 kHz|50.3 kHz'],
        ['y-cap', '0.5 nF|2.2 nF|10 nF', 'cm-corner', '159 kHz|75.9 kHz|35.6 kHz'],
        ['leakage-l', '1 μH|10 μH|50 μH', 'dm-corner', '503 kHz|159 kHz|71.2 kHz']
    ], [
        ['antenna-size', '1 cm|10 cm|50 cm', 'elec-size', 'perimeter 0.013λ|perimeter 0.133λ|perimeter 0.667λ'],
        ['antenna-current', '0.1 mA|10 mA|100 mA', 'field-3m', '32.9 dB|72.9 dB|92.9 dB'],
        ['antenna-freq', '30 MHz|100 MHz|1 GHz', 'wavelength', '9.99 m|3 m|30 cm'],
        ['clock-freq', '10 MHz|50 MHz|200 MHz', 're-peak', '14.0 dB|27.3 dB|40.1 dB'],
        ['clock-rise', '0.5 ns|2 ns|10 ns', 're-bw', '509 MHz|127 MHz|25.5 MHz'],
        ['loop-area', '0.1 cm²|1 cm²|10 cm²', 're-peak', '7.3 dB|27.3 dB|47.3 dB'],
        ['cable-length', '0.1 m|1 m|3 m', 'cable-resonance', '749 MHz|74.9 MHz|25 MHz'],
        ['cm-current', '1 μA|5 μA|1000 μA', 'cable-field', '29.5 dB|43.5 dB|89.5 dB'],
        ['cable-freq', '30 MHz|100 MHz|500 MHz', 'eff-length', '0.100λ|0.334λ|1.668λ'],
        ['aperture-size', '0.1 cm|2 cm|10 cm', 'aperture-se', '54 dB|28 dB|14 dB'],
        ['seam-length', '1 cm|20 cm|50 cm', 'seam-se', '34 dB|8 dB|none']
    ]
];
ranges.forEach((rows, i) => {
    const L = open(i+1);
    const inputs = new Map([...L.html.matchAll(/<input type="range" id="([^"]+)"[^>]*>/g)].map(([tag, id]) => [id, tag]));
    assert.deepEqual(new Set(inputs.keys()), new Set(rows.map(row => row[0])));
    for (const [id, printed, out, expected] of rows) {
        const values = ['min', 'value', 'max'].map(attr => inputs.get(id).match(new RegExp(attr + '="([^"]+)"'))[1]);
        const curves = new Set();
        values.forEach((v, j) => {
            L.set(id, v);
            assert.equal(L.text(id+'-val'), printed.split('|')[j], id + ' = ' + v);
            if (expected) assert(L.text(out).startsWith(expected.split('|')[j]), id + ' = ' + v + ' gave ' + L.text(out));
            else curves.add(L.inner(out).match(/<path [^>]*>/g).join(''));
        });
        if (!expected) assert.equal(curves.size, 3, id + ' must change the plotted paths');
        L.set(id, values[1]);
    }
});
check(lessons[3].includes('surge-checklist') && lessons[3].includes('surge-exercises'), '22-4 preserve study widgets');
// Measure the live peak in SVG units. Changing the title or y-axis alone cannot pass.
{
    const L=open(4), host=()=>L.inner('surge-waveform-figure');
    const path=(name)=>host().match(new RegExp('<path d="([^"]+)"[^>]+data-mark="'+name+'"'))?.[1];
    const height=name=>{
        const d=path(name);
        assert(d,'missing trace '+name);
        const coords=d.match(/-?\d+(?:\.\d+)?/g).map(Number), y=coords.filter((_,i)=>i%2);
        return y[0]-Math.min(...y);
    };
    for (const kind of ['surge','esd','eft']) {
        L.set('surge-type',kind);
        L.set('surge-vpeak',2000);
        const start=path('pulse-current');
        for(const v of [500,2000,2500,4000]){
            L.set('surge-vpeak',v);
            for(const mark of kind==='surge'?['pulse-voltage','pulse-current']:['pulse-current']){
                assert(Math.abs(height(mark)-120*v/4000)<.3,mark+' at '+v);
            }
            if(v!==2000)assert.equal(path('start-current'),start);
        }
    }
    L.reset();
    for(const z of [12,42]){
        L.set('surge-zsrc',z);
        assert(!path('pulse-current'),'no calibrated shape for added coupling');
        const width=Number(host().match(/<rect [^>]*? width="([0-9.]+)"[^>]+data-mark="coupled-peak"/)?.[1]);
        assert(Math.abs(width-256*2000/z/400)<.1);
        assert.equal(L.text('surge-ipeak'),+(2000/z).toFixed(2)+' A');
    }
}
assert.deepEqual(failures, []);
console.log('Module 22: 50 sliders, source, scope and arithmetic checks pass.');
