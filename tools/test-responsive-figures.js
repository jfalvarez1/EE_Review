'use strict';
// Deterministic geometry checks. The browser audit exercises layout and resize on the actual lessons.
const assert = require('assert'), fs = require('fs'), vm = require('vm');
const host = {window:{}};
vm.runInNewContext(fs.readFileSync('assets/schematic-normalize.js','utf8'),host);
const {legacyPaint} = host.window.SchematicNormalizer;
assert.equal(legacyPaint('#3498db',false),'#6ee7ff');
assert.equal(legacyPaint('rgb(231, 76, 60)',true),'#fb7185');
assert.equal(legacyPaint('#1e8449',true),'#34d399');
assert.equal(legacyPaint('none',false),'none');
assert.equal(legacyPaint('url(#arrow)',false),'url(#arrow)');
const arrange = host.window.SchematicNormalizer.arrangeLabels;
assert.equal(typeof arrange,'function','missing adaptive diagram labels');
const line = (x,y,w,h=13) => ({x,y,w,h});
const letters = [line(3,4,52),line(70,4,36),line(192,6,105),line(108,84,35)];
for (const [width,boxes] of [
    [300,letters],
    [282,[line(-12,6,60),line(232,33,97),line(14,6,42),line(40,12,61)]],
    [320,Array.from({length:24},(_,i)=>line(20+(i%4)*74,10+9*Math.floor(i/4),70))]
]) {
    const old = JSON.stringify(boxes);
    const output = arrange(boxes,width,150);
    assert.equal(output.length,boxes.length);
    assert.equal(JSON.stringify(boxes),old,'leave author coordinates untouched');
    assert.deepStrictEqual(output,arrange(boxes,width,150));
    for (const [i,a] of output.entries()) {
        assert(a.x>=0 && a.x+a.w<=width+0.01,'label inside the column');
        assert(a.w===boxes[i].w && a.h===boxes[i].h,'no shrinking the glyphs');
        for(const b of output.slice(0,i)) assert(a.x+a.w<=b.x||a.x>=b.x+b.w||a.y+a.h<=b.y||a.y>=b.y+b.h,'label overlap');
    }
    if(boxes===letters)assert.equal(JSON.stringify(output),old,'do not shift readable labels');
}
// The page may recolor, resize and wrap a drawing, but it may not add shapes to
// it. A rule that put a bar on every VCC label drew 31 stray lines.
const made = [...fs.readFileSync('assets/schematic-normalize.js','utf8').matchAll(/createElementNS\(([^)]*)\)/g)].map(m=>m[1].replace(/\s/g,''));
assert.deepEqual([...new Set(made)],["SVG_NS,'tspan'"],'the normalizer adds shapes to drawings');
console.log('PASS - narrow panels, crowded captions, long labels and repeat layout.');
