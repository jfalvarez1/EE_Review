'use strict';
// Every slider setting of the labs outside Modules 31 and 32, against a second method.
// None of these checks repeats the arithmetic in the lesson.
const {verify}=require('./test-astra-module-31');
const assert=require('node:assert/strict');
const {picture,close,one,colors,answers,says}=require('./lab-picture');
// Linear equations by elimination. Each row holds the coefficients and then the right side.
const nodes=rows=>{
    const m=rows.map(r=>[...r]),n=m.length;
    for(let i=0;i<n;i++){
        const best=m.slice(i).reduce((p,r,k)=>Math.abs(r[i])>Math.abs(m[p][i])?k+i:p,i);
        [m[i],m[best]]=[m[best],m[i]];
        for(let k=0;k<n;k++)if(k!==i){const f=m[k][i]/m[i][i];for(let j=i;j<=n;j++)m[k][j]-=f*m[i][j]}
    }
    return m.map((r,i)=>r[n]/r[i]);
};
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

// A PI controller on a motor with one time constant, in small steps.
function piLoop(kp,ki,tau,end=6,h=5e-4){
    const f=(y,z)=>[(-y+kp*(1-y)+ki*z)/tau,1-y],seen=[0];
    let y=0,z=0,peak=0,last=0;
    for(let i=1;i*h<=end+h/2;i++){
        const a=f(y,z),b=f(y+h/2*a[0],z+h/2*a[1]),c=f(y+h/2*b[0],z+h/2*b[1]),d=f(y+h*c[0],z+h*c[1]);
        y+=h/6*(a[0]+2*b[0]+2*c[0]+d[0]);z+=h/6*(a[1]+2*b[1]+2*c[1]+d[1]);
        seen.push(y);peak=Math.max(peak,y);if(Math.abs(y-1)>0.02)last=i*h;
    }
    return {ends:ki?1:y,peak,last,trace:t=>seen[Math.round(t/h)]};
}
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
    },
    // 3-14. Solve y = 4u + 1 and u = -K y - F as two equations, for a disturbance of 1.
    (K,percent,svg,result)=>{
        const solve=share=>nodes([[1,-4,1],[K,1,-share/4]])[0];
        const y=solve(percent/100),alone=solve(0),p=picture(svg),Y=v=>169-1.52*v;
        const dot=one(p.dots,d=>d.r===5,'setting');
        close(dot.cx,46+294*percent/150,'setting');close(dot.cy,Y(100*Math.abs(y)),'setting');
        const [pale,blue]=[colors.ink,colors.blue].map(c=>one(p.curves,q=>q.stroke===c,'curve').points);
        for(const x of [0,80,100,150]){
            close(blue[2*x][1],Y(100*Math.abs(solve(x/100))),'blue at '+x);
            close(pale[2*x][1],Y(Math.abs(100-x)),'pale at '+x);
        }
        assert.equal(result.includes('opposite sign'),y<-1e-12);
        return [100*Math.abs(y),1/alone,y/alone];
    },
    // 3-15. The lesson uses the closed form. Here the motor and the sum of the error are stepped in time.
    (kp,ki,svg,result)=>{
        const {ends,peak,last,trace}=piLoop(kp,ki,0.2),past=ki>kp/0.2+1e-9,p=picture(svg),X=t=>46+294*t,Y=v=>169-109*v/1.6;
        assert.equal(peak>1+1e-8,past,'overshoot at '+kp+', '+ki);
        const curve=one(p.curves,()=>true,'curve').points;assert.equal(curve.length,251);
        for(const k of [0,5,25,100,250]){close(curve[k][0],X(k/250),'time');assert(Math.abs(curve[k][1]-Y(trace(k/250)))<1e-3,'speed at '+k/250)}
        close(one(p.lines,l=>l.stroke===colors.green,'target').y1,Y(1),'target');
        const dashed=p.lines.filter(l=>'stroke-dasharray' in l),band=p.rects;
        assert.equal(dashed.length,ki?0:1);assert.equal(band.length,ki?0:1);
        if(!ki){
            close(dashed[0].y1,Y(ends),'end');close(dashed[0].y2,Y(ends),'end');close(band[0].y,Y(1),'band');close(band[0].height,Y(ends)-Y(1),'band');
            assert(result.includes('ends at '+(100*ends).toFixed(1)+'% of the target. An error of '+(100-100*ends).toFixed(1)+'% stays.'));
            assert(p.texts.some(t=>t.text==='Error that stays: '+(100-100*ends).toFixed(1)+'%'));
        }else{
            assert(Math.abs(Number(result.match(/After ([\d.]+) s it stays within 2%/)[1])-last)<0.0056,'settling at '+kp+', '+ki);
            assert(p.texts.some(t=>t.text==='Error that stays: 0%'));
            const over=100*(peak-1),told=result.match(/shoots ([\d.]+)% past/);
            if(!past)assert(result.includes('does not shoot past it'));
            else if(told)assert(Math.abs(told[1]-over)<0.051,'overshoot at '+kp+', '+ki);
            else assert(result.includes('less than 0.1% past')&&over<0.051);
        }
        return [ends,100-100*ends,past?1:0];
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
    },
    // 21-16. Bessel functions from their recurrence, started far outside and scaled so that J0 + 2(J2 + J4 + …) = 1.
    (deviation,audio,svg,result)=>{
        const beta=deviation/audio,top=2*Math.ceil(beta/2)+40,J=Array(top+2).fill(0);
        J[top]=1e-60;
        for(let n=top;n>0;n--)J[n-1]=2*n/beta*J[n]-J[n+1];
        const scale=J.reduce((sum,v,n)=>sum+(n===0?v:n%2?0:2*v),0),size=n=>n>top?0:Math.abs(J[n]/scale);
        const p=picture(svg),X=f=>46+294*(f+150)/300,edges=c=>p.lines.filter(l=>l.stroke===c).map(l=>l.x1).sort((a,b)=>a-b);
        const want=[];
        for(let n=-150;n<=150;n++)if(Math.abs(n)*audio<=150&&size(Math.abs(n))>=0.01)want.push([X(n*audio),169-152*size(Math.abs(n))]);
        const stems=p.lines.filter(l=>l.stroke===colors.blue).sort((a,b)=>a.x1-b.x1);
        assert.equal(stems.length,want.length);
        stems.forEach((l,i)=>{close(l.x1,want[i][0],'line');close(l.y2,want[i][1],'line height')});
        const width=2*deviation+2*audio;
        edges(colors.gold).forEach((x,i)=>close(x,X((i?1:-1)*width/2),'rule'));
        edges(colors.green).forEach((x,i)=>close(x,X(i?100:-100),'channel'));
        assert.equal(result.includes('Fits'),width<=200);
        // All the power is 1. Take away what lies outside.
        let outside=0;
        for(let n=1;n<=top;n++)if(n*audio>width/2)outside+=2*size(n)**2;
        return [beta,width,100-100*outside];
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
    },
    // 27-36. Three sine waves, sampled. The neutral is their sum.
    (a,b,svg)=>{
        const c=300-a-b,steps=720,wave=(amps,late)=>Array.from({length:steps},(_,k)=>Math.SQRT2*amps*Math.cos(2*Math.PI*(k/steps-late/360)));
        const phases=[wave(a,0),wave(b,120),wave(c,240)],neutral=phases[0].map((_,k)=>phases.reduce((sum,w)=>sum+w[k],0));
        const square=w=>w.reduce((sum,i)=>sum+i*i,0)/steps,loss=0.05*[...phases,neutral].reduce((sum,w)=>sum+square(w),0);
        const p=picture(svg),amps=Math.sqrt(square(neutral)),chain=p.lines.filter(l=>[colors.blue,colors.green,colors.ink].includes(l.stroke));
        const long=l=>Math.hypot(l.x2-l.x1,l.y2-l.y1)/0.6;
        [a,b,c].filter(i=>i>=2).forEach((i,k)=>close(long(chain[k]),i,'arrow '+k));
        chain.slice(1).forEach((l,k)=>{close(l.x1,chain[k].x2,'head to tail');close(l.y1,chain[k].y2,'head to tail')});
        const gold=p.lines.filter(l=>l.stroke===colors.gold);
        assert.equal(gold.length,amps>=2?1:0);
        if(gold.length){close(long(gold[0]),amps,'neutral');close(gold[0].x1,chain[0].x1,'start');close(gold[0].x2,chain.at(-1).x2,'end');close(gold[0].y2,chain.at(-1).y2,'end')}
        const bars=p.rects;
        close(bars[0].height,60,'equal loads');close(bars[1].height,loss*0.04,'now');
        return [c,amps,loss,loss/15];
    },
    // 27-37. Search the speed at which the motor just carries the load. Then check the power.
    (supply,load,svg)=>{
        const torque=w=>0.5*(supply-0.5*w)/0.4;
        let low=0,high=1000;
        for(let k=0;k<100;k++){const w=(low+high)/2;if(torque(w)>load)low=w;else high=w}
        const amps=load/0.5,volts=0.5*low;
        assert(Math.abs(supply*amps-amps*amps*0.4-load*low)<1e-6,'power');
        const p=picture(svg),X=rpm=>46+294*rpm/5000,Y=t=>169-152*t/300,rpm=low*60/(2*Math.PI);
        const motor=one(p.lines,l=>l.stroke===colors.blue,'motor'),need=one(p.lines,l=>l.stroke===colors.gold,'load');
        close(motor.x1,X(0),'standstill');close(motor.y1,Y(torque(0)),'standstill');close(motor.y2,Y(0),'no load');
        assert(Math.abs(torque((motor.x2-46)/294*5000*Math.PI/30))<1e-6,'no load speed');
        close(need.y1,Y(load),'load');close(p.dots[0].cx,X(rpm),'speed');close(p.dots[0].cy,Y(load),'speed');
        return [rpm,amps,volts,torque(0)/0.5];
    },
    // 27-38. Step the rotor through the fault, add up both areas and search the critical angle.
    (load,ms,svg,result)=>{
        const H=4,ws=2*Math.PI*60,pm=load/100,deg=x=>x*180/Math.PI;
        const bisect=(test,low,high)=>{for(let k=0;k<100;k++){const x=(low+high)/2;if(test(x))low=x;else high=x}return low};
        const area=(f,from,to)=>{const n=2000,h=(to-from)/n;let sum=0;for(let i=0;i<=n;i++)sum+=f(from+i*h)*(i===0||i===n?1:i%2?4:2);return sum*h/3};
        const start=bisect(x=>Math.sin(x)<pm,0,Math.PI/2),last=bisect(x=>Math.sin(x)>pm,Math.PI/2,Math.PI);
        // 2H/ws times the acceleration is the power of the turbine. Nothing leaves during the fault.
        const push=pm*ws/(2*H),n=1000,h=ms/1000/n;let angle=start,speed=0;
        for(let i=0;i<n;i++){angle+=speed*h+push*h*h/2;speed+=push*h}
        const gained=area(()=>pm,start,angle),braking=angle<last?area(x=>Math.sin(x)-pm,angle,last):0;
        assert(Math.abs(H/ws*speed*speed-gained)<1e-9,'the gained area is the energy of the rotor');
        const critical=bisect(x=>pm*(x-start)<area(y=>Math.sin(y)-pm,x,last),start,last),limit=1000*Math.sqrt(2*(critical-start)/push);
        const p=picture(svg),X=d=>46+294*d/180,Y=v=>169-152*v/1.2,end=Math.min(deg(angle),180);
        const line=one(p.curves,c=>c.stroke===colors.blue,'curve').points;
        for(const [x,y] of line)close(y,Y(Math.sin((x-46)/294*Math.PI)),'curve');
        close(line[0][0],X(0),'curve starts');close(line.at(-1)[0],X(180),'curve ends');
        const shapes=[...svg.matchAll(/<polygon fill="([^"]+)"[^>]*points="([^"]+)"/g)].map(m=>[m[1],m[2].split(' ').map(q=>q.split(',').map(Number))]);
        const size=q=>Math.abs(q.reduce((sum,[x,y],i)=>{const [u,v]=q[(i+1)%q.length];return sum+x*v-u*y},0)/2)/(294/Math.PI*152/1.2);
        const [gold,green]=[colors.gold,colors.green].map(c=>shapes.filter(s=>s[0]===c));
        assert.equal(gold.length,1);assert.equal(green.length,angle<last?1:0);
        assert(Math.abs(size(gold[0][1])-pm*(end*Math.PI/180-start))<1e-6,'gold area');
        if(green.length)assert(Math.abs(size(green[0][1])-braking)<1e-3,'green area');
        const pale=p.dots.filter(d=>d.fill===colors.ink);
        assert.deepEqual(pale.map(d=>d.cx.toFixed(4)),[start,last].map(x=>X(deg(x)).toFixed(4)));
        const open=p.dots.filter(d=>d.fill===colors.gold);
        assert.equal(open.length,angle<=Math.PI?1:0);assert.equal(svg.includes('Cleared past 180°'),angle>Math.PI);
        if(open.length){close(open[0].cx,X(deg(angle)),'opens');close(open[0].cy,Y(Math.sin(angle)),'opens')}
        // Let the rotor swing on after the breaker opens. In step means that it turns back before the last angle.
        let d=angle,w=speed,back=w<=0;const dt=5e-4;
        for(let i=0;i<20000&&!back&&d<last;i++){const pull=x=>(pm-Math.sin(x))*ws/(2*H);const mid=w+pull(d)*dt/2;d+=mid*dt;w=mid+pull(d)*dt/2;back=w<=0}
        assert.equal(result.includes('In step.'),back,'swing at '+load+', '+ms);
        assert.equal(result.includes('Out of step.'),!back);
        return [deg(start),deg(angle),gained,braking,deg(critical),limit,limit-ms];
    },
    // 27-39. The currents in the rotor alternate at the slip frequency. Full torque needs 50 rpm, which is 50 × 4 / 120 Hz.
    (f,load,svg,result)=>{
        const slipHz=50*4/120*load/100,shaft=120*(f-slipHz)/4,volts=460/60*f;
        const p=picture(svg),X=rpm=>46+294*rpm/1900,Y=torque=>169-109*torque/100;
        close(one(p.rects,r=>r.fill===colors.blue,'voltage bar').width/one(p.rects,r=>r.fill==='none','full bar').width,volts/460,'bar');
        const motor=one(p.lines,l=>l.stroke===colors.blue,'motor'),load1=one(p.lines,l=>'stroke-dasharray' in l,'load'),at=one(p.dots,()=>true,'dot');
        [[motor.x1,X(30*f)],[motor.y1,Y(0)],[motor.x2,X(30*f-50)],[motor.y2,Y(100)],[load1.y1,Y(load)],[load1.y2,Y(load)],[at.cx,X(shaft)],[at.cy,Y(load)]].forEach(([got,want],i)=>close(got,want,'27-39 shape '+i));
        // The dot has to lie on the line of the motor.
        close((at.cx-motor.x1)/(motor.x2-motor.x1),load/100,'dot on the line');
        const pale=p.lines.filter(l=>l.x1!==l.x2&&l.y1!==l.y2&&l.stroke!==colors.blue);
        assert.deepEqual(pale.map(l=>Math.round((l.x1-46)*1900/294)/30),[15,30,45,60]);
        pale.forEach((l,i)=>close(one(p.texts,t=>t.text===[15,30,45,60][i]+' Hz','name').x,l.x2,'name of a pale line'));
        assert(p.texts.some(t=>t.text===volts.toFixed(0)+' V of 460 V')&&p.texts.some(t=>t.text==='The rotor is '+Math.round(30*f-shaft)+' rpm behind the field'));
        assert(result.includes('puts out '+volts.toFixed(0)+' V')&&(load===0?result.includes('keeps up with the field'):result.includes('the shaft turns at '+Math.round(shaft).toLocaleString('en-US')+' rpm. The slip is '+(100*slipHz/f).toFixed(1)+'%')));
        return [volts,30*f,shaft,100*slipHz/f];
    },
    // 27-40. The same formula with natural logarithms.
    (temp,water,svg,result)=>{
        const room=t=>Math.exp(Math.LN10*7.09-1567*Math.LN10/(273.15+t)),now=100*water/room(temp),shown=Math.min(100,now),spill=water-room(temp);
        const p=picture(svg),X=t=>46+294*t/80,Y=share=>169-109*share/100;
        close(one(p.rects,r=>r.fill===colors.blue,'bar').width/one(p.rects,r=>r.fill==='none','full bar').width,shown/100,'bar');
        const curve=one(p.curves,()=>true,'curve').points;assert.equal(curve.length,161);
        curve.forEach(([x,y],i)=>{assert(Math.abs(x-X(i/2))<.11&&Math.abs(y-Y(Math.min(100,100*water/room(i/2))))<.11,'27-40 curve '+i)});
        const at=one(p.dots,()=>true,'dot'),limit=one(p.lines,l=>'stroke-dasharray' in l,'limit');
        close(at.cx,X(temp),'dot');close(at.cy,Y(shown),'dot');close(limit.y1,Y(30),'limit');close(limit.y2,Y(30),'limit');
        close(one(p.texts,t=>t.text==='30%','name of the limit').y,Y(30)-6,'name of the limit');
        assert(p.texts.some(t=>t.text==='Oil: '+Math.round(shown)+'% full')&&p.texts.some(t=>t.text==='It can hold '+Math.round(room(temp))+' ppm of water'+(spill>0?'. The rest forms drops':'')));
        assert(result.includes('can hold '+Math.round(room(temp))+' ppm of water'));
        assert.equal(result.includes('small drops'),now>100);
        if(now<=100){assert(result.includes('is '+Math.round(now)+'% full'));assert.equal(result.includes('below the 30%'),Math.round(now)<30);assert.equal(result.includes('above the 30%'),Math.round(now)>30)}
        else assert(result.includes(spill<.5?'So it is full, and less than 1 ppm leaves it':'That is too much, and about '+Math.round(spill)+' ppm leave it'),'27-40 surplus '+spill);
        return [room(temp),now,shown,spill];
    },
    // 27-41. The lesson splits the power by the slip. Here the motion comes from the torque and the speed of the shaft, and the heat is what is missing.
    (load,rotor,svg,result)=>{
        const turn=rpm=>2*Math.PI*rpm/60,torque=30000/turn(1800)*load/100,rpm=1800-54*load/100*rotor/100,gap=torque*turn(1800),motion=torque*turn(rpm),heat=gap-motion,p=picture(svg);
        const [blue,green,gold]=[colors.blue,colors.green,colors.gold].map(c=>one(p.rects,r=>r.fill===c,'band'));
        close(blue.height,gap/500,'air gap');close(green.height,motion/500,'motion');close(green.y,blue.y,'top');close(gold.x,blue.x+blue.width,'branch');close(green.x,blue.x+blue.width,'motion starts');close(gold.y,green.y+green.height,'branch starts');
        assert(Math.abs(gold.width-Math.max(2,heat/500))<1e-6,'branch '+gold.width);
        const said=result.match(/^The slip is ([\d.]+)%, and the rotor turns at ([\d,]+) rpm\. ([\d,]+) W cross the air gap\. ([\d,]+) W heat the rotor, and ([\d,]+) W turn it\.$/).slice(1).map(v=>Number(v.replace(/,/g,'')));
        [[100*(1-rpm/1800),.0051],[rpm,.51],[gap,.01],[heat,.51],[motion,.51]].forEach(([want,off],i)=>assert(Math.abs(said[i]-want)<off,'27-41 words '+i+': '+said[i]));
        assert.equal(said[3]+said[4],said[2]);
        const c=v=>v.toLocaleString('en-US');
        for(const t of ['Field: 1,800 rpm','Rotor: '+c(said[1])+' rpm, slip '+said[0]+'%','Across the gap: '+c(said[2])+' W','Motion: '+c(said[4])+' W','Heat: '+c(said[3])+' W'])assert(p.texts.some(x=>x.text===t),t);
        return [100*(1800-rpm)/1800,rpm,gap,heat,motion];
    }
],25);
// 13-16. Integrate the output voltage over half a cycle.
verify(13,[
    (angle,volts,svg,result)=>{
        const rad=Math.PI/180,steps=7200,half=(from,to)=>{
            let sum=0;for(let k=0;k<steps;k++)sum+=Math.sin((from+(to-from)*(k+0.5)/steps)*rad);
            return Math.SQRT2*volts*sum/steps*(to-from)/180;
        };
        const steady=half(angle,angle+180),resistor=half(angle,180);
        const p=picture(svg),X=d=>46+294*d/360,Y=v=>169-152*(v+400)/800,wave=one(p.curves,q=>q.stroke===colors.blue,'output').points;
        // Before the pulse the old pair still conducts, so the output is the supply turned over.
        for(const d of [7,52,133,218,301,358]){
            const at=wave.filter(q=>Math.abs(q[0]-X(d))<1e-9);
            assert.equal(at.length,1);
            close(at[0][1],Y((d>angle&&d<angle+180?1:-1)*Math.SQRT2*volts*Math.sin(d*rad)),'output at '+d);
        }
        assert(Math.abs(one(p.lines,l=>l.stroke===colors.gold,'average').y1-Y(steady))<1e-4);
        assert.deepEqual(p.lines.filter(l=>l.stroke===colors.green).map(l=>l.x1),[angle,angle+180].map(X));
        assert.equal(result.includes('back')||result.includes('from the motor to the supply'),steady<-1e-6);
        return [steady,resistor];
    }
],16);
// Numbers in the text of 3-14, 13-16, 21-16, 27-36 and 27-37.
{
    const c=x=>Math.round(x).toLocaleString('en-US');
    // A graph as a list of [from, to, gain]. Returns the signal at the last dot for 1 at the first.
    const graph=(size,edges)=>nodes(Array.from({length:size},(_,i)=>[...Array.from({length:size},(_,j)=>(i===j?1:0)-edges.filter(e=>e[0]===j&&e[1]===i).reduce((s,e)=>s+e[2],0)),i===0?1:0])).at(-1);
    const left=(K,share)=>100*nodes([[1,-4,1],[K,1,-share/4]])[0],one=graph(5,[[0,1,1],[1,2,2],[2,3,5],[3,4,3],[3,1,-1],[4,2,-1]]);
    close(left(1,0.8),left(6,0),'same result');
    says('lessons/module-03/lesson-14.html',left(1,0.8).toFixed(0)+'% is left. Without feedforward you need K = 6 for the same '+left(6,0).toFixed(0)+'%','but only '+left(10,0.9).toFixed(1)+'% of the disturbance is left','So y/d = '+(left(1,0.8)/100).toFixed(2),
        'D = 1 + 10 + 15 = '+(30/one).toFixed(0),'The gain is 30/26 = '+one.toFixed(3),'Together that is 1/'+Math.round(1/graph(4,[[0,1,1],[1,1,-2],[1,2,1],[2,2,-4],[2,3,1]])));
    answers('lessons/module-03/lesson-14.html',100*nodes([[1,-4,1],[2,1,-0.2]])[0],graph(6,[[0,1,1],[1,2,2],[2,3,3],[3,4,4],[4,5,1],[2,1,-1],[3,2,-1],[4,3,-1]]));
    const mean=(volts,from,to)=>{let sum=0;for(let k=0;k<20000;k++)sum+=Math.sin((from+(to-from)*(k+0.5)/20000)*Math.PI/180);return Math.SQRT2*volts*sum/20000*(to-from)/180};
    const angle=(volts,want)=>{let low=0,high=90;for(let k=0;k<50;k++){const a=(low+high)/2;if(mean(volts,a,a+180)>want)low=a;else high=a}return low};
    says('lessons/module-13/lesson-16.html','At 30° the average is '+c(mean(230,30,210))+' V','average = '+mean(1,0,180).toFixed(3)+' × V × cos α','0.900 × 230 × 0.866 = '+c(mean(230,30,210))+' V','cos α = 100/'+c(mean(230,0,180))+' = '+(100/mean(230,0,180)).toFixed(3)+', so α = '+angle(230,100).toFixed(1)+'°',
        'average = '+(mean(1,0,180)/2).toFixed(3)+' × V × (1 + cos α)','At 230 V and 30° that is '+c(mean(230,30,180))+' V','the peak of the supply, here '+c(230*Math.SQRT2)+' V',
        'With the harmonics it is '+(1/(mean(1,0,180)*0.5)).toFixed(1)+' times','0.900 × cos α, here '+(mean(1,0,180)*0.5).toFixed(2));
    // A motor whose current stops: 1 ohm, 20 mH and 250 V of its own, fired at 30 degrees. The average lies above both formulas.
    {
        let amps=0,on=false,sum=0,count=0;
        for(let t=0;t<0.1;t+=2e-6){
            const at=(18000*t)%180,supply=230*Math.SQRT2*Math.sin(at*Math.PI/180);
            if(!on&&at>=30&&at<170&&supply>250)on=true;
            const out=on?supply:250;
            if(on){amps+=2e-6*(out-250-amps)/0.02;if(amps<=0){amps=0;on=false}}
            if(t>=0.05){sum+=out;count++}
        }
        assert(sum/count>mean(230,30,180)+50&&sum/count<230*Math.SQRT2,'light load '+sum/count);
    }
    answers('lessons/module-13/lesson-16.html',mean(120,60,240),angle(480,250));
    says('lessons/module-21/lesson-16.html','To '+(200/2-15)+' kHz','leaves '+(100-75-15)+' kHz free','It is still '+2*(75+1)+' kHz wide','2 × (75 + 15) = '+(2*75+2*15)+' kHz','here 75/15 = '+75/15,'2 × (75 + 53) = '+2*(75+53)+' kHz, more than its channel','2 × 15 = '+2*15+' kHz for the same sound');
    // The signal itself: 1 minus the share of the lines 7 and up, for an index of 5.
    const height=n=>{let re=0;for(let k=0;k<4096;k++){const t=2*Math.PI*k/4096;re+=Math.cos(5*Math.sin(t)-n*t)}return re/4096};
    says('lessons/module-21/lesson-16.html','In the lab '+(100*[-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6].reduce((s,n)=>s+height(n)**2,0)).toFixed(1)+'% of the power');
    answers('lessons/module-21/lesson-16.html',2*5+2*3,2*4*2.5+2*4);
    // Currents as [amperes, degrees], added sideways and upright.
    const sum=list=>Math.hypot(...[Math.cos,Math.sin].map(f=>list.reduce((s,[i,d])=>s+i*f(d*Math.PI/180),0))),three=(a,b,d)=>sum([[a,0],[b,-120],[d,120]]);
    const heat=(R,a,b,d)=>R*(a*a+b*b+d*d+three(a,b,d)**2);
    says('lessons/module-27/lesson-36.html',c(heat(0.05,150,100,50)/15-100)+'% more, '+c(heat(0.05,150,100,50))+' W instead of '+c(heat(0.05,100,100,100))+' W','The neutral carries '+c(three(150,100,50))+' A','only '+c(heat(0.05,120,90,90)/15-100)+'% higher','the neutral carries '+c(three(120,90,90))+' A',
        '√4,800 = '+three(120,80,40).toFixed(1)+' A','the power is always '+300*120/1000+' kW');
    // The neutral breaks. The star point moves until the three currents add up to zero.
    {
        const loads=[[150,0],[100,-120],[50,120]].map(([i,d])=>[i/120,120*Math.cos(d*Math.PI/180),120*Math.sin(d*Math.PI/180)]);
        let x=0,y=0;for(let k=0;k<2000;k++){x+=0.1*loads.reduce((s,[g,a])=>s+g*(a-x),0);y+=0.1*loads.reduce((s,[g,,b])=>s+g*(b-y),0)}
        says('lessons/module-27/lesson-36.html','the lightest one gets '+c(Math.hypot(loads[2][1]-x,loads[2][2]-y))+' V instead of 120 V');
    }
    answers('lessons/module-27/lesson-36.html',heat(0.1,90,60,30),sum([[100,0],[100,-120-Math.acos(0.8)*180/Math.PI],[100,120]]));
    for(let a=0;a<=200;a+=10)for(let b=0;b<=200;b+=10)for(let d=0;d<=200;d+=10)assert(three(a,b,d)<=Math.max(a,b,d)-Math.min(a,b,d)+1e-9,'neutral above the difference');
    const speed=(volts,load)=>(volts-load/0.5*0.4)/0.5*30/Math.PI;
    says('lessons/module-27/lesson-37.html','which falls from '+c(speed(240,40))+' to '+c(speed(60,40))+' rpm','falls from '+240/0.4+' to '+60/0.4+' A','turns at '+c(speed(240,0))+' rpm','240 − 80 × 0.4 = '+(240-80*0.4)+' V','208 / 0.5 = '+208/0.5+' rad/s','416 × 60 / (2π) = '+c(speed(240,40))+' rpm',
        'which is '+(600/80).toFixed(1)+' times the running current','Here both are '+(40*416/1000).toFixed(1)+' kW','240 × 80 = '+(240*80/1000).toFixed(1)+' kW','the other '+(80*80*0.4/1000).toFixed(1)+' kW','240/150 − 0.4 = '+(240/150-0.4).toFixed(1)+' Ω');
    answers('lessons/module-27/lesson-37.html',(120-110)/0.25,1500*(240-2*50*0.4)/(240-50*0.4));
}
// Numbers in the text of 3-15.
{
    const file='lessons/module-03/lesson-15.html',end=kp=>piLoop(kp,0,0.2).ends,pct=x=>(100*x).toFixed(1)+'%',text=require('node:fs').readFileSync(file,'utf8');
    // The heater holds 2 units for each unit of command. The damping of the motor loop comes from how much each swing shrinks.
    let heat=0;for(let k=0;k<4000;k++)heat+=0.01*(2*12*(1-heat)-heat);
    const {peak}=piLoop(3,32,0.5),swing=t=>piLoop(3,32,0.5).trace(t);
    const zeta=(1+3)/0.5/2/Math.sqrt(32/0.5);
    answers(file,100*(1-heat),zeta);
    // The poles −4 ± j6.93 of s² + 8s + 64: the free part of the answer shrinks by e^(−4t) from one half swing to the next.
    const half=Math.PI/Math.sqrt(48),free=t=>1-swing(t),step=Math.round(half/5e-4)*5e-4;
    assert(Math.abs(-free(0.1+step)/free(0.1)-Math.exp(-4*step))<0.004&&peak>1.1);
    for(const line of ['a gain of 12 drives a heater','the heater holds 2 units of temperature','Kp = 3 and Ki = 32 per second','a time constant of 0.5 s','12 × 2 = 24','1/25 = 4%','1/13 = '+(100/13).toFixed(1)+'%','3 / 32 = '+(3/32).toFixed(3)+' s','you get '+3/0.5/16+'.'])assert(text.includes(line),line);
    const slow=piLoop(4,5,0.2),wild=piLoop(4,100,0.2),good=piLoop(4,20,0.2),example=piLoop(8,40,0.2);
    says(file,'settles at '+(100*end(4)).toFixed(0)+'% of the speed','With a gain of 10 the speed ends at '+pct(end(10))+' of the target. An error of '+pct(1-end(10))+' stays','close to the target after '+good.last.toFixed(2)+' s','shoots '+pct(wild.peak-1)+' past the target, and it needs '+wild.last.toFixed(2)+' s','The speed needs '+slow.last.toFixed(2)+' s, longer than the picture',
        'With Kp = 4 the error is 1/5 = 20%','For an error of 2% you need Kp = '+(1/0.02-1),'0.2 s / 50 = '+200/50+' ms','covers '+(100*(1-Math.exp(-1))).toFixed(0)+'% of the way in 0.2 s','after '+Math.log(50).toFixed(2)+' time constants, because e−3.91 = '+Math.exp(-3.91).toFixed(2),
        'This gives Kp = '+(3.91*0.2/0.1).toFixed(2)+' or more. Take 8','8 / 0.2 s = '+8/0.2+' per second','3.91 × 0.2 s / 8 = '+(3.91*0.2/8).toFixed(3)+' s','It shows '+example.last.toFixed(2)+' s',
        '√(100 / 1) = '+Math.sqrt(100)+' rad/s','2 × 0.7 × √(100 × 1) = '+(1.4*Math.sqrt(100)).toFixed(0)+' N·m per rad/s','14 × 2π × 1,000 / 100 = '+(Math.round(14*2*Math.PI*10/10)*10)+' times','error that stays = 1 / (1 + Kp)','Ti = Kp / Ki','ζ = Kd / (2 √(Kp J))');
    assert(slow.last>1&&good.peak<=1+1e-9&&example.peak<=1+1e-9&&example.last<=0.1&&piLoop(7.5,37.5,0.2).last>0.1);
    // Hold a position with torque Kp × error − Kd × speed, J = 1: at 14 the first swing goes past by what a damping ratio of 0.7 gives, and at 0 the swing never shrinks.
    const hold=kd=>{let x=0,v=0,most=0,late=0;const h=1e-4;for(let k=0;k<50000;k++){v+=h*(100*(1-x)-kd*v);x+=h*v;most=Math.max(most,x);if(k>30000)late=Math.max(late,x)}return [most,late]};
    assert(Math.abs(hold(14)[0]-1-Math.exp(-0.7*Math.PI/Math.sqrt(1-0.49)))<0.001&&Math.abs(hold(0)[1]-2)<0.01&&hold(20)[0]<=1+1e-6);
    // The same speed loop with a load, a limit, a wrong sensor or a target that rises. Returns the speed at the end and at any time before.
    const drive=(kp,ki,{load=()=>0,limit=1e9,sensor=1,target=()=>1,end=4,start=0}={})=>{
        const h=1e-5,seen=[];let y=start,z=start&&start/ki;
        for(let k=0;k<end/h;k++){const e=target(k*h)-sensor*y,u=Math.min(limit,kp*e+ki*z);z+=h*e;y+=h*(u-load(k*h)-y)/0.2;if(k%100===0)seen.push(y)}
        return {y,at:t=>seen[Math.round(t*1000)]};
    };
    const loaded=1-drive(4,0,{load:()=>.3}).y,rest=drive(8,40,{limit:.9}).y,off=drive(8,40,{sensor:1.02}).y,behind=4*.5-drive(8,40,{target:t=>.5*t}).y;
    assert(Math.abs(drive(4,20,{load:()=>.3}).y-1)<1e-6&&Math.abs(rest-.9)<1e-6&&Math.abs(off-1/1.02)<1e-6&&Math.abs(behind-.5/40)<1e-5);
    // After a jump of the load the error shrinks by 1/e in one time constant of the motor, not in 25 ms. A larger integral gain is faster there.
    const dip=ki=>{const run=drive(8,ki,{load:()=>1,start:1});return t=>1-run.at(t)};
    assert(Math.abs(dip(40)(.8)/dip(40)(.6)-Math.exp(-1))<.002&&Math.abs(dip(160)(.6))<dip(40)(.6)/10&&piLoop(8,160,.2).peak>1.1);
    // A derivative of the error kicks: the same position loop goes further past the target.
    const kick=()=>{let x=0,v=14,most=0;const h=1e-4;for(let k=0;k<50000;k++){v+=h*(100*(1-x)-14*v);x+=h*v;most=Math.max(most,x)}return most};
    assert(kick()>1.15);
    says(file,'the error is (1 + 0.3) / (1 + 4) = '+(100*loaded).toFixed(0)+'%, not 20%','a steady load needs 0.3 more command','As long as the command can still change, the loop can only settle where the measured error is zero. This also removes the error of a steady load','a good start is Ti = τ. After a jump of the target the loop then acts like a simple motor with the time constant τ / Kp. In this lab a larger Ki shoots past the target, and a smaller one creeps up to it',
        'With Ti = τ the last part of that error goes away slowly, with the time constant τ of the motor. A larger Ki is faster there. But then a jump of the target shoots past','At 0 the loop swings forever. At 1 or more it no longer swings. For a motor','At ζ = 0.7 it goes only '+(100*(hold(14)[0]-1)).toFixed(1)+'% past the target','for a loop without friction and without an integral part',
        'If the sensor reads 2% too high, the motor settles about '+(100*(1-off)).toFixed(0)+'% too slow','the error is then the rise per second divided by Ki. With Ki = 40 and a rise of 0.5 per second it is '+behind.toFixed(4)+', or '+(100*behind).toFixed(2)+'% of the full target of 1','While it is at the limit, the error stays and the sum in the integral part keeps growing. This is windup',
        'Nothing. The error is zero, so the output is zero','A controller that only multiplies the error can push only while some error is left','More gain makes the error smaller, but never zero','It does not shoot past it, and it is close to the target','Now set the integral gain to 5. Nothing shoots past','Keep the proportional gain at 4 and set the integral gain to 100','put Kp × G in the place of Kp',
        'It leaves no error after a jump of the target. But if a steady load pushes against it, an error comes back','the integral part has added as much as the proportional part gives at once','It must come within 2% of the target in at most 0.1 s, and stay there','Ti = 0.2 s. After a jump of the target the loop then has the time constant 0.2 s / Kp','Set 8 and 40 in the lab','With a proportional part alone, and no friction, this loop swings back and forth forever','J = 1 kg·m² and Kp = 100 N·m per radian',
        'Its gain grows with the frequency. In this example','Its gain grows with the frequency, so it makes fast noise much larger','So it always needs a low-pass filter','Some controllers take the derivative of the error. When the target jumps, the error jumps too','take the derivative of the measured value, as in this example','A delay makes every loop here less calm','Without a load, a proportional controller leaves an error of 1 / (1 + K) when the part it controls needs a steady push. A load makes the error larger','If it is too strong, the loop shoots past the target. If it is too weak, the loop creeps','if the output is at its limit and if the sensor reads right','so its derivative has no spike');
    for(const line of ['0.5 s² + (1 + Kp) s + Ki = 0. Compare it with s² + 2ζω s + ω² = 0','s² + 8 s + 64 = 0. So ω = √64 = 8 rad/s, and 2ζω = 8','error that stays is 1 / (1 + 24)','aria-label="Change the proportional and the integral gain'])assert(text.includes(line),line);
    // The damping ratio of the PI loop, read from the swing itself: the time between two crossings of the target and how much the error shrinks in it.
    const swings=(kp,ki)=>{
        const h=5e-4,e=t=>1-piLoop(kp,ki,0.2).trace(t),cross=[];
        const run=Array.from({length:1200},(_,k)=>k*h).map(t=>[t,e(t)]);
        for(let k=1;k<run.length&&cross.length<2;k++)if(run[k-1][1]*run[k][1]<0)cross.push(run[k-1][0]+h*run[k-1][1]/(run[k-1][1]-run[k][1]));
        const half=Math.round((cross[1]-cross[0])/h)*h,at=.05,fade=-Math.log(-e(at+half)/e(at))/half,turn=Math.PI/(cross[1]-cross[0]);
        return fade/Math.hypot(fade,turn);
    };
    const ratio=(kp,ki,tau)=>(1+kp)/(2*Math.sqrt(tau*ki));
    assert(Math.abs(swings(4,100)-ratio(4,100,.2))<.01&&ratio(10,100,.2)>1&&piLoop(10,100,.2).peak>1.04&&Math.abs(zeta-ratio(3,32,.5))<1e-9);
    says(file,'It sends the result to the motor. This is the command','Such a circle is called a loop','a speed of 1 is the full target, and the motor needs a steady command of 1 to hold it','For this motor, the speed and the command that holds it are the same number. With a target of 1 the error is 1 − speed','speed = Kp / (1 + Kp)',
        'Books call it the steady-state error. The dashed line and the gold band appear only while the integral gain is 0','Books call these two numbers the overshoot and the settling time. Settled means here that the speed stays within 2% of the target','Without an error the command would be zero too, and friction would slow the motor down',
        'Then 4 × error must be the speed plus 0.3, and the speed is 1 − error','Such a loop is 1 + Kp times as fast as the motor alone, here '+(1+49)+' times','A motor without friction never settles at a steady command. The motor in lesson 3-13 is such an example, so it gets faster and faster. The motor itself adds up the command over time',
        'ζ = (1 + Kp) / (2 √(τ Ki))','With Kp = 4 and Ki = 100 in the lab this is 5 / (2 × √(0.2 × 100)) = '+ratio(4,100,.2).toFixed(2)+', and you see the swing','Even at 1 or more the speed can shoot past the target once, if Ti is shorter than τ. Set 10 and 100 to see it',
        'The error then shrinks with time t as e−t / time constant','The margin says how far the loop is from swinging forever','The inertia J says how hard it is to speed the shaft up');
    assert.deepEqual([...text.matchAll(/"tolerance":([\d.]+)/g)].map(m=>Number(m[1])),[.005,.005]);
}
// Numbers in the text of 27-41.
{
    const file='lessons/module-27/lesson-41.html',c=x=>Math.round(x).toLocaleString('en-US'),turn=rpm=>2*Math.PI*rpm/60,text=require('node:fs').readFileSync(file,'utf8');
    const into=Math.sqrt(3)*460*25*.85,gap=into-1500,made=gap/turn(1800),motion=made*turn(1755),shaft=motion-400;
    answers(file,50-50*(1-.04),76.5/(1164/1200)-76.5);
    // One phase of the circuit, solved with complex numbers: the heat in R2 is the slip share of what R2 and the other resistor take together, at any slip.
    for(const s of [.03,.3,1]){
        const [r1,x1,xm,r2,x2]=[.5,1,30,.4,1],times=([a,b],[p,q])=>[a*p-b*q,a*q+b*p],over=([a,b],[p,q])=>[(a*p+b*q)/(p*p+q*q),(b*p-a*q)/(p*p+q*q)];
        const rotor=[r2+r2*(1-s)/s,x2],both=over(times([0,xm],rotor),[rotor[0],x2+xm]),i1=over([265.6,0],[r1+both[0],x1+both[1]]),i2=over(times(i1,both),rotor),square=i2[0]**2+i2[1]**2;
        const crosses=times(i1,both)[0]*i1[0]+times(i1,both)[1]*i1[1];
        assert(Math.abs(square*r2/crosses-s)<1e-9);
    }
    says(file,'takes '+(into/1000).toFixed(1)+' kW from the supply and gives '+(shaft/1000).toFixed(1)+' kW','the other '+((into-shaft)/1000).toFixed(1)+' kW','120 × 60 / 4 = '+c(120*60/4)+' revolutions per minute (rpm)',
        '√3 × 460 × 25 × 0.85 = '+c(into)+' W',c(into)+' − 1,000 − 500 = '+c(gap)+' W','(1,800 − 1,755) / 1,800 = '+45/1800,'0.025 × '+c(gap)+' = '+c(gap-motion)+' W',c(gap)+' − '+c(gap-motion)+' = '+c(motion)+' W',c(motion)+' − 400 = '+c(shaft)+' W',
        c(shaft)+' / '+c(into)+' = '+(100*shaft/into).toFixed(1)+'%',c(gap)+' / '+turn(1800).toFixed(1)+' = '+made.toFixed(1)+' N·m',c(shaft)+' / '+turn(1755).toFixed(1)+' = '+(shaft/turn(1755)).toFixed(1)+' N·m',
        'It stays at 30,000 W','the slip doubles from 3% to 6%','doubles from '+c(30000*.03)+' W to '+c(30000*.06)+' W','slows from '+c(1800*.97)+' to '+c(1800*.94)+' rpm, and only '+c(30000*.94)+' W are left',
        'It draws 25 A at a power factor of 0.85 and turns at 1,755 rpm','makes 1,000 W of heat. The core loses 500 W. Friction and the fan take 400 W','The slip rose from 3% to '+(70/18).toFixed(1)+'%','makes '+(70/54).toFixed(1)+' times as much heat','ran at 1,746 rpm at full load just after a cold start. Now it runs at 1,730 rpm','From 25 °C to 100 °C the resistance of an aluminum rotor grows by '+(100*(325/250-1)).toFixed(0)+'%','At about '+(100*Math.sqrt(54/70)).toFixed(0)+'% of the voltage, the slip would rise just as much',
        'In a cage motor it is slip × Pgap','The rest, (1 − slip) × Pgap, turns the rotor','The efficiency of a cage motor is always lower than 1 − slip. A cage motor that runs with 5% slip cannot reach 95%','At the first moment of a start the slip is 1. All the power that crosses the gap then becomes heat in the rotor','At 50% slip half of this power heats the rotor',
        'At its rated torque 30,000 W cross the gap, and the slip is 3%','V is the voltage from line to line, and I is the current in one line','Take off the heat in the stator winding and the loss in the iron core','So it hands over torque × field speed. The rotor passes the same torque on, but at its lower speed: torque × rotor speed.', 'The difference is torque × (field speed − rotor speed)','In a cage motor, where the bars of the rotor are joined at the ends, it becomes heat in the rotor',
        'The torque that the motor makes is Pgap divided by the field speed in radians per second','The air-gap power is then a little higher, and so are the rotor heat and the torque','the resistance of the stator winding and of the rotor','the reactance of the field that both sides share','the reactance of the field that misses the other side','the rotor looks like X2 in series with one resistor of R2 / s. The drawing splits this resistor into two',
        'The power in R2 is the heat in the rotor. The power in R2 × (1 − s) / s is the power that turns it','The heat is the share s, and the motion is the share 1 − s','So the torque grows in step with s / R2. Twice the resistance needs twice the slip for the same torque','the rings can lead the slip power out of the motor','Some of these motors do this only during the start. At full speed the rings are joined, and the slip power is heat in the rotor again','A drive lowers the frequency, so the field itself turns slower','The drive does not help the fan','Near the largest torque that a motor can make, the real curve bends over','Together they are R2 / s','falls with the square of the voltage','Multiply rpm by 2π / 60');
    for(const line of ['50 kW cross the air gap. The slip is 4%','0.04 × 50 kW = 2.0 kW. The other 48 kW','six-pole cage motor on 60 Hz delivers 75 kW at its shaft and turns at 1,164 rpm. Friction and the fan take 1.5 kW','120 × 60 / 6 = 1,200 rpm','(1,200 − 1,164) / 1,200 = '+36/1200,'76.5 / 0.97 = '+(76.5/.97).toFixed(2)+' kW','0.03 × 78.87 = '+(.03*78.87).toFixed(2)+' kW','you get '+(.03*76.5+1e-9).toFixed(2)+' kW','The air gap lies between Xm and X2.','For 460 V from line to line it is 460 V / √3 = '+(460/Math.sqrt(3)).toFixed(0)+' V. For the power of the whole motor, multiply by three.',"{x:110,y:18,text:'Stator'},{x:255,y:18,text:'Rotor'}",'R1 and X1 of the stator in series, Xm across, then X2 and R2 of the rotor in series with the resistor R2 × (1 − s) / s'])assert(text.includes(line),line);
    const lost=[1000,500,Math.round(.025*gap),400];
    assert.equal(lost.reduce((a,b)=>a+b),Math.round(into)-Math.round(shaft));assert.equal((lost.reduce((a,b)=>a+b)/1000).toFixed(1),'2.3');
    says(file,'field speed = 120 × frequency / number of poles','slip = (field speed − rotor speed) / field speed','Books call it the synchronous speed. Under load the rotor turns a little slower. The difference, as a share of the field speed, is the slip','the field turns at 120 × 60 / 4 = '+c(120*60/4)+' rpm. So the slip is (1,800 − 1,755) / 1,800 = '+(45/1800).toFixed(3),
        'Its missing 2.3 kW are '+c(lost[0])+' W in the stator winding, '+lost[1]+' W in the core, '+lost[2]+' W in the rotor and '+lost[3]+' W for friction and the fan. The '+lost[2]+' W are the part that you find from the speed and the power across the air gap','Here '+turn(1800).toFixed(1)+' is the field speed and '+turn(1755).toFixed(1)+' is the rotor speed, both in radians per second',
        'It is the torque times the field speed','The rated torque is the load that the motor is made for','But for the same torque the rotor needs the same current. With twice the resistance this takes twice the voltage in its bars, so the field must sweep past them twice as fast','Left of it is the stator, right of it is the rotor','This is the common kind. Its rotor has metal bars that are joined at both ends',
        'the resistance of the stator winding and of the rotor. Their power is heat','no real resistor. Its power is the motion','Books call it the magnetizing reactance','This field passes only through the stator or only through the rotor. Books call it the leakage reactance',
        'The power across the gap is this current squared, times R2 / s. That is close to the voltage squared, times s / R2','Slip power is another name for slip × Pgap');
    for(const line of ['"question":"In a cage motor 50 kW cross','"question":"A six-pole cage motor on 60 Hz'])assert(text.includes(line),line);
    assert(text.includes('is not a real part and makes no heat. It stands for the power that turns the rotor. The air gap lies between Xm and X2.'));
    assert.deepEqual([...text.matchAll(/"tolerance":([\d.]+)/g)].map(m=>Number(m[1])),[.005,.02]);
}
// Numbers in the text of 27-40.
{
    const file='lessons/module-27/lesson-40.html',room=t=>10**(7.09-1567/(t+273.15)),old=t=>10**(8.42-1921/(t+273.15)),c=x=>Math.round(x).toLocaleString('en-US');
    answers(file,100*20/room(20),100*20000*15e-6/(20000*15e-6+2000*.03));
    says(file,'At 60 °C the oil with 25 ppm is '+c(2500/room(60))+'% full','It is '+c(2500/room(30))+'% full, right at the limit','can hold only '+c(room(30))+' ppm. That is only about a third of the '+c(room(60))+' ppm at 60 °C, not half','At 0 °C it can hold '+c(room(0))+' ppm','about '+c(25-room(0))+' ppm leave the oil',
        '1,567 / 313.15 = '+(1567/313.15).toFixed(3),'7.09 − 5.004 = '+(7.09-1567/313.15).toFixed(3)+', and S = 10'+(7.09-1567/313.15).toFixed(3)+' = '+c(10**2.086)+' ppm','30 / 122 = '+c(3000/room(40))+'% full','the same article gives '+c(old(60))+' ppm at 60 °C instead of '+c(room(60)),'log₁₀ S = 7.09 − 1,567 / T',
        '1.2 / 98.8 = '+(120/98.8).toFixed(1)+'% of all the water','28 / 243 = '+c(2800/room(60))+'% full','28 / '+room(20).toFixed(1)+' = '+c(2800/room(20))+'% full');
    assert(Math.abs(room(30)/room(60)-1/3)<.01);
    // The table of the GE paper: thick board, thin board and the paper of the windings.
    const parts=[[2250,54],[900,21.6],[1350,22]],mass=parts.reduce((s,p)=>s+p[0],0),wet=parts.reduce((s,p)=>s+p[1],0);
    says(file,'Oil45,000 kg26 ppm'+(45000*26e-6).toFixed(1)+' kg','Paper and board'+c(mass)+' kg'+(100*wet/mass).toFixed(1)+'%'+wet.toFixed(1)+' kg');assert.equal((wet+1.2).toFixed(1),'98.8');
    // Three readings that the guides print next to their curves: 30 ppm at 40 °C, 10 ppm at 45 °C and 10 ppm at 20 °C.
    for(const [ppm,t,read] of [[30,40,25],[10,45,6.5],[10,20,18.5]])assert(Math.abs(100*ppm/room(t)-read)<.6);
    // The limits of the guide of 2003, each with its condition, and the sentences that keep the page from being a work order.
    says(file,'30% full, and 20 ppm at 60 °C for 69 to 230 kV','At 60 °C it is 35 ppm for transformers below 69 kV and 12 ppm for those above 230 kV','12 ppm at 50 °C, 20 ppm at 60 °C and 30 ppm at 70 °C','Breakdown voltagewater and dirtat least 20 kV','ASTM D1816, with a gap of 1 mm','288 kV and more the limit is 25 kV',
        'Acid numberthe age of the oil0.20 at most','Interfacial tensionthe age of the oilat least 25 dyn/cm','Furansthe age of the paper250 ppb at most','Good oil has 40 to 50 dyn/cm','less than 100 ppb','Near 22 dyn/cm sludge','From 2% of water in the paper','never wants more than 2.5%','Twice the water cuts the life of the paper in half',
        'Dashed line: 30%. A guide of the U.S. Bureau of Reclamation wants the oil to stay below it','makes old oil look fuller than it is','from 26 ppm to 1.3 ppm','about 4 days at 60 °C and 93 days at 20 °C','about '+(100*(1-Math.exp(-1))).toFixed(0)+'% of the change','A is wet. 28 ppm is more than the 20 ppm','B is old. It is dry.','at least 28 kV at a gap of 1 mm, not 20 kV',
        'The next step is a second sample','One sample is no decision','transformers above 100 MVA took 30 months on average from order to delivery. In 2010 it was 5 to 16 months','two to six months','It is no instruction for taking a sample or for work at a transformer');
    // Life left from the two ends of each furan column: 58 to 7,337 ppb and 51 to 2,843 ppb while the length of the paper molecules falls from 800 to 200.
    const life=(ppb,first,last)=>Math.round(100*Math.log((800-600*Math.log(ppb/first)/Math.log(last/first))/200)/Math.log(4));
    says(file,'1,464 ppb of one furan, called 2FAL, mean that '+life(1464,58,7337)+'% of the life is left. In the newer kind, 745 ppb of all furans together mean the same');assert.equal(life(745,51,2843),life(1464,58,7337));
    // The two reports: bold means outside the limit for 115 kV. The breakdown voltage alone would pass both, also with the newer 28 kV.
    const text=require('node:fs').readFileSync(file,'utf8'),bad={'Water (ppm)':v=>v>20,'Breakdown voltage (kV)':v=>v<28,'Acid number':v=>v>.2,'Interfacial tension (dyn/cm)':v=>v<25,'Furans (ppb)':v=>v>250};
    for(const line of ['can hold 243 ppm of water at 60 °C and 55.5 ppm at 20 °C. A warm sample at 60 °C holds 20 ppm','20,000 kg of oil with 15 ppm of water, and 2,000 kg of paper with 3.0% of water'])assert(text.includes(line),line);
    const seen=Object.entries(bad).map(([name,out])=>{
        const cells=text.split('<th>A</th><th>B</th>')[1].split('<td>'+name+'</td>')[1].split('</tr>')[0].match(/<td>.*?<\/td>/g);assert.equal(cells.length,2,name);
        return cells.map(cell=>{const v=Number(cell.replace(/<[^>]+>/g,''));assert(v>0,name);assert.equal(cell.includes('<strong>'),out(v),name+' '+v);return out(v)});
    });
    assert.deepEqual(seen,[[true,false],[false,false],[false,true],[false,true],[false,true]]);
    says(file,'25 mg of water in each kilogram of oil','warm oil can hold much more water than cold oil','Up to about 20% full, dissolved water hardly weakens the oil. Above that, a spark jumps through it at a lower and lower voltage','This voltage is called the breakdown voltage.', 'In one set of measurements, oil that was 60% full had lost about 70% of it, and all its water was still dissolved',
        'That is the temperature in °C plus 273.15','The guide says that they are not very accurate below 30 °C','When oil ages, acid and other substances form in it. They let the oil hold more water','It depends on the temperature, and also on the voltage of the transformer','So the oil is a window and not the store. Dry the oil alone, and the paper wets it again','Breakdown voltage: the voltage rises until a spark jumps through the oil','how many mg of potassium hydroxide it takes to neutralize the acid in 1 g of oil. New oil has almost none',
        'The products of aging make the border weaker','substances that form when paper breaks down','which share of the current through it makes heat','A badly taken sample picks up water from the air','the paper takes water back when the oil cools, and gives it off when the oil warms up','Thicker board needs much longer',
        'Cleaning or changing the oil takes out acid and furans. The paper stays as old as it was','For 69 to 230 kV it asks for at least 28 kV at a gap of 1 mm, not 20 kV. This course has not read the standard itself','It does not see acid or sludge, and it says nothing about the age of the paper','almost all the water sits in the paper. A small part of it moves into the new oil, and the rest stays');
    // Every limit in ppm is stricter than 30% full at its own temperature.
    for(const [ppm,t] of [[35,60],[20,60],[12,60],[12,50],[30,70]])assert(100*ppm/room(t)<15,ppm+' ppm at '+t);
    says(file,'this page calls the oil wet if it is over one of them. The first is 30% full. The second is in ppm, and for warm oil it is the stricter one. At 60 °C, 20 ppm fill the oil to only '+c(2000/room(60))+'%','It stops at 100%. There the oil is full, and the extra water forms drops','So the 20 kV is the voltage across 1 mm of oil, not the voltage of the transformer',
        'The limits here are at most 20 ppm, at least 20 kV, at most 0.20, at least 25 dyn/cm and at most 250 ppb','So the oil is over the limit in ppm, although at 60 °C it is only 28 / 243','By the formula above, it can hold only '+room(20).toFixed(1)+' ppm at 20 °C','Assume that all the water stays in the oil','the temperature of the oil when the sample was taken');
    assert.deepEqual([...text.matchAll(/"tolerance":([\d.]+)/g)].map(m=>Number(m[1])),[.01,.02]);
    for(const line of ['20 / 243 = '+(2000/room(60)).toFixed(1)+'% full','= 0.30 kg of water','0.30 / 60.3 = '+(30/60.3).toFixed(2)+'%'])assert(text.includes(line),line);
}
// Numbers in the text of 27-39.
{
    const file='lessons/module-27/lesson-39.html',ratio=(460/60).toFixed(2),behind=1800-1750,c=x=>Math.round(x).toLocaleString('en-US'),field=f=>120*f/4;
    answers(file,460*45/60,field(25)-behind);
    says(file,'460 / 60 = '+ratio+' V per hertz',ratio+' × 45 = '+c(460*45/60)+' V','The field turns at '+c(field(30))+' rpm and the shaft at '+c(field(30)-behind)+' rpm','has doubled to '+(100*behind/field(30)).toFixed(1)+'%','a slip of '+(100*behind/1800).toFixed(1)+'%',
        'At 10 Hz the lab shows '+c(field(10)-behind)+' rpm and a slip of '+(100*behind/field(10)).toFixed(1)+'%','At 10 Hz it shows the '+c(460*10/60)+' V of the plain rule, but the '+behind+' rpm hold','120 × 45 / 4 = '+c(field(45))+' rpm',c(field(45))+' − 50 = '+c(field(45)-behind)+' rpm','turns at '+c(field(45)-behind/2)+' rpm','At '+c(460*30/60)+' V the field is as strong',
        '0.8³ = '+(100*.8**3).toFixed(0)+'% of the power, about '+(40*.8**3).toFixed(1)+' kW','one eighth of the power, '+100*.5**3+'%','At 90 Hz it is down to '+(100*60/90).toFixed(0)+'%','here '+(field(30)-860)+' rpm');
    const text=require('node:fs').readFileSync(file,'utf8');
    for(const line of ['you get '+c(field(25)*(1-behind/1800))+' rpm','is now 50 / 750 = '+(100*behind/field(25)).toFixed(1)+'%','you get '+c(460/.75)+' V','keep the slip of '+(100*behind/1800).toFixed(2)+'%'])assert(text.includes(line),line);
}
// Numbers in the text of 27-38.
{
    const file='lessons/module-27/lesson-38.html',rad=Math.PI/180;
    // [critical angle in degrees, critical time in ms] from both areas, for a load, a peak and an inertia.
    const critical=(pm,peak,H)=>{
        const start=Math.asin(pm/peak),last=Math.PI-start,left=x=>{let sum=0;for(let k=0;k<4000;k++)sum+=(peak*Math.sin(x+(last-x)*(k+0.5)/4000)-pm)*(last-x)/4000;return sum};
        let low=start,high=last;for(let k=0;k<60;k++){const x=(low+high)/2;if(pm*(x-start)<left(x))low=x;else high=x}
        return [low/rad,1000*Math.sqrt((low-start)*4*H/(2*Math.PI*60*pm)),pm*(low-start)];
    };
    const [angle,time]=critical(0.5,1,4),areas=ms=>{const x=30*rad+2*Math.PI*60*0.5*(ms/1000)**2/16;return [0.5*(x-30*rad),Math.cos(x)+Math.cos(30*rad)-0.5*(150*rad-x)].map(a=>a.toFixed(3))};
    const [early,late]=[areas(260),areas(280)];
    says(file,'At 260 ms the gold area is '+early[0]+' and the green one is '+early[1],'At 280 ms they are '+late[0]+' and '+late[1],'The exact limit is '+time.toFixed(0)+' ms. That is about '+(time*0.06).toFixed(0)+' cycles',
        'At 80% the limit falls to '+critical(0.8,1,4)[1].toFixed(0)+' ms, about '+(critical(0.8,1,4)[1]*0.06).toFixed(0)+' cycles. At 20% it is '+critical(0.2,1,4)[1].toFixed(0)+' ms',
        '× 0.5 − 0.8660 = '+Math.cos(angle*rad).toFixed(4),'= '+angle.toFixed(1)+'°','30° = '+(30*rad).toFixed(4)+' rad',angle.toFixed(1)+'° − 30° = '+(angle-30).toFixed(1)+'° = '+((angle-30)*rad).toFixed(3)+' rad',
        '2π × 60 = '+(120*Math.PI).toFixed(0)+' rad/s','(377 × 0.5)) = '+(time/1000).toFixed(3)+' s');
    // Four times the inertia gives twice the time.
    close(critical(0.5,1,8)[1]/critical(0.5,1,2)[1],2,'inertia');
    answers(file,377*0.5*0.1**2/16/rad,critical(0.9,1.8,5)[1]);
}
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
