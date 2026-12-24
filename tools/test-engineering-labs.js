'use strict';
// Every slider setting of the labs outside Modules 31 and 32, against a second method.
// None of these checks repeats the arithmetic in the lesson.
const {verify}=require('./test-astra-module-31');
const assert=require('node:assert/strict');
const {picture,close,one,colors,answers,says}=require('./lab-picture');
answers('lessons/module-10/lesson-15.html',Math.min(2030+95,2026+120),12*20-30);
answers('lessons/module-21/lesson-14.html',17*25*0.2,Math.min(1000/17,(1+21-2*0.5-3)/0.25));
answers('lessons/module-21/lesson-15.html',20*10/(4*Math.PI*10**2),100*(0.08/0.2+0.15/(900/1500)));
answers('lessons/module-27/lesson-29.html',1800/3**2,Math.ceil(350*12*10/(5000*0.6*0.8)));
answers('lessons/module-04/lesson-04.html',0.02/(1.602e-19*1e16*1200*1e-5),120*Math.sqrt(0.8/(0.8+5)));
answers('lessons/module-27/lesson-31.html',120+30,Math.hypot(240-104*Math.cos(Math.PI/6),104*Math.sin(Math.PI/6)));
answers('lessons/module-27/lesson-30.html',100*151200/(350*30*24),12*Math.max(420*0.9/0.8,0.8*640));
answers('lessons/module-27/lesson-32.html',100*Math.hypot(28,12,6)/80,90*0.6*3);
answers('lessons/module-27/lesson-33.html',3*Math.sin(Math.acos(480/(60*20))),(1.1*8760+4.4*8760*0.16)/1000);
answers('lessons/module-27/lesson-34.html',120-0.3*(120/0.8),(116/(1000*(277-0.08*277/0.2)/1000))**2);
answers('lessons/module-27/lesson-35.html',Math.sqrt(150**2-90**2),150-Math.sqrt(150**2-(50+Math.sqrt(150**2-120**2))**2));

// 3-13. The lesson steps the loop. Here the closed form comes from the roots of z² − z + a.
verify(3,[
    (gain,period,svg,result)=>{
        const a=gain*period/1000;
        if(a>1-1e-9){
            assert.match(result,a>1+1e-9?/Unstable/:/swings forever/);
            return [a,-1];
        }
        if(a<=0.25){assert.match(result,/without overshoot/);return [a,0]}
        const r=Math.sqrt(a),angle=Math.acos(1/(2*r)),b=((1-a)/r-Math.cos(angle))/Math.sin(angle);
        let low=0;
        for(let k=0;k<=400;k++)low=Math.min(low,r**k*(Math.cos(k*angle)+b*Math.sin(k*angle)));
        return [a,-100*low];
    }
],13);

// 21-13. The error chance comes from integrating the Gaussian curve itself.
const upper=x=>{
    const steps=4000,h=12/steps;let sum=0;
    for(let i=0;i<=steps;i++)sum+=(i===0||i===steps?1:i%2?4:2)*Math.exp(-((x+i*h)**2)/2);
    return sum*h/3/Math.sqrt(2*Math.PI);
};
const fiber=new Set();
verify(21,[
    (db,bits,svg,result)=>{
        const side=2**(bits/2),power=2*(side*side-1)/3,snr=10**(db/10);
        // Unit half-spacing: levels ±1, ±3 … have the mean power above, so sigma follows from the SNR.
        const sigma=Math.sqrt(power/snr/2),inner=2*upper(1/sigma),edge=upper(1/sigma);
        const right=((side-2)*(1-inner)+2*(1-edge))/side;
        const limit=Math.log(1+snr)/Math.LN2;
        assert.equal(result.includes('past the Shannon limit'),bits>limit);
        assert.equal((svg.match(/<circle /g)||[]).length,2*side*side);
        assert.equal(svg.includes('Circles apart'),3*sigma<1);
        return [1-right*right,limit];
    },
    // 21-14. Light as milliwatts instead of decibels, and the spread against the length of one bit.
    (km,rate,svg,result)=>{
        const fresh=10**(-km/40)*10**-0.1,aged=fresh/10**0.3,small=1e-9;
        const strong=fresh>10**-0.7*(1+small),weak=aged<10**-2.4*(1-small);
        // 1,176 ps/nm is the limit at 10 Gb/s, where a bit lasts 100 ps. It falls with the square of the bit length.
        const bit=1000/rate,share=17*km/(1176*(bit/100)**2),overlap=share>1;
        assert.equal(result.includes('too much light'),strong);
        assert.equal(result.includes('too little light'),weak);
        assert.equal(result.includes('pulses overlap'),overlap);
        assert.equal(result.endsWith('Works'),!(strong||weak||overlap));
        fiber.add([strong,weak,overlap].map(Number).join(''));
        const p=picture(svg),X=dbm=>10-dbm*34/3;
        close(one(p.dots,d=>d.fill===colors.gold,'new light').cx,X(10*Math.log10(fresh)),'new light');
        close(one(p.dots,d=>d.fill===colors.blue,'aged light').cx,X(10*Math.log10(aged)),'aged light');
        const zones=p.rects.filter(r=>r.y===28);
        [[0,-7],[-7,-24],[-24,-30]].forEach(([from,to],i)=>{close(zones[i].x,X(from),'zone '+i);close(zones[i].x+zones[i].width,X(to),'end of zone '+i)});
        assert.deepEqual(zones.map(r=>r.stroke),[colors.red,colors.green,colors.red]);
        const bar=one(p.rects,r=>r.y===142&&r.fill!=='none','spread bar');
        close(bar.width,170*Math.min(share,2),'spread bar');
        assert.equal(bar.stroke,overlap?colors.red:colors.blue);
        close(one(p.lines,l=>l.stroke===colors.gold,'limit line').x1,bar.x+170,'limit line');
        return [10*Math.log10(aged),share];
    },
    // 21-15. The field strength doubles at a perfect reflector. S = E²/377 brings it back to a power density.
    (metres,watts,svg,result)=>{
        const z=119.9169832*Math.PI,field=2*Math.sqrt(z*watts*4/(4*Math.PI))/metres,density=field*field/z;
        let far=0,step=16;
        while(step>1e-12){if(4*4*watts/(4*Math.PI*(far+step)**2)>=3)far+=step;step/=2;}
        assert.equal(result.includes('Within both limits'),density<=3);
        assert.equal(result.includes('Above both limits'),density>15);
        const p=picture(svg),X=m=>30+25.8*m,zones=p.rects.filter(r=>r.y===40),near=far/Math.sqrt(5);
        [[0,near],[near,far],[far,12.6]].forEach(([from,to],i)=>{
            assert(Math.abs(zones[i].x-X(from))<1e-6&&Math.abs(zones[i].x+zones[i].width-X(to))<1e-6,'zone '+i);
        });
        assert.deepEqual(zones.map(r=>r.stroke),[colors.red,colors.gold,colors.green]);
        close(p.dots[0].cx,X(metres),'person');
        return [density,far];
    }
],13);
assert(['000','100','010','001'].every(k=>fiber.has(k)),'The fiber lab needs a setting that works and one for each single fault');

const verdicts=new Set(),clocks=new Map();
verify(27,[
    // 27-25. Solve the circuit as impedances, with the motor seen through the transformer.
    (tap,strength,svg,result)=>{
        const k=tap/100,source=1/strength,motor=1/3/k**2,current=1/(source+motor);
        const dip=100*current*source,torque=100*(k*current*motor)**2;
        const works=dip<=5&&torque>=45;
        verdicts.add(works);
        assert.equal(result.endsWith('Works'),works);
        assert.equal(result.includes('too deep'),dip>5);
        assert.equal(result.includes('will not move'),torque<45);
        return [dip,torque];
    },
    // 27-26. The three fixtures written out as a table.
    (ignite,division,svg,result)=>{
        const a=ignite>=230,b=division===2&&ignite>=135,c=ignite>=200;
        assert.equal((svg.match(/>passes</g)||[]).length,a+b+c);
        assert.equal(result.includes('None of the three'),!(a||b||c));
        return [a+b+c,+a,+b,+c];
    },
    // 27-27. Add the modules one by one, one degree at a time.
    (count,cold,svg,result)=>{
        let one=49.5;
        for(let t=25;t>cold;t--)one+=49.5*0.27/100;
        let string=0;
        for(let i=0;i<count;i++)string+=one;
        assert.equal(result.includes('Under the limit'),string<=1000);
        return [string,Number(string<=1000)];
    },
    // 27-28. Potentials of two point currents in even soil, with a 1 ohm electrode.
    (position,distance,svg,result)=>{
        const potential=(x,self)=>(self?1:1/x)-1/(distance-(self?0:x));
        const reading=share=>100*(potential(0,true)-potential(share*distance,false));
        assert(result.startsWith('Probe at '+(position*distance/100).toFixed(1)+' m of '+distance+' m'));
        return [reading(position/100),reading(0.72)-reading(0.52)];
    },
    // 27-29. The angle form of the law for each lamp, candela × cos³ / h².
    (height,gap,svg,result)=>{
        const at=x=>[-3,-1,1,3].map(k=>{
            const angle=Math.atan2(Math.abs(x-k*gap/2),height);
            return 4000*Math.cos(angle)/Math.PI*Math.cos(angle)**3/height**2;
        }).reduce((a,b)=>a+b);
        assert(result.includes('or '+Math.round(100*at(0)/at(gap/2))+'%'));
        const p=picture(svg),X=m=>193+18.375*m,Y=lux=>169-0.152*lux;
        assert.deepEqual(p.rects.map(r=>Math.round(1e6*(r.x+8))),[-3,-1,1,3].map(k=>Math.round(1e6*X(k*gap/2))));
        for(const [color,x] of [[colors.green,gap/2],[colors.gold,0]]){
            const dot=one(p.dots,d=>d.fill===color,'desk');
            close(dot.cx,X(x),'desk place');close(dot.cy,Y(at(x)),'desk light');
        }
        const curve=p.curves[0].points;
        for(const i of [0,75,150,210,300]){close(curve[i][0],X(-8+16*i/300),'curve');close(curve[i][1],Y(at(-8+16*i/300)),'curve')}
        return [at(gap/2),at(0)];
    },
    // 27-30. Bill the kVA at the lowest power factor that is allowed.
    (peak,pf,svg,result)=>{
        const kva=peak/pf*100,adjusted=pf<95?0.95*kva:peak,billed=[400,adjusted].sort((a,b)=>b-a)[0];
        assert.equal(result.includes('last summer'),adjusted<400);
        assert.equal(result.includes('low power factor'),adjusted>=400&&pf<95);
        const p=picture(svg);
        [['Measured',peak,colors.blue],['Adjusted',adjusted,colors.green],['Billed',billed,colors.gold]].forEach(([name,kw,color],i)=>{
            const bar=one(p.rects,r=>r.stroke===color,name);
            close(bar.height,142*kw/900,name);close(bar.y+bar.height,168,name+' foot');
            assert.equal(one(p.texts,t=>t.text===name,name).x,bar.x+31);
            assert(p.texts.some(t=>t.x===bar.x+31&&t.text===kw.toFixed(0)),name+' value');
        });
        close(one(p.lines,l=>l.stroke===colors.gold,'floor').y1,168-142*400/900,'floor');
        for(const v of [300,600,900])close(one(p.texts,t=>t.x===40&&t.text===String(v),'axis').y-5,168-142*v/900,'axis');
        return [adjusted,billed,billed*10];
    },
    // 27-31. Measure the readings on the drawing itself.
    (clock,percent,svg,result)=>{
        const p=picture(svg),scale=100/400,far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/scale;
        const [A,B,C]=one(p.curves,c=>c.stroke===colors.blue,'high side').points;
        const [a,b,c]=one(p.curves,c=>c.stroke===colors.gold,'low side').points;
        assert.deepEqual(a,A);
        for(const [from,to] of [[A,B],[B,C],[C,A]])close(far(from,to),400,'test voltage');
        for(const [from,to] of [[a,b],[b,c],[c,a]])close(far(from,to),4*percent,'low side');
        // Down the page is positive in a drawing, so a growing angle turns clockwise, which is a lag.
        const turn=q=>Math.atan2(q[1]-A[1],q[0]-A[0])*180/Math.PI;
        const lag=Math.round(((turn(b)-turn(B)+720)%360)*1e6)/1e6;
        assert.equal(lag%360,30*clock);
        assert(turn(C)>turn(B),'the order is A, B, C');
        assert(result.includes('lags by '+30*clock+'°'));
        const readings=[far(B,b),far(C,b),far(B,c)];
        p.rects.forEach((bar,k)=>close(bar.width,readings[k]*0.18,'bar '+k));
        const others=clocks.get(percent)||[];
        assert(others.every(r=>r.some((v,k)=>Math.abs(v-readings[k])>1)),'each clock number has its own readings');
        clocks.set(percent,[...others,readings]);
        return readings;
    },
    // 27-32. Take the RMS from samples. The neutral is the sum of three phases, each a third of a cycle later.
    (third,fifth,svg,result)=>{
        const i=(n,late=0)=>{const x=2*Math.PI*(n/720-late/3);return Math.SQRT2*(100*Math.sin(x)-third*Math.sin(3*x)+fifth*Math.sin(5*x))};
        const all=Array.from({length:720},(_,n)=>n),rms=f=>Math.sqrt(all.reduce((s,n)=>s+f(n)**2,0)/720);
        const phase=rms(n=>i(n)),neutral=rms(n=>i(n)+i(n,1)+i(n,2));
        const rest=rms(n=>i(n)-Math.SQRT2*100*Math.sin(2*Math.PI*n/720));
        // In the drawing, three points of the blue curve that lie 120 degrees apart add up to the gold curve.
        const p=picture(svg),amps=c=>one(p.curves,l=>l.stroke===c,'curve').points.map(q=>(169-q[1])*700/152-350);
        const [blue,gold]=[amps(colors.blue),amps(colors.gold)];
        for(const n of [0,17,33,50,71,99])close(blue[n]+blue[n+100]+blue[n+200],gold[n],'neutral at '+n);
        close(blue[10],i(24),'phase');
        assert(blue.concat(gold).every(v=>Math.abs(v)<=350),'the curves stay in the picture');
        assert(result.includes((neutral/phase).toFixed(2)+' times the phase'));
        return [phase,neutral<1e-6?0:neutral,rest];
    },
    // 27-33. Find the load by bisection where both losses are equal, then try every other load.
    (core,copper,svg)=>{
        let low=0,high=3;
        for(let k=0;k<100;k++){const x=(low+high)/2;if(copper*x*x<core)low=x;else high=x}
        const share=x=>100*(1-(core+copper*x*x)/(1e5*x+core+copper*x*x)),best=100/(1+2*Math.sqrt(core*copper)/1e5);
        for(let x=0.01;x<1.5;x+=0.001)assert(share(x)<=best+1e-9,'a better load at '+x);
        const p=picture(svg),dot=one(p.dots,d=>d.fill===colors.green,'crossing');
        close(dot.cx,46+294*low/1.5,'best load');close(dot.cy,169-152*core/4000,'loss');
        const blue=one(p.curves,c=>c.stroke===colors.blue,'copper').points;
        close(blue[200][1],169-152*copper/4000,'copper loss at full load');close(blue[100][1],169-152*copper/4/4000,'copper loss at half load');
        assert(one(p.curves,c=>c.stroke===colors.gold,'core').points.every(q=>Math.abs(q[1]-dot.cy)<1e-6),'the core loss is level');
        return [low,best,share(1),core+copper];
    },
    // 27-34. Replace source and wires by one source with one resistance.
    (bond,body,svg)=>{
        const back=bond/1000,open=277*back/(0.1+back),inside=0.1*back/(0.1+back);
        const current=open/(inside+body),touch=current*body,time=Math.exp(2*Math.log(0.116/current));
        assert(time>0.0083&&time<3,'the formula holds here');
        const p=picture(svg),dot=one(p.dots,d=>d.fill===colors.gold,'moment'),blue=one(p.curves,c=>c.stroke===colors.blue,'limit').points;
        close(dot.cx,46+294*time/2,'time');close(dot.cy,169-152*current*1000/600,'body current');
        close(one(p.lines,l=>l.stroke===colors.gold,'body').y1,dot.cy,'body line');
        for(const [x,y] of [blue[0],blue[60],blue[196]])close((169-y)*600/152*Math.sqrt((x-46)*2/294),116,'limit curve');
        return [(277-touch)/0.1,touch,1000*current,time];
    },
    // 27-35. Push the ball along the ground until it touches the tip. Then look for the farthest roof that it does not touch.
    (mast,roof,svg)=>{
        const bisect=(test,low,high)=>{for(let k=0;k<100;k++){const x=(low+high)/2;if(test(x))low=x;else high=x}return low};
        const center=bisect(x=>Math.hypot(x,150-mast)<150,0,300);
        // Compare squares: at a roof height of 0 the ball only just touches the ground.
        const reach=bisect(x=>(center-x)**2>150**2-(150-roof)**2,-1,center);
        const p=picture(svg),px=0.98,at=(x,y)=>[(x-46)/px-150,(169-y)/px];
        for(const side of [1,-1]){
            const arc=one(p.curves,c=>c.points.at(-1)[0]>193===side>0,'arc').points.map(q=>at(...q));
            arc.forEach(([x,y])=>assert(Math.abs(Math.hypot(x-side*center,y-150)-150)<1e-6,'the arc belongs to the ball'));
            close(arc[0][0],0,'tip');assert(Math.abs(arc[0][1]-mast)<1e-6,'tip');assert(Math.abs(arc.at(-1)[1])<1e-6,'ground');
        }
        const box=one(p.rects,r=>r.stroke===colors.green,'building');
        assert(Math.abs(box.width/px-2*reach)<1e-6&&Math.abs(box.height/px-roof)<1e-6,'building');
        const cones=p.lines.filter(l=>l.stroke===colors.gold);
        assert.equal(cones.length,2);
        for(const l of cones)assert(Math.abs(Math.abs(l.x2-l.x1)-Math.abs(l.y2-l.y1))<1e-6,'the cone is as wide as it is high');
        return [center,reach,mast-roof];
    }
],25);
// Numbers in the text of 27-32 to 27-35.
{
    const file=n=>'lessons/module-27/lesson-'+n+'.html',c=x=>Math.round(x).toLocaleString('en-US');
    const phase=(a,b=0)=>Math.hypot(100,a,b),beats=[0,35,40,70].map(a=>3*a>phase(a));
    assert.deepEqual(beats,[false,false,true,true]);
    says(file(32),'Each phase carries '+c(phase(40,20))+' A','the neutral carries '+3*40+' A and gets hot','At 35% the neutral carries '+3*35+' A and a phase '+c(phase(35))+' A. At 40% it is '+3*40+' A against '+c(phase(40))+' A',
        'carries '+3*70+' A, which is '+(210/phase(70)).toFixed(2)+' times','√12,000 = '+c(Math.sqrt(12000))+' A','√2,000 / 100 = '+c(Math.sqrt(2000))+'%','√3 = '+Math.sqrt(3).toFixed(2)+' times the phase current');
    // Short pulses at each peak: the neutral carries √3 times the phase current as long as the pulses of the phases do not overlap.
    for(const width of [30,45,60,90]){
        const pulse=d=>{d=(d%360+360)%360;const at=(middle,sign)=>Math.abs(d-middle)<width/2?sign*Math.cos(Math.PI*(d-middle)/width):0;return at(90,1)+at(270,-1)};
        let one=0,all=0;
        for(let k=0;k<7200;k++){const d=k/20,sum=pulse(d)+pulse(d-120)+pulse(d+120);one+=pulse(d)**2;all+=sum**2}
        const ratio=Math.sqrt(all/one);
        assert(width<=60?Math.abs(ratio-Math.sqrt(3))<1e-3:ratio<1.6,'pulses of '+width+' degrees: '+ratio);
    }
    const lost=(core,copper,x)=>core+copper*x*x;
    says(file(33),'300 + 0.09 × 1,200 = '+c(lost(300,1200,0.3))+' W','800 + 0.09 × 700 = '+c(lost(800,700,0.3))+' W','The best load of the first is '+c(100*Math.sqrt(300/1200))+'%, and that of the second is '+c(100*Math.sqrt(800/700))+'%',
        '96 V × 41.67 A = '+c(96*1e5/2400)+' VA','= '+(1e7/101500).toFixed(1)+'%','= '+(5e6/50600).toFixed(1)+'%','96 / 41.67 = '+(96/(1e5/2400)).toFixed(2)+' Ω','= '+(1200/(1e5/2400)**2).toFixed(3)+' Ω',
        '= '+Math.sqrt((96*24e2/1e5)**2-(1200*(2400/1e5)**2)**2).toFixed(2)+' Ω','96 V is '+100*96/2400+'% of 2,400 V','240² / 300 = '+240**2/300+' Ω','240 / 192 = '+300/240+' A',
        // The magnetizing part carries the reactive power of the test.
        '= '+(Math.sqrt((240*9)**2-300**2)/240).toFixed(1)+' A','= '+(240**2/Math.sqrt((240*9)**2-300**2)).toFixed(0)+' Ω');
    // Voltage drop at full load from the full phasor sum, not from the short formula in the text.
    const r=0.012,x=Math.sqrt(0.04**2-r**2),drop=100*(Math.hypot(0.8+r,0.6+x)-1);
    assert(Math.abs(drop-3.25)<0.05,'drop '+drop);
    says(file(33),'= '+(100*r).toFixed(2)+'%','= '+(100*x).toFixed(2)+'%','1.20 × 0.8 + 3.82 × 0.6 = '+(100*(r*0.8+x*0.6)).toFixed(2)+'%');
    const fault=(bond,body=1000)=>{const back=bond*body/(bond+body),u=277*back/(0.1+back);return {amps:277/(0.1+back),volts:u,time:(116*body/1000/u)**2}};
    const [good,bad,thin]=[fault(0.1),fault(0.2),fault(0.05)],rod=fault(25);
    says(file(34),'It rises from '+c(good.volts)+' to '+c(bad.volts)+' V','falls from '+good.time.toFixed(2)+' to '+bad.time.toFixed(2)+' s','falls from '+c(good.amps)+' to '+c(bad.amps)+' A','the case has '+c(thin.volts)+' V during the fault, and that drives '+c(thin.volts)+' mA',
        '277 / 0.2 = '+c(good.amps)+' A','277 / 2 = '+277/2+' V','(116 / 138.5)² = '+good.time.toFixed(2)+' s','277 / 25.1 = '+c(rod.amps)+' A',c(rod.volts)+' V until someone finds it','That is '+15/0.1+' times as much','for 95.5% of adults of 50 kg or more','Body of 1,000 Ω'+c(good.volts)+' mA for a short timeUp to '+c(rod.volts)+' mA without end','the limit then comes after only '+fault(0.1,500).time.toFixed(2)+' s');
    const page=require('node:fs').readFileSync(file(34),'utf8');
    assert(page.includes('not a safe time')&&!/in danger/.test(page),'27-34 must not name a safe time');
    const side=y=>Math.sqrt(y*(300-y)),reach=(h,y)=>side(h)-side(y);
    assert(reach(70,20)>50&&reach(80,20)<60);
    says(file(35),'covered up to '+(100-30)+' ft away','A newer rule gives only '+c(reach(100,30))+' ft','That adds only '+c(reach(150,30)-reach(100,30))+' ft','At 50 ft the sphere gives '+c(reach(50,20))+' ft and the cone only '+(50-20)+' ft',
        'At 150 ft the sphere gives '+c(reach(150,20))+' ft, but the cone promises '+(150-20)+' ft','√(100 × 200) = '+c(side(100))+' ft','√(30 × 270) = '+side(30)+' ft',c(side(100))+' − 90 = '+c(reach(100,30))+' ft','twice the height200 ft','the common model today'+c(side(100))+' ft','the 51 ft in the example become '+c(100-Math.sqrt(100**2-70**2))+' ft');
}
// Numbers in the text of 4-4 and 27-31.
{
    const e=1.602e-19,eps=11.7*8.854e-14,kT=0.02585;
    const at=(Nd,v)=>{const step=kT*Math.log(Nd*1e18/1e20)-v,w=Math.sqrt(2*eps/e*(1/Nd+1e-18)*step);return [step,1e4*w,1e10*eps/w]};
    const [rest,back]=[at(1e16,0),at(1e16,-2)];
    says('lessons/module-04/lesson-04.html','The step grows from '+rest[0].toFixed(2)+' to '+back[0].toFixed(2)+' eV','The empty region widens from '+rest[1].toFixed(2)+' to '+back[1].toFixed(2)+' µm','The capacitance falls from '+rest[2].toFixed(0)+' to '+back[2].toFixed(0)+' pF',
        'The empty region is '+at(1e17,0)[1].toFixed(2)+' µm wide with 10¹⁷ donors and '+at(1e15,0)[1].toFixed(2)+' µm wide with 10¹⁵','10¹⁶ donors put it '+(kT*Math.log(1e6)).toFixed(2)+' eV above the middle',
        '= '+(1/(e*3e19)).toFixed(2)+' Ω·cm','= '+Math.round(0.01/1e-7/(e*3e19)/1000)+' kΩ','D is '+(1000*kT).toFixed(1)+' cm²/s','10²¹ = '+(Math.round(e*1000*kT*1e21/100)*100).toLocaleString('en-US')+' A/cm²',
        'the built-in voltage, '+rest[0].toFixed(2)+' V','2ε/q = '+(2*eps/e/1e7).toFixed(2)+' × 10⁷','= '+(rest[1]*10).toFixed(1)+' × 10⁻⁵ cm = '+rest[1].toFixed(2)+' µm');
    const far=(u,degrees)=>Math.hypot(400-u*Math.cos(degrees*Math.PI/180),u*Math.sin(degrees*Math.PI/180));
    says('lessons/module-27/lesson-31.html','You read '+far(160,60).toFixed(1)+' V from C to b and also from B to c, and '+far(160,0).toFixed(0)+' V from B to b','√(160,000 + 25,600 − '+Math.round(2*400*160*Math.cos(Math.PI/6)).toLocaleString('en-US')+') = '+far(160,30).toFixed(0)+' V',
        'I read about '+Math.round(200*Math.sin(Math.PI/12))+'% of the line-to-neutral voltage','VA = 277 V at 0°VAB = 480 V at 30°','VB = 277 V at −120°VBC = 480 V at −90°','VC = 277 V at 120°VCA = 480 V at 150°');
}
// Four readings leave no doubt in 27-31, even if two leads are swapped. Three do leave one.
{
    const phase=(size,angle)=>[size*Math.cos(angle*Math.PI/180),size*Math.sin(angle*Math.PI/180)],far=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
    const measure=(clock,order,share)=>{
        const high=[90,-30,210].map(a=>phase(400/Math.sqrt(3),a)),low=order.map(k=>phase(share*400/Math.sqrt(3),[90,-30,210][k]-30*clock));
        const lift=[0,1].map(k=>high[0][k]-low[0][k]),[,b,c]=low.map(p=>[p[0]+lift[0],p[1]+lift[1]]),[,B,C]=high;
        return [far(B,b),far(C,b),far(B,c),far(C,c)];
    };
    const same=(p,q,n)=>p.slice(0,n).every((v,k)=>Math.abs(v-q[k])<1);
    let three=0;
    for(const share of [0.2,0.3,0.4,0.5,0.6])for(let shown=0;shown<12;shown++){
        const right=measure(shown,[0,1,2],share);
        close(right[0],right[3],'C–c equals B–b in the right order');
        for(let clock=0;clock<12;clock++)for(const order of [[1,0,2],[0,2,1],[2,1,0]]){
            const wrong=measure(clock,order,share);
            assert(!same(wrong,right,4),'swapped leads pass at '+clock);
            if(same(wrong,right,3))three++;
        }
    }
    assert(three>0);
    const [right,wrong]=[measure(0,[0,1,2],0.4),measure(6,[1,0,2],0.4)];
    assert(same(wrong,right,3));
    says('lessons/module-27/lesson-31.html','it gives '+wrong[0].toFixed(0)+' V, '+wrong[1].toFixed(1)+' V and '+wrong[2].toFixed(1)+' V, just like clock number 0. But C–c is '+wrong[3].toFixed(0)+' V instead of '+right[3].toFixed(0)+' V');
    // Swapped leads can also give C–c equal to B–b. Only the size of the readings tells.
    const [crossed,six]=[measure(0,[0,2,1],0.4),measure(6,[0,1,2],0.4)];
    close(crossed[0],crossed[3],'b and c swapped');close(crossed[1],crossed[2],'b and c swapped');
    assert(crossed[0]>crossed[1],'the table reads this as 6');
    says('lessons/module-27/lesson-31.html','Then both are '+crossed[0].toFixed(1)+' V, and the table says 6. But a real 6 gives '+six[0].toFixed(0)+' V');
    // A supply with the other phase order mirrors both triangles and changes no reading.
    const mirror=(clock,share)=>{
        const high=[90,210,-30].map(a=>phase(400/Math.sqrt(3),a)),low=[90,210,-30].map(a=>phase(share*400/Math.sqrt(3),a+30*clock));
        const lift=[0,1].map(k=>high[0][k]-low[0][k]),[,b,c]=low.map(p=>[p[0]+lift[0],p[1]+lift[1]]),[,B,C]=high;
        return [far(B,b),far(C,b),far(B,c),far(C,c)];
    };
    for(let clock=0;clock<12;clock++)mirror(clock,0.4).forEach((v,k)=>close(v,measure(clock,[0,1,2],0.4)[k],'other supply order'));
}
// The table of 27-31, read from the page and compared with the distances.
{
    const text=require('node:fs').readFileSync('lessons/module-27/lesson-31.html','utf8');
    const rows=[...text.matchAll(/<tr><td>([BC]–[bc]) and ([BC]–[bc])<\/td><td>([BC]–[bc]) is (smaller|larger)<\/td><td>(\d+)<\/td><\/tr>/g)];
    assert.equal(rows.length,6);
    for(const [,x,y,odd,word,clock] of rows){
        const all=Object.fromEntries(['B–b','C–b','B–c'].map((k,i)=>[k,clocks.get(40)[clock][i]]));
        close(all[x],all[y],'equal pair at '+clock);
        assert.equal(all[odd]>all[x],word==='larger','odd one at '+clock);
    }
    // The winding on one core leg and its partner point the same way in the drawing.
    const {createLessonContext,extractScripts}=require('./validate-schematics');
    const {document,context}=createLessonContext(text);
    for(const script of extractScripts(text))require('node:vm').runInContext(script,context);
    const angle=l=>Math.atan2(l.y1-l.y2,l.x2-l.x1)*180/Math.PI;
    const gold=picture(document.getElementById('phasor-windings').innerHTML).lines.filter(l=>l.stroke===colors.gold);
    assert.equal(gold.length,2);
    close(angle(gold[0]),60,'C to A');close(angle(gold[1]),60,'a');
    const line=one(picture(document.getElementById('phasor-lines').innerHTML).lines,l=>l.stroke===colors.gold,'AB');
    close(angle(line),120,'AB');close(Math.hypot(line.x2-line.x1,line.y2-line.y1)/58,Math.sqrt(3),'AB');
}
// 4-4. Balance the charge on both sides, and take the capacitance as charge per volt.
verify(4,[
    (power,volts,svg)=>{
        const e=1.602e-19,eps=11.7*8.854e-14,Nd=10**power,Na=1e18;
        const barrier=v=>0.02585*(Math.log(Nd/1e10)+Math.log(Na/1e10))-v;
        const depth=v=>{
            let low=0,high=1;
            // The triangle of field on each side, with equal charge on both.
            for(let k=0;k<100;k++){const x=(low+high)/2,field=e*Nd*x/eps;if(field*(x+x*Nd/Na)/2<barrier(v))low=x;else high=x}
            return low;
        };
        const xn=depth(volts),xp=xn*Nd/Na,h=1e-3,charge=v=>e*Nd*depth(v);
        const farads=(8*(charge(volts-h)-charge(volts+h))-(charge(volts-2*h)-charge(volts+2*h)))/(12*h);
        const p=picture(svg),X=um=>46+98*(um+0.5),Y=ev=>169-152*(ev+4.5)/5.5;
        const band=p.rects[0];
        close(band.x,X(-xp*1e4),'left edge');close(band.x+band.width,X(xn*1e4),'right edge');
        const [free,bound]=[colors.blue,colors.green].map(c=>one(p.curves,q=>q.stroke===c,'band').points);
        close(free[0][1],Y(0),'p side');close(free[300][1],Y(-barrier(volts)),'n side');
        for(const k of [0,50,60,120,300])close(bound[k][1]-free[k][1],1.12*152/5.5,'gap');
        const fermi=p.lines.filter(l=>l.stroke===colors.gold);
        assert.equal(fermi.length,2);
        close(fermi[0].y1-fermi[1].y1,volts*152/5.5,'the Fermi levels part by the voltage');
        close(fermi[1].y1-free[300][1],(0.56-0.02585*Math.log(Nd/1e10))*152/5.5,'donors');
        return [barrier(volts),1e4*(xn+xp),farads*1e10];
    }
],4);
// 10-15. Real calendar dates instead of month arithmetic. The show is on 15 January 2027.
verify(10,[
    (first,wait,svg,result)=>{
        const day=m=>new Date(Date.UTC(2027,m,15)),show=day(0),provisional=day(first),full=day(first+wait);
        const inTime=(from,to)=>to<=new Date(Date.UTC(from.getUTCFullYear()+1,from.getUTCMonth(),15));
        const date=inTime(provisional,full)?provisional:full,us=inTime(show,date),abroad=date<show;
        assert.equal(result.includes('United States in time'),us);
        assert.equal(result.includes('Europe in time'),abroad);
        assert.equal((svg.match(/>too late</g)||[]).length,2-us-abroad);
        const p=picture(svg),X=m=>71+7.5*m;
        const blue=one(p.dots,d=>d.fill===colors.blue,'provisional'),green=one(p.dots,d=>d.fill===colors.green,'full application');
        close(blue.cx,X(first),'provisional');close(green.cx,X(first+wait),'full application');
        const year=one(p.rects,r=>r.stroke===colors.blue,'year'),grace=one(p.rects,r=>r.y===34,'grace');
        close(year.x,X(first),'year');close(year.width,90,'year');close(grace.x,X(0),'grace');close(grace.width,90,'grace');
        [['United States',us],['Europe',abroad]].forEach(([name,ok])=>{
            const row=one(p.texts,t=>t.text===name,name).y;
            assert.equal(one(p.rects,r=>r.y===row-15,name).stroke,ok?colors.green:colors.red);
            assert.equal(one(p.texts,t=>t.y===row&&t.x>100,name).text,ok?'date is in time':'too late');
        });
        return [12*(date.getUTCFullYear()-2027)+date.getUTCMonth(),Number(us),Number(abroad)];
    }
],15);
assert.deepEqual([...verdicts].sort(),[false,true],'The motor lab needs settings that work and settings that fail');
