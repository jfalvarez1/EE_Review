'use strict';
// Reads the shapes back from the drawing of a lab, so a test can check what the reader sees and not only the numbers.
const assert=require('node:assert/strict');
const value=s=>s!==''&&!isNaN(s)?Number(s):s;
const read=(svg,tag)=>[...svg.matchAll(new RegExp('<'+tag+' ([^>]*?)/?>','g'))]
    .map(m=>Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(a=>[a[1],value(a[2])])));
exports.colors={blue:'#80dbff',gold:'#ffd06c',green:'#7be5b0',ink:'#cbe1fa',grid:'#2a4662',red:'#ff8a8a'};
const round=dots=>{for(const d of dots)assert([d.cx,d.cy,d.r].every(Number.isFinite)&&d.r>0,'a dot without a place or a size: '+JSON.stringify(d));return dots;};
exports.picture=svg=>({
    rects:read(svg,'rect'),dots:round(read(svg,'circle')),lines:read(svg,'line'),
    curves:read(svg,'polyline').map(p=>({...p,points:p.points.split(' ').map(q=>q.split(',').map(Number))})),
    texts:[...svg.matchAll(/<text x="([^"]+)" y="([^"]+)"[^>]*>([^<]*)</g)].map(m=>({x:Number(m[1]),y:Number(m[2]),text:m[3]}))
});
exports.close=(got,want,what)=>assert(Math.abs(got-want)<1e-6,what+': '+got+' instead of '+want);
// The two stored answers of a lesson, against a calculation from the numbers in the questions.
exports.answers=(file,...wanted)=>{
    const stored=[...require('node:fs').readFileSync(file,'utf8').matchAll(/"expected":([\d.]+)/g)].map(m=>Number(m[1]));
    assert.equal(stored.length,wanted.length,file);
    stored.forEach((got,i)=>assert(Math.abs(got/wanted[i]-1)<0.0025,file+' stores '+got+' instead of '+wanted[i]));
};
// Sentences that a lesson has to contain, with its tags removed. The caller works the numbers out.
exports.says=(file,...lines)=>{
    const text=require('node:fs').readFileSync(file,'utf8').replace(/<script>[\s\S]*/,'').replace(/<[^>]+>/g,'').replace(/\s+/g,' ');
    for(const line of lines)assert(text.includes(line),file+' does not say: '+line);
};
exports.one=(list,test,what)=>{const hit=list.filter(test);assert.equal(hit.length,1,what);return hit[0]};
