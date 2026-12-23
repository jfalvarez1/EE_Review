'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const near=(x,y)=>assert(Math.abs(x-y)<1e-7*Math.max(1,Math.abs(y)),x+' vs '+y);
const pi=Math.PI;
function verify(moduleId, checks){
    for(const [index,check] of checks.entries()){
        const file='lessons/module-'+moduleId+'/lesson-'+String(index+1).padStart(2,'0')+'.html';
        const html=fs.readFileSync(file,'utf8');
        const {document,context}=createLessonContext(html);
        let model;
        const mount=context.EngineeringLab;
        context.EngineeringLab=(id,fn)=>{model=fn;mount(id,fn)};
        const inputs=[...html.matchAll(/<input type="range" id="([^"]+)" min="([^"]+)" max="([^"]+)" step="([^"]+)" value="([^"]+)"/g)];
        assert.equal(inputs.length,2,file);
        const fields=inputs.map(([,id,min,max,step,def])=>{
            const el=document.getElementById(id);
            el.value=def;el.defaultValue=def;
            return {el,min:+min,max:+max,step:+step,def:+def,id};
        });
        for(const script of extractScripts(html))vm.runInContext(script,context);
        assert.equal(typeof model,'function');
        const root='study-'+moduleId+'-'+(index+1),get=s=>document.getElementById(root+'-'+s);
        assert.match(get('view').innerHTML,/<svg/);
        const initial=get('view').innerHTML;
        for(const field of fields){
            const pictures=new Set();
            for(const v of [field.min,field.def,field.max,field.def]){
                field.el.value=String(v);
                field.el._listeners.get('input').forEach(fn=>fn());
                const drawing=get('view').innerHTML;
                assert.match(drawing,/aria-label=/);
                assert.doesNotMatch(drawing+get('result').textContent,/NaN|undefined|Infinity/);
                assert.equal(+document.getElementById(field.id+'-val').textContent,v);
                pictures.add(drawing.replace(/aria-label="[^"]*"/g,'').replace(/<text.*?<\/text>/g,''));
            }
            assert(pictures.size>=2,file+' motion at '+field.id);
            assert.equal(get('view').innerHTML,initial);
        }
        for(let a=fields[0].min;a<=fields[0].max;a+=fields[0].step){
            for(let b=fields[1].min;b<=fields[1].max;b+=fields[1].step){
                const [image,result,values]=model(a,b,context.StudyPlot);
                assert.doesNotMatch(image+result,/NaN|undefined|Infinity/);
                const expected=check(a,b,image,result);
                assert.equal(values.length,expected.length,file);
                expected.forEach((value,i)=>near(values[i],value));
            }
        }
        assert.equal((html.match(/new ExerciseWidget/g)||[]).length,2);
        assert(html.includes('Interview') && html.includes('https://'));
    }
    console.log('Verified every input combination and both controls in '+checks.length+' lessons in module '+moduleId);
}
module.exports={verify};
if(require.main===module)verify(31,[
    (phase,h)=>{
        const theta=Math.atan2(h,Math.sqrt(4-h*h));
        return [((theta/(2*pi)-phase/360+1)%1)*1000,1000*Math.acos(h/2)/pi];
    },
    (f,c)=>{const xc=1/(2*pi*f*c*1e-9);return [xc/Math.hypot(xc,1000),Math.atan2(xc,1000)*180/pi-90]},
    (n,k)=>{let tested=0,missing=0;for(let i=1;i<=n;i++)for(let j=i+1;j<=n;j++)if(i<=k)tested++;else missing++;return [tested,missing]},
    (m,b)=>[Math.abs(b)/Math.hypot(1,m),Math.abs(b)===Math.hypot(1,m)?1:Math.abs(b)>Math.hypot(1,m)?0:2],
    (r,v)=>[r*(v/(r+20))**2,v*v*(20-r)/(20+r)**3],
    (r,v)=>[3+(v-3)*Math.exp(-10/r),Math.abs(v-3)<=.03?0:r*Math.log(Math.abs(v-3)/.03)],
    (p,e)=>{const k=p/100;return p===100?[0]:[1-k*k,1+e*.001/(1-k),.5-e*.001/(1-k)]},
    (a,b)=>[2*a,2*b,8*a,8*b]
]);
