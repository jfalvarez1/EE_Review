'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const near=(x,y)=>assert(Math.abs(x-y)<1e-7*Math.max(1,Math.abs(y)),x+' vs '+y);
const pi=Math.PI;
// first is the lesson number of the first check.
function verify(moduleId, checks, first=1){
    for(const [index,check] of checks.entries()){
        const number=index+first,two=n=>String(n).padStart(2,'0');
        const file='lessons/module-'+two(moduleId)+'/lesson-'+two(number)+'.html';
        const html=fs.readFileSync(file,'utf8');
        const {document,context}=createLessonContext(html);
        let model,title;
        const mount=context.EngineeringLab;
        context.EngineeringLab=(id,fn,name)=>{model=fn;title=name;mount(id,fn,name)};
        const inputs=[...html.matchAll(/<input type="range" id="([^"]+)" min="([^"]+)" max="([^"]+)" step="([^"]+)" value="([^"]+)"/g)];
        assert.equal(inputs.length,2,file);
        const fields=inputs.map(([,id,min,max,step,def])=>{
            const el=document.getElementById(id);
            el.value=def;el.defaultValue=def;
            return {el,min:+min,max:+max,step:+step,def:+def,id};
        });
        for(const script of extractScripts(html))vm.runInContext(script,context);
        assert.equal(typeof model,'function');
        const root='study-'+moduleId+'-'+number,get=s=>document.getElementById(root+'-'+s);
        assert.match(get('view').innerHTML,/<svg/);
        // The visible heading and the text for screen readers carry the same name.
        assert(title&&html.includes(' · '+title+'<button'),file+' needs its lab title in the heading');
        assert(get('view').innerHTML.includes('aria-label="'+title+'. '),file+' needs its lab title in the picture');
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
    (a,b)=>[2*a,2*b,8*a,8*b],
    // 31-9. The binomial sum equals an integral, so this route shares no arithmetic with the lesson.
    (n,x)=>{
        let scale=n-x;
        for(let k=1;k<=x;k++)scale*=(n-k+1)/k;
        const f=u=>u**x*(1-u)**(n-x-1),steps=20000;
        const tail=p=>{
            const h=(1-p)/steps;let sum=f(p)+f(1);
            for(let i=1;i<steps;i++)sum+=(i%2?4:2)*f(p+i*h);
            return scale*sum*h/3;
        };
        let low=x/n,high=0.5;
        for(let i=0;i<40;i++){const p=(low+high)/2;if(tail(p)>0.05)low=p;else high=p}
        return [100*x/n,50*(low+high)];
    },
    // 31-10. Two loop currents instead of one node equation.
    (load,adapter,svg,result)=>{
        const det=6*(2+load)-4,left=((adapter-9)*(2+load)+18)/det,right=(54+2*(adapter-9))/det;
        const battery=right-left;
        assert.equal(result.includes('charged'),battery<-1e-9);
        assert.equal(result.includes('at rest'),Math.abs(battery)<=1e-9);
        return [load*right,battery];
    },
    // 31-11. Energy method: the force is the slope of the stored energy per meter.
    (gap,kiloamps,svg,result)=>{
        const i=kiloamps*1000,d=gap/100,step=d*1e-4,mu=4e-7*pi;
        const energy=x=>mu*i*i/(2*pi)*Math.log(x);
        const force=(8*(energy(d+step)-energy(d-step))-(energy(d+2*step)-energy(d-2*step)))/(12*step);
        assert.equal(result.includes('supports hold'),force<=1000.001);
        return [force,1000*mu*i/(2*pi*d)];
    }
]);
