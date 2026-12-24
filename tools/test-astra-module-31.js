'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const {picture,close,one,colors,answers,says}=require('./lab-picture');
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
    },
    // 31-12. March the coil current and the capacitor voltage in time. The voltage peaks when the current is back at zero.
    (milliohms,start,svg,result)=>{
        const slope=([v,i])=>[i/10,24-milliohms/1000*i-v],add=(s,k,h)=>[s[0]+h*k[0],s[1]+h*k[1]];
        const step=(s,h)=>{
            const a=slope(s),b=slope(add(s,a,h/2)),c=slope(add(s,b,h/2)),d=slope(add(s,c,h));
            return [0,1].map(n=>s[n]+h/6*(a[n]+2*b[n]+2*c[n]+d[n]));
        };
        let state=[start,0],time=0,peak=24,when=0;
        while(time<200&&start<24){
            const next=step(state,0.02);
            if(next[1]<0){
                let low=0,high=0.02;
                for(let k=0;k<60;k++){const h=(low+high)/2;if(step(state,h)[1]>0)low=h;else high=h}
                when=time+low;peak=step(state,low)[0];break;
            }
            state=next;time+=0.02;
            assert(state[0]<=24+1e-9||milliohms**2/4e6<0.1,'only a ringing circuit passes 24 V');
        }
        assert.equal(result.includes('survives'),peak<=36);
        assert.equal(result.includes('Never above'),when===0);
        const p=picture(svg),dots=p.dots.filter(d=>d.r===5);
        assert.equal(dots.length,when?1:0);
        // The slope is zero here, so the time of the peak is known less exactly than its height.
        if(when){assert(Math.abs(dots[0].cx-46-4.9*when)<1e-4);close(dots[0].cy,169-152*peak/48,'peak')}
        close(one(p.lines,l=>l.stroke===colors.green,'limit').y1,169-152*36/48,'limit');
        close(p.curves[1].points[0][1],169-152*start/48,'start');
        return [peak,when];
    },
    // 31-13. Integrate over the pulse instead of using the sine formula.
    (percent,kept,svg)=>{
        const duty=percent/100,steps=2000;
        const size=n=>{
            let sum=0;
            for(let k=0;k<=steps;k++)sum+=(k===0||k===steps?1:k%2?4:2)*Math.cos(2*pi*n*duty*(k/steps-0.5));
            return 20*duty*sum/(3*steps);
        };
        const sizes=Array.from({length:10},(_,n)=>size(n+1));
        const p=picture(svg);
        assert.equal(p.rects.length,10);
        p.rects.forEach((bar,k)=>{
            close(bar.height,10*Math.abs(sizes[k]),'bar '+(k+1));close(bar.y+bar.height,184,'foot '+(k+1));
            assert.equal(bar.fill!=='none',k<kept);
            assert.equal(bar.stroke,k===4?colors.gold:colors.blue);
        });
        // The two numbers beside the bars belong to 0 V and 5 V on the scale of the bars.
        for(const [volts,name] of [[0,'0'],[5,'5']])assert(p.texts.some(t=>t.text===name&&t.x===26&&Math.abs(t.y-5-(184-10*volts))<1e-9),name+' V beside the bars');
        const wave=t=>sizes.slice(0,kept).reduce((v,c,k)=>v+c*Math.cos(2*pi*(k+1)*(t-0.5)),10*duty);
        const blue=one(p.curves,c=>c.stroke===colors.blue,'sum').points;
        for(const k of [0,37,75,110,225,300]){close(blue[k][0],30+155*k/150,'sum');close(blue[k][1],86-5.6*wave(k/150),'sum')}
        let square=0;
        for(let k=0;k<400;k++)square+=wave(k/400)**2/400;
        return [Math.abs(sizes[4]),square/duty];
    },
    // 31-14. Send a sine wave through the rule with complex numbers and read the angle of z.
    (notch,rate,svg)=>{
        const land=f=>{
            const w=pi*f/rate,re=1-w*w,im=2*w; // (1 + jw)/(1 - jw) without its positive length
            return Math.atan2(im,re)/(2*pi)*rate;
        };
        let low=notch,high=1000;
        for(let k=0;k<100;k++){const f=(low+high)/2;if(land(f)<notch)low=f;else high=f}
        const p=picture(svg),dot=one(p.dots,d=>d.r===5,'design');
        close(dot.cx,46+29.4*notch,'design');close(dot.cy,169-152*land(notch)/12,'lands');
        assert.equal(p.lines.filter(l=>l.stroke===colors.green).length,rate<=24?1:0);
        const [wanted,real]=p.curves;
        assert(wanted['stroke-dasharray']&&!real['stroke-dasharray']);
        close(wanted.points[150][1],169-152*5/12,'wanted');close(real.points[210][1],169-152*land(7)/12,'real');
        return [land(notch),low];
    },
    // 31-15. Add up every bounce inside the lid as arrows.
    (thick,eps,svg)=>{
        const share=(d,er)=>{
            const n=Math.sqrt(er),first=(1-n)/(1+n),turn=4*pi*n*d*24.125e9/299792458000;
            let re=first,im=0,size=(1-first*first)*-first;
            for(let k=1;k<60;k++){re+=size*Math.cos(k*turn);im-=size*Math.sin(k*turn);size*=first*first}
            return 100*(re*re+im*im);
        };
        const back=share(thick,eps),p=picture(svg),dot=one(p.dots,d=>d.r===5,'lid');
        close(dot.cx,46+294*thick/8,'lid');close(dot.cy,169-152*back/50,'lid');
        const [pale,blue]=p.curves;
        for(const k of [40,131,280]){close(pale.points[k][1],169-152*share(8*k/300,3)/50,'pale');close(blue.points[k][1],169-152*share(8*k/300,eps)/50,'blue')}
        return [back,10*Math.log10(100/(100-back))];
    },
    // 31-16. Each half of the cosine is a turning arrow. A sum of N such arrows has a closed form.
    (tone,N,svg,result,values)=>{
        const half=f=>{
            const turn=pi*f/8000,size=Math.abs(Math.sin(turn))<1e-12?N*Math.cos(turn*N)/Math.cos(turn):Math.sin(N*turn)/Math.sin(turn);
            return [size/2*Math.cos((N-1)*turn),size/2*Math.sin((N-1)*turn)];
        };
        const bins=Array.from({length:N/4+1},(_,k)=>{
            const f=k*8000/N,[a,b]=[half(tone-f),half(-tone-f)];
            return [f,(k?2:1)/N*Math.hypot(a[0]+b[0],a[1]+b[1])];
        });
        const p=picture(svg),stems=p.lines.filter(l=>l.stroke===colors.blue);
        assert.equal(stems.length,bins.length);assert.equal(p.dots.length,bins.length);
        bins.forEach(([f,h],k)=>{close(stems[k].x1,46+294*f/2000,'bin');close(stems[k].y2,169-152*h/1.2,'height');close(p.dots[k].cy,169-152*h/1.2,'dot')});
        close(one(p.lines,l=>l.stroke===colors.gold,'tone').x1,46+294*tone/2000,'tone');
        const first=bins.reduce((p,q)=>q[1]>p[1]?q:p);
        assert(first[1]>=0.635&&first[1]<=1.01,'reading '+first[1]);
        return [8000/N,N/8,first[0],100*first[1]];
    }
]);
if(require.main===module){
    const file=n=>'lessons/module-31/lesson-'+n+'.html';
    // Marched in time, or found from the numbers in the question by another route.
    const decay=(slope,start,end)=>{let y=start;const h=end/20000;for(let k=0;k<20000;k++){const a=slope(y);y+=h*slope(y+h/2*a)}return y};
    // v'' + 6v' + 5v = 0 with v(0) = 0 and v'(0) = 20 has the transform in the question.
    let v=0,w=20;
    for(let k=0;k<50000;k++){const h=1e-5,vm=v+h/2*w,wm=w-h/2*(6*w+5*v);v+=h*wm;w-=h*(6*wm+5*vm)}
    answers(file(12),v,decay(i=>(24-40*i)/0.08,0.3,0.001));
    let odd=0;for(let k=0;k<3000;k++)odd+=2*(k<1500?5:-5)*Math.sin(2*pi*3*(k+0.5)/3000)/3000;
    answers(file(13),odd,3000/Math.sqrt(200**2+(2*pi*100)**2));
    let y=0;for(let k=0;k<100;k++)y=0.6*y+2*3;
    answers(file(14),y,240/pi);
    answers(file(15),299792458/2.45e9/2*1000,12*(1-(2.5-1)/(2.5+1)));
    answers(file(16),1/(400/8000),[1024,2048,4096,8192].find(n=>2*48000/n<=30));
    {
        // Correlate the samples with every frequency on a fine grid and keep the bins.
        const read=(tone,N)=>{
            let best=[0,-1];
            for(let k=1;k<=N/4;k++){let a=0,b=0;for(let n=0;n<N;n++){const s=Math.sin(2*pi*tone*n/8000+pi/2);a+=s*Math.sin(2*pi*k*n/N);b+=s*Math.cos(2*pi*k*n/N)}const h=2*Math.sqrt(a*a+b*b)/N;if(h>best[1])best=[k*8000/N,h]}
            return best;
        };
        // A tone between bins 8 and 9 of 64, seen through a Hann window that is corrected for its own height.
        const hann=cycles=>{let a=0,b=0;for(let n=0;n<64;n++){const s=(1-Math.cos(2*pi*n/64))*Math.cos(2*pi*cycles*n/64);a+=s*Math.cos(2*pi*8*n/64);b+=s*Math.sin(2*pi*8*n/64)}return Math.round(100*2*Math.hypot(a,b)/64)/100};
        const [short,long,between]=[read(1060,64),read(1060,256),read(1030,128)],pct=h=>(100*h).toFixed(0);
        says(file(16),'the highest line reads only about '+pct(short[1])+'% of the true height','64/8,000 = '+64/8+' ms','here every '+8000/64+' Hz','the highest bin is at '+short[0].toLocaleString('en-US')+' Hz, '+(1060-short[0])+' Hz too low','it is at '+long[0].toLocaleString('en-US')+' Hz, only '+(long[0]-1060)+' Hz off',
            256/8+' ms instead of '+64/8,'The highest bin still reads only '+pct(between[1])+'%','8,000/10 = '+8000/10+' samples','2/π = '+pct(2/pi)+'% of the height','That is '+(-20*Math.log10(2/pi)).toFixed(1)+' dB too low',
            'the common Hann window reads up to '+(100-100*hann(8.5))+'% too low');
    }
    {
        // 31-10. Let the node settle: the current that is left over charges it a little further.
        const settle=(source,push)=>{let v=0;for(let k=0;k<2000;k++)v+=0.1*((source-v)/1-v/4-v+push);return v};
        const open=settle(5,0),ohms=1000*settle(0,1);
        says(file(10),'v = 5/2.25 = '+open.toFixed(2)+' V','1 V / 2.25 mA = '+ohms.toFixed(0)+' Ω',open.toFixed(2)+' V / '+(1000*open/ohms).toFixed(0)+' mA is again '+ohms.toFixed(0)+' Ω');
    }
    // Numbers in the text.
    const ring=(ohm,start)=>24+(24-start)*Math.exp(-pi*(ohm/2)/Math.sqrt(0.1-ohm*ohm/4));
    const swing=Math.sqrt(0.1-0.025**2),part=(pole,others)=>Math.round(2.4/others.reduce((x,p)=>x*(pole-p),1));
    const tops=[part(0,[-0.2,-0.5]),part(-0.2,[0,-0.5]),part(-0.5,[0,-0.2])];
    says(file(12),'from '+ring(0.05,0).toFixed(1)+' V to '+ring(0.05,12).toFixed(1)+' V','150 mΩ is enough. The peak is then '+ring(0.15,0).toFixed(1)+' V','From 650 mΩ on',
        '2.4/(0.2 × 0.5) = '+tops[0],'2.4/(−0.2 × 0.3) = −'+-tops[1],'2.4/(−0.5 × −0.3) = '+tops[2],'v = '+tops[0]+' − '+-tops[1]+' e−0.2t + '+tops[2]+' e−0.5t',
        'The same steps give 24 − '+-tops[1]/2+' e−0.2t + '+tops[2]/2+' e−0.5t','(s + 0.025)² + '+swing.toFixed(3)+'²','swings at '+swing.toFixed(3)+' radians per µs, which is about '+Math.round(swing/(2*pi)*1000)+' kHz',
        'π/'+swing.toFixed(3)+' = '+Math.round(pi/swing)+' µs','e−'+(0.025*pi/swing).toFixed(3)+' = '+Math.round(100*Math.exp(-0.025*pi/swing))+'%','= '+ring(0.05,0).toFixed(1)+' V',
        'R = 2√(L/C) = '+(2*Math.sqrt(0.1)).toFixed(2)+' Ω','It would waste '+Math.round(25*2*Math.sqrt(0.1))+' W');
    assert(ring(0.1,0)>36&&ring(0.15,0)<36&&0.6<2*Math.sqrt(0.1)&&0.65>2*Math.sqrt(0.1));
    const size=(n,D)=>{let sum=0;for(let k=0;k<20000;k++)sum+=Math.cos(2*pi*n*D*((k+0.5)/20000-0.5))/20000;return Math.abs(20*D*sum)};
    const three=[1,2,3].map(n=>size(n,0.25)),half=three.reduce((s,v)=>s+v*v/2,0);
    says(file(13),'falls from '+size(5,0.25).toFixed(2)+' V to zero','5 × 150 = 750 kHz','5 × 180° × 0.25 = '+5*180*0.25+'°','|sin(225°)| = '+(4/pi).toFixed(3)+' × '+Math.SQRT1_2.toFixed(3)+' = '+size(5,0.25).toFixed(2)+' V','100 × 0.25 = 25 V²','2.5² = 6.25',
        'have sizes '+three[0].toFixed(2)+', '+three[1].toFixed(2)+' and '+three[2].toFixed(2)+' V','Half of the sum of their squares is '+half.toFixed(1),'Together that is '+(half+6.25).toFixed(1)+' V², or '+Math.round(4*(half+6.25))+'%',
        'At 49% the second harmonic is about '+Math.round(100*size(2,0.49)/size(1,0.49))+'% of the first');
    assert(size(5,0.2)<1e-6&&size(4,0.25)<1e-6&&size(8,0.25)<1e-6&&[1,2,3,5,6,7,9,10].every(n=>size(n,0.25)>0.1));
    const land=(f,rate)=>{let low=0,high=rate/2;for(let k=0;k<60;k++){const g=(low+high)/2;if(rate/pi*Math.tan(pi*g/rate)<f)low=g;else high=g}return low};
    says(file(14),'the code removes '+land(5,20).toFixed(2)+' kHz','It lands at '+land(5,40).toFixed(2)+' kHz, which is '+(5-land(5,40)).toFixed(2)+' kHz too low. At 20 kHz it was '+(5-land(5,20)).toFixed(2)+' kHz too low',
        'Design the analog notch for '+(20/pi).toFixed(2)+' kHz','e−0.3 = '+Math.exp(-0.3).toFixed(3),'π × 5/20 = '+(pi/4).toFixed(3)+' and atan('+(pi/4).toFixed(3)+') = '+Math.atan(pi/4).toFixed(3),
        'The pole is at 19/21 = '+(19/21).toFixed(3),'e−0.1 = '+Math.exp(-0.1).toFixed(3),'the error is under 1%');
    assert(1-land(1,20)<0.01&&1-land(1,20)>0.005);
    // The bilinear rule put into 1/(1 + s) with 2/T = 20, at a few points of z.
    for(const z of [0.3,-2,5])near((z+1)/(21*z-19),1/(1+20*(z-1)/(z+1)));
    const back=(d,er)=>{const n=Math.sqrt(er),first=((1-n)/(1+n))**2,s=4*first*Math.sin(2*pi*n*d*24.125/299.792458)**2;return 100*s/((1-first)**2+s)};
    const lambda=299.792458/24.125,ohms=er=>376.73*Math.sqrt(1/er),gamma=(ohms(3)-376.73)/(ohms(3)+376.73);
    says(file(15),'rises from '+back(3.5,3).toFixed(1)+'% to '+back(3.5,4).toFixed(1)+'%','half a wavelength is now '+(lambda/4).toFixed(1)+' mm','it is '+lambda.toFixed(1)+' mm in air and 12.4/√3 = '+(lambda/Math.sqrt(3)).toFixed(1)+' mm',
        'Plastic in the lab31'+Math.round(100/Math.sqrt(3))+'%'+Math.round(ohms(3))+' Ω','Circuit board, typical4.31'+Math.round(100/Math.sqrt(4.3))+'%'+Math.round(ohms(4.3))+' Ω','A made-up magnetic material94'+Math.round(100/6)+'%'+Math.round(376.73*2/3)+' Ω',
        '2πfε is '+(2*pi*1e6*80*8.854e-12).toFixed(4)+' S/m','For sea water at 1 MHz that is '+Math.round(100/Math.sqrt(pi*1e6*4e-7*pi*4))+' cm','For copper at 24 GHz it is '+(1e6/Math.sqrt(pi*24e9*4e-7*pi*5.8e7)).toFixed(1)+' µm',
        '= −'+(-gamma).toFixed(2),'when the insulator has only about '+(9.2/4).toFixed(1)+' MV/m','The reflected power is Γ² = '+(100*gamma*gamma).toFixed(1)+'%','That is the worst case, '+Math.round(back(lambda/4/Math.sqrt(3),3))+'% for this plastic','The first reflection is '+((n=>(n-1)/(n+1))(Math.sqrt(3))).toFixed(2)+' of the field. The second is a little weaker, '+((n=>{const r=(n-1)/(n+1);return r*(1-r*r)})(Math.sqrt(3))).toFixed(2)+'.','(εr − 1)/(εr + 1) = '+(2/4).toFixed(1)+' of the field, and 0.5² is '+Math.round(back(lambda/4/Math.sqrt(3),3))+'%','= '+(lambda/2/Math.sqrt(3)).toFixed(2)+' mm','it stays below 3%');
    assert(back(3.25,3)<3&&back(3.75,3)<3&&back(3.25,3)>2);
    // The two good settings of the thickness slider between 2 and 8 mm.
    const steps=Array.from({length:25},(_,k)=>2+k/4),best=(a,b)=>steps.filter(d=>d>=a&&d<=b).reduce((p,d)=>back(d,3)<back(p,3)?d:p);
    assert.equal(best(2,5),3.5);assert.equal(best(5.5,8),7.25);
}
